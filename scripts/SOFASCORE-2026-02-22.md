# Why 2026-02-22 (today) returns 403 in the script but works in incognito

## What we know

- **Incognito browser** → same URL → **200**, you get the JSON.
- **PowerShell** (same URL, same Referer/Origin) → **403** for **2026-02-22** only.
- **PowerShell** for **2026-02-21** and **2026-02-20** → **200**.

So the difference is not the URL or the date string; it’s that SofaScore treats **“today”** differently and allows it only for **browser-like** requests.

## What’s different: browser vs script

| | Incognito | Script (Invoke-WebRequest) |
|--|-----------|----------------------------|
| **Headers** | Full set (Referer, Origin, Sec-Fetch-*, Sec-Ch-Ua, etc.) | We send Referer, Origin, and (now) Sec-Fetch-* / Sec-Ch-Ua – still 403 for today |
| **TLS fingerprint** | Chrome’s (JA3/JA3S) | .NET / Windows stack (different fingerprint) |
| **Context** | Real browser, no cookies in incognito but still “Chrome” | Plain HTTP client |

SofaScore (or their CDN) almost certainly uses **TLS fingerprinting** and/or **bot detection**. For **today’s** data they are stricter and only allow traffic that looks like a real browser (Chrome). Past dates (e.g. 2026-02-20, 2026-02-21) they allow from scripts.

So:

- **2026-02-22** in script → 403 (today protected for non-browser).
- **2026-02-21 / 2026-02-20** in script → 200 (past dates more permissive).

## What we changed in the sync script

1. **Fetch order**  
   We now request **past dates first**, then **today** (2026-02-20 → 2026-02-21 → 2026-02-22). So you still get the two previous days even if today keeps returning 403.

2. **Extra Chrome-like headers**  
   We added `Sec-Fetch-Dest`, `Sec-Fetch-Mode`, `Sec-Fetch-Site`, `Sec-Ch-Ua`, etc. They don’t fix 403 for today (tested), but they make the request closer to what the browser sends.

## What you can do

- **Rely on past dates**  
  Settlement usually needs **yesterday** (and maybe the day before) more than “right now today”. So the script still gets 2026-02-20 and 2026-02-21; 2026-02-22 can keep 403 until the next day (when it becomes “yesterday” and is allowed again).

- **If you must have “today” from the script**  
  You’d need something that uses a real Chrome TLS fingerprint (e.g. headless Chrome/Puppeteer, or a service that runs a browser). That’s heavier and may be against their terms; for bet settlement, using yesterday + day-before is usually enough.

So: **nothing is “wrong” with 2026-02-22 in your script** – the endpoint and date are correct. The block is deliberate on their side for **non-browser** access to **today’s** data.
