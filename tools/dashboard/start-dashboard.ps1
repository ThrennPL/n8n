# Start Deals Radar Web Dashboard (Port 8080)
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
Write-Host " [START] Deals Radar Operator Dashboard" -ForegroundColor Cyan
Write-Host " Adres GUI: http://localhost:8080" -ForegroundColor Green
if (-not $env:PG_PASSWORD) {
    Write-Host " [OSTRZEZENIE] Brak PG_PASSWORD w srodowisku lub pliku .env!" -ForegroundColor Yellow
}
Write-Host "==========================================================" -ForegroundColor Cyan

node server.js

