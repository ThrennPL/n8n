# Proces: AI Newsletter Hub (`proc_002_ai_newsletter`)

Zautomatyzowany potok agregacji, preselekcji i dystrybucji cotygodniowego newslettera technologicznego z kuracją redakcyjną (Human-in-the-Loop) w portalu operatorskim.

---

## 1. Architektura Rozwiązania

```text
[PostgreSQL: newsletter_feeds & taxonomy]
       |
       v
  [RSS Reader] -> [Filtr Daty 48h] -> [LM Studio: Qwen 2.5 7B]
                                             |
                                             v
                                   [PostgreSQL: newsletter_articles]
                                             ^
                                             |
[Tools Dashboard Hub (:8080)] <--------------+ (Kuracja HITL, Wskaźnik Gotowości, Live Preview)
       |
       v (Zatwierdzone Score >= 8)
[Google Gemini API] (Synteza 20 newsów)
       |
       v
[Gmail Service API] (Wysyłka do subskrybentów BCC)
       |
       v
[UPDATE sent_at = NOW() & INSERT newsletter_editions]
```

---

## 2. Główne Komponenty

1. **Workflow A (Zbieranie i Preselekcja w n8n):**
   - ID w n8n: `woufKEDSzl5H4bXI`
   - Harmonogram: Codziennie o 15:00
   - Źródła i Taksonomia: Relacyjna baza PostgreSQL (`newsletter_feeds`, `newsletter_categories`)
   - Model AI: `qwen2.5-7b-instruct-1m` w LM Studio (koszt 0 PLN)
   - Zapis: PostgreSQL z atomową deduplikacją (`ON CONFLICT (link) DO NOTHING`)
2. **Workflow B (Synteza i Dystrybucja w n8n):**
   - ID w n8n: `5NgeVb6zC0Bko9mj`
   - Harmonogram: Co tydzień lub na żądanie przez Webhook `/webhook/newsletter-dispatch` (bądź przycisk w Dashboardzie)
   - Model AI: Google Gemini (synteza do 20 pozycji, min. 3 źródła, max 40% z jednego feeda)
   - Wysyłka: Gmail OAuth2
3. **Portal Operatorski (Tools Dashboard Hub):**
   - Adres URL: [http://localhost:8080/modules/proc_002_ai_newsletter/](http://localhost:8080/modules/proc_002_ai_newsletter/)
   - Funkcjonalności:
     - **Wskaźnik Gotowości Wydania:** Dynamiczny pasek postępu, alerty o ryzyku przedawnienia (aging) i równowadze źródeł (diversity), przycisk natychmiastowej wysyłki śródtygodniowej,
     - **Kuracja HITL:** Filtry po statusach, wyszukiwarka w tytule, filtry po dacie publikacji, źródle i kategorii, akcje masowe (Bulk Actions) oraz pełne stronicowanie serwerowe (Pagination z wyborem 25–200 artykułów na stronę),
     - **Live Preview HTML:** Generowanie podglądu wydania na żywo w bezpiecznej ramce wraz z opcjonalnym komentarzem redaktorskim (Editorial Note),
     - **Archiwum Wydań Historycznych:** Przeglądanie wygenerowanych i wysłanych numerów, inspekcja w modalu iframe i pobieranie plików `.html`,
     - **Zarządzanie Źródłami, Taksonomią i Odbiorcami:** Dodawanie feedów, przełączanie aktywności, diagnostyka łączności RSS (Healthcheck), analityka efektywności źródeł (Source Efficiency & Acceptance Rate), edycja zainteresowań promptu Qwen oraz pełne zarządzanie subskrybentami BCC (dodawanie, usuwanie, toggle aktywności).

---

## 3. Dokumentacja SDLC w Repozytorium

- **Rejestr Zadań Rozwojowych:** [BACKLOG.md](BACKLOG.md)
- **Historia Zmian:** [CHANGELOG.md](CHANGELOG.md)
- **Faza 1 (Biznes):** [01_business/hld.md](01_business/hld.md) (Wymagania R-01 do R-08)
- **Faza 2 (Architektura):**
  - [ADR-01: Migracja do PostgreSQL (Eliminacja Qdrant)](02_architecture/adr-01-magazyn-stanu-postgresql-eliminacja-qdrant.md)
  - [ADR-02: Dwuetapowa Architektura AI (Qwen + Gemini)](02_architecture/adr-02-dwuetapowa-architektura-ai-routing-modeli.md)
  - [ADR-03: Moduł Operatorski w Tools Dashboard Hub](02_architecture/adr-03-modul-operatorski-dashboard-hub-hitl.md)
  - [ADR-04: Migracja Konfiguracji Źródeł z Google Sheets do PostgreSQL](02_architecture/adr-04-migracja-konfiguracji-google-sheets-do-postgresql.md)
  - [ADR-05: Inteligentny Wskaźnik Gotowości i Alerty Wcześniejszej Wysyłki](02_architecture/adr-05-inteligentny-alert-gotowosci-wydania.md)
  - [ADR-06: Dynamiczne Zarządzanie Subskrybentami w PostgreSQL](02_architecture/adr-06-zarzadzanie-subskrybentami-w-postgresql.md)
  - [ADR-07: Archiwum Wydań Historycznych w Dashboard Hub](02_architecture/adr-07-archiwum-wydan-w-dashboard-hub.md)
  - [ADR-08: Komentarz Redaktorski (Editorial Note)](02_architecture/adr-08-komentarz-redaktorski-editorial-note.md)
  - [ADR-09: Walidator Dostępności Feedów RSS (Healthcheck)](02_architecture/adr-09-walidator-dostepnosci-feedow-rss.md)
  - [ADR-10: Analityka Efektywności Źródeł (Source Efficiency)](02_architecture/adr-10-analityka-efektywnosci-zrodel.md)
  - [ADR-11: Akcje Masowe w Kuracji Artykułów (Bulk Actions)](02_architecture/adr-11-akcje-masowe-w-kuracji-bulk-actions.md)
  - [ADR-12: Stronicowanie i Pełna Filtracja Serwerowa Artykułów](02_architecture/adr-12-stronicowanie-i-filtracja-serwerowa-artykulow.md)
- **Faza 3 (System):**
  - [Specyfikacja Kroków (AC -> T)](03_system/steps/newsletter_steps.md)
  - [Schematy JSON Schema](03_system/schemas/)
  - [Prompty AI i Zestaw Ewaluacyjny](03_system/prompts/)
- **Faza 4 (Development):**
  - Schemat SQL: [04_development/init_db.sql](04_development/init_db.sql)
  - Workflow A: [04_development/workflow_a_collect.json](04_development/workflow_a_collect.json)
  - Workflow B: [04_development/workflow_b_dispatch.json](04_development/workflow_b_dispatch.json)
  - Test Runner: [04_development/test_pipeline.ps1](04_development/test_pipeline.ps1)


