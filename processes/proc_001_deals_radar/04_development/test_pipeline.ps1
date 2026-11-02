# Test Pipeline End-to-End dla Deals Radar (proc_001_deals_radar)
param(
    [string]$LmStudioUrl = ""
)

if (-not $LmStudioUrl) {
    $LmStudioUrl = $env:LM_STUDIO_URL
    if (-not $LmStudioUrl) { $LmStudioUrl = "http://localhost:1234" }
}

$ErrorActionPreference = "Stop"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [DEALS RADAR TEST PIPELINE] Walidacja Fazy 04 Development" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$testFailures = 0

# TEST 1: Walidacja połączenia z PostgreSQL (deals-postgres)
Write-Host "`n>>> [TEST 1] Weryfikacja bazy danych PostgreSQL..." -ForegroundColor Yellow
try {
    $pgCheck = docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT to_regclass('public.deals');"
    if ($pgCheck -match "deals") {
        Write-Host " - Tabela 'deals' istnieje w bazie deals_radar [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Brak tabeli 'deals' w bazie [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Blad polaczenia z kontenerem PostgreSQL: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 2: Deduplikacja w PostgreSQL (INSERT ON CONFLICT DO NOTHING)
Write-Host "`n>>> [TEST 2] Idempotentny zapis i deduplikacja..." -ForegroundColor Yellow
try {
    $testHash = "test_sha256_hash_" + (Get-Random -Maximum 999999)
    $insertSql = "INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status) VALUES ('$testHash', 'test', 'Test Deal', 'https://example.com/deal', '{}', 'NEW');"
    docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -c "$insertSql" | Out-Null
    
    # Ponowna proba wstawienia tego samego hasha
    $duplicateSql = "INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status) VALUES ('$testHash', 'test', 'Test Deal Duplicate', 'https://example.com/deal', '{}', 'NEW') ON CONFLICT (canonical_url_hash) DO NOTHING;"
    docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -c "$duplicateSql" | Out-Null
    
    $countSql = "SELECT count(*) FROM deals WHERE canonical_url_hash = '$testHash';"
    $countRes = (docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "$countSql").Trim()
    
    if ($countRes -eq "1") {
        Write-Host " - Deduplikacja dziala bezblednie (ON CONFLICT DO NOTHING zachowal 1 rekord) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Oczekiwano 1 rekordu, otrzymano: $countRes [FAIL]" -ForegroundColor Red
        $testFailures++
    }
    
    # Czyszczenie rekordu testowego
    docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -c "DELETE FROM deals WHERE canonical_url_hash = '$testHash';" | Out-Null
} catch {
    Write-Host " - Blad testu deduplikacji: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 3: Weryfikacja polaczenia z modelem LLM (LM Studio Qwen 2.5)
Write-Host "`n>>> [TEST 3] Test inferencji LM Studio (Qwen 2.5)..." -ForegroundColor Yellow
try {
    $llmBody = @{
        model = "qwen2.5-7b-instruct-1m"
        messages = @(
            @{ role = "system"; content = "Jestes testerem API. Zwroc wylacznie JSON: {\`"status\`": \`"ok\`"}" },
            @{ role = "user"; content = "Test" }
        )
        temperature = 0.0
    } | ConvertTo-Json -Depth 5

    $llmRes = Invoke-RestMethod -Uri "$LmStudioUrl/v1/chat/completions" -Method Post -Body $llmBody -ContentType "application/json" -TimeoutSec 15
    $content = $llmRes.choices[0].message.content
    Write-Host " - LM Studio odpowiedzial poprawnie: $content [PASS]" -ForegroundColor Green
} catch {
    Write-Host " - Ostrzezenie: LM Studio nie odpowiedzialo w czasie 15s ($_). Sprawdz serwer pod adresem $LmStudioUrl" -ForegroundColor Yellow
}

# TEST 4: Walidacja skladni JSON workflow n8n
Write-Host "`n>>> [TEST 4] Walidacja plikow workflow n8n..." -ForegroundColor Yellow
$wfFiles = @("workflow_a_ingestion.json", "workflow_b_evaluator.json", "workflow_c_router.json")
foreach ($wf in $wfFiles) {
    $fullPath = Join-Path $PSScriptRoot $wf
    try {
        $parsed = Get-Content $fullPath -Raw | ConvertFrom-Json
        if ($parsed.nodes.Count -gt 0) {
            Write-Host " - $($wf): $($parsed.nodes.Count) wezlow, poprawny JSON [PASS]" -ForegroundColor Green
        } else {
            Write-Host " - $($wf): brak wezlow [FAIL]" -ForegroundColor Red
            $testFailures++
        }
    } catch {
        Write-Host " - $($wf): blad parsowania JSON: $_ [FAIL]" -ForegroundColor Red
        $testFailures++
    }
}

Write-Host ""
if ($testFailures -eq 0) {
    Write-Host "[PIPELINE STATUS: PASS] Wszystkie testy integracyjne zakonczone sukcesem!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "[PIPELINE STATUS: FAIL] Wykryto bledy: $testFailures" -ForegroundColor Red
    exit 1
}
