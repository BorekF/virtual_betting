import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const RAPIDAPI_KEY = Deno.env.get('RAPIDAPI_KEY') || ''
const RAPIDAPI_HOST = 'football-betting-odds1.p.rapidapi.com'
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || ''
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''

const LEAGUE_KEY_MAP: Record<string, string> = {
  'England - Premier League': 'soccer_epl',
  'Spain - La Liga': 'soccer_spain_la_liga',
  'Germany - Bundesliga': 'soccer_germany_bundesliga',
  'Italy - Serie A': 'soccer_italy_serie_a',
  'Poland - Ekstraklasa': 'soccer_poland_ekstraklasa',
  'Europe - Champions League': 'soccer_uefa_champs_league',
  'Europe - Europa League': 'soccer_uefa_europa_league',
  'Europe - Europa Conference League': 'soccer_uefa_europa_conference_league',
  'France - Ligue 1': 'soccer_france_ligue_one',
  'Netherlands - Eredivisie': 'soccer_netherlands_eredivisie',
  'Portugal - Primeira Liga': 'soccer_portugal_primeira_liga',
  'Turkey - Super Lig': 'soccer_turkey_super_league',
  'USA - MLS': 'soccer_usa_mls',
  'Brazil - Serie A': 'soccer_brazil_serie_a',
  'Argentina - Liga Profesional': 'soccer_argentina_primera_division',
}

function countryLeagueToSportKey(countryLeague: string): string {
  const mapped = LEAGUE_KEY_MAP[countryLeague]
  if (mapped) return mapped
  return 'soccer_' + countryLeague.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, '_')
}

function unixToIso(unix: number): string {
  return new Date(unix * 1000).toISOString()
}

interface ParsedOdd {
  market_type: string
  outcome_name: string
  odds: number
  bookmaker: string
  point: number | null
}

function extractPoint(a: string, b: string): number {
  return parseFloat(`${a}.${b}`)
}

function parseOddsEntry(key: string, value: string): ParsedOdd | null {
  const price = parseFloat(value)
  if (isNaN(price) || price <= 0) return null

  if (key === 'home')  return { market_type: 'h2h', outcome_name: 'Home', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'away')  return { market_type: 'h2h', outcome_name: 'Away', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'draw')  return { market_type: 'h2h', outcome_name: 'Draw', odds: price, bookmaker: 'BetOdds', point: null }

  if (key === 'double-chance-1-0') return { market_type: 'double_chance', outcome_name: '1X (Home or Draw)', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'double-chance-0-2') return { market_type: 'double_chance', outcome_name: '2X (Away or Draw)', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'double-chance-1-2') return { market_type: 'double_chance', outcome_name: '12 (Home or Away)', odds: price, bookmaker: 'BetOdds', point: null }

  if (key === 'draw-refund-1') return { market_type: 'draw_no_bet', outcome_name: 'Home', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'draw-refund-2') return { market_type: 'draw_no_bet', outcome_name: 'Away', odds: price, bookmaker: 'BetOdds', point: null }

  if (key === 'both-team-score-yes') return { market_type: 'btts', outcome_name: 'Yes', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === 'both-team-score-no')  return { market_type: 'btts', outcome_name: 'No', odds: price, bookmaker: 'BetOdds', point: null }

  if (key === '1st-both-team-score-yes') return { market_type: '1st_half_btts', outcome_name: 'Yes', odds: price, bookmaker: 'BetOdds', point: null }
  if (key === '1st-both-team-score-no')  return { market_type: '1st_half_btts', outcome_name: 'No', odds: price, bookmaker: 'BetOdds', point: null }

  const fullOver = key.match(/^over-(\d+)-(\d+)$/)
  if (fullOver) return { market_type: 'alternate_totals', outcome_name: 'Over', odds: price, bookmaker: 'BetOdds', point: extractPoint(fullOver[1], fullOver[2]) }
  const fullUnder = key.match(/^under-(\d+)-(\d+)$/)
  if (fullUnder) return { market_type: 'alternate_totals', outcome_name: 'Under', odds: price, bookmaker: 'BetOdds', point: extractPoint(fullUnder[1], fullUnder[2]) }

  const homeOver = key.match(/^home-over-(\d+)-(\d+)$/)
  if (homeOver) return { market_type: 'home_totals', outcome_name: 'Over', odds: price, bookmaker: 'BetOdds', point: extractPoint(homeOver[1], homeOver[2]) }
  const homeUnder = key.match(/^home-under-(\d+)-(\d+)$/)
  if (homeUnder) return { market_type: 'home_totals', outcome_name: 'Under', odds: price, bookmaker: 'BetOdds', point: extractPoint(homeUnder[1], homeUnder[2]) }

  const awayOver = key.match(/^away-over-(\d+)-(\d+)$/)
  if (awayOver) return { market_type: 'away_totals', outcome_name: 'Over', odds: price, bookmaker: 'BetOdds', point: extractPoint(awayOver[1], awayOver[2]) }
  const awayUnder = key.match(/^away-under-(\d+)-(\d+)$/)
  if (awayUnder) return { market_type: 'away_totals', outcome_name: 'Under', odds: price, bookmaker: 'BetOdds', point: extractPoint(awayUnder[1], awayUnder[2]) }

  const h1stOver = key.match(/^1st-over-(\d+)-(\d+)$/)
  if (h1stOver) return { market_type: '1st_half_totals', outcome_name: 'Over', odds: price, bookmaker: 'BetOdds', point: extractPoint(h1stOver[1], h1stOver[2]) }
  const h1stUnder = key.match(/^1st-under-(\d+)-(\d+)$/)
  if (h1stUnder) return { market_type: '1st_half_totals', outcome_name: 'Under', odds: price, bookmaker: 'BetOdds', point: extractPoint(h1stUnder[1], h1stUnder[2]) }

  const h2ndOver = key.match(/^2nd-over-(\d+)-(\d+)$/)
  if (h2ndOver) return { market_type: '2nd_half_totals', outcome_name: 'Over', odds: price, bookmaker: 'BetOdds', point: extractPoint(h2ndOver[1], h2ndOver[2]) }
  const h2ndUnder = key.match(/^2nd-under-(\d+)-(\d+)$/)
  if (h2ndUnder) return { market_type: '2nd_half_totals', outcome_name: 'Under', odds: price, bookmaker: 'BetOdds', point: extractPoint(h2ndUnder[1], h2ndUnder[2]) }

  const totalGoal = key.match(/^total-goal-(\d+)(\+)?$/)
  if (totalGoal) return { market_type: 'exact_goals', outcome_name: `${totalGoal[1]}${totalGoal[2] || ''}`, odds: price, bookmaker: 'BetOdds', point: null }

  const homeGoal = key.match(/^home-total-goal-(\d+)(\+)?$/)
  if (homeGoal) return { market_type: 'home_exact_goals', outcome_name: `${homeGoal[1]}${homeGoal[2] || ''}`, odds: price, bookmaker: 'BetOdds', point: null }

  const awayGoal = key.match(/^away-total-goal-(\d+)(\+)?$/)
  if (awayGoal) return { market_type: 'away_exact_goals', outcome_name: `${awayGoal[1]}${awayGoal[2] || ''}`, odds: price, bookmaker: 'BetOdds', point: null }

  return null
}

serve(async (_req) => {
  try {
    console.log('Starting BetOdds sync (provider1/live/upcoming)...')

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    const { data: syncLog, error: syncLogError } = await supabase
      .from('sync_log')
      .insert({ sync_started_at: new Date().toISOString(), status: 'running' })
      .select()
      .single()

    if (syncLogError) {
      console.error('Failed to create sync log:', syncLogError)
      throw syncLogError
    }

    const response = await fetch('https://football-betting-odds1.p.rapidapi.com/provider1/live/upcoming', {
      headers: {
        'x-rapidapi-host': RAPIDAPI_HOST,
        'x-rapidapi-key': RAPIDAPI_KEY,
      },
    })

    if (!response.ok) {
      throw new Error(`BetOdds API error: ${response.status} ${response.statusText}`)
    }

    const raw = await response.json()

    // The response is an object keyed by match ID
    const matchEntries = Object.entries(raw)
    console.log(`Received ${matchEntries.length} upcoming matches`)

    let totalEvents = 0
    let totalOdds = 0

    // Process in batches of 50 for DB efficiency
    const BATCH_SIZE = 50
    for (let i = 0; i < matchEntries.length; i += BATCH_SIZE) {
      const batch = matchEntries.slice(i, i + BATCH_SIZE)

      const eventRows = batch.map(([_key, match]: [string, any]) => ({
        id: `betodds_${match.mid}`,
        sport_key: countryLeagueToSportKey(match.country_leagues || ''),
        sport_title: match.country_leagues || match.leagues || 'Football',
        commence_time: unixToIso(match.startTime),
        home_team: match.home,
        away_team: match.away,
        status: 'upcoming',
        betodds_mid: match.mid,
        minutes: match.minutes || 0,
        country_leagues: match.country_leagues || null,
        updated_at: new Date().toISOString(),
      }))

      const { error: eventError } = await supabase
        .from('events')
        .upsert(eventRows, { onConflict: 'id' })

      if (eventError) {
        console.error(`Failed to upsert event batch at ${i}:`, eventError)
        continue
      }

      totalEvents += eventRows.length

      // Parse and upsert odds for each match in the batch
      const allOddsRows: any[] = []
      for (const [_key, match] of batch as [string, any][]) {
        if (!match.odds) continue
        const eventId = `betodds_${match.mid}`
        for (const [oddKey, oddValue] of Object.entries(match.odds as Record<string, string>)) {
          const parsed = parseOddsEntry(oddKey, oddValue)
          if (!parsed) continue
          allOddsRows.push({
            event_id: eventId,
            market_type: parsed.market_type,
            outcome_name: parsed.outcome_name,
            odds: parsed.odds,
            bookmaker: parsed.bookmaker,
            point: parsed.point,
            updated_at: new Date().toISOString(),
          })
        }
      }

      if (allOddsRows.length > 0) {
        const { error: oddsError } = await supabase
          .from('odds')
          .upsert(allOddsRows, {
            onConflict: 'event_id,market_type,outcome_name,point',
            ignoreDuplicates: false,
          })

        if (oddsError) {
          console.error(`Failed to upsert odds batch at ${i}:`, oddsError)
        } else {
          totalOdds += allOddsRows.length
        }
      }
    }

    // Clean up old events (finished > 2 days ago)
    const twoDaysAgo = new Date()
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
    await supabase.from('events').delete().lt('commence_time', twoDaysAgo.toISOString())

    await supabase
      .from('sync_log')
      .update({
        sync_completed_at: new Date().toISOString(),
        status: 'completed',
        events_synced: totalEvents,
        odds_synced: totalOdds,
        api_credits_used: 1,
      })
      .eq('id', syncLog.id)

    console.log(`Sync completed: ${totalEvents} events, ${totalOdds} odds`)

    return new Response(
      JSON.stringify({
        success: true,
        events_synced: totalEvents,
        odds_synced: totalOdds,
        timestamp: new Date().toISOString(),
      }),
      { headers: { 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('Sync failed:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message, timestamp: new Date().toISOString() }),
      { headers: { 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
