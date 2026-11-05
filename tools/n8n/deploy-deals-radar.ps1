# Wdrożenie mikroprocesów Deals Radar do instancji n8n
$ErrorActionPreference = "Stop"

$n8nBaseUrl = $env:N8N_BASE_URL
if (-not $n8nBaseUrl) { $n8nBaseUrl = "http://localhost:5678" }
$apiKey = $env:N8N_LOCAL_API_KEY_TMD
if (-not $apiKey) {
    $apiKey = [System.Environment]::GetEnvironmentVariable("N8N_LOCAL_API_KEY_TMD", "User")
}
if (-not $apiKey) {
    $apiKey = [System.Environment]::GetEnvironmentVariable("N8N_LOCAL_API_KEY_TMD", "Machine")
}

if (-not $apiKey) {
    Write-Host "[BLAD] Brak zmiennej N8N_LOCAL_API_KEY_TMD" -ForegroundColor Red
    exit 1
}

$headers = @{
    "X-N8N-API-KEY" = $apiKey
    "Content-Type"  = "application/json"
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [N8N DEPLOYER] Wdrazanie mikroprocesow Deals Radar" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Sprawdzenie / Utworzenie poświadczeń PostgreSQL
Write-Host "`n>>> [1/3] Konfiguracja poswiadczen PostgreSQL w n8n..." -ForegroundColor Yellow
$credId = $null
try {
    $existingCreds = Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/credentials" -Method Get -Headers $headers
    $pgCred = $existingCreds.data | Where-Object { $_.type -eq "postgres" -and $_.name -like "*Deals*" }
    if ($pgCred) {
        $credId = $pgCred.id
        Write-Host " - Znaleziono istniejace poswiadczenie Deals PostgreSQL (ID: $credId)" -ForegroundColor Green
    }
} catch {
    Write-Host " - Nie udalo sie pobrac listy poswiadczen: $_" -ForegroundColor DarkGray
}

if (-not $credId) {
    Write-Host " - Tworzenie nowego poswiadczenia Deals PostgreSQL w n8n..." -ForegroundColor Yellow
    $pgHost = $env:PG_HOST; if (-not $pgHost) { $pgHost = "host.docker.internal" }
    $pgPort = $env:PG_PORT; if (-not $pgPort) { $pgPort = 5432 }
    $pgDb   = $env:PG_DATABASE; if (-not $pgDb) { $pgDb = "deals_radar" }
    $pgUser = $env:PG_USER; if (-not $pgUser) { $pgUser = "n8n_deals" }
    $pgPass = $env:PG_PASSWORD
    if (-not $pgPass) {
        Write-Host "[OSTRZEZENIE] Brak zmiennej PG_PASSWORD! Uzyj zmiennej srodowiskowej PG_PASSWORD." -ForegroundColor Yellow
        $pgPass = ""
    }

    $newCredBody = @{
        name = "Deals PostgreSQL"
        type = "postgres"
        data = @{
            host = $pgHost
            port = [int]$pgPort
            database = $pgDb
            user = $pgUser
            password = $pgPass
            ssl = "disable"
        }
    } | ConvertTo-Json -Depth 5

    try {
        $credBytes = [System.Text.Encoding]::UTF8.GetBytes($newCredBody)
        $createdCred = Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/credentials" -Method Post -Headers @{ "X-N8N-API-KEY" = $apiKey } -Body $credBytes -ContentType "application/json; charset=utf-8"
        $credId = $createdCred.id
        Write-Host " - Utworzono poswiadczenie PostgreSQL o ID: $credId" -ForegroundColor Green
    } catch {
        Write-Host " - Blad tworzenia poswiadczenia przez API: $_. Uzywamy domyslnego ID: deals-postgres-cred" -ForegroundColor Yellow
        $credId = "deals-postgres-cred"
    }
}

# 2. Pobranie istniejacych workflowow, aby sprawdzic czy juz istnieja
Write-Host "`n>>> [2/3] Sprawdzanie istniejacych workflowow..." -ForegroundColor Yellow
$existingWfs = (Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/workflows" -Method Get -Headers $headers).data

$workflowsToDeploy = @(
    @{ File = "workflow_a_ingestion.json"; Name = "Deals Radar - A: Ingestion & Deduplication" },
    @{ File = "workflow_b_evaluator.json"; Name = "Deals Radar - B: LLM Evaluation" },
    @{ File = "workflow_c_router.json"; Name = "Deals Radar - C: Notification Router" },
    @{ File = "workflow_d_drainer.json"; Name = "Deals Radar - D: Queue Drainer" },
    @{ File = "workflow_e_cleanup.json"; Name = "Deals Radar - E: Cleanup & Retention" }
)

$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
$deployedWorkflows = @()

foreach ($wfItem in $workflowsToDeploy) {
    $filePath = Join-Path $repoRoot "processes\proc_001_deals_radar\04_development\$($wfItem.File)"
    $wfJson = Get-Content $filePath -Raw -Encoding UTF8 | ConvertFrom-Json
    
    # Podmiana ID credentiala jesli mamy z n8n
    if ($credId) {
        foreach ($node in $wfJson.nodes) {
            if ($node.credentials -and $node.credentials.postgres) {
                $node.credentials.postgres.id = $credId
            }
        }
    }

    $matched = $existingWfs | Where-Object { $_.name -eq $wfItem.Name }
    $bodyJson = @{
        name = $wfItem.Name
        nodes = $wfJson.nodes
        connections = $wfJson.connections
        settings = $wfJson.settings
    } | ConvertTo-Json -Depth 30
    
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($bodyJson)
    $utf8Headers = @{
        "X-N8N-API-KEY" = $apiKey
    }

    if ($matched) {
        $wfId = $matched.id
        Write-Host " - Aktualizacja istniejacego: $($wfItem.Name) (ID: $wfId)..." -ForegroundColor Yellow
        $res = Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/workflows/$wfId" -Method Put -Headers $utf8Headers -Body $bodyBytes -ContentType "application/json; charset=utf-8"
        Write-Host "   [ZAKTUALIZOWANO] $wfId" -ForegroundColor Green
        $deployedWorkflows += @{ Name = $wfItem.Name; Id = $wfId }
    } else {
        Write-Host " - Tworzenie nowego workflow: $($wfItem.Name)..." -ForegroundColor Yellow
        $res = Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/workflows" -Method Post -Headers $utf8Headers -Body $bodyBytes -ContentType "application/json; charset=utf-8"
        $newId = $res.data.id
        Write-Host "   [UTWORZONO] $newId" -ForegroundColor Green
        $deployedWorkflows += @{ Name = $wfItem.Name; Id = $newId }
    }
}

Write-Host "`n>>> [3/3] Podsumowanie wdrozenia:" -ForegroundColor Cyan
foreach ($dw in $deployedWorkflows) {
    Write-Host " - $($dw.Name): $n8nBaseUrl/workflow/$($dw.Id)" -ForegroundColor Green
}
Write-Host "`n[SUKCES] Wszystkie mikroprocesy Deals Radar zostaly wdrozone do n8n!" -ForegroundColor Green
