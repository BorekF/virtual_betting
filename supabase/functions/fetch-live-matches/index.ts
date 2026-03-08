import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RAPIDAPI_KEY = Deno.env.get('RAPIDAPI_KEY') || ''
const RAPIDAPI_HOST = 'football-betting-odds1.p.rapidapi.com'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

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
  'USA - MLS': 'soccer_usa_mls',
}

function countryLeagueToSportKey(cl: string): string {
  return LEAGUE_KEY_MAP[cl] ||
    'soccer_' + cl.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, '_')
}

function parseH2hOdds(odds: Record<string, string>) {
  const home = odds['home'] ? parseFloat(odds['home']) : undefined
  const away = odds['away'] ? parseFloat(odds['away']) : undefined
  const draw = odds['draw'] ? parseFloat(odds['draw']) : undefined
  return { home, away, draw }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const response = await fetch(
      'https://football-betting-odds1.p.rapidapi.com/provider1/live/inplaying',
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

    const raw = await response.json()
    const entries = Object.entries(raw)

    const matches = entries.map(([_key, m]: [string, any]) => {
      const h2h = parseH2hOdds(m.odds || {})
      return {
        id: `betodds_${m.mid}`,
        sport_key: countryLeagueToSportKey(m.country_leagues || ''),
        sport_title: m.country_leagues || m.leagues || 'Football',
        commence_time: new Date(m.startTime * 1000).toISOString(),
        home_team: m.home,
        away_team: m.away,
        betodds_mid: m.mid,
        status: 'live',
        minutes: m.minutes || 0,
        periodTXT: m.periodTXT || '',
        score: m.score || '0-0',
        home_score: m.home_score || '0',
        away_score: m.away_score || '0',
        country_leagues: m.country_leagues || '',
        importancy: m.importancy ?? 99,
        bookmakers: h2h.home ? [{
          key: 'betodds',
          title: 'BetOdds',
          markets: [{
            key: 'h2h',
            outcomes: [
              ...(h2h.home ? [{ name: m.home, price: h2h.home }] : []),
              ...(h2h.draw ? [{ name: 'Draw', price: h2h.draw }] : []),
              ...(h2h.away ? [{ name: m.away, price: h2h.away }] : []),
            ],
          }],
        }] : [],
      }
    })

    // Sort: lower importancy = more important, then by minutes descending
    matches.sort((a, b) => a.importancy - b.importancy || b.minutes - a.minutes)

    return new Response(
      JSON.stringify({ success: true, data: matches, count: matches.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('fetch-live-matches error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
