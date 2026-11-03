# Aktywacja / Deaktywacja workflow w n8n
param(
    [Parameter(Mandatory=$true)]
    [string]$WorkflowId,
    [ValidateSet("activate", "deactivate")]
    [string]$Action = "activate"
)

$n8nBaseUrl = $env:N8N_BASE_URL
if (-not $n8nBaseUrl) { $n8nBaseUrl = "http://127.0.0.1:5678" }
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

$uri = "$n8nBaseUrl/api/v1/workflows/$WorkflowId/$Action"
try {
    $res = Invoke-RestMethod -Uri $uri -Method Post -Headers $headers
    Write-Host "[OK] Workflow $WorkflowId zostal pomyslnie: $Action!" -ForegroundColor Green
} catch {
    Write-Host "[BLAD] Blad wywolania $Action : $_" -ForegroundColor Red
}

