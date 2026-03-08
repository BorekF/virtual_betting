import { supabase } from './supabase';
import { LeaderboardEntry, LeaderboardStats, LeaderboardPeriod } from '../types';

/**
 * Get leaderboard entries for a specific period
 */
export const getLeaderboard = async (
  period: LeaderboardPeriod = 'all-time',
  limit: number = 100
): Promise<{ data: LeaderboardEntry[] | null; error: string | null }> => {
  try {
    const { data, error } = await supabase
      .from('leaderboard_stats')
      .select('*')
      .eq('show_on_leaderboard', true)
      .order(
        period === 'all-time' 
          ? 'all_time_rank' 
          : period === 'monthly' 
          ? 'monthly_rank' 
          : 'daily_rank',
        { ascending: true }
      )
      .limit(limit);

    if (error) throw error;

    // Transform data to LeaderboardEntry format
    const entries: LeaderboardEntry[] = (data || []).map((stat: LeaderboardStats) => {
      const periodData = 
        period === 'all-time'
          ? {
              rank: stat.all_time_rank,
              net_profit: stat.all_time_profit,
              total_bets: stat.all_time_bets,
              total_won: stat.all_time_won,
              total_staked: stat.all_time_staked,
            }
          : period === 'monthly'
          ? {
              rank: stat.monthly_rank,
              net_profit: stat.monthly_profit,
              total_bets: stat.monthly_bets,
              total_won: stat.monthly_won,
              total_staked: stat.monthly_staked,
            }
          : {
              rank: stat.daily_rank,
              net_profit: stat.daily_profit,
              total_bets: stat.daily_bets,
              total_won: stat.daily_won,
              total_staked: stat.daily_staked,
            };

      return {
        user_id: stat.user_id,
        nickname: stat.nickname,
        win_rate: stat.win_rate,
        ...periodData,
      };
    });

    return { data: entries, error: null };
  } catch (error: any) {
    console.error('Error fetching leaderboard:', error);
    return { data: null, error: error.message || 'Failed to fetch leaderboard' };
  }
};

/**
 * Get user's rank and stats for a specific period
 */
export const getUserRank = async (
  userId: string,
  period: LeaderboardPeriod = 'all-time'
): Promise<{ data: LeaderboardEntry | null; error: string | null }> => {
  try {
    const { data, error } = await supabase
      .from('leaderboard_stats')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      // User might not be on leaderboard yet
      if (error.code === 'PGRST116') {
        return { data: null, error: 'Not on leaderboard' };
      }
      throw error;
    }

    if (!data) return { data: null, error: 'User not found' };

    const stat = data as LeaderboardStats;
    const periodData = 
      period === 'all-time'
        ? {
            rank: stat.all_time_rank,
            net_profit: stat.all_time_profit,
            total_bets: stat.all_time_bets,
            total_won: stat.all_time_won,
            total_staked: stat.all_time_staked,
          }
        : period === 'monthly'
        ? {
            rank: stat.monthly_rank,
            net_profit: stat.monthly_profit,
            total_bets: stat.monthly_bets,
            total_won: stat.monthly_won,
            total_staked: stat.monthly_staked,
          }
        : {
            rank: stat.daily_rank,
            net_profit: stat.daily_profit,
            total_bets: stat.daily_bets,
            total_won: stat.daily_won,
            total_staked: stat.daily_staked,
          };

    const entry: LeaderboardEntry = {
      user_id: stat.user_id,
      nickname: stat.nickname,
      win_rate: stat.win_rate,
      ...periodData,
    };

    return { data: entry, error: null };
  } catch (error: any) {
    console.error('Error fetching user rank:', error);
    return { data: null, error: error.message || 'Failed to fetch user rank' };
  }
};

/**
 * Check if a nickname is available
 */
export const checkNicknameAvailability = async (
  nickname: string,
  currentUserId?: string
): Promise<{ available: boolean; error: string | null }> => {
  try {
    const { data, error } = await supabase.rpc('check_nickname_available', {
      p_nickname: nickname,
      p_user_id: currentUserId || null,
    });

    if (error) throw error;

    return { available: data as boolean, error: null };
  } catch (error: any) {
    console.error('Error checking nickname availability:', error);
    return { available: false, error: error.message || 'Failed to check nickname' };
  }
};

/**
 * Update user's leaderboard preferences
 */
export const updateLeaderboardPreferences = async (
  userId: string,
  nickname: string,
  showOnLeaderboard: boolean
): Promise<{ success: boolean; message: string; error: string | null }> => {
  try {
    const { data, error } = await supabase.rpc('update_leaderboard_preferences', {
      p_user_id: userId,
      p_nickname: nickname,
      p_show_on_leaderboard: showOnLeaderboard,
    });

    if (error) throw error;

    const result = data as Array<{ success: boolean; message: string }>;
    if (result && result.length > 0) {
      const { success, message } = result[0];
      return { success, message, error: success ? null : message };
    }

    return { success: true, message: 'Preferences updated', error: null };
  } catch (error: any) {
    console.error('Error updating leaderboard preferences:', error);
    return { 
      success: false, 
      message: '', 
      error: error.message || 'Failed to update preferences' 
    };
  }
};

/**
 * Manually refresh leaderboard statistics
 */
export const refreshLeaderboardStats = async (): Promise<{ success: boolean; error: string | null }> => {
  try {
    const { error } = await supabase.rpc('refresh_leaderboard_stats');

    if (error) throw error;

    return { success: true, error: null };
  } catch (error: any) {
    console.error('Error refreshing leaderboard:', error);
    return { success: false, error: error.message || 'Failed to refresh leaderboard' };
  }
};


