import { Event, ApiResponse, Outcome } from '../types';
import { supabase } from './supabase';

const CACHE_DURATION = 5 * 60 * 1000;
const LIVE_CACHE_DURATION = 30 * 1000;

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache: Record<string, CacheEntry<any>> = {};

const isCacheValid = (key: string, duration?: number): boolean => {
  const entry = cache[key];
  if (!entry) return false;
  return Date.now() - entry.timestamp < (duration ?? CACHE_DURATION);
};

const getFromCache = <T>(key: string, duration?: number): T | null => {
  if (isCacheValid(key, duration)) {
    return cache[key].data as T;
  }
  return null;
};

const setCache = <T>(key: string, data: T): void => {
  cache[key] = { data, timestamp: Date.now() };
};

interface DbEvent {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  updated_at: string;
}

interface DbOdds {
  id: string;
  event_id: string;
  market_type: string;
  outcome_name: string;
  odds: number;
  bookmaker: string;
  point?: number;
}

const transformDbToEvents = (dbEvents: DbEvent[], allOdds: DbOdds[]): Event[] => {
  return dbEvents.map((dbEvent) => {
    const eventOdds = allOdds.filter((odd) => odd.event_id === dbEvent.id);

    const bookmakerMap = new Map<string, Map<string, Outcome[]>>();

    eventOdds.forEach((odd) => {
      if (!bookmakerMap.has(odd.bookmaker)) {
        bookmakerMap.set(odd.bookmaker, new Map());
      }
      const markets = bookmakerMap.get(odd.bookmaker)!;
      if (!markets.has(odd.market_type)) {
        markets.set(odd.market_type, []);
      }
      markets.get(odd.market_type)!.push({
        name: odd.outcome_name,
        price: odd.odds,
        point: odd.point,
      });
    });

    return {
      id: dbEvent.id,
      sport_key: dbEvent.sport_key,
      sport_title: dbEvent.sport_title,
      commence_time: dbEvent.commence_time,
      home_team: dbEvent.home_team,
      away_team: dbEvent.away_team,
      bookmakers: Array.from(bookmakerMap.entries()).map(
        ([bookmakerName, markets]) => ({
          key: bookmakerName.toLowerCase().replace(/\s+/g, '_'),
          title: bookmakerName,
          markets: Array.from(markets.entries()).map(([marketKey, outcomes]) => ({
            key: marketKey,
            outcomes,
          })),
        })
      ),
    };
  });
};

async function edgeFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const url = `${supabaseUrl}/functions/v1/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  return res.json();
}

export const fetchOdds = async (sportKey: string): Promise<ApiResponse<Event[]>> => {
  try {
    const cacheKey = `odds_${sportKey}`;
    const cached = getFromCache<Event[]>(cacheKey);
    if (cached) return { data: cached, error: null };

    const body = await edgeFetch<any>(`get-odds?sport_key=${sportKey}`);
    if (!body.success) throw new Error(body.error || 'Failed to fetch from edge function');

    const events = body.data || [];
    setCache(cacheKey, events);
    return { data: events, error: null };
  } catch (error: any) {
    console.error(`Error fetching odds for ${sportKey}:`, error.message);
    return { data: null, error: error.message || 'Failed to fetch odds' };
  }
};

export const fetchAllFootballMatches = async (
  sportKeys: string[]
): Promise<ApiResponse<Event[]>> => {
  try {
    const cacheKey = 'all_football_matches';
    const cached = getFromCache<Event[]>(cacheKey);
    if (cached) return { data: cached, error: null };

    const body = await edgeFetch<any>(`get-odds?sport_keys=${sportKeys.join(',')}`);
    if (!body.success) throw new Error(body.error || 'Failed to fetch from edge function');

    const allEvents = body.data || [];
    setCache(cacheKey, allEvents);
    return { data: allEvents, error: null };
  } catch (error: any) {
    console.error('Error fetching all football matches:', error);
    return { data: null, error: error.message || 'Failed to fetch football matches' };
  }
};

export const fetchLiveMatches = async (): Promise<ApiResponse<Event[]>> => {
  try {
    const cacheKey = 'live_matches';
    const cached = getFromCache<Event[]>(cacheKey, LIVE_CACHE_DURATION);
    if (cached) return { data: cached, error: null };

    const body = await edgeFetch<any>('fetch-live-matches');
    if (!body.success) throw new Error(body.error || 'Failed to fetch live matches');

    const matches: Event[] = body.data || [];
    setCache(cacheKey, matches);
    return { data: matches, error: null };
  } catch (error: any) {
    console.error('Error fetching live matches:', error.message);
    return { data: null, error: error.message || 'Failed to fetch live matches' };
  }
};

export const fetchLiveOdds = async (mid: string): Promise<ApiResponse<Event>> => {
  try {
    const cacheKey = `live_odds_${mid}`;
    const cached = getFromCache<Event>(cacheKey, LIVE_CACHE_DURATION);
    if (cached) return { data: cached, error: null };

    const body = await edgeFetch<any>(`fetch-live-odds?mid=${mid}`);
    if (!body.success) throw new Error(body.error || 'Failed to fetch live odds');

    const event: Event = body.data;
    setCache(cacheKey, event);
    return { data: event, error: null };
  } catch (error: any) {
    console.error(`Error fetching live odds for mid=${mid}:`, error.message);
    return { data: null, error: error.message || 'Failed to fetch live odds' };
  }
};

export const getBestOdds = (event: Event, marketType: string = 'h2h') => {
  const allOdds: Record<string, { odds: number; bookmaker: string }> = {};

  event.bookmakers.forEach((bookmaker) => {
    const market = bookmaker.markets.find((m) => m.key === marketType);
    if (market) {
      market.outcomes.forEach((outcome) => {
        if (!allOdds[outcome.name] || outcome.price > allOdds[outcome.name].odds) {
          allOdds[outcome.name] = { odds: outcome.price, bookmaker: bookmaker.title };
        }
      });
    }
  });

  return allOdds;
};

export const fetchEventDetails = async (
  sportKey: string,
  eventId: string,
  betOddsMid?: string
): Promise<ApiResponse<Event>> => {
  try {
    if (betOddsMid) return fetchLiveOdds(betOddsMid);

    const cacheKey = `event_${eventId}`;
    const cached = getFromCache<Event>(cacheKey);
    if (cached) return { data: cached, error: null };

    const { data: dbEvent, error: eventError } = await supabase
      .from('events')
      .select('*')
      .eq('id', eventId)
      .single();

    if (eventError) throw eventError;
    if (!dbEvent) return { data: null, error: 'Event not found' };

    if (dbEvent.betodds_mid) return fetchLiveOdds(dbEvent.betodds_mid);

    const { data: dbOdds, error: oddsError } = await supabase
      .from('odds')
      .select('*')
      .eq('event_id', eventId);

    if (oddsError) throw oddsError;

    const events = transformDbToEvents([dbEvent as DbEvent], (dbOdds as DbOdds[]) || []);
    if (events.length === 0) return { data: null, error: 'Event not found' };

    const event = events[0];
    setCache(cacheKey, event);
    return { data: event, error: null };
  } catch (error: any) {
    console.error(`Error fetching event details for ${eventId}:`, error);
    return { data: null, error: error.message || 'Failed to fetch event details' };
  }
};

export const getLastSyncTime = async (): Promise<Date | null> => {
  try {
    const { data, error } = await supabase
      .from('sync_log')
      .select('sync_completed_at')
      .eq('status', 'completed')
      .order('sync_completed_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) return null;
    return new Date(data.sync_completed_at);
  } catch {
    return null;
  }
};
