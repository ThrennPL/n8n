param(
    [Parameter(Mandatory=$true)]
    [string]$Process,

    [Parameter(Mandatory=$true)]
    [ValidateSet("01", "02", "03", "04")]
    [string]$Phase,

    [string]$Owner = "Grzegorz"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
$auditScript = Join-Path $PSScriptRoot "audit-phase.ps1"
$approvalsFile = Join-Path $repoRoot "APPROVALS.md"

Write-Host ">>> Sprawdzanie warunkow audytu technicznego przed akceptacja..." -ForegroundColor Cyan
& powershell -ExecutionPolicy Bypass -File $auditScript -Process $Process -Phase $Phase
if ($LASTEXITCODE -ne 0) {
    Write-Host "[BLOKADA] Faza nie przeszla pomyslnie audytu. Usun bledy przed podpisaniem akceptacji!" -ForegroundColor Red
    exit 1
}

$phaseName = switch ($Phase) {
    "01" { "01_business" }
    "02" { "02_architecture" }
    "03" { "03_system" }
    "04" { "04_development" }
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host " FORMALNA AKCEPTACJA FAZY (TRYB SOLO)" -ForegroundColor Yellow
Write-Host " Proces: $Process" -ForegroundColor Yellow
Write-Host " Faza:   $phaseName" -ForegroundColor Yellow
Write-Host " Podpis: $Owner" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Yellow

$confirmation = Read-Host "Czy na pewno zatwierdzasz powyzsza faze? (Wpisz 'T' aby potwierdzic)"

if ($confirmation -eq "T" -or $confirmation -eq "t") {
    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm")
    $newEntry = "| $timestamp | $Process | $phaseName | ACCEPTED | $Owner |"
    Add-Content -Path $approvalsFile -Value $newEntry
    Write-Host "[SUKCES] Faza zostala formalnie zaakceptowana i zarejestrowana w APPROVALS.md!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "[ANULOWANO] Akceptacja zostala przerwana przez Wlasciciela." -ForegroundColor DarkYellow
    exit 0
}
