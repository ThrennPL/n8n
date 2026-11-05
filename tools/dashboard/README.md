# Tools Dashboard Hub

[![Hub Architecture](https://img.shields.io/badge/Architecture-Pluggable_Micro--Frontends-blue.svg)](#-architektura-i-kontrakt-wtyczek)
[![Design System](https://img.shields.io/badge/Design_System-Alpine.js_+_Tailwind_CDN-success.svg)](#-standard-technologiczny-i-wizualny)
[![Port](https://img.shields.io/badge/Port-8080-orange.svg)](#-uruchomienie-i-runtime)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](../../LICENSE)

**Tools Dashboard Hub** to zunifikowany, centralny portal operatorski dla całego ekosystemu inżynierii workflow n8n. Udostępnia jeden spójny punkt wejścia HTTP (`http://localhost:8080`) dla operatora (Human-in-the-Loop), eliminując problem rozproszonych serwerów i niespójnych interfejsów graficznych.

---

## 🎯 Filozofia i Rola Huba

Zgodnie z regułą architektoniczną [`.agent/rules/operator-dashboard-standard.md`](../../.agent/rules/operator-dashboard-standard.md), w repozytorium obowiązuje **bezwzględny zakaz tworzenia izolowanych serwerów UI** w poszczególnych katalogach procesów. 

Wszelkie interfejsy operatorskie funkcjonują jako **wtyczki (moduły)** rejestrowane w Hubie:
1. **Pojedynczy port i kontener (`n8n-hub:8080`):** Wszystkie procesy biznesowe posiadają dedykowane panele dostępne pod wspólnym adresem `/modules/<process_id>/`.
2. **Autodiscovery:** Hub automatycznie skanuje katalog `modules/`, weryfikuje kontrakty `manifest.json` i dynamicznie montuje trasy API oraz widoki HTML.
3. **Spójny Design System:** Wszelkie ekrany korzystają ze wspólnego zestawu stylów (Dark Theme), współdzielonych bibliotek pomocniczych (`SharedKit`) oraz jednolitej nawigacji powrotnej (`← Hub`).

---

## 🏗️ Architektura i Kontrakt Wtyczek

Hub składa się z ultra-lekkiego rdzenia (`core/`) oraz katalogu niezależnych modułów (`modules/`):

```
tools/dashboard/
├── core/                           # Rdzeń silnika Huba (Vanilla Node.js)
│   ├── hub-server.js               # Serwer HTTP, statyczny routing, obsługa proxy
│   ├── module-loader.js            # Mechanizm automatycznego wykrywania modułów
│   └── public/                     # Strona główna Launchera i zasoby współdzielone
│       ├── css/shared-styles.css   # Spójne style i animacje Dark Theme
│       ├── js/hub.js               # Logika launchera kafelkowego
│       └── js/shared-kit.js        # Globalne API powiadomień (Toast) i modali JSON
├── modules/                        # Moduły operatorskie per proces biznesowy
│   ├── proc_001_deals_radar/       # Panel procesu Deals Radar
│   │   ├── manifest.json           # Metadane i kontrakt modułu
│   │   ├── routes.js               # Trasy API (/api/proc_001_deals_radar/*)
│   │   └── public/index.html       # Dedykowany widok Alpine.js + Tailwind
│   └── proc_002_ai_newsletter/     # Panel procesu AI Newsletter Hub
│       ├── manifest.json           # Metadane i kontrakt modułu
│       ├── routes.js               # Trasy API (/api/proc_002_ai_newsletter/*)
│       └── public/index.html       # Dedykowany widok Alpine.js + Tailwind
├── Dockerfile                      # Konteneryzacja w node:20-alpine
├── docker-compose.yml              # Samodzielny lub połączony stos kontenerowy
├── package.json                    # Zależności produkcyjne (pg)
├── server.js                       # Entrypoint serwera Huba
└── start-dashboard.ps1             # Skrypt uruchomieniowy CLI (Dual-Runtime)
```

### Kontrakt Modułu (Każdy moduł MUSI zawierać):
1. **`manifest.json`:** Zgodny ze schematem `03_system/schemas/manifest.schema.json`:
   ```json
   {
     "id": "proc_xxx_nazwa",
     "name": "Nazwa Wyświetlana Procesu",
     "description": "Opis roli panelu operatorskiego",
     "icon": "🚀",
     "version": "1.0.0",
     "route": "/modules/proc_xxx_nazwa",
     "apiPrefix": "/api/proc_xxx_nazwa",
     "status": "active"
   }
   ```
2. **`routes.js`:** Eksportuje funkcję `async function register(router, context)`, rejestrującą endpointy API z prefiksem modułu. `context` dostarcza bezpośrednie połączenie do puli bazy danych PostgreSQL (`context.pool`) oraz zmiennych środowiskowych (`context.env`).
3. **`public/index.html`:** Widok Single-Page w technologii Alpine.js + Tailwind CSS z przyciskiem `← Hub` w lewym górnym rogu.

---

## 📦 Zaimplementowane Moduły Procesowe

### 1. Deals Radar (`proc_001_deals_radar`)
* **Adres:** [http://localhost:8080/modules/proc_001_deals_radar/](http://localhost:8080/modules/proc_001_deals_radar/)
* **Główne funkcje:**
  - **Strumień Okazji:** Filtrowanie ofert po źródłach, statusach (`NEW`, `EVALUATED`, `NOTIFIED`), kategoriach i wynikach punktowych (*Deal Score*),
  - **Dynamiczne Zarządzanie Kategoriami:** Formularz dodawania własnych kategorii asortymentowych (np. Narzędzia, Żywność, Moda) wraz z ikonami UTF-8 i opisami domenowymi (*Domain Grounding*),
  - **Suwaki Alertów Telegram:** Indywidualne progi Deal Score (1–100) per kategoria oraz przełączniki Push Alert ON/OFF zapisywane w PostgreSQL bez konieczności restartu n8n,
  - **Human-in-the-Loop & Inspekcja:** Podgląd surowego payloadu, ponowne uruchomienie oceny AI (*Qwen 2.5 14B*) oraz ręczne nadpisywanie kategorii (*Manual Override*).

### 2. AI Newsletter Hub (`proc_002_ai_newsletter`)
* **Adres:** [http://localhost:8080/modules/proc_002_ai_newsletter/](http://localhost:8080/modules/proc_002_ai_newsletter/)
* **Główne funkcje:**
  - **Wskaźnik Gotowości Wydania:** Pasek postępu liczby zatwierdzonych artykułów (próg 20 newsów), alerty starzenia się materiałów (*aging*) oraz równowagi źródeł (*diversity*),
  - **Kuracja Redakcyjna HITL:** Wyszukiwarka, filtry po taksonomii i feedach, akcje masowe (*Bulk Actions*) oraz pełne stronicowanie serwerowe (25–200 artykułów na stronę),
  - **Live Preview HTML & Editorial Note:** Generowanie podglądu gotowego newslettera w bezpiecznej ramce z możliwością dodania wstępu redaktorskiego,
  - **Zarządzanie Odbiorcami:** Dodawanie subskrybentów, usuwanie i przełączanie statusów wysyłki BCC,
  - **Analityka Źródeł i Diagnostyka:** Sprawdzanie dostępności feedów RSS (*Healthcheck*) oraz wskaźniki akceptacji artykułów (*Acceptance Rate*),
  - **Archiwum Wydań Historycznych:** Przeglądanie wygenerowanych i wysłanych numerów wraz z pobieraniem plików HTML.

---

## 🎨 Standard Technologiczny i Wizualny

* **Frontend:** Lekki, deklaratywny **Alpine.js (CDN)** + **Tailwind CSS CDN** (zakaz ciężkich bundlerów: Webpack/Vite/Next.js).
* **Paradygmat:** Reaktywne wiązanie stanu (`x-data`, `x-model`, `x-for`, `x-show`, `x-if`) zamiast imperatywnego manipulowania drzewem DOM w JavaScript.
* **Motyw:** Spójna paleta Dark Theme (`bg-slate-900`, karty `bg-slate-800`, ramki `border-slate-700`).
* **Współdzielone Komponenty (`/js/shared-kit.js`):**
  - `SharedKit.showToast(message, type, duration)` – estetyczne powiadomienia Toast,
  - `SharedKit.openModal(title, jsonOrText)` – bezpieczny modal inspekcji payloadów JSON ze składnią i kopiowaniem do schowka.

---

## 🚀 Uruchomienie i Runtime

### Opcja A: Środowisko Docker (Zalecane produkcyjnie)
Hub jest uruchamiany w ramach głównego stosu kontenerów repozytorium:
```powershell
docker compose up -d
```
Port `8080` zostanie udostępniony na hoście. Kontener łączy się z bazą PostgreSQL oraz instancją n8n wewnątrz wspólnej sieci Dockerowej.

### Opcja B: Lokalne Środowisko Developerskie (CLI Dual-Runtime)
Jeśli kontener Docker nie jest używany, Hub może zostać uruchomiony bezpośrednio w Node.js:
```powershell
powershell -File tools/dashboard/start-dashboard.ps1
```
Skrypt automatycznie:
1. Sprawdza, czy kontener `n8n-hub` już działa (jeśli tak, informuje o aktywnym adresie URL),
2. Jeśli kontener jest zatrzymany, wczytuje zmienne z `.env` i uruchamia lekki proces `server.js` na porcie 8080.

---

## 🛠️ Jak Dodać Nowy Moduł Procesu?

1. Utwórz katalog `tools/dashboard/modules/<nowy_proces>/`.
2. Stwórz plik `manifest.json` definiujący metadane modułu.
3. Stwórz `routes.js` rejestrujący dedykowane trasy API pod `/api/<nowy_proces>/*`.
4. Stwórz `public/index.html` z przyciskiem powrotu do Huba (`← Hub`) i deklaratywnym UI w Alpine.js.
5. Po odświeżeniu strony `http://localhost:8080` kafelek nowego modułu pojawi się automatycznie na liście procesów!

