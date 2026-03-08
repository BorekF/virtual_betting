# Test sync on your PC (before Pi)

This runs the same flow the Pi will use: fetch SofaScore from your PC and POST events to the `settle-bets` Edge Function.

## 1. Add the cron secret to your project `.env`

In `c:\projekty\betting\.env` add one line (use the **exact** value you set in Supabase → Project Settings → Edge Functions → Secrets):

```env
SETTLE_CRON_SECRET=your-secret-you-set-in-supabase
```

Your `.env` should already have `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## 2. Run the sync (Windows: use PowerShell)

On Windows, SofaScore often returns **403** for Python and curl but **200** for PowerShell’s `Invoke-WebRequest`. So use the PowerShell script:

```powershell
cd c:\projekty\betting
.\scripts\sync-sofascore.ps1
```

It reads `.env`, fetches SofaScore for the last 3 days, and POSTs to `settle-bets`.

**Alternative (Python)** – if you’re not on Windows or want to test Python:  
`python scripts\pi-sync-sofascore.py`  
On Windows this may get 403 from SofaScore and then `updated=0` because no events were fetched.

## 3. What to expect

- **Success:** Lines like  
  `SofaScore 2026-02-21 : 647 events`  
  and  
  `settle-bets: updated=... finalized=...`  
  Exit code 0. Open the app and check that pending bets are updated/finalized.

- **updated=0 finalized=0** with events fetched: the function received the data; you may have no pending selections, or none matched (e.g. matches not yet “finished” in SofaScore, or different team names).

- **401** from the function: “Invalid or missing x-settle-cron-secret” → fix `SETTLE_CRON_SECRET` in `.env` to match Supabase.

- **SofaScore Forbidden** for one or more dates: can happen occasionally; other dates may still return events.

## 4. If it works on PC

Use the same three values on the Pi and run **`python3 scripts/pi-sync-sofascore.py`** there (or on a schedule). On Linux, Python or curl often gets 200 from SofaScore. See `README-PI-SYNC.md`.
