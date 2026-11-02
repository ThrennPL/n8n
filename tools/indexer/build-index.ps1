$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path
$processesDir = Join-Path $repoRoot "processes"
$indexFile = Join-Path $repoRoot "INDEX.md"

Write-Host ">>> Generowanie dynamicznego rejestru wiedzy (INDEX.md)..." -ForegroundColor Cyan

$artifacts = @()
$openQuestions = @()

if (Test-Path $processesDir) {
    $mdFiles = Get-ChildItem -Path $processesDir -Filter "*.md" -Recurse
    foreach ($file in $mdFiles) {
        $content = Get-Content $file.FullName -Raw
        $relPath = $file.FullName.Substring($repoRoot.Length + 1).Replace("\", "/")

        $id = if ($content -match '(?m)^id:\s*"([^"]+)"') { $matches[1] } else { $file.BaseName }
        $type = if ($content -match '(?m)^type:\s*"([^"]+)"') { $matches[1] } else { "DOC" }
        $phase = if ($content -match '(?m)^phase:\s*"([^"]+)"') { $matches[1] } else { "-" }
        $title = if ($content -match '(?m)^title:\s*"([^"]+)"') { $matches[1] } else { $file.BaseName }
        $version = if ($content -match '(?m)^version:\s*"([^"]+)"') { $matches[1] } else { "1.0.0" }

        $artifacts += [PSCustomObject]@{
            ID = $id
            Type = $type
            Phase = $phase
            Title = $title
            Version = $version
            Path = $relPath
        }

        # Wykrywanie pytan otwartych: wiersze tabeli ze statusem OTWARTE
        $qMatches = [regex]::Matches($content, '\|\s*\*\*(O-\d+)\*\*.*\|\s*OTWARTE')
        foreach ($q in $qMatches) {
            $openQuestions += [PSCustomObject]@{
                ID = $q.Groups[1].Value
                File = $relPath
            }
        }
    }
}

$nowStr = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")

$lines = @(
    "# Centralny Rejestr Wiedzy i Sledzenia Powiazan (INDEX.md)",
    "",
    "*Raport generowany dynamicznie przez tools/indexer/build-index.ps1.*",
    "*Ostatnia aktualizacja: $nowStr*",
    "",
    "---",
    "",
    "## 1. Katalog Wszystkich Artefaktow",
    "",
    "| ID Artefaktu | Typ | Faza | Tytul | Wersja | Sciezka pliku |",
    "|---|---|---|---|---|---|"
)

if ($artifacts.Count -eq 0) {
    $lines += "| - | - | - | *(Brak zarejestrowanych procesow w katalogu processes/)* | - | - |"
} else {
    foreach ($art in $artifacts) {
        $lines += "| $($art.ID) | $($art.Type) | $($art.Phase) | $($art.Title) | $($art.Version) | [$($art.Path)]($($art.Path)) |"
    }
}

$lines += ""
$lines += "---"
$lines += ""
$lines += "## 2. Rejestr Pytan Otwartych (O-n)"
$lines += ""
$lines += "| ID Pytania | Lokalizacja pliku |"
$lines += "|---|---|"

if ($openQuestions.Count -eq 0) {
    $lines += "| - | *(Brak otwartych pytan)* |"
} else {
    foreach ($oq in ($openQuestions | Select-Object -Unique ID, File)) {
        $lines += "| $($oq.ID) | [$($oq.File)]($($oq.File)) |"
    }
}

Set-Content -Path $indexFile -Value $lines -Encoding UTF8
Write-Host "[OK] Wygenerowano $indexFile (Artefaktow: $($artifacts.Count), Pytan O-n: $($openQuestions.Count))" -ForegroundColor Green
