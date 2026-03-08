#!/usr/bin/env python3
"""
Raspberry Pi (or any machine) cron script: trigger hourly BetOdds upcoming-odds
sync via the Supabase Edge Function `sync-betodds`.

Recommended cron (every hour at :00):
  0 * * * * . $HOME/.config/betting-pi.env && /usr/bin/python3 $HOME/betting/scripts/pi-sync-betodds.py >> $HOME/betting/odds-sync.log 2>&1

Requires env (e.g. in ~/.config/betting-pi.env):
  SUPABASE_URL=https://xxx.supabase.co
  SUPABASE_ANON_KEY=eyJ...
"""
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime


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


def main() -> int:
    # Load .env from project root, scripts dir, or parent — whichever exists first
    script_dir = os.path.dirname(os.path.abspath(__file__))
    for dir_path in (os.getcwd(), script_dir, os.path.dirname(script_dir)):
        if dir_path:
            load_dotenv(os.path.join(dir_path, ".env"))

    supabase_url = (
        os.environ.get("SUPABASE_URL")
        or os.environ.get("EXPO_PUBLIC_SUPABASE_URL")
        or ""
    ).rstrip("/")
    anon_key = (
        os.environ.get("SUPABASE_ANON_KEY")
        or os.environ.get("EXPO_PUBLIC_SUPABASE_ANON_KEY")
    )

    if not supabase_url or not anon_key:
        print("ERROR: Set SUPABASE_URL and SUPABASE_ANON_KEY", file=sys.stderr)
        return 1

    url = f"{supabase_url}/functions/v1/sync-betodds"
    req = urllib.request.Request(
        url,
        data=b"{}",
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {anon_key}",
        },
    )

    ts = datetime.now().isoformat(timespec="seconds")
    try:
        # The edge function fetches from RapidAPI + upserts into Supabase — give it 2 min
        with urllib.request.urlopen(req, timeout=120) as r:
            out = json.loads(r.read().decode())
            events = out.get("events_synced", 0)
            odds = out.get("odds_synced", 0)
            print(f"[{ts}] sync-betodds OK: events={events} odds={odds}")
            return 0
    except urllib.error.HTTPError as e:
        body = e.read().decode() if e.fp else ""
        msg = f"[{ts}] sync-betodds HTTP {e.code}: {body}"
        print(msg)
        print(msg, file=sys.stderr)
        return 1
    except Exception as e:
        msg = f"[{ts}] sync-betodds ERROR: {e}"
        print(msg)
        print(msg, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
