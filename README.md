# n8n Automation Engineering Framework

[![Framework](https://img.shields.io/badge/Architecture-Enterprise_SDLC_for_n8n-blue.svg)](#-filozofia-i-cel-środowiska)
[![SDLC Quality Gates](https://img.shields.io/badge/Quality_Gates-Strict_&_Deterministic-2ea44f.svg)](#-deterministyczny-proces-wytwórczy-sdlc)
[![Zero Hallucination](https://img.shields.io/badge/Evidence_Standard-Zero_Hallucination-purple.svg)](#-standard-dowodowy-i-zero-hallucination-policy)
[![Security & GitOps](https://img.shields.io/badge/GitOps-Sanitized_&_Safe-orange.svg)](#-bezpieczeństwo-i-ochrona-poświadczeń)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Profesjonalne, inżynierskie środowisko wytwórcze dedykowane do projektowania, budowania, testowania i utrzymywania złożonych automatyzacji w **n8n**. Zapewnia pełną kontrolę nad cyklem życia oprogramowania (**SDLC**), rygorystyczne bramki jakościowe (**Quality Gates**) oraz deterministyczną współpracę pomiędzy człowiekiem a modelami sztucznej inteligencji.

---

## 🎯 Filozofia i Cel Środowiska

Tradycyjne tworzenie automatyzacji w edytorach No-Code/Low-Code często prowadzi do powstawania tzw. *spaghetti-workflows* – niespójnych, nieudokumentowanych przepływów tworzonych ad-hoc w interfejsie graficznym, pozbawionych testów, wersjonowania i kontroli kontraktów danych.

**n8n Automation Engineering Framework** przenosi standardy inżynierii oprogramowania klasy Enterprise do świata n8n:
1. **Workflow to kod (GitOps):** Każdy proces n8n jest wersjonowany w repozytorium Git w postaci czystych plików JSON, wolnych od haseł i sekretów.
2. **Koniec z domysłami (Zero Hallucination):** Modele AI pracujące w repozytorium podlegają bezwzględnemu zakazowi zgadywania parametrów, typów i zachowań biznesowych.
3. **Rozdzielenie ról (Human-in-the-Loop):** Człowiek zachowuje 100% kontroli nad decyzjami biznesowymi i akceptacją etapów, podczas gdy agenci AI odpowiadają za rygorystyczne modelowanie, specyfikację techniczną i implementację.
4. **Determinizm architektury:** Przejście do implementacji w n8n jest dozwolone dopiero po formalnym zaakceptowaniu analizy biznesowej, decyzji ADR i specyfikacji kroków.

---

## 🚦 Deterministyczny Proces Wytwórczy (SDLC)

Każdy proces biznesowy w repozytorium realizowany jest w ścisłej sekwencji 4 faz. Żadna faza nie może zostać pominięta ani zrealizowana przed formalnym zatwierdzeniem fazy poprzedzającej:

![Diagram 1](diagrams/README-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
left to right direction

component "Źródła (raw/)\nAppend-Only" as Raw
component "01_business\nHLD, R-xx, KPI" as F1
component "Bramka 1: Audit & Accept" as G1
component "02_architecture\nADR, Idempotencja" as F2
component "Bramka 2: Audit & Accept" as G2
component "03_system\nKroki, Schemas, Prompty" as F3
component "Bramka 3: Audit & Accept" as G3
component "04_development\nWorkflow JSON, SQL, Testy, Runbooki" as F4
component "Bramka 4: Sanitize & Deploy" as G4
component "Wdrożenie Produkcyjne" as Prod

Raw --> F1 : brief i wywiady
F1 --> G1 : review.md
G1 --> F2 : ACCEPTED
F2 --> G2 : review.md
G2 --> F3 : ACCEPTED
F3 --> G3 : review.md
G3 --> F4 : ACCEPTED
F4 --> G4 : run-tests.ps1
G4 --> Prod : 0 naruszeń
@enduml
```

</details>

| Faza | Zakres i Artefakty | Szablony | Bramka Jakościowa (Quality Gate) |
|---|---|---|---|
| **`01_business`** | Analiza biznesowa (HLD), cele biznesowe, wskaźniki KPI, granice zakresu (in-scope / out-of-scope), wymagania biznesowe (`R-01`...`R-n`). | `templates/hld-spec.md` | Raport `review.md`, 0 pytań otwartych `(?)`, formalna akceptacja w `APPROVALS.md`. |
| **`02_architecture`** | Architektura systemu, dekompozycja na mikroprocesy n8n, decyzje architektoniczne (ADR), idempotencja, deduplikacja, strategie rate-limit. | `templates/adr-spec.md` | Raport `review.md`, kompletność powiązań ADR -> Wymagania, wpis w `APPROVALS.md`. |
| **`03_system`** | Specyfikacja techniczna każdego węzła, kontrakty JSON Schema wejścia/wyjścia, wersjonowane prompty dla modeli językowych. | `templates/step-spec.md`<br>`templates/prompt-spec.md` | Raport `review.md`, weryfikacja kontraktów, pokrycie testami `(T -> AC)`, wpis w `APPROVALS.md`. |
| **`04_development`** | Pliki workflow n8n JSON, skrypty inicjalizacyjne bazy danych (SQL), fixtures, testy end-to-end, procedury operacyjne (runbooki), sanityzacja poświadczeń. | `templates/runbook-spec.md`<br>`templates/review-spec.md` | Sukces `tools/testing/run-tests.ps1`, 0 naruszeń w `sanitize-workflow.ps1`, akceptacja końcowa. |

---

## 🔍 Standard Dowodowy i Zero Hallucination Policy

Aby zagwarantować pełną powtarzalność i eliminację błędów interpretacyjnych przez modele AI, w dokumentacji obowiązuje ścisły format oznaczania wiedzy:

* **`(P:raw/plik.md#quote="dosłowny cytat")` – Fakt Udowodniony:** Informacja bezpośrednio poparta dosłownym cytatem z materiałów wejściowych znajdujących się w katalogu `raw/`.
* **`(D:DEC-xxx)` – Decyzja Właściciela:** Odwołanie do autoryzowanej decyzji człowieka z rejestru `DECISIONS.md`.
* **`(?)` – Hipoteza / Pytanie Otwarte:** Każda wątpliwość lub brakujący parametr otrzymuje identyfikator `O-n` i trafia do rejestru pytań otwartych. **Faza zawierająca choć jedno pytanie otwarte `(?)` nie może przejść audytu!**

---

## 🛡️ Strefy Chronione (Human-Only Zones)

Dla zagwarantowania bezpieczeństwa procesowego wprowadzono bezwzględny podział uprawnień:

* **Zakaz samodzielnej modyfikacji przez AI:**
  * **[`APPROVALS.md`](APPROVALS.md):** Jedyny oficjalny rejestr formalnych akceptacji faz. Wpis może dodać wyłącznie człowiek (ręcznie lub skryptem `tools/auditor/approve-phase.ps1`).
  * **[`DECISIONS.md`](DECISIONS.md):** Rejestr kluczowych decyzji projektowych.
  * **`processes/<nazwa>/raw/`:** Katalog materiałów źródłowych działa w trybie **Append-Only** (zabronione jest modyfikowanie lub usuwanie istniejących źródeł).
* **Obszar pracy modeli AI:** Praca analityczna i implementacyjna w podkatalogach faz (`01_business`, `02_architecture`, `03_system`, `04_development`).

---

## 🔒 Bezpieczeństwo i Ochrona Poświadczeń

Repozytorium realizuje rygorystyczne wytyczne bezpieczeństwa Secret-Free GitOps:

1. **Zakaz sekretów w kodzie:** Żaden plik JSON workflowu, skrypt ani dokument Markdown nie zawiera haseł, tokenów Bearer, prywatnych kluczy ani prywatnych adresów IP sieci LAN.
2. **Referencje środowiskowe n8n:** Wszelkie poświadczenia są dynamicznie wstrzykiwane w n8n za pomocą zmiennych środowiskowych: `{{ $env.NAZWA_ZMIENNEJ }}` lub dedykowanych magazynów *n8n Credentials*.
3. **Automatyczny Skaner Sanityzacji:** Każda zmiana przed commitem weryfikowana jest skryptem audytorskim (lokalnie przez hook `.hooks/pre-commit`, po jednorazowym podpięciu `git config core.hooksPath .hooks`):
   ```powershell
   powershell -File tools/security/sanitize-workflow.ps1 -FullRepoScan
   ```

---

## 📁 Struktura Repozytorium

```
n8n/
├── .agent/                  # Reguły inżynierskie i dedykowane umiejętności operacyjne
│   ├── rules/               # Rygorystyczne reguły (evidence-standard, sdlc-gates, security, operator-dashboard, engineering-standards)
│   └── skills/              # Umiejętności CLI agenta (n8n-gitops, phase-auditor)
├── .github/                 # Automatyzacja CI/CD i reguły właścicielskie
│   ├── workflows/ci.yml     # Automatyczny pipeline GitHub Actions (linter & secrets scanner)
│   └── CODEOWNERS           # Przypisanie odpowiedzialności za pliki repozytorium
├── .hooks/                  # Lokalne skrypty Git hooks (pre-commit secrets check)
├── common/                  # Współdzielone biblioteki i uniwersalne subworkflowy n8n
│   ├── code/helpers.js      # Uniwersalne funkcje pomocnicze JavaScript
│   └── subworkflows/        # Globalna obsługa błędów i generyczne subprocesy
├── processes/               # Izolowane procesy biznesowe (każdy proces ma własne SDLC)
│   ├── proc_001_deals_radar/# [Wdrożony] Proces Deals Radar (monitoring AI & Tech)
│   └── proc_002_ai_newsletter/# [Wdrożony] Proces AI Newsletter Hub (agregacja & kuracja HITL)
├── templates/               # Standaryzowane szablony artefaktów (HLD, ADR, Steps, Prompts, Runbook, Review)
├── tools/                   # Narzędzia inżynierskie wspierające cykl wytwórczy
│   ├── auditor/             # Deterministyczny audytor faz SDLC (audit-phase, approve-phase)
│   ├── dashboard/           # Tools Dashboard Hub – modułowy portal operatorski UI (Alpine.js + Tailwind)
│   │   ├── core/            # Silnik Huba, launcher kafelkowy i biblioteka shared-kit.js
│   │   ├── modules/         # Wtyczki operatorskie per proces biznesowy
│   │   └── README.md        # Szczegółowa dokumentacja architektury Huba
│   ├── indexer/             # Generator centralnego grafu wiedzy i powiązań (build-index.ps1)
│   ├── n8n/                 # Narzędzia GitOps do zarządzania API n8n (deploy, sync, toggle)
│   ├── security/            # Skanery czystości poświadczeń i ochrony prywatności
│   └── testing/             # Środowisko testów automatycznych, próbkowania i mocków
├── docker-compose.yml       # Orkiestracja kontenerów: Tools Dashboard Hub (:8080)
├── APPROVALS.md             # [Human-Only] Centralny rejestr formalnych akceptacji faz
├── DECISIONS.md             # [Human-Only] Centralny rejestr autoryzowanych decyzji
├── INDEX.md                 # Dynamicznie generowany rejestr wiedzy i powiązań artefaktów
├── AGENTS.md                # Bezwzględne instrukcje operacyjne dla modeli AI
└── ustalenia-projektu.md    # Szczegółowa specyfikacja środowiska i infrastruktury
```

---

## 📋 Rejestr Procesów Biznesowych

| ID Procesu | Nazwa Procesu | Status | Faza SDLC | Dokumentacja | Portal Operatorski |
|---|---|---|---|---|---|
| **`proc_001_deals_radar`** | **Deals Radar** – monitoring okazji AI/Tech, dynamiczna kategoryzacja, scoring LLM i router alertów | **PRODUKCYJNY** | `04_development` *(Accepted)* | [README procesu ➔](processes/proc_001_deals_radar/README.md) | [Otwórz Moduł GUI ➔](http://localhost:8080/modules/proc_001_deals_radar/) |
| **`proc_002_ai_newsletter`** | **AI Newsletter Hub** – potok agregacji, preselekcja Qwen 7B, kuracja HITL i synteza Gemini | **PRODUKCYJNY** | `04_development` *(Accepted)* | [README procesu ➔](processes/proc_002_ai_newsletter/README.md) | [Otwórz Moduł GUI ➔](http://localhost:8080/modules/proc_002_ai_newsletter/) |

---

## 🖥️ Portal Operatorski: Tools Dashboard Hub (:8080)

Centralny portal operatorski [**`tools/dashboard/`**](tools/dashboard/README.md) konsoliduje interfejsy graficzne wszystkich procesów biznesowych pod wspólnym adresem **`http://localhost:8080`**. Zgodnie ze standardem architektonicznym [`.agent/rules/operator-dashboard-standard.md`](.agent/rules/operator-dashboard-standard.md), interfejsy procesów są tworzone jako wtyczki (*plug-in modules*) zasilające wspólny launcher.

![Diagram 2](diagrams/README-2.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

actor "Operator / HITL" as User
component "Tools Dashboard Hub (:8080)\nLauncher kafelkowy & SharedKit" as HubUI
component "Moduł /modules/proc_001_deals_radar/\nDeals Radar: Strumień, Kategorie, Suwaki Telegram" as Mod1
component "Moduł /modules/proc_002_ai_newsletter/\nAI Newsletter: Kuracja, Gotowość, Live Preview HTML" as Mod2
database "PostgreSQL" as PG
component "Instancja n8n (:5678)" as N8N

User --> HubUI : przeglądarka
HubUI --> Mod1 : routing
HubUI --> Mod2 : routing
Mod1 --> PG : SQL
Mod2 --> PG : SQL
Mod1 --> N8N : webhooks / API
Mod2 --> N8N : webhooks / API
@enduml
```

</details>

### Dostępne Moduły w Portalu:
* **[Deals Radar ➔](http://localhost:8080/modules/proc_001_deals_radar/):** Monitoring okazji AI/Tech, zarządzanie regułami powiadomień Telegram, konfiguracja suwaków progu Deal Score, dynamiczne definiowanie kategorii (Narzędzia, Żywność, Moda itp.) oraz inspekcja ofert z nadpisywaniem ręcznym (*Manual Override*).
* **[AI Newsletter Hub ➔](http://localhost:8080/modules/proc_002_ai_newsletter/):** Pasek gotowości wydania (progi i alerty aging/diversity), kuracja redakcyjna z pełnym stronicowaniem serwerowym i akcjami masowymi (*Bulk Actions*), live preview HTML z notatką redaktora, archiwum numerów oraz zarządzanie subskrybentami i analityka źródeł RSS.

*Szczegółowy opis architektury, kontraktu modułów i sposobu dodawania nowych paneli znajduje się w dedykowanej dokumentacji: [**`tools/dashboard/README.md`**](tools/dashboard/README.md).*

---

## 🚀 Szybki Start Środowiska (Quick Start / Runtime Stack)

Wszystkie usługi środowiska uruchamiane są deterministycznie w kontenerach Docker lub bezpośrednio przez narzędzia CLI:

```powershell
# 0. Jednorazowa aktywacja lokalnego pre-commit hooka (sekrety + INDEX.md)
git config core.hooksPath .hooks

# 1. Uruchomienie Portalu Operatorskiego Dashboard Hub (Port 8080)
docker compose up -d

# 2. Alternatywnie: Uruchomienie lokalnego serwera deweloperskiego Node.js
powershell -File tools/dashboard/start-dashboard.ps1

# 3. Weryfikacja czystości poświadczeń przed commitem
powershell -File tools/security/sanitize-workflow.ps1 -FullRepoScan

# 4. Przeliczenie centralnego indeksu wiedzy (INDEX.md)
powershell -File tools/indexer/build-index.ps1
```

---

## 🤝 Jak Wytwarzany Jest Nowy Proces (Człowiek ⟷ Agent AI)

W tym środowisku **użytkownik nie pisze specyfikacji ani nie tworzy ręcznie katalogów**. Człowiek przychodzi z pomysłem biznesowym, a **Agent AI (Hermes / Antigravity)** przejmuje rolę inżyniera prowadzącego, samodzielnie dbając o strukturę projektu i bezpiecznie przeprowadzając użytkownika przez pełen cykl **SDLC**:

![Diagram 3](diagrams/README-3.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
actor "Człowiek (Właściciel)" as U
participant "Agent AI (Metodyka Hermes)" as A
participant "Repozytorium SDLC" as R
participant "Bramka Jakościowa (Quality Gate)" as G
participant "Instancja n8n" as N

U -> A : "Chcę proces do monitorowania..." (Pomysł / Brief)
note over A, R : Agent tworzy strukturę processes/proc_xxx/ i zapisuje raw/brief.md (Append-Only)
A -> U : Pytania doprecyzowujące (Wywiad ustrukturyzowany)
U -> A : Odpowiedzi biznesowe (Zapis do raw/wywiad.md)
A -> R : Generuje 01_business/hld.md (Zasada Zero Hallucination)
A -> G : Uruchamia audit-phase.ps1 (Weryfikacja: 0 pytań otwartych)
A -> U : Przedstawia review.md z prośbą o akceptację fazy 01
U -> R : Formalne zatwierdzenie w APPROVALS.md (Human-Only Zone)
note over A, R : Kolejno: 02_architecture (ADR) -> 03_system (Kroki, JSON Schema, Prompty)
A -> R : Implementacja 04_development (Workflow JSON, Baza SQL, Testy, Runbooki)
A -> G : Skaner bezpieczeństwa sanitize-workflow.ps1 (Zero sekretów)
A -> N : Automatyczny deploy do instancji n8n i testy integracyjne
A -> U : Gotowy, przetestowany proces produkcyjny + Panel Operatorski
@enduml
```

</details>

### Przebieg współpracy krok po kroku:

1. **Inicjacja potrzebą biznesową:**
   * Użytkownik przedstawia na czacie swój pomysł, notatki ze spotkania lub surowy brief (np. *„Chcę zautomatyzować generowanie raportów z baz danych i wysyłanie podsumowań na Slacka”*).
2. **Samodzielny setup i wywiad przez Agenta:**
   * Agent inicjalizuje katalog `processes/proc_XXX_<nazwa>/` z wymaganą strukturą podfolderów.
   * Zapisuje materiały wejściowe do `raw/` w trybie **Append-Only**.
   * Przeprowadza z użytkownikiem ustrukturyzowany wywiad (zapisywany w `raw/wywiad-01.md`), aby wyeliminować wszelkie niewiadome bez zgadywania.
3. **Prowadzenie przez Bramki SDLC (Quality Gates):**
   * **Faza 01 (Biznes):** Agent tworzy analizę `01_business/hld.md` wg szablonu, oznaczając każdy fakt `(P)` cytatem ze źródła oraz każdą autoryzowaną decyzję `(D)`.
   * **Deterministyczny Audyt:** Agent uruchamia skrypt walidacji `tools/auditor/audit-phase.ps1`. Jeśli występuje choć jedno niedoprecyzowane pytanie `(?)`, faza zostaje zablokowana do czasu uzyskania odpowiedzi.
   * **Decyzja Człowieka (Human Gate):** Agent generuje raport `review.md`. Człowiek zatwierdza fazę w `APPROVALS.md`. **Agent ma bezwzględny zakaz samodzielnego przechodzenia do kolejnej fazy bez wpisu człowieka.**
   * **Faza 02 (Architektura):** Agent dekomponuje proces na mikro-procesy n8n, projektuje idempotencję i dokumentuje decyzje w rejestrach ADR (`adr-*.md`).
   * **Faza 03 (System):** Agent opracowuje techniczną specyfikację każdego kroku workflowu, definiuje kontrakty JSON Schema dla danych wejściowych/wyjściowych oraz wersjonuje prompty AI.
4. **Implementacja, Sanityzacja i Wdrożenie (Faza 04):**
   * Dopiero po zaakceptowaniu specyfikacji systemowej Agent generuje czyste workflowy n8n w plikach JSON, skrypty bazodanowe SQL oraz testy potokowe.
   * Agent weryfikuje brak wycieków poświadczeń skanerem `tools/security/sanitize-workflow.ps1`.
   * Automatycznie wdraża workflowy do instancji n8n za pomocą narzędzi GitOps (`deploy-deals-radar.ps1`), testuje ich wykonanie i integruje z Panelem Operatorskim Dashboardu.

---

## 📄 Licencja

Zawartość tego repozytorium (szablony, skrypty, narzędzia SDLC, kod Dashboard Huba oraz definicje workflowów) jest udostępniana na licencji MIT — szczegóły w pliku [LICENSE](LICENSE).

Licencja MIT dotyczy **wyłącznie tego środowiska i kodu w niniejszym repozytorium**. Wymagane aplikacje, silniki oraz usługi zewnętrzne (m.in. n8n, PostgreSQL, Docker, LM Studio oraz zewnętrzni dostawcy AI/API) podlegają własnym, odrębnym licencjom i warunkom korzystania.
