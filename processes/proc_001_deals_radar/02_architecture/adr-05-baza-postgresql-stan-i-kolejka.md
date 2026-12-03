---
id: "PROC-001-ADR-05"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: PostgreSQL jako Szyna Stanu, Kolejka Zadań i Magazyn Historii Okazji"
version: "1.0.0"
created_at: "2026-11-02"
updated_at: "2026-11-02"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-02", "R-03", "R-06", "R-07"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01", "PROC-001-ADR-02"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-05: Wybór PostgreSQL w Dockerze jako Szyny Stanu, Kolejki i Magazynu Historii

---

## 1. Kontekst i Problem (Context)

Podział systemu na 3 mikro-procesy n8n (ADR-01) oraz wymóg deterministycznej deduplikacji (ADR-02) i generowania dziennego podsumowania (R-07, R-10) wymaga trwałego, odpornego na restarty mechanizmu kolejkowania i zapisu danych.
Użycie ulotnej pamięci n8n (`workflowStaticData`) stwarza ryzyko utraty stanu przy reinstalacji/aktualizacji workflow oraz uniemożliwia proste zapytania agregujące historię cen.
Pytanie architektoniczne: Jaki silnik bazy danych powinien pełnić rolę trwałej szyny komunikacji między mikro-procesami, rejestru unikalnych hashy i archiwum okazji?

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: SQLite (baza plikowa na wolumenie dyskowym)**
   - *Zalety:* Brak konieczności uruchamiania osobnego kontenera w Dockerze.
   - *Wady:* Podatność na blokowanie pliku (`SQLITE_BUSY: database is locked`) przy jednoczesnym dostępie z 3 niezależnych mikro-procesów n8n; trudności w podglądzie zewnętrznym.

2. **Opcja 2: Redis (In-Memory Key-Value)**
   - *Zalety:* Ekstremalnie szybki zapis hashy z czasem wygaśnięcia (TTL).
   - *Wady:* Nieefektywne zapytania analityczne, trudna agregacja podsumowań i brak łatwego przeszukiwania historii.

3. **Opcja 3: PostgreSQL w kontenerze Docker (Rekomendowana)**
   - *Zalety:*
     - Natywny, zoptymalizowany węzeł w n8n (`n8n-nodes-base.postgres`) z obsługą poolingu połączeń.
     - Pełne wsparcie dla typu `JSONB` – przechowuje twarde kolumny indeksowane (`canonical_url_hash`, `deal_score`, `status`) oraz elastyczny schemat wyjściowy z modelu LLM (`extracted_data`).
     - Transakcyjność ACID i klauzula `INSERT ... ON CONFLICT (canonical_url_hash) DO NOTHING` gwarantująca bezbłędną deduplikację.
     - Trywialna agregacja digestu: `SELECT * FROM deals WHERE deal_score BETWEEN 50 AND 79 AND created_at >= NOW() - INTERVAL '24h'`.
   - *Wady:* Wymóg utrzymania dedykowanego kontenera Dockera (`deals-postgres`).

---

## 3. Wybrana Decyzja (Decision)

`(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Wybrano **Opcję 3 (PostgreSQL w dedykowanym kontenerze Docker)**.
Uzasadnienie: PostgreSQL zapewnia maksymalną stabilność, eliminuje ryzyko locków plikowych, a natywna obsługa JSONB idealnie łączy świat relacyjny z elastycznymi odpowiedziami modeli AI.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Całkowite uniezależnienie stanu systemu od restartów kontenera n8n.
  - Mikro-procesy są w 100% asynchroniczne i rozprzężone – baza PostgreSQL pełni rolę bufora zadań (Queue Worker Pattern).
  - Możliwość łatwego raportowania i budowy dashboardów historycznych (np. w Metabase lub SQL).
- **Negatywne / Obciążenia:**
  - Konfiguracja kontenera `deals-postgres` z wolumenem `D:/deals-data`.

---

## 5. Model Danych i Idempotentność w PostgreSQL

### 5.1 Schemat Tabeli `deals`
```sql
CREATE TABLE deals (
    id SERIAL PRIMARY KEY,
    canonical_url_hash VARCHAR(64) UNIQUE NOT NULL, -- SHA-256 (Deduplikacja)
    source VARCHAR(50) NOT NULL,                    -- 'pepper', 'reddit'
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'NEW',              -- 'NEW', 'EVALUATED', 'NOTIFIED', 'IGNORED'
    deal_score INT,                                 -- 1 - 100
    deal_type VARCHAR(50),                          -- 'price_error', 'bundle', 'cloud_credit'
    extracted_data JSONB,                           -- Pełna struktura z modelu LLM
    raw_payload JSONB,                              -- Surowy post ze źródła
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    evaluated_at TIMESTAMP WITH TIME ZONE,
    notified_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_deals_hash ON deals(canonical_url_hash);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_score ON deals(deal_score);
```

### 5.2 Mechanizm Idempotentnego Kolejkowania
- **Proces A (Ingestia):** Wykonuje `INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload) VALUES (...) ON CONFLICT (canonical_url_hash) DO NOTHING`. Jeśli rekord istniał, nic się nie dzieje (zero duplikatów).
- **Proces B (Ocena LLM):** Pobiera rekordy z `status = 'NEW'`, odpytuje LM Studio Qwen 2.5 i aktualizuje: `UPDATE deals SET deal_score = ..., deal_type = ..., extracted_data = ..., status = 'EVALUATED', evaluated_at = NOW() WHERE id = ...`.
- **Proces C (Router Powiadomień):** Pobiera rekordy z `status = 'EVALUATED'`, wysyła alerty i oznacza: `UPDATE deals SET status = 'NOTIFIED', notified_at = NOW() WHERE id = ...`.

---

## 6. Diagram Architektury Przepływu Danych w Bazie (PlantUML)

![Diagram 1](diagrams/adr-05-baza-postgresql-stan-i-kolejka-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

package "Źródła Zewnętrzne" {
  [Pepper.pl RSS]
  [MyDealz.de RSS]
  [HotUKDeals RSS]
  [Reddit RSS]
}

package "Mikro-proces A: Ingestia" {
  [Pobranie i Normalizacja URL] --> [Natywne wyliczenie SHA-256 w SQL] : url
}

database "PostgreSQL: Tabela 'deals'" {
  [Status: NEW]
  [Status: EVALUATED]
  [Status: NOTIFIED]
  [Status: IGNORED (Score < 50)]
}

package "Mikro-proces B: Ocena LLM" {
  [LM Studio: Qwen 2.5 (40k ctx)] --> [Ekstrakcja JSON & Deal Score] : wynik
}

package "Mikro-proces C: Router Powiadomień" {
  [Kwalifikacja deal_score] --> [Telegram Push + Planka Alerty] : >= 80 lub price_error
  [Kwalifikacja deal_score] --> [Digest Planka (50-79)] : 50-79
}

[Pepper.pl RSS] --> [Pobranie i Normalizacja URL] : RSS
[MyDealz.de RSS] --> [Pobranie i Normalizacja URL] : RSS
[HotUKDeals RSS] --> [Pobranie i Normalizacja URL] : RSS
[Reddit RSS] --> [Pobranie i Normalizacja URL] : RSS
[Natywne wyliczenie SHA-256 w SQL] --> [Status: NEW] : INSERT ON CONFLICT DO NOTHING
[Status: NEW] --> [LM Studio: Qwen 2.5 (40k ctx)] : SELECT status='NEW' LIMIT 5
[Ekstrakcja JSON & Deal Score] --> [Status: EVALUATED] : UPDATE status='EVALUATED'
[Ekstrakcja JSON & Deal Score] ..> [Status: NEW] : pętla aż do wyczerpania NEW
[Status: EVALUATED] --> [Kwalifikacja deal_score] : SELECT status='EVALUATED'
[Kwalifikacja deal_score] --> [Status: IGNORED (Score < 50)] : < 50
[Telegram Push + Planka Alerty] --> [Status: NOTIFIED] : UPDATE status='NOTIFIED'
[Digest Planka (50-79)] --> [Status: NOTIFIED] : UPDATE status='NOTIFIED'
@enduml
```

</details>

