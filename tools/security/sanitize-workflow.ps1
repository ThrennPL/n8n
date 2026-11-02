param(
    [string]$FilePath,
    [switch]$FullRepoScan
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [SECRETS SANITIZER] Skaner bezpieczenstwa i prywatnosci" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$filesToScan = @()
if ($FilePath) {
    if (Test-Path $FilePath) { $filesToScan += (Get-Item $FilePath) }
} elseif ($FullRepoScan) {
    $thisScript = $MyInvocation.MyCommand.Path
    $filesToScan = Get-ChildItem -Path $repoRoot -Recurse -File -Include *.json,*.md,*.js,*.ps1,*.yml,*.yaml | 
        Where-Object { 
            $_.FullName -notmatch "node_modules" -and 
            $_.FullName -notmatch "\.git\\" -and
            $_.Name -ne ".env.example" -and
            $_.FullName -ne $thisScript
        }
} else {
    $processesDir = Join-Path $repoRoot "processes"
    if (Test-Path $processesDir) {
        $filesToScan = Get-ChildItem -Path $processesDir -Filter "*workflow*.json" -Recurse
    }
}

if ($filesToScan.Count -eq 0) {
    Write-Host "Brak plikow do przeskanowania." -ForegroundColor Green
    exit 0
}

$forbiddenPatterns = @(
    '(?i)"password"\s*:\s*"(?!(\$env|\{\{))[^"]{3,}"',
    '(?i)"api[-_]?key"\s*:\s*"(?!(\$env|\{\{))[^"]{6,}"',
    '(?i)"bearer\s+[a-zA-Z0-9_\-\.]{15,}"',
    '(?i)"client_secret"\s*:\s*"(?!(\$env|\{\{))[^"]{6,}"',
    '(?i)"private_key"\s*:\s*"-----BEGIN',
    '(?i)"token"\s*:\s*"(?!(\$env|\{\{))ey[a-zA-Z0-9_\-\.]{20,}"',
    '192\.168\.\d{1,3}\.\d{1,3}',
    '172\.17\.\d{1,3}\.\d{1,3}',
    'n8n_deals_secure_pass'
)

$issuesFound = 0

foreach ($file in $filesToScan) {
    $content = Get-Content $file.FullName -Raw
    foreach ($pattern in $forbiddenPatterns) {
        if ($content -match $pattern) {
            Write-Host "[ALARM] Plik $($file.FullName) zawiera zabroniony wzorzec: $pattern" -ForegroundColor Red
            $issuesFound++
        }
    }
}

if ($issuesFound -gt 0) {
    Write-Host ""
    Write-Host "[BLAD KRYTYCZNY] Wykryto $issuesFound naruszen bezpieczenstwa/prywatnosci!" -ForegroundColor Red
    exit 1
} else {
    Write-Host "[OK] Przeskanowano $($filesToScan.Count) plikow. Zero wyciekow haseł, tokenow i prywatnych IP!" -ForegroundColor Green
    exit 0
}
