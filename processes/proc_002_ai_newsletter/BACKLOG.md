# Rejestr Zadań Rozwojowych (Backlog): proc_002_ai_newsletter

Rejestr inicjatyw optymalizacyjnych i nowych funkcjonalności dla procesu **AI Newsletter Hub** oraz modułu operatorskiego.

---

## ✅ Zrealizowane

### BL-01: Filar A – Inteligentny Wskaźnik Gotowości Wydania (Readiness Gauge & Early Dispatch Alert)
- **Status:** UKOŃCZONE (v1.2.0)
- **Wdrożone elementy:**
  - Endpoint `/api/proc_002_ai_newsletter/readiness` wyliczający masę krytyczną, cooldown, procent gotowości oraz strukturę źródeł i zakres dat materiałów.
  - Pasek postępu i alert w Dashboardzie z bezpośrednim przyciskiem wyzwolenia wydania śródtygodniowego (`dispatchEarlyNewsletter()`).
  - **Alert Świeżości Materiałów (Aging Warning):** Ostrzeżenie, gdy najstarsze artykuły w puli mają $\ge 4$–$5$ dni.
  - **Kontroler Równowagi Źródeł (Source Diversity / Cap Warning):** Ostrzeżenie, gdy pojedynczy feed przekracza 40% puli, zapobiegając monotonii wydania.

### BL-02: Zarządzanie Subskrybentami z Poziomu Dashboardu
- **Status:** UKOŃCZONE (v1.3.0)
- **Wdrożone elementy:**
  - Tabela w PostgreSQL: `newsletter_subscribers (id, email, name, is_active, created_at)` z migracją początkową 6 odbiorców.
  - Sekcja zarządzania odbiorcami w zakładce *⚙️ Źródła, Taksonomia & Odbiorcy* (formularz dodawania, toggle aktywności, trwałe usuwanie, licznik w nagłówku).
  - Endpointy REST: `GET/POST /api/proc_002_ai_newsletter/subscribers`, toggle oraz delete.
  - Węzeł `Fetch Active Subscribers` (PostgreSQL) w Workflow B (`workflow_b_dispatch.json`) pobierający dynamicznie aktywną listę BCC przed wysyłką Gmail i przekazujący precyzyjny `recipient_count` do zapisu wydania.

### BL-03: Archiwum Wydań (Historia Newsletterów w UI)
- **Status:** UKOŃCZONE (v1.5.0)
- **Wdrożone elementy:**
  - Nowa zakładka *🗄️ Archiwum Wydań* w panelu operatorskim z tabelą wydań zarejestrowanych w `newsletter_editions`.
  - Endpointy REST w `routes.js`: `GET /api/proc_002_ai_newsletter/editions` (lekka lista metadanych) oraz `GET /api/proc_002_ai_newsletter/editions/:id` (pełna treść wydania).
  - Modal inspekcji wydania w piaskownicy `iframe` z podglądem wygenerowanego kodu HTML i metadanych.
  - Bezpośrednie pobieranie pliku `.html` z dedykowanego endpointu `GET /api/proc_002_ai_newsletter/editions/:id/download` z nagłówkiem `Content-Disposition: attachment`.
  - Nowa decyzja architektoniczna `02_architecture/adr-07-archiwum-wydan-w-dashboard-hub.md` oraz specyfikacja kroku `B.8 Editions Archive API` w `03_system/steps/newsletter_steps.md`.

### BL-04: Komentarz Redaktorski (Editorial Note)
- **Status:** UKOŃCZONE (v1.6.0)
- **Wdrożone elementy:**
  - Kolumna `editorial_note TEXT` w tabeli `newsletter_editions` w PostgreSQL.
  - Edytor komentarza redaktorskiego w zakładce *✨ Live Preview HTML* w panelu operatorskim (natychmiastowe odświeżenie podglądu z notatką, skrót Ctrl+Enter, czyszczenie pola).
  - Dynamiczny, wyróżniony blok graficzny «✍️ Słowo od Redaktora • Grzegorz Majewski» w szablonie e-mail (`Render Email HTML`).
  - Przekazywanie notatki do webhooka dystrybucyjnego w n8n (`/webhook/newsletter-dispatch`) oraz utrwalanie treści notatki w tabeli `newsletter_editions`.
  - Nowa decyzja architektoniczna `02_architecture/adr-08-komentarz-redaktorski-editorial-note.md` oraz aktualizacja specyfikacji kroków `B.3`, `C.3`, `C.6`.

### BL-05: Akcje Masowe w Kuracji (Bulk Actions)
- **Status:** UKOŃCZONE (v1.9.0)
- **Wdrożone elementy:**
  - Endpoint REST w `routes.js`: `POST /api/proc_002_ai_newsletter/articles/bulk-status` obsługujący atomową aktualizację statusu (`APPROVED`, `REJECTED`, `COLLECTED`) dla tablicy identyfikatorów za pomocą pojedynczego zapytania SQL `WHERE id = ANY($2)`.
  - Checkboxy wielokrotnego wyboru na kartach artykułów zintegrowane ze stanem reaktywnym Alpine.js (`selectedArticleIds`).
  - Przełącznik *Zaznacz wszystkie widoczne na liście* w pasku filtrowania z automatyczną detekcją stanu zaznaczenia wszystkich aktualnie odfiltrowanych pozycji.
  - Pływający dolny pasek akcji masowych (Floating Action Bar) z animacją wejścia, licznikiem zaznaczonych pozycji, akcjami masowego zatwierdzenia, odrzucenia, cofnięcia oraz natychmiastowego odznaczenia.
  - Automatyczne synchroniczne przeliczanie wskaźników gotowości wydania, statystyk nagłówka oraz analityki konwersji po każdej operacji masowej.
  - Nowa decyzja architektoniczna `02_architecture/adr-11-akcje-masowe-w-kuracji-bulk-actions.md`, krok `B.11 Bulk Article Status API` w `03_system/steps/newsletter_steps.md` (`AC22` -> `T-B11`) oraz test integracyjny `TEST 7` w `04_development/test_pipeline.ps1`.

### BL-09: Stronicowanie i Pełna Filtracja Serwerowa Artykułów (Pagination)
- **Status:** UKOŃCZONE (v1.10.0)
- **Wdrożone elementy:**
  - Rozwiązanie problemu sztywnego limitu 300 artykułów uniemożliwiającego przeglądanie pełnej bazy materiałów (np. 414+ zatwierdzonych artykułów).
  - Endpoint REST w `routes.js`: `GET /api/proc_002_ai_newsletter/articles` wzbogacony o synchroniczne zapytanie `COUNT(*)` z uwzględnieniem aktywnych filtrów (`status`, `min_score`, `feed`, `category`, `search`, `date_preset`), stronicowanie z parametrami `page` i `limit` oraz klauzulami `LIMIT $limit OFFSET $offset`. Zwraca `{ items: [...], total, page, limit, total_pages }`.
  - Reaktywne kontrolki paginacji w Alpine.js (`index.html`) zintegrowane na górze i dole listy artykułów: nawigacja do pierwszej/ostatniej strony, przyciski poprzednia/następna, dynamiczne numery stron z oknem sąsiedztwa i wielokropkami oraz wybór rozmiaru strony (25, 50, 100, 200).
  - Przeniesienie filtracji z pamięci przeglądarki na poziom zapytań SQL w PostgreSQL.
  - Nowa decyzja architektoniczna `02_architecture/adr-12-stronicowanie-i-filtracja-serwerowa-artykulow.md`, specyfikacja kroku `B.1 List Articles API` (`AC23` -> `T-B1b`) oraz test weryfikacyjny `TEST 8` w `04_development/test_pipeline.ps1`.

### BL-10: Wizualizacja Oceny Merytorycznej AI, Treści i Narzędzi w Kartach Artykułów
- **Status:** UKOŃCZONE (v1.11.0)
- **Wdrożone elementy:**
  - Wyeliminowanie błędu mapowania nazw właściwości w Alpine.js (`art.summary` -> `art.content`, `art.relevance_reason` -> `art.ai_reasoning`), przez który oceny i fragmenty artykułów były dotąd ukryte.
  - Wyróżniony blok uzasadnienia merytorycznego AI (`🤖 Ocena merytoryczna AI (Qwen 2.5)`) z dynamicznym dopasowaniem koloru ramki do oceny (zielony dla not $\ge 8$, bursztynowy dla $\ge 6$).
  - Wyświetlanie oczyszczonej ze znaczników HTML zajawki artykułu wraz z metrykami: szacowany czas czytania (`getReadingTime`) i liczba słów (`getWordCount`).
  - Przełącznik rozwijania pełnej treści artykułu bez opuszczania dashboardu (`toggleExpandArticle`).
  - Szybkie akcje pomocnicze w stopce: kopiowanie odnośnika do schowka z powiadomieniem toast oraz bezpośredni odnośnik do artykułu źródłowego.
  - Precyzyjne znaczniki czasu publikacji wraz z godziną (`formatDateTime`).
  - Uodpornienie n8n Workflow A przed zakleszczaniem pętli i obsługa `POST /actions/ingest`.

### BL-06: Walidator Dostępności Feedów RSS (Healthcheck)
- **Status:** UKOŃCZONE (v1.7.0)
- **Wdrożone elementy:**
  - Rozszerzenie schematu tabeli `newsletter_feeds` w PostgreSQL o kolumny telemetryczne: `http_status INTEGER`, `response_time_ms INTEGER`.
  - Endpointy REST w `routes.js`: `POST /api/proc_002_ai_newsletter/feeds/:id/test` (diagnostyka pojedynczego feeda) oraz `POST /api/proc_002_ai_newsletter/feeds/test-all` (równoległy audyt wszystkich feedów z wykorzystaniem `Promise.allSettled`).
  - Silnik walidacji bazujący na natywnym `fetch` (Node.js 20) z `AbortSignal.timeout(8000)`, nagłówkiem User-Agent, weryfikacją kodu HTTP, pomiarem czasu odpowiedzi i walidacją znaczników XML/RSS/Atom.
  - Interfejs w zakładce *⚙️ Źródła, Taksonomia & Odbiorcy*: przycisk zbiorczy `🩺 Sprawdź Dostępność Wszystkich (Healthcheck)` z animacją ładowania, nowa kolumna *Kondycja / Status* prezentująca kody HTTP (np. 200 OK, 404, błąd sieci) wraz z czasem w ms i datą ostatniego testu, oraz akcja `🩺 Test` dla każdego wiersza.
  - Nowa decyzja architektoniczna `02_architecture/adr-09-walidator-dostepnosci-feedow-rss.md`, specyfikacja kroku `B.9 Feeds Healthcheck & Validation API` w `03_system/steps/newsletter_steps.md` z powiązaniem `AC20` -> `T-B9`, oraz rozszerzenie testu w `04_development/test_pipeline.ps1`.

### BL-07: Analityka Efektywności Źródeł (Source Efficiency)
- **Status:** UKOŃCZONE (v1.8.0)
- **Wdrożone elementy:**
  - Endpoint REST w `routes.js`: `GET /api/proc_002_ai_newsletter/analytics/sources` wykonujący zoptymalizowane zapytanie SQL na `newsletter_feeds`, `newsletter_categories` i `newsletter_articles` (`COUNT`, `FILTER`, `AVG`).
  - Wyliczanie kluczowych wskaźników konwersji i ROI: całkowita liczba zebranych artykułów, zatwierdzone (`APPROVED` + `SENT`), odrzucone (`REJECTED`), oczekujące, wskaźnik akceptacji (`acceptance_rate` %), średnia nota merytoryczna AI oraz przypisanie etykiety rentowności (*Wysoka efektywność*, *Umiarkowana*, *Niski ROI / Szum*, *Zbyt mało danych*).
  - Wyliczanie wskaźników zagregowanych puli: średnia globalna akceptacja, lider jakości merytorycznej oraz źródło generujące najwyższy szum informacyjny.
  - Interfejs w panelu operatorskim (*⚙️ Źródła, Taksonomia & Odbiorcy*): widgety KPI podsumowania, przycisk natychmiastowego przeliczenia, tabela efektywności źródeł z kolorystycznymi paskami postępu akceptacji i etykietami.
  - Nowa decyzja architektoniczna `02_architecture/adr-10-analityka-efektywnosci-zrodel.md`, krok `B.10 Source Efficiency Analytics API` w `03_system/steps/newsletter_steps.md` (`AC21` -> `T-B10`) oraz nowy test w `04_development/test_pipeline.ps1`.

---

## 📋 Do realizacji (Kolejka Zadań)

### BL-08: Filar B – Proaktywny Bot Powiadomień (Telegram / Push / Email)
- **Priorytet:** Średni
- **Uzasadnienie:** Automatyczny alert do Grzegorza po zakończeniu zbierania dziennego w n8n, jeśli wskaźnik gotowości osiągnie 100%.
- **Zakres:**
  - Dodatkowy krok w Workflow 1 sprawdzający próg gotowości i wysyłający bezpośrednie powiadomienie z linkiem do Dashboardu.

