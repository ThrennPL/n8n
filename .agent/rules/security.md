---
description: "Zasady ochrony sekretów i poświadczeń w repozytorium"
trigger: "always_on"
---

# Reguła Bezpieczeństwa: Ochrona Poświadczeń i GitOps

1. Nigdy nie umieszczaj w plikach JSON, Markdown ani kodzie źródłowym kluczy API, tokenów, haseł ani prywatnych poświadczeń.
2. Zawsze stosuj odwołania do zmiennych środowiskowych n8n: `{{ $env.NAZWA_ZMIENNEJ }}`.
3. Każdy plik workflow JSON przed zatwierdzeniem musi przejść walidację skryptem `tools/security/sanitize-workflow.ps1`.

