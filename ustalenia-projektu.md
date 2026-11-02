# Kompleksowa Specyfikacja Środowiska Inżynierii Workflow n8n (SDLC & GitOps)

*Dokument nadrzędny stanowiący pełny zapis ustaleń projektowych i wymagań architektonicznych.*
*Data: 2026-10-28*

---

## 1. Wizja, Cel i Filozofia Środowiska

Celem projektu jest zbudowanie profesjonalnego, deterministycznego środowiska inżynierii oprogramowania dedykowanego tworzeniu i utrzymaniu procesów automatyzacji w **n8n** (uruchomionym w lokalnym środowisku Docker wraz z narzędziami towarzyszącymi: bazą wektorową Qdrant, tablicą Planka oraz Cloudflare Tunnel).

### Główne zasady inżynierskie:
1. **Pełny cykl SDLC z separacją poziomów:** Proces wytwórczy przebiega sekwencyjnie przez 4 rygorystyczne fazy: **Analiza Biznesowa -> Architektura -> Analiza Systemowa -> Development**. Każda faza operuje na swoim poziomie abstrakcji.
2. **Determinizm i zakaz zmyślania:** Model AI ma zakaz przyjmowania założeń bez pokrycia w faktach. Brak danych oznacza obowiązkowe pytanie otwarte `(?)` i wpis do rejestru decyzji.
3. **Nadrzędność Gita (Single Source of Truth):** Repozytorium Git jest jedynym nadrzędnym źródłem prawdy dla konfiguracji workflowów, specyfikacji i historii zmian. Instancja n8n to środowisko wykonawcze (runtime).
4. **Weryfikacja poza agentem:** Żadna bramka jakościowa nie opiera się na deklaracjach modelu AI. Reguły egzekwowane są przez deterministyczne skrypty CLI, testy kodowe oraz weryfikowalne podpisy człowieka.
5. **Dwa tryby pracy (Solo vs Team):** Środowisko wspiera wygodną, pozbawioną zbędnej ceremonii pracę jednoosobową (Tryb Solo), zachowując gotowość do pracy zespołowej z pełnym CI i PR-ami (Tryb Team).

---

## 2. Architektura Ekosystemu Lokalnego (Docker Stack)

| Komponent | Rola w środowisku | Sposób integracji i adres |
|---|---|---|
| **n8n** | Silnik orkiestracji workflowów i automatyzacji | `http://localhost:5678`, autoryzacja przez API Key ze zmiennej `N8N_LOCAL_API_KEY_TMD`. Dwukierunkowa synchronizacja GitOps z wykrywaniem konfliktów. |
| **Qdrant** | Baza wektorowa | Pamięć wektorowa dla procesów AI, docelowe zasilanie semantycznym indeksem wiedzy o krokach i promptach. |
| **Planka** | Tablica Kanban zadań | Wizualizacja postępu wdrożeń procesów (Etap 2 po ustabilizowaniu Single Source of Truth w repozytorium). |
| **Cloudflare Tunnel (Cftunnel)** | Bezpieczny tunel sieciowy | Zapewnienie bezpiecznego dostępu zewnętrznego dla produkcyjnych webhooków przychodzących. |
| **LM Studio** | Lokalny serwer modeli LLM & Embeddings | `http://${LM_STUDIO_HOST:-localhost}:1234/v1` (interfejs OpenAI-compatible). Bezpośrednia łączność z kontenera n8n. Dostępne modele LLM (Qwen, Gemma) oraz wektorowe (BGE-M3, Nomic). |
| *(Windmill)* | *(Wykluczony)* | *Potwierdzono wykluczenie jako narzędzie nadmiarowe dla tego środowiska.* |

---

## 3. Trójwarstwowa Centralna Baza Wiedzy (Knowledge Graph)

Zamiast ulotnego RAG lub luźnych notatek, repozytorium funkcjonuje jako akumulujący się graf wiedzy:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. WARSTWA DANYCH ŹRÓDŁOWYCH (raw/) [APPEND-ONLY]                      │
│    Niezmienne pliki wejściowe: notatki, transkrypcje wywiadów,         │
│    migawki dokumentacji zewnętrznej (raw/docs/),                       │
│    zrzuty zrealizowanych wykonań n8n (raw/executions/)                │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (synteza i referencje faktów (P))
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 2. WARSTWA WIEDZY I SPECYFIKACJI (processes/ + INDEX.md)               │
│    Wzajemnie podlinkowane artefakty SDLC (HLD, ADR, Step-Spec, Prompty)│
│    Mapowanie wymagań (R-xx) i dynamicznie generowany INDEX.md          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (kontrakty jakościowe i walidacja)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 3. WARSTWA WZORCÓW I REGUŁ (templates/ + tools/)                       │
│    Niezmienne szablony specyfikacji, schematy JSON Schema,              │
│    deterministyczne walidatory CLI i reguły inżynierskie               │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Cztery Fazy SDLC i Ich Formalne Artefakty

### 4.1 Faza 1: Analiza Biznesowa (Business Analysis)
- **Katalog:** `processes/<nazwa_procesu>/01_business/`
- **Główny artefakt:** `hld.md` (High-Level Design / Dokumentacja Biznesowa) wg szablonu `templates/hld-spec.md`.
- **Rygor separacji poziomów:**
  - Opisuje wyłącznie **CO** proces realizuje i **DLACZEGO**.
  - Definiuje: cele biznesowe, KPI sukcesu, aktorów (ludzkich i systemowych), reguły biznesowe i wyjątki domenowe.
  - Definiuje **numerowane wymagania biznesowe (`R-01`, `R-02`...)**, które stanowią jednostki śledzenia w całym projekcie.
  - **Bezwzględny zakaz:** wprowadzania szczegółów implementacyjnych n8n, nazw węzłów, formatów JSON czy zapytań SQL.
- **Diagramy:** Diagram kontekstowy procesu lub wysokopoziomowy przebieg biznesowy w formacie Mermaid (`flowchart LR` / `sequenceDiagram`) lub PlantUML.

### 4.2 Faza 2: Architektura Rozwiązania (Architecture)
- **Katalog:** `processes/<nazwa_procesu>/02_architecture/`
- **Główne artefakty:** Dokumenty decyzji architektonicznych `adr-*.md` wg szablonu `templates/adr-spec.md`.
- **Zakres merytoryczny:**
  - Wybór komponentów integracyjnych (np. dlaczego Qdrant a nie SQL, parametry wektorowania).
  - Strategia odporności: globalna polityka retry, timeouty, kolejki Dead Letter Queue.
  - **Model Idempotentności:** Standard zabezpieczenia przed podwójnym wykonaniem (np. `idempotency_key`, weryfikacja unikalności zdarzenia).
  - Bezpieczeństwo poświadczeń: identyfikacja potrzebnych credentiali n8n i zmiennych środowiskowych.
- **Diagramy:** Diagramy C4 (Container / Component) oraz diagramy sekwencji PlantUML/Mermaid opisujące przepływ danych między n8n a systemami zewnętrznymi.

### 4.3 Faza 3: Analiza Systemowa (Systems Analysis)
- **Katalog:** `processes/<nazwa_procesu>/03_system/`
- **Artefakty:**
  1. **Diagram Przepływu i Ułożenia Kroków (Workflow Sequence / Flowchart):**
     - Otwierający analizę systemową diagram Mermaid (`flowchart TD` lub `flowchart LR`) obrazujący fizyczne ułożenie i sekwencję kroków w n8n.
     - Prezentuje: pasy wykonania, kolejne kroki (np. `N.1 -> N.2 -> N.3`), rozgałęzienia decyzyjne (IF / Switch / Filter) oraz ścieżki obsługi wyjątków `EX` kierowane do pod-przepływów błędu.
  2. **Specyfikacje kroków workflow (`steps/*.md`):**
     - Opracowane na podstawie szablonu `templates/step-spec.md` (zaktualizowanego o wymóg dowodów i cytatów).
     - Każdy krok posiada stałą tabelę: Use case, Wymagania `R`, Wejście `IN`, Wyjście `OUT`, Wyjątki `EX`, Kryteria akceptacji `AC`, Decyzje `DEC`, Testy `T`.
     - **Reguła AC -> T:** Każde kryterium akceptacji `AC` musi posiadać przypisaną procedurę testową `T`. Kryterium bez testu blokuje krok.
     - **Reguła DEC -> O-n:** Pytania do właściciela żyją w wierszu `DEC` i są powiązane z rejestrem pytań otwartych `O-n`. Nierozstrzygnięte `DEC` blokuje przejście do developmentu.
  3. **Kontrakty danych (`schemas/*.schema.json`):**
     - Formalne schematy JSON Schema dla wejść i wyjść kluczowych węzłów, definiujące typy, pola wymagane i dozwolone wartości null.
  4. **Specyfikacje promptów AI i Zestawy Ewaluacyjne:**
     - Pliki `prompts/<prompt_id>.md` wg `templates/prompt-spec.md` (rola, parametry modelu, system/user prompt, zmienne wstrzykiwane `{{ $json... }}`, schemat Structured Outputs).
     - **Golden Datasets (`prompts/eval/<prompt_id>.json`):** Zestaw wzorcowych par (wejście -> wzorcowa odpowiedź) do weryfikacji regresyjnej.
  5. **Specyfikacja obiektów n8n:** Dokładne parametry węzłów (Split In Batches, Merge, Sub-workflow calls).

### 4.4 Faza 4: Development i Wdrożenie (Development)
- **Katalog:** `processes/<nazwa_procesu>/04_development/`
- **Artefakty:**
  1. **Lustrzana definicja workflow (`workflow.json`):** Pełny zrzut workflow z n8n podlegający ścisłej kontroli wersji w Git, poddany uprzedniej sanityzacji sekretów.
  2. **Wyodrębniony kod węzłów Code (`code/*.js` / `code/*.py`):** Kod skryptowy wyciągnięty do osobnych plików umożliwiających uruchomienie linterów i testów jednostkowych.
  3. **Środowisko testowe i fixtures:**
     - `fixtures/*.json` – przykładowe payloady wejściowe (przypadki pozytywne, negatywne i brzegowe).
     - `mocks/*.json` – zamrożone odpowiedzi symulowanych serwisów zewnętrznych.
  4. **Historia wydań (`CHANGELOG.md`):** Ścisłe wersjonowanie semantyczne (SemVer: Major.Minor.Patch) opisujące zmiany wdrożone w n8n.

---

## 5. Rygor Oznaczania Wiedzy: Znaczniki i Twarde Dowody

W dokumentacji technicznej i krokach workflow obowiązuje bezwzględny podział źródeł:

| Znacznik | Znaczenie | Wymóg formalny i weryfikacja |
|---|---|---|
| **`(D)`** | **Decyzja Właściciela** | Wymaga referencji do wpisu w `DECISIONS.md` (autoryzowanego przez człowieka) lub dosłownego cytatu wypowiedzi człowieka w pliku `raw/`. |
| **`(P:dowód)`** | **Fakt / Pomiar sprawdzony** | Wymaga **twardego dowodu** w postaci: <br>• `(P:raw/plik.md#quote="dosłowny cytat")` – cytat z materiału źródłowego,<br>• `(P:raw/docs/api.md#quote="...")` – zrzut dokumentacji zewnętrznej,<br>• `(P:raw/executions/1234.json)` – statyczny zrzut wykonania n8n,<br>• `(P:test:test_id)` – raport z wykonanego testu kodowego. |
| **`(?)`** | **Hipoteza / Pytanie otwarte** | Obowiązkowe powiązanie z numerem pytania `O-n` w rejestrze oraz wierszem `DEC`. Każdy punkt niebędący udowodnionym faktem ani decyzją **musi** otrzymać `(?)`. |

**Zasada Walidatora:** Skrypt audytora weryfikuje fizyczne wystąpienie cytatu w pliku źródłowym. Brak cytatu lub brak pliku automatycznie unieważnia znacznik `(P)` i degraduje go do `(?)`.

---

## 6. Procedura Akceptacji: Tryb Solo vs Tryb Team

Aby wyeliminować problem „samozatwierdzania” zmian przez model AI, a jednocześnie zapewnić ergonomię pracy jednoosobowej:

### 6.1 Tryb Solo (Domyślny dla pracy jednoosobowej)
- **Brak narzutu PR-ów i branchy:** Praca prowadzona bezpośrednio w lokalnym repozytorium.
- **Strefa wyłącznie ludzka (w korzeniu repozytorium):**
  - `DECISIONS.md` – centralny rejestr decyzji człowieka dla wszystkich procesów.
  - `APPROVALS.md` – centralny rejestr formalnych akceptacji faz przez człowieka.
  - *Agent ma techniczny zakaz edycji tych plików.*
- **Ścieżka akceptacji przez Właściciela:**
  1. Sprawdzenie wyników audytu technicznego (`tools/auditor/audit-phase.ps1`).
  2. Zatwierdzenie fazy przez Właściciela:
     - **Opcja A (CLI):** Uruchomienie `.\tools\auditor\approve-phase.ps1 -Process <nazwa> -Phase <nr>`, który weryfikuje warunki i po potwierdzeniu dopisuje akceptację do `APPROVALS.md`.
     - **Opcja B (Ręczna):** Wpisanie jednej linii do `APPROVALS.md` (np. `2026-10-28 | proc_faktury | 01_business | ACCEPTED | Grzegorz`).
- **Warunek blokujący:** Kolejna faza nie może wystartować, dopóki w `APPROVALS.md` brak wpisu akceptacji poprzedniej fazy.

### 6.2 Tryb Team / Enterprise (Dla pracy wieloosobowej)
- Praca wyłącznie na gałęziach `feature/*`.
- Ochrona gałęzi `main` regułą `CODEOWNERS` dla katalogów `tools/`, `templates/`, `.hooks/`, `.github/`.
- Akceptacja wyłącznie poprzez formalny **Pull Request Review & Merge** przez uprawnionego właściciela lub kryptograficznie podpisany tag Gita.

---

## 7. Zarządzanie Zmianą (Impact Analysis) i Ścieżka Hotfix

1. **Matryca Wpływu Wymagań (`R-xx`):**
   - Wymagania biznesowe w `hld.md` posiadają identyfikatory `R-01`, `R-02`...
   - Relacje w dół (ADR -> Step -> Test) mapują konkretne `R-xx`.
   - Zmiana treści wymagania unieważnia status powiązanych kroków do stanu **`NEEDS_REVIEW`**.
   - Walidator bada hashe znormalizowanej treści wymagań – poprawka literówki nie unieważnia powiązanych specyfikacji.
   - Status `NEEDS_REVIEW` jest **obliczany dynamicznie** w raportach CLI, bez brudzenia historii Gita.
2. **Procedura Hotfix (Emergency Bypass):**
   - W razie awarii produkcyjnej dozwolona jest gałąź `hotfix/<opis>` umożliwiająca wdrożenie natychmiastowej poprawki w n8n.
   - Poprawka otrzymuje status `HOTFIX-UNCONFIRMED`.
   - Właściciel/zespół ma formalne okno **48 godzin** na wsteczne uzupełnienie specyfikacji kroków, testów i fixtures oraz przejście pełnego audytu.

---

## 8. Środowisko Testowe, Mock Server i Ewaluacja LLM

1. **Brak zanieczyszczania workflow logiką testową:**
   - Zakaz wprowadzania węzłów `IF test_mode` do workflow produkcyjnego.
   - Workflow parametryzowany jest zmiennymi środowiskowymi n8n (np. `ERP_API_BASE_URL`).
   - W środowisku testowym uruchamiany jest lekki serwer mocków (`tools/testing/mock-server.js` na Node.js), a instancja deweloperska n8n kieruje zapytania do mocka.
2. **Wyzwalanie i automatyzacja testów (`run-tests.ps1`):**
   - Skrypt wywołuje workflow n8n przez oficjalny endpoint API: `POST /api/v1/workflows/{id}/execute` z payloadem z `fixtures/`.
   - Wynik weryfikowany jest deterministycznie (status odpowiedzi, czas, schemat JSON, oczekiwane wartości).
3. **Deterministyczna Ewaluacja Promptów LLM:**
   - **Bramka blokująca (CI / Commit):** Przypięta wersja modelu (np. `gpt-4o-2024-08-06`), `temperature: 0`, deterministyczna walidacja syntaktyczna JSON Schema (Structured Outputs). Sukces = 100% zaliczenia (`exit 0`).
   - **Ewaluacja semantyczna (Metryka jakościowa):** Cykliczne testy regresyjne na zbiorze Golden Datasets badające jakość i dryf odpowiedzi w czasie.

---

## 9. Synchronizacja GitOps (n8n ↔ Git) i Ochrona Sekretów

1. **Nadrzędność Gita:** Wszelkie zmiany docelowe są wersjonowane w Git i wdrażane do n8n przez skrypt `tools/n8n/sync-workflow.ps1`.
2. **Wykrywanie i blokada konfliktów:**
   - Przed wypchnięciem zmian do n8n skrypt sprawdza `versionId` i znacznik czasu na serwerze n8n.
   - Jeśli workflow w GUI n8n był modyfikowany poza gitem, push zostaje **zablokowany** z komunikatem o konieczności wykonania diffa i scalenia zmian.
3. **Sanityzacja sekretów (`tools/security/sanitize-workflow.ps1`):**
   - Eksportowany plik `workflow.json` jest automatycznie skanowany przed zapisem.
   - Wykrycie zahardkodowanych haseł, prywatnych tokenów lub unikalnych ID lokalnych poświadczeń blokuje operację. W plikach repozytorium dozwolone są wyłącznie referencje do zmiennych środowiskowych.

---

## 10. Reużywalna Biblioteka Wspólna (`common/`)

Dla uniknięcia redundancji i wielokrotnego pisania tego samego kodu:
- **`common/subworkflows/`:**
  - `error-handler.json` – wzorcowy, globalny Error Workflow n8n obsługujący błędy, powiadomienia i logowanie.
  - `qdrant-connector.json` – standardowy pod-przepływ zapytań wektorowych i zapisu punktów.
- **`common/code/`:**
  - Przetestowane moduły JavaScript i Python do węzłów *Code* (walidatory danych, formatowanie walut/dat, kalkulacje sum kontrolnych).

---

## 11. Role Subagentów w Trybie Agentowym

Gdy asystent AI realizuje prace w repozytorium, przyjmuje ściśle określoną rolę odpowiadającą etapowi:

| Subagent / Profil | Rola w procesie | Zakres zadań i ograniczenia |
|---|---|---|
| **`ba-analyst`** | Faza 1: Biznes | Analizuje materiały w `raw/`. Tworzy `hld.md` wg szablonu. Definiuje wymagania `R-xx`. Zakaz pisania o n8n i technikaliach. |
| **`solution-architect`** | Faza 2: Architektura | Opracowuje `adr-*.md`, rysuje diagramy sekwencji i C4 w Mermaid/PlantUML, projektuje mechanizm idempotentności i dobiera narzędzia. |
| **`system-analyst`** | Faza 3: System | Tworzy specyfikacje kroków `steps/*.md` wg `step-spec.md`, definiuje schematy JSON Schema i prompty AI z golden datasets. Pilnuje zasady AC -> T. |
| **`n8n-developer`** | Faza 4: Development | Buduje workflow w n8n, zarządza kodem węzłów, przygotowuje fixtures/mocki, wywołuje test runner i eksportuje workflow.json. |
| **`spec-reviewer`** | Formalny Review | Niezależny subagent generujący raport merytoryczny (`review-spec.md`) przed przekazaniem etapu do akceptacji Właściciela. |

---

## 12. Standard Metryczki Dokumentu (YAML Frontmatter)

Każdy dokument Markdown w repozytorium posiada standaryzowany nagłówek techniczny:

```markdown
---
id: "PROC-001-STEP-02"
process_id: "proc_001_faktury"
type: "HLD | ADR | STEP_SPEC | PROMPT_SPEC | REVIEW"
phase: "01_business | 02_architecture | 03_system | 04_development"
title: "Weryfikacja NIP i pobranie danych z GUS"
version: "1.0.0"
created_at: "2026-10-28"
updated_at: "2026-10-28"
author: "system-analyst"
traceability:
  implements_requirements: ["R-01", "R-02"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01"]
  downstream_documents: ["PROC-001-PROMPT-01"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks:
  - id: "RISK-01"
    desc: "Limit zapytań do API GUS (rate limiting)"
    impact: "HIGH"
    probability: "MEDIUM"
    mitigation: "Wdrożenie bufora w pamięci podręcznej i kolejki z opóźnieniem"
---
```

---

## 13. Docelowa Struktura Katalogów Repozytorium

```text
D:\grzegorz\programowanie\n8n\
├── .hooks/                         # Wersjonowane skrypty git hooks (core.hooksPath)
│   ├── pre-commit                  # Lokalny linter, sanityzer i szybki test
│   └── pre-push                    # Sprawdzenie blokad przed pushem
├── .github/                        # Reguły CI i ochrony (Tryb Team)
│   ├── CODEOWNERS                  # Ochrona strefy krytycznej
│   └── workflows/ci.yml            # Pipeline bramki CI
├── .agent/                         # Konfiguracja środowiska agentowego
│   ├── rules/                      # Reguły rygoru inżynierskiego dla modeli
│   │   ├── sdlc-gates.md           # Zakaz pomijania faz i wymóg akceptacji
│   │   ├── evidence-standard.md    # Wymóg twardych dowodów (P) i cytatów
│   │   └── security.md             # Zakaz hardkodowania sekretów
│   └── skills/                     # Dedykowane skille asystenta
│       ├── phase-auditor/          # Skill uruchamiający audit-phase.ps1
│       └── n8n-gitops/             # Skill uruchamiający sync-workflow.ps1
├── templates/                      # Ściśle określone 5 szablonów bazowych
│   ├── step-spec.md                # Szablon kroku n8n z wymogiem dowodów i AC->T
│   ├── prompt-spec.md              # Szablon promptu AI z golden datasets
│   ├── hld-spec.md                 # Szablon HLD z wymaganiami R-xx
│   ├── adr-spec.md                 # Szablon decyzji architektonicznej ADR
│   └── review-spec.md              # Szablon formalnego raportu z review
├── common/                         # Biblioteka reużywalna
│   ├── subworkflows/               # Uniwersalne workflow n8n
│   │   ├── error-handler.json      # Globalny Error Workflow
│   │   └── qdrant-connector.json   # Wzorzec integracji z bazą wektorową Qdrant
│   └── code/                       # Przetestowane moduły JS/Python do węzłów Code
├── tools/                          # Deterministyczne skrypty inżynierskie (CLI)
│   ├── auditor/
│   │   ├── audit-phase.ps1         # Weryfikacja fizyczna plików, cytatów i pytań (?)
│   │   └── approve-phase.ps1       # Interaktywna akceptacja fazy (Tryb Solo)
│   ├── testing/
│   │   ├── run-tests.ps1           # Runner testów n8n API + eval promptów LLM
│   │   └── mock-server.js          # Lekki lokalny serwer mocków API
│   ├── security/
│   │   └── sanitize-workflow.ps1   # Skaner i sanityzer sekretów w plikach JSON
│   ├── indexer/
│   │   └── build-index.ps1         # Generator dynamicznego raportu INDEX.md
│   └── n8n/
│       └── sync-workflow.ps1       # Klient GitOps z detekcją konfliktów n8n
├── DECISIONS.md                    # Centralny rejestr decyzji człowieka (strefa chroniona)
├── APPROVALS.md                    # Centralny rejestr akceptacji faz w Trybie Solo (strefa chroniona)
├── AGENTS.md                       # Wytyczne operacyjne dla modeli AI
├── INDEX.md                        # Dynamicznie generowany raport grafu wiedzy
├── ustalenia-projektu.md           # Niniejszy dokument nadrzędny
└── processes/                      # Katalog procesów biznesowych
    └── <nazwa_procesu>/
        ├── raw/                    # Append-only: notatki, migawki docs, executions
        │   ├── docs/               # Zamrożone kopie dokumentacji zewnętrznych
        │   └── executions/         # Zamrożone zrzuty wykonań n8n
        ├── CHANGELOG.md            # Historia wydań procesu (SemVer)
        ├── 01_business/            # hld.md, diagramy biznesowe, review.md
        ├── 02_architecture/        # adr-*.md, diagramy C4/sekwencji, review.md
        ├── 03_system/              # Specyfikacje kroków, schematy JSON, prompty, review.md
        │   ├── steps/              # Specyfikacje kroków wg step-spec.md
        │   ├── schemas/            # Schematy wejść/wyjść .schema.json
        │   └── prompts/            # Prompty AI wg prompt-spec.md
        │       └── eval/           # Golden datasets dla promptów
        └── 04_development/         # workflow.json, wyodrębniony kod, testy, review.md
            ├── code/               # Kod źródłowy węzłów Code (.js / .py)
            ├── fixtures/           # Przykładowe dane wejściowe testów
            └── mocks/              # Odpowiedzi serwera mocków
```
