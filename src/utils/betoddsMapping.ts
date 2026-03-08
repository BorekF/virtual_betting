import { Bookmaker, Market, Outcome } from '../types';

/**
 * Raw match object from BetOdds API (providers 1-3).
 */
export interface BetOddsRawMatch {
  mid: string;
  home: string;
  away: string;
  country: string;
  country_leagues: string;
  leagues: string;
  score: string;
  home_score: string;
  away_score: string;
  status: string;       // "1"=live, "2"=suspended, "3"=finished
  periodID: string;
  periodTXT: string;
  periodTime: number;
  startTime: number;    // unix seconds
  lastUpdateTime: number;
  minutes: number;
  importancy: number;
  odds: Record<string, string>;
}

// ─── Market key constants ────────────────────────────────────────

export const MARKET_KEY = {
  H2H: 'h2h',
  DOUBLE_CHANCE: 'double_chance',
  DRAW_NO_BET: 'draw_no_bet',
  BTTS: 'btts',
  TOTALS: 'alternate_totals',
  HOME_TOTALS: 'home_totals',
  AWAY_TOTALS: 'away_totals',
  FIRST_HALF_TOTALS: '1st_half_totals',
  SECOND_HALF_TOTALS: '2nd_half_totals',
  FIRST_HALF_BTTS: '1st_half_btts',
  EXACT_GOALS: 'exact_goals',
  HOME_EXACT_GOALS: 'home_exact_goals',
  AWAY_EXACT_GOALS: 'away_exact_goals',
  FIRST_HALF_RESULT: '1st_half_result',
  SECOND_HALF_RESULT: '2nd_half_result',
} as const;

// ─── Odds key parsers ────────────────────────────────────────────

interface ParsedOdd {
  marketType: string;
  outcomeName: string;
  price: number;
  point?: number;
}

function extractPoint(part: string): number {
  return parseFloat(part.replace('-', '.'));
}

/**
 * Parse a single BetOdds odds key+value into our structured format.
 * Returns null if the key is unrecognised.
 */
function parseOddsEntry(key: string, value: string): ParsedOdd | null {
  const price = parseFloat(value);
  if (isNaN(price) || price <= 0) return null;

  // 1X2
  if (key === 'home')  return { marketType: MARKET_KEY.H2H, outcomeName: 'Home', price };
  if (key === 'away')  return { marketType: MARKET_KEY.H2H, outcomeName: 'Away', price };
  if (key === 'draw')  return { marketType: MARKET_KEY.H2H, outcomeName: 'Draw', price };

  // Double chance: double-chance-1-0 = HomeOrDraw, double-chance-0-2 = DrawOrAway, double-chance-1-2 = HomeOrAway
  if (key === 'double-chance-1-0') return { marketType: MARKET_KEY.DOUBLE_CHANCE, outcomeName: '1X (Home or Draw)', price };
  if (key === 'double-chance-0-2') return { marketType: MARKET_KEY.DOUBLE_CHANCE, outcomeName: '2X (Away or Draw)', price };
  if (key === 'double-chance-1-2') return { marketType: MARKET_KEY.DOUBLE_CHANCE, outcomeName: '12 (Home or Away)', price };

  // Draw no bet
  if (key === 'draw-refund-1') return { marketType: MARKET_KEY.DRAW_NO_BET, outcomeName: 'Home', price };
  if (key === 'draw-refund-2') return { marketType: MARKET_KEY.DRAW_NO_BET, outcomeName: 'Away', price };

  // BTTS
  if (key === 'both-team-score-yes') return { marketType: MARKET_KEY.BTTS, outcomeName: 'Yes', price };
  if (key === 'both-team-score-no')  return { marketType: MARKET_KEY.BTTS, outcomeName: 'No', price };

  // 1st half BTTS
  if (key === '1st-both-team-score-yes') return { marketType: MARKET_KEY.FIRST_HALF_BTTS, outcomeName: 'Yes', price };
  if (key === '1st-both-team-score-no')  return { marketType: MARKET_KEY.FIRST_HALF_BTTS, outcomeName: 'No', price };

  // Full match over/under  e.g. over-2-5, under-1-5
  const fullOverMatch = key.match(/^over-(\d+)-(\d+)$/);
  if (fullOverMatch) {
    const point = extractPoint(`${fullOverMatch[1]}-${fullOverMatch[2]}`);
    return { marketType: MARKET_KEY.TOTALS, outcomeName: 'Over', price, point };
  }
  const fullUnderMatch = key.match(/^under-(\d+)-(\d+)$/);
  if (fullUnderMatch) {
    const point = extractPoint(`${fullUnderMatch[1]}-${fullUnderMatch[2]}`);
    return { marketType: MARKET_KEY.TOTALS, outcomeName: 'Under', price, point };
  }

  // Home team over/under  e.g. home-over-0-5, home-under-1-5
  const homeOverMatch = key.match(/^home-over-(\d+)-(\d+)$/);
  if (homeOverMatch) {
    const point = extractPoint(`${homeOverMatch[1]}-${homeOverMatch[2]}`);
    return { marketType: MARKET_KEY.HOME_TOTALS, outcomeName: 'Over', price, point };
  }
  const homeUnderMatch = key.match(/^home-under-(\d+)-(\d+)$/);
  if (homeUnderMatch) {
    const point = extractPoint(`${homeUnderMatch[1]}-${homeUnderMatch[2]}`);
    return { marketType: MARKET_KEY.HOME_TOTALS, outcomeName: 'Under', price, point };
  }

  // Away team over/under  e.g. away-over-0-5, away-under-1-5
  const awayOverMatch = key.match(/^away-over-(\d+)-(\d+)$/);
  if (awayOverMatch) {
    const point = extractPoint(`${awayOverMatch[1]}-${awayOverMatch[2]}`);
    return { marketType: MARKET_KEY.AWAY_TOTALS, outcomeName: 'Over', price, point };
  }
  const awayUnderMatch = key.match(/^away-under-(\d+)-(\d+)$/);
  if (awayUnderMatch) {
    const point = extractPoint(`${awayUnderMatch[1]}-${awayUnderMatch[2]}`);
    return { marketType: MARKET_KEY.AWAY_TOTALS, outcomeName: 'Under', price, point };
  }

  // 1st half team over/under  e.g. home-1st-over-0-5, away-1st-under-0-5
  const home1stOverMatch = key.match(/^home-1st-over-(\d+)-(\d+)$/);
  if (home1stOverMatch) {
    const point = extractPoint(`${home1stOverMatch[1]}-${home1stOverMatch[2]}`);
    return { marketType: 'home_1st_half_totals', outcomeName: 'Over', price, point };
  }
  const home1stUnderMatch = key.match(/^home-1st-under-(\d+)-(\d+)$/);
  if (home1stUnderMatch) {
    const point = extractPoint(`${home1stUnderMatch[1]}-${home1stUnderMatch[2]}`);
    return { marketType: 'home_1st_half_totals', outcomeName: 'Under', price, point };
  }
  const away1stOverMatch = key.match(/^away-1st-over-(\d+)-(\d+)$/);
  if (away1stOverMatch) {
    const point = extractPoint(`${away1stOverMatch[1]}-${away1stOverMatch[2]}`);
    return { marketType: 'away_1st_half_totals', outcomeName: 'Over', price, point };
  }
  const away1stUnderMatch = key.match(/^away-1st-under-(\d+)-(\d+)$/);
  if (away1stUnderMatch) {
    const point = extractPoint(`${away1stUnderMatch[1]}-${away1stUnderMatch[2]}`);
    return { marketType: 'away_1st_half_totals', outcomeName: 'Under', price, point };
  }

  // 1st half over/under  e.g. 1st-over-0-5, 1st-under-1-5
  const firstHalfOverMatch = key.match(/^1st-over-(\d+)-(\d+)$/);
  if (firstHalfOverMatch) {
    const point = extractPoint(`${firstHalfOverMatch[1]}-${firstHalfOverMatch[2]}`);
    return { marketType: MARKET_KEY.FIRST_HALF_TOTALS, outcomeName: 'Over', price, point };
  }
  const firstHalfUnderMatch = key.match(/^1st-under-(\d+)-(\d+)$/);
  if (firstHalfUnderMatch) {
    const point = extractPoint(`${firstHalfUnderMatch[1]}-${firstHalfUnderMatch[2]}`);
    return { marketType: MARKET_KEY.FIRST_HALF_TOTALS, outcomeName: 'Under', price, point };
  }

  // 2nd half over/under  e.g. 2nd-over-0-5, 2nd-under-1-5
  const secondHalfOverMatch = key.match(/^2nd-over-(\d+)-(\d+)$/);
  if (secondHalfOverMatch) {
    const point = extractPoint(`${secondHalfOverMatch[1]}-${secondHalfOverMatch[2]}`);
    return { marketType: MARKET_KEY.SECOND_HALF_TOTALS, outcomeName: 'Over', price, point };
  }
  const secondHalfUnderMatch = key.match(/^2nd-under-(\d+)-(\d+)$/);
  if (secondHalfUnderMatch) {
    const point = extractPoint(`${secondHalfUnderMatch[1]}-${secondHalfUnderMatch[2]}`);
    return { marketType: MARKET_KEY.SECOND_HALF_TOTALS, outcomeName: 'Under', price, point };
  }

  // Exact total goals  e.g. total-goal-0, total-goal-5+
  const totalGoalMatch = key.match(/^total-goal-(\d+)(\+)?$/);
  if (totalGoalMatch) {
    const goals = totalGoalMatch[1];
    const plus = totalGoalMatch[2] || '';
    return { marketType: MARKET_KEY.EXACT_GOALS, outcomeName: `${goals}${plus}`, price };
  }

  // Home exact goals  e.g. home-total-goal-0, home-total-goal-3+
  const homeGoalMatch = key.match(/^home-total-goal-(\d+)(\+)?$/);
  if (homeGoalMatch) {
    const goals = homeGoalMatch[1];
    const plus = homeGoalMatch[2] || '';
    return { marketType: MARKET_KEY.HOME_EXACT_GOALS, outcomeName: `${goals}${plus}`, price };
  }

  // Away exact goals  e.g. away-total-goal-0, away-total-goal-3+
  const awayGoalMatch = key.match(/^away-total-goal-(\d+)(\+)?$/);
  if (awayGoalMatch) {
    const goals = awayGoalMatch[1];
    const plus = awayGoalMatch[2] || '';
    return { marketType: MARKET_KEY.AWAY_EXACT_GOALS, outcomeName: `${goals}${plus}`, price };
  }

  // 1st half exact goals  e.g. 1st-0, 1st-1, 1st-2
  const firstHalfGoalMatch = key.match(/^1st-(\d+)$/);
  if (firstHalfGoalMatch) {
    return { marketType: MARKET_KEY.FIRST_HALF_RESULT, outcomeName: `${firstHalfGoalMatch[1]} goals`, price };
  }

  // 2nd half exact goals  e.g. 2nd-0, 2nd-1, 2nd-2
  const secondHalfGoalMatch = key.match(/^2nd-(\d+)$/);
  if (secondHalfGoalMatch) {
    return { marketType: MARKET_KEY.SECOND_HALF_RESULT, outcomeName: `${secondHalfGoalMatch[1]} goals`, price };
  }

  return null;
}

/**
 * Convert BetOdds flat odds object into structured Bookmaker[] array
 * that the app's Event type already expects.
 */
export function parseBetOddsToBookmakers(odds: Record<string, string>): Bookmaker[] {
  const marketMap = new Map<string, Outcome[]>();

  for (const [key, value] of Object.entries(odds)) {
    const parsed = parseOddsEntry(key, value);
    if (!parsed) continue;

    if (!marketMap.has(parsed.marketType)) {
      marketMap.set(parsed.marketType, []);
    }
    marketMap.get(parsed.marketType)!.push({
      name: parsed.outcomeName,
      price: parsed.price,
      point: parsed.point,
    });
  }

  const markets: Market[] = Array.from(marketMap.entries()).map(([key, outcomes]) => ({
    key,
    outcomes,
  }));

  if (markets.length === 0) return [];

  return [{
    key: 'betodds',
    title: 'BetOdds',
    markets,
  }];
}

/**
 * Flatten BetOdds odds into individual rows for upserting into the `odds` DB table.
 */
export function flattenOddsForDb(
  eventId: string,
  odds: Record<string, string>,
): Array<{
  event_id: string;
  market_type: string;
  outcome_name: string;
  odds: number;
  bookmaker: string;
  point: number | null;
}> {
  const rows: Array<{
    event_id: string;
    market_type: string;
    outcome_name: string;
    odds: number;
    bookmaker: string;
    point: number | null;
  }> = [];

  for (const [key, value] of Object.entries(odds)) {
    const parsed = parseOddsEntry(key, value);
    if (!parsed) continue;

    rows.push({
      event_id: eventId,
      market_type: parsed.marketType,
      outcome_name: parsed.outcomeName,
      odds: parsed.price,
      bookmaker: 'BetOdds',
      point: parsed.point ?? null,
    });
  }

  return rows;
}

// ─── League mapping ──────────────────────────────────────────────

const LEAGUE_KEY_MAP: Record<string, string> = {
  'England - Premier League': 'soccer_epl',
  'Spain - La Liga': 'soccer_spain_la_liga',
  'Germany - Bundesliga': 'soccer_germany_bundesliga',
  'Italy - Serie A': 'soccer_italy_serie_a',
  'Poland - Ekstraklasa': 'soccer_poland_ekstraklasa',
  'Europe - Champions League': 'soccer_uefa_champs_league',
  'Europe - Europa League': 'soccer_uefa_europa_league',
  'Europe - Europa Conference League': 'soccer_uefa_europa_conference_league',
  'France - Ligue 1': 'soccer_france_ligue_one',
  'Netherlands - Eredivisie': 'soccer_netherlands_eredivisie',
  'Portugal - Primeira Liga': 'soccer_portugal_primeira_liga',
  'Turkey - Super Lig': 'soccer_turkey_super_league',
  'USA - MLS': 'soccer_usa_mls',
  'Brazil - Serie A': 'soccer_brazil_serie_a',
  'Argentina - Liga Profesional': 'soccer_argentina_primera_division',
};

/**
 * Map a BetOdds `country_leagues` string to a `sport_key`.
 * Falls back to a generated key like `soccer_usa_mls`.
 */
export function countryLeagueToSportKey(countryLeague: string): string {
  const mapped = LEAGUE_KEY_MAP[countryLeague];
  if (mapped) return mapped;

  return 'soccer_' + countryLeague
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_');
}

/**
 * Convert BetOdds status code to our app status.
 */
export function betOddsStatusToAppStatus(status: string): 'upcoming' | 'live' | 'finished' {
  switch (status) {
    case '1':
    case '2':
      return 'live';
    case '3':
      return 'finished';
    default:
      return 'upcoming';
  }
}

/**
 * Convert unix timestamp (seconds) to ISO string.
 */
export function unixToIso(unix: number): string {
  return new Date(unix * 1000).toISOString();
}
