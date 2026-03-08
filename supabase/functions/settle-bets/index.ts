// Edge Function: Automated bet settlement via SofaScore API
// Fetches finished match results, matches to pending bet selections (by date + team names),
// updates selection results for h2h, and finalizes bets when all selections are resolved.
// Intended to run every 15 minutes (cron).

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const SOFASCORE_BASE = 'https://www.sofascore.com/api/v1/sport/football/scheduled-events'
// Note: This URL often returns 200 from a browser or local script but 403 from Supabase (datacenter IP). If 403 persists, consider another data source or client-side fetch.

const PAST_MATCH_THRESHOLD_HOURS = 2

// Fuzzy alias thresholds:
//   AUTO_ALIAS_THRESHOLD – insert alias automatically when score >= this (very high confidence)
//   SUGGEST_THRESHOLD    – include candidate in unmatched_teams.candidates_json if score >= this
const AUTO_ALIAS_THRESHOLD = 0.55
const SUGGEST_THRESHOLD = 0.30

// SofaScore API response types (minimal)
interface SofaScoreEvent {
  status?: { type?: string; code?: number }
  homeTeam?: { name?: string }
  awayTeam?: { name?: string }
  homeScore?: { current?: number }
  awayScore?: { current?: number }
  winnerCode?: number
  startTimestamp?: number
}

interface SofaScoreResponse {
  events?: SofaScoreEvent[]
  data?: { events?: SofaScoreEvent[] }
}

interface MatchResult {
  homeScore: number
  awayScore: number
  winnerCode: number
  startTimestamp: number
}

interface PendingSelection {
  id: string
  bet_id: string
  event_id: string
  home_team: string
  away_team: string
  market_type: string
  selection: string
  commence_time: string
}

interface FuzzyCandidate {
  name: string
  score: number
}

// ─── Name normalization ──────────────────────────────────────────────────────

function removeDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * Base normalization only – no alias lookup.
 *
 * Rules:
 * - lowercase, trim, remove diacritics
 * - strip common club prefixes (fc/afc/ac/as/us/asd/ud/cd) at the start
 * - normalize U19–U24 notation (u-21 / u 20 / (u23) → u21, u20, u23, etc.)
 * - drop standalone "fc"/"afc"/"sc"/"cf" suffixes
 * - drop trailing years like "1892", "1932"
 * - collapse whitespace
 *
 * The result of this is used as the *key* stored in team_aliases.alias.
 */
function normalizeBase(name: string): string {
  let n = removeDiacritics((name ?? '').toLowerCase().trim())

  // Strip common club prefixes at the start (e.g. "as roma" → "roma")
  n = n.replace(/^(fc|afc|ac|as|asd|us|usd|ud|cd)\s+/, '')

  // Normalize U19–U24 spellings to single tokens (u-21, u 20, (u23) → u21, u20, u23)
  n = n.replace(/\bu[-\s]?(19|20|21|22|23|24)\b/gi, 'u$1')

  // Flatten parentheses so "(u23)" becomes "u23"
  n = n.replace(/[()]/g, ' ')

  // Drop common club suffixes (when they appear as separate trailing tokens)
  n = n.replace(/\s+(f\.?c\.?|a\.?f\.?c\.?|s\.?c\.?|c\.?f\.?)$/, '')

  // Drop trailing foundation year like "1892" / "1932"
  n = n.replace(/\s(18|19|20)\d{2}$/, '')

  // Final whitespace cleanup
  n = n.replace(/\s+/g, ' ').trim()

  return n
}

/**
 * Full normalization with alias lookup.
 * Used everywhere a canonical form is needed for matching.
 */
function normalizeForMatch(name: string, aliasMap: Map<string, string>): string {
  const base = normalizeBase(name)
  return aliasMap.get(base) ?? base
}

function matchKey(home: string, away: string, aliasMap: Map<string, string>): string {
  return `${normalizeForMatch(home, aliasMap)}|${normalizeForMatch(away, aliasMap)}`
}

// ─── Fuzzy scoring ────────────────────────────────────────────────────────────

/** Jaccard similarity on character bigrams (symmetric). Good for catching typos / minor differences. */
function jaccardBigrams(a: string, b: string): number {
  const bigrams = (s: string): Set<string> => {
    const set = new Set<string>()
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2))
    return set
  }
  const ba = bigrams(a)
  const bb = bigrams(b)
  if (ba.size === 0 && bb.size === 0) return 1
  if (ba.size === 0 || bb.size === 0) return 0
  let intersect = 0
  for (const bg of ba) if (bb.has(bg)) intersect++
  return intersect / (ba.size + bb.size - intersect)
}

/**
 * Bigram containment with length-ratio penalty (symmetric).
 * Rewards "atletico madrid" ↔ "atletico de madrid" (extra word) without
 * false-positiving "madrid" ↔ "real madrid" (completely different clubs).
 *
 * Formula: (intersection / shorter_set_size) * sqrt(shorter / longer)
 * "atletico madrid" (13 bigrams) vs "atletico de madrid" (16 bigrams) → ~0.90
 * "madrid"          (5 bigrams)  vs "real madrid"        (10 bigrams) → ~0.71
 */
function bigramLengthScore(a: string, b: string): number {
  const bigrams = (s: string): Set<string> => {
    const set = new Set<string>()
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2))
    return set
  }
  const ba = bigrams(a)
  const bb = bigrams(b)
  if (ba.size === 0 || bb.size === 0) return 0
  const [smaller, larger] = ba.size <= bb.size ? [ba, bb] : [bb, ba]
  let intersect = 0
  for (const bg of smaller) if (larger.has(bg)) intersect++
  const containment = intersect / smaller.size
  return containment * Math.sqrt(smaller.size / larger.size)
}

/** Dice coefficient on word tokens (symmetric). Good for extra/missing words. */
function tokenDice(a: string, b: string): number {
  const ta = a.split(/\s+/).filter(Boolean)
  const tb = b.split(/\s+/).filter(Boolean)
  if (ta.length === 0 && tb.length === 0) return 1
  if (ta.length === 0 || tb.length === 0) return 0
  const tbSet = new Set(tb)
  const intersect = ta.filter((t) => tbSet.has(t)).length
  return (2 * intersect) / (ta.length + tb.length)
}

/** Combined fuzzy score: max of bigram Jaccard, bigramLengthScore, and token Dice. */
function fuzzyScore(a: string, b: string): number {
  return Math.max(jaccardBigrams(a, b), bigramLengthScore(a, b), tokenDice(a, b))
}

/** Return top candidates from `pool` sorted by fuzzy score, filtered by SUGGEST_THRESHOLD. */
function findTopCandidates(query: string, pool: string[], topN = 5): FuzzyCandidate[] {
  return pool
    .map((name) => ({ name, score: fuzzyScore(query, name) }))
    .filter((c) => c.score >= SUGGEST_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
}

// ─── SofaScore helpers ────────────────────────────────────────────────────────

/** Consider event finished: SofaScore may use "finished" or "ended" or status.code 100. */
function isEventFinished(ev: SofaScoreEvent): boolean {
  const type = (ev.status?.type ?? '').toLowerCase()
  if (type === 'finished' || type === 'ended') return true
  if (ev.status?.code === 100) return true
  return false
}

/** Event has started (in-play or finished); used to upsert live_scores. */
function eventHasStarted(ev: SofaScoreEvent): boolean {
  const type = (ev.status?.type ?? '').toLowerCase()
  if (type === 'inplay' || type === 'live' || type === 'finished' || type === 'ended') return true
  if (ev.status?.code === 100) return true
  const startTs = ev.startTimestamp ?? 0
  if (startTs > 0 && startTs * 1000 < Date.now()) return true
  return false
}

/**
 * Build a result map for a single date: key = matchKey(home, away), value = MatchResult[].
 * If multiple matches have same home/away (rare), caller picks by closest startTimestamp to selection's commence_time.
 */
function buildResultMapForDate(events: SofaScoreEvent[], aliasMap: Map<string, string>): Map<string, MatchResult[]> {
  const byKey = new Map<string, MatchResult[]>()
  for (const ev of events) {
    if (!isEventFinished(ev)) continue
    const home = ev.homeTeam?.name ?? ''
    const away = ev.awayTeam?.name ?? ''
    if (!home || !away) continue
    const key = matchKey(home, away, aliasMap)
    const result: MatchResult = {
      homeScore: ev.homeScore?.current ?? 0,
      awayScore: ev.awayScore?.current ?? 0,
      winnerCode: ev.winnerCode ?? 0,
      startTimestamp: ev.startTimestamp ?? 0,
    }
    const list = byKey.get(key) ?? []
    list.push(result)
    byKey.set(key, list)
  }
  return byKey
}

/** Fetch SofaScore for date; returns result map, counts and status sample for diagnostics. */
async function fetchResultMapForDate(
  dateStr: string,
  aliasMap: Map<string, string>
): Promise<{
  map: Map<string, MatchResult[]>
  finishedCount: number
  totalEvents: number
  statusSample: string[]
}> {
  const url = `${SOFASCORE_BASE}/${dateStr}`
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': 'https://www.sofascore.com/',
      'Origin': 'https://www.sofascore.com',
    },
  })
  if (!res.ok) {
    console.warn(`SofaScore ${dateStr}: ${res.status} ${res.statusText}`)
    return { map: new Map(), finishedCount: 0, totalEvents: 0, statusSample: [`HTTP ${res.status}`] }
  }
  const data = (await res.json()) as SofaScoreResponse
  const events = data.events ?? data.data?.events ?? []
  if (events.length === 0 && data && typeof data === 'object') {
    const topKeys = Object.keys(data).join(', ')
    console.warn(`SofaScore ${dateStr}: 0 events. Response top-level keys: ${topKeys}`)
  }
  const statusSample = [...new Set(events.slice(0, 30).map((e) => `${e.status?.type ?? 'null'}(code:${e.status?.code ?? 'null'})`))]
  const map = buildResultMapForDate(events, aliasMap)
  const finishedCount = events.filter((e) => isEventFinished(e)).length
  if (events.length > 0 && finishedCount === 0 && statusSample.length > 0) {
    console.warn(`SofaScore ${dateStr}: ${events.length} events but 0 finished. Status sample: ${statusSample.join(', ')}`)
  }
  return { map, finishedCount, totalEvents: events.length, statusSample }
}

/** Pick the match whose startTimestamp is closest to selection's commence_time. */
function pickBestMatch(
  results: MatchResult[],
  commenceTimeIso: string
): MatchResult | null {
  if (results.length === 0) return null
  if (results.length === 1) return results[0]
  const targetMs = new Date(commenceTimeIso).getTime()
  return results.reduce((a, b) =>
    Math.abs(a.startTimestamp * 1000 - targetMs) <=
    Math.abs(b.startTimestamp * 1000 - targetMs)
      ? a
      : b
  )
}

/**
 * winnerCode: 1 = home win, 2 = away win, 3 = draw.
 * selection is home_team, away_team, or "Draw".
 */
function getH2HResult(
  homeTeam: string,
  awayTeam: string,
  selection: string,
  winnerCode: number
): 'won' | 'lost' {
  const actualSelection =
    winnerCode === 1 ? homeTeam : winnerCode === 2 ? awayTeam : 'Draw'
  return selection === actualSelection ? 'won' : 'lost'
}

function toDateStr(iso: string): string {
  const d = new Date(iso)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Get YYYY-MM-DD for a date offset by n days (UTC). */
function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Build result map and diagnostics from raw SofaScore events (e.g. from Raspberry Pi). */
function resultMapFromEvents(events: SofaScoreEvent[], aliasMap: Map<string, string>): {
  map: Map<string, MatchResult[]>
  finishedCount: number
  totalEvents: number
  statusSample: string[]
} {
  const statusSample = [...new Set(events.slice(0, 30).map((e) => `${e.status?.type ?? 'null'}(code:${e.status?.code ?? 'null'})`))]
  const map = buildResultMapForDate(events, aliasMap)
  const finishedCount = events.filter((e) => isEventFinished(e)).length
  return { map, finishedCount, totalEvents: events.length, statusSample }
}

/** Try to find a result for a selection across the date and ±1 day. */
function lookupMatch(
  s: PendingSelection,
  aliasMap: Map<string, string>,
  dateToResultMap: Map<string, Map<string, MatchResult[]>>
): MatchResult | null {
  const dateStr = toDateStr(s.commence_time)
  const key = matchKey(s.home_team, s.away_team, aliasMap)
  const candidates: MatchResult[] = []
  for (const d of [dateStr, addDays(dateStr, -1), addDays(dateStr, 1)]) {
    const resultMap = dateToResultMap.get(d)
    const list = resultMap?.get(key) ?? []
    candidates.push(...list)
  }
  return pickBestMatch(candidates, s.commence_time)
}

serve(async (req) => {
  try {
    let body: { eventsByDate?: Record<string, SofaScoreEvent[]> } = {}
    try {
      const raw = await req.text()
      if (raw?.trim()) body = JSON.parse(raw) as typeof body
    } catch {
      // ignore parse error; body stays {}
    }

    const cronSecret = Deno.env.get('SETTLE_CRON_SECRET')
    if (body.eventsByDate && body.eventsByDate !== null && typeof body.eventsByDate === 'object') {
      const providedSecret = req.headers.get('x-settle-cron-secret')
      if (cronSecret && providedSecret !== cronSecret) {
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid or missing x-settle-cron-secret' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      }
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    // Expire pending bets older than 1 day past last event start (refund stake, status = expired)
    let expiredCount = 0
    const { data: expiredResult, error: expireError } = await supabase.rpc('expire_stale_pending_bets')
    if (!expireError && typeof expiredResult === 'number') expiredCount = expiredResult
    if (expireError) console.warn('expire_stale_pending_bets failed:', expireError)

    // Load team aliases for name normalization (maps short/variant names to canonical forms)
    const { data: aliasRows } = await supabase.from('team_aliases').select('alias, canonical')
    const aliasMap = new Map<string, string>()
    for (const row of aliasRows ?? []) {
      aliasMap.set(row.alias as string, row.canonical as string)
    }

    const now = new Date()
    const cutoff = new Date(now.getTime() - PAST_MATCH_THRESHOLD_HOURS * 60 * 60 * 1000)
    const cutoffIso = cutoff.toISOString()

    // 1. Load pending bets and their pending selections (past matches only)
    const { data: pendingBets, error: betsError } = await supabase
      .from('bets')
      .select('id')
      .eq('status', 'pending')

    if (betsError) {
      console.error('Failed to load pending bets:', betsError)
      return new Response(
        JSON.stringify({ success: false, error: betsError.message }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const betIds = (pendingBets ?? []).map((b) => b.id)
    if (betIds.length === 0) {
      return new Response(
        JSON.stringify({ success: true, updated: 0, finalized: 0, message: 'No pending bets' }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }

    const { data: pendingSelections, error: selError } = await supabase
      .from('bet_selections')
      .select('id, bet_id, event_id, home_team, away_team, market_type, selection, commence_time')
      .in('bet_id', betIds)
      .eq('result', 'pending')
      .lt('commence_time', cutoffIso)

    if (selError) {
      console.error('Failed to load pending selections:', selError)
      return new Response(
        JSON.stringify({ success: false, error: selError.message }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const selections = (pendingSelections ?? []) as PendingSelection[]
    const h2hSelections = selections.filter((s) => s.market_type === 'h2h')
    if (h2hSelections.length === 0) {
      return new Response(
        JSON.stringify({ success: true, updated: 0, finalized: 0, message: 'No pending h2h selections' }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }

    // 2. Unique dates; fetch SofaScore for each date and adjacent days (timezone safety)
    const dateToSelections = new Map<string, PendingSelection[]>()
    for (const s of h2hSelections) {
      const d = toDateStr(s.commence_time)
      const list = dateToSelections.get(d) ?? []
      list.push(s)
      dateToSelections.set(d, list)
    }

    const allDatesToFetch = new Set<string>()
    for (const dateStr of dateToSelections.keys()) {
      allDatesToFetch.add(addDays(dateStr, -1))
      allDatesToFetch.add(dateStr)
      allDatesToFetch.add(addDays(dateStr, 1))
    }

    const dateToResultMap = new Map<string, Map<string, MatchResult[]>>()
    const finishedCountPerDate: Record<string, number> = {}
    const totalEventsPerDate: Record<string, number> = {}
    const statusSamplePerDate: Record<string, string[]> = {}

    if (body.eventsByDate && body.eventsByDate !== null && typeof body.eventsByDate === 'object') {
      // Use pre-fetched events (e.g. from Raspberry Pi on residential IP)
      for (const dateStr of allDatesToFetch) {
        const events = body.eventsByDate[dateStr] ?? []
        const { map, finishedCount, totalEvents, statusSample } = resultMapFromEvents(events, aliasMap)
        dateToResultMap.set(dateStr, map)
        finishedCountPerDate[dateStr] = finishedCount
        totalEventsPerDate[dateStr] = totalEvents
        statusSamplePerDate[dateStr] = statusSample
      }
      // Upsert live_scores for all started events (in-play or finished)
      for (const dateStr of Object.keys(body.eventsByDate)) {
        const events = body.eventsByDate[dateStr] ?? []
        for (const ev of events) {
          const home = ev.homeTeam?.name ?? ''
          const away = ev.awayTeam?.name ?? ''
          if (!home || !away || !eventHasStarted(ev)) continue
          const key = matchKey(home, away, aliasMap)
          const startTs = ev.startTimestamp ?? 0
          const homeScore = ev.homeScore?.current ?? 0
          const awayScore = ev.awayScore?.current ?? 0
          const status = isEventFinished(ev) ? 'finished' : 'live'
          await supabase.from('live_scores').upsert(
            {
              event_date: dateStr,
              match_key: key,
              start_timestamp: startTs,
              home_score: homeScore,
              away_score: awayScore,
              status,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'event_date,match_key,start_timestamp' }
          )
        }
      }
      // Prune old rows (keep last 2 days)
      const today = new Date()
      const pruneDate = new Date(today)
      pruneDate.setUTCDate(pruneDate.getUTCDate() - 2)
      const pruneDateStr = pruneDate.toISOString().slice(0, 10)
      await supabase.from('live_scores').delete().lt('event_date', pruneDateStr)
    } else {
      // Fetch from SofaScore (may 403 from Supabase datacenter IP)
      for (const dateStr of allDatesToFetch) {
        const { map, finishedCount, totalEvents, statusSample } = await fetchResultMapForDate(dateStr, aliasMap)
        dateToResultMap.set(dateStr, map)
        finishedCountPerDate[dateStr] = finishedCount
        totalEventsPerDate[dateStr] = totalEvents
        statusSamplePerDate[dateStr] = statusSample
        await new Promise((r) => setTimeout(r, 300))
      }
    }

    // 3. Collect all unique canonical team names seen across all SofaScore result maps.
    //    These are normalized+aliased names (the canonical side), used for fuzzy matching.
    const sofascoreNamesSet = new Set<string>()
    for (const resultMap of dateToResultMap.values()) {
      for (const key of resultMap.keys()) {
        for (const name of key.split('|')) {
          if (name) sofascoreNamesSet.add(name)
        }
      }
    }
    const sofascoreNamesList = [...sofascoreNamesSet]

    // 4. First pass: match each selection with the current aliasMap.
    const updates: { selectionId: string; result: 'won' | 'lost' }[] = []
    const noMatchSelections: PendingSelection[] = []

    for (const s of h2hSelections) {
      const matchResult = lookupMatch(s, aliasMap, dateToResultMap)
      if (!matchResult) {
        noMatchSelections.push(s)
        continue
      }
      const result = getH2HResult(s.home_team, s.away_team, s.selection, matchResult.winnerCode)
      updates.push({ selectionId: s.id, result })
    }

    // 5. Fuzzy resolution pass for no-match selections.
    //    For each unresolved team name, run fuzzy matching against all Sofascore canonical names.
    //    High-confidence matches are auto-inserted into team_aliases; the rest are logged.
    const newAliases: { alias: string; canonical: string }[] = []
    const unmatchedRows: Array<{
      alias: string
      date_str: string
      suggestion: string | null
      suggestion_score: number | null
      candidates_json: FuzzyCandidate[]
      auto_resolved: boolean
    }> = []
    const processedAliases = new Set<string>() // avoid duplicate work within this run

    let autoResolvedCount = 0

    if (noMatchSelections.length > 0 && sofascoreNamesList.length > 0) {
      for (const s of noMatchSelections) {
        const dateStr = toDateStr(s.commence_time)

        // Check each team name in the selection independently
        for (const rawName of [s.home_team, s.away_team]) {
          const base = normalizeBase(rawName)

          // Skip if already in aliasMap or already processed this run
          if (aliasMap.has(base) || processedAliases.has(base)) continue

          // Skip if the base name already matches a Sofascore canonical directly
          if (sofascoreNamesSet.has(base)) continue

          processedAliases.add(base)

          const candidates = findTopCandidates(base, sofascoreNamesList)
          const top = candidates[0] ?? null

          if (top && top.score >= AUTO_ALIAS_THRESHOLD) {
            // High confidence – auto-insert the alias
            aliasMap.set(base, top.name)
            newAliases.push({ alias: base, canonical: top.name })
            unmatchedRows.push({
              alias: base,
              date_str: dateStr,
              suggestion: top.name,
              suggestion_score: top.score,
              candidates_json: candidates,
              auto_resolved: true,
            })
            autoResolvedCount++
            console.log(`[fuzzy] auto-alias: "${base}" → "${top.name}" (score ${top.score.toFixed(3)})`)
          } else {
            // Low confidence – log for manual review
            unmatchedRows.push({
              alias: base,
              date_str: dateStr,
              suggestion: top?.name ?? null,
              suggestion_score: top?.score ?? null,
              candidates_json: candidates,
              auto_resolved: false,
            })
            console.log(
              `[fuzzy] no-match: "${base}" – top candidate: "${top?.name ?? 'none'}" (score ${(top?.score ?? 0).toFixed(3)})`
            )
          }
        }
      }

      // Persist new auto-aliases to DB so they survive across runs
      if (newAliases.length > 0) {
        const { error } = await supabase
          .from('team_aliases')
          .upsert(newAliases, { onConflict: 'alias' })
        if (error) console.error('Failed to upsert new aliases:', error)
      }

      // Persist unmatched_teams rows (both auto-resolved and pending manual review)
      if (unmatchedRows.length > 0) {
        const { error } = await supabase
          .from('unmatched_teams')
          .upsert(unmatchedRows, { onConflict: 'alias,date_str' })
        if (error) console.error('Failed to upsert unmatched_teams:', error)
      }

      // Second pass: retry previously-unmatched selections using the updated aliasMap
      for (const s of noMatchSelections) {
        const matchResult = lookupMatch(s, aliasMap, dateToResultMap)
        if (!matchResult) continue
        const result = getH2HResult(s.home_team, s.away_team, s.selection, matchResult.winnerCode)
        updates.push({ selectionId: s.id, result })
      }
    }

    // Build sample of remaining no-matches (after fuzzy pass) for debug output
    const sampleNoMatch: Array<{ home_team: string; away_team: string; dateStr: string; matchKey: string }> = []
    const MAX_SAMPLE = 5
    for (const s of noMatchSelections) {
      // Selection is still unresolved only if it wasn't added to updates in the second pass
      const resolved = updates.some((u) => u.selectionId === s.id)
      if (!resolved && sampleNoMatch.length < MAX_SAMPLE) {
        const dateStr = toDateStr(s.commence_time)
        sampleNoMatch.push({
          home_team: s.home_team,
          away_team: s.away_team,
          dateStr,
          matchKey: matchKey(s.home_team, s.away_team, aliasMap),
        })
      }
    }

    // Build a sample of SofaScore keys from first date we have (for debugging name mismatch)
    let sofascoreKeysSample: string[] = []
    const firstDate = [...dateToSelections.keys()][0]
    if (firstDate) {
      const m = dateToResultMap.get(firstDate)
      if (m) sofascoreKeysSample = [...m.keys()].slice(0, 15)
    }

    // 6. Batch update bet_selections
    for (const { selectionId, result } of updates) {
      const { error } = await supabase
        .from('bet_selections')
        .update({ result })
        .eq('id', selectionId)
      if (error) console.error('Update selection failed:', selectionId, error)
    }

    // 7. For each bet that had at least one updated selection, call finalize_bet_if_complete
    const affectedBetIds = [...new Set(updates.map((u) => h2hSelections.find((s) => s.id === u.selectionId)?.bet_id).filter(Boolean))] as string[]
    let finalizedCount = 0
    for (const betId of affectedBetIds) {
      const { data: rpcData, error: rpcError } = await supabase.rpc('finalize_bet_if_complete', {
        p_bet_id: betId,
      })
      if (rpcError) {
        console.error('finalize_bet_if_complete failed:', betId, rpcError)
        continue
      }
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData
      if (row?.finalized) finalizedCount += 1
    }

    return new Response(
      JSON.stringify({
        success: true,
        updated: updates.length,
        finalized: finalizedCount,
        pendingSelections: h2hSelections.length,
        debug: {
          pendingCount: h2hSelections.length,
          datesQueried: [...allDatesToFetch],
          finishedCountPerDate,
          totalEventsPerDate,
          statusSamplePerDate,
          fuzzy: {
            autoResolved: autoResolvedCount,
            newAliases: newAliases.map((a) => `${a.alias} → ${a.canonical}`),
            pendingManualReview: unmatchedRows.filter((r) => !r.auto_resolved).length,
          },
          expiredStaleBets: expiredCount,
          sampleNoMatch,
          sofascoreKeysSample,
        },
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('settle-bets error:', err)
    return new Response(
      JSON.stringify({ success: false, error: String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
