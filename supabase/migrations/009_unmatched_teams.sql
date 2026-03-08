-- Stores team names that failed to match SofaScore during bet settlement.
-- The settle-bets function writes here whenever a normalized bet-selection
-- team name has no alias and cannot be matched.  It also runs fuzzy matching
-- and writes the top candidate(s) so a human can confirm and promote them to
-- team_aliases, OR auto-inserts into team_aliases when confidence is high.

create table if not exists unmatched_teams (
  id               bigserial primary key,
  alias            text        not null,  -- normalizeBase() result that failed alias lookup
  date_str         text        not null,  -- YYYY-MM-DD of the match
  suggestion       text,                  -- top fuzzy candidate (canonical name from SofaScore)
  suggestion_score real,                  -- similarity 0–1
  candidates_json  jsonb,                 -- top-5 [{name, score}] for manual review
  auto_resolved    boolean     not null default false,  -- true = alias already added automatically
  created_at       timestamptz not null default now(),
  unique (alias, date_str)
);

-- Handy view: pending mismatches that still need human attention
create or replace view unmatched_teams_pending as
  select *
  from   unmatched_teams
  where  auto_resolved = false
  order  by created_at desc;
