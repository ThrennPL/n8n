# Start Deals Radar Web Dashboard (Port 8080)
$scriptDir = $PSScriptRoot
Set-Location $scriptDir

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [START] Deals Radar Operator Dashboard" -ForegroundColor Cyan
Write-Host " Adres GUI: http://localhost:8080" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan

node server.js

