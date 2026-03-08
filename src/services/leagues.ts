import { supabase } from './supabase';
import { League, LeaderboardEntry, LeaderboardPeriod } from '../types';

export interface CreateLeagueResult {
  data: League | null;
  error: string | null;
}

export interface JoinLeagueResult {
  success: boolean;
  message: string;
  league: League | null;
  error: string | null;
}

/**
 * Create a new private league. Creator is added as first member.
 */
export const createLeague = async (name: string): Promise<CreateLeagueResult> => {
  try {
    const { data, error } = await supabase.rpc('create_league', {
      p_name: name.trim(),
    });

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { data: null, error: 'Failed to create league' };
    }

    const league: League = {
      id: row.id,
      name: row.name,
      invite_code: row.invite_code,
      created_by: row.created_by ?? null,
      created_at: row.created_at,
    };

    return { data: league, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create league';
    return { data: null, error: message };
  }
};

/**
 * Join a league by invite code.
 */
export const joinLeague = async (inviteCode: string): Promise<JoinLeagueResult> => {
  try {
    const { data, error } = await supabase.rpc('join_league', {
      p_invite_code: inviteCode.trim(),
    });

    if (error) {
      console.warn('join_league RPC error:', error.code, error.message, error.details);
      throw error;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { success: false, message: 'Invalid response', league: null, error: null };
    }

    const success = row.success === true;
    const league: League | null =
      row.league_id && row.league_name
        ? {
            id: row.league_id,
            name: row.league_name,
            invite_code: inviteCode.trim(),
            created_by: null,
            created_at: '',
          }
        : null;

    return {
      success,
      message: row.message ?? (success ? 'Joined league' : 'Invalid code'),
      league,
      error: success ? null : (row.message ?? 'Failed to join'),
    };
  } catch (err: unknown) {
    const supabaseErr = err as { code?: string; message?: string; details?: string };
    const message =
      typeof supabaseErr?.message === 'string'
        ? supabaseErr.message
        : err instanceof Error
          ? err.message
          : 'Failed to join league';
    console.warn('joinLeague failed:', err);
    return { success: false, message, league: null, error: message };
  }
};

/**
 * Get leagues the current user is a member of.
 */
export const getMyLeagues = async (userId: string): Promise<{ data: League[]; error: string | null }> => {
  try {
    // Fetch memberships first, then leagues (avoids PostgREST join/RLS edge cases)
    const { data: memberships, error: membersError } = await supabase
      .from('league_members')
      .select('league_id')
      .eq('user_id', userId);

    if (membersError) {
      console.warn('getMyLeagues league_members error:', membersError.code, membersError.message);
      throw membersError;
    }

    if (!memberships?.length) {
      return { data: [], error: null };
    }

    const leagueIds = [...new Set(memberships.map((m: { league_id: string }) => m.league_id))];
    const { data: leaguesData, error: leaguesError } = await supabase
      .from('leagues')
      .select('id, name, invite_code, created_by, created_at')
      .in('id', leagueIds);

    if (leaguesError) {
      console.warn('getMyLeagues leagues error:', leaguesError.code, leaguesError.message);
      throw leaguesError;
    }

    const leagues: League[] = (leaguesData ?? []).map((l: Record<string, unknown>) => ({
      id: l.id as string,
      name: l.name as string,
      invite_code: l.invite_code as string,
      created_by: (l.created_by as string) ?? null,
      created_at: l.created_at as string,
    }));

    return { data: leagues, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch leagues';
    console.warn('getMyLeagues failed:', err);
    return { data: [], error: message };
  }
};

/**
 * Get a single league by id. User must be a member.
 */
export const getLeague = async (leagueId: string): Promise<{ data: League | null; error: string | null }> => {
  try {
    const { data, error } = await supabase.from('leagues').select('*').eq('id', leagueId).single();

    if (error) {
      if (error.code === 'PGRST116') return { data: null, error: null };
      throw error;
    }

    if (!data) return { data: null, error: null };

    const league: League = {
      id: data.id,
      name: data.name,
      invite_code: data.invite_code,
      created_by: data.created_by ?? null,
      created_at: data.created_at,
    };

    return { data: league, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch league';
    return { data: null, error: message };
  }
};

/**
 * Get leaderboard for a league for the given period. User must be a member.
 */
export const getLeagueLeaderboard = async (
  leagueId: string,
  period: LeaderboardPeriod = 'all-time'
): Promise<{ data: LeaderboardEntry[] | null; error: string | null }> => {
  try {
    const { data, error } = await supabase.rpc('get_league_leaderboard', {
      p_league_id: leagueId,
      p_period: period,
    });

    if (error) {
      console.warn('get_league_leaderboard RPC error:', error.code, error.message);
      throw error;
    }

    const entries: LeaderboardEntry[] = (data ?? []).map((row: Record<string, unknown>) => ({
      user_id: row.user_id as string,
      nickname: (row.nickname as string) ?? '—',
      rank: Number(row.rank) ?? 0,
      net_profit: Number(row.net_profit) ?? 0,
      total_bets: Number(row.total_bets) ?? 0,
      win_rate: Number(row.win_rate) ?? 0,
      total_won: Number(row.total_won) ?? 0,
      total_staked: Number(row.total_staked) ?? 0,
    }));

    return { data: entries, error: null };
  } catch (err: unknown) {
    const msg = typeof (err as { message?: string })?.message === 'string'
      ? (err as { message: string }).message
      : err instanceof Error
        ? err.message
        : 'Failed to fetch league leaderboard';
    return { data: null, error: msg };
  }
};

/**
 * Leave a league. User can leave their own membership; owner can leave (league stays).
 */
export const leaveLeague = async (
  leagueId: string,
  userId: string
): Promise<{ success: boolean; error: string | null }> => {
  try {
    const { error } = await supabase.from('league_members').delete().eq('league_id', leagueId).eq('user_id', userId);

    if (error) throw error;

    return { success: true, error: null };
  } catch (err: unknown) {
    const msg = typeof (err as { message?: string })?.message === 'string'
      ? (err as { message: string }).message
      : err instanceof Error ? err.message : 'Failed to leave league';
    console.warn('leaveLeague failed:', err);
    return { success: false, error: msg };
  }
};
