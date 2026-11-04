---
id: "TOOLS-ADR-01"
component_id: "tools_dashboard_hub"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Transformacja Dashboardu w Modułowy Tools Dashboard Hub w Dockerze"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["HUB-R01", "HUB-R02", "HUB-R03", "HUB-R04", "HUB-R05", "HUB-R06"]
  upstream_documents: ["tools/dashboard/01_business/hld.md", "ustalenia-projektu.md"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks:
  - "Konflikt nazw sieci Docker pomiędzy kontenerami na hoście a serwisem n8n-hub"
  - "Różnice w rozdzielczości DNS dla host.docker.internal w środowisku Windows Docker Desktop"
---

# ADR-01: Transformacja Dashboardu w Modułowy Tools Dashboard Hub w Dockerze

---

## 1. Kontekst i Problem (Context)

W procesie referencyjnym `processes/proc_001_deals_radar` zaimplementowano funkcjonalny, lekki panel operatorski (`tools/dashboard/server.js`), obsługujący interakcję z bazą PostgreSQL (`deals-postgres`), triggerowanie webhooków silnika n8n (`http://localhost:5678`) oraz inferencję modeli w LM Studio (`http://localhost:1234`).

Dotychczasowe rozwiązanie:
- Działa jako pojedynczy, monolityczny skrypt Node.js (`server.js`) o długości ponad 600 linii kodu,
- Jest silnie sprzężone z domeną procesu Deals Radar (zapytania SQL i webhooki zahardkodowane w głównym serwerze),
- Uruchamiane jest ad-hoc jako proces w powłoce Windows (`start-dashboard.ps1` lub PM2), a nie jako stała usługa w kontenerze.

Wraz z planowanym rozwojem repozytorium o kolejne procesy (`proc_002_...`, `proc_003_...`), istnieje konieczność posiadania **centralnego portalu operatorskiego (Tools Dashboard Hub)**:
1. Stanowiącego spójny punkt wejścia (Home / Hub z kafelkami procesów),
2. Umożliwiającego niezależną rejestrację widoków i endpointów API przez poszczególne procesy bez modyfikacji rdzenia portalu,
3. Działającego jako usługa w kontenerze Docker (docker-compose) w tej samej sieci co n8n i PostgreSQL,
4. Zachowującego ultra-lekki stos technologiczny (zero ciężkich frameworków frontendowych / bundlerów, czysty Node.js, Tailwind CDN, vanilla JS),
5. Gwarantującego 100% wstecznej kompatybilności dla funkcjonalności `proc_001_deals_radar`.

---

## 2. Rozważane Opcje (Considered Options)

### Opcja 1: Monolit z rozszerzeniami (kolejne ścieżki dopisywane do pojedynczego `server.js`)
- Wszystkie endpointy i widoki dopisywane sekwencyjnie w jednym pliku `server.js`.
- *Zalety:* Brak konieczności refaktoryzacji obecnego kodu.
- *Wady:* Naruszenie zasady Open/Closed (każdy nowy proces modyfikuje ten sam plik), wysokie ryzyko regresji, trudność w utrzymaniu i brak możliwości niezależnego testowania modułów.

### Opcja 2: Ciężki framework aplikacyjny (Next.js / Nuxt / React SPA + Vite)
- Budowa panelu z użyciem frameworka komponentowego i kompilacji.
- *Zalety:* Bogaty ekosystem gotowych komponentów UI.
- *Wady:* Złamanie wytycznych projektowych (wymóg minimalistycznego, deterministycznego stacku), ogromny narzut `node_modules`, skomplikowany proces budowania obrazu Docker, długi czas uruchamiania kontenera.

### Opcja 3: Modułowy Core Hub w Vanilla Node.js z Autodiscovery (Wybrana)
- Lekki rdzeń (`core/hub-server.js`) realizujący routing i serwowanie strony głównej (Launcher).
- Moduły domenowe w katalogach `modules/<process_id>/` zawierające `manifest.json`, dedykowany mini-router `routes.js` oraz statyczne zasoby `public/`.
- Autodiscovery przy starcie serwera: skanowanie katalogu `modules/`, dynamiczne rejestrowanie tras API pod `/api/<process_id>/*` oraz serwowanie UI pod `/modules/<process_id>/*`.
- *Zalety:* Czysta separacja odpowiedzialności, zerowe zależności zewnętrzne (wyłącznie wbudowane moduły Node.js + sterownik `pg`), lekki kontener Docker Alpine (< 60 MB), prosta rozbudowa o nowe procesy.
- *Wady:* Wymaga jednorazowej dekompozycji `server.js` na rdzeń i moduł `proc_001_deals_radar`.

---

## 3. Wybrana Decyzja (Decision)

Wybrano **Opcję 3: Modułowy Core Hub w Vanilla Node.js z Autodiscovery**.

### Główne filary architektoniczne:
1. **Lokalizacja modułów:** W katalogu `tools/dashboard/modules/`, co zapewnia spójność kontenera Docker i prosty kontekst budowania.
2. **Kontrakt modułu:** Każdy moduł definiuje `manifest.json` (metadane kafelka na stronie głównej), `routes.js` (API) oraz `public/index.html` (widok dedykowany).
3. **Izolacja wykonania:** Błąd zapytania SQL lub nieobsłużony wyjątek w module `proc_002` nie wpływa na stabilność Huba ani modułu `proc_001`.
4. **Wsteczna kompatybilność:** Dotychczasowe endpointy `/api/deals`, `/api/stats`, `/api/actions/*` zostają objęte mechanizmem aliasów w routerze, gwarantując niezmienność działania skryptów zewnętrznych.

---

## 4. Konsekwencje i Wpływ (Consequences)

### Pozytywne:
- **Skalowalność:** Dodanie nowego procesu sprowadza się do utworzenia pojedynczego folderu w `tools/dashboard/modules/` bez dotykania kodu wspólnego.
- **Jednolity punkt wejścia:** Operator ma jeden adres URL (`http://localhost:8080`), z poziomu którego monitoruje stan wszystkich procesów n8n.
- **Automatyzacja uruchomienia:** Dashboard startuje razem ze stosem kontenerów Dockera (`restart: unless-stopped`).
- **Niezmienna lekkość:** Brak etapów transpiliacji, bundlerów i ciężkich frameworków (czas startu kontenera < 1 sekunda).

### Negatywne / Wymagania:
- Konieczność uwzględnienia komunikacji sieciowej w Dockerze (odwołania do `deals-postgres` zamiast `localhost`, `host.docker.internal` dla LM Studio na hoście Windows).
- Wymóg formalnej autoryzacji modyfikacji w strefie chronionej `tools/` przez Właściciela (udzielonej w dyskusji projektowej).

---

## 5. Specyfikacja Techniczna i Kontrakty

### 5.1 Struktura Katalogów
```text
tools/dashboard/
├── 01_business/                    # Analiza Biznesowa (HLD)
│   └── hld.md
├── 02_architecture/                # Decyzje Architektoniczne (ADR)
│   └── adr-01-modular-hub.md
├── 03_system/                      # Analiza Systemowa (Kontrakty i Schematy)
│   ├── schemas/
│   │   └── manifest.schema.json
│   └── guidelines.md
├── core/                           # Rdzeń portalu operatorskiego
│   ├── hub-server.js               # Serwer HTTP (vanilla Node.js) i dispatcher tras
│   ├── module-loader.js            # Autodiscovery i walidacja manifestów
│   └── public/                     # Frontend strony głównej
│       ├── index.html              # Kafelkowy Launcher procesów (Tailwind CDN)
│       ├── css/
│       │   └── shared-styles.css   # Spójne style Design Systemu
│       └── js/
│           ├── hub.js              # Dynamiczne ładowanie kafelków
│           └── shared-kit.js       # Narzędzia wspólne: showToast, openModal itp.
├── modules/                        # Moduły poszczególnych procesów
│   └── proc_001_deals_radar/       # Referencyjny moduł Deals Radar
│       ├── manifest.json           # Deklaracja kafelka i tras
│       ├── routes.js               # Endpointy API specyficzne dla Deals Radar
│       └── public/
│           └── index.html          # Kompletny interfejs panelu Deals Radar
├── Dockerfile                      # Definicja kontenera (Node 20 Alpine)
├── docker-compose.yml              # Definicja usługi kontenerowej
├── package.json                    # Zależności: wyłącznie "pg"
└── start-dashboard.ps1             # Awaryjny skrypt uruchomieniowy poza Dockerem
```

### 5.2 Kontrakt Manifestu (`manifest.json`)
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "id": "proc_001_deals_radar",
  "name": "Deals Radar",
  "description": "Monitor okazji technologicznych, błędów cenowych i subskrypcji AI",
  "icon": "🎯",
  "version": "1.1.0",
  "route": "/modules/proc_001_deals_radar/",
  "apiPrefix": "/api/proc_001_deals_radar",
  "statusEndpoint": "/api/proc_001_deals_radar/queue-stats",
  "tags": ["PostgreSQL", "LM Studio", "Telegram", "Planka"]
}
```

---

## 6. Diagram Architektury Przepływu (C4 Component)

```mermaid
flowchart TD
    Browser["Przeglądarka Operatora (Port 8080)"]

    subgraph DockerNetwork["Sieć Docker"]
        subgraph DashboardContainer["Kontener: n8n-hub"]
            HubRouter["Core Router (Vanilla Node.js)"]
            HubUI["Hub Launcher (core/public/index.html)"]
            
            subgraph DealsModule["Moduł: proc_001_deals_radar"]
                DealsUI["Deals UI (modules/proc_001_deals_radar/public/index.html)"]
                DealsAPI["Deals API (routes.js)"]
            end
        end

        PG["Kontener: deals-postgres (5432)"]
        N8N["Kontener: n8n (5678)"]
    end

    HostLM["Host Windows: LM Studio (1234)"]

    Browser -->|GET /| HubUI
    Browser -->|GET /modules/proc_001_deals_radar/| DealsUI
    Browser -->|API Calls| HubRouter
    
    HubRouter --> DealsAPI
    DealsAPI -->|SQL (pg)| PG
    DealsAPI -->|Webhooks HTTP| N8N
    DealsAPI -->|Inferencja HTTP via host.docker.internal| HostLM
```

