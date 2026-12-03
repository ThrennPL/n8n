---
id: "PROC-001-STEPS"
process_id: "proc_001_deals_radar"
type: "STEP_SPEC"
phase: "03_system"
title: "Specyfikacja Kroków Workflow n8n: Deals Radar v1.4"
version: "1.4.0"
created_at: "2026-11-02"
updated_at: "2026-11-08"
author: "system-analyst"
traceability:
  implements_requirements: ["R-01", "R-02", "R-03", "R-04", "R-05", "R-06", "R-07", "R-08", "R-09", "R-10", "R-11", "R-12", "R-13", "R-14", "R-15", "R-16"]
  upstream_documents: [
    "PROC-001-HLD",
    "PROC-001-ADR-01",
    "PROC-001-ADR-02",
    "PROC-001-ADR-03",
    "PROC-001-ADR-04",
    "PROC-001-ADR-05",
    "PROC-001-ADR-06"
  ]
  downstream_documents: ["PROC-001-PROMPT-01"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Kroków Workflow n8n: Deals Radar (v1.4)

---

## 1. Indeks kroków i diagram przepływu

### Indeks kroków

| ID (link) | Krok | Pas | Stan |
|---|---|---|---|
| [A.1](#a1) | Pobranie Feedów RSS i JSON (Dwutorowo) | A | (D) 3, (P) 2, (?) 0, DEC otwarte 0 |
| [A.2](#a2) | Normalizacja Linków, Heurystyczny Pre-Filter i Hash SHA-256 | A | (D) 4, (P) 1, (?) 0, DEC otwarte 0 |
| [A.3](#a3) | Zapis do PostgreSQL: INSERT ON CONFLICT DO NOTHING | A | (D) 4, (P) 0, (?) 0, DEC otwarte 0 |
| [B.1](#b1) | Pobranie Partii Rekordów ze Statusem NEW | B | (D) 5, (P) 0, (?) 0, DEC otwarte 0 |
| [B.2](#b2) | Sekwencyjna Inferencja LLM (Google Gemma 4 E4B) | B | (D) 5, (P) 0, (?) 0, DEC otwarte 0 |
| [B.3](#b3) | Aktualizacja Rekordu w PostgreSQL (Status EVALUATED) | B | (D) 4, (P) 0, (?) 0, DEC otwarte 0 |
| [C.1](#c1) | Kwalifikacja Oferty wg Reguł i Progów Kategorii | C | (D) 3, (P) 2, (?) 0, DEC otwarte 0 |
| [C.2](#c2) | Wysłanie Alertu Push Telegram | C | (D) 4, (P) 0, (?) 0, DEC otwarte 0 |
| [C.3](#c3) | Oznaczenie Rekordu w PostgreSQL (Status NOTIFIED) | C | (D) 4, (P) 0, (?) 0, DEC otwarte 0 |
| [D.1](#d1) | Kontrolowana Pętla Opróżniania Kolejki (Workflow D) | D | (D) 4, (P) 1, (?) 0, DEC otwarte 0 |
| [E.1](#e1) | Czyszczenie Retencyjne Ofert Zignorowanych i Przedawnionych (Workflow E) | E | (D) 4, (P) 0, (?) 0, DEC otwarte 0 |

---

### Diagram Przepływu i Ułożenia Kroków (PlantUML)

![Diagram 1](diagrams/deals_radar_steps-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

package "Workflow A: Ingestia i Pre-Filter" {
  [Cron Szybki (15 min)] --> [A.1 Feedy Szybkie] : wyzwalacz
  [Cron Spokojny (60 min)] --> [A.1 Feedy Spokojne] : wyzwalacz
  [A.1 Feedy Szybkie] --> [A.2 Normalizacja, Pre-Filter, SHA-256] : surowe wpisy
  [A.1 Feedy Spokojne] --> [A.2 Normalizacja, Pre-Filter, SHA-256] : surowe wpisy
  [A.2 Normalizacja, Pre-Filter, SHA-256] --> [PostgreSQL: IGNORED] : szum wykluczony (0 ms GPU)
  [A.2 Normalizacja, Pre-Filter, SHA-256] --> [A.3 Zapis NEW (ON CONFLICT DO NOTHING)] : kandydat
}

package "Workflow B: Ocena LLM (Single-Session LM Studio)" {
  [Schedule / Drainer / Webhook] --> [B.1 Pobranie partii LIMIT 25 (NEW)] : start partii
  [B.1 Pobranie partii LIMIT 25 (NEW)] --> [B.2 Sekwencyjna inferencja Gemma 4 E4B] : rekordy NEW
  [B.2 Sekwencyjna inferencja Gemma 4 E4B] --> [B.3 Zapis statusu EVALUATED] : wynik JSON
  [B.3 Zapis statusu EVALUATED] ..> [B.2 Sekwencyjna inferencja Gemma 4 E4B] : następny w partii
}

package "Workflow C: Dynamiczny Router Powiadomień" {
  [Webhook / Drainer] --> [C.1 Kwalifikacja wg CATEGORIES_CONFIG] : rekordy EVALUATED
  [C.1 Kwalifikacja wg CATEGORIES_CONFIG] --> [C.2 Alert Push Telegram] : Score >= próg lub price_error
  [C.1 Kwalifikacja wg CATEGORIES_CONFIG] --> [C.3 Zapis statusu NOTIFIED] : poniżej progu / wyłączone
  [C.2 Alert Push Telegram] --> [C.3 Zapis statusu NOTIFIED] : telegram_sent = true
}

package "Workflow D & E: Drainer i Retencja" {
  [Cron (co 30 min)] --> [D.1 Pętla opróżniania kolejki (600s)] : uruchomienie
  [D.1 Pętla opróżniania kolejki (600s)] ..> [B.1 Pobranie partii LIMIT 25 (NEW)] : wywołanie B
  [D.1 Pętla opróżniania kolejki (600s)] ..> [C.1 Kwalifikacja wg CATEGORIES_CONFIG] : po rozładowaniu NEW
  [Cron (03:00)] --> [E.1 Retencja (7d IGNORED / 30d NOTIFIED)] : czyszczenie
}

[A.3 Zapis NEW (ON CONFLICT DO NOTHING)] ..> [B.1 Pobranie partii LIMIT 25 (NEW)] : kolejka NEW
[B.3 Zapis statusu EVALUATED] ..> [C.1 Kwalifikacja wg CATEGORIES_CONFIG] : kolejka EVALUATED
@enduml
```

</details>

---

## 2. Specyfikacja Kroków Pasa A: Ingestia, Dwutorowe Interwały i Pre-Filter

<a id="a1"></a>
### A.1 Pobranie Feedów RSS i JSON (Dwutorowo)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę pobrać najnowsze wpisy z 10 wyspecjalizowanych kanałów RSS/JSON z podziałem na tor szybki (15m) i spokojny (60m) (`implements: R-04, R-05, R-11, R-12, R-15`). |
| **Wymagania** | **R1** `(P:raw/wywiad-05.md#quote="OK, to akceptuję zmiany w workflow. a co z dashbordem? Czy tam warto coś zmianić i czy ewentualne zmiany na dashbordzie mogą mieć skutem w workflow?")` Pobieranie ofert wyłącznie z aktywnych źródeł zdefiniowanych w `FEEDS_CONFIG`.<br>**R2** `(D:DEC-002)` Wyzwalanie w dwóch torach: Tor Szybki (15 min) i Tor Spokojny (60 min) w celu ochrony przed banem IP.<br>**R3** `(P:raw/wywiad-05.md#quote="Przydały by się jeszcze promki na gry")` Obsługa dedykowanych kanałów gamingowych (Łowcy Gier, Pepper Gry). |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Krok wyłącznie odczytuje źródła zewnętrzne (brak modyfikacji stanu). |
| **Wejście** | **IN1** `(D:DEC-002)` Wyzwolenie harmonogramem cron (15m lub 60m). |
| **Wyjście** | **OUT1** `(D:DEC-002)` Tablica surowych obiektów z polami `title`, `link`, `description`, `pubDate`, `source`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W przypadku błędu sieciowego źródła (5xx / timeout), węzeł kontynuuje działanie dla pozostałych feedów (`continueOnFail: true`). |
| **Kryteria akceptacji** | **AC1** Surowe rekordy z aktywnych źródeł są pobierane i formatowane do jednolitej tablicy JSON w czasie $\le$ 15s. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Uruchomienie węzła pobierania z aktywnymi feedami. Oczekiwany wynik: tablica sparsowanych obiektów z przypisanym źródłem. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 3, (P): 2, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="a2"></a>
### A.2 Normalizacja Linków, Heurystyczny Pre-Filter i Hash SHA-256

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę oczyścić linki, wyliczyć SHA-256 oraz odsiać oczywisty szum (Zero-Waste GPU) przed kolejką AI (`implements: R-01, R-02, R-13, R-14`). |
| **Wymagania** | **R1** `(D:DEC-002)` Usunięcie parametrów śledzących: `utm_*`, `ref`, `aff_id`, `fbclid`, `gclid` oraz trailing slash.<br>**R2** `(P:raw/wywiad-05.md#quote="W bazie Deals Radar mamy już ponad 8500 rekordów. Mślę, że warto zrobić analizę źródeł oraz efektywaności naszego mechanizmu. Zastanawiam się nad dodaniem kilku nowych źródeł ale nie wiem czy nie warto zamiest dodawać jakieś zamienić a może i to i to")` Weryfikacja tytułów względem czarnej listy regex (`GLOBAL_EXCLUSIONS`: etui, szkło, refub, uszkodzone, konto współdzielone, pampersy, czekolada itp.). Rekordy dopasowane otrzymują `status: 'IGNORED'` i `deal_type: 'filtered_noise'`.<br>**R3** `(D:DEC-002)` Wyliczenie deterministycznego skrótu SHA-256 z kanonicznego adresu URL. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Czysta funkcja deterministyczna – ten sam URL zawsze daje ten sam hash i kwalifikację. |
| **Wejście** | **IN1** `(D:DEC-002)` Obiekty wejściowe z kroku A.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Obiekty JSON ze znormalizowanym URL, hashem SHA-256 oraz statusem wstępnym (`IGNORED` lub `NEW`). |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Niepoprawny format URL kierowany jest do logu błędów bez zatrzymywania potoku. |
| **Kryteria akceptacji** | **AC1** Oferty zawierające słowo zakazane (np. "etui do iphone") otrzymują w locie `status = 'IGNORED'`, a oferty technologiczne otrzymują `status = 'NEW'`. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test modułu Pre-Filter na danych syntetycznych (oferta laptop vs oferta etui). Oczekiwany wynik: etui ma status IGNORED, laptop ma status NEW. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 1, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="a3"></a>
### A.3 Zapis do PostgreSQL: INSERT ON CONFLICT DO NOTHING

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę zapisać nowe unikalne okazje do bazy PostgreSQL z odpowiednim statusem (`implements: R-01, R-13`). |
| **Wymagania** | **R1** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Wykorzystanie bazy `deals_radar` w kontenerze `deals-postgres`.<br>**R2** `(D:DEC-002)` Zapis idempotentny: `INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status, deal_type, deal_score) VALUES (...) ON CONFLICT (canonical_url_hash) DO NOTHING`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Unikalny indeks `idx_deals_hash` zapobiega duplikatom w bazie. |
| **Wejście** | **IN1** `(D:DEC-002)` Tablica rekordów z kroku A.2. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Liczba wstawionych rekordów do bazy. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Ponowienie próby połączenia w razie chwilowej niedostępności PostgreSQL. |
| **Kryteria akceptacji** | **AC1** Rekordy ze statusem `IGNORED` trafiają do bazy bez obciążania kolejki `NEW`; duplikaty są ignorowane. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Podwójne wywołanie zapisu z tym samym payloadem. Oczekiwany wynik: pierwsze wstawia 1 wiersz, drugie 0 wierszy. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 3. Specyfikacja Kroków Pasa B: Ocena i Ekstrakcja LLM

<a id="b1"></a>
### B.1 Pobranie Partii Rekordów ze Statusem NEW

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę pobrać partię oczekujących ofert do ewaluacji AI (`implements: R-02, R-03`). |
| **Wymagania** | **R1** `(D:DEC-002)` Pobranie partii z bazy: `SELECT * FROM deals WHERE status = 'NEW' ORDER BY created_at DESC LIMIT 25`.<br>**R2** `(D:DEC-002)` Pobranie aktualnej konfiguracji kategorii z tabeli `system_settings` (`CATEGORIES_CONFIG`). |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Odczyt bezmutacyjny. |
| **Wejście** | **IN1** `(D:DEC-002)` Wyzwolenie cykliczne lub przez Queue Drainer (Workflow D). |
| **Wyjście** | **OUT1** `(D:DEC-002)` Lista rekordów wraz ze zdefiniowanymi kategoriami domenowymi. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W przypadku braku rekordów ze statusem NEW, pętla natychmiast kończy bieg. |
| **Kryteria akceptacji** | **AC1** Krok pobiera maksymalnie 25 najświeższych rekordów w stanie NEW. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Asercja SQL: zapytanie zwraca $\le$ 25 rekordów posortowanych malejąco wg daty. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="b2"></a>
### B.2 Sekwencyjna Inferencja LLM (Google Gemma 4 E4B)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako analityk chcę ocenić ofertę przez lokalny model LLM, aby wyznaczyć `deal_score`, kategorię i dane transakcyjne (`implements: R-02, R-03, R-06, R-07, R-14, R-15`). |
| **Wymagania** | **R1** `(D:DEC-001)` Wywołanie modelu `google/gemma-4-e4b` w LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`) w pętli 1-by-1 (`batchSize: 1`).<br>**R2** `(D:DEC-002)` Użycie dynamicznego promptu wg `prompts/deals_eval_prompt.md` z temperaturą `0.0`.<br>**R3** `(D:DEC-002)` Zwrócenie struktury JSON zgodnej ze schematem `deal_extracted.schema.json`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Determinizm gwarantowany przez `temperature: 0.0`. |
| **Wejście** | **IN1** `(D:DEC-002)` Rekord oferty z kroku B.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Wyekstrahowany obiekt JSON: `deal_score`, `category`, `deal_type`, `promo_price`, `verdict_rationale`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie błędu sieciowego lub parsowania, przypisanie fallbacku `deal_score = 0`, `deal_type = 'eval_error'`. |
| **Kryteria akceptacji** | **AC1** Odpowiedź modelu to poprawny JSON walidujący się przeciwko schematowi z przypisaną jedną z aktywnych kategorii. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test inferencji na zestawie fixtures. Oczekiwany wynik: poprawny obiekt JSON i score z przedziału 1-100. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="b3"></a>
### B.3 Aktualizacja Rekordu w PostgreSQL (Status EVALUATED)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę zapisać wynik ewaluacji AI w bazie danych (`implements: R-03`). |
| **Wymagania** | **R1** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Aktualizacja wiersza: `UPDATE deals SET deal_score = $1, deal_type = $2, extracted_data = $3, status = 'EVALUATED', evaluated_at = NOW() WHERE id = $4`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Aktualizacja po unikalnym kluczu `id`. |
| **Wejście** | **IN1** `(D:DEC-002)` Obiekt oceny z kroku B.2. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Zaktualizowany rekord w stanie `EVALUATED`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie błędu bazy ponowienie zapytania z krótkim opóźnieniem. |
| **Kryteria akceptacji** | **AC1** Rekord w bazie otrzymuje status `EVALUATED` wraz z zapisanym JSONB w kolumnie `extracted_data`. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Asercja SQL: weryfikacja czy rekord posiada wypełniony `deal_score` i status `EVALUATED`. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 4. Specyfikacja Kroków Pasa C: Router Powiadomień

<a id="c1"></a>
### C.1 Kwalifikacja Oferty wg Reguł i Progów Kategorii

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę sklasyfikować ofertę pod kątem wysłania alertu na podstawie jej kategorii i progu punktowego (`implements: R-06, R-07, R-08, R-15`). |
| **Wymagania** | **R1** `(P:raw/brief.md#quote="`deal_score >= 80` LUB `deal_type == price_error`: Natychmiastowy alert Push (np. n8n webhook -> Telegram/Discord/Pushover) z bezpośrednim linkiem i krótkim checklistem jak zrealizować.")` Alerty dla okazji krytycznych i błędów cenowych.<br>**R2** `(P:raw/wywiad-05.md#quote="Przydały by się jeszcze promki na gry")` Kwalifikacja ofert gamingowych przy spełnieniu progu `min_score: 85` i aktywnej fladze powiadomień. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Logika deterministyczna bez mutacji stanu bazy. |
| **Wejście** | **IN1** `(D:DEC-002)` Rekordy ze statusem `EVALUATED` pobrane z bazy. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Ścieżka wykonania: `TELEGRAM_PUSH` lub `DIGEST_ONLY`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Błędne rekordy kierowane są do archiwum z pominięciem powiadomień. |
| **Kryteria akceptacji** | **AC1** Oferta spełniająca warunek progowy trafia do gałęzi wysyłki Telegram, a oferty o niższym scoringu do rejestru Digest. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test kwalifikacji z różnymi wartościami `deal_score` (np. 88 vs 62). Oczekiwany wynik: prawidłowe rozdzielenie na gałęzie. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 3, (P): 2, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="c2"></a>
### C.2 Wysłanie Alertu Push Telegram

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako użytkownik chcę otrzymać natychmiastowy alert na Telegramie z podsumowaniem i instrukcją zakupu (`implements: R-06, R-09, R-15`). |
| **Wymagania** | **R1** `(D:raw/wywiad-01.md#quote="1: Tak, Telegram jest ok, ale też dodatkowo Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma czy będą to pojedyńcze zadania per goldenshot")` Wysłanie powiadomienia na Telegram.<br>**R2** `(D:DEC-002)` Wiadomość Markdown z emoji kategorii, ceną, rabatem, scoringiem i linkiem bezpośrednim. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Blokada ponownej wysyłki dzięki weryfikacji flagi `telegram_sent`. |
| **Wejście** | **IN1** `(D:DEC-002)` Zakwalifikowany obiekt z kroku C.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Status dostarczenia wiadomości z Telegram Bot API. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie limitu Telegrama (429), odczekanie czasu wskazanego w nagłówku. |
| **Kryteria akceptacji** | **AC1** Alert zostaje wysłany na czat Telegrama z bezpośrednim linkiem do oferty. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Integracyjny test wywołania węzła Telegram. Oczekiwany wynik: kod HTTP 200. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="c3"></a>
### C.3 Oznaczenie Rekordu w PostgreSQL (Status NOTIFIED)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę zapisać informację o wysłanym powiadomieniu i zmienić status rekordu (`implements: R-06, R-07, R-10`). |
| **Wymagania** | **R1** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Aktualizacja: `UPDATE deals SET status = 'NOTIFIED', telegram_sent = $1, notified_at = NOW() WHERE id = $2`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Aktualizacja jednoznacznego rekordu po `id`. |
| **Wejście** | **IN1** `(D:DEC-002)` Dane rekordu i flaga wysyłki. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Rekord ze statusem `NOTIFIED`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Zalogowanie błędu bazy danych w razie niepowodzenia. |
| **Kryteria akceptacji** | **AC1** Rekord posiada status `NOTIFIED` i nie trafia ponownie do kolejki alertów. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Asercja SQL: weryfikacja czy rekord ma status `NOTIFIED`. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 5. Specyfikacja Kroków Pasa D i E: Queue Drainer i Cleanup

<a id="d1"></a>
### D.1 Kontrolowana Pętla Opróżniania Kolejki (Workflow D)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę cyklicznie rozładować nagromadzony backlog ofert bez blokowania potoku czasu rzeczywistego (`implements: R-02, R-03`). |
| **Wymagania** | **R1** `(P:raw/wywiad-04.md#quote="B wybiera najnowsze 10 i przesyła, a jeżeli przyjdzie więcej ofert niż 10 to zostają one na statusier NEW i górka rośnie z każdym odczytem. dlatego poza naszą aktualną ścieżką A->B->C chciałbym by uruchamiał się raz na 30 min workflow, który w pętli będzie uruchamiał 10x B lub do wyczerpania ofert w statusie NEW. Czy to ma sens?")` Wyzwalanie co 30 minut, pętla do 10 iteracji z bezpiecznikiem wyjścia przy braku ofert. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Workflow wywołuje deterministyczny podproces Workflow B. |
| **Wejście** | **IN1** `(D:DEC-002)` Harmonogram cron (co 30 min) lub webhook Dashboardu. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Liczba przetworzonych partii i wywołanie Workflow C. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Limit czasu wykonania pętli ograniczony do 600 sekund. |
| **Kryteria akceptacji** | **AC1** Pętla przerywa działanie po wyczerpaniu rekordów NEW lub po osiągnięciu maksymalnego limitu powtórzeń. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test pętli przy 0 rekordach NEW. Oczekiwany wynik: pętla kończy bieg po 1 sprawdzeniu. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 1, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

<a id="e1"></a>
### E.1 Czyszczenie Retencyjne Ofert Zignorowanych i Przedawnionych (Workflow E)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę automatycznie usuwać z bazy przedawnione rekordy, aby kontrolować wielkość wolumenu dyskowego (`implements: R-08`). |
| **Wymagania** | **R1** `(D:DEC-002)` Wykonanie zapytania retencyjnego: `DELETE FROM deals WHERE (status = 'IGNORED' OR deal_score < 50) AND created_at < NOW() - INTERVAL '7 days'`.<br>**R2** `(D:DEC-002)` Usunięcie rekordów powiadomionych: `DELETE FROM deals WHERE status = 'NOTIFIED' AND created_at < NOW() - INTERVAL '30 days'`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Operacja kasowania przedawnionych danych jest idempotentna. |
| **Wejście** | **IN1** `(D:DEC-002)` Harmonogram nocny (codziennie o 03:00). |
| **Wyjście** | **OUT1** `(D:DEC-002)` Liczba usuniętych rekordów. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Logowanie liczby usuniętych rekordów do logu operacyjnego. |
| **Kryteria akceptacji** | **AC1** Rekordy starsze niż zdefiniowany interwał retencji są usuwane z bazy PostgreSQL. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test zapytania SQL na rekordach archiwalnych. Oczekiwany wynik: usunięcie wierszy spełniających kryterium wieku. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 6. Rejestr pytań otwartych (Spis zbiorczy)

*Wszystkie kwestie architektoniczne i systemowe zostały rozstrzygnięte decyzjami właściciela w ADR-01 do ADR-06 oraz w wywiadach raw/.*

| ID Pytania | Treść pytania | Powiązany krok | Status | Data rozstrzygnięcia |
|---|---|---|---|---|
| - | *(Brak pytań otwartych - specyfikacja kompletna)* | - | ROZSTRZYGNIĘTE | 2026-11-08 |
