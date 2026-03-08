/**
 * Team name normalization for live_scores match key lookup.
 * Must stay in sync with settle-bets Edge Function (normalizeBase + alias lookup).
 */

function removeDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Base normalization — no alias lookup.
 * Same rules as settle-bets normalizeBase.
 */
export function normalizeBase(name: string): string {
  let n = removeDiacritics((name ?? '').toLowerCase().trim());

  n = n.replace(/^(fc|afc|ac|as|asd|us|usd|ud|cd)\s+/, '');
  n = n.replace(/\bu[-\s]?(19|20|21|22|23|24)\b/gi, 'u$1');
  n = n.replace(/[()]/g, ' ');
  n = n.replace(/\s+(f\.?c\.?|a\.?f\.?c\.?|s\.?c\.?|c\.?f\.?)$/, '');
  n = n.replace(/\s(18|19|20)\d{2}$/, '');
  n = n.replace(/\s+/g, ' ').trim();

  return n;
}

/**
 * Full normalization with alias lookup.
 * Used for building match keys that align with live_scores (written by settle-bets).
 */
export function normalizeForMatch(
  name: string,
  aliasMap: Map<string, string>
): string {
  const base = normalizeBase(name);
  return aliasMap.get(base) ?? base;
}

/**
 * Match key for live_scores lookup.
 * Must produce the same format as settle-bets matchKey().
 */
export function getMatchKeyForLiveScores(
  homeTeam: string,
  awayTeam: string,
  aliasMap: Map<string, string>
): string {
  return `${normalizeForMatch(homeTeam, aliasMap)}|${normalizeForMatch(awayTeam, aliasMap)}`;
}
