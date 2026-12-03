---
id: "PROC-002-ADR-07"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Archiwum Wydań Historycznych w Dashboard Hub"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-05", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-07: Archiwum Wydań Historycznych w Dashboard Hub

---

## 1. Kontekst i Problem (Context)

Proces dystrybucji newslettera rejestruje każde wygenerowane wydanie w tabeli PostgreSQL `newsletter_editions` (`subject`, `html_body`, `articles_count`, `recipient_count`, `sent_at`).
Dotychczas operator nie posiadał w portalu operatorskim możliwości:
- Przeglądania historii wydań i ich parametrów (liczba artykułów, data wysyłki, liczba odbiorców BCC),
- Wyświetlenia historycznego kodu HTML wydania w bezpiecznej ramce bez konieczności przeszukiwania skrzynki pocztowej,
- Eksportu / pobrania wydania jako pliku `.html` (np. do archiwizacji na dysku lub publikacji na zewnętrznej stronie WWW / blogu).

Dotyczy wymagań:
- `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` R-05
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Pobieranie pełnej zawartości wydań (wraz z dużym polem `html_body`) na liście tabeli:**
   - *Zalety:* Jeden prosty endpoint.
   - *Wady:* Narzut na transfer sieciowy i zużycie pamięci przeglądarki przy rosnącej liczbie wydań (każdy HTML ma po 30-50 KB).
2. **Opcja 2: Dwuetapowe pobieranie danych (lista metadanych + lazy-loading treści na żądanie) z opcją bezpośredniego pobrania pliku `.html`:**
   - *Zalety:* Błyskawiczne ładowanie tabeli historii wydań (`SELECT id, subject, articles_count, recipient_count, sent_at`), dociąganie pełnego kodu HTML wyłącznie w momencie otwarcia modalu podglądu, dedykowany endpoint ze standardowym nagłówkiem `Content-Disposition: attachment; filename="wydanie-..."` do pobierania pliku jednym klikiem.
   - *Wady:* Wymóg dwóch wyspecjalizowanych tras API zamiast jednej.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-8-9)` Wybrano **Opcję 2**.
W module operatorskim wdrożono dedykowaną zakładkę *🗄️ Archiwum Wydań* zoptymalizowaną pod kątem transferu:
1. Endpoint `GET /api/proc_002_ai_newsletter/editions` zwraca lekką listę metadanych wydań.
2. Endpoint `GET /api/proc_002_ai_newsletter/editions/:id` zwraca pełną treść konkretnego wydania do modalu Alpine.js.
3. Endpoint `GET /api/proc_002_ai_newsletter/editions/:id/download` serwuje plik `.html` z nagłówkiem `attachment`.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Operator ma natychmiastowy wgląd w całą historię publikacji.
  - Szybki podgląd archiwalnych wydań w piaskownicy `iframe` eliminuje ryzyko kolizji stylów z portalem.
  - Możliwość natychmiastowego pobrania `.html` umożliwia łatwy recykling treści na bloga czy LinkedIn.
- **Negatywne / Obciążenia:** Wymóg utrzymania integralności tabeli `newsletter_editions`.

---

## 5. Model Danych i Architektura API

```sql
SELECT id, subject, articles_count, recipient_count, sent_at 
FROM newsletter_editions 
ORDER BY sent_at DESC;
```

---

## 6. Diagram Interakcji

![Diagram 1](diagrams/adr-07-archiwum-wydan-w-dashboard-hub-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Dashboard Hub (Alpine.js)" as UI
participant "Moduł API (routes.js)" as API
participant "PostgreSQL (newsletter_editions)" as DB

UI -> API : GET /api/proc_002_ai_newsletter/editions
API -> DB : SELECT id, subject, articles_count, recipient_count, sent_at
DB --> API : Lista rekordów (bez html_body)
API --> UI : 200 OK (Tabela wydań)
UI -> API : GET /api/proc_002_ai_newsletter/editions/:id
API -> DB : SELECT html_body WHERE id = :id
DB --> API : Pełna treść HTML
API --> UI : 200 OK -> Modal z iframe
@enduml
```

</details>

