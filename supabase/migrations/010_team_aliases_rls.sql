-- Allow app to read team_aliases for live score match key lookup (same normalization as settle-bets).
ALTER TABLE team_aliases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read team_aliases" ON team_aliases;
CREATE POLICY "Anyone can read team_aliases"
  ON team_aliases FOR SELECT
  USING (true);
