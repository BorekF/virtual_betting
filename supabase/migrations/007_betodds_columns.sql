-- Add columns for BetOdds integration
ALTER TABLE events ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'upcoming';
ALTER TABLE events ADD COLUMN IF NOT EXISTS betodds_mid TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS minutes INTEGER;
ALTER TABLE events ADD COLUMN IF NOT EXISTS country_leagues TEXT;

CREATE INDEX IF NOT EXISTS idx_events_betodds_mid ON events(betodds_mid);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
