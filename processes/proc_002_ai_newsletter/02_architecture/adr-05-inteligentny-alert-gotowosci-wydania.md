---
id: "PROC-002-ADR-05"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Inteligentny Wskaźnik Gotowości i Alerty Wcześniejszej Wysyłki"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-04", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-03"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-05: Inteligentny Wskaźnik Gotowości i Alerty Wcześniejszej Wysyłki

---

## 1. Kontekst i Problem (Context)

Proces technologiczny opiera się na cyklu zbierania dziennego i wysyłce raz w tygodniu (niedziela).
W branży AI/tech często dochodzi jednak do nagłego napływu przełomowych materiałów (np. premiera modelu, krytyczna luka bezpieczeństwa) lub szybkiego zgromadzenia pełnowymiarowego wydania w środku tygodnia. Czekanie do niedzieli prowadzi do zdezaktualizowania newsów. Równocześnie operator potrzebuje zabezpieczenia przed zbyt częstym spamowaniem subskrybentów oraz przed zmonopolizowaniem wydania przez pojedyncze źródło.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Sztywny harmonogram bez wskaźników elastyczności:**
   - *Zalety:* Prostota, brak logiki alertów.
   - *Wady:* Zestarzałe wiadomości w niedzielę, brak możliwości inteligentnej reakcji.
2. **Opcja 2: Pełna automatyczna wysyłka bez udziału człowieka po przekroczeniu progu:**
   - *Zalety:* Brak konieczności klikania.
   - *Wady:* Ryzyko wysłania niepożądanego lub niesprawdzonego wydania w nocy.
3. **Opcja 3: Inteligentny Wskaźnik Gotowości z Rekomendacją i Człowiekiem w Pętli (HITL):**
   - *Zalety:* Trójstopniowa weryfikacja (Masa krytyczna $\ge 12$, min. 3 źródła, bufor cooldown min. 48h, alerty świeżości i zbalansowania), pełna kontrola operatora jednym kliknięciem.
   - *Wady:* Wymaga dedykowanego endpointu obliczeniowego w module API.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-13-14)` Wybrano **Opcję 3**.
Zaimplementowano endpoint `GET /api/proc_002_ai_newsletter/readiness` oraz interaktywny widżet w portalu operatorskim z dwoma aktywnymi zabezpieczeniami:
1. **Aging Warning:** Ostrzeżenie przy artykułach starszych niż 4–5 dni w puli.
2. **Diversity Warning:** Ostrzeżenie, gdy jedno źródło przekroczy limit 40% puli.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:** Możliwość natychmiastowego wyzwolenia wydania śródtygodniowego z gwarancją, że wysłane artykuły natychmiast otrzymują status `SENT` i nie zdublują się w niedzielę.
- **Negatywne:** Wymóg monitorowania wskaźnika przez operatora w panelu.

---

## 5. Model Obliczeniowy Gotowości

```
Readiness% = MIN(100, ROUND((ApprovedCount / 15) * 100))
IsReady = (ApprovedCount >= 12) AND (SourcesCount >= 3) AND (CooldownHours >= 48 OR TopScores >= 3)
```

---

## 6. Diagram Sekwencji Decyzyjnej

![Diagram 1](diagrams/adr-05-inteligentny-alert-gotowosci-wydania-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Dashboard Hub" as UI
participant "Moduł API (/readiness)" as API
participant "PostgreSQL" as DB
participant "Operator (Grzegorz)" as Operator
participant "Workflow B (Dispatch)" as N8N

UI -> API : GET /readiness
API -> DB : Agregacja APPROVED, źródeł, dat i ostatniego wydania
DB --> API : Statystyki puli
API --> UI : Gotowość 100% + Alerty (Aging, Diversity)
UI -> Operator : Wyświetlenie baneru "Rekomendowana wcześniejsza wysyłka"
Operator -> UI : Kliknięcie "Wyślij Wydanie Śródtygodniowe"
UI -> N8N : POST /webhook/dispatch (test_mode=false)
N8N -> DB : UPDATE status='SENT', sent_at=NOW()
@enduml
```

</details>

