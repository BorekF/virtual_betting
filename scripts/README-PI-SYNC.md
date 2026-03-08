# Raspberry Pi sync (SofaScore → settle-bets)

The Pi runs on your home IP, so SofaScore returns 200. It fetches events and POSTs them to the Supabase Edge Function, which then updates bets (no direct SofaScore call from Supabase).

## 1. Supabase: set the cron secret

In Supabase Dashboard → Project Settings → Edge Functions → add secret:

- **Name:** `SETTLE_CRON_SECRET`
- **Value:** a long random string (e.g. `openssl rand -hex 24`)

Redeploy the `settle-bets` function after adding the secret.

## 2. On the Raspberry Pi

- Copy the repo (or at least `scripts/pi-sync-sofascore.py`) to the Pi.
- Create a small env file (e.g. `~/.config/betting-pi.env` or `~/betting/.env`):

```bash
export SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
export SUPABASE_ANON_KEY="eyJ..."   # same anon key as in the app
export SETTLE_CRON_SECRET="the-same-secret-you-set-in-supabase"
```

- Run once manually (source env first):

```bash
source ~/.config/betting-pi.env
python3 /path/to/scripts/pi-sync-sofascore.py
```

- Schedule with cron: every minute (today only) and every hour (today + yesterday):

```bash
crontab -e
# add both lines (adjust paths if needed):
* * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py >> $HOME/betting/pi-sync.log 2>&1
0 * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py --full >> $HOME/betting/pi-sync.log 2>&1
```

- To check if SofaScore ever returned 403: `grep 403 ~/betting/pi-sync.log`. Each run also prints a one-line summary, e.g. `SofaScore: 1/2 dates OK, 1x 403`.

## 3. Optional: run without cron secret

If you don’t set `SETTLE_CRON_SECRET` in Supabase, the edge function will still accept `eventsByDate` from any caller (e.g. for local testing). For production, set the secret and use it on the Pi.
