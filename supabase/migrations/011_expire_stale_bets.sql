-- Expire pending bets that are older than 1 day after the last event's commence_time.
-- Sets status = 'expired', refunds stake to wallet, actual_win = 0.
-- Leaderboard already excludes non-won/lost, so no view changes needed.

CREATE OR REPLACE FUNCTION expire_stale_pending_bets()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bet RECORD;
  v_count INTEGER := 0;
  v_cutoff TIMESTAMPTZ;
BEGIN
  FOR v_bet IN
    SELECT b.id, b.user_id, b.stake
    FROM bets b
    WHERE b.status = 'pending'
      AND EXISTS (
        SELECT 1 FROM bet_selections bs
        WHERE bs.bet_id = b.id
      )
      AND (
        SELECT MAX(bs.commence_time) + INTERVAL '1 day'
        FROM bet_selections bs
        WHERE bs.bet_id = b.id
      ) < NOW()
  LOOP
    UPDATE bets
    SET status = 'expired', settled_at = NOW(), updated_at = NOW(), actual_win = 0
    WHERE id = v_bet.id;

    PERFORM * FROM update_wallet_balance(v_bet.user_id, v_bet.stake, 'add');

    UPDATE bet_selections
    SET result = 'expired'
    WHERE bet_id = v_bet.id AND result = 'pending';

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

COMMENT ON FUNCTION expire_stale_pending_bets() IS 'Marks pending bets older than 1 day past last event start as expired; refunds stake; used by settle-bets cron.';
