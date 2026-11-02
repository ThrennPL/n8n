# Changelog: Deals Radar (`proc_001_deals_radar`)

Wszystkie istotne zmiany w tym procesie są dokumentowane w tym pliku zgodnie ze standardem [Keep a Changelog](https://keepachangelog.com/).

## [1.1.0] - 2026-11-02

### Added
- **Rozszerzenie Ingestii (Workflow A):**
  - Podłączenie 4 równoległych źródeł: Pepper.pl (PL), MyDealz.de (DE), HotUKDeals (UK) oraz Reddit BuildAPCSales (Atom/RSS).
  - Automatyczne wykrywanie źródła na podstawie domen w węźle Code.
  - Delegowanie wyliczania deterministycznego hasha SHA-256 do silnika PostgreSQL (`encode(sha256($1::bytea), 'hex')`), co wyeliminowało potrzebę bibliotek Node.js i obeszło ograniczenia piaskownicy n8n.
- **Pętla opróżniania kolejki (Workflow B - Queue Drain Loop):**
  - Zaimplementowanie pętli warunkowej w n8n: automatyczne przetwarzanie partiami po 5 ofert aż do pełnego wyczerpania puli rekordów ze statusem `NEW`.
  - Zagwarantowanie bezpieczeństwa okna kontekstowego 40k w LM Studio dzięki bezstanowym wywołaniom HTTP (każda oferta zużywa tylko ~800-2500 tokenów, po czym pamięć jest czyszczona).
- **Panel operatorski (Tools Dashboard):**
  - Dedykowana lekka aplikacja operatorska w `tools/dashboard/` (Node.js + Tailwind CSS) na porcie `8080`.
  - Podgląd bazy w czasie rzeczywistym, filtry statusów, źródeł i minimalnego Deal Score.
  - Przyciski manualnych akcji: natychmiastowa Ingestia, ocena pojedynczej oferty oraz wsadowa ocena partii w LM Studio z modalem analizy szczegółowej AI.

## [1.0.0] - 2026-11-02

### Added
- **Faza 01 (Analiza Biznesowa):**
  - Kompletny dokument HLD (`01_business/hld.md`) z 12 wymaganiami biznesowymi `R-01` do `R-12`.
  - Weryfikacja dowodowa `(P)` podparta źródłami z `raw/`.
- **Faza 02 (Architektura):**
  - ADR-01: Dekonstrukcja na 3 asynchroniczne mikroprocesy (A: Ingestion, B: Evaluator, C: Router).
  - ADR-02: Strategia promptów i zabezpieczenia przed halucynacjami w LM Studio (Qwen 2.5).
  - ADR-03: Odporność i idempotencja (retry backoff, dead-letter, deduplikacja SHA-256).
  - ADR-04: Strategia notyfikacji hybrydowych (Telegram + Planka).
  - ADR-05: Baza PostgreSQL jako bufor stanu i kolejka zadań.
- **Faza 03 (Analiza Systemowa):**
  - Specyfikacja 8 kroków systemowych (`03_system/steps/deals_radar_steps.md`) z pełnym pokryciem `AC -> T`.
  - Schematy JSON Schema: `deal_raw.schema.json`, `deal_extracted.schema.json`, `notification_payload.schema.json`.
  - Zestaw ewaluacyjny AI promptów (`prompts/eval/deals_eval.json`).
- **Faza 04 (Development):**
  - Baza danych PostgreSQL w kontenerze Docker `deals-postgres` z tabelą `deals` i indeksami b-tree.
  - Skrypt inicjalizacyjny bazy danych `init_db.sql`.
  - Trzy workflowy n8n:
    - `workflow_a_ingestion.json`: Pobieranie feedów Pepper (PL), MyDealz (DE), HotUKDeals (UK) oraz Reddit (BuildAPCSales), czyszczenie linków i automatyczne rozpoznawanie źródła.
    - `workflow_b_evaluator.json`: Hydratacja treści, inferencja lokalna w LM Studio (Qwen 2.5), walidacja JSON.
    - `workflow_c_router.json`: Kwalifikacja ofert wg progu punktowego, powiadomienia Telegram, karty w Plance.
  - Fixtury wejściowe RSS/Reddit oraz mock odpowiedzi OpenAI API z LM Studio.
  - Zestaw testów integracyjnych `test_pipeline.ps1` walidujący PostgreSQL, deduplikację, inferencję LLM i workflowy.
  - Sanityzacja workflowów z sekretów (100% zgodności z regułami bezpieczeństwa).

