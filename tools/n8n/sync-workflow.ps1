param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("pull", "push", "list")]
    [string]$Action,

    [string]$WorkflowId,
    [string]$Process,
    [string]$File = ""
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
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
    Write-Host "[BLAD KRYTYCZNY] Brak zmiennej srodowiskowej N8N_LOCAL_API_KEY_TMD!" -ForegroundColor Red
    exit 1
}

$headers = @{
    "X-N8N-API-KEY" = $apiKey
    "Content-Type"  = "application/json"
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [N8N GITOPS SYNC] Akcja: $Action | Serwer: $n8nBaseUrl" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

if ($Action -eq "list") {
    $uri = "$n8nBaseUrl/api/v1/workflows"
    try {
        $res = Invoke-RestMethod -Uri $uri -Method Get -Headers $headers
        Write-Host "Zainstalowane workflowy w n8n:" -ForegroundColor Green
        foreach ($wf in $res.data) {
            $st = if ($wf.active) { "[ACTIVE]" } else { "[INACTIVE]" }
            $wName = $wf.name
            $wId = $wf.id
            $vId = $wf.versionId
            Write-Host " - ID: $wId | $st $wName (versionId: $vId)"
        }
    } catch {
        Write-Host "[BLAD] Nie udalo sie polaczyc z n8n ($n8nBaseUrl): $_" -ForegroundColor Red
        exit 1
    }
}
elseif ($Action -eq "pull") {
    if (-not $WorkflowId -or -not $Process) {
        Write-Host "[BLAD] Wymagane parametry: -WorkflowId oraz -Process" -ForegroundColor Red
        exit 1
    }
    $targetDir = Join-Path $repoRoot "processes\$Process\04_development"
    if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Force -Path $targetDir | Out-Null }
    $fileName = if ($File) { $File } else { "workflow.json" }
    $targetFile = Join-Path $targetDir $fileName

    $uri = "$n8nBaseUrl/api/v1/workflows/$WorkflowId"
    Write-Host "Pobieranie workflow $WorkflowId z n8n..." -ForegroundColor Yellow
    $wf = Invoke-RestMethod -Uri $uri -Method Get -Headers $headers

    $jsonStr = $wf.data | ConvertTo-Json -Depth 20
    Set-Content -Path $targetFile -Value $jsonStr -Encoding UTF8

    $sanitizeScript = Join-Path $PSScriptRoot "..\security\sanitize-workflow.ps1"
    & powershell -ExecutionPolicy Bypass -File $sanitizeScript -FilePath $targetFile

    Write-Host "[SUKCES] Workflow zapisany w: $targetFile" -ForegroundColor Green
}
elseif ($Action -eq "push") {
    if (-not $WorkflowId -or -not $Process) {
        Write-Host "[BLAD] Wymagane parametry: -WorkflowId oraz -Process" -ForegroundColor Red
        exit 1
    }
    $fileName = if ($File) { $File } else { "workflow.json" }
    $sourceFile = Join-Path $repoRoot "processes\$Process\04_development\$fileName"
    if (-not (Test-Path $sourceFile)) {
        Write-Host "[BLAD] Plik zrodlowy nie istnieje: $sourceFile" -ForegroundColor Red
        exit 1
    }

    $sanitizeScript = Join-Path $PSScriptRoot "..\security\sanitize-workflow.ps1"
    & powershell -ExecutionPolicy Bypass -File $sanitizeScript -FilePath $sourceFile
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[BLOKADA PUSHA] Plik zawiera zabronione sekrety!" -ForegroundColor Red
        exit 1
    }

    $uri = "$n8nBaseUrl/api/v1/workflows/$WorkflowId"
    $remote = Invoke-RestMethod -Uri $uri -Method Get -Headers $headers
    $local = Get-Content $sourceFile -Raw -Encoding UTF8 | ConvertFrom-Json

    if ($local.versionId -and $remote.data.versionId -ne $local.versionId) {
        $remVer = $remote.data.versionId
        $locVer = $local.versionId
        Write-Host "[KONFLIKT GITOPS] Wersja na serwerze n8n ($remVer) rozni sie od wersji lokalnej ($locVer)!" -ForegroundColor Red
        Write-Host "Ktos edytowal workflow w GUI n8n poza repozytorium. Zrob najpierw pull i wykonaj diff/merge!" -ForegroundColor Red
        exit 1
    }

    $bodyJson = @{
        name = $local.name
        nodes = $local.nodes
        connections = $local.connections
        settings = $local.settings
    } | ConvertTo-Json -Depth 30
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($bodyJson)
    $utf8Headers = @{
        "X-N8N-API-KEY" = $apiKey
    }

    $res = Invoke-RestMethod -Uri $uri -Method Put -Headers $utf8Headers -Body $bodyBytes -ContentType "application/json; charset=utf-8"
    $newVer = $res.data.versionId
    Write-Host "[SUKCES] Workflow zaktualizowany na serwerze n8n! Nowy versionId: $newVer" -ForegroundColor Green
}
