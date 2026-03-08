// Edge Function to fetch odds from database (bypasses PostgREST)
// This solves the PostgREST schema cache issue by connecting directly to Postgres

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const sportKey = url.searchParams.get('sport_key')
    const sportKeys = url.searchParams.get('sport_keys')

    if (!sportKey && !sportKeys) {
      return new Response(
        JSON.stringify({ error: 'sport_key or sport_keys parameter required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Create Supabase client with service role for direct database access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    let query = supabase
      .from('events')
      .select(`
        id,
        sport_key,
        sport_title,
        commence_time,
        home_team,
        away_team,
        updated_at,
        odds (
          id,
          event_id,
          market_type,
          outcome_name,
          odds,
          bookmaker,
          point
        )
      `)
      .gte('commence_time', new Date().toISOString())
      .order('commence_time', { ascending: true })

    // Filter by sport key(s)
    if (sportKey) {
      query = query.eq('sport_key', sportKey)
    } else if (sportKeys) {
      const keysArray = sportKeys.split(',')
      query = query.in('sport_key', keysArray)
    }

    const { data: events, error } = await query

    if (error) {
      console.error('Database error:', error)
      return new Response(
        JSON.stringify({ error: error.message, details: error }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Transform to expected format
    const transformedEvents = events?.map((event: any) => {
      // Group odds by bookmaker and market
      const bookmakerMap = new Map()
      
      if (event.odds && Array.isArray(event.odds)) {
        event.odds.forEach((odd: any) => {
          if (!bookmakerMap.has(odd.bookmaker)) {
            bookmakerMap.set(odd.bookmaker, new Map())
          }
          
          const markets = bookmakerMap.get(odd.bookmaker)
          if (!markets.has(odd.market_type)) {
            markets.set(odd.market_type, [])
          }
          
          markets.get(odd.market_type).push({
            name: odd.outcome_name,
            price: parseFloat(odd.odds),
            point: odd.point ? parseFloat(odd.point) : undefined,
          })
        })
      }
      
      // Convert to bookmakers array
      const bookmakers = Array.from(bookmakerMap.entries()).map(
        ([bookmakerName, markets]) => ({
          key: bookmakerName.toLowerCase().replace(/\s+/g, '_'),
          title: bookmakerName,
          markets: Array.from(markets.entries()).map(([marketKey, outcomes]) => ({
            key: marketKey,
            outcomes,
          })),
        })
      )
      
      return {
        id: event.id,
        sport_key: event.sport_key,
        sport_title: event.sport_title,
        commence_time: event.commence_time,
        home_team: event.home_team,
        away_team: event.away_team,
        bookmakers,
      }
    }) || []

    return new Response(
      JSON.stringify({
        success: true,
        data: transformedEvents,
        count: transformedEvents.length,
        timestamp: new Date().toISOString(),
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})


