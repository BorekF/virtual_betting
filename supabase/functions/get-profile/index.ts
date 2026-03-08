// Edge Function to get user profile data (wallet + bet stats)
// Bypasses PostgREST schema cache issues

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
    // Get auth token from headers
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create Supabase client with the user's token
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: authHeader
        }
      }
    })

    // Get the authenticated user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      console.error('Auth error:', userError)
      console.log('Auth header received:', authHeader?.substring(0, 50))
      return new Response(
        JSON.stringify({ 
          error: 'Unauthorized', 
          details: userError?.message || 'No user found',
          hint: 'Please sign out and sign back in'
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    console.log('User authenticated:', user.id)

    // Use service role for direct database access
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // Get wallet data
    console.log('Querying wallet for user:', user.id)
    const { data: wallet, error: walletError } = await supabaseAdmin
      .from('wallets')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (walletError) {
      console.error('Wallet error:', walletError)
      console.error('Wallet error code:', walletError.code)
      console.error('Wallet error details:', walletError.details)
      
      // If wallet doesn't exist, create it
      if (walletError.code === 'PGRST116') {
        const { data: newWallet, error: createError } = await supabaseAdmin
          .from('wallets')
          .insert({
            user_id: user.id,
            balance: 1000.00
          })
          .select()
          .single()
        
        if (createError) {
          console.error('Create wallet error:', createError)
          return new Response(
            JSON.stringify({ error: 'Failed to create wallet', details: createError }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
        
        // Return with new wallet and no bets
        return new Response(
          JSON.stringify({
            success: true,
            wallet: newWallet,
            stats: {
              totalBets: 0,
              wonBets: 0,
              lostBets: 0,
              pendingBets: 0
            }
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      
      throw walletError
    }

    // Get bet statistics
    const { data: bets, error: betsError } = await supabaseAdmin
      .from('bets')
      .select('status')
      .eq('user_id', user.id)

    if (betsError) {
      console.error('Bets error:', betsError)
      // Continue with empty stats if bets table has issues
    }

    // Calculate stats
    const stats = {
      totalBets: bets?.length || 0,
      wonBets: bets?.filter((b: any) => b.status === 'won').length || 0,
      lostBets: bets?.filter((b: any) => b.status === 'lost').length || 0,
      pendingBets: bets?.filter((b: any) => b.status === 'pending').length || 0,
    }

    return new Response(
      JSON.stringify({
        success: true,
        wallet,
        stats
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})

