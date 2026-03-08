/** Selection shape for ensure-aliases call (team names + time). */
export interface SelectionForAliases {
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
}

/** Call after placing a bet: fuzzy-match team names against live_scores canonicals; add alias if ≥82%. */
export const ensureAliasesForSelections = async (
  selections: SelectionForAliases[]
): Promise<{ added: number }> => {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || selections.length === 0) return { added: 0 };
  try {
    const res = await fetch(`${url}/functions/v1/ensure-aliases-for-selection`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        selections: selections.map((s) => ({
          home_team: s.homeTeam,
          away_team: s.awayTeam,
          commence_time: s.commenceTime,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) return { added: 0 };
    return { added: data.added ?? 0 };
  } catch {
    return { added: 0 };
  }
};
