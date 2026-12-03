---
id: "PROC-002-STEPS"
process_id: "proc_002_ai_newsletter"
type: "STEP_SPEC"
phase: "03_system"
title: "Specyfikacja Kroków Potoku: Newsletter Technologiczny AI"
version: "1.11.0"
created_at: "2026-11-04"
updated_at: "2026-11-05"
author: "system-analyst"
traceability:
  implements_requirements: ["R-01", "R-02", "R-03", "R-04", "R-05", "R-06", "R-07", "R-08"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01", "PROC-002-ADR-02", "PROC-002-ADR-03", "PROC-002-ADR-04", "PROC-002-ADR-05", "PROC-002-ADR-06", "PROC-002-ADR-07", "PROC-002-ADR-08", "PROC-002-ADR-09", "PROC-002-ADR-10", "PROC-002-ADR-11", "PROC-002-ADR-12"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Kroków Potoku: Newsletter Technologiczny AI

Niniejszy dokument precyzuje fizyczną dekompozycję kroków workflow w n8n oraz punktów końcowych portalu operatorskiego.
Struktura procesu podzielona jest na 3 pasy wykonawcze:
- **Pas A:** Dzienne Zbieranie i Preselekcja AI (Workflow A w n8n)
- **Pas B:** Kuracja Redakcyjna w Portalu Operatorskim (Tools Dashboard Hub API)
- **Pas C:** Tygodniowa Synteza i Dystrybucja (Workflow B w n8n)

---

## 1. Indeks kroków i diagram przepływu

### Indeks kroków

| ID (link) | Krok | Pas | Stan |
|---|---|---|---|
| [A.1](#a1) | Schedule Trigger (Wyzwalacz Harmonogramu) | A | Zatwierdzony |
| [A.2](#a2) | Fetch Feeds & Taxonomy (Pobranie Źródeł i Taksonomii z PostgreSQL) | A | Zatwierdzony |
| [A.3](#a3) | Read RSS & Filter Date (Pobranie i Filtr Daty) | A | Zatwierdzony |
| [A.4](#a4) | AI Scoring (Preselekcja Merytoryczna Qwen) | A | Zatwierdzony |
| [A.5](#a5) | Ingest to PostgreSQL (Atomowy Zapis i Deduplikacja) | A | Zatwierdzony |
| [B.1](#b1) | List Articles API | B | Zatwierdzony |
| [B.2](#b2) | Update Status API | B | Zatwierdzony |
| [B.3](#b3) | Generate Live Preview API | B | Zatwierdzony |
| [B.4](#b4) | Feeds & Taxonomy Management API | B | Zatwierdzony |
| [B.5](#b5) | Readiness & Early Dispatch API | B | Zatwierdzony |
| [B.6](#b6) | Filter Options & Search API | B | Zatwierdzony |
| [B.7](#b7) | Subscribers Management API | B | Zatwierdzony |
| [B.8](#b8) | Editions Archive API | B | Zatwierdzony |
| [B.9](#b9) | Feeds Healthcheck & Validation API | B | Zatwierdzony |
| [B.10](#b10) | Source Efficiency Analytics API | B | Zatwierdzony |
| [B.11](#b11) | Bulk Article Status API | B | Zatwierdzony |
| [C.1](#c1) | Trigger & Fetch Approved Articles | C | Zatwierdzony |
| [C.2](#c2) | AI Synthesis (Synteza Gemini) | C | Zatwierdzony |
| [C.3](#c3) | Render HTML Template | C | Zatwierdzony |
| [C.4](#c4) | Fetch Active Subscribers (PostgreSQL) | C | Zatwierdzony |
| [C.5](#c5) | Dispatch via Gmail API | C | Zatwierdzony |
| [C.6](#c6) | Mark Articles SENT in PostgreSQL | C | Zatwierdzony |

---

### Diagram Przepływu Kroków (PlantUML)

![Diagram 1](diagrams/newsletter_steps-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
top to bottom direction

package "Pas A: Dzienne Zbieranie (Workflow A)" {
  [A.1 Schedule Trigger (15:00)] --> [A.2 Fetch Feeds & Taxonomy] : start
  [A.2 Fetch Feeds & Taxonomy] --> [A.3 Read RSS & Filter Date] : lista RSS
  [A.3 Read RSS & Filter Date] --> [A.4 AI Scoring (Qwen 2.5 7B)] : nowe wpisy
  [A.4 AI Scoring (Qwen 2.5 7B)] --> [A.5 Ingest to PostgreSQL] : ocenione wpisy
}

package "Pas B: Kuracja Operatorska (Dashboard API)" {
  [Portal Operatorski UI] <--> [B.1 List Articles API] : lista artykułów
  [Portal Operatorski UI] <--> [B.2 Update Status API] : zmiana statusu
  [Portal Operatorski UI] --> [B.3 Generate Preview API] : podgląd HTML
  [Portal Operatorski UI] <--> [B.7 Subscribers API] : subskrybenci
  [Portal Operatorski UI] <--> [B.8 Editions Archive API] : archiwum wydań
  [Portal Operatorski UI] <--> [B.9 Feeds Healthcheck API] : status feedów
  [Portal Operatorski UI] <--> [B.10 Source Analytics API] : analityka źródeł
  [Portal Operatorski UI] <--> [B.11 Bulk Status API] : akcje masowe
}

package "Pas C: Tygodniowa Synteza (Workflow B)" {
  [C.1 Trigger & Fetch Approved] --> [C.2 AI Synthesis (Gemini)] : zatwierdzone
  [C.2 AI Synthesis (Gemini)] --> [C.3 Render HTML Template] : sekcje wydania
  [C.3 Render HTML Template] --> [C.4 Fetch Active Subscribers (PostgreSQL)] : gotowy HTML
  [C.4 Fetch Active Subscribers (PostgreSQL)] --> [C.5 Dispatch via Gmail API] : odbiorcy BCC
  [C.5 Dispatch via Gmail API] --> [C.6 Mark Articles SENT in PostgreSQL] : wysłano
}

database "PostgreSQL: newsletter_articles" as DB
database "PostgreSQL: newsletter_subscribers" as DBSUB

[A.5 Ingest to PostgreSQL] ..> DB : zapis
DB ..> [B.1 List Articles API] : odczyt
[B.2 Update Status API] ..> DB : aktualizacja
[B.7 Subscribers API] ..> DBSUB : zarządzanie
DBSUB ..> [C.4 Fetch Active Subscribers (PostgreSQL)] : pobranie BCC
DB ..> [C.1 Trigger & Fetch Approved] : pobranie
[C.6 Mark Articles SENT in PostgreSQL] ..> DB : aktualizacja SENT
@enduml
```

</details>

---

## 2. Specyfikacja Kroków: Pas A (Dzienne Zbieranie)

<a id="a1"></a>
### A.1 Schedule Trigger (Wyzwalacz Harmonogramu)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Uruchomienie dziennego procesu pobierania materiałów technologicznych. |
| **Wymagania R** | `(P:raw/brief.md#quote="1. [LOC] Tygodniowy newssletter  AI - zbieranie dzinne")` R-01 |
| **Wejście IN** | Czas systemowy n8n (Codziennie o godzinie 15:00). |
| **Wyjście OUT** | Zdarzenie wyzwalające przepływ: `{ "timestamp": ISO8601 }`. |
| **Wyjątki EX** | Brak. |
| **Kryteria AC** | **AC1**: Wyzwolenie następuje automatycznie w wyznaczonym oknie czasowym bez ingerencji człowieka. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="w n8n mam już definiowany proces do budowania newslettera technologicznego.")` Harmonogram dzienny zachowany z dotychczasowego workflow. |
| **Testy T** | `T-A1`: Test weryfikacyjny poprawności uruchomienia triggera w n8n. -> AC1 |

---

<a id="a2"></a>
### A.2 Fetch Feeds & Taxonomy (Pobranie Źródeł i Taksonomii z PostgreSQL)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobranie definicji aktywnych feedów RSS oraz taksonomii zainteresowań z bazy PostgreSQL. |
| **Wymagania R** | `(D:PROC-002-ADR-04)` R-02 |
| **Wejście IN** | Zapytanie SQL do tabel `newsletter_feeds` i `newsletter_categories`: `WHERE f.is_active = TRUE`. |
| **Wyjście OUT** | Tablica obiektów łączących feed z zainteresowaniami: `[ { "feed_url", "feed_name", "category", "interests" } ]`. |
| **Wyjątki EX** | Błąd bazy danych PostgreSQL -> zatrzymanie i alert w logach n8n. |
| **Kryteria AC** | **AC2**: Wszystkie aktywne feedy zostają powiązane z odpowiadającą im kategorią i zainteresowaniami bez zależności od zewnętrznych arkuszy Google Sheets. |
| **Decyzje DEC** | `(D:PROC-002-ADR-04)` Zastąpienie Google Sheets tabelami relacyjnymi PostgreSQL w kontenerze `deals-postgres`. |
| **Testy T** | `T-A2`: Walidacja poprawności złączenia obiektów feedów z mapą taksonomii z bazy PostgreSQL. -> AC2 |

---

<a id="a3"></a>
### A.3 Read RSS & Filter Date (Pobranie i Filtr Daty)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobranie najświeższych artykułów z feedów RSS i odrzucenie starszych niż 48h. |
| **Wymagania R** | `(P:raw/brief.md#quote="w n8n mam już definiowany proces do budowania newslettera technologicznego.")` R-01 |
| **Wejście IN** | Adres `feed_url` z węzła A.2. |
| **Wyjście OUT** | Znormalizowana lista wpisów młodszych niż 48h: `[ { "title", "content", "link", "date", "feed_name", "category", "interests" } ]`. |
| **Wyjątki EX** | Błąd parsowania pojedynczego RSS (np. timeout 404/500) -> pominięcie danego feeda bez przerywania całego potoku. |
| **Kryteria AC** | **AC3**: Żaden artykuł starszy niż 48 godzin od momentu uruchomienia nie trafia do dalszego przetwarzania. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="w n8n mam już definiowany proces do budowania newslettera technologicznego.")` Optymalizacja kosztowa i redukcja obciążenia AI. |
| **Testy T** | `T-A3`: Test filtrowania dat z payloadem zawierającym wpis sprzed 72h i 12h. -> AC3 |

---

<a id="a4"></a>
### A.4 AI Scoring (Preselekcja Merytoryczna Qwen)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Ocena merytoryczna artykułu w skali 1-10 przez lokalny model LLM w LM Studio. |
| **Wymagania R** | `(D:raw/brief.md#quote="zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy")` R-03, R-04 |
| **Wejście IN** | Obiekt artykułu z tytułem, treścią, kategorią i zainteresowaniami. |
| **Wyjście OUT** | Obiekt JSON: `{ "score": 1-10, "reasoning": "..." }` zgodny ze schematem `article_scored.schema.json`. |
| **Wyjątki EX** | Niedostępność LM Studio -> ponowienie (2 próby), fallback: `score = NULL`. |
| **Kryteria AC** | **AC4**: Odpowiedź modelu jest poprawnym JSON-em z całkowitą notą 1-10 oraz zwięzłym uzasadnieniem po polsku. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy")` Zastosowanie lokalnego modelu bez narzutu LangChain Agenta. |
| **Testy T** | `T-A4`: Weryfikacja Structured Outputs modelu na danych ze zbioru `scoring_golden_dataset.json`. -> AC4 |

---

<a id="a5"></a>
### A.5 Ingest to PostgreSQL (Atomowy Zapis i Deduplikacja)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Zapis ocenionego artykułu do tabeli PostgreSQL z atomowym odsiewem duplikatów URL. |
| **Wymagania R** | `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` R-05 |
| **Wejście IN** | Pełny rekord artykułu z przypisanym scoringiem i statusem kwalifikacji (`COLLECTED` lub `APPROVED` jeśli score $\ge$ 8). |
| **Wyjście OUT** | Wynik operacji bazodanowej (`INSERT 0 1` lub `INSERT 0 0` dla duplikatu). |
| **Wyjątki EX** | Błąd połączenia z PostgreSQL -> przerwanie i alert w logach. |
| **Kryteria AC** | **AC5**: Artykuł o istniejącym już adresie URL jest ignorowany bez błędu (`ON CONFLICT (link) DO NOTHING`). |
| **Decyzje DEC** | `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` Zastąpienie Qdrant relacyjną bazą PostgreSQL. |
| **Testy T** | `T-A5`: Test podwójnego wstawienia identycznego adresu URL. -> AC5 |

---

## 3. Specyfikacja Kroków: Pas B (Kuracja Operatorska w Hubie)

<a id="b1"></a>
### B.1 List Articles API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Zwrócenie listy zebranych artykułów do interfejsu operatorskiego z pełnym stronicowaniem (Pagination) i filtrowaniem SQL. |
| **Wymagania R** | `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-05, R-06 |
| **Wejście IN** | Zapytanie HTTP `GET /api/proc_002_ai_newsletter/articles?page=1&limit=50&status=...&min_score=...&feed=...&category=...&search=...&date_preset=...`. |
| **Wyjście OUT** | Obiekt JSON: `{ "items": [...], "total": N, "page": P, "limit": L, "total_pages": TP }` posortowany malejąco wg oceny i daty. |
| **Wyjątki EX** | Błąd bazy danych -> status HTTP 500 z komunikatem błędu. |
| **Kryteria AC** | **AC6**: API zwraca artykuły z możliwością filtrowania po statusie i kategorii.<br>**AC23**: API obsługuje stronicowanie po stronie bazy danych (`page`, `limit`, `offset`) zwracając łączną liczbę pasujących rekordów (`total`) oraz liczbę stron (`total_pages`), zapewniając dostęp do 100% bazy artykułów.<br>**AC24**: Interfejs kuracji prezentuje na karcie każdego artykułu pełne uzasadnienie oceny AI (`ai_reasoning`), estymowany czas czytania i liczbę słów, rozwijaną zajawkę treści (`content`) oraz narzędzia pomocnicze (kopiowanie linku, przejście do źródła). |
| **Decyzje DEC** | `(D:PROC-002-ADR-12)` Stronicowanie serwerowe z metadanymi paginacji. |
| **Testy T** | `T-B1`: Test pobrania listy artykułów przez endpoint HTTP. -> AC6<br>`T-B1b`: Test paginacji serwerowej i weryfikacja metadanych total oraz total_pages. -> AC23<br>`T-B1c`: Weryfikacja obecności pola ai_reasoning i content w zwracanych obiektach artykułów. -> AC24 |

---

<a id="b2"></a>
### B.2 Update Status API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Ręczna modyfikacja statusu artykułu (`APPROVED` / `REJECTED`) z poziomu UI. |
| **Wymagania R** | `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 |
| **Wejście IN** | Zapytanie HTTP `POST /api/proc_002_ai_newsletter/articles/:id/status` z ciałem `{ "status": "APPROVED" }`. |
| **Wyjście OUT** | Zaktualizowany rekord artykułu (HTTP 200 OK). |
| **Wyjątki EX** | Niepoprawny status lub brakujący rekord -> HTTP 400/404. |
| **Kryteria AC** | **AC7**: Status artykułu w bazie danych zostaje natychmiast zaktualizowany zgodnie z decyzją Redaktora. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="Ruszamy z Faza 1")` Obsługa akcji redaktora 1-klik w interfejsie. |
| **Testy T** | `T-B2`: Test zmiany statusu z `COLLECTED` na `APPROVED`. -> AC7 |

---

<a id="b3"></a>
### B.3 Generate Live Preview API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Wygenerowanie próbnego podglądu newslettera HTML przed wysyłką z opcjonalnym komentarzem redaktorskim. |
| **Wymagania R** | `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06, R-07 |
| **Wejście IN** | Zapytanie HTTP `GET /api/proc_002_ai_newsletter/preview?editorial_note=...` lub `POST /generate-preview`. |
| **Wyjście OUT** | Wyrenderowany kod HTML newslettera z wyróżnioną kartą komentarza redaktorskiego na samej górze. |
| **Wyjątki EX** | Mniej niż 3 zatwierdzone artykuły -> HTTP 422 z ostrzeżeniem o zbyt małej liczbie pozycji. |
| **Kryteria AC** | **AC8**: Podgląd prezentuje wygenerowany przez Gemini newsletter w docelowym układzie graficznym wraz z ewentualnym komentarzem autora. |
| **Decyzje DEC** | `(D:PROC-002-ADR-08)` Karta komentarza redaktorskiego renderowana powyżej sekcji podsumowania. |
| **Testy T** | `T-B3`: Weryfikacja odpowiedzi endpointu podglądu z poprawnym kodem HTML i blokiem notatki. -> AC8 |

---

<a id="b4"></a>
### B.4 Feeds & Taxonomy Management API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobieranie, dodawanie, przełączanie aktywności i edycja feedów oraz taksonomii zainteresowań. |
| **Wymagania R** | `(D:PROC-002-ADR-04)` R-02, R-06 |
| **Wejście IN** | `GET /categories`, `POST /categories`, `GET /feeds`, `POST /feeds`, `POST /feeds/:id/toggle`. |
| **Wyjście OUT** | Zaktualizowane obiekty kategorii i feedów w formacie JSON (HTTP 200 OK). |
| **Wyjątki EX** | Błędny format URL, duplikat feed_url -> HTTP 400 z komunikatem błędu. |
| **Kryteria AC** | **AC13**: Operator może dodawać, edytować zainteresowania oraz aktywować/deaktywować feedy bezpośrednio z portalu. |
| **Decyzje DEC** | `(D:PROC-002-ADR-04)` Pełna kontrola nad taksonomią bez edycji arkuszy zewnętrznych. |
| **Testy T** | `T-B4`: Test pobrania listy feedów i przełączenia `is_active`. -> AC13 |

---

<a id="b5"></a>
### B.5 Readiness & Early Dispatch API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Obliczanie wskaźnika gotowości wydania, generowanie alertów świeżości/dywersyfikacji oraz wyzwalanie wcześniejszej wysyłki. |
| **Wymagania R** | `(D:PROC-002-ADR-05)` R-04, R-06 |
| **Wejście IN** | `GET /api/proc_002_ai_newsletter/readiness`, `POST /api/proc_002_ai_newsletter/actions/dispatch`. |
| **Wyjście OUT** | JSON: `{ approved_count, percentage, is_ready, aging_warning, dominant_feed_warning, date_span_label }`. |
| **Wyjątki EX** | Błąd bazy danych lub niedostępność n8n webhooka -> HTTP 500. |
| **Kryteria AC** | **AC14**: System informuje o dacie najstarszego materiału, zbalansowaniu źródeł oraz umożliwia 1-klik wysyłkę wydania śródtygodniowego. |
| **Decyzje DEC** | `(D:PROC-002-ADR-05)` Rekomendacja wcześniejszej wysyłki w oparciu o masę krytyczną ($\ge 12$) i min. 3 źródła. |
| **Testy T** | `T-B5`: Test odpowiedzi kalkulatora gotowości oraz triggera wcześniejszej wysyłki. -> AC14 |

---

<a id="b6"></a>
### B.6 Filter Options & Search API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Zasilanie dynamicznych selektorów wyszukiwania unikalnymi źródłami i kategoriami. |
| **Wymagania R** | `(D:PROC-002-ADR-03)` R-06 |
| **Wejście IN** | `GET /api/proc_002_ai_newsletter/filter-options`. |
| **Wyjście OUT** | JSON: `{ feeds: string[], categories: string[] }`. |
| **Wyjątki EX** | Brak. |
| **Kryteria AC** | **AC15**: Zwracane opcje filtrów odzwierciedlają aktualny stan artykułów w bazie PostgreSQL. |
| **Decyzje DEC** | `(D:PROC-002-ADR-03)` Dynamiczne opcje filtrów na frontendzie. |
| **Testy T** | `T-B6`: Weryfikacja unikalności i sortowania alfabetycznego listy filtrów. -> AC15 |

---

<a id="b7"></a>
### B.7 Subscribers Management API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobieranie, dodawanie, przełączanie aktywności i usuwanie odbiorców newslettera (BCC). |
| **Wymagania R** | `(D:PROC-002-ADR-06)` R-06, R-08 |
| **Wejście IN** | `GET /subscribers`, `POST /subscribers`, `POST /subscribers/:id/toggle`, `POST /subscribers/:id/delete`. |
| **Wyjście OUT** | Lista subskrybentów lub potwierdzenie operacji w formacie JSON (HTTP 200 OK). |
| **Wyjątki EX** | Błędny format e-mail, duplikat adresu -> HTTP 400 z komunikatem błędu. |
| **Kryteria AC** | **AC16**: Operator może dodawać nowych subskrybentów, wyłączać ich bez kasowania oraz trwale usuwać z bazy. |
| **Decyzje DEC** | `(D:PROC-002-ADR-06)` Relacyjna tabela `newsletter_subscribers` zamiast statycznych list w n8n. |
| **Testy T** | `T-B7`: Test API pobrania subskrybentów i przełączenia flagi aktywności. -> AC16 |

---

<a id="b8"></a>
### B.8 Editions Archive API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Przeglądanie historii wydań newslettera, inspekcja wygenerowanego HTML oraz pobieranie plików archiwalnych. |
| **Wymagania R** | `(D:PROC-002-ADR-07)` R-05, R-06 |
| **Wejście IN** | `GET /editions`, `GET /editions/:id`, `GET /editions/:id/download`. |
| **Wyjście OUT** | Lista wydań z metadanymi, pełny obiekt wydania z `html_body` lub strumień pliku `.html`. |
| **Wyjątki EX** | Nieistniejące ID wydania -> HTTP 404 z komunikatem błędu. |
| **Kryteria AC** | **AC19**: Operator może przeglądać listę historycznych numerów, wyświetlić dowolne wydanie w bezpiecznym modalu i pobrać je jako plik `.html`. |
| **Decyzje DEC** | `(D:PROC-002-ADR-07)` Dwuetapowe ładowanie historii i serwowanie pliku przez nagłówek attachment. |
| **Testy T** | `T-B8`: Weryfikacja pobrania listy wydań, pojedynczego wydania oraz poprawnego nagłówka Content-Disposition. -> AC19 |

---

<a id="b9"></a>
### B.9 Feeds Healthcheck & Validation API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Walidacja dostępności, kodu odpowiedzi HTTP, czasu reakcji i integralności formatu XML/RSS monitorowanych feedów. |
| **Wymagania R** | `(D:PROC-002-ADR-09)` R-02, R-06 |
| **Wejście IN** | `POST /feeds/:id/test` (pojedynczy kanał) lub `POST /feeds/test-all` (wszystkie aktywne kanały). |
| **Wyjście OUT** | Obiekt diagnostyczny ze statusem HTTP, czasem odpowiedzi (ms), informacją o poprawności XML oraz ewentualnym błędem; utrwalenie w tabeli `newsletter_feeds`. |
| **Wyjątki EX** | Timeout połączenia (>8s) lub błąd sieciowy -> rejestracja `http_status = 0`, zapamiętanie komunikatu w `last_error` i status ostrzeżenia. |
| **Kryteria AC** | **AC20**: Operator może wywołać test pojedynczego feeda lub masowy healthcheck wszystkich źródeł, uzyskując natychmiastową informację o kodzie odpowiedzi HTTP, czasie reakcji serwera i strukturze danych z zapisem w PostgreSQL. |
| **Decyzje DEC** | `(D:PROC-002-ADR-09)` Wykorzystanie natywnego fetch z timeoutem 8s i nagłówkiem User-Agent oraz persystencja w kolumnach telemetrycznych. |
| **Testy T** | `T-B9`: Test API weryfikacji dostępności feeda RSS i aktualizacji rekordu w tabeli newsletter_feeds. -> AC20 |

---

<a id="b10"></a>
### B.10 Source Efficiency Analytics API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Agregacja statystyk konwersji i jakości merytorycznej per feed RSS (liczba zebranych artykułów, zatwierdzone, odrzucone, % akceptacji, średnia ocena). |
| **Wymagania R** | `(D:PROC-002-ADR-10)` R-02, R-06 |
| **Wejście IN** | `GET /analytics/sources`. |
| **Wyjście OUT** | Tablica metryk per feed oraz zagregowane KPI portalu (globalny acceptance rate, feed lider jakości, feed o najwyższym szumie). |
| **Wyjątki EX** | Błąd bazy PostgreSQL -> HTTP 500 z komunikatem błędu. |
| **Kryteria AC** | **AC21**: System zwraca wyliczony wskaźnik akceptacji (Acceptance Rate), liczbę zatwierdzonych i odrzuconych wpisów oraz średnią ocenę merytoryczną dla każdego feeda, umożliwiając operatorowi optymalizację doboru źródeł. |
| **Decyzje DEC** | `(D:PROC-002-ADR-10)` Agregacja SQL w PostgreSQL w czasie rzeczywistym z wyliczeniem wskaźnika konwersji. |
| **Testy T** | `T-B10`: Weryfikacja endpointu analityki źródeł i poprawności kalkulacji acceptance rate. -> AC21 |

---

<a id="b11"></a>
### B.11 Bulk Article Status API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Masowa zmiana statusu grupy zaznaczonych artykułów (np. masowe zatwierdzenie, masowe odrzucenie). |
| **Wymagania R** | `(D:PROC-002-ADR-11)` R-06 |
| **Wejście IN** | `POST /articles/bulk-status` z ciałem JSON: `{ "ids": [1, 2, ...], "status": "APPROVED" | "REJECTED" | "COLLECTED" }`. |
| **Wyjście OUT** | `{ "success": true, "updated_count": N, "ids": [1, 2, ...], "status": "APPROVED" }`. |
| **Wyjątki EX** | Pusta tablica IDs lub niepoprawny status -> HTTP 400; błąd SQL -> HTTP 500. |
| **Kryteria AC** | **AC22**: Operator może zaznaczyć wiele artykułów w panelu HITL i wykonać atomową, masową zmianę statusu (Approve/Reject/Reset) jednym żądaniem API z natychmiastowym odświeżeniem wskaźnika gotowości i statystyk. |
| **Decyzje DEC** | `(D:PROC-002-ADR-11)` Atomowa aktualizacja w PostgreSQL przy użyciu `WHERE id = ANY($2::int[])`. |
| **Testy T** | `T-B11`: Test masowej modyfikacji statusu artykułów i weryfikacja liczby zaktualizowanych rekordów w bazie. -> AC22 |

---

## 4. Specyfikacja Kroków: Pas C (Tygodniowa Synteza i Dystrybucja)

<a id="c1"></a>
### C.1 Trigger & Fetch Approved Articles
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobranie zatwierdzonych artykułów kwalifikujących się do bieżącego wydania. |
| **Wymagania R** | `(P:raw/brief.md#quote="2. Tygodniowy newssletter  AI - wysyłka")` R-01, R-07 |
| **Wejście IN** | Zapytanie SQL: `WHERE status = 'APPROVED' AND sent_at IS NULL ORDER BY relevance_score DESC LIMIT 40`. |
| **Wyjście OUT** | Zbiór rekordów spełniających warunek różnorodności (min. 3 różne źródła). |
| **Wyjątki EX** | Brak zatwierdzonych artykułów -> zakończenie przebiegu z komunikatem o braku wydania. |
| **Kryteria AC** | **AC9**: Pobrane zostają wyłącznie artykuły zatwierdzone, które nie były wysłane w poprzednich numerach. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` Selekcja oparta o indeksy PostgreSQL zamiast Qdrant scroll. |
| **Testy T** | `T-C1`: Test zapytania SQL wykluczającego rekordy z `sent_at IS NOT NULL`. -> AC9 |

---

<a id="c2"></a>
### C.2 AI Synthesis (Synteza Gemini)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Opracowanie ustrukturyzowanej treści newslettera (20 artykułów + wstęp + zakończenie). |
| **Wymagania R** | `(P:raw/brief.md#quote="Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła).")` R-07 |
| **Wejście IN** | Sformatowany kontekst artykułów przygotowany w węźle pre-processingowym. |
| **Wyjście OUT** | Tekst Markdown ściśle sformatowany wg sekcji specyfikacji promptu `PROC-002-PROMPT-02`. |
| **Wyjątki EX** | Błąd API Gemini -> ponowienie (2 próby). |
| **Kryteria AC** | **AC10**: Odpowiedź zawiera sekcje wstępu, ustrukturyzowane karty artykułów oraz podsumowanie tygodnia. |
| **Decyzje DEC** | `(D:raw/brief.md#quote="2. Tygodniowy newssletter  AI - wysyłka")` Użycie modelu Gemini z zachowaniem wytycznych dywersyfikacji źródeł. |
| **Testy T** | `T-C2`: Walidacja występowania wymaganych sekcji Markdown w wyjściu modelu. -> AC10 |

---

<a id="c3"></a>
### C.3 Render HTML Template
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Transformacja Markdown do responsywnego, stylizowanego szablonu wiadomości e-mail z opcjonalnym blokiem komentarza redaktora. |
| **Wymagania R** | `(P:raw/brief.md#quote="Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła).")` R-07 |
| **Wejście IN** | Tekst Markdown z węzła C.2 oraz `editorial_note` z webhooka wejściowego. |
| **Wyjście OUT** | Kompletny dokument HTML wiadomości e-mail z blokiem «Słowo od Redaktora» oraz tematem zawierającym bieżącą datę. |
| **Wyjątki EX** | Błąd parsowania -> zastosowanie awaryjnego formatowania bazowego. |
| **Kryteria AC** | **AC11**: Wygenerowany kod HTML jest zgodny ze standardami klientów pocztowych (tabelaryczny layout inline CSS) i zawiera blok notatki, jeśli została zdefiniowana. |
| **Decyzje DEC** | `(D:PROC-002-ADR-08)` Estetyczny, wyróżniony blok autora na samej górze szablonu e-mail. |
| **Testy T** | `T-C3`: Test walidacji poprawności znaczników HTML w wyjściu węzła. -> AC11 |

---

<a id="c4"></a>
### C.4 Fetch Active Subscribers (PostgreSQL)
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Pobranie aktualnej listy aktywnych adresów e-mail subskrybentów oraz ich liczby. |
| **Wymagania R** | `(D:PROC-002-ADR-06)` R-08 |
| **Wejście IN** | Zapytanie SQL: `SELECT string_agg(email, ', ') as bcc_list, count(*)::int as recipient_count FROM newsletter_subscribers WHERE is_active = TRUE;`. |
| **Wyjście OUT** | Obiekt z polami: `{ "bcc_list": "email1, email2, ...", "recipient_count": N }`. |
| **Wyjątki EX** | Błąd bazy danych PostgreSQL -> zatrzymanie potoku przed wysyłką. |
| **Kryteria AC** | **AC17**: Do listy BCC trafiają wyłącznie subskrybenci posiadający znacznik `is_active = TRUE`. |
| **Decyzje DEC** | `(D:PROC-002-ADR-06)` Dynamiczne odpytanie bazy w trakcie potoku wysyłkowego. |
| **Testy T** | `T-C4a`: Weryfikacja agregacji adresów e-mail do ciągu BCC i wyliczenia recipient_count. -> AC17 |

---

<a id="c5"></a>
### C.5 Dispatch via Gmail API
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Fizyczna wysyłka newslettera e-mail do subskrybentów za pośrednictwem Gmail API. |
| **Wymagania R** | `(P:raw/brief.md#quote="Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów.")` R-08 |
| **Wejście IN** | `htmlEmail`, `subject`, `sendTo` (Redaktor) oraz dynamiczna lista `bccList` z kroku C.4. |
| **Wyjście OUT** | Identyfikator wysłanej wiadomości z Gmail API (`messageId`). |
| **Wyjątki EX** | Błąd autoryzacji lub limitu Gmail -> błąd krytyczny i zatrzymanie potoku. |
| **Kryteria AC** | **AC12**: Wiadomość zostaje pomyślnie wysłana za pośrednictwem Gmail z dynamiczną listą BCC (lub bez BCC w trybie testowym). |
| **Decyzje DEC** | `(D:raw/brief.md#quote="Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów.")` Zachowanie mechanizmu wysyłki z węzła Gmail. |
| **Testy T** | `T-C4`: Test integracyjny wysyłki w trybie testowym na pojedynczy adres Redaktora. -> AC12 |

---

<a id="c6"></a>
### C.6 Mark Articles SENT in PostgreSQL
| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Oznaczenie wysłanych artykułów i rejestracja wydania w bazie danych z rzeczywistą liczbą odbiorców oraz komentarzem redaktorskim. |
| **Wymagania R** | `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` R-05, R-08 |
| **Wejście IN** | Lista identyfikatorów wysłanych artykułów oraz parametry wydania (`recipient_count`, `editorial_note`). |
| **Wyjście OUT** | Zaktualizowane rekordy z `status = 'SENT'` i `sent_at = NOW()` oraz nowy wiersz w `newsletter_editions` z treścią notatki. |
| **Wyjątki EX** | Błąd bazy -> ostrzeżenie w logach audytowych. |
| **Kryteria AC** | **AC18**: Wysłane artykuły otrzymują status SENT, a wydanie rejestruje dokładną liczbę aktywnych subskrybentów oraz treść komentarza redaktora. |
| **Decyzje DEC** | `(D:PROC-002-ADR-08)` Zapewnienie pełnej historii cyklu życia materiałów i precyzyjnych metryk dystrybucji. |
| **Testy T** | `T-C5`: Weryfikacja bazy danych po operacji aktualizacji statusu i zapisu wydania. -> AC18 |

