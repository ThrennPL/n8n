---
name: phase-auditor
description: "Uruchamia deterministyczny audyt poprawności artefaktów fazy SDLC (weryfikacja dowodów cytatów, braku pytań otwartych i reguły AC->T)."
---

# Skill: Phase Auditor

Używaj tego skilla przed zgłoszeniem fazy do review i akceptacji człowieka.

## Sposób wywołania:

Uruchom polecenie PowerShell:
```powershell
powershell -File tools/auditor/audit-phase.ps1 -Process <nazwa_procesu> -Phase <01|02|03|04>
```

## Interpretacja wyników:
- Jeśli skrypt zwróci kod 0: Faza przeszła audyt. Możesz przygotować plik `review.md` wg szablonu `templates/review-spec.md`.
- Jeśli skrypt zwróci błędy: Popraw wskazane braki (brakujące cytaty w `raw/`, nierozstrzygnięte pytania `(?)` lub kryteria `AC` bez testów `T`).

