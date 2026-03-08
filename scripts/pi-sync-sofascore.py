#!/usr/bin/env python3
"""
Raspberry Pi (or any machine on a residential IP) script: fetch SofaScore events
for recent dates and POST them to the settle-bets Edge Function.

Recommended cron (today every minute, today+yesterday every hour):
  * * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py >> $HOME/betting/pi-sync.log 2>&1
  0 * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-sofascore.py --full >> $HOME/betting/pi-sync.log 2>&1

Requires env (e.g. in ~/.config/betting-pi.env):
  SUPABASE_URL=https://xxx.supabase.co
  SUPABASE_ANON_KEY=eyJ...
  SETTLE_CRON_SECRET=your-long-random-secret
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone, timedelta


def load_dotenv(path: str) -> None:
    """Load KEY=VALUE lines from path into os.environ (no quotes)."""
    if not os.path.isfile(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, _, v = line.partition("=")
            k, v = k.strip(), v.strip()
            if k and v and k not in os.environ:
                os.environ[k] = v

SOFASCORE_BASE = "https://www.sofascore.com/api/v1/sport/football/scheduled-events"
HEADERS_SOFASCORE = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://www.sofascore.com/",
    "Origin": "https://www.sofascore.com",
}


def date_str(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d")


def _parse_events(data: dict) -> list:
    return data.get("events") or data.get("data", {}).get("events") or []


def fetch_sofascore_curl(date_str: str) -> list:
    """Fallback: use curl. On Linux this often works when Python gets 403."""
    url = f"{SOFASCORE_BASE}/{date_str}"
    curl_exe = "curl.exe" if sys.platform == "win32" else "curl"
    curl_cmd = [
        curl_exe,
        "-s",
        "-S",
        "-H", "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "-H", "Accept: application/json",
        "-H", "Referer: https://www.sofascore.com/",
        "-H", "Origin: https://www.sofascore.com",
        "--max-time", "30",
        url,
    ]
    try:
        out = subprocess.run(
            curl_cmd,
            capture_output=True,
            text=True,
            timeout=35,
            creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired) as e:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (curl): {e}", file=sys.stderr)
        return []
    if out.returncode != 0:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (curl): returncode {out.returncode}", file=sys.stderr)
        return []
    try:
        data = json.loads(out.stdout)
        return _parse_events(data)
    except json.JSONDecodeError as e:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (curl): JSON error {e}", file=sys.stderr)
        return []


def fetch_sofascore_powershell(date_str: str) -> list:
    """Windows fallback: PowerShell Invoke-WebRequest (same stack that gets 200 in browser test)."""
    url = f"{SOFASCORE_BASE}/{date_str}"
    ps = (
        f'$r = Invoke-WebRequest -Uri "{url}" -UseBasicParsing '
        '-Headers @{"User-Agent"="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"; '
        '"Accept"="application/json"; "Referer"="https://www.sofascore.com/"; "Origin"="https://www.sofascore.com"}; '
        "$r.Content"
    )
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True,
            text=True,
            timeout=35,
            creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0,
        )
    except subprocess.TimeoutExpired as e:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (PowerShell): {e}", file=sys.stderr)
        return []
    if out.returncode != 0:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (PowerShell): {out.stderr or out.stdout}", file=sys.stderr)
        return []
    try:
        data = json.loads(out.stdout)
        return _parse_events(data)
    except json.JSONDecodeError as e:
        print(f"[{datetime.now().isoformat()}] SofaScore {date_str} (PowerShell): JSON error {e}", file=sys.stderr)
        return []


def fetch_sofascore(date_str: str):
    """Fetch events for one date. Returns (events_list, http_error_code_or_none)."""
    url = f"{SOFASCORE_BASE}/{date_str}"
    req = urllib.request.Request(url, headers=HEADERS_SOFASCORE)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.loads(r.read().decode())
            return (_parse_events(data), None)
    except urllib.error.HTTPError as e:
        # Always log HTTP errors to stdout so they appear in cron log (e.g. 403)
        print(f"[{datetime.now().isoformat()}] SofaScore HTTP {e.code}: {date_str}")
        if e.code == 403:
            if sys.platform == "win32":
                events = fetch_sofascore_powershell(date_str)
            else:
                events = fetch_sofascore_curl(date_str)
            return (events, 403)  # still report 403 so log shows it
        return ([], e.code)
    except Exception as e:
        print(f"[{datetime.now().isoformat()}] SofaScore error {date_str}: {e}")
        return ([], 0)


def main() -> int:
    # Optional: load .env from project root (when run from repo root) or script's parent
    script_dir = os.path.dirname(os.path.abspath(__file__))
    for dir_path in (os.getcwd(), script_dir, os.path.dirname(script_dir)):
        if dir_path:
            load_dotenv(os.path.join(dir_path, ".env"))
    supabase_url = (
        os.environ.get("SUPABASE_URL")
        or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
        or ""
    ).rstrip("/")
    anon_key = os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("EXPO_PUBLIC_SUPABASE_ANON_KEY")
    cron_secret = os.environ.get("SETTLE_CRON_SECRET")

    if not supabase_url or not anon_key:
        print("Set SUPABASE_URL and SUPABASE_ANON_KEY", file=sys.stderr)
        return 1
    if not cron_secret:
        print("Set SETTLE_CRON_SECRET (must match Supabase Edge Function secret)", file=sys.stderr)
        return 1

    # Scope: default = today only (every-minute); --full = today + yesterday (hourly) (covers timezones and yesterday’s bets)
    now = datetime.now(timezone.utc)
    use_full = "--full" in sys.argv or os.environ.get("SYNC_SCOPE") == "full"
    if use_full:
        dates = [date_str(now - timedelta(days=i)) for i in range(2)]  # today, yesterday
    else:
        dates = [date_str(now)]  # today only

    events_by_date = {}
    errors_by_code = {}
    for d in dates:
        events, err_code = fetch_sofascore(d)
        events_by_date[d] = events
        if err_code is not None:
            errors_by_code.setdefault(err_code, []).append(d)
        if d != dates[-1]:
            import time
            time.sleep(0.3)

    n_ok = len(dates) - sum(len(v) for v in errors_by_code.values())
    if errors_by_code:
        parts = [f"{len(v)}x {code}" for code, v in sorted(errors_by_code.items())]
        print(f"[{datetime.now().isoformat()}] SofaScore: {n_ok}/{len(dates)} dates OK, {', '.join(parts)}")
    else:
        print(f"[{datetime.now().isoformat()}] SofaScore: {len(dates)}/{len(dates)} dates OK")

    payload = json.dumps({"eventsByDate": events_by_date}).encode("utf-8")
    url = f"{supabase_url}/functions/v1/settle-bets"
    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {anon_key}",
            "x-settle-cron-secret": cron_secret,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.loads(r.read().decode())
            print(f"[{datetime.now().isoformat()}] settle-bets: updated={out.get('updated', 0)} finalized={out.get('finalized', 0)}")
            return 0
    except urllib.error.HTTPError as e:
        body = e.read().decode() if e.fp else ""
        msg = f"[{datetime.now().isoformat()}] settle-bets HTTP {e.code}: {body}"
        print(msg)  # stdout so it appears in cron log
        print(msg, file=sys.stderr)
        return 1
    except Exception as e:
        msg = f"[{datetime.now().isoformat()}] settle-bets: {e}"
        print(msg)  # stdout so it appears in cron log
        print(msg, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
