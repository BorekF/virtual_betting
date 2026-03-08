# Test SofaScore API from PowerShell (same as edge function / server).
# In browser (incognito) the URL works; from script it often returns 403.
# Run: .\scripts\test-sofascore.ps1

$url = "https://www.sofascore.com/api/v1/sport/football/scheduled-events/2026-02-21"

$headersBasic = @{
    "User-Agent"       = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    "Accept"           = "application/json"
    "Accept-Language"  = "en-US,en;q=0.9"
}

$headersWithReferer = @{
    "User-Agent"       = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    "Accept"           = "application/json"
    "Accept-Language"  = "en-US,en;q=0.9"
    "Referer"          = "https://www.sofascore.com/"
    "Origin"           = "https://www.sofascore.com"
}

Write-Host "--- Test 1: Basic headers (no Referer/Origin) ---"
try {
    $r1 = Invoke-WebRequest -Uri $url -UseBasicParsing -Headers $headersBasic
    Write-Host "Status: $($r1.StatusCode)"
    Write-Host "Content length: $($r1.Content.Length). First 200 chars: $($r1.Content.Substring(0, [Math]::Min(200, $r1.Content.Length)))"
} catch {
    Write-Host "Status: $($_.Exception.Response.StatusCode)"
    if ($_.Exception.Response) {
        $stream = $_.Exception.Response.GetResponseStream()
        if ($stream) {
            $reader = New-Object System.IO.StreamReader($stream)
            Write-Host "Body: $($reader.ReadToEnd())"
            $reader.Close()
        }
    }
}

Write-Host ""
Write-Host "--- Test 2: With Referer + Origin (mimic browser) ---"
try {
    $r2 = Invoke-WebRequest -Uri $url -UseBasicParsing -Headers $headersWithReferer
    Write-Host "Status: $($r2.StatusCode)"
    $preview = $r2.Content.Substring(0, [Math]::Min(400, $r2.Content.Length))
    Write-Host "Content length: $($r2.Content.Length). First 400 chars: $preview"
    if ($r2.Content -match '"events"') { Write-Host "Contains 'events' key - likely OK." }
} catch {
    Write-Host "Status: $($_.Exception.Response.StatusCode)"
    if ($_.Exception.Response) {
        $stream = $_.Exception.Response.GetResponseStream()
        if ($stream) {
            $reader = New-Object System.IO.StreamReader($stream)
            Write-Host "Body: $($reader.ReadToEnd())"
            $reader.Close()
        }
    }
}
