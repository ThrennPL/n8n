---
id: "PROC-002-ADR-04"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Migracja Konfiguracji Źródeł i Taksonomii z Google Sheets do PostgreSQL"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-02", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-04: Migracja Konfiguracji Źródeł i Taksonomii z Google Sheets do PostgreSQL

---

## 1. Kontekst i Problem (Context)

Dotychczasowy proces w n8n pobierał listę monitorowanych kanałów RSS oraz taksonomię zainteresowań dla modelu AI z zewnętrznego arkusza Google Sheets `Newsletter AI`.
Wiązało się to z:
- Zależnością od zewnętrznego API Google Sheets (potencjalne błędy autoryzacji 401, limity rate limit, zależność od konta serwisowego),
- Brakiem możliwości zarządzania feedami bezpośrednio z poziomu tworzonego panelu operatorskiego Dashboard Hub (operator musiałby przełączać się między arkuszem Google a dashboardem),
- Dwukrotnym pobieraniem danych przez n8n przy każdym uruchomieniu zbierania dziennego.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Utrzymanie Google Sheets jako źródła prawdy:**
   - *Zalety:* Brak konieczności tworzenia dedykowanych tabel w PostgreSQL.
   - *Wady:* Izolacja od Dashboard Huba, dodatkowe opóźnienia sieciowe, ryzyko awarii tokenów OAuth / konta serwisowego.
2. **Opcja 2: Migracja do PostgreSQL (`newsletter_categories` i `newsletter_feeds`) z zarządzaniem w Dashboard Hubie:**
   - *Zalety:* 100% lokalna suwerenność danych w kontenerze `deals-postgres`, bezpośrednie powiązanie relacyjne kluczem obcym `category_id`, natychmiastowa reakcja na zmiany w panelu, jedno szybkie zapytanie SQL w n8n.
   - *Wady:* Konieczność jednorazowego importu dotychczasowych wpisów z arkusza.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-8-9)` Wybrano **Opcję 2**.
Wszystkie 10 kategorii wraz ze szczegółowymi zainteresowaniami (`interests`) oraz 9 aktywnych feedów RSS zostało przeniesionych do PostgreSQL, a w portalu operatorskim wdrożono dedykowaną zakładkę *Źródła & Taksonomia*.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:** Pełne uniezależnienie od Google Sheets API; n8n wykonuje jedno zapytanie SQL zamiast zapytań HTTP do arkuszy; operator ma pełny CRUD i toggle aktywności feedów w Dashboardzie.
- **Negatywne / Obciążenia:** Nowe feedy muszą być dodawane przez Dashboard Hub zamiast arkusza kalkulacyjnego.

---

## 5. Model Danych i Idempotentność

- Tabela `newsletter_categories (id SERIAL, name VARCHAR, interests TEXT, is_active BOOLEAN)`.
- Tabela `newsletter_feeds (id SERIAL, feed_name VARCHAR, feed_url VARCHAR UNIQUE, category_id INT REFERENCES, is_active BOOLEAN)`.
- Klucz unikalności: `UNIQUE (feed_url)` z klauzulą `ON CONFLICT (feed_url) DO UPDATE`.

---

## 6. Diagram Architektury

![Diagram 1](diagrams/adr-04-migracja-konfiguracji-google-sheets-do-postgresql-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Dashboard Hub (Web UI)" as UI
participant "Moduł API (routes.js)" as API
participant "PostgreSQL (deals-postgres)" as DB
participant "Workflow A (Zbieranie n8n)" as W

UI -> API : POST /api/proc_002_ai_newsletter/feeds (nowy feed)
API -> DB : INSERT INTO newsletter_feeds ... ON CONFLICT
DB --> API : 200 OK (Zapisano)
API --> UI : Aktualizacja tabeli źródeł
W -> DB : SELECT feed_url, interests FROM newsletter_feeds JOIN newsletter_categories WHERE is_active=true
DB --> W : Lista aktywnych feedów do monitorowania
@enduml
```

</details>

