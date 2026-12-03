---
id: "PROC-002-ADR-03"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Architektura modułu operatorskiego Human-in-the-Loop w Tools Dashboard Hub"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-06", "R-08"]
  upstream_documents: ["PROC-002-HLD"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-03: Architektura modułu operatorskiego Human-in-the-Loop w Tools Dashboard Hub

---

## 1. Kontekst i Problem (Context)

Obecny potok publikacji newslettera wysyła wiadomości do subskrybentów w sposób całkowicie bezobsługowy:
`(P:raw/brief.md#quote="Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów.")`.

Brak wglądu w zebrane w ciągu tygodnia materiały oraz brak możliwości redakcyjnej weryfikacji przed faktyczną wysyłką stwarza ryzyko wysyłki błędnie zinterpretowanych newsów.
Zgodnie z regułą repozytorium `operator-dashboard-standard.md`, wszelkie interfejsy operatorskie muszą być realizowane jako moduły wtyczkowe w centralnym portalu `tools/dashboard/` (zakaz tworzenia osobnych serwerów w folderach procesów).

Wymaganie `R-06` nakazuje udostępnienie panelu operatorskiego HITL umożliwiającego weryfikację zebranych artykułów, podgląd na żywo wydania oraz autoryzację wysyłki:
`(D:raw/brief.md#quote="Ruszamy z Faza 1")`.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Izolowany serwer UI w katalogu procesu (`processes/proc_002_ai_newsletter/ui/`):**
   - *Zalety:* Niezależny cykl życia.
   - *Wady:* Naruszenie reguły architektonicznej `operator-dashboard-standard.md`, fragmentacja portów sieciowych, brak spójnego ekosystemu operatorskiego.
2. **Opcja 2: Moduł wtyczkowy w Tools Dashboard Hub (Wybrana):**
   - *Zalety:* Pełna zgodność ze standardem platformy, wykorzystanie współdzielonego serwera Node.js i puli połączeń PostgreSQL, spójny interfejs Dark Theme Tailwind, automatyczna rejestracja tras API i widoku w Hubie.
   - *Wady:* Wymóg ścisłego przestrzegania kontraktu modułu (`manifest.json`, `routes.js`, `public/index.html`).

---

## 3. Wybrana Decyzja (Decision)

`(D:raw/brief.md#quote="Ruszamy z Faza 1")` Wybrano **Opcję 2: Moduł wtyczkowy w Tools Dashboard Hub**.

Moduł procesu instalowany jest w katalogu `tools/dashboard/modules/proc_002_ai_newsletter/` i realizuje kontrakt wtyczki:
1. `manifest.json`: Identyfikator `proc_002_ai_newsletter`, nazwa *"AI Newsletter Hub"*, ikona, trasa `/proc_002_ai_newsletter/`.
2. `routes.js`: Rejestracja punktów końcowych API z prefiksem `/api/proc_002_ai_newsletter/`:
   - `GET /api/proc_002_ai_newsletter/articles`: Pobranie listy artykułów z bazy PostgreSQL z opcjonalnymi filtrami (status, kategoria, minimalny score).
   - `POST /api/proc_002_ai_newsletter/articles/:id/status`: Zmiana statusu artykułu (`APPROVED`, `REJECTED`, `COLLECTED`).
   - `POST /api/proc_002_ai_newsletter/generate-preview`: Wywołanie wygenerowania podglądu wydania przez Gemini na podstawie zatwierdzonych artykułów i zwrócenie wyrenderowanego HTML.
   - `POST /api/proc_002_ai_newsletter/dispatch`: Bezpieczne wyzwolenie wysyłki przez Gmail (z opcjonalną flagą `test_mode: true` do wysyłki wyłącznie na adres Redaktora).
3. `public/index.html`: Responsywny widok operatorski Vanilla JS + Tailwind CSS CDN (Dark Theme) z przyciskiem powrotu `← Hub` oraz powiadomieniami `SharedKit.showToast`.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Redaktor uzyskuje pełną kontrolę nad kształtem newslettera i treściami dopuszczonymi do wysyłki.
  - Możliwość natychmiastowego podglądu wygenerowanego szablonu HTML przed fizycznym wysłaniem do bazy subskrybentów.
  - Wyeliminowanie ryzyka przypadkowych błędów w publikacji pod marką osobistą.
- **Negatywne / Obciążenia:**
  - Wymóg uruchomienia Tools Dashboard Huba (`npm start` lub kontener `n8n-hub`) w celu korzystania z interfejsu graficznego.

---

## 5. Model Bezpieczeństwa i Autoryzacji Wysyłki

- Endpoint `/dispatch` posiada zabezpieczenie dwuetapowe:
  1. Tryb testowy (`test_mode: true`): wysyła e-mail wyłącznie na zweryfikowany adres Redaktora.
  2. Tryb produkcyjny (`test_mode: false`): wymaga jawnego potwierdzenia modalem operatorskim i sprawdza, czy liczba zatwierdzonych artykułów wynosi co najmniej 3 z różnych źródeł.
- Żadne klucze API ani tokeny Gmail nie są przekazywane przez interfejs użytkownika – cała komunikacja opiera się na wewnętrznych połączeniach n8n i zmiennych środowiskowych.

---

## 6. Diagram Architektury Modułu

![Diagram 1](diagrams/adr-03-modul-operatorski-dashboard-hub-hitl-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

package "Tools Dashboard Hub (:8080)" {
  [hub-server.js + module-loader.js]
  [/js/shared-kit.js]
}

package "Moduł: tools/dashboard/modules/proc_002_ai_newsletter/" as Module {
  [manifest.json]
  [routes.js (/api/proc_002_ai_newsletter/*)] as Routes
  [public/index.html (Vanilla JS + Tailwind Dark)] as UI
}

package "Zasoby Środowiska" {
  database "PostgreSQL (newsletter_articles)" as PG
  [n8n Webhooks (Generate / Send)] as N8N
}

[hub-server.js + module-loader.js] --> Module : rejestracja modułu
UI --> Routes : zapytania API
Routes --> PG : SQL
Routes --> N8N : wywołanie webhooków
@enduml
```

</details>

