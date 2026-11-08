# Proces: Deals Radar (`proc_001_deals_radar`)

[![Proces Status](https://img.shields.io/badge/Status-Produkcyjny_%2F_Wdrożony-success)](#status-procesu)
[![Faza SDLC](https://img.shields.io/badge/SDLC-04__development_(Accepted)-2ea44f)](file:///d:/grzegorz/programowanie/n8n/APPROVALS.md)
[![Model AI](https://img.shields.io/badge/LLM-google%2Fgemma--4--e4b-blue)](https://lmstudio.ai/)
[![Database](https://img.shields.io/badge/PostgreSQL-deals__radar-336791?logo=postgresql&logoColor=white)](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/init_db.sql)
[![Kanały Feedu](https://img.shields.io/badge/Feedy_RSS-10_aktywnych_kanałów-emerald)](#-składowe-procesu-mikro-procesy-n8n)

Autonomiczny proces biznesowy monitorujący okazje cenowe, usługi i modele AI (ChatGPT, Claude, Cursor, kredyty chmurowe, API), sprzęt IT (GPU, CPU, dyski NVMe, laptopy, serwery homelab) oraz okazje gamingowe (100% free rozdawnictwa Epic/GOG/Steam, promocje Humble Bundle) z globalnych agregatorów i forów.

---

## 🎯 Cel Biznesowy i Kontekst

Ręczne przeszukiwanie forów i agregatorów w poszukiwaniu rzadkich okazji technologicznych i błędów cenowych generuje ogromny szum – analiza bazy na próbie **8 624 ofert** wykazała, że ponad **60%** wątków to nieistotny spam (żywność, odzież, pampersy, linki afiliacyjne).

**Deals Radar** automatyzuje pełny cykl życia okazji:
1. **Dwutorowa Ingestia RSS:** Agregacja z 10 wyspecjalizowanych kanałów z podziałem na interwały (15m dla dynamicznych, 60m dla dev/cloud).
2. **Heurystyczny Pre-Filter (Zero-Waste GPU):** Błyskawiczne odrzucanie spamu (etui, uszkodzone, konta współdzielone, spożywka) w 0 ms bez angażowania modelu LLM.
3. **Deterministyczna Deduplikacja:** Idempotentny zapis SHA-256 w PostgreSQL (`ON CONFLICT DO NOTHING`).
4. **Sekwencyjna Ewaluacja LLM:** Lokalny model `google/gemma-4-e4b` w LM Studio w ścisłym reżimie **1 sesji równoległej** (ochrona pamięci VRAM).
5. **Dynamiczny Router Powiadomień:** Natychmiastowe alerty Telegram Push na podstawie reguł, suwaków i przełączników z Panelu Operatorskiego.
6. **Automatyczna Retencja:** Samoczynne czyszczenie starych i zignorowanych ofert.

---

## 🏗️ Architektura Potoku Danych (5 Mikroprocesów n8n)

Proces składa się z 5 niezależnych mikroprocesów połączonych wspólnym stanem w bazie PostgreSQL:

```mermaid
flowchart TD
    subgraph PasA["Workflow A: Ingestion & Pre-Filter"]
        A_Fast([⏱️ Cron Szybki: co 15 min]) --> A_FeedsFast["Feedy Szybkie: Pepper (Elektronika, Komputery, Oprogramowanie, Gry), MyDealz, Reddit PC, Łowcy Gier"]
        A_Slow([⏱️ Cron Spokojny: co 60 min]) --> A_FeedsSlow["Feedy Spokojne: Reddit Homelab, Product Hunt, Hacker News"]
        A_FeedsFast --> A_Pre["Pre-Filter Heurystyczny & SHA-256 Hash"]
        A_FeedsSlow --> A_Pre
        A_Pre -->|Szum / Wykluczenia| A_Noise[("PostgreSQL: status IGNORED (0 ms GPU)")]
        A_Pre -->|Kandydat do oceny| A_New[("PostgreSQL: status NEW")]
    end

    subgraph PasB["Workflow B: Evaluator (Single-Session LM Studio)"]
        B_Trig([Schedule / Drainer / Webhook]) --> B1["Pobranie partii LIMIT 25 (Status: NEW)"]
        B1 --> B2["Pętla 1-by-1 (splitInBatches: 1)"]
        B2 --> B3["Inferencja LLM: google/gemma-4-e4b (15s/rekord)"]
        B3 --> B4["Walidacja JSON Schema & Guardrails"]
        B4 --> B5[("PostgreSQL: Zapis statusu EVALUATED")]
        B5 -.->|Następna oferta w partii| B2
    end

    subgraph PasC["Workflow C: Dynamic Notification Router"]
        C_Trig([Webhook / Drainer]) --> C1["Odczyt CATEGORIES_CONFIG z bazy"]
        C1 --> C2{"Kwalifikacja do Alertu"}
        C2 -->|Score >= próg ORAZ telegram_enabled<br/>LUB price_error = true| C3["🚨 Push Alert Telegram (Mark NOTIFIED)"]
        C2 -->|Poniżej progu LUB wyłączone| C4["📋 Oznaczenie NOTIFIED / Archiwum"]
    end

    subgraph PasD["Workflow D: Queue Drainer"]
        D_Trig([Cron: co 30 min]) --> D1["Kontrolowana pętla rozładowywania NEW"]
        D1 -->|Wywołanie Webhook| B_Trig
        D1 -->|Po rozładowaniu| C_Trig
    end

    subgraph PasE["Workflow E: Cleanup & Retention"]
        E_Trig([Cron: codziennie 03:00]) --> E1["Purge IGNORED / Score < 50 starszych niż 7 dni"]
        E1 --> E2["Purge NOTIFIED starszych niż 30 dni"]
    end

    A_New -.->|Kolejka NEW| B1
    B5 -.->|Kolejka EVALUATED| C1
```

---

## 📦 Składowe Procesu (Mikroprocesy n8n)

### 1. Workflow A: Ingestion & Deduplication (`WhvNrWtzJcUpwy5C`)
* **Plik:** [`04_development/workflow_a_ingestion.json`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/workflow_a_ingestion.json)
* **10 Aktywnych Źródeł RSS:**
  - **Tor Szybki (`co 15 min`):**
    - `Pepper Elektronika (PL)` (`https://www.pepper.pl/rss/grupa/elektronika`)
    - `Pepper Komputery (PL)` (`https://www.pepper.pl/rss/grupa/komputery`)
    - `Pepper Oprogramowanie (PL)` (`https://www.pepper.pl/rss/grupa/oprogramowanie`)
    - `Pepper Gry (PL)` (`https://www.pepper.pl/rss/grupa/gry`)
    - `Łowcy Gier (PL)` (`https://lowcygier.pl/feed/`)
    - `MyDealz Elektronik (DE)` (`https://www.mydealz.de/rss/gruppe/elektronik`)
    - `Reddit r/buildapcsales (US/Global)` (`https://www.reddit.com/r/buildapcsales/new.rss`)
  - **Tor Spokojny (`co 60 min`):**
    - `Reddit r/homelabsales (Global)` (`https://www.reddit.com/r/homelabsales/new.rss`)
    - `Product Hunt Tech (Global)` (`https://www.producthunt.com/feed`)
    - `Hacker News Show HN (Global)` (`https://news.ycombinator.com/showrss`)
* **Heurystyczny Pre-Filter:** Węzeł weryfikuje tytuły z czarną listą słów wykluczających (`GLOBAL_EXCLUSIONS`: etui, szkło, uszkodzone, konta współdzielone, spożywka itp.). Trafienia otrzymują natychmiast `status: 'IGNORED'`, `deal_type: 'filtered_noise'`, co eliminuje marnowanie czasu GPU!
* **Idempotentność:** `INSERT INTO deals ... ON CONFLICT (canonical_url_hash) DO NOTHING`.

### 2. Workflow B: LLM Evaluation (`dDaVnzP0St5rNcjU`)
* **Plik:** [`04_development/workflow_b_evaluator.json`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/workflow_b_evaluator.json)
* **Model AI:** LM Studio (`google/gemma-4-e4b`) przez endpoint kompatybilny z OpenAI (`${LM_STUDIO_URL}/v1/chat/completions`).
* **Ścisły Reżim 1 Sesji:** Pobieranie partii `LIMIT 25` z bazy oraz iteracja sekwencyjna pojedynczo (`batchSize: 1` w `splitInBatches`). Eliminuje błędy VRAM i kolizje wątków.
* **Webhook Response:** `responseMode: "lastNode"`, zapewniający synchroniczne czekanie wywołującego (np. Queue Drainera) na zakończenie pełnej partii 25 ofert.

### 3. Workflow C: Notification Router (`zHiE7hzmABnTIh6F`)
* **Plik:** [`04_development/workflow_c_router.json`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/workflow_c_router.json)
* **Dynamiczny Router Powiadomień Telegram:** Odczytuje konfigurację `CATEGORIES_CONFIG` z bazy danych w czasie rzeczywistym.
* **Aktywne Kategorie Alertów:**
  - `hardware_it`: Sprzęt IT, podzespoły, monitory (próg: $\ge 95$)
  - `ai_services`: Subskrypcje LLM, kredyty chmurowe, narzędzia dev (próg: $\ge 80$)
  - `gaming`: Gry cyfrowe, konsole, rozdawnictwa 100% free (próg: $\ge 85$)
  - `tools_home`: Elektronarzędzia, warsztat (próg: $\ge 80$)
  - `fashion_clothing`: Odzież techniczna/outdoorowa (próg: $\ge 90$)
  - **Błędy Cenowe (`is_price_error = true`):** Natychmiastowy alert Push bez względu na próg punktowy!

### 4. Workflow D: Queue Drainer (`xHaLwlIJK55OGoQs`)
* **Plik:** [`04_development/workflow_d_drainer.json`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/workflow_d_drainer.json)
* **Rola:** Harmonogram uruchamiany co 30 minut. W kontrolowanych krokach wywołuje Workflow B (z bezpiecznym timeoutem 600 s) i rozładowuje kolejkę `NEW`, po czym wyzwala Workflow C w celu wysyłki powiadomień.

### 5. Workflow E: Cleanup & Retention (`kTLKoUIiSDC3iIVv`)
* **Plik:** [`04_development/workflow_e_cleanup.json`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/workflow_e_cleanup.json)
* **Rola:** Codzienne czyszczenie bazy o 03:00 w nocy (lub na żądanie z Dashboardu). Usuwa rekordy zignorowane / słabe (`< 50`) starsze niż 7 dni oraz powiadomione starsze niż 30 dni. Utrzymuje bazę w ryzach rozmiaru bez utraty kluczowych statystyk.

---

## ⚙️ Panel Operatorski (Dashboard) & Dynamiczne Ustawienia

* **Adres GUI:** [http://localhost:8080/modules/proc_001_deals_radar/](http://localhost:8080/modules/proc_001_deals_radar/)
* **Współdzielony Stan w PostgreSQL (`system_settings`):**
  - **`FEEDS_CONFIG`:** Zarządzanie 10 kanałami RSS (włączanie/wyłączanie przełącznikiem, podgląd interwałów `15m` / `60m`, licznik pobranych ofert).
  - **`RULES_CONFIG`:** Konfiguracja silnika pre-filteringu (edycja czarnej listy słów zakazanych w locie, profile priorytetowe z limitami cenowymi).
  - **`CATEGORIES_CONFIG`:** Suwaki minimalnego progu Deal Score (1–100) oraz włączniki alertów Telegram per kategoria.
  - **`TELEGRAM_CHAT_ID` & `TELEGRAM_BOT_TOKEN`:** Poświadczenia bota konfigurowane z poziomu przeglądarki.

---

## 🗄️ Model Danych (PostgreSQL: `deals_radar`)

```sql
CREATE TABLE IF NOT EXISTS deals (
    id BIGSERIAL PRIMARY KEY,
    canonical_url_hash VARCHAR(64) UNIQUE NOT NULL,
    source VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    raw_payload JSONB NOT NULL DEFAULT '{}',
    deal_score INT,
    deal_type VARCHAR(50),
    extracted_data JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    evaluated_at TIMESTAMP WITH TIME ZONE,
    notified_at TIMESTAMP WITH TIME ZONE,
    telegram_sent BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(50) PRIMARY KEY,
    value TEXT NOT NULL
);

-- Indeksy wydajnościowe
CREATE INDEX IF NOT EXISTS idx_deals_status ON deals (status);
CREATE INDEX IF NOT EXISTS idx_deals_score ON deals (deal_score);
CREATE INDEX IF NOT EXISTS idx_deals_hash ON deals (canonical_url_hash);
```

---

## 📚 Dokumentacja SDLC

* **Analiza Biznesowa (HLD):** [`01_business/hld.md`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/01_business/hld.md)
* **Raport Analityczny Bazy (8 624 ofert):** [`analiza-zrodel-i-efektywnosci.md`](file:///C:/Users/gmajk/.gemini/antigravity/brain/46ab66dc-b863-4b6a-a3ee-2dae4d85f79c/analiza-zrodel-i-efektywnosci.md)
* **Decyzje Architektoniczne (ADR):**
  - [ADR-01: Dekonstrukcja na mikroprocesy](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-01-dekonstrukcja-mikroprocesy.md)
  - [ADR-02: Idempotentność i deduplikacja SHA-256](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-02-idempotentnosc-deduplikacja.md)
  - [ADR-03: Model LLM i Rate Limiting](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-03-modele-llm-routing-rate-limiting.md)
  - [ADR-04: Model powiadomień Telegram](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-04-model-powiadomien-telegram-planka.md)
  - [ADR-05: Stan kolejki w PostgreSQL](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-05-baza-postgresql-stan-i-kolejka.md)
  - [ADR-06: Pre-filtering i dwutorowe interwały źródeł](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/02_architecture/adr-06-prefiltering-i-zrodla-ai-it.md)
* **Specyfikacja Techniczna Kroków:** [`03_system/steps/deals_radar_steps.md`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/03_system/steps/deals_radar_steps.md)
* **Historia Zmian:** [`CHANGELOG.md`](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/CHANGELOG.md)
