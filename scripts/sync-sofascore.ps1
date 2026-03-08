# Full sync on Windows: fetch SofaScore (Invoke-WebRequest gets 200 here) and POST to settle-bets.
# Run from project root: .\scripts\sync-sofascore.ps1
# Requires .env with EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, SETTLE_CRON_SECRET.

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir

# Load .env from project root
$envPath = Join-Path $projectRoot ".env"
if (Test-Path $envPath) {
    Get-Content $envPath -Encoding UTF8 | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line -match "^([^=]+)=(.*)$") {
            $key = $matches[1].Trim()
            $val = $matches[2].Trim()
            if ($val.StartsWith('"') -and $val.EndsWith('"')) { $val = $val.Substring(1, $val.Length - 2) }
            elseif ($val.StartsWith("'") -and $val.EndsWith("'")) { $val = $val.Substring(1, $val.Length - 2) }
            [Environment]::SetEnvironmentVariable($key, $val, "Process")
        }
    }
}

$baseUrl = $env:EXPO_PUBLIC_SUPABASE_URL
if (-not $baseUrl) { $baseUrl = $env:SUPABASE_URL }
$anonKey = $env:EXPO_PUBLIC_SUPABASE_ANON_KEY
if (-not $anonKey) { $anonKey = $env:SUPABASE_ANON_KEY }
$cronSecret = $env:SETTLE_CRON_SECRET

if (-not $baseUrl -or -not $anonKey) {
    Write-Error "Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (in .env or env)"
    exit 1
}
if (-not $cronSecret) {
    Write-Error "Set SETTLE_CRON_SECRET (must match Supabase Edge Function secret)"
    exit 1
}

$baseUrl = $baseUrl.TrimEnd("/")
# Exact same headers as the one-liner that works for you (no extra Sec-* — those can trigger bot checks)
$headers = @{
    "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    "Accept"     = "application/json"
    "Referer"    = "https://www.sofascore.com/"
    "Origin"     = "https://www.sofascore.com"
}

$eventsByDate = @{}
$today = [DateTime]::UtcNow
foreach ($i in 0..2) {
    $d = $today.AddDays(-$i)
    $dateStr = $d.ToString("yyyy-MM-dd")
    $url = "https://www.sofascore.com/api/v1/sport/football/scheduled-events/$dateStr"
    try {
        $r = Invoke-WebRequest -Uri $url -UseBasicParsing -Headers $headers
        $data = $r.Content | ConvertFrom-Json
        $events = $data.events
        if (-not $events) { $events = $data.data.events }
        if (-not $events) { $events = @() }
        $eventsByDate[$dateStr] = @($events)
        Write-Host "SofaScore $dateStr : $($events.Count) events"
    } catch {
        Write-Warning "SofaScore $dateStr : $($_.Exception.Response.StatusCode)"
        $eventsByDate[$dateStr] = @()
    }
    if ($i -lt 2) { Start-Sleep -Milliseconds 300 }
}

# Build JSON: eventsByDate = { "YYYY-MM-DD": [ ...events... ], ... }
$sb = [System.Text.StringBuilder]::new()
[void]$sb.Append('{"eventsByDate":{')
$dates = @($eventsByDate.Keys) | Sort-Object
$firstDate = $true
foreach ($date in $dates) {
    if (-not $firstDate) { [void]$sb.Append(",") }
    $firstDate = $false
    $arr = $eventsByDate[$date]
    $jsonArr = ($arr | ConvertTo-Json -Depth 50 -Compress)
    [void]$sb.Append('"')
    [void]$sb.Append($date)
    [void]$sb.Append('":')
    [void]$sb.Append($jsonArr)
}
[void]$sb.Append("}}")
$body = $sb.ToString()

$settleUrl = "$baseUrl/functions/v1/settle-bets"
$resp = Invoke-RestMethod -Uri $settleUrl -Method Post -ContentType "application/json" `
    -Headers @{
        "Authorization"         = "Bearer $anonKey"
        "x-settle-cron-secret"   = $cronSecret
    } `
    -Body $body

Write-Host "settle-bets: updated=$($resp.updated) finalized=$($resp.finalized)"
exit 0
