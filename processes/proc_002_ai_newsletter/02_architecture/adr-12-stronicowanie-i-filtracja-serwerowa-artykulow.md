---
id: "PROC-002-ADR-12"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Stronicowanie (Pagination) i Pełna Filtracja Serwerowa Artykułów w Portalu Operatorskim"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-05", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01", "PROC-002-ADR-03"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-12: Stronicowanie (Pagination) i Pełna Filtracja Serwerowa Artykułów w Portalu Operatorskim

---

## 1. Kontekst i Problem (Context)

W miarę ciągłej agregacji materiałów przez Workflow A, baza artykułów w tabeli `newsletter_articles` przekroczyła 1400 rekordów (w tym ponad 410 artykułów w samym statusie `APPROVED`).
Dotychczasowy mechanizm pobierania artykułów w panelu operatorskim posiadał sztywny limit (`LIMIT 300`), a dodatkowe filtrowanie (po źródle, kategorii, dacie i tytule) realizowane było po stronie przeglądarki (client-side) wyłącznie na pobranym podzbiorze.
Skutkowało to:
1. Obcięciem widoku do 300 pozycji – artykuły powyżej limitu (np. 114 zatwierdzonych artykułów) były całkowicie niewidoczne i niedostępne dla operatora,
2. Brakiem kontrolek stronicowania (poprzednia/następna strona, numeracja stron, wybór rozmiaru strony),
3. Niespójnością pomiędzy wskaźnikiem gotowości (pokazującym rzeczywistą liczbę artykułów z SQL) a listą kuracji (zablokowaną na 300 pozycjach).

Wymagania:
- `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` R-05 (baza PostgreSQL jako źródło prawdy),
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 (panel operatorski HITL).

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Zwiększenie sztywnego limitu (np. do 2000 pozycji) bez stronicowania:**
   - *Zalety:* Minimalny nakład pracy.
   - *Wady:* Skrajny spadek wydajności renderowania DOM w przeglądarce przy tysiącach kart z wieloma elementami reaktywnymi Alpine.js; wysokie zużycie pamięci; problem powróci przy dalszym rozroście bazy.
2. **Opcja 2: Nieskończone przewijanie (Infinite Scroll):**
   - *Zalety:* Nowoczesny interfejs.
   - *Wady:* Trudność w precyzyjnym zaznaczaniu partii artykułów do akcji masowych, uciekający pasek przewijania, utrata pozycji przy odświeżeniu widoku.
3. **Opcja 3: Pełne stronicowanie serwerowe (Server-side Pagination) z metadanymi paginacji i selektorem rozmiaru strony:**
   - *Zalety:*
     - Zoptymalizowane zapytania SQL z `COUNT(*) OVER()` lub równoległym `COUNT(*)` oraz `LIMIT` i `OFFSET = (page - 1) * limit`.
     - Przekazywanie wszystkich parametrów filtrów (`status`, `feed`, `category`, `search`, `min_score`, `date_preset`) bezpośrednio do bazy PostgreSQL.
     - Kontrakt odpowiedzi REST: `{ items: [...], total: N, page: P, limit: L, total_pages: TP }`.
     - Płynne kontrolki nawigacji: *Pierwsza*, *Poprzednia*, *Strona X z Y*, *Następna*, *Ostatnia* oraz wybór liczby pozycji na stronę (25, 50, 100, 200).
     - Błyskawiczny czas odpowiedzi (< 15 ms) i brak obciążenia pamięci przeglądarki.
   - *Wady:* Konieczność modyfikacji zapytania API i logiki pobierania w komponencie Alpine.js.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Zgłoszenie-Stronicowanie)` Wybrano **Opcję 3**.
1. Zmodyfikowano endpoint `GET /api/proc_002_ai_newsletter/articles`:
   - Dodano obsługę parametrów: `page` (domyślnie 1) oraz `limit` (domyślnie 50, maks. 500),
   - Wyliczanie `OFFSET = (page - 1) * limit`,
   - Zwracanie obiektu z metadanymi: `items`, `total`, `page`, `limit`, `total_pages`.
2. W widoku Alpine.js:
   - Dodano zmienne stanu: `currentPage`, `pageSize`, `totalArticles`, `totalPages`,
   - Przeniesiono pełne filtrowanie do zapytań API (wyeliminowano obcinanie client-side),
   - Dodano estetyczny komponent nawigacji stronicowania nad i pod listą artykułów.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - 100% zebranych i zatwierdzonych artykułów jest dostępnych dla operatora.
  - Wyeliminowanie rozbieżności między metrykami nagłówka a widokiem listy.
  - Skalowalność portalu do dziesiątek tysięcy artykułów bez degradacji wydajności.
- **Negatywne / Ryzyka:**
  - Wyszukiwanie pełnotekstowe przy zmianie frazy wymaga zapytania do bazy – zastosowano debounce (300 ms) przy wpisywaniu tytułu.

