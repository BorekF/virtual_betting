# Virtual Betting

A full-stack mobile sports betting simulator with real odds, live matches, and automated bet settlement. Built with React Native (Expo) and Supabase.

Users bet with virtual currency on real football matches using live odds from BetOdds. Bets are automatically settled by cross-referencing SofaScore results, with fuzzy team-name matching to handle naming inconsistencies across data sources.

## Screenshots

| Home — find matches & odds | My Bets — settled bets |
|---------------------------|-------------------------|
| ![Home screen](docs/screenshots/home.png) | ![My Bets screen](docs/screenshots/my-bets.png) |

## Tech Stack

| Layer | Technology |
|-------|------------|
| Mobile app | React Native 0.81, Expo SDK 54, TypeScript |
| UI | React Native Paper, React Navigation (stack + bottom tabs) |
| Backend | Supabase — PostgreSQL, Edge Functions (Deno), Realtime, RLS |
| Odds data | BetOdds via RapidAPI (live + upcoming) |
| Settlement | SofaScore API, automated via cron |
| Auth | Supabase Auth (email/password + Google OAuth) |
| Build | EAS Build (Android + iOS) |

## Architecture

```
┌──────────────┐        ┌─────────────────────────────────────┐
│  Mobile App  │◄──────►│  Supabase Edge Functions (Deno)     │
│  React Native│        │                                     │
│  11 screens  │        │  get-odds         get-profile       │
│  3 tabs      │        │  fetch-live-odds  fetch-live-matches│
└──────┬───────┘        │  settle-bets      sync-betodds      │
       │                └──────────┬──────────────────────────┘
       │  Realtime                 │
       │  (wallet updates,         │
       │   bet settlements)        │
       ▼                           ▼
┌──────────────────────────────────────────┐
│           PostgreSQL (Supabase)          │
│                                          │
│  events ─── odds ─── bets                │
│  bet_selections ─── wallets              │
│  leagues ─── league_members              │
│  live_scores ─── team_aliases            │
│  leaderboard_stats (materialized view)   │
│                                          │
│  8 RPCs │ RLS on all tables │ triggers   │
└──────────────────────────────────────────┘
       ▲                           ▲
       │                           │
  ┌────┴─────┐             ┌───────┴───────┐
  │ BetOdds  │             │  SofaScore    │
  │ RapidAPI │             │  (results)    │
  │ (odds)   │             │  via cron/Pi  │
  └──────────┘             └───────────────┘
```

## Key Features

- **Real odds** — live and pre-match odds from BetOdds across 15+ football leagues
- **Single and accumulator bets** — accumulators finalize as lost immediately when any leg loses, without waiting for remaining matches
- **Automated settlement** — a cron job fetches SofaScore results and settles bets every 15 minutes
- **Fuzzy team-name matching** — three algorithms (Jaccard bigrams, bigram containment, token Dice) reconcile naming differences between odds providers and result sources; high-confidence matches auto-create aliases, low-confidence ones get logged for review
- **Live match tracking** — in-play scores and odds refresh automatically on a 60-second interval
- **Private leagues** — create or join leagues with invite codes, compete on league-specific leaderboards
- **Leaderboards** — materialized view with all-time, monthly, and daily rankings by profit
- **Real-time updates** — wallet balance and win celebrations update instantly via Supabase Realtime subscriptions
- **i18n** — English and Polish

## Interesting Engineering Decisions

### Dual data path for settlement

SofaScore blocks requests from datacenter IPs. The `settle-bets` function accepts pre-fetched results from a Raspberry Pi running at home, falling back to direct API calls when available. This keeps settlement reliable without paying for a proxy service.

### Fuzzy team-name matching with auto-aliasing

Odds providers and result sources use different names for the same teams (e.g. "Wolverhampton Wanderers" vs "Wolves"). Rather than maintaining a static mapping, the system:
1. Normalizes names (strip diacritics, common prefixes/suffixes like FC, AFC, SC)
2. Looks up known aliases from the `team_aliases` table
3. Runs three fuzzy algorithms on unmatched names
4. Auto-inserts aliases above a 0.55 similarity threshold
5. Logs anything below threshold to `unmatched_teams` for manual review

The alias table grows organically as new matches are placed and settled.

### Accumulator early termination

When settling bets, if any leg of an accumulator is marked as lost, the database function `finalize_bet_if_complete` immediately finalizes the entire bet as lost. This avoids holding user funds hostage while waiting for later matches to finish.

### Client-side caching with tiered TTLs

`oddsApi.ts` uses an in-memory cache with different TTLs: 5 minutes for pre-match odds, 30 seconds for live data. This reduces unnecessary network calls while keeping live odds fresh.

## Project Structure

```
src/
├── components/       # Reusable UI (EventCard, BetSlip, OddsButton, BalanceChip, ...)
├── contexts/         # React Context providers (Auth, BetSlip, Wallet, Language, WinCelebration)
├── i18n/             # Translations (EN + PL)
├── navigation/       # Stack + tab navigator with auth gating
├── screens/          # 11 screens across auth, events, betting, leagues, profile
├── services/         # API clients (Supabase, odds, leagues, leaderboard, settlement)
├── types/            # TypeScript interfaces
└── utils/            # Constants, calculations, team-name normalization

supabase/
├── functions/        # 7 Deno Edge Functions
└── migrations/       # 15 SQL migrations (tables, RPCs, triggers, RLS, materialized views)

scripts/              # Python sync scripts for Raspberry Pi
```

## Getting Started

### Prerequisites

- Node.js 18+
- Expo CLI (`npm install -g expo-cli`)
- A [Supabase](https://supabase.com) project
- A [BetOdds RapidAPI](https://rapidapi.com) key

### Setup

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Fill in EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY

# Run migrations against your Supabase project
supabase db push

# Set Edge Function secrets
supabase secrets set RAPIDAPI_KEY=your-key
supabase secrets set SETTLE_CRON_SECRET=your-secret

# Start dev server
npm start
```

### Edge Function Secrets

| Secret | Purpose |
|--------|---------|
| `RAPIDAPI_KEY` | BetOdds API access |
| `SETTLE_CRON_SECRET` | Auth for the settle-bets cron endpoint |

## Database Overview

The schema spans ~11 tables with Row-Level Security on all of them:

| Table | Purpose |
|-------|---------|
| `events` | Match metadata (teams, commence time, league, live status) |
| `odds` | Odds per event/market/outcome, unique constraint on composite key |
| `bets` | User bets with stake, total odds, potential win, status |
| `bet_selections` | Individual legs of a bet (supports accumulators) |
| `wallets` | Virtual balance, nickname, leaderboard preferences |
| `leagues` / `league_members` | Private league system with invite codes |
| `live_scores` | In-play and finished match scores from SofaScore |
| `team_aliases` | Alias-to-canonical team name mappings (auto-populated) |
| `unmatched_teams` | Failed fuzzy matches for manual review |
| `sync_log` | Audit trail for data sync runs |

Key RPCs: `place_bet`, `finalize_bet_if_complete`, `expire_stale_pending_bets`, `create_league`, `join_league`, `refresh_leaderboard_stats`
## License

MIT
