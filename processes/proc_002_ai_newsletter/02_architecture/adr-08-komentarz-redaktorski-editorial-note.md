---
id: "PROC-002-ADR-08"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Opcjonalny Komentarz Redaktorski (Editorial Note) w Potoku Dystrybucji"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-06", "R-07"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-08: Opcjonalny Komentarz Redaktorski (Editorial Note) w Potoku Dystrybucji

---

## 1. Kontekst i Problem (Context)

Zautomatyzowany potok n8n Workflow B generował szablon newslettera wyłącznie w oparciu o wyselekcjonowane i zsyntetyzowane przez model AI artykuły technologiczne.
Brakowało mechanizmu pozwalającego Redaktorowi (Grzegorzowi) na dodanie własnego, osobistego komentarza, przemyśleń dotyczących trendów tygodnia, zapowiedzi czy rekomendacji przed autoryzacją wysyłki.

Wymagania:
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 (Interakcja operatorska HITL przed wysyłką),
- `(P:raw/brief.md#quote="Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła).")` R-07.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Przekazywanie komentarza do promptu Gemini w celu sparafrazowania:**
   - *Zalety:* Pełna integracja z syntezą AI.
   - *Wady:* Ryzyko halucynacji lub zniekształcenia autorskiego głosu redaktora przez LLM; nieprzewidywalność tonu wypowiedzi.
2. **Opcja 2: Dedykowany, stylizowany blok HTML (Verbatim Editorial Card) na samej górze szablonu e-mail:**
   - *Zalety:* 100% wierności słowom autora; czytelne odróżnienie głosu człowieka („✍️ Słowo od Redaktora • Grzegorz Majewski”) od automatycznej syntezy AI („⚡ Executive Synthesis”); natychmiastowy podgląd w Live Preview; utrwalenie notatki w tabeli PostgreSQL `newsletter_editions.editorial_note`.
   - *Wady:* Wymóg rozszerzenia schematu bazy i modyfikacji węzła renderującego szablon HTML.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-8-9)` Wybrano **Opcję 2**.
1. W bazie PostgreSQL dodano kolumnę `newsletter_editions.editorial_note TEXT`.
2. W portalu operatorskim (zakładka *Live Preview*) wdrożono kartę edycji komentarza redaktorskiego z natychmiastowym podglądem i skrótem `Ctrl+Enter`.
3. W n8n Workflow B węzeł `Render Email HTML` odczytuje `editorial_note` z webhooka i osadza wyróżniony blok graficzny na samej górze wiadomości, a węzeł PostgreSQL zapisuje treść notatki do historii wydań.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Redaktor ma pełną kontrolę nad autorskim wstępem do każdego numeru.
  - Komentarz jest opcjonalny – jeśli pole pozostanie puste, blok nie jest renderowany i newsletter zachowuje standardowy układ.
  - Historia wydań (`BL-03`) precyzyjnie przechowuje notatki z minionych edycji.
- **Negatywne / Obciążenia:** Wymóg sanityzacji znaków HTML i łamania linii (`<br/>`) w bloku notatki.

---

## 5. Architektura Przepływu Danych

![Diagram 1](diagrams/adr-08-komentarz-redaktorski-editorial-note-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Portal Operatorski (Live Preview)" as UI
participant "Moduł API (routes.js)" as API
participant "Workflow B (n8n Webhook)" as W
participant "PostgreSQL (newsletter_editions)" as DB

UI -> API : GET /preview?editorial_note=...
API --> UI : Wyrenderowany HTML z blokiem "Słowo od Redaktora"
UI -> API : POST /actions/dispatch { editorial_note, test_mode }
API -> W : Webhook Payload: { editorial_note, test_mode }
W -> W : Render Email HTML (wstrzyknięcie notatki)
W -> DB : INSERT INTO newsletter_editions (..., editorial_note)
@enduml
```

</details>

