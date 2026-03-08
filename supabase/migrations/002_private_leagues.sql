-- Private Leagues: leagues table, league_members, RLS, and RPCs

-- ============================================
-- 1. LEAGUES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS leagues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  invite_code VARCHAR(10) UNIQUE NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leagues_invite_code ON leagues(invite_code);
CREATE INDEX IF NOT EXISTS idx_leagues_created_by ON leagues(created_by);

COMMENT ON TABLE leagues IS 'Private leagues for friends to compete on a shared leaderboard';
COMMENT ON COLUMN leagues.invite_code IS 'Short code to share; users join by entering this code';

-- ============================================
-- 2. LEAGUE_MEMBERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS league_members (
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (league_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_league_members_user_id ON league_members(user_id);

-- ============================================
-- 3. ROW LEVEL SECURITY
-- ============================================
ALTER TABLE leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE league_members ENABLE ROW LEVEL SECURITY;

-- Leagues: members can SELECT; authenticated can INSERT; only creator can UPDATE/DELETE
CREATE POLICY "League members can view league"
  ON leagues FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM league_members lm
      WHERE lm.league_id = leagues.id AND lm.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create leagues"
  ON leagues FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "League creator can update league"
  ON leagues FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "League creator can delete league"
  ON leagues FOR DELETE
  USING (created_by = auth.uid());

-- League members: users can only see their own membership rows (no self-reference to avoid RLS recursion)
CREATE POLICY "Users can view own memberships"
  ON league_members FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Authenticated users can join league (self only)"
  ON league_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can only delete their own membership (no leagues subquery to avoid RLS recursion)
CREATE POLICY "Users can leave league"
  ON league_members FOR DELETE
  USING (user_id = auth.uid());

-- ============================================
-- 4. HELPER: GENERATE UNIQUE INVITE CODE
-- ============================================
CREATE OR REPLACE FUNCTION generate_league_invite_code()
RETURNS VARCHAR(8) AS $$
DECLARE
  v_code VARCHAR(8);
  v_exists BOOLEAN;
  v_attempts INT := 0;
BEGIN
  LOOP
    v_code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 8));
    SELECT EXISTS(SELECT 1 FROM leagues WHERE invite_code = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists OR v_attempts > 10;
    v_attempts := v_attempts + 1;
  END LOOP;
  RETURN v_code;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 5. RPC: CREATE LEAGUE
-- ============================================
CREATE OR REPLACE FUNCTION create_league(p_name VARCHAR)
RETURNS TABLE(id UUID, name VARCHAR, invite_code VARCHAR, created_by UUID, created_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_league leagues%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_name IS NULL OR TRIM(p_name) = '' THEN
    RAISE EXCEPTION 'League name is required';
  END IF;

  INSERT INTO leagues (name, invite_code, created_by)
  VALUES (TRIM(p_name), generate_league_invite_code(), auth.uid())
  RETURNING * INTO v_league;

  INSERT INTO league_members (league_id, user_id)
  VALUES (v_league.id, auth.uid());

  RETURN QUERY SELECT v_league.id, v_league.name, v_league.invite_code, v_league.created_by, v_league.created_at;
END;
$$;

GRANT EXECUTE ON FUNCTION create_league(VARCHAR) TO authenticated;

-- ============================================
-- 6. RPC: JOIN LEAGUE
-- ============================================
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
  WHERE UPPER(TRIM(invite_code)) = UPPER(TRIM(p_invite_code));

  IF v_league.id IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Invalid invite code'::TEXT, NULL::UUID, NULL::VARCHAR;
    RETURN;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM league_members
    WHERE league_id = v_league.id AND user_id = auth.uid()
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

GRANT EXECUTE ON FUNCTION join_league(VARCHAR) TO authenticated;

-- ============================================
-- 7. RPC: GET LEAGUE LEADERBOARD
-- Returns leaderboard entries for league members (only those in leaderboard_stats)
-- ============================================
CREATE OR REPLACE FUNCTION get_league_leaderboard(p_league_id UUID, p_period TEXT DEFAULT 'all-time')
RETURNS TABLE(
  user_id UUID,
  nickname VARCHAR,
  rank BIGINT,
  net_profit DECIMAL,
  total_bets BIGINT,
  win_rate DECIMAL,
  total_won DECIMAL,
  total_staked DECIMAL
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM league_members lm_check
    WHERE lm_check.league_id = p_league_id AND lm_check.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Not a member of this league';
  END IF;

  IF p_period = 'monthly' THEN
    RETURN QUERY
    SELECT
      ls.user_id AS user_id,
      ls.nickname AS nickname,
      (ROW_NUMBER() OVER (ORDER BY ls.monthly_profit DESC, ls.monthly_bets DESC)::BIGINT) AS rank,
      ls.monthly_profit AS net_profit,
      ls.monthly_bets AS total_bets,
      ls.win_rate AS win_rate,
      ls.monthly_won AS total_won,
      ls.monthly_staked AS total_staked
    FROM leaderboard_stats ls
    INNER JOIN league_members lm ON lm.user_id = ls.user_id AND lm.league_id = p_league_id
    ORDER BY 3;
  ELSIF p_period = 'daily' THEN
    RETURN QUERY
    SELECT
      ls.user_id AS user_id,
      ls.nickname AS nickname,
      (ROW_NUMBER() OVER (ORDER BY ls.daily_profit DESC, ls.daily_bets DESC)::BIGINT) AS rank,
      ls.daily_profit AS net_profit,
      ls.daily_bets AS total_bets,
      ls.win_rate AS win_rate,
      ls.daily_won AS total_won,
      ls.daily_staked AS total_staked
    FROM leaderboard_stats ls
    INNER JOIN league_members lm ON lm.user_id = ls.user_id AND lm.league_id = p_league_id
    ORDER BY 3;
  ELSE
    -- all-time
    RETURN QUERY
    SELECT
      ls.user_id AS user_id,
      ls.nickname AS nickname,
      (ROW_NUMBER() OVER (ORDER BY ls.all_time_profit DESC, ls.all_time_bets DESC)::BIGINT) AS rank,
      ls.all_time_profit AS net_profit,
      ls.all_time_bets AS total_bets,
      ls.win_rate AS win_rate,
      ls.all_time_won AS total_won,
      ls.all_time_staked AS total_staked
    FROM leaderboard_stats ls
    INNER JOIN league_members lm ON lm.user_id = ls.user_id AND lm.league_id = p_league_id
    ORDER BY 3;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION get_league_leaderboard(UUID, TEXT) TO authenticated;
