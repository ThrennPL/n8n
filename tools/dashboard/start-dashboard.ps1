# Start Tools Dashboard Hub (Port 8080)
$scriptDir = $PSScriptRoot
Set-Location $scriptDir

# Załaduj zmienne środowiskowe z pliku .env (jeśli istnieje)
$envPath = Join-Path $scriptDir "..\..\.env"
if (Test-Path $envPath) {
    Get-Content $envPath | Where-Object { $_ -match '^\s*([^#=]+)\s*=\s*(.*)\s*$' } | ForEach-Object {
        $k = $matches[1].Trim()
        $v = $matches[2].Trim()
        if (-not [System.Environment]::GetEnvironmentVariable($k, "Process")) {
            [System.Environment]::SetEnvironmentVariable($k, $v, "Process")
        }
    }
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [START] Tools Dashboard Hub (Modular v2.0.0)" -ForegroundColor Cyan
Write-Host " Adres Launcher Hub: http://localhost:8080" -ForegroundColor Green
Write-Host " Adres Deals Radar:  http://localhost:8080/modules/proc_001_deals_radar/" -ForegroundColor Green
if (-not $env:PG_PASSWORD) {
    Write-Host " [OSTRZEZENIE] Brak PG_PASSWORD w srodowisku lub pliku .env!" -ForegroundColor Yellow
}
Write-Host "==========================================================" -ForegroundColor Cyan

node core/hub-server.js
