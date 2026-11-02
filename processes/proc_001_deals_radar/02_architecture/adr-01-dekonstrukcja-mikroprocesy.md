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

## 6. Diagram Architektury Przepływu (Mermaid)

```mermaid
flowchart TD
    subgraph P1["Mikro-proces A: Ingestion & Deduplication"]
        T1["Cron Trigger (co 5 min)"] --> S1["Pobranie Pepper, MyDealz, HUKD, Reddit"]
        S1 --> S2["Normalizacja URL & Wykrycie źródła"]
        S2 --> S3{"Czy hash SHA-256 w PostgreSQL?"}
        S3 -->|Duplikat (ON CONFLICT)| S4["Zignoruj (DO NOTHING)"]
        S3 -->|Nowy rekord| S5["Zapis do PostgreSQL (Status: NEW)"]
    end

    subgraph P2["Mikro-proces B: Context Hydration & LLM Eval (Queue Drain Loop)"]
        T2["Schedule / Webhook Trigger"] --> H0["Pobranie partii rekordów: status='NEW'"]
        H0 --> H1{"Czy są nowe rekordy?"}
        H1 -->|TAK| H2["Pobranie treści i przygotowanie promptu"]
        H2 --> H3["Lokalny LLM (LM Studio Qwen 2.5)"]
        H3 --> H4["Walidacja schematu JSON (deal_score, deal_type)"]
        H4 --> H5["Aktualizacja w PostgreSQL: status='EVALUATED'"]
        H5 -.->|Pętla do wyczerpania kolejki| H0
        H1 -->|NIE| H_End(["Koniec Oceny (Pula pusta)"])
    end

    subgraph P3["Mikro-proces C: Notification & Action Router"]
        T3["Trigger / Cron"] --> R0["Pobranie rekordów status='EVALUATED'"]
        R0 --> R1{"Ocena: deal_score i deal_type"}
        R1 -->|Score >= 80 LUB price_error| N1["Telegram Push Alert"]
        R1 -->|Score >= 80 LUB price_error| N2["Karta w Plance (Kolumna: Krytyczne)"]
        R1 -->|Score 50-79| N3["Karta w Plance (Kolumna: Do Przejrzenia)"]
        R1 -->|Score < 50| N4["Oznaczenie IGNORED w PostgreSQL"]
    end
```

