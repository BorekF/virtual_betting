-- Live scores table: current score per match for display on active bets.
-- Updated by settle-bets Edge Function when Pi sends SofaScore events.
-- App reads by (event_date, match_key) to show "Live 1-0" / "FT 2-1".

CREATE TABLE IF NOT EXISTS live_scores (
  event_date DATE NOT NULL,
  match_key TEXT NOT NULL,
  start_timestamp BIGINT NOT NULL DEFAULT 0,
  home_score INT NOT NULL DEFAULT 0,
  away_score INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'live',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (event_date, match_key, start_timestamp)
);

CREATE INDEX IF NOT EXISTS idx_live_scores_event_date ON live_scores(event_date);

DROP TRIGGER IF EXISTS update_live_scores_updated_at ON live_scores;
CREATE TRIGGER update_live_scores_updated_at
  BEFORE UPDATE ON live_scores
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE live_scores ENABLE ROW LEVEL SECURITY;

-- Read for anyone (anon + authenticated); no user-specific data.
DROP POLICY IF EXISTS "Anyone can read live_scores" ON live_scores;
CREATE POLICY "Anyone can read live_scores"
  ON live_scores FOR SELECT
  USING (true);

-- Write only via service role (Edge Function).
DROP POLICY IF EXISTS "Service role can manage live_scores" ON live_scores;
CREATE POLICY "Service role can manage live_scores"
  ON live_scores FOR ALL
  USING (auth.role() = 'service_role');

COMMENT ON TABLE live_scores IS 'Current match scores for active bets; keyed by event_date + match_key + start_timestamp.';
