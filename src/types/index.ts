export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  currency: string;
  preferred_language: string;
  nickname: string | null;
  show_on_leaderboard: boolean;
  created_at: string;
  updated_at: string;
}

export type BetStatus = 'pending' | 'won' | 'lost' | 'void' | 'expired';
export type BetType = 'single' | 'accumulator';
export type SelectionResult = 'pending' | 'won' | 'lost' | 'void' | 'expired';

export interface Bet {
  id: string;
  user_id: string;
  stake: number;
  total_odds: number;
  potential_win: number;
  status: BetStatus;
  bet_type: BetType;
  placed_at: string;
  settled_at: string | null;
  selections: BetSelection[];
}

export interface BetSelection {
  id: string;
  bet_id: string;
  event_id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  market_type: string;
  selection: string;
  odds: number;
  result: SelectionResult;
}

export interface LiveScoreEntry {
  home_score: number;
  away_score: number;
  status: 'live' | 'finished';
}

export type SelectionLiveScoreMap = Record<string, LiveScoreEntry>;

export type EventStatus = 'upcoming' | 'live' | 'finished';

export interface Event {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: Bookmaker[];
  betodds_mid?: string;
  status?: EventStatus;
  minutes?: number;
  periodTXT?: string;
  score?: string;
  home_score?: string;
  away_score?: string;
  country_leagues?: string;
  importancy?: number;
}

export interface Bookmaker {
  key: string;
  title: string;
  last_update?: string;
  markets: Market[];
}

export interface Market {
  key: string;
  last_update?: string;
  outcomes: Outcome[];
}

export interface Outcome {
  name: string;
  price: number;
  point?: number;
}

export interface BetSlipSelection {
  eventId: string;
  sportKey: string;
  sportTitle: string;
  commenceTime: string;
  homeTeam: string;
  awayTeam: string;
  marketType: string;
  selection: string;
  odds: number;
  bookmaker: string;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export type LeaderboardPeriod = 'all-time' | 'monthly' | 'daily';

export interface LeaderboardEntry {
  user_id: string;
  nickname: string;
  rank: number;
  net_profit: number;
  total_bets: number;
  win_rate: number;
  total_won: number;
  total_staked: number;
}

export interface LeaderboardStats {
  user_id: string;
  nickname: string;
  show_on_leaderboard?: boolean;
  all_time_bets: number;
  all_time_profit: number;
  all_time_won: number;
  all_time_staked: number;
  monthly_bets: number;
  monthly_profit: number;
  monthly_won: number;
  monthly_staked: number;
  daily_bets: number;
  daily_profit: number;
  daily_won: number;
  daily_staked: number;
  win_rate: number;
  all_time_rank: number;
  monthly_rank: number;
  daily_rank: number;
}

export interface League {
  id: string;
  name: string;
  invite_code: string;
  created_by: string | null;
  created_at: string;
}
