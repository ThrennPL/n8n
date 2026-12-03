---
id: "PROC-001-ADR-01"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Dekonstrukcja na 3 Niezależne Mikro-Procesy vs Monolit"
version: "1.0.0"
created_at: "2026-11-01"
updated_at: "2026-11-01"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-02", "R-03", "R-04", "R-05", "R-06", "R-07", "R-08"]
  upstream_documents: ["PROC-001-HLD"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-01: Dekonstrukcja na 3 Niezależne Mikro-Procesy n8n

---

## 1. Kontekst i Problem (Context)

System Deals Radar realizuje pipeline złożony z ingestii zewnętrznej (RSS Pepper, Reddit JSON), filtracji deterministycznej, wzbogacania treści (hydratacja komentarzy), wnioskowania modelem LLM oraz wielokanałowego routingu powiadomień (Telegram, Planka).
Wybór architektury decyduje o odporności na awarie źródeł zewnętrznych, narzucie pamięciowym n8n oraz łatwości debugowania.
Pytanie architektoniczne: Czy pipeline powinien stanowić pojedynczy, wieloetapowy workflow n8n (monolit), czy zostać podzielony na zestaw współpracujących mikro-procesów?

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Monolityczny Workflow n8n**
   - Pojedynczy przepływ: Cron Trigger -> Ingestia -> Pętla po okazjach -> LLM -> Rozgałęzienie IF -> Telegram / Planka.
   - *Zalety:* Wszystko w jednym edytorze wizualnym, brak konieczności definiowania szyny pośredniej.
   - *Wady:* Awaria pojedynczego węzła (np. timeout API Reddita lub błąd parsowania jednego komentarza) zatrzymuje całą partię; długi czas wykonania blokuje wątek n8n; trudne ponawianie tylko etapu LLM po błędzie.

2. **Opcja 2: Dekonstrukcja na 3 Asynchroniczne Mikro-Procesy (Rekomendowana)**
   - **Mikro-proces A (Ingest & Deduplicate):** Cykliczny worker pobierający dane z wielu źródeł (Pepper.pl, MyDealz.de, HotUKDeals, Reddit), normalizujący linki i wyliczający hash SHA-256 w PostgreSQL. Zapisuje nowe okazje do bazy stanu (status `NEW`). Zero obciążenia LLM.
   - **Mikro-proces B (Eval & Extraction LLM - Queue Drain Loop):** Worker analityczny działający w pętli opróżniania kolejki (pobiera partiami po 5 ofert ze statusem `NEW`, odpytuje LM Studio Qwen 2.5 i aktualizuje do stanu `EVALUATED` aż do wyczerpania puli).
   - **Mikro-proces C (Notification & Task Router):** Odbiera ocenione okazje (`EVALUATED`) i kieruje na odpowiednie kanały (Push Telegram dla $\ge$ 80 i błędów cenowych, karta w Plance, odrzucenie do logu dla $<$ 50).
   - *Zalety:* Pełna izolacja awarii, brak blokowania wątków, możliwość testowania każdego etapu niezależnymi fixtures, optymalizacja zużycia zasobów lokalnego serwera LLM (kolejkowanie 1 zapytania naraz bez przeciążania GPU/CPU).
   - *Wady:* Konieczność zdefiniowania kontraktów wymiany danych (JSON Schema) między procesami.

---

## 3. Wybrana Decyzja (Decision)

`(D:DEC-002)` Wybrano **Opcję 2 (Dekonstrukcja na 3 asynchroniczne mikro-procesy)**.
Uzasadnienie: Rozwiązanie gwarantuje, że chwilowa niedostępność zewnętrznego źródła lub kolejka zapytań do lokalnego modelu LLM nie zakłócają działania pozostałych komponentów.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Ingestia może działać z różnymi interwałami (Pepper co 5 min, Reddit co 10 min) bez obciążania modelu AI.
  - Model LLM przetwarza wyłącznie 100% unikalne, przefiltrowane okazje (ochrona mocy obliczeniowej).
  - Niezależne wersjonowanie i łatwiejsze testowanie jednostkowe w Fazie 04.
- **Negatywne / Obciążenia:**
  - Wymóg utrzymania 3 plików `workflow.json` zamiast jednego.

---

## 5. Model Idempotentności i Odporności

- **Punkt styku A -> B:** Przekazanie do analizy LLM następuje tylko wtedy, gdy unikalny hash URL (`sha256`) nie istnieje w rejestrze przetworzonych rekordów.
- **Odporność Ingestii:** Timeout każdego żądania HTTP ustawiony na 8 sekund, 2 próby z odstępem 3 sekund.

---

## 6. Diagram Architektury Przepływu (PlantUML)

![Diagram 1](diagrams/adr-01-dekonstrukcja-mikroprocesy-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

package "Mikro-proces A: Ingestion & Deduplication" {
  [Cron Trigger (co 5 min)] --> [Pobranie Pepper, MyDealz, HUKD, Reddit] : start
  [Pobranie Pepper, MyDealz, HUKD, Reddit] --> [Normalizacja URL & Wykrycie źródła] : wpisy
  [Normalizacja URL & Wykrycie źródła] --> [Zignoruj (DO NOTHING)] : duplikat SHA-256
  [Normalizacja URL & Wykrycie źródła] --> [Zapis do PostgreSQL (Status: NEW)] : nowy rekord
}

package "Mikro-proces B: Context Hydration & LLM Eval" {
  [Schedule / Webhook Trigger] --> [Pobranie partii rekordów: status='NEW'] : start
  [Pobranie partii rekordów: status='NEW'] --> [Pobranie treści i przygotowanie promptu] : są rekordy
  [Pobranie treści i przygotowanie promptu] --> [Lokalny LLM (LM Studio Qwen 2.5)] : prompt
  [Lokalny LLM (LM Studio Qwen 2.5)] --> [Walidacja schematu JSON] : odpowiedź
  [Walidacja schematu JSON] --> [Aktualizacja w PostgreSQL: status='EVALUATED'] : zapis
  [Aktualizacja w PostgreSQL: status='EVALUATED'] ..> [Pobranie partii rekordów: status='NEW'] : pętla kolejki
}

package "Mikro-proces C: Notification & Action Router" {
  [Trigger / Cron] --> [Pobranie rekordów status='EVALUATED'] : start
  [Pobranie rekordów status='EVALUATED'] --> [Telegram Push Alert] : Score >= 80 lub price_error
  [Pobranie rekordów status='EVALUATED'] --> [Karta w Plance (Krytyczne)] : Score >= 80 lub price_error
  [Pobranie rekordów status='EVALUATED'] --> [Karta w Plance (Do Przejrzenia)] : Score 50-79
  [Pobranie rekordów status='EVALUATED'] --> [Oznaczenie IGNORED w PostgreSQL] : Score < 50
}
@enduml
```

</details>

