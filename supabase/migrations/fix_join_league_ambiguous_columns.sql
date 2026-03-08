-- Fix ambiguous column reference in join_league: RETURNS TABLE output names
-- (league_id, league_name) clash with table columns. Qualify table columns.

CREATE OR REPLACE FUNCTION join_league(p_invite_code VARCHAR)
RETURNS TABLE(success BOOLEAN, message TEXT, league_id UUID, league_name VARCHAR)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_league leagues%ROWTYPE;
  v_already_member BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Not authenticated'::TEXT, NULL::UUID, NULL::VARCHAR;
    RETURN;
  END IF;
  IF p_invite_code IS NULL OR TRIM(p_invite_code) = '' THEN
    RETURN QUERY SELECT FALSE, 'Invite code is required'::TEXT, NULL::UUID, NULL::VARCHAR;
    RETURN;
  END IF;

  SELECT * INTO v_league
  FROM leagues
  WHERE UPPER(TRIM(leagues.invite_code)) = UPPER(TRIM(p_invite_code));

  IF v_league.id IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Invalid invite code'::TEXT, NULL::UUID, NULL::VARCHAR;
    RETURN;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM league_members lm
    WHERE lm.league_id = v_league.id AND lm.user_id = auth.uid()
  ) INTO v_already_member;

  IF v_already_member THEN
    RETURN QUERY SELECT TRUE, 'Already a member'::TEXT, v_league.id, v_league.name;
    RETURN;
  END IF;

  INSERT INTO league_members (league_id, user_id)
  VALUES (v_league.id, auth.uid());

  RETURN QUERY SELECT TRUE, 'Joined league successfully'::TEXT, v_league.id, v_league.name;
END;
$$;
