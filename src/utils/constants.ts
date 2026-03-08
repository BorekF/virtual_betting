export const APP_CONFIG = {
  INITIAL_WALLET_BALANCE: Number(process.env.EXPO_PUBLIC_INITIAL_WALLET_BALANCE) || 10000,
  CURRENCY_SYMBOL: 'zł',
  CURRENCY_NAME: 'Coins',
};

export interface League {
  id: string;
  name: string;
  sportKey: string;
  icon: string;
}

export const FOOTBALL_LEAGUES: League[] = [
  { id: 'all', name: 'Piłka nożna – cała oferta', sportKey: 'all_football', icon: '⚽' },
  { id: 'europa_league', name: 'Liga Europy', sportKey: 'soccer_uefa_europa_league', icon: '🇪🇺' },
  { id: 'conference_league', name: 'Liga Konferencji', sportKey: 'soccer_uefa_europa_conference_league', icon: '🇪🇺' },
  { id: 'la_liga', name: 'La Liga', sportKey: 'soccer_spain_la_liga', icon: '🇪🇸' },
  { id: 'premier_league', name: 'Premier League', sportKey: 'soccer_epl', icon: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'ekstraklasa', name: 'Ekstraklasa', sportKey: 'soccer_poland_ekstraklasa', icon: '🇵🇱' },
  { id: 'bundesliga', name: 'Bundesliga', sportKey: 'soccer_germany_bundesliga', icon: '🇩🇪' },
  { id: 'serie_a', name: 'Serie A', sportKey: 'soccer_italy_serie_a', icon: '🇮🇹' },
  { id: 'champions_league', name: 'Liga Mistrzów', sportKey: 'soccer_uefa_champs_league', icon: '⭐' },
];

export const ALL_FOOTBALL_KEYS = FOOTBALL_LEAGUES
  .filter(league => league.id !== 'all')
  .map(league => league.sportKey);

export const MARKET_LABELS: Record<string, string> = {
  h2h: 'Match Winner',
  double_chance: 'Double Chance',
  draw_no_bet: 'Draw No Bet',
  spreads: 'Handicap',
  totals: 'Over/Under Goals',
  btts: 'Both Teams To Score',
  alternate_totals: 'Over/Under Goals',
  home_totals: 'Home Team Goals',
  away_totals: 'Away Team Goals',
  '1st_half_totals': '1st Half Over/Under',
  '2nd_half_totals': '2nd Half Over/Under',
  '1st_half_btts': '1st Half Both Teams To Score',
  exact_goals: 'Exact Total Goals',
  home_exact_goals: 'Home Exact Goals',
  away_exact_goals: 'Away Exact Goals',
  '1st_half_result': '1st Half Goals',
  '2nd_half_result': '2nd Half Goals',
  home_1st_half_totals: 'Home 1st Half Goals',
  away_1st_half_totals: 'Away 1st Half Goals',
  team_totals: 'Team Totals',
};

/** Format API period shorthand (e.g. "1st", "2nd") for live display. */
export function formatLivePeriodLabel(periodTXT: string): string {
  const t = periodTXT.trim();
  if (t === '1st') return '1st half';
  if (t === '2nd') return '2nd half';
  if (t.toLowerCase() === 'ht') return 'Half time';
  return periodTXT;
}

export const COLORS = {
  primary: '#00E676',
  secondary: '#1E88E5',
  background: '#121212',
  backgroundDark: '#0f2319',
  surface: '#1E1E1E',
  card: '#2A2A2A',
  cardDark: '#1c3733',
  text: '#FFFFFF',
  textSecondary: '#B0B0B0',
  success: '#4CAF50',
  error: '#F44336',
  warning: '#FF9800',
  info: '#2196F3',
  border: '#3A3A3A',
};

export const MYBETS_THEME = {
  background: '#0d1b2a',
  primary: '#6366f1',
  primaryLight: '#818cf8',
  card: '#132238',
  cardBorder: 'rgba(99, 102, 241, 0.1)',
  cardDivider: 'rgba(99, 102, 241, 0.05)',
  iconBg: 'rgba(99, 102, 241, 0.1)',
  tabBg: 'rgba(99, 102, 241, 0.05)',
  progressBadge: 'rgba(99, 102, 241, 0.1)',
  emptyCircleBg: 'rgba(99, 102, 241, 0.1)',
  emptyIconTint: 'rgba(99, 102, 241, 0.4)',
  buttonBg: '#4f46e5',
  success: '#10b981',
};

export const STATUS_COLORS = {
  pending: COLORS.info,
  won: COLORS.success,
  lost: COLORS.error,
  void: COLORS.warning,
  expired: COLORS.textSecondary,
};
