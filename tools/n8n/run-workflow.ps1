# Skrypt wyzwalania workflow w n8n
param(
    [Parameter(Mandatory=$true)]
    [string]$WorkflowId
)

$n8nBaseUrl = $env:N8N_BASE_URL
if (-not $n8nBaseUrl) { $n8nBaseUrl = "http://localhost:5678" }
$apiKey = $env:N8N_LOCAL_API_KEY_TMD
if (-not $apiKey) {
    $apiKey = [System.Environment]::GetEnvironmentVariable("N8N_LOCAL_API_KEY_TMD", "User")
}
if (-not $apiKey) {
    $apiKey = [System.Environment]::GetEnvironmentVariable("N8N_LOCAL_API_KEY_TMD", "Machine")
}

$headers = @{
    "X-N8N-API-KEY" = $apiKey
    "Content-Type"  = "application/json"
}

Write-Host "Uruchamianie workflow $WorkflowId..." -ForegroundColor Yellow
try {
    # Proba wywolania testowego w n8n API
    $res = Invoke-RestMethod -Uri "$n8nBaseUrl/api/v1/workflows/$WorkflowId/run" -Method Post -Headers $headers -Body "{}"
    Write-Host "[OK] Wynik wykonania:" -ForegroundColor Green
    $res | ConvertTo-Json -Depth 5
} catch {
    Write-Host "[INFO] Endpoint /run odpowiedzial: $($_.Exception.Message)" -ForegroundColor DarkGray
    # Alternatywnie: activate workflow or test via CLI
}

