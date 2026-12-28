# Leagă demo-ul de domeniu: după asta site-ul de pe acest calculator se vede la https://visit-naslavcea.md
# (și www), cu aceeași adresă mereu. Se rulează o singură dată, după ce domeniul e activ în Cloudflare.
#   powershell -ExecutionPolicy Bypass -File E:\programare\site\deploy\tunel-fix.ps1
# La lansarea pe server: ștergeți data-demo\tunnel.yml și îndreptați DNS-ul din Cloudflare spre IP-ul serverului.
param([string]$Domain = "visit-naslavcea.md", [string]$Name = "beciul-demo", [int]$Port = 3100,
      [string]$Cloudflared = "E:\programare\tools\cloudflared.exe")
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$demo = Join-Path $root "data-demo"
$cfDir = Join-Path $env:USERPROFILE ".cloudflared"

# 1. Authorization: opens the Cloudflare page in the browser; choose the domain and press Authorize.
if (-not (Test-Path (Join-Path $cfDir "cert.pem"))) {
  Write-Host "Se deschide pagina Cloudflare. Alegeți $Domain și apăsați Authorize." -ForegroundColor Cyan
  & $Cloudflared tunnel login
  if ($LASTEXITCODE) { throw "Autorizarea nu s-a făcut." }
}

# 2. The tunnel (created once; reused if it already exists)
$list = & $Cloudflared tunnel list --output json | ConvertFrom-Json
$t = $list | Where-Object { $_.name -eq $Name } | Select-Object -First 1
if (-not $t) {
  & $Cloudflared tunnel create $Name
  if ($LASTEXITCODE) { throw "Tunelul nu s-a creat." }
  $t = (& $Cloudflared tunnel list --output json | ConvertFrom-Json) | Where-Object { $_.name -eq $Name } | Select-Object -First 1
}
$id = $t.id
$cred = Join-Path $cfDir "$id.json"
if (-not (Test-Path $cred)) { throw "Lipsește fișierul de acces al tunelului: $cred" }

# 3. DNS: the domain and www point to the tunnel
& $Cloudflared tunnel route dns --overwrite-dns $Name $Domain
& $Cloudflared tunnel route dns --overwrite-dns $Name "www.$Domain"

# 4. Config read by demo.ps1
@"
tunnel: $id
credentials-file: $cred
ingress:
  - hostname: $Domain
    service: http://127.0.0.1:$Port
  - hostname: www.$Domain
    service: http://127.0.0.1:$Port
  - service: http_status:404
"@ | Set-Content -Encoding ascii (Join-Path $demo "tunnel.yml")
"https://$Domain" | Set-Content -Encoding ascii (Join-Path $demo "tunnel-url.txt")

Write-Host "Gata. Reporniți demo-ul (sau calculatorul): site-ul va fi la https://$Domain" -ForegroundColor Green
