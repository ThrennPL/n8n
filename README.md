# n8n Automation Engineering & Deals Radar

[![n8n](https://img.shields.io/badge/n8n-v2.42-FF6D5A?logo=n8n&logoColor=white)](https://n8n.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![LM Studio](https://img.shields.io/badge/LLM-Qwen_2.5_7B-4B32C3)](https://lmstudio.ai/)
[![SDLC Quality Gate](https://img.shields.io/badge/SDLC-Audited_&_Accepted-2ea44f)](#standard-sdlc-i-zarządzanie-jakością)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Profesjonalne repozytorium inżynierii automatyzacji n8n oparte na metodyce **SDLC Quality Gates** (fazy 01–04 z bezwzględnym zakazem halucynacji) wraz z kompletnym, produkcyjnym procesem **Deals Radar** (autonomiczny monitoring okazji AI & Tech, ocena lokalnym modelem LLM oraz routing powiadomień).

---

## 🚀 Architektura Procesu: Deals Radar (`proc_001_deals_radar`)

Proces monitoruje okazje zakupowe, sprzętowe i subskrypcje AI z globalnych agregatorów (Pepper.pl, MyDealz.de, HotUKDeals, Reddit) i przetwarza je w architekturze potokowej 3 mikro-procesów:

```mermaid
flowchart TD
    subgraph PasA["Mikro-proces A: Ingestia & Deduplikacja"]
        A_Trig([Cron: co 5 min]) --> A1["Pobranie Feedów RSS & Reddit"]
        A1 --> A2["Normalizacja URL & Wyliczenie SHA-256"]
        A2 --> A3["Zapis do PostgreSQL (ON CONFLICT DO NOTHING)"]
    end

    subgraph PasB["Mikro-proces B: Ocena LLM (Queue Drain Loop)"]
        B_Trig([Trigger / Pętla]) --> B1["Pobranie partii ofert (Status: NEW)"]
        B1 --> B2["Inferencja LLM: LM Studio Qwen 2.5 (Scoring 1-100 & Guardrails)"]
        B2 --> B3["Zapis do PostgreSQL (Status: EVALUATED)"]
        B3 -.->|Kolejne partia aż pula NEW = 0| B1
    end

    subgraph PasC["Mikro-proces C: Notification Router"]
        C_Trig([Schedule / Webhook]) --> C1["Score Router Switch"]
        C1 -->|Score >= 80 LUB price_error| C2["🚨 Push Alert Telegram & Planka Urgent"]
        C1 -->|Score 50 - 79| C3["📋 Dzienny Digest Planka Kanban"]
        C1 -->|Score < 50 / Off-Topic| C4["🗑️ Oznaczenie w PostgreSQL jako IGNORED"]
        C2 --> C5["Oznaczenie w PostgreSQL jako NOTIFIED"]
        C3 --> C5
    end

    A3 -.->|Nowe rekordy| B1
    B3 -.->|Ocenione rekordy| C1
```

### Kluczowe komponenty:
* **Workflow A (Ingestia & Deduplikacja):** Odpytuje 4 niezależne feedy, usuwa parametry śledzące (`utm_*`, `ref`), oblicza deterministyczny skrót SHA-256 w PostgreSQL i ignoruje duplikaty na poziomie bazy.
* **Workflow B (Ocena LLM & Ekstrakcja):** Bezstanowa pętla opróżniająca kolejkę (*Queue Drain Loop*) wywołująca lokalny model `qwen2.5-7b-instruct-1m` w LM Studio. Zawiera rygorystyczne guardraile domenowe, eliminujące oferty off-topic (odzież, zabawki, chemia -> score 1 i `irrelevant`).
* **Workflow C (Notification Router):** Dedykowany węzeł Telegram (`n8n-nodes-base.telegram`) oraz integracja Kanban Planka rozdzielająca okazje na pilne, digest oraz odrzucane.

---

## 🖥️ Panel Operatorski (Deals Radar Dashboard)

Lokalna aplikacja webowa (`tools/dashboard/`) umożliwiająca operatorowi bieżący podgląd bazy oraz ręczne sterowanie procesami:

* **Stronicowanie (Pagination):** Płynne przeglądanie setek rekordów z bazy PostgreSQL (25 / 50 / 100 na stronę).
* **Wyszukiwarka i zaawansowane filtry:** Filtrowanie po statusach (`NEW`, `EVALUATED`, `NOTIFIED`, `IGNORED`), źródłach oraz progu punktowym.
* **Operacje masowe (Bulk Actions):** Zaznaczanie ofert checkboxami i jednoczesne wysyłanie do oceny AI, zmiana statusów na `IGNORED` lub restart do `NEW`.
* **Podgląd analizy AI:** Klikalny modal z podsumowaniem analityka, kluczowymi czynnikami i szacowanym ryzykiem oferty.
* **Sterowanie pipeline'em:** Przyciski `⚡ Uruchom Ingestię`, `🧠 Oceń partię (LM Studio)` oraz `🚀 Uruchom Router`.

---

## 🛡️ Standard SDLC i Zarządzanie Jakością

Każdy proces w repozytorium przechodzi przez 4 formalne bramki jakościowe (*Quality Gates*):

1. **`01_business` (High-Level Design):** Cel biznesowy, wskaźniki KPI, granice procesu (in-scope / out-of-scope), wymagania biznesowe i decyzje `(D)`.
2. **`02_architecture` (Architecture Decision Records):** Decyzje architektoniczne (ADR) dotyczące deduplikacji, bazy danych, stosu LLM i kolejkowania.
3. **`03_system` (System Specification):** Specyfikacja każdego węzła, schematy JSON Schema kontraktów wejścia/wyjścia oraz wersjonowane prompty AI.
4. **`04_development` (Implementation & Tests):** Gotowe pliki workflow JSON, skrypty inicjalizacyjne SQL, testy integracyjne, mocki oraz weryfikacja bezpieczeństwa sekretów.

### Zasady nadrzędne:
* **Zero Hallucination Policy:** Każdy fakt musi mieć odwołanie do źródła `(P:plik#quote="...")` lub decyzji `(D:DEC-xxx)`. Wszelkie niewiadome oznaczane są jako `(?)` i blokują fazę.
* **Human-Only Zone:** Pliki `APPROVALS.md` i `DECISIONS.md` mogą być modyfikowane wyłącznie przez człowieka.

---

## ⚙️ Szybki Start (Quick Start)

### 1. Wymagania wstępne
* Docker & Docker Compose
* Node.js v18+
* Działająca instancja [n8n](https://n8n.io/)
* [LM Studio](https://lmstudio.ai/) z modelem `qwen2.5-7b-instruct-1m`

### 2. Konfiguracja środowiska
Skopiuj plik przykładowych zmiennych i uzupełnij go o własne dane:
```bash
cp .env.example .env
```

### 3. Inicjalizacja bazy PostgreSQL
Uruchom kontener PostgreSQL dla Deals Radar (hasło przekaż przez zmienną środowiskową):
```bash
docker run -d --name deals-postgres \
  -e POSTGRES_DB=deals_radar \
  -e POSTGRES_USER=n8n_deals \
  -e POSTGRES_PASSWORD=${PG_PASSWORD:-twoje_bezpieczne_haslo} \
  -p 5432:5432 postgres:16-alpine
```
Zainicjalizuj strukturę tabel:
```powershell
Get-Content processes/proc_001_deals_radar/04_development/init_db.sql -Raw | docker exec -i deals-postgres psql -U n8n_deals -d deals_radar
```

### 4. Wdrożenie mikro-procesów do n8n
Wykonaj automatyczny deploy workflowów do n8n API:
```powershell
$env:N8N_LOCAL_API_KEY_TMD = "twój_klucz_api_n8n"
powershell -File tools/n8n/deploy-deals-radar.ps1
```

### 5. Uruchomienie Dashboardu
Zainstaluj zależności i uruchom lokalny serwer operatorski:
```powershell
cd tools/dashboard
npm install
node server.js
```
Otwórz przeglądarkę pod adresem: **[http://localhost:8080](http://localhost:8080)**.

---

## 🔒 Bezpieczeństwo i GitOps

Przed zatwierdzeniem zmian w repozytorium uruchom skaner bezpieczeństwa poświadczeń:
```powershell
powershell -File tools/security/sanitize-workflow.ps1
```
Skaner weryfikuje, czy w plikach JSON workflowów nie znajdują się zahardkodowane hasła, tokeny ani prywatne klucze API. Wszystkie poświadczenia muszą korzystać ze zmiennych środowiskowych n8n lub dedykowanego magazynu n8n Credentials.

---

## 📁 Struktura Repozytorium

```
n8n/
├── .agent/                  # Reguły, umiejętności i standardy dowodowe dla agentów AI
├── common/                  # Moduły współdzielone i biblioteki
├── processes/               # Repozytorium procesów biznesowych
│   └── proc_001_deals_radar/
│       ├── 01_business/     # HLD, analiza biznesowa, review
│       ├── 02_architecture/ # Decyzje ADR (ADR-01 - ADR-05)
│       ├── 03_system/       # Specyfikacja kroków, JSON Schema, prompty AI
│       ├── 04_development/  # Pliki workflow JSON, init_db.sql, testy
│       └── raw/             # Źródłowe materiały wejściowe (Append-Only)
├── templates/               # Standardowe szablony SDLC (HLD, ADR, Step, Review)
├── tools/                   # Narzędzia wspierające GitOps, audyt i dashboard
│   ├── auditor/             # Skrypty weryfikacji faz SDLC (audit-phase.ps1)
│   ├── dashboard/           # Panel operatorski UI (Node.js + Tailwind)
│   ├── n8n/                 # Skrypty deploymentu i synchronizacji API
│   ├── security/            # Skanery bezpieczeństwa poświadczeń
│   └── testing/             # Testy automatyczne i pipeline
├── APPROVALS.md             # Rejestr formalnych akceptacji faz (Human-Only)
├── DECISIONS.md             # Rejestr kluczowych decyzji projektowych
└── ustalenia-projektu.md    # Architektura środowiska i standardy pracy
```

---

## 📄 Licencja

Projekt udostępniany na licencji MIT. Szczegóły w pliku LICENSE.

