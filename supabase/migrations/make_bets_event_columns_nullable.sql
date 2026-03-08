-- Allow place_bet to insert without event columns (event details live in bet_selections)
-- Run in Supabase Dashboard: SQL Editor

DO $$
DECLARE
  col TEXT;
  cols TEXT[] := ARRAY['event_id', 'sport_key', 'home_team', 'away_team', 'commence_time', 'selection', 'odds'];
BEGIN
  FOREACH col IN ARRAY cols
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'bets' AND column_name = col
    ) THEN
      EXECUTE format('ALTER TABLE public.bets ALTER COLUMN %I DROP NOT NULL', col);
    END IF;
  END LOOP;
END $$;
