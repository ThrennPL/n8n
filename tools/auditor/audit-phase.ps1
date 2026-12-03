param(
    [Parameter(Mandatory=$true)]
    [string]$Process,

    [Parameter(Mandatory=$true)]
    [ValidateSet("01", "02", "03", "04")]
    [string]$Phase
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path "$PSScriptRoot\..\..").Path

# 0. Rozpoznanie celu: proces biznesowy (processes/) vs komponent narzędziowy (tools/)
$targetDir = $null
$entityType = "Proces Biznesowy"

if (Test-Path (Join-Path $repoRoot "processes\$Process")) {
    $targetDir = Join-Path $repoRoot "processes\$Process"
    $entityType = "Proces Biznesowy (processes/$Process)"
} elseif ($Process -eq "tools_dashboard_hub" -or $Process -eq "dashboard" -or (Test-Path (Join-Path $repoRoot "tools\$Process"))) {
    if (Test-Path (Join-Path $repoRoot "tools\$Process")) {
        $targetDir = Join-Path $repoRoot "tools\$Process"
    } else {
        $targetDir = Join-Path $repoRoot "tools\dashboard"
    }
    $entityType = "Komponent Narzędziowy ($targetDir)"
} else {
    Write-Host "[BLAD KRYTYCZNY] Nie odnaleziono procesu ani komponentu o nazwie: $Process" -ForegroundColor Red
    exit 1
}

$errors = @()
$warnings = @()

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [AUDYT FAZY SDLC] Obiekt: $Process ($entityType) | Faza: $Phase" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Sprawdzenie akceptacji fazy poprzedzającej w APPROVALS.md
$approvalsFile = Join-Path $repoRoot "APPROVALS.md"
if ($Phase -ne "01" -and (Test-Path $approvalsFile)) {
    $prevPhaseNum = [int]$Phase - 1
    $prevPhaseStr = "{0:D2}" -f $prevPhaseNum
    $approvalsContent = Get-Content $approvalsFile -Raw
    $pattern = "$Process\s*\|\s*$prevPhaseStr\w*\s*\|\s*ACCEPTED"
    if (-not ($approvalsContent -match $pattern)) {
        $errors += "Faza poprzednia ($prevPhaseStr) NIE zostala zaakceptowana w APPROVALS.md. Przejscie do fazy $Phase jest zablokowane!"
    }
}

# 2. Weryfikacja fizycznego istnienia plików
$phaseSubdir = switch ($Phase) {
    "01" { "01_business" }
    "02" { "02_architecture" }
    "03" { "03_system" }
    "04" { "04_development" }
}
$phasePath = Join-Path $targetDir $phaseSubdir

if (-not (Test-Path $phasePath)) {
    # Fallback dla Fazy 04 w komponentach narzędziowych, jeśli kod źródłowy leży bezpośrednio w core/
    if ($Phase -eq "04" -and (Test-Path (Join-Path $targetDir "core"))) {
        $phasePath = Join-Path $targetDir "core"
    } else {
        $errors += "Brak wymaganego katalogu fazy: $phaseSubdir"
    }
}

if (Test-Path $phasePath) {
    $mdFiles = Get-ChildItem -Path $phasePath -Filter "*.md" -Recurse

    if ($mdFiles.Count -eq 0 -and $Phase -ne "04") {
        $errors += "Brak jakichkolwiek plikow specyfikacji (.md) w katalogu $phaseSubdir"
    }

    $specFiles = $mdFiles | Where-Object { $_.Name -ne "review.md" }

    foreach ($file in $specFiles) {
        $content = Get-Content $file.FullName -Raw -Encoding UTF8

        # 2a. Weryfikacja pytań otwartych (?) w punktach specyfikacji
        $openMatches = [regex]::Matches($content, '(?m)\*\*\s+\(\?\)')
        if ($openMatches.Count -gt 0) {
            $errors += "Plik $($file.Name) zawiera $($openMatches.Count) nierozstrzygnietych pytan (?). Wszystkie punkty musza miec status (D) lub (P) przed akceptacja!"
        }

        # 2b. Weryfikacja cytatów twardego dowodu lub decyzji: ([PD]:raw/plik.md#quote="doslowny cytat")
        $proofMatches = [regex]::Matches($content, '\([PD]:raw\/([^#\)]+)#quote="([^"]+)"\)')
        foreach ($m in $proofMatches) {
            $rawRelPath = $m.Groups[1].Value
            $quote = $m.Groups[2].Value
            $rawFullPath = Join-Path $targetDir "raw\$rawRelPath"

            if (-not (Test-Path $rawFullPath)) {
                $errors += "Plik $($file.Name): wskazany dowod/zrodlo nie istnieje: raw/$rawRelPath"
            } else {
                $rawContent = Get-Content $rawFullPath -Raw -Encoding UTF8
                if (-not $rawContent.Contains($quote)) {
                    $errors += "Plik $($file.Name): w pliku raw/$rawRelPath nie odnaleziono doslownego cytatu: '$quote'"
                }
            }
        }

        # 2c. Dla specyfikacji kroków: weryfikacja zasady AC -> T
        $acMatches = [regex]::Matches($content, '\*\*AC\d+\*\*')
        foreach ($ac in $acMatches) {
            $acId = $ac.Value.Replace('*', '')
            if (-not ($content -match "(->|$([char]0x2192))\s*$acId")) {
                $errors += "Plik $($file.Name): Kryterium akceptacji $acId nie posiada przypisanego testu T."
            }
        }

        # 2d. Ostrzezenia jakosciowe: preferencja PlantUML zamiast Mermaid
        if ($content -match '(?m)^```\s*mermaid\b') {
            $warnings += "Plik $($file.Name): wykryto diagram Mermaid; zalecana migracja na blok ```plantuml."
        }

        # 2e. Ostrzezenia dla fazy 03 (specyfikacje krokow): indeks krokow i kotwice przy ### X.n
        if ($Phase -eq "03") {
            $stepHeaders = [regex]::Matches($content, '(?m)^###\s+([A-Z]+\.\d+[^\r\n]*)')
            if ($stepHeaders.Count -gt 0 -or $file.Directory.Name -eq "steps") {
                $indexPattern = '(?i)indeks krok[o' + [char]0x00F3 + ']w'
                if (-not ($content -match $indexPattern)) {
                    $warnings += "Plik $($file.Name): brak sekcji 'Indeks krokow'."
                }

                $lines = $content -split "\r?\n"
                for ($i = 0; $i -lt $lines.Count; $i++) {
                    if ($lines[$i] -match '^###\s+([A-Z]+\.\d+.*)') {
                        $stepTitle = $matches[1].Trim()
                        $hasAnchor = $false
                        for ($j = $i - 1; $j -ge [Math]::Max(0, $i - 2); $j--) {
                            if ($lines[$j] -match '<a\s+id=["''][^"'']+["'']\s*>\s*</a>') {
                                $hasAnchor = $true
                                break
                            }
                            if ($lines[$j].Trim() -ne "") {
                                break
                            }
                        }
                        if (-not $hasAnchor) {
                            $warnings += "Plik $($file.Name): krok '$stepTitle' nie ma poprzedzajacej kotwicy <a id='...'></a>."
                        }
                    }
                }
            }
        }
    }
}

# 3. Podsumowanie
Write-Host ""
if ($warnings.Count -gt 0) {
    Write-Host "[OSTRZEZENIA] Wykryto $($warnings.Count) uwag jakosciowych (nie blokuja audytu):" -ForegroundColor Yellow
    foreach ($warn in $warnings) {
        Write-Host " - $warn" -ForegroundColor Yellow
    }
    Write-Host ""
}
if ($errors.Count -eq 0) {
    Write-Host "[AUDYT ZALICZONY] Wszystkie wymagania formalne fazy $Phase zostaly spelnione!" -ForegroundColor Green
    Write-Host "Obiekt $Process spelnil kryteria jakosciowe fazy $Phase." -ForegroundColor Green
    exit 0
} else {
    Write-Host "[AUDYT ODRZUCONY] Wykryto $($errors.Count) bledow blokujacych:" -ForegroundColor Red
    foreach ($err in $errors) {
        Write-Host " - $err" -ForegroundColor Red
    }
    exit 1
}
