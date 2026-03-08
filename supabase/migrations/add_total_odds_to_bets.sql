-- Add total_odds column to bets table (required by place_bet RPC)
-- Run in Supabase Dashboard: SQL Editor → New query → paste and Run

ALTER TABLE public.bets
ADD COLUMN IF NOT EXISTS total_odds DECIMAL(10,2);

-- Backfill existing rows: use "odds" column if it exists, otherwise 1.00
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bets' AND column_name = 'odds'
  ) THEN
    UPDATE public.bets SET total_odds = odds WHERE total_odds IS NULL;
  END IF;
  UPDATE public.bets SET total_odds = 1.00 WHERE total_odds IS NULL;
END $$;

ALTER TABLE public.bets
ALTER COLUMN total_odds SET NOT NULL;
ALTER TABLE public.bets
ALTER COLUMN total_odds SET DEFAULT 1.00;
