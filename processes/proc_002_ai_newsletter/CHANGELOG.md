# Changelog: AI Newsletter Hub (`proc_002_ai_newsletter`)

Wszystkie istotne zmiany w tym procesie są dokumentowane w tym pliku zgodnie ze standardem [Keep a Changelog](https://keepachangelog.com/).

## [1.11.0] - 2026-11-05

### Added
- **Wizualizacja Oceny Merytorycznej AI, Treści i Narzędzi w Kartach Artykułów (BL-10):**
  - Wyświetlanie dedykowanego bloku oceny AI (`🤖 Ocena merytoryczna AI (Qwen 2.5)`) bazującego na polu `art.ai_reasoning` z kolorystycznym wyróżnieniem (zielony dla $\ge 8$, bursztynowy dla $\ge 6$).
  - Wizualizacja wyczyszczonej zajawki treści artykułu (`cleanSummary(art.content || art.summary)`) wraz z estymowanym czasem czytania (`getReadingTime`) i liczbą słów (`getWordCount`).
  - Interaktywny przełącznik rozwijania/zwijania pełnego tekstu artykułu bezpośrednio na karcie (`toggleExpandArticle`).
  - Narzędzia pomocnicze w stopce każdej karty: szybkie kopiowanie odnośnika do schowka (`copyArticleLink`) z powiadomieniem toast oraz bezpośredni odnośnik do strony źródłowej.
  - Wyświetlanie precyzyjnej daty i godziny publikacji (`formatDateTime`).
- **Uodpornienie Potoku Zbierania w n8n (Workflow A):**
  - Rozwiązanie problemu zakleszczania pętli (`SplitInBatches`) przy pustych feedach (dodano węzeł `If Has Articles` i znacznik `_skip: true`).
  - Bezpieczna serializacja `JSON.stringify(...)` w wywołaniu LM Studio oraz obsługa znaczników kodu markdown w odpowiedzi Qwena.
  - Dodanie węzła `Webhook Collect` (`/webhook/newsletter-collect`) oraz endpointu REST `POST /api/proc_002_ai_newsletter/actions/ingest` w Dashboard Hubie.
  - Rozszerzenie testów o `TEST 9` w `04_development/test_pipeline.ps1`.

---

## [1.10.0] - 2026-11-04

### Added
- **Stronicowanie i Pełna Filtracja Serwerowa Artykułów / Server-side Pagination & Filtering (BL-09):**
  - Rozszerzenie endpointu REST `GET /api/proc_002_ai_newsletter/articles` w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js`:
    - Zapytanie `COUNT(*)` z uwzględnieniem aktywnych kryteriów filtrów (`status`, `min_score`, `feed`, `category`, `search`, `date_preset`),
    - Parametry stronicowania `page` (domyślnie 1) oraz `limit` (domyślnie 50, maksymalnie 500) z klauzulami PostgreSQL `LIMIT $limit OFFSET $offset`,
    - Nowa struktura odpowiedzi JSON `{ items: [...], total, page, limit, total_pages }` z zachowaniem pełnej wstecznej kompatybilności.
  - Interfejs w panelu operatorskim (`tools/dashboard/modules/proc_002_ai_newsletter/public/index.html`):
    - Dwa paski nawigacji stronicowania (górny i dolny) z przyciskami *Pierwsza*, *Poprzednia*, numerami stron z oknem sąsiedztwa i wielokropkami, *Następna*, *Ostatnia*,
    - Selektor liczby pozycji na stronę (25, 50, 100, 200),
    - Precyzyjny licznik wyników wyszukiwania `Wyniki: X (strona Y z Z)` bazujący na wartości `total` z serwera,
    - Migracja z filtrowania tablicy w pamięci przeglądarki do bezpośrednich asynchronicznych zapytań serwerowych w PostgreSQL.
  - Nowa decyzja architektoniczna `02_architecture/adr-12-stronicowanie-i-filtracja-serwerowa-artykulow.md`.
  - Aktualizacja kroku `B.1 List Articles API` w `03_system/steps/newsletter_steps.md` (`AC23` -> `T-B1b`).
  - Rozszerzenie potoku testowego o `TEST 8` w `04_development/test_pipeline.ps1`.

---

## [1.9.0] - 2026-11-04

### Added
- **Akcje Masowe w Kuracji Artykułów / Bulk Actions (BL-05):**
  - Nowy endpoint REST `POST /api/proc_002_ai_newsletter/articles/bulk-status` w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js` wykonujący atomową aktualizację statusów (`APPROVED`, `REJECTED`, `COLLECTED`) w PostgreSQL dla tablicy identyfikatorów (`WHERE id = ANY($2)`).
  - Checkboxy wielokrotnego wyboru na kartach artykułów z dynamicznym podświetleniem zaznaczonych pozycji w widoku kuracji HITL.
  - Pasek sterowania selekcją w nagłówku listy z opcją *Zaznacz wszystkie widoczne na liście* zsynchronizowany z bieżącymi filtrami.
  - Pływający dolny pasek akcji masowych (Floating Action Bar) z animacją, licznikiem wybranych elementów oraz przyciskami *Zatwierdź (N)*, *Odrzuć (N)*, *Do nowych* i szybkim odznaczaniem.
  - Automatyczne odświeżanie licznika gotowości wydania, statystyk nagłówka oraz analityki źródeł po wykonaniu operacji masowej.
  - Nowa decyzja architektoniczna `02_architecture/adr-11-akcje-masowe-w-kuracji-bulk-actions.md`.
  - Nowy krok `B.11 Bulk Article Status API` w `03_system/steps/newsletter_steps.md` (`AC22` -> `T-B11`).
  - Rozszerzenie potoku testowego o `TEST 7` w `04_development/test_pipeline.ps1`.

---

## [1.8.0] - 2026-11-04

### Added
- **Analityka Efektywności Źródeł / Source Efficiency (BL-07):**
  - Nowy endpoint REST `GET /api/proc_002_ai_newsletter/analytics/sources` w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js` wykonujący w czasie rzeczywistym analityczne zapytanie SQL łączące feedy z artykułami.
  - Wyliczanie kluczowych wskaźników jakości i rentowności:
    - Całkowita liczba zebranych artykułów per feed, zatwierdzone (`APPROVED` + `SENT`), odrzucone (`REJECTED`), oczekujące,
    - Wskaźnik akceptacji (`acceptance_rate`), średnia ocena merytoryczna AI oraz liczba publikacji top-tier ($\ge 9$),
    - Klasyfikacja efektywności: *Wysoka efektywność* (zielony), *Umiarkowana* (bursztynowy), *Niski ROI / Szum* (różowy/czerwony) oraz *Zbyt mało danych* (szary).
  - Wskaźniki syntetyczne puli: globalna średnia akceptacji, lider merytoryczny (*MIT Technology Review* – 92% akceptacji) oraz źródło generujące najwyższy szum informacyjny (*Engadget* – 7% akceptacji, 144 odrzuconych).
  - Nowa sekcja w panelu operatorskim (*⚙️ Źródła, Taksonomia & Odbiorcy*): karty metryk KPI, interaktywna tabela efektywności źródeł z kolorystycznymi paskami postępu akceptacji i przyciskiem odświeżania statystyk.
  - Nowa decyzja architektoniczna `02_architecture/adr-10-analityka-efektywnosci-zrodel.md`.
  - Nowy krok `B.10 Source Efficiency Analytics API` w `03_system/steps/newsletter_steps.md` (`AC21` -> `T-B10`).
  - Rozszerzenie testu weryfikacyjnego o `TEST 6` w `04_development/test_pipeline.ps1`.

---

## [1.7.0] - 2026-11-04

### Added
- **Walidator Dostępności Feedów RSS / Healthcheck (BL-06):**
  - Rozszerzenie schematu bazy danych PostgreSQL `newsletter_feeds` o kolumny telemetryczne: `http_status INTEGER` oraz `response_time_ms INTEGER`.
  - Endpointy REST w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js`:
    - `POST /api/proc_002_ai_newsletter/feeds/:id/test` – diagnostyka pojedynczego źródła z pomiarem czasu odpowiedzi i walidacją formatu XML,
    - `POST /api/proc_002_ai_newsletter/feeds/test-all` – równoległy audyt dostępności wszystkich skonfigurowanych kanałów (`Promise.allSettled`).
  - Silnik diagnostyczny w oparciu o natywny `fetch` (Node.js 20) z `AbortSignal.timeout(8000)`, User-Agent bot newslettera oraz wykrywaniem znaczników RSS/Atom/XML.
  - Interfejs w zakładce *⚙️ Źródła, Taksonomia & Odbiorcy*:
    - Przycisk zbiorczego testu `🩺 Sprawdź Dostępność Wszystkich (Healthcheck)` z animowanym wskaźnikiem ładowania,
    - Kolumna *Kondycja / Status* prezentująca kody HTTP (`200 OK`, `404`, `500` lub błąd sieci) wraz z czasem w ms i znacznikiem czasu ostatniego testu,
    - Akcja `🩺 Test` w każdym wierszu tabeli do pojedynczej diagnostyki feeda.
  - Nowa decyzja architektoniczna `02_architecture/adr-09-walidator-dostepnosci-feedow-rss.md`.
  - Nowy krok `B.9 Feeds Healthcheck & Validation API` w specyfikacji `03_system/steps/newsletter_steps.md` z powiązaniem `AC20` -> `T-B9`.
  - Nowy test integracyjny `TEST 5: Weryfikacja Healthcheck API (BL-06: T-B9)` w `04_development/test_pipeline.ps1`.

---

## [1.6.0] - 2026-11-04

### Added
- **Komentarz Redaktorski / Editorial Note (BL-04):**
  - Nowa kolumna `editorial_note TEXT` w tabeli `newsletter_editions` w PostgreSQL rejestrująca wprowadzony komentarz redaktorski przy każdym wydaniu.
  - Pole edycyjne komentarza redaktora w zakładce *⚡ Live Preview HTML* portalu operatorskiego z licznikiem znaków, obsługą skrótu klawiszowego `Ctrl + Enter` (natychmiastowe odświeżenie podglądu) oraz przyciskiem czyszczenia.
  - Generowanie karty wstępu redakcyjnego (*✍️ Słowo od Redaktora • Grzegorz Majewski*) z dynamicznym formatowaniem akapitów (`\n\n` -> `<p>`) i stylizacją dopasowaną do szablonu newslettera.
  - Przekazywanie `editorial_note` przez parametr POST/query w endpointach `/api/proc_002_ai_newsletter/preview` i `/actions/dispatch` oraz do n8n webhooka.
  - Wzbogacenie węzłów Workflow B (`Render Email HTML` i `Mark Articles SENT`) o obsługę `editorial_note` i zapis do bazy danych.
  - Nowa decyzja architektoniczna `02_architecture/adr-08-komentarz-redaktorski-editorial-note.md`.
  - Aktualizacja specyfikacji kroków w `03_system/steps/newsletter_steps.md` (kroki B.3, C.3, C.6 z powiązaniem AC11 -> T-B3, T-C3, T-C6).

---

## [1.5.0] - 2026-11-04

### Added
- **Archiwum Wydań Historycznych w UI (BL-03):**
  - Nowy widok i zakładka *🗄️ Archiwum Wydań* w panelu operatorskim.
  - Tabela archiwalnych numerów prezentująca ID wydania, temat, datę wysyłki, liczbę tematów oraz liczbę odbiorców BCC.
  - Modal inspekcji z pełnym podglądem wygenerowanego kodu HTML w odizolowanym elemencie `iframe`.
  - Możliwość natychmiastowego pobrania archiwalnego wydania jako pliku `.html` z nagłówkiem `Content-Disposition: attachment`.
  - Nowe endpointy REST w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js`:
    - `GET /api/proc_002_ai_newsletter/editions` (lekka lista metadanych)
    - `GET /api/proc_002_ai_newsletter/editions/:id` (pełna treść wydania z `html_body`)
    - `GET /api/proc_002_ai_newsletter/editions/:id/download` (bezpośrednie pobranie pliku HTML)
  - Nowa decyzja architektoniczna `02_architecture/adr-07-archiwum-wydan-w-dashboard-hub.md`.
  - Specyfikacja kroku `B.8 Editions Archive API` w `03_system/steps/newsletter_steps.md` z powiązaniem kryterium `AC19` i testu `T-B8`.

---

## [1.4.0] - 2026-11-04

### Changed
- **Refaktoryzacja Frontendu na Deklaratywny Alpine.js (Opcja 3):**
  - Całkowite zastąpienie imperatywnego kodu Vanilla JS (`document.getElementById`, ręczne sklejanie ciągów HTML) komponentem reaktywnym `newsletterApp` w oparciu o **Alpine.js (CDN)**.
  - Kod widoku `index.html` zredukowany o ponad 35% przy zachowaniu 100% funkcji biznesowych, stylistyki Tailwind CSS Dark Theme i architektury wtyczkowej.
  - Płynne, deklaratywne filtry artykułów w czasie rzeczywistym (`x-model`, pętle `<template x-for>`, warunki `<template x-if>`, dyrektywy `:class` i `@click`).
  - Zaktualizowano regułę repozytorium `.agent/rules/operator-dashboard-standard.md` wprowadzającą Alpine.js (CDN) jako oficjalny standard paneli operatorskich w Hubie.
  - Zrefaktoryzowano centralny portal Tools Dashboard Hub (`tools/dashboard/core/`) na Alpine.js.

---

## [1.3.0] - 2026-11-04

### Added
- **Dynamiczne Zarządzanie Subskrybentami (BL-02):**
  - Tabela relacyjna `newsletter_subscribers (id, email, name, is_active, created_at)` w PostgreSQL z początkowym zasiewem 6 stałych odbiorców.
  - Zakładka operatorska *⚙️ Źródła, Taksonomia & Odbiorcy* wzbogacona o sekcję zarządzania odbiorcami (tabela adresatów, toggle aktywności jednym klikiem, formularz dodawania nowego odbiorcy, trwałe usuwanie).
  - Wskaźnik KPI w nagłówku portalu: `Odbiorcy: X/Y` prezentujący liczbę aktywnych subskrybentów w relacji do wszystkich zarejestrowanych.
  - Endpointy REST w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js`:
    - `GET /api/proc_002_ai_newsletter/subscribers`
    - `POST /api/proc_002_ai_newsletter/subscribers`
    - `POST /api/proc_002_ai_newsletter/subscribers/:id/toggle`
    - `POST /api/proc_002_ai_newsletter/subscribers/:id/delete`
  - Węzeł `Fetch Active Subscribers` (PostgreSQL) w Workflow B (`5NgeVb6zC0Bko9mj`) dynamicznie agregujący maile z `is_active = TRUE` do parametru `bccList` węzła Gmail, eliminując zahardkodowane adresy.
  - Precyzyjne rejestrowanie `recipient_count` w tabeli `newsletter_editions` w oparciu o liczbę faktycznie aktywnych subskrybentów pobraną z bazy.
  - Nowa decyzja architektoniczna `02_architecture/adr-06-zarzadzanie-subskrybentami-w-postgresql.md`.
  - Aktualizacja specyfikacji kroków systemowych `03_system/steps/newsletter_steps.md` (kroki B.7, C.4, C.5, C.6 z powiązaniem AC16, AC17, AC18 -> T-B7, T-C4a, T-C5).

---

## [1.2.0] - 2026-11-04

### Added
- **Inteligentny Wskaźnik Gotowości Wydania (Early Dispatch Alert - Filar A):**
  - Endpoint `GET /api/proc_002_ai_newsletter/readiness` wyliczający w czasie rzeczywistym masę krytyczną zatwierdzonych artykułów, dywersyfikację źródeł, bufor cooldown (min. 48h) oraz procent gotowości (0-100%).
  - Nowy widżet w nagłówku kuracji HITL z dynamicznym paskiem postępu, zakresem dat zgromadzonych materiałów (`date_span_label`) i strukturą źródeł w puli.
  - **Alert Ryzyka Przedawnienia (Aging Warning):** Ostrzeżenie, gdy najstarsze artykuły w puli mają $\ge 4$–$5$ dni.
  - **Kontroler Równowagi Źródeł (Source Diversity / Cap Warning):** Ostrzeżenie o dominacji pojedynczego feeda powyżej limitu 40% (zgodnie z ograniczeniami syntezy Gemini).
  - Przycisk szybkiej akcji `🚀 Wyślij Wydanie Śródtygodniowe` (`dispatchEarlyNewsletter()`).
- **Wyszukiwarka i Zaawansowane Filtrowanie:**
  - Wyszukiwarka artykułów po tytule (z debouncingiem 250ms i przyciskiem `✕` resetu).
  - Rozwijany selektor filtrowania po dacie publikacji (`24h`, `3d`, `7d`, `14d`, `30d`, `Wszystkie`).
  - Rozwijane selektory unikalnych źródeł i kategorii zasilane z dedykowanego endpointu `GET /api/proc_002_ai_newsletter/filter-options`.
- **Rejestr Zadań Rozwojowych (`BACKLOG.md`):**
  - Sformalizowanie kolejki inicjatyw rozwojowych (`BL-01` do `BL-08`).

### Changed
- **UX Kuracji HITL (Kontekstowe Akcje per Status):**
  - Wyeliminowano mylący przycisk „Zatwierdź” przy artykułach znajdujących się w zakładce `Zatwierdzone`.
  - Wprowadzono jednoznaczne plakietki stanu (`✓ ZATWIERDZONE (DO WYSYŁKI)`, `⏳ NOWE (DO WERYFIKACJI)`, `✕ ODRZUCONE`, `📬 WYSŁANE`) oraz dedykowane akcje kontekstowe (np. `Odrzuć`, `Cofnij do nowych`, `Przywróć`).
- **Sanityzacja Danych i Bezpieczeństwo Treści:**
  - Dodano funkcje `escapeHtml()` oraz `cleanSummary()` filtrujące surowe znaczniki HTML (np. `<link>`, `<script>`, tagi szablonów Jekyll `{{ ... }}`), eliminując błędy sieciowe (np. nieistniejące arkusze stylów) oraz ryzyko XSS.

---

## [1.1.0] - 2026-11-04

### Added
- **Eliminacja Google Sheets i Pełna Autonomia Bazy PostgreSQL:**
  - Nowe tabele relacyjne: `newsletter_categories` (kategorie i prompt interests) oraz `newsletter_feeds` (feed_name, feed_url, category_id, is_active).
  - Nowa zakładka *Źródła & Taksonomia* w panelu operatorskim z formularzem dodawania feedów, przełącznikiem aktywności (toggle on/off) oraz edytorem zainteresowań AI.
  - Endpointy API: `GET/POST /categories`, `GET/POST /feeds`, `POST /feeds/:id/toggle`, `POST /feeds/:id/delete`.
- **Pełna Migracja Danych Historycznych z Qdrant:**
  - Wyeksportowanie i zdeduplikowanie 2 627 chunków z kolekcji `ai_news_loc` do 1 489 unikalnych artykułów w tabeli `newsletter_articles`.

### Changed
- **Workflow A (Zbieranie):** Zastąpiono odczyt z Google Sheets jednym wydajnym węzłem SQL PostgreSQL pobierającym aktywne źródła z przypisaną taksonomią.

---

## [1.0.0] - 2026-11-04

### Added
- **Faza 01 (Analiza Biznesowa):**
  - Kompletny dokument HLD (`01_business/hld.md`) z 8 wymaganiami biznesowymi `R-01` do `R-08`.
  - Weryfikacja dowodowa `(P)` i decyzji Właściciela `(D)` oparta na cytatach z `raw/brief.md`.
  - Raport formalnego review `01_business/review.md` zatwierdzony przez Właściciela w `APPROVALS.md`.
- **Faza 02 (Architektura):**
  - `ADR-01`: Pełna migracja magazynu stanu z Qdrant do PostgreSQL (`newsletter_articles`, `newsletter_editions`) z atomową deduplikacją URL (`ON CONFLICT (link) DO NOTHING`).
  - `ADR-02`: Dwuetapowa architektura modeli AI: lokalny Qwen 2.5 7B w LM Studio (dzienny pre-scoring) + Google Gemini (tygodniowa synteza wydania).
  - `ADR-03`: Moduł operatorski Human-in-the-Loop w Tools Dashboard Hub zgodny z `operator-dashboard-standard.md`.
  - Raport formalnego review `02_architecture/review.md` zatwierdzony przez Właściciela w `APPROVALS.md`.
- **Faza 03 (Analiza Systemowa):**
  - Specyfikacja 13 kroków potoku (`03_system/steps/newsletter_steps.md`) z pełnym pokryciem zasady `AC -> T` dla 3 pasów wykonawczych (Pas A: zbieranie, Pas B: dashboard API, Pas C: synteza i wysyłka).
  - Schematy JSON Schema: `article_scored.schema.json`, `article_db.schema.json`.
  - Specyfikacje promptów: `article_scoring_prompt.md`, `newsletter_synthesis_prompt.md` oraz golden dataset ewaluacyjny `scoring_golden_dataset.json`.
  - Raport formalnego review `03_system/review.md` zatwierdzony przez Właściciela w `APPROVALS.md`.
- **Faza 04 (Development i Wdrożenie):**
  - Utworzenie i wdrożenie tabel PostgreSQL (`init_db.sql`) w kontenerze `deals-postgres`.
  - Zbudowanie modułu operatorskiego w `tools/dashboard/modules/proc_002_ai_newsletter/`:
    - `manifest.json`: rejestracja w Dashboard Hubie,
    - `routes.js`: 6 endpointów API (statystyki, filtrowanie, zmiana statusu, edycja, podgląd na żywo, dispatch),
    - `public/index.html`: responsywny widok Tailwind Dark Theme z kuracją HITL i Live Preview HTML.
  - Zaktualizowanie i sanityzacja workflowów n8n:
    - `workflow_a_collect.json`: usunięcie Qdrant/embeddingów, dodanie filtra wieku RSS (< 48h), bezpośredni zapis Postgres.
    - `workflow_b_dispatch.json`: pobieranie z PostgreSQL, webhook ręcznej wysyłki, aktualizacja `sent_at = NOW()`.
  - Zsynchronizowanie obu zaktualizowanych workflowów bezpośrednio z serwerem n8n przez API GitOps.
  - Zestaw testów automatycznych `test_pipeline.ps1` (100% PASS).

