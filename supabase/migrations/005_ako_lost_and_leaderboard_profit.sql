-- 1) AKO: when any leg loses, mark the whole bet as lost immediately (profile + leaderboard).
-- 2) Set actual_win on settlement so leaderboard profit = (actual_win - stake) includes winnings.

-- Ensure bets.actual_win exists (leaderboard_stats uses it for profit)
ALTER TABLE bets ADD COLUMN IF NOT EXISTS actual_win DECIMAL(10,2) DEFAULT 0;

COMMENT ON COLUMN bets.actual_win IS 'Amount won for this bet (potential_win if won, 0 if lost/void). Used for leaderboard profit.';

-- Backfill: already-settled won bets should have actual_win = potential_win so leaderboard profit is correct
UPDATE bets
SET actual_win = potential_win
WHERE status = 'won' AND (actual_win IS NULL OR actual_win = 0);

-- RPC: Finalize a bet when all selections are resolved, OR (for accumulator) as soon as one leg loses.
-- Sets actual_win so leaderboard profit = SUM(actual_win) - SUM(stake) is correct.
CREATE OR REPLACE FUNCTION finalize_bet_if_complete(p_bet_id UUID)
RETURNS TABLE(finalized BOOLEAN, bet_status TEXT) AS $$
DECLARE
  v_bet RECORD;
  v_has_pending BOOLEAN;
  v_has_void BOOLEAN;
  v_has_lost BOOLEAN;
  v_all_won BOOLEAN;
  v_bet_status TEXT;
  v_payout DECIMAL;
  v_actual_win DECIMAL;
BEGIN
  -- Load bet (include bet_type for accumulator early-lost rule)
  SELECT b.id, b.user_id, b.stake, b.potential_win, b.bet_type
  INTO v_bet
  FROM bets b
  WHERE b.id = p_bet_id AND b.status = 'pending';

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT;
    RETURN;
  END IF;

  -- Accumulator: if any selection is already lost, finalize as lost immediately (do not wait for all legs)
  IF COALESCE(v_bet.bet_type, 'single') = 'accumulator' THEN
    SELECT EXISTS(SELECT 1 FROM bet_selections WHERE bet_id = p_bet_id AND result = 'lost')
    INTO v_has_lost;
    IF v_has_lost THEN
      v_bet_status := 'lost';
      v_payout := 0;
      v_actual_win := 0;
      UPDATE bets
      SET status = v_bet_status, settled_at = NOW(), updated_at = NOW(), actual_win = v_actual_win
      WHERE id = p_bet_id;
      RETURN QUERY SELECT TRUE, v_bet_status;
      RETURN;
    END IF;
  END IF;

  -- Check if any selection is still pending (must wait for all to resolve before finalizing)
  SELECT EXISTS(
    SELECT 1 FROM bet_selections WHERE bet_id = p_bet_id AND result = 'pending'
  ) INTO v_has_pending;

  IF v_has_pending THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT;
    RETURN;
  END IF;

  -- Compute aggregate results from selections
  SELECT
    EXISTS(SELECT 1 FROM bet_selections WHERE bet_id = p_bet_id AND result = 'void'),
    EXISTS(SELECT 1 FROM bet_selections WHERE bet_id = p_bet_id AND result = 'lost'),
    NOT EXISTS(SELECT 1 FROM bet_selections WHERE bet_id = p_bet_id AND result != 'won')
  INTO v_has_void, v_has_lost, v_all_won;

  IF v_has_void AND NOT v_has_lost THEN
    v_bet_status := 'void';
    v_payout := v_bet.stake;
    v_actual_win := 0;
  ELSIF v_has_lost THEN
    v_bet_status := 'lost';
    v_payout := 0;
    v_actual_win := 0;
  ELSIF v_all_won THEN
    v_bet_status := 'won';
    v_payout := v_bet.potential_win;
    v_actual_win := v_bet.potential_win;
  ELSE
    RETURN QUERY SELECT FALSE, NULL::TEXT;
    RETURN;
  END IF;

  -- Update bet (include actual_win so leaderboard profit is correct)
  UPDATE bets
  SET status = v_bet_status, settled_at = NOW(), updated_at = NOW(), actual_win = v_actual_win
  WHERE id = p_bet_id;

  -- Credit wallet if payout > 0
  IF v_payout > 0 THEN
    PERFORM * FROM update_wallet_balance(v_bet.user_id, v_payout, 'add');
  END IF;

  RETURN QUERY SELECT TRUE, v_bet_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
