import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RAPIDAPI_KEY = Deno.env.get('RAPIDAPI_KEY') || ''
const RAPIDAPI_HOST = 'football-betting-odds1.p.rapidapi.com'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function extractPoint(a: string, b: string): number {
  return parseFloat(`${a}.${b}`)
}

interface ParsedOdd {
  marketType: string
  outcomeName: string
  price: number
  point?: number
}

function parseOddsEntry(key: string, value: string): ParsedOdd | null {
  const price = parseFloat(value)
  if (isNaN(price) || price <= 0) return null

  if (key === 'home')  return { marketType: 'h2h', outcomeName: 'Home', price }
  if (key === 'away')  return { marketType: 'h2h', outcomeName: 'Away', price }
  if (key === 'draw')  return { marketType: 'h2h', outcomeName: 'Draw', price }

  if (key === 'double-chance-1-0') return { marketType: 'double_chance', outcomeName: '1X (Home or Draw)', price }
  if (key === 'double-chance-0-2') return { marketType: 'double_chance', outcomeName: '2X (Away or Draw)', price }
  if (key === 'double-chance-1-2') return { marketType: 'double_chance', outcomeName: '12 (Home or Away)', price }

  if (key === 'draw-refund-1') return { marketType: 'draw_no_bet', outcomeName: 'Home', price }
  if (key === 'draw-refund-2') return { marketType: 'draw_no_bet', outcomeName: 'Away', price }

  if (key === 'both-team-score-yes') return { marketType: 'btts', outcomeName: 'Yes', price }
  if (key === 'both-team-score-no')  return { marketType: 'btts', outcomeName: 'No', price }

  if (key === '1st-both-team-score-yes') return { marketType: '1st_half_btts', outcomeName: 'Yes', price }
  if (key === '1st-both-team-score-no')  return { marketType: '1st_half_btts', outcomeName: 'No', price }

  const fullOver = key.match(/^over-(\d+)-(\d+)$/)
  if (fullOver) return { marketType: 'alternate_totals', outcomeName: 'Over', price, point: extractPoint(fullOver[1], fullOver[2]) }
  const fullUnder = key.match(/^under-(\d+)-(\d+)$/)
  if (fullUnder) return { marketType: 'alternate_totals', outcomeName: 'Under', price, point: extractPoint(fullUnder[1], fullUnder[2]) }

  const homeOver = key.match(/^home-over-(\d+)-(\d+)$/)
  if (homeOver) return { marketType: 'home_totals', outcomeName: 'Over', price, point: extractPoint(homeOver[1], homeOver[2]) }
  const homeUnder = key.match(/^home-under-(\d+)-(\d+)$/)
  if (homeUnder) return { marketType: 'home_totals', outcomeName: 'Under', price, point: extractPoint(homeUnder[1], homeUnder[2]) }

  const awayOver = key.match(/^away-over-(\d+)-(\d+)$/)
  if (awayOver) return { marketType: 'away_totals', outcomeName: 'Over', price, point: extractPoint(awayOver[1], awayOver[2]) }
  const awayUnder = key.match(/^away-under-(\d+)-(\d+)$/)
  if (awayUnder) return { marketType: 'away_totals', outcomeName: 'Under', price, point: extractPoint(awayUnder[1], awayUnder[2]) }

  const h1stOver = key.match(/^1st-over-(\d+)-(\d+)$/)
  if (h1stOver) return { marketType: '1st_half_totals', outcomeName: 'Over', price, point: extractPoint(h1stOver[1], h1stOver[2]) }
  const h1stUnder = key.match(/^1st-under-(\d+)-(\d+)$/)
  if (h1stUnder) return { marketType: '1st_half_totals', outcomeName: 'Under', price, point: extractPoint(h1stUnder[1], h1stUnder[2]) }

  const h2ndOver = key.match(/^2nd-over-(\d+)-(\d+)$/)
  if (h2ndOver) return { marketType: '2nd_half_totals', outcomeName: 'Over', price, point: extractPoint(h2ndOver[1], h2ndOver[2]) }
  const h2ndUnder = key.match(/^2nd-under-(\d+)-(\d+)$/)
  if (h2ndUnder) return { marketType: '2nd_half_totals', outcomeName: 'Under', price, point: extractPoint(h2ndUnder[1], h2ndUnder[2]) }

  const home1stOver = key.match(/^home-1st-over-(\d+)-(\d+)$/)
  if (home1stOver) return { marketType: 'home_1st_half_totals', outcomeName: 'Over', price, point: extractPoint(home1stOver[1], home1stOver[2]) }
  const home1stUnder = key.match(/^home-1st-under-(\d+)-(\d+)$/)
  if (home1stUnder) return { marketType: 'home_1st_half_totals', outcomeName: 'Under', price, point: extractPoint(home1stUnder[1], home1stUnder[2]) }

  const away1stOver = key.match(/^away-1st-over-(\d+)-(\d+)$/)
  if (away1stOver) return { marketType: 'away_1st_half_totals', outcomeName: 'Over', price, point: extractPoint(away1stOver[1], away1stOver[2]) }
  const away1stUnder = key.match(/^away-1st-under-(\d+)-(\d+)$/)
  if (away1stUnder) return { marketType: 'away_1st_half_totals', outcomeName: 'Under', price, point: extractPoint(away1stUnder[1], away1stUnder[2]) }

  const totalGoal = key.match(/^total-goal-(\d+)(\+)?$/)
  if (totalGoal) return { marketType: 'exact_goals', outcomeName: `${totalGoal[1]}${totalGoal[2] || ''}`, price }

  const homeGoal = key.match(/^home-total-goal-(\d+)(\+)?$/)
  if (homeGoal) return { marketType: 'home_exact_goals', outcomeName: `${homeGoal[1]}${homeGoal[2] || ''}`, price }

  const awayGoal = key.match(/^away-total-goal-(\d+)(\+)?$/)
  if (awayGoal) return { marketType: 'away_exact_goals', outcomeName: `${awayGoal[1]}${awayGoal[2] || ''}`, price }

  const h1stGoal = key.match(/^1st-(\d+)$/)
  if (h1stGoal) return { marketType: '1st_half_result', outcomeName: `${h1stGoal[1]} goals`, price }

  const h2ndGoal = key.match(/^2nd-(\d+)$/)
  if (h2ndGoal) return { marketType: '2nd_half_result', outcomeName: `${h2ndGoal[1]} goals`, price }

  return null
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const mid = url.searchParams.get('mid')

    if (!mid) {
      return new Response(
        JSON.stringify({ success: false, error: 'mid parameter required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    const response = await fetch(
      `https://football-betting-odds1.p.rapidapi.com/provider1/live/match/${mid}`,
      {
        headers: {
          'x-rapidapi-host': RAPIDAPI_HOST,
          'x-rapidapi-key': RAPIDAPI_KEY,
        },
      }
    )

    if (!response.ok) {
      throw new Error(`BetOdds API error: ${response.status}`)
    }

    const m = await response.json()

    // Build structured markets from flat odds
    const marketMap = new Map<string, Array<{ name: string; price: number; point?: number }>>()

    if (m.odds) {
      for (const [key, value] of Object.entries(m.odds as Record<string, string>)) {
        const parsed = parseOddsEntry(key, value)
        if (!parsed) continue

        if (!marketMap.has(parsed.marketType)) {
          marketMap.set(parsed.marketType, [])
        }
        const outcome: any = { name: parsed.outcomeName, price: parsed.price }
        if (parsed.point !== undefined) outcome.point = parsed.point
        marketMap.get(parsed.marketType)!.push(outcome)
      }
    }

    const bookmakers = marketMap.size > 0 ? [{
      key: 'betodds',
      title: 'BetOdds',
      markets: Array.from(marketMap.entries()).map(([key, outcomes]) => ({
        key,
        outcomes,
      })),
    }] : []

    // Replace "Home"/"Away" outcome names with actual team names for h2h
    const h2hMarket = bookmakers[0]?.markets.find((mk: any) => mk.key === 'h2h')
    if (h2hMarket) {
      h2hMarket.outcomes = h2hMarket.outcomes.map((o: any) => ({
        ...o,
        name: o.name === 'Home' ? m.home : o.name === 'Away' ? m.away : o.name,
      }))
    }

    const commenceMs = m.startTime * 1000
    const hasStarted = commenceMs <= Date.now()
    const rawStatus = String(m.status ?? '')
    const derivedStatus = !hasStarted
      ? 'upcoming'
      : rawStatus === '3'
        ? 'finished'
        : (rawStatus === '1' || rawStatus === '2')
          ? 'live'
          : 'upcoming'

    const event = {
      id: `betodds_${m.mid}`,
      sport_key: '',
      sport_title: m.country_leagues || m.leagues || 'Football',
      commence_time: new Date(commenceMs).toISOString(),
      home_team: m.home,
      away_team: m.away,
      betodds_mid: m.mid,
      status: derivedStatus,
      minutes: m.minutes || 0,
      periodTXT: m.periodTXT || '',
      score: m.score || '0-0',
      home_score: m.home_score || '0',
      away_score: m.away_score || '0',
      bookmakers,
    }

    return new Response(
      JSON.stringify({ success: true, data: event }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('fetch-live-odds error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
