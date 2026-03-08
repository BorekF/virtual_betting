-- RPC: Finalize a bet when all its selections have result set (won/lost/void).
-- Used by the settle-bets Edge Function after updating selection results from SofaScore.
-- If any selection is still 'pending', the function returns without changing the bet.

CREATE OR REPLACE FUNCTION finalize_bet_if_complete(p_bet_id UUID)
RETURNS TABLE(finalized BOOLEAN, bet_status TEXT) AS $$
DECLARE
  v_bet RECORD;
  v_selections RECORD;
  v_has_pending BOOLEAN;
  v_has_void BOOLEAN;
  v_has_lost BOOLEAN;
  v_all_won BOOLEAN;
  v_bet_status TEXT;
  v_payout DECIMAL;
BEGIN
  -- Load bet with selections
  SELECT b.id, b.user_id, b.stake, b.potential_win
  INTO v_bet
  FROM bets b
  WHERE b.id = p_bet_id AND b.status = 'pending';

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT;
    RETURN;
  END IF;

  -- Check if any selection is still pending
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
  ELSIF v_has_lost THEN
    v_bet_status := 'lost';
    v_payout := 0;
  ELSIF v_all_won THEN
    v_bet_status := 'won';
    v_payout := v_bet.potential_win;
  ELSE
    RETURN QUERY SELECT FALSE, NULL::TEXT;
    RETURN;
  END IF;

  -- Update bet
  UPDATE bets
  SET status = v_bet_status, settled_at = NOW(), updated_at = NOW()
  WHERE id = p_bet_id;

  -- Credit wallet if payout > 0
  IF v_payout > 0 THEN
    PERFORM * FROM update_wallet_balance(v_bet.user_id, v_payout, 'add');
  END IF;

  RETURN QUERY SELECT TRUE, v_bet_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
