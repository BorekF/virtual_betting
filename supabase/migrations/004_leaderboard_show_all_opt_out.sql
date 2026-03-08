-- Leaderboards show all registered users; users can opt out of visibility.
-- 1) Default visibility to true (new users visible by default).
-- 2) Recreate leaderboard_stats so it includes every wallet (all registered users).
-- 3) League leaderboard RPC filters to visible-only when returning rows.

-- ============================================
-- 1. WALLETS: DEFAULT VISIBLE, UPDATE COMMENT
-- ============================================
ALTER TABLE wallets
  ALTER COLUMN show_on_leaderboard SET DEFAULT TRUE;

COMMENT ON COLUMN wallets.show_on_leaderboard IS 'When false, user is hidden from all leaderboards (global and league).';

-- ============================================
-- 2. LEADERBOARD_STATS: INCLUDE ALL WALLETS
-- ============================================
DROP MATERIALIZED VIEW IF EXISTS leaderboard_stats CASCADE;

CREATE MATERIALIZED VIEW leaderboard_stats AS
WITH user_stats AS (
  SELECT
    w.user_id,
    w.nickname,
    w.show_on_leaderboard,
    -- All-time stats (use COUNT(b.id) so users with no bets get 0)
    COUNT(b.id) FILTER (WHERE b.status IN ('won', 'lost')) AS all_time_bets,
    COALESCE(SUM(b.actual_win) FILTER (WHERE b.status IN ('won', 'lost')), 0) AS all_time_won,
    COALESCE(SUM(b.stake) FILTER (WHERE b.status IN ('won', 'lost')), 0) AS all_time_staked,
    COALESCE(SUM(b.actual_win) FILTER (WHERE b.status IN ('won', 'lost')), 0) -
    COALESCE(SUM(b.stake) FILTER (WHERE b.status IN ('won', 'lost')), 0) AS all_time_profit,

    COUNT(b.id) FILTER (
      WHERE b.status IN ('won', 'lost')
        AND DATE_TRUNC('month', b.settled_at) = DATE_TRUNC('month', NOW())
    ) AS monthly_bets,
    COALESCE(SUM(b.actual_win) FILTER (
      WHERE b.status IN ('won', 'lost')
        AND DATE_TRUNC('month', b.settled_at) = DATE_TRUNC('month', NOW())
    ), 0) AS monthly_won,
    COALESCE(SUM(b.stake) FILTER (
      WHERE b.status IN ('won', 'lost')
        AND DATE_TRUNC('month', b.settled_at) = DATE_TRUNC('month', NOW())
    ), 0) AS monthly_staked,
    COALESCE(SUM(b.actual_win) FILTER (
      WHERE b.status IN ('won', 'lost')
        AND DATE_TRUNC('month', b.settled_at) = DATE_TRUNC('month', NOW())
    ), 0) -
    COALESCE(SUM(b.stake) FILTER (
      WHERE b.status IN ('won', 'lost')
        AND DATE_TRUNC('month', b.settled_at) = DATE_TRUNC('month', NOW())
    ), 0) AS monthly_profit,

    COUNT(b.id) FILTER (
      WHERE b.status IN ('won', 'lost') AND DATE(b.settled_at) = CURRENT_DATE
    ) AS daily_bets,
    COALESCE(SUM(b.actual_win) FILTER (
      WHERE b.status IN ('won', 'lost') AND DATE(b.settled_at) = CURRENT_DATE
    ), 0) AS daily_won,
    COALESCE(SUM(b.stake) FILTER (
      WHERE b.status IN ('won', 'lost') AND DATE(b.settled_at) = CURRENT_DATE
    ), 0) AS daily_staked,
    COALESCE(SUM(b.actual_win) FILTER (
      WHERE b.status IN ('won', 'lost') AND DATE(b.settled_at) = CURRENT_DATE
    ), 0) -
    COALESCE(SUM(b.stake) FILTER (
      WHERE b.status IN ('won', 'lost') AND DATE(b.settled_at) = CURRENT_DATE
    ), 0) AS daily_profit,

    CASE
      WHEN COUNT(b.id) FILTER (WHERE b.status IN ('won', 'lost')) > 0
      THEN ROUND(
        (COUNT(b.id) FILTER (WHERE b.status = 'won')::DECIMAL /
         COUNT(b.id) FILTER (WHERE b.status IN ('won', 'lost'))::DECIMAL) * 100,
        2
      )
      ELSE 0
    END AS win_rate
  FROM wallets w
  LEFT JOIN bets b ON b.user_id = w.user_id
  GROUP BY w.user_id, w.nickname, w.show_on_leaderboard
)
SELECT
  user_id,
  nickname,
  show_on_leaderboard,
  all_time_bets,
  all_time_profit,
  all_time_won,
  all_time_staked,
  monthly_bets,
  monthly_profit,
  monthly_won,
  monthly_staked,
  daily_bets,
  daily_profit,
  daily_won,
  daily_staked,
  win_rate,
  ROW_NUMBER() OVER (ORDER BY all_time_profit DESC, all_time_bets DESC) AS all_time_rank,
  ROW_NUMBER() OVER (ORDER BY monthly_profit DESC, monthly_bets DESC) AS monthly_rank,
  ROW_NUMBER() OVER (ORDER BY daily_profit DESC, daily_bets DESC) AS daily_rank
FROM user_stats;

CREATE UNIQUE INDEX idx_leaderboard_stats_user_id ON leaderboard_stats(user_id);
CREATE INDEX idx_leaderboard_all_time_rank ON leaderboard_stats(all_time_rank);
CREATE INDEX idx_leaderboard_monthly_rank ON leaderboard_stats(monthly_rank);
CREATE INDEX idx_leaderboard_daily_rank ON leaderboard_stats(daily_rank);
CREATE INDEX idx_leaderboard_all_time_profit ON leaderboard_stats(all_time_profit DESC);
CREATE INDEX idx_leaderboard_monthly_profit ON leaderboard_stats(monthly_profit DESC);
CREATE INDEX idx_leaderboard_daily_profit ON leaderboard_stats(daily_profit DESC);
CREATE INDEX idx_leaderboard_show_on ON leaderboard_stats(show_on_leaderboard) WHERE show_on_leaderboard = TRUE;

GRANT SELECT ON leaderboard_stats TO authenticated;

-- ============================================
-- 3. LEAGUE LEADERBOARD: ONLY VISIBLE USERS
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
    WHERE ls.show_on_leaderboard = TRUE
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
    WHERE ls.show_on_leaderboard = TRUE
    ORDER BY 3;
  ELSE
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
    WHERE ls.show_on_leaderboard = TRUE
    ORDER BY 3;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION get_league_leaderboard(UUID, TEXT) TO authenticated;

-- Ensure refresh function exists (used by update_leaderboard_preferences)
CREATE OR REPLACE FUNCTION refresh_leaderboard_stats()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY leaderboard_stats;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION refresh_leaderboard_stats() TO authenticated;

-- Populate the new materialized view
REFRESH MATERIALIZED VIEW leaderboard_stats;
