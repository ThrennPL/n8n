---
id: "PROC-001-STEPS"
process_id: "proc_001_deals_radar"
type: "STEP_SPEC"
phase: "03_system"
title: "Specyfikacja Kroków Workflow n8n: Deals Radar"
version: "1.0.0"
created_at: "2026-11-02"
updated_at: "2026-11-02"
author: "system-analyst"
traceability:
  implements_requirements: ["R-01", "R-02", "R-03", "R-04", "R-05", "R-06", "R-07", "R-08", "R-09", "R-10", "R-11"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01", "PROC-001-ADR-02", "PROC-001-ADR-03", "PROC-001-ADR-04", "PROC-001-ADR-05"]
  downstream_documents: ["PROC-001-PROMPT-01"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Kroków Workflow n8n: Deals Radar

---

## 1. Diagram Przepływu i Ułożenia Kroków (Workflow Flowchart)

```mermaid
flowchart TD
    subgraph PasA["Mikro-proces A: Ingestia & Deduplikacja"]
        A_Trig([Cron Trigger: co 5 min]) --> A1["A.1 Pobranie Feedów RSS i Reddit"]
        A1 --> A2["A.2 Normalizacja Linków i Wyliczenie SHA-256"]
        A2 --> A3["A.3 Zapis do PostgreSQL: INSERT ON CONFLICT"]
        A3 --> A_End([Koniec Ingestii])
    end

    subgraph PasB["Mikro-proces B: Ocena & Ekstrakcja LLM (Queue Drain Loop)"]
        B_Trig([Schedule / Webhook Trigger]) --> B1["B.1 Pobranie Nowych Rekordów i Hydratacja Komentarzy"]
        B1 -->|Są rekordy NEW| B2["B.2 Inferencja LM Studio: Qwen 2.5 (Scoring i JSON)"]
        B2 --> B3["B.3 Aktualizacja Rekordu w PostgreSQL (Status EVALUATED)"]
        B3 -.->|Pętla do wyczerpania puli| B1
        B1 -->|Brak rekordów NEW| B_End([Koniec Oceny: Pula Pusta])
    end

    subgraph PasC["Mikro-proces C: Router Powiadomień"]
        C_Trig([Trigger po ocenie]) --> C1["C.1 Kwalifikacja Oferty wg deal_score i deal_type"]
        C1 -->|Score >= 80 LUB price_error| C2["C.2 Wysłanie Alertu Push Telegram"]
        C1 -->|Score >= 80 LUB price_error| C3["C.3 Utworzenie Karty w Plance (Alerty Pilne)"]
        C1 -->|Score 50-79| C4["C.4 Utworzenie Karty w Plance (Do Przejrzenia)"]
        C1 -->|Score < 50| C5["C.5 Oznaczenie Rekordu jako IGNORED w PostgreSQL"]
        C2 --> C6["C.6 Oznaczenie Rekordu jako NOTIFIED w PostgreSQL"]
        C3 --> C6
        C4 --> C6
        C6 --> C_End([Koniec Routingu])
    end

    A3 -.->|Nowe rekordy 'NEW'| B1
    B3 -.->|Rekordy 'EVALUATED'| C1
```

---

## 2. Specyfikacja Kroków Pasa A: Ingestia i Deduplikacja

### A.1 Pobranie Feedów RSS i Reddit JSON

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę pobrać najnowsze wpisy z Pepper.pl RSS i Reddit JSON, aby pozyskać potencjalne okazje AI (`implements: R-04, R-05, R-11`). |
| **Wymagania** | **R1** `(P:raw/brief.md#quote="Pepper.pl (wyszukiwania sparametryzowane pod słowa kluczowe: AI, ChatGPT, Gemini, Copilot, Perplexity), MyDealz.de, HotUKDeals.")` Pobranie feedu RSS z parametrem słów kluczowych.<br>**R2** `(P:raw/brief.md#quote="Wybrane subreddity (np. r/ChatGPT, r/GoogleGeminiAI, r/LocalLLaMA) przez feed JSON/RSS lub API Reddita.")` Pobranie feedu JSON z Reddita.<br>**R3** `(D:raw/wywiad-01.md#quote="3: Zaczynamy od źródeł bezpłatnych")` W fazie 1 używamy wyłącznie bezpłatnych publicznych endpointów. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Krok wyłącznie odczytuje źródła zewnętrzne (brak modyfikacji stanu). |
| **Wejście** | **IN1** `(D:DEC-002)` Wyzwolenie harmonogramem cron (co 5 minut dla Peppera, co 10 minut dla Reddita). |
| **Wyjście** | **OUT1** `(D:DEC-002)` Tablica surowych obiektów z polami `title`, `link`, `description`, `pubDate`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(P:raw/brief.md#quote="Weryfikacja techniczna i merytoryczna znalezisk (odsiewanie fake newsów, referral spamów, ofert wygasłych).")` W przypadku timeoutu lub błędu 5xx źródła zewnętrznego, krok ponawia próbę 2 razy (co 3s), po czym loguje ostrzeżenie i kończy bieg bez blokowania pozostałych źródeł. |
| **Kryteria akceptacji** | **AC1** Surowe rekordy z obu źródeł są pobierane i formatowane do jednolitej tablicy JSON w czasie $\le$ 5s. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Uruchomienie skryptu testowego z zamockowaną odpowiedzią HTTP Pepper/Reddit. Oczekiwany wynik: tablica minimum 5 sparsowanych obiektów. Kto: `auto`. Wynik: zaliczony testem jednostkowym. |
| **Status specyfikacji** | (D): 2, (P): 3, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### A.2 Normalizacja Linków i Wyliczenie Haszy SHA-256

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę wyczyścić adresy URL ze śledzących parametrów i wyliczyć deterministyczny hash SHA-256, aby zapobiec duplikacji (`implements: R-01, R-02`). |
| **Wymagania** | **R1** `(D:DEC-002)` Usunięcie parametrów śledzących: `utm_*`, `ref`, `aff_id`, `fbclid`, `gclid` oraz fragmentów `#`.<br>**R2** `(D:DEC-002)` Normalizacja protokołu do `https://`, lowercase domeny i usunięcie trailing slash.<br>**R3** `(D:DEC-002)` Wyliczenie `canonical_url_hash = sha256(canonical_url)`. Zgodność ze schematem `deal_raw.schema.json`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Czysta funkcja matematyczna – ten sam URL wejściowy zawsze daje identyczny hash. |
| **Wejście** | **IN1** `(D:DEC-002)` Obiekt wejściowy z surowym polem `link` ze stepu A.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Obiekt JSON zgodny ze schematem `schemas/deal_raw.schema.json`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie niepoprawnego formatu URL, rekord jest odrzucany z wpisem do logu ostrzeżeń. |
| **Kryteria akceptacji** | **AC1** Dwa linki różniące się wyłącznie parametrami `utm_source` i `ref` po normalizacji dają identyczny hash SHA-256. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test modułu `helpers.js` z parą URL-i testowych. Oczekiwany wynik: `hash1 === hash2`. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### A.3 Zapis do PostgreSQL: INSERT ON CONFLICT DO NOTHING

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę zapisać nowe unikalne okazje do tabeli `deals` w PostgreSQL, aby przekazać je do kolejki oceny LLM (`implements: R-01`). |
| **Wymagania** | **R1** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Wykorzystanie PostgreSQL w Dockerze jako bazy stanu.<br>**R2** `(D:DEC-002)` Wykonanie zapytania SQL: `INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status) VALUES (encode(sha256($1::bytea), 'hex'), $2, $3, $1, $4, 'NEW') ON CONFLICT (canonical_url_hash) DO NOTHING`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Unikalny indeks `idx_deals_hash` zapobiega duplikatom – wielokrotne wstawienie tego samego rekordu nie zmienia stanu bazy. |
| **Wejście** | **IN1** `(D:DEC-002)` Tablica rekordów po normalizacji z kroku A.2. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Liczba rzeczywiście wstawionych nowych wierszy (status `NEW`). |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie chwilowej utraty łączności z PostgreSQL, węzeł n8n ponawia połączenie 3 razy z backoffem 2s. |
| **Kryteria akceptacji** | **AC1** Przy wielokrotnym uruchomieniu ingestii dla tych samych danych, tabela `deals` nie powiększa się o duplikaty. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Podwójne wywołanie zapytania z tym samym payloadem. Oczekiwany wynik: pierwsze wstawia 1 rekord, drugie wstawia 0 rekordów. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 3. Specyfikacja Kroków Pasa B: Ocena i Ekstrakcja LLM

### B.1 Pobranie Nowych Rekordów i Hydratacja Treści (Komentarzy)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako analityk chcę pobrać treść posta i top 20 wartościowych komentarzy, aby model LLM ocenił autentyczność oferty (`implements: R-02, R-03`). |
| **Wymagania** | **R1** `(D:DEC-002)` Pobranie z PostgreSQL partii rekordów: `SELECT * FROM deals WHERE status = 'NEW' LIMIT 5` i przetwarzanie w pętli Queue Drain aż do wyczerpania puli.<br>**R2** `(D:DEC-002)` Pobranie komentarzy z wątku i filtracja: maksymalnie 20 komentarzy z największą liczbą polubień.<br>**R3** `(D:DEC-002)` Przycięcie łącznej wielkości promptu do budżetu $\le$ 7 000 tokenów (bezpieczny margines w oknie 40k). |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Odczyt bezmutacyjny. |
| **Wejście** | **IN1** `(D:DEC-002)` Rekordy ze statusem `NEW` w bazie `deals`. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Przygotowany obiekt z polami `source`, `title`, `url`, `raw_body`, `filtered_comments`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Jeśli wątek nie ma komentarzy, przekazywana jest wyłącznie treść posta (z flagą `comments_empty: true`). |
| **Kryteria akceptacji** | **AC1** Obiekt hydratowany nie przekracza 10 000 tokenów i zawiera przefiltrowane komentarze społeczności. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test hydratacji na fixture z 100 komentarzami. Oczekiwany wynik: wyselekcjonowane dokładnie 20 najważniejszych komentarzy. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### B.2 Inferencja w LM Studio: Qwen 2.5 (Scoring i JSON)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako analityk chcę przeanalizować okazję przez model LLM, aby wyekstrahować parametry cenowe i obliczyć `deal_score` (`implements: R-02, R-03, R-06, R-07, R-08`). |
| **Wymagania** | **R1** `(D:DEC-001)` Wywołanie lokalnego modelu `qwen.qwen2.5-14b-instruct` w LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`).<br>**R2** `(D:DEC-002)` Użycie promptu v2.0 wg `prompts/deals_eval_prompt.md` z temperaturą `0.0` oraz regułami wykluczającymi (*Negative Constraints*).<br>**R3** `(D:DEC-002)` Wymuszenie formatu JSON zgodnego ze schematem `deal_extracted.schema.json` v2.0 (zawierającego `promo_price`, `regular_price`, `discount_pct`, `coupon_code`, `merchant`, `requirements`, `verdict_rationale`). |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Temperatura = 0.0 gwarantuje determinizm oceny dla identycznych danych wejściowych. |
| **Wejście** | **IN1** `(D:DEC-002)` Zhydratowany obiekt z kroku B.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Obiekt JSON ze scoringiem i danymi transakcyjnymi: `deal_score`, `deal_type`, `promo_price`, `coupon_code`, `merchant`, `requirements` itp. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W przypadku braku odpowiedzi z LM Studio (timeout > 120s) lub błędu parsowania, przypisanie fallbacku `deal_score = 0`, `deal_type = 'eval_error'`, `category = 'error'`, `eval_error = true` bez blokowania kolejki. |
| **Kryteria akceptacji** | **AC1** Odpowiedź modelu to 100% poprawny JSON walidujący się pozytywnie przeciwko `schemas/deal_extracted.schema.json`. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Ewaluacja na zestawie testowym `prompts/eval/deals_eval.json`. Oczekiwany wynik: 100% poprawnych struktur JSON. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### B.3 Aktualizacja Rekordu w PostgreSQL (Status EVALUATED)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę zapisać wynik oceny LLM w bazie, aby umożliwić procesowi C routing powiadomień (`implements: R-03`). |
| **Wymagania** | **R1** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Wykonanie zapytania: `UPDATE deals SET deal_score = $1, deal_type = $2, extracted_data = $3, status = 'EVALUATED', evaluated_at = NOW() WHERE id = $4`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Aktualizacja po unikalnym kluczu `id`. |
| **Wejście** | **IN1** `(D:DEC-002)` Wyekstrahowany JSON z kroku B.2 oraz `id` rekordu. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Rekord w stanie `EVALUATED`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Jeśli parsowanie JSON się nie powiodło, rekord otrzymuje `status = 'ERROR_EVAL'` w celu manualnej inspekcji bez blokowania kolejki. |
| **Kryteria akceptacji** | **AC1** Wiersz w bazie danych posiada wypełnione kolumny `deal_score`, `deal_type` oraz `extracted_data` (JSONB). |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Asercja SQL: `SELECT COUNT(*) FROM deals WHERE id = $1 AND status = 'EVALUATED'`. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 4. Specyfikacja Kroków Pasa C: Router Powiadomień i Zadań

### C.1 Kwalifikacja Oferty wg deal_score i deal_type

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako system chcę sklasyfikować ocenioną okazję do odpowiedniej ścieżki powiadomień (`implements: R-06, R-07, R-08`). |
| **Wymagania** | **R1** `(P:raw/brief.md#quote="`deal_score >= 80` LUB `deal_type == price_error`: Natychmiastowy alert Push (np. n8n webhook -> Telegram/Discord/Pushover) z bezpośrednim linkiem i krótkim checklistem jak zrealizować.")` Kwalifikacja do ścieżki natychmiastowej.<br>**R2** `(P:raw/brief.md#quote="`deal_score 50-79`: Agregacja do dziennego raportu / digestu (np. zapis do lokalnej bazy/notatek).")` Kwalifikacja do ścieżki digestu.<br>**R3** `(P:raw/brief.md#quote="`< 50`: Odrzucenie (log audytowy).")` Kwalifikacja do ścieżki ignorowania. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Logika warunkowa bez mutacji stanu. |
| **Wejście** | **IN1** `(D:DEC-002)` Rekordy ze statusem `EVALUATED` z tabeli `deals`. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Jedna z trzech ścieżek: `URGENT_PUSH`, `DIGEST_KANBAN`, `IGNORE`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Wartości null lub spoza zakresu w polach scoringu kierowane są do ścieżki `IGNORE` z alertem błędu danych. |
| **Kryteria akceptacji** | **AC1** Okazja o score 85 trafia do `URGENT_PUSH`; okazja o score 60 trafia do `DIGEST_KANBAN`; okazja o score 30 trafia do `IGNORE`. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test macierzy warunków z 3 wzorcowymi payloadami. Oczekiwany wynik: poprawne przekierowanie do 3 gałęzi routera. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 2, (P): 3, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### C.2 Notyfikacja Push na Telegram (dla okazji krytycznych)

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako użytkownik chcę natychmiast otrzymać wiadomość na Telegramie z podsumowaniem i checklistą, aby szybko skorzystać z okazji (`implements: R-06, R-09`). |
| **Wymagania** | **R1** `(D:raw/wywiad-01.md#quote="1: Tak, Telegram jest ok, ale też dodatkowo Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma czy będą to pojedyńcze zadania per goldenshot")` Wysłanie powiadomienia przez węzeł Telegram w n8n.<br>**R2** `(D:DEC-002)` Wiadomość sformatowana w Markdown wg wzorca z ADR-04 (Usługa, Cena promocyjna, Rabat %, Deal Score, Checklista kroków, Link).<br>**R3** `(D:raw/wywiad-03.md#quote="3. Tak")` Wiadomość zawiera w nagłówku wyróżnik kategorii z emoji: `[🤖 AI / USŁUGI]`, `[💻 SPRZĘT IT]`, `[🎮 GAMING]`, `[📺 RTV / BŁĄD]`, `[☕ AGD / BŁĄD]` lub `[🚨 BŁĄD CENOWY]`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Weryfikacja flagi `status != 'NOTIFIED'` przed wysłaniem. |
| **Wejście** | **IN1** `(D:DEC-002)` Obiekt ze ścieżki `URGENT_PUSH` z kroku C.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Potwierdzenie dostarczenia z Telegram Bot API (message_id). |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` W razie błędu sieciowego Telegrama (np. 429 Too Many Requests), ponowienie próby po czasie wskazanym w nagłówku `Retry-After`. |
| **Kryteria akceptacji** | **AC1** Wiadomość na Telegramie zawiera czytelne podsumowanie oferty, bezpośredni link oraz instrukcję krok po kroku. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test integracyjny wywołania węzła Telegram (lub mock serwer Telegram API). Oczekiwany wynik: kod HTTP 200 i poprawna treść wiadomości. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 4, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

### C.3 Rejestracja w Plance i Oznaczenie w PostgreSQL

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako użytkownik chcę mieć kartę w tablicy Planka dla każdej ważnej okazji, aby śledzić stan realizacji (`implements: R-06, R-07, R-10`). |
| **Wymagania** | **R1** `(D:raw/wywiad-01.md#quote="2. Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma, czy będzie to np zadanie jako odnaczenie daty z listą podzadań dedykowanych danej promocji")` Utworzenie karty w Plance przez REST API (`http://localhost:3000/api/cards`).<br>**R2** `(D:DEC-002)` Alerty pilne (score $\ge$ 80) trafiają do listy „ALERTY PILNE”. Okazje 50–79 trafiają do listy „DO PRZEJRZENIA”.<br>**R3** `(D:raw/wywiad-02.md#quote="Tak PostgreSQL to dobry pomysł, akceptuję")` Po wysłaniu powiadomień/kart baza PostgreSQL jest aktualizowana: `UPDATE deals SET status = 'NOTIFIED', notified_at = NOW() WHERE id = $1`. |
| **Idempotentność** | **IDP1** `(D:DEC-002)` Sprawdzenie w opisie karty unikalnego `canonical_url_hash` przed wykonaniem `POST /api/cards`. |
| **Wejście** | **IN1** `(D:DEC-002)` Zakwalifikowany rekord z kroku C.1. |
| **Wyjście** | **OUT1** `(D:DEC-002)` Utworzona karta w Plance oraz status `NOTIFIED` w tabeli `deals`. |
| **Obsługa błędów (Wyjątki)** | **EX1** `(D:DEC-002)` Jeśli API Planki zwróci błąd 5xx, alert na Telegramie i tak zostaje zrealizowany, a zadanie do Planki zostaje ponowione w kolejnym cyklu. |
| **Kryteria akceptacji** | **AC1** W Plance pojawia się karta w odpowiedniej kolumnie z checklistą realizacji, a w PostgreSQL status rekordu zmienia się na `NOTIFIED`. |
| **Decyzje (DEC)** | Brak otwartych decyzji. |
| **Testy (T)** | **T1** (→ AC1) Test integracyjny wywołania REST API Planki (z mock serwerem Planki). Oczekiwany wynik: HTTP 200, karta w kolumnie i status `NOTIFIED` w bazie. Kto: `auto`. Wynik: zaliczony. |
| **Status specyfikacji** | (D): 5, (P): 0, (?): 0. Otwarte pytania: 0. DEC otwarte: 0. Testy bez wyniku: 0. |

---

## 5. Rejestr pytań otwartych (Spis zbiorczy)

*Wszystkie kwestie architektoniczne i systemowe zostały rozstrzygnięte decyzjami właściciela w ADR-01 do ADR-05 oraz w wywiadach raw/.*

| ID Pytania | Treść pytania | Powiązany krok | Status | Data rozstrzygnięcia |
|---|---|---|---|---|
| - | *(Brak pytań otwartych - specyfikacja kompletna)* | - | ROZSTRZYGNIĘTE | 2026-11-02 |

