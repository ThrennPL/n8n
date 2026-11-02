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

```mermaid
flowchart LR
    R["Źródła (raw/)<br><i>Append-Only</i>"] --> F1["<b>01_business</b><br>Analiza HLD<br>Wymagania R-xx<br>Wskaźniki KPI"]
    F1 --> G1{"Bramka 1<br>Audit & Accept"}
    G1 -->|Zatwierdzone| F2["<b>02_architecture</b><br>Decyzje ADR<br>Dekompozycja<br>Idempotencja"]
    F2 --> G2{"Bramka 2<br>Audit & Accept"}
    G2 -->|Zatwierdzone| F3["<b>03_system</b><br>Specyfikacja kroków<br>JSON Schema<br>Prompty AI"]
    F3 --> G3{"Bramka 3<br>Audit & Accept"}
    G3 -->|Zatwierdzone| F4["<b>04_development</b><br>Workflow n8n JSON<br>Migracje SQL<br>Testy integracyjne"]
    F4 --> G4{"Bramka 4<br>Sanitize & Deploy"}
    G4 -->|Sukces| P["Wdrożenie Produkcyjne"]
```

| Faza | Zakres i Artefakty | Szablony | Bramka Jakościowa (Quality Gate) |
|---|---|---|---|
| **`01_business`** | Analiza biznesowa (HLD), cele biznesowe, wskaźniki KPI, granice zakresu (in-scope / out-of-scope), wymagania biznesowe (`R-01`...`R-n`). | `templates/hld-spec.md` | Raport `review.md`, 0 pytań otwartych `(?)`, formalna akceptacja w `APPROVALS.md`. |
| **`02_architecture`** | Architektura systemu, dekompozycja na mikroprocesy n8n, decyzje architektoniczne (ADR), idempotencja, deduplikacja, strategie rate-limit. | `templates/adr-spec.md` | Raport `review.md`, kompletność powiązań ADR -> Wymagania, wpis w `APPROVALS.md`. |
| **`03_system`** | Specyfikacja techniczna każdego węzła, kontrakty JSON Schema wejścia/wyjścia, wersjonowane prompty dla modeli językowych. | `templates/step-spec.md`<br>`templates/prompt-spec.md` | Raport `review.md`, weryfikacja kontraktów, pokrycie testami `(T -> AC)`, wpis w `APPROVALS.md`. |
| **`04_development`** | Pliki workflow n8n JSON, skrypty inicjalizacyjne bazy danych (SQL), fixtures, testy end-to-end, sanityzacja poświadczeń. | `templates/review-spec.md` | Sukces `tools/testing/run-tests.ps1`, 0 naruszeń w `sanitize-workflow.ps1`, akceptacja końcowa. |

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
  * **[`APPROVALS.md`](file:///d:/grzegorz/programowanie/n8n/APPROVALS.md):** Jedyny oficjalny rejestr formalnych akceptacji faz. Wpis może dodać wyłącznie człowiek (ręcznie lub skryptem `tools/auditor/approve-phase.ps1`).
  * **[`DECISIONS.md`](file:///d:/grzegorz/programowanie/n8n/DECISIONS.md):** Rejestr kluczowych decyzji projektowych.
  * **`processes/<nazwa>/raw/`:** Katalog materiałów źródłowych działa w trybie **Append-Only** (zabronione jest modyfikowanie lub usuwanie istniejących źródeł).
* **Obszar pracy modeli AI:** Praca analityczna i implementacyjna w podkatalogach faz (`01_business`, `02_architecture`, `03_system`, `04_development`).

---

## 🔒 Bezpieczeństwo i Ochrona Poświadczeń

Repozytorium realizuje rygorystyczne wytyczne bezpieczeństwa Secret-Free GitOps:

1. **Zakaz sekretów w kodzie:** Żaden plik JSON workflowu, skrypt ani dokument Markdown nie zawiera haseł, tokenów Bearer, prywatnych kluczy ani prywatnych adresów IP sieci LAN.
2. **Referencje środowiskowe n8n:** Wszelkie poświadczenia są dynamicznie wstrzykiwane w n8n za pomocą zmiennych środowiskowych: `{{ $env.NAZWA_ZMIENNEJ }}` lub dedykowanych magazynów *n8n Credentials*.
3. **Automatyczny Skaner Sanityzacji:** Każda zmiana przed commitem weryfikowana jest skryptem audytorskim:
   ```powershell
   powershell -File tools/security/sanitize-workflow.ps1 -FullRepoScan
   ```

---

## 📁 Struktura Repozytorium

```
n8n/
├── .agent/                  # Reguły, umiejętności i standardy dowodowe dla agentów AI
│   ├── rules/               # Rygorystyczne reguły (evidence-standard, sdlc-gates, security)
│   └── skills/              # Dedykowane umiejętności operacyjne (n8n-gitops, phase-auditor)
├── common/                  # Współdzielone biblioteki i uniwersalne subworkflowy n8n
│   ├── code/                # Pomocnicze funkcje JavaScript (helpers.js)
│   └── subworkflows/        # Globalna obsługa błędów, uniwersalne konektory (qdrant, db)
├── processes/               # Izolowane procesy biznesowe (każdy proces ma własne SDLC)
│   └── proc_001_deals_radar/# [Wdrożony] Proces Deals Radar (monitoring AI & Tech)
├── templates/               # Standaryzowane szablony artefaktów (HLD, ADR, Steps, Prompts)
├── tools/                   # Narzędzia inżynierskie wspierające cykl wytwórczy
│   ├── auditor/             # Deterministyczny audytor faz SDLC (audit-phase, approve-phase)
│   ├── dashboard/           # Panel operatorski UI do monitorowania bazy i procesów
│   ├── n8n/                 # Narzędzia GitOps do zarządzania API n8n (deploy, sync, toggle)
│   ├── security/            # Skanery czystości poświadczeń i ochrony prywatności
│   └── testing/             # Środowisko testów automatycznych, próbkowania i mocków
├── APPROVALS.md             # [Human-Only] Centralny rejestr formalnych akceptacji faz
├── DECISIONS.md             # [Human-Only] Centralny rejestr autoryzowanych decyzji
├── AGENTS.md                # Bezwzględne instrukcje operacyjne dla modeli AI
└── ustalenia-projektu.md    # Szczegółowa specyfikacja środowiska i infrastruktury
```

---

## 📋 Rejestr Procesów Biznesowych

| ID Procesu | Nazwa Procesu | Status | Faza SDLC | Dokumentacja |
|---|---|---|---|---|
| **`proc_001_deals_radar`** | **Deals Radar** – monitoring okazji AI/Tech, ocena LLM i router powiadomień | **PRODUKCYJNY** | `04_development` *(Accepted)* | [Czytaj README procesu ➔](processes/proc_001_deals_radar/README.md) |

---

## 🛠️ Jak Wytworzyć Nowy Proces (Krok po Kroku)

Aby dodać do środowiska nowy proces biznesowy z zachowaniem deterministycznego SDLC:

1. **Inicjalizacja katalogu:**
   Utwórz strukturę: `processes/proc_XXX_<nazwa>/` z podfolderami `raw/`, `01_business/`, `02_architecture/`, `03_system/`, `04_development/`.
2. **Dodanie źródeł (raw):**
   Umieść w `raw/` notatki ze spotkań, briefy, specyfikacje API (`brief.md`, `wywiad-01.md`).
3. **Faza 1 (Biznes):**
   Przygotuj `01_business/hld.md` w oparciu o `templates/hld-spec.md`. Przeprowadź audyt:
   ```powershell
   powershell -File tools/auditor/audit-phase.ps1 -Process proc_XXX_<nazwa> -Phase 01
   ```
4. **Akceptacja człowieka:**
   Właściciel zatwierdza fazę poleceniem `tools/auditor/approve-phase.ps1`.
5. **Kolejne Fazy:**
   Powtórz procedurę dla architektury (`02`), specyfikacji systemowej (`03`) oraz implementacji workflowów w n8n (`04`).

---

## 📄 Licencja

Projekt udostępniany na licencji MIT. Szczegóły w pliku [LICENSE](LICENSE).
