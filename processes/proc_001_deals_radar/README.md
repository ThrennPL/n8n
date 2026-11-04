# Proces: Deals Radar (`proc_001_deals_radar`)

[![Proces Status](https://img.shields.io/badge/Status-Produkcyjny_%2F_Wdrożony-success)](#status-procesu)
[![Faza SDLC](https://img.shields.io/badge/SDLC-04__development_(Accepted)-2ea44f)](file:///d:/grzegorz/programowanie/n8n/APPROVALS.md)
[![Model AI](https://img.shields.io/badge/LLM-Qwen_2.5_7B-4B32C3)](https://lmstudio.ai/)
[![Database](https://img.shields.io/badge/PostgreSQL-deals__radar-336791?logo=postgresql&logoColor=white)](file:///d:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/04_development/init_db.sql)

Autonomiczny proces biznesowy monitorujący okazje cenowe, oferty subskrypcyjne na usługi AI (ChatGPT, Claude, Perplexity, API credits) oraz sprzęt technologiczny (GPU, CPU, dyski SSD, laptopy) z globalnych agregatorów i społeczności.

---

## 🎯 Cel Biznesowy i Kontekst

Ręczne przeglądanie forów zakupowych i portali społecznościowych w poszukiwaniu rzadkich okazji technologicznych i błędów cenowych jest czasochłonne, a ponad 80% wątków stanowią nieistotne artykuły (odzież, chemia, zabawki) lub linki afiliacyjne.

**Deals Radar** w sposób ciągły agreguje dane ze źródeł, przeprowadza deterministyczną deduplikację na poziomie bazy danych, ewaluuje oferty za pomocą lokalnego modelu językowego (LLM) z rygorystycznymi guardrailami domenowymi i natychmiast wysyła powiadomienia o zweryfikowanych anomaliach cenowych.

---

## 🏗️ Architektura Potoku Danych (Pipeline)

Proces został zdekonstruowany na 3 niezależne mikro-procesy n8n połączone wspólnym stanem w bazie PostgreSQL:

```mermaid
flowchart TD
    subgraph PasA["Mikro-proces A: Ingestia & Deduplikacja"]
        A_Trig([Cron: co 5 min]) --> A1["Pobranie Feedów RSS & Reddit"]
        A1 --> A2["Normalizacja URL & Wyliczenie SHA-256"]
        A2 --> A3["Zapis do PostgreSQL (ON CONFLICT DO NOTHING)"]
    end

    subgraph PasB["Mikro-proces B: Ocena LLM (Queue Drain Loop)"]
        B_Trig([Schedule / Manual / Webhook]) --> B1["Pobranie partii ofert (Status: NEW)"]
        B1 --> B2["Inferencja LLM: Qwen 2.5 (Scoring 1-100 & Guardrails)"]
        B2 --> B3["Zapis do PostgreSQL (Status: EVALUATED)"]
        B3 -.->|Pętla do wyczerpania puli NEW| B1
    end

    subgraph PasC["Mikro-proces C: Notification Router"]
        C_Trig([Schedule / Webhook]) --> C1["Score Router Switch"]
        C1 -->|Score >= 80 LUB price_error| C2["🚨 Push Alert Telegram & Planka Urgent"]
        C1 -->|Score 50 - 79| C3["📋 Dzienny Digest Planka Kanban"]
        C1 -->|Score < 50 / Off-Topic| C4["🗑️ Oznaczenie w PostgreSQL jako IGNORED"]
        C2 --> C5["Oznaczenie w PostgreSQL jako NOTIFIED"]
        C3 --> C5
    end

    A3 -.->|Nowe rekordy 'NEW'| B1
    B3 -.->|Ocenione rekordy 'EVALUATED'| C1
```

---

## 📦 Składowe Procesu (Mikro-procesy n8n)

### 1. Workflow A: Ingestion & Deduplication (`WhvNrWtzJcUpwy5C`)
* **Plik:** [`04_development/workflow_a_ingestion.json`](/processes/proc_001_deals_radar/04_development/workflow_a_ingestion.json)
* **Źródła:** Pepper.pl RSS, MyDealz.de RSS, HotUKDeals RSS, Reddit (`r/buildapcsales`).
* **Deduplikacja:** Usuwanie parametrów śledzących (`utm_*`, `ref`, `aff_id`), obliczanie `encode(sha256(url::bytea), 'hex')` bezpośrednio w silniku PostgreSQL.
* **Idempotentność:** `INSERT ... ON CONFLICT (canonical_url_hash) DO NOTHING`. Zero użycia LLM na tym etapie.

### 2. Workflow B: LLM Evaluation (`dDaVnzP0St5rNcjU`)
* **Plik:** [`04_development/workflow_b_evaluator.json`](/processes/proc_001_deals_radar/04_development/workflow_b_evaluator.json)
* **Wzorzec:** Pętla opróżniająca kolejkę (*Queue Drain Loop*) przetwarzająca pakiety po 5 ofert do wyczerpania puli `NEW`.
* **Runtime AI:** LM Studio (`qwen2.5-7b-instruct-1m`) via OpenAI-compatible API (`${LM_STUDIO_URL}/v1/chat/completions`).
* **Domenowe Guardrails:** Ścisła definicja kategorii (`ai_software`, `hardware_it`, `off_topic`). Oferty spoza profilu radaru (odzież, zabawki, chemia) bezwzględnie otrzymują `deal_score = 1` i typ `irrelevant`.

### 3. Workflow C: Notification Router (`zHiE7hzmABnTIh6F`)
* **Plik:** [`04_development/workflow_c_router.json`](/processes/proc_001_deals_radar/04_development/workflow_c_router.json)
* **Węzeł Switch v3 & Filtr Telegram:** Rozdziela oferty wg reguł:
  * **Wyjście 0 (Pilne / Okazje):** Score $\ge$ 80 -> trafia do węzła `Format Urgent Payload` z filtrem reguł Telegrama (`TELEGRAM_RULES`), a następnie tworzy kartę w Plance.
  * **Wyjście 1 (Umiarkowane okazje):** Score 50–79 -> karta w Plance w kolumnie dziennego digestu.
  * **Wyjście 2 (Odrzucone / Fallback):** Score < 50 -> automatyczne oznaczenie jako `IGNORED` w bazie danych.

### 4. Workflow D: Queue Drainer (`xHaLwlIJK55OGoQs`)
* **Plik:** [`04_development/workflow_d_drainer.json`](/processes/proc_001_deals_radar/04_development/workflow_d_drainer.json)
* **Rola:** Osobny proces czyszczący, uruchamiany co 30 minut (lub na żądanie z Dashboardu). W kontrolowanej pętli (do 10 partii po 10 ofert z pauzą 15s) wywołuje Workflow B do wyczerpania kolejki `NEW`, a na koniec uruchamia Workflow C w celu rozładowania `EVALUATED`. Zapobiega akumulacji "górki" ofert i chroni instancję n8n przed przeciążeniem pamięci RAM.

---

## ⚙️ Konfiguracja Reguł Powiadomień Telegram

Filtrowanie alertów Telegram jest zdefiniowane bezpośrednio na poziomie mikroprocesu **Workflow C** (w węźle `Format Urgent Payload`), co zapewnia separację logiki biznesowej procesu od globalnego pliku `.env`.

### Domyślna konfiguracja użytkownika:
Powiadomienia na Telegram wysyłane są **wyłącznie** dla ofert spełniających warunki:
* **Kategoria `ai_services`** $\rightarrow$ `deal_score` $\ge$ **80**
* **Kategoria `hardware_it`** $\rightarrow$ `deal_score` $\ge$ **95**

Wszystkie pozostałe okazje (np. Gaming, błędy cenowe w innych kategoriach czy IT ze scorem 80–94) są zapisywane w bazie i trafiają na tablicę Planka, ale **nie generują powiadomienia na telefonie**.

### Jak dostosować progi i dodać kategorie?
Otwórz w edytorze n8n (lub w pliku [`04_development/workflow_c_router.json`](/processes/proc_001_deals_radar/04_development/workflow_c_router.json)) węzeł **`Format Urgent Payload`**:

```javascript
// =========================================================================
// REGULY POWIADOMIEN TELEGRAM (KONFIGURACJA FILTRÓW)
// Minimalne progi Deal Score (1-100) dla powiadomień Telegram.
// Kategorie niewymienione poniżej NIE BĘDĄ wysyłane na Telegram.
// =========================================================================
const TELEGRAM_RULES = {
  ai_services: 80,   // AI / Usługi: powiadomienie tylko gdy score >= 80
  hardware_it: 95,   // Sprzęt IT: powiadomienie tylko gdy score >= 95
  // gaming: 90,     // Przykład: odkomentuj, aby otrzymywać gry o score >= 90
};

// Flaga: czy dopuszczać spektakularne błędy cenowe z innych kategorii?
// false = TYLKO powyższe reguły (AI >= 80 i IT >= 95)
// true  = powyższe reguły ORAZ dowolny błąd cenowy o score >= 80
const NOTIFY_ANY_PRICE_ERROR = false;
```
Po edycji w kodzie zapisz workflow lub uruchom `powershell -File tools/n8n/deploy-deals-radar.ps1`.


---

## 🗄️ Model Danych (PostgreSQL)

Struktura tabeli `deals` w bazie `deals_radar`:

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
    notified_at TIMESTAMP WITH TIME ZONE
);
```

---

## 🖥️ Panel Operatorski (Dashboard)

Do monitorowania stanu bazy danych, inspekcji przetworzonych ofert oraz ręcznego wyzwalania etapów potoku przygotowano dedykowany panel operatorski:
* **Lokalizacja w repozytorium:** [`tools/dashboard/`](file:///d:/grzegorz/programowanie/n8n/tools/dashboard)
* **Adres GUI:** [http://localhost:8080](http://localhost:8080)

### 1. Wymagania Wstępne (Przed Uruchomieniem)

Aby panel mógł poprawnie nawiązać połączenie z bazą PostgreSQL i serwerem LLM:
1. **Uruchomiony kontener PostgreSQL:**
   ```powershell
   docker start deals-postgres
   ```
2. **Skonfigurowany plik `.env`:**
   Upewnij się, że w głównym katalogu repozytorium istnieje plik `.env` (utworzony na bazie `.env.example`) zawierający hasło bazy:
   ```env
   PG_HOST=localhost
   PG_PORT=5432
   PG_DATABASE=deals_radar
   PG_USER=n8n_deals
   PG_PASSWORD=twoje_haslo_do_bazy
   LM_STUDIO_URL=http://localhost:1234
   PORT=8080
   ```
   > [!IMPORTANT]
   > Serwer `server.js` oraz skrypt `start-dashboard.ps1` automatycznie wczytują zmienne z pliku `.env`. Jeśli zmienna `PG_PASSWORD` nie zostanie ustawiona, zapytania do bazy danych zakończą się błędem `HTTP 500 (Internal Server Error)`.

---

### 2. Sposoby Uruchomienia Dashboardu (Tools Dashboard Hub)

#### Opcja A: Usługa w Dockerze (docker-compose - Rekomendowane produkcyjnie)
Uruchamia portal operatorski w kontenerze w tej samej sieci co n8n i PostgreSQL:
```powershell
docker compose up -d n8n-hub
```
* **Adres Hub Launcher:** `http://localhost:8080/`
* **Dedykowany panel Deals Radar:** `http://localhost:8080/modules/proc_001_deals_radar/`

#### Opcja B: Standardowe uruchomienie lokalne w konsoli
Uruchomienie w aktywnym oknie terminala (wyświetla bieżące logi HTTP i operacji):
```powershell
powershell -File tools/dashboard/start-dashboard.ps1
```
lub bezpośrednio:
```powershell
cd tools/dashboard
node server.js
```

#### Opcja B: Uruchomienie w tle (Background / PowerShell)
Uruchamia serwer w ukrytym procesie Windows – nie blokuje terminala i działa po zamknięciu okna:
```powershell
Start-Process node -ArgumentList "server.js" -WorkingDirectory "tools/dashboard" -WindowStyle Hidden
```
* **Sprawdzenie czy proces działa na porcie 8080:**
  ```powershell
  Get-NetTCPConnection -LocalPort 8080 -State Listen
  ```
* **Zatrzymanie procesu działającego w tle:**
  ```powershell
  Get-NetTCPConnection -LocalPort 8080 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```

#### Opcja C: Uruchomienie produkcyjne w tle przez `PM2` (Rekomendowane)
Zapewnia automatyczny restart w przypadku awarii oraz pełne zarządzanie procesem:
```powershell
npx pm2 start tools/dashboard/server.js --name "deals-dashboard"
```
* **Podgląd statusu:** `npx pm2 status`
* **Logi na żywo:** `npx pm2 logs deals-dashboard`
* **Zatrzymanie:** `npx pm2 stop deals-dashboard`

---

### 3. Główne Funkcje Panelu Operatorskiego

* **Przegląd i Paginacja:** Dostęp do pełnej bazy ofert z wyborem wielkości strony (25 / 50 / 100) oraz sortowaniem po dacie i punktacji `deal_score`.
* **Filtrowanie i Wyszukiwanie:** Natychmiastowe filtrowanie wg statusu (`NEW`, `EVALUATED`, `NOTIFIED`, `IGNORED`), źródła (`pepper`, `mydealz`, `hotukdeals`, `reddit`) oraz progu punktowego.
* **Inspekcja Oceny LLM:** Podgląd wyekstrahowanych przez Qwen 2.5 pól JSON (`deal_score`, `category`, `summary_pl`, `key_factors`, `estimated_risk`).
* **Wyzwalacze Pipeline'u:** Przyciski w nagłówku umożliwiające natychmiastowe wymuszenie ingestii RSS, uruchomienie ewaluacji partii ofert lub skierowanie ocenionych rekordów do routera powiadomień.
* **Operacje Masowe:** Hurtowa ocena AI, zmiana statusów lub czyszczenie ofert nieistotnych.

---

## 📚 Dokumentacja Fazy SDLC Procesu

Wszystkie etapy wytwórcze procesu posiadają kompletną dokumentację:
* **Biznes:** [`01_business/hld.md`](/processes/proc_001_deals_radar/01_business/hld.md) | [Raport z Review](/processes/proc_001_deals_radar/01_business/review.md)
* **Architektura:** Decyzje [ADR-01 do ADR-05](/processes/proc_001_deals_radar/02_architecture/) | [Raport z Review](/processes/proc_001_deals_radar/02_architecture/review.md)
* **System:** [Specyfikacja kroków](/n8n/processes/proc_001_deals_radar/03_system/steps/deals_radar_steps.md) | [Kontrakty JSON Schema](/processes/proc_001_deals_radar/03_system/schemas/) | [Prompty AI](/processes/proc_001_deals_radar/03_system/prompts/)
* **Development:** [Inicjalizacja SQL](/processes/proc_001_deals_radar/04_development/init_db.sql) | [Testy integracyjne](/processes/proc_001_deals_radar/04_development/test_pipeline.ps1) | [Pliki workflow JSON](/programowanie/n8n/processes/proc_001_deals_radar/04_development/)

