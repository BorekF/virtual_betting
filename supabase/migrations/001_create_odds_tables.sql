-- Create events table to store match information
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  sport_key TEXT NOT NULL,
  sport_title TEXT NOT NULL,
  commence_time TIMESTAMPTZ NOT NULL,
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create odds table to store betting odds
CREATE TABLE IF NOT EXISTS odds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  market_type TEXT NOT NULL, -- 'h2h', 'totals', 'btts', etc.
  outcome_name TEXT NOT NULL, -- 'Home', 'Away', 'Draw', 'Over', 'Under', 'Yes', 'No'
  odds DECIMAL(6,2) NOT NULL,
  bookmaker TEXT NOT NULL,
  point DECIMAL(4,1), -- for totals/spreads (e.g., 2.5 goals)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure we don't have duplicate odds for same event/market/outcome
  UNIQUE(event_id, market_type, outcome_name, point)
);

-- Create indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_events_sport_key ON events(sport_key);
CREATE INDEX IF NOT EXISTS idx_events_commence_time ON events(commence_time);
CREATE INDEX IF NOT EXISTS idx_events_sport_commence ON events(sport_key, commence_time);
CREATE INDEX IF NOT EXISTS idx_odds_event_id ON odds(event_id);
CREATE INDEX IF NOT EXISTS idx_odds_market_type ON odds(event_id, market_type);

-- Create a table to track sync status
CREATE TABLE IF NOT EXISTS sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_started_at TIMESTAMPTZ NOT NULL,
  sync_completed_at TIMESTAMPTZ,
  events_synced INTEGER DEFAULT 0,
  odds_synced INTEGER DEFAULT 0,
  status TEXT NOT NULL, -- 'running', 'completed', 'failed'
  error_message TEXT,
  api_credits_used INTEGER DEFAULT 0
);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers to auto-update updated_at
CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_odds_updated_at BEFORE UPDATE ON odds
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS)
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE odds ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_log ENABLE ROW LEVEL SECURITY;

-- Public read access for events and odds
CREATE POLICY "Events are viewable by everyone" ON events
  FOR SELECT USING (true);

CREATE POLICY "Odds are viewable by everyone" ON odds
  FOR SELECT USING (true);

-- Only service role can insert/update/delete
CREATE POLICY "Only service role can modify events" ON events
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Only service role can modify odds" ON odds
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Sync log readable by authenticated users" ON sync_log
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Only service role can modify sync_log" ON sync_log
  FOR ALL USING (auth.role() = 'service_role');

-- Clean up old events (older than 7 days) - run this manually or via cron
-- DELETE FROM events WHERE commence_time < NOW() - INTERVAL '7 days';


