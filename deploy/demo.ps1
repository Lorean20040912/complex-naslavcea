# Demo pentru clientă: site-ul în varianta de producție, pe acest calculator,
# accesibil prin internet la un link https://....trycloudflare.com
#
#   Pornire:   dublu-clic pe deploy\porneste-demo.cmd   (sau: powershell -ExecutionPolicy Bypass -File deploy\demo.ps1)
#   Cu build nou după schimbări în cod:   demo.ps1 -Build
#   Actualizare fără să se schimbe linkul (demo-ul rulează):  npm run build, apoi închideți doar procesul node
#     de pe portul 3100; scriptul copiază varianta nouă și repornește site-ul pe același link.
#
# - Linkul curent se scrie în data-demo\LINK-DEMO.txt (se schimbă doar dacă tunelul trebuie repornit).
# - Dacă site-ul sau tunelul cad, pornesc singure din nou.
# - Cât timp fereastra e deschisă, calculatorul nu intră în somn.
# - Link fix: dacă există data-demo\tunnel.yml (tunel Cloudflare cu nume, legat de un domeniu),
#   se folosește acela și linkul nu se mai schimbă niciodată. Adresa lui stă în data-demo\tunnel-url.txt.
# - Pornire automată la intrarea în Windows: deploy\autostart.ps1 (o singură dată).
# - Baza de date a demo-ului e separată: data-demo\site.db (rezervările și pozele se păstrează între porniri).
param([switch]$Build, [switch]$Log, [string]$Cloudflared = "E:\programare\tools\cloudflared.exe", [int]$Port = 3100)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
$built = Join-Path $root ".next\standalone"
$s = Join-Path $root ".demo-run"   # the demo runs from a copy, so a new build never fights a running server
$demo = Join-Path $root "data-demo"
$linkFile = Join-Path $demo "LINK-DEMO.txt"
$namedCfg = Join-Path $demo "tunnel.yml"
$namedUrl = Join-Path $demo "tunnel-url.txt"
if ($Log) { Start-Transcript -Path (Join-Path $demo "demo.log") -Append | Out-Null }
New-Item -ItemType Directory -Force (Join-Path $demo "uploads") | Out-Null

if (-not (Test-Path $Cloudflared)) { throw "Lipsește $Cloudflared" }

function Sync-Build {
  # Copies the last build (plus public files, static assets and migrations) into the run folder.
  Remove-Item -Recurse -Force (Join-Path $built "data") -ErrorAction SilentlyContinue
  robocopy $built $s /MIR /XD data /NFL /NDL /NJH /NJS /NP | Out-Null
  robocopy (Join-Path $root "public") (Join-Path $s "public") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  robocopy (Join-Path $root ".next\static") (Join-Path $s ".next\static") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  robocopy (Join-Path $root "drizzle") (Join-Path $s "drizzle") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  $global:LASTEXITCODE = 0
}
function Test-NewBuild {
  $a = Join-Path $built "server.js"; $b = Join-Path $s "server.js"
  (Test-Path $a) -and (-not (Test-Path $b) -or (Get-Item $a).LastWriteTime -gt (Get-Item $b).LastWriteTime -or
    (Get-Item (Join-Path $root ".next\BUILD_ID")).LastWriteTime -gt (Get-Item $b).LastWriteTime)
}

if ($Build -or -not (Test-Path (Join-Path $built "server.js"))) {
  Write-Host "Build..." -ForegroundColor Cyan
  npm run build
  if ($LASTEXITCODE) { throw "Build-ul a eșuat" }
}
Sync-Build

if (-not (Test-Path (Join-Path $demo "site.db")) -and -not $env:ADMIN_PASSWORD) {
  $env:ADMIN_PASSWORD = Read-Host "Parola pentru panoul de demo (o dați clientei)"
}
$env:NODE_ENV = "production"
$env:PORT = "$Port"
$env:HOSTNAME = "127.0.0.1"
$env:DATABASE_URL = "file:" + ($demo -replace '\\', '/') + "/site.db"
$env:UPLOAD_DIR = Join-Path $demo "uploads"
$env:MIGRATIONS_DIR = Join-Path $s "drizzle"

# Keys for Google / Facebook sign-in and emails, kept in data-demo\chei.env (never in this script).
# Read again at every start of the site, so new keys work after a restart of the site alone.
function Import-Keys {
  $f = Join-Path $demo "chei.env"
  if (-not (Test-Path $f)) { return }
  $allowed = "GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","FACEBOOK_APP_ID","FACEBOOK_APP_SECRET","RESEND_API_KEY","MAIL_FROM","HOST_EMAIL","TELEGRAM_BOT_TOKEN","TELEGRAM_CHAT_ID"
  foreach ($line in [IO.File]::ReadAllLines($f)) {
    if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$' -and $allowed -contains $Matches[1]) {
      $v = $Matches[2].Trim('"')
      if ($v) { Set-Item "env:$($Matches[1])" $v } else { Remove-Item "env:$($Matches[1])" -ErrorAction SilentlyContinue }
    }
  }
}

# Keep the PC awake while this window runs (released automatically when it closes).
Add-Type -Namespace Win -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
[Win.Power]::SetThreadExecutionState([uint32]"0x80000001") | Out-Null  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED

$server = $null; $quick = $null; $named = $null; $quickUrl = $null; $shown = $null
$tlog = Join-Path $demo "tunnel-$Port.log"
$nlog = Join-Path $demo "tunnel-named.log"

function Show-Link($url) {
  if ($url -eq $script:shown) { return }
  $script:shown = $url
  "Site:  $url/ro`r`nPanou: $url/admin`r`nPornit: $(Get-Date -Format 'yyyy-MM-dd HH:mm')" | Set-Content -Encoding utf8 $linkFile
  Write-Host ""
  Write-Host "  LINK DEMO:  $url/ro" -ForegroundColor Green
  Write-Host "  PANOU:      $url/admin" -ForegroundColor Green
  Write-Host "  (salvat în $linkFile)   Închideți fereastra ca să opriți demo-ul." -ForegroundColor Gray
  Write-Host ""
}
function Test-Live($url) {
  try { if ((Invoke-WebRequest -UseBasicParsing "$url/ro" -TimeoutSec 8).StatusCode -eq 200) { return $true } } catch {}
  # Routerul local poate ține minte un răspuns DNS vechi: verificăm și prin 1.1.1.1.
  try {
    $h = ([Uri]$url).Host
    $ip = (Resolve-DnsName $h -Type A -Server 1.1.1.1 -DnsOnly -ErrorAction Stop | Where-Object IPAddress | Select-Object -First 1).IPAddress
    if (-not $ip) { return $false }
    $code = & curl.exe -s -o NUL -m 10 -w "%{http_code}" --resolve "${h}:443:$ip" "$url/ro"
    return ($code -eq "200")
  } catch { return $false }
}

try {
  $tick = 0
  while ($true) {
    if (-not $server -or $server.HasExited) {
      if (Test-NewBuild) { Write-Host "Copiez varianta nouă a site-ului" -ForegroundColor Cyan; Sync-Build }
      Import-Keys
      Write-Host "$(Get-Date -Format HH:mm:ss) Pornesc site-ul pe portul $Port" -ForegroundColor Cyan
      $server = Start-Process node -ArgumentList "server.js" -WorkingDirectory $s -NoNewWindow -PassThru
      Start-Sleep 3
    }

    # Fixed link (named tunnel bound to the domain): runs whenever its config exists.
    $hasNamed = (Test-Path $namedCfg) -and (Test-Path $namedUrl)
    if ($hasNamed -and (-not $named -or $named.HasExited)) {
      Write-Host "$(Get-Date -Format HH:mm:ss) Pornesc tunelul pentru domeniu..." -ForegroundColor Cyan
      $named = Start-Process $Cloudflared -ArgumentList "tunnel --no-autoupdate --config `"$namedCfg`" run" -NoNewWindow -PassThru -RedirectStandardError $nlog
      Start-Sleep 5
    }
    $domainUrl = if ($hasNamed) { (Get-Content $namedUrl -TotalCount 1).Trim() } else { $null }
    # Every minute: is the domain reachable yet? (it becomes so once the domain is active in Cloudflare)
    $domainLive = $false
    if ($domainUrl -and $shown -eq $domainUrl -and $named -and -not $named.HasExited) { $domainLive = $true }
    elseif ($domainUrl -and $tick % 6 -eq 0) { $domainLive = Test-Live $domainUrl }

    if ($domainLive) {
      Show-Link $domainUrl
      if ($quick -and -not $quick.HasExited) { Stop-Process -Id $quick.Id -Force -ErrorAction SilentlyContinue; $quick = $null }
    } else {
      # Temporary link until the domain works.
      if (-not $quick -or $quick.HasExited) {
        Write-Host "$(Get-Date -Format HH:mm:ss) Pornesc tunelul temporar..." -ForegroundColor Cyan
        Remove-Item $tlog -ErrorAction SilentlyContinue
        $quick = Start-Process $Cloudflared -ArgumentList "tunnel --no-autoupdate --url http://127.0.0.1:$Port" -NoNewWindow -PassThru -RedirectStandardError $tlog
        $quickUrl = $null
        for ($i = 0; $i -lt 60 -and -not $quickUrl; $i++) {
          Start-Sleep 1
          if (Test-Path $tlog) { $quickUrl = (Select-String -Path $tlog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -AllMatches | Select-Object -First 1).Matches.Value }
        }
        if (-not $quickUrl) { Write-Host "Tunelul nu a dat link; reîncerc." -ForegroundColor Yellow; Stop-Process -Id $quick.Id -Force -ErrorAction SilentlyContinue }
      }
      if ($quickUrl) { Show-Link $quickUrl }
    }
    $tick++
    Start-Sleep 10
  }
} finally {
  foreach ($p in $quick, $named, $server) { if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
}
