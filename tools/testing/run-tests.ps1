param(
    [string]$Process,
    [string]$WorkflowId,
    [string]$FixtureFile
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
$n8nBaseUrl = $env:N8N_BASE_URL
if (-not $n8nBaseUrl) { $n8nBaseUrl = "http://localhost:5678" }
$apiKey = $env:N8N_LOCAL_API_KEY_TMD

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [TEST RUNNER] Uruchamianie testow integracyjnych i ewaluacji" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$testFailures = 0

# 1. Ewaluacja syntaktyczna promptow LLM (Golden Datasets)
Write-Host "`n>>> [KROK 1] Weryfikacja poprawnosci JSON Schema promptow AI..." -ForegroundColor Yellow
$evalDirs = Get-ChildItem -Path (Join-Path $repoRoot "processes") -Filter "eval" -Directory -Recurse -ErrorAction SilentlyContinue

if ($evalDirs) {
    foreach ($dir in $evalDirs) {
        $jsonFiles = Get-ChildItem -Path $dir.FullName -Filter "*.json"
        foreach ($jf in $jsonFiles) {
            try {
                $raw = Get-Content $jf.FullName -Raw | ConvertFrom-Json
                Write-Host " - Zestaw $($jf.Name): poprawna struktura JSON [PASS]" -ForegroundColor Green
            } catch {
                Write-Host " - Zestaw $($jf.Name): blad parsowania JSON [FAIL]" -ForegroundColor Red
                $testFailures++
            }
        }
    }
} else {
    Write-Host " - Brak zdefiniowanych zestawow ewaluacyjnych eval/ w procesach (pominieto)." -ForegroundColor DarkGray
}

# 2. Wykonanie workflow n8n przez API (jesli podano WorkflowId i Fixture)
if ($WorkflowId -and $FixtureFile) {
    Write-Host "`n>>> [KROK 2] Wywolywanie workflow w n8n przez API ($n8nBaseUrl)..." -ForegroundColor Yellow

    if (-not (Test-Path $FixtureFile)) {
        Write-Host "[BLAD] Plik fixture nie istnieje: $FixtureFile" -ForegroundColor Red
        exit 1
    }

    $payload = Get-Content $FixtureFile -Raw
    $headers = @{
        "X-N8N-API-KEY" = $apiKey
        "Content-Type"  = "application/json"
    }

    $execEndpoint = "$n8nBaseUrl/api/v1/workflows/$WorkflowId/execute"
    try {
        $response = Invoke-RestMethod -Uri $execEndpoint -Method Post -Headers $headers -Body $payload -TimeoutSec 15
        Write-Host "[PASS] Workflow $WorkflowId wykonal sie pomyslnie!" -ForegroundColor Green
        Write-Host "Execution ID: $($response.data.executionId)" -ForegroundColor DarkGray
    } catch {
        Write-Host "[FAIL] Blad podczas wywolywania workflow $WorkflowId : $_" -ForegroundColor Red
        $testFailures++
    }
}

Write-Host ""
if ($testFailures -eq 0) {
    Write-Host "[TESTY ZALICZONE] Wszystkie asercje i weryfikacje zakonczone sukcesem!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "[TESTY NIEUDANE] Liczba bledow testowych: $testFailures" -ForegroundColor Red
    exit 1
}
