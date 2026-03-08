# Raspberry Pi setup: full instructions

## How the flow works (no push to the app)

It's **not** "Supabase sends to the app." The app only **reads** from Supabase when you open it or refresh.

**Two separate cron pipelines run on the Pi:**

### Pipeline 1 — Upcoming odds (every hour, automatic)

1. **Pi cron (every hour)** runs `pi-sync-betodds.py`.
2. The script POSTs to the Supabase Edge Function `sync-betodds`.
3. The edge function fetches upcoming matches + odds from BetOdds RapidAPI and upserts them into the `events` and `odds` tables.
4. The app reads those tables when you open any events screen — no push needed.

The "Sync Odds Now" button in the app still works as a manual override (same edge function), but you no longer need to press it.

### Pipeline 2 — Bet settlement (every minute + hourly, automatic)

1. **Pi cron (every minute)** runs `pi-sync-sofascore.py` for today's results.
   **Pi cron (every hour)** runs the same script with `--full` (today + yesterday).
2. The script fetches match scores from SofaScore and POSTs them to `settle-bets`.
3. The edge function resolves pending bet selections, marks bets won/lost, updates the wallet, and writes live scores.
4. The app reads the updated data on next open/refresh.

### Live games (on-demand, no DB storage)

When you tap the live button in the app, the app calls the `fetch-live-matches` edge function directly. That function fetches in-play matches from BetOdds in real time and returns them straight to the app — **nothing is stored in the database**. The list refreshes every 60 seconds while you're on that screen.

**In short:**
- Odds: Pi (hourly) → `sync-betodds` → DB → app reads on open
- Results: Pi (every min) → `settle-bets` → DB → app reads on open
- Live games: app requests on-demand → returned directly, not stored

---

## What you need before starting

- Raspberry Pi (any model with network and Python 3).
- These values from your Supabase project:
  - `SUPABASE_URL` (e.g. `https://xxx.supabase.co`)
  - `SUPABASE_ANON_KEY` (the public anon key)
  - `SETTLE_CRON_SECRET` (set in Supabase Edge Function secrets)
- Way to access the Pi: SSH or keyboard/screen.

---

## Step 1: Copy the scripts to the Pi

From your Windows PC (PowerShell), with the Pi on the same network and SSH enabled:

```powershell
scp c:\projekty\betting\scripts\pi-sync-sofascore.py borekf@192.168.1.107:~/betting/scripts/
scp c:\projekty\betting\scripts\pi-sync-betodds.py   borekf@192.168.1.107:~/betting/scripts/
```

Create the folder on the Pi first if needed:

```bash
# On the Pi (SSH or local)
mkdir -p ~/betting/scripts
```

Or copy the whole project at once:

```powershell
scp -r c:\projekty\betting pi@YOUR_PI_IP:~/betting
```

---

## Step 2: SSH into the Pi

```powershell
ssh pi@YOUR_PI_IP
```

---

## Step 3: Check Python 3

```bash
python3 --version
```

You want 3.6 or newer. No extra packages needed — both scripts use only the standard library.

---

## Step 4: Create the env file (secrets)

```bash
mkdir -p ~/.config
nano ~/.config/betting-pi.env
```

Paste this and replace the placeholders:

```bash
# Supabase — export so child processes (python3) see them
export SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
export SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...your-anon-key...
export SETTLE_CRON_SECRET=your-settle-cron-secret
```

- `SUPABASE_URL` and `SUPABASE_ANON_KEY`: from your app `.env` or Supabase Dashboard → Project Settings → API.
- `SETTLE_CRON_SECRET`: must exactly match the value set in Supabase Dashboard → Edge Functions → Secrets.

Save and exit (`Ctrl+O`, Enter, `Ctrl+X` in nano), then restrict permissions:

```bash
chmod 600 ~/.config/betting-pi.env
```

---

## Step 5: Run each script once by hand to verify

```bash
source ~/.config/betting-pi.env

# Test bet settlement
python3 ~/betting/scripts/pi-sync-sofascore.py
# Expected: "SofaScore: 1/1 dates OK" and "settle-bets: updated=X finalized=Y"

# Test odds sync
python3 ~/betting/scripts/pi-sync-betodds.py
# Expected: "sync-betodds OK: events=XX odds=XXX"
```

If you see `Set SUPABASE_URL...` the env wasn't loaded — run `source ~/.config/betting-pi.env` again and check the file.
If you see HTTP 401 on settle-bets, the `SETTLE_CRON_SECRET` doesn't match Supabase.

---

## Step 6: Schedule all scripts with cron

```bash
crontab -e
```

Add **four** lines (replace paths if your scripts are elsewhere):

```cron
# Bet settlement: every minute (today only) + hourly (today + yesterday)
* * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py >> $HOME/betting/pi-sync.log 2>&1
0 * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py --full >> $HOME/betting/pi-sync.log 2>&1

# Odds sync: every hour at :05 (staggered from the :00 settlement run)
5 * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-betodds.py >> $HOME/betting/odds-sync.log 2>&1
```

What each line does:

| Schedule | Script | What it does |
|----------|--------|--------------|
| Every minute | `pi-sync-sofascore.py` | Fetches today's scores, settles pending bets |
| Hourly at :00 | `pi-sync-sofascore.py --full` | Same but also covers yesterday (timezone safety) |
| Hourly at :05 | `pi-sync-betodds.py` | Fetches upcoming odds and upserts into DB |

The odds sync runs at :05 instead of :00 to avoid both jobs hammering Supabase simultaneously.

Ensure the log directories exist:

```bash
mkdir -p ~/betting
```

---

## Step 7: Confirm everything is running

Wait a few minutes, then check the logs:

```bash
# Bet settlement log
cat ~/betting/pi-sync.log

# Odds sync log
cat ~/betting/odds-sync.log
```

Expected output in `odds-sync.log`:

```
[2026-03-03T09:05:01] sync-betodds OK: events=142 odds=1840
```

To watch in real time:

```bash
tail -f ~/betting/odds-sync.log
tail -f ~/betting/pi-sync.log
```

Check for SofaScore rate limiting:

```bash
grep 403 ~/betting/pi-sync.log
```

---

## Step 8: Check the app

Open the app and pull to refresh. After the first cron run:

- The events screen shows upcoming matches with fresh odds (no need to tap "Sync Odds Now").
- Tapping **Live** fetches live in-play matches in real time — nothing is stored in the DB.
- Settled bets show as Won/Lost with updated wallet balance.

The "Sync Odds Now" button is still available as a manual override if you want to force a refresh immediately.

---

## Troubleshooting

| Problem | What to do |
|---------|------------|
| `python3: command not found` | `sudo apt update && sudo apt install -y python3` |
| `Set SUPABASE_URL...` | Run `source ~/.config/betting-pi.env` before the script, or check the env file path in cron. |
| `401` on settle-bets | `SETTLE_CRON_SECRET` in env file doesn't match Supabase. |
| `401` on sync-betodds | Check `SUPABASE_ANON_KEY` in env file. |
| `500` on sync-betodds | Check Supabase Edge Function logs (Dashboard → Edge Functions → sync-betodds → Logs). Often means `RAPIDAPI_KEY` is not set in Supabase secrets. |
| SofaScore HTTP 403 | Install curl as fallback: `sudo apt install -y curl`. Each 403 is logged so you can track it with `grep 403`. |
| Cron doesn't run | Use full paths in cron. Check: `sudo systemctl status cron`. Inspect log: `cat ~/betting/odds-sync.log`. |

---

## Summary

| What | How often | Script | Edge Function |
|------|-----------|--------|---------------|
| Upcoming odds | Every hour at :05 | `pi-sync-betodds.py` | `sync-betodds` |
| Bet settlement (today) | Every minute | `pi-sync-sofascore.py` | `settle-bets` |
| Bet settlement (+ yesterday) | Every hour at :00 | `pi-sync-sofascore.py --full` | `settle-bets` |
| Live in-play matches | On-demand (user opens Live tab) | — (app calls directly) | `fetch-live-matches` |
