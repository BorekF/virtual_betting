export const calculatePotentialWin = (stake: number, odds: number): number => {
  return stake * odds;
};

export const calculateTotalOdds = (oddsArray: number[]): number => {
  return oddsArray.reduce((total, odds) => total * odds, 1);
};

export const formatCurrency = (amount: number): string => {
  return amount.toFixed(2);
};

export const formatOdds = (odds: number): string => {
  return odds.toFixed(2);
};

/** Returns UTC offset in hours for Warsaw (CET=+1 / CEST=+2) for a given UTC date. */
function getWarsawOffsetHours(utcDate: Date): number {
  const y = utcDate.getUTCFullYear();
  // DST start: last Sunday of March at 01:00 UTC
  const mar = new Date(Date.UTC(y, 2, 31, 1, 0, 0));
  mar.setUTCDate(31 - mar.getUTCDay());
  // DST end: last Sunday of October at 01:00 UTC
  const oct = new Date(Date.UTC(y, 9, 31, 1, 0, 0));
  oct.setUTCDate(31 - oct.getUTCDay());
  return utcDate >= mar && utcDate < oct ? 2 : 1;
}

/**
 * Returns a new Date shifted to Warsaw local time, stored as UTC.
 * Use getUTC* methods on the result to read Warsaw hours/minutes/date.
 */
export function toWarsawDate(utcDate: Date): Date {
  return new Date(utcDate.getTime() + getWarsawOffsetHours(utcDate) * 3_600_000);
}

export const formatDateTime = (dateString: string): string => {
  const w = toWarsawDate(new Date(dateString));
  // timeZone:'UTC' is universally supported; the Warsaw shift is already baked in above
  return w.toLocaleString('pl-PL', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
};

export const hasEventStarted = (commenceTime: string): boolean => {
  return new Date(commenceTime) <= new Date();
};

export const getTimeUntilEvent = (commenceTime: string): string => {
  const now = new Date();
  const commence = new Date(commenceTime);
  const diff = commence.getTime() - now.getTime();

  if (diff < 0) return 'Live';

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d`;
  if (hours > 0) return `${hours}h`;

  const minutes = Math.floor(diff / (1000 * 60));
  return `${minutes}m`;
};

export const validateStake = (stake: number, balance: number): {
  valid: boolean;
  error?: string;
} => {
  if (stake <= 0) {
    return { valid: false, error: 'Stake must be greater than 0' };
  }
  if (stake > balance) {
    return { valid: false, error: 'Insufficient balance' };
  }
  return { valid: true };
};

/** Combined odds = 1 / (1/odds1 + 1/odds2) */
export const calculateDoubleChanceOdds = (odds1: number, odds2: number): number => {
  return 1 / (1 / odds1 + 1 / odds2);
};

/** Opposite odds = 1 / (1 - 1/odds) */
export const calculateOppositeOdds = (odds: number): number => {
  const oppositeProbability = 1 - 1 / odds;
  if (oppositeProbability <= 0 || oppositeProbability >= 1) return 2.0;
  return 1 / oppositeProbability;
};

function normalizeTeamName(name: string): string {
  return (name ?? '').toLowerCase().trim();
}

/**
 * Simple match key (lowercase only). For live_scores lookup use getMatchKeyForLiveScores
 * from teamNameNormalization (aligns with settle-bets normalization + aliases).
 */
export function getMatchKey(homeTeam: string, awayTeam: string): string {
  return `${normalizeTeamName(homeTeam)}|${normalizeTeamName(awayTeam)}`;
}

/** YYYY-MM-DD in UTC — must align with settle-bets date handling. */
export function getEventDateStr(commenceTime: string): string {
  const d = new Date(commenceTime);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
