// Edge Function: When a bet is placed, fuzzy-match selection team names against
// canonical names from live_scores (SofaScore). If score >= 82%, add alias so live
// score display and settlement can match.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const AUTO_ALIAS_THRESHOLD = 0.82
const SUGGEST_THRESHOLD = 0.30

interface SelectionInput {
  home_team: string
  away_team: string
  commence_time: string
}

// ─── Normalization (same as settle-bets) ─────────────────────────────────────

function removeDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function normalizeBase(name: string): string {
  let n = removeDiacritics((name ?? '').toLowerCase().trim())
  n = n.replace(/^(fc|afc|ac|as|asd|us|usd|ud|cd)\s+/, '')
  n = n.replace(/\bu[-\s]?(19|20|21|22|23|24)\b/gi, 'u$1')
  n = n.replace(/[()]/g, ' ')
  n = n.replace(/\s+(f\.?c\.?|a\.?f\.?c\.?|s\.?c\.?|c\.?f\.?)$/, '')
  n = n.replace(/\s(18|19|20)\d{2}$/, '')
  n = n.replace(/\s+/g, ' ').trim()
  return n
}

function toDateStr(iso: string): string {
  const d = new Date(iso)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// ─── Fuzzy scoring (same as settle-bets) ────────────────────────────────────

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

function tokenDice(a: string, b: string): number {
  const ta = a.split(/\s+/).filter(Boolean)
  const tb = b.split(/\s+/).filter(Boolean)
  if (ta.length === 0 && tb.length === 0) return 1
  if (ta.length === 0 || tb.length === 0) return 0
  const tbSet = new Set(tb)
  const intersect = ta.filter((t) => tbSet.has(t)).length
  return (2 * intersect) / (ta.length + tb.length)
}

function fuzzyScore(a: string, b: string): number {
  return Math.max(jaccardBigrams(a, b), bigramLengthScore(a, b), tokenDice(a, b))
}

function findTopCandidates(query: string, pool: string[], topN = 5): { name: string; score: number }[] {
  return pool
    .map((name) => ({ name, score: fuzzyScore(query, name) }))
    .filter((c) => c.score >= SUGGEST_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' },
    })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Missing authorization' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    let body: { selections?: SelectionInput[] } = {}
    try {
      const raw = await req.text()
      if (raw?.trim()) body = JSON.parse(raw) as typeof body
    } catch {
      // ignore
    }

    const selections = body.selections ?? []
    if (selections.length === 0) {
      return new Response(JSON.stringify({ success: true, added: 0 }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    const { data: aliasRows } = await supabase.from('team_aliases').select('alias, canonical')
    const aliasMap = new Map<string, string>()
    for (const row of aliasRows ?? []) {
      aliasMap.set(row.alias as string, row.canonical as string)
    }

    const datesToFetch = new Set<string>()
    for (const s of selections) {
      const d = toDateStr(s.commence_time)
      datesToFetch.add(addDays(d, -1))
      datesToFetch.add(d)
      datesToFetch.add(addDays(d, 1))
    }

    const { data: liveRows } = await supabase
      .from('live_scores')
      .select('match_key')
      .in('event_date', [...datesToFetch])

    const canonicalSet = new Set<string>()
    for (const row of liveRows ?? []) {
      const key = row.match_key as string
      if (!key) continue
      const parts = key.split('|')
      for (const p of parts) if (p.trim()) canonicalSet.add(p.trim())
    }
    const canonicalList = [...canonicalSet]

    const newAliasesMap = new Map<string, string>()

    for (const s of selections) {
      for (const rawName of [s.home_team, s.away_team]) {
        const base = normalizeBase(rawName)
        if (aliasMap.has(base) || newAliasesMap.has(base)) continue
        if (canonicalSet.has(base)) continue

        const candidates = findTopCandidates(base, canonicalList, 1)
        const top = candidates[0]
        if (top && top.score >= AUTO_ALIAS_THRESHOLD) {
          newAliasesMap.set(base, top.name)
        }
      }
    }

    const newAliases = Array.from(newAliasesMap.entries()).map(([alias, canonical]) => ({ alias, canonical }))

    if (newAliases.length > 0) {
      const { error } = await supabase.from('team_aliases').upsert(newAliases, { onConflict: 'alias' })
      if (error) {
        console.error('ensure-aliases upsert error:', error)
        return new Response(JSON.stringify({ success: false, error: error.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    }

    return new Response(
      JSON.stringify({ success: true, added: newAliases.length, aliases: newAliases }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('ensure-aliases-for-selection error:', err)
    return new Response(JSON.stringify({ success: false, error: String(err) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
