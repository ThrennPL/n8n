# Changelog: Deals Radar (`proc_001_deals_radar`)

Wszystkie istotne zmiany w tym procesie są dokumentowane w tym pliku zgodnie ze standardem [Keep a Changelog](https://keepachangelog.com/).

## [1.4.0] - 2026-11-08

### Added
- **Integracja Kanałów Gamingowych (Workflow A & Dashboard):**
  - Podłączenie portalu **Łowcy Gier** (`https://lowcygier.pl/feed/`) – rozdawnictwa 100% free na Epic Games, GOG, Steam, Prime Gaming, paczki Humble Bundle, błędy cenowe.
  - Podłączenie grupy **Pepper Gry** (`https://www.pepper.pl/rss/grupa/gry`) – okazje społecznościowe na gry PC i konsole (PS5, Xbox, Nintendo Switch).
  - Obie stacje dołączone do toru szybkiego (interwał 15 minut).
- **Aktywacja Alertów Telegram dla Gamingu:**
  - Kategoria `gaming` w `CATEGORIES_CONFIG` przełączona na `telegram_enabled: true` z progiem punktowym `min_score: 85`.
- **Profil Reguł i Ochrona Anty-Spamowa w Silniku Wykluczeń:**
  - Wzbogacenie czarnej listy `GLOBAL_EXCLUSIONS` o frazy handlu nielegalnymi dostępami do kont: `konto współdzielone`, `konto allegro`, `family slot`, `dostęp do konta`.
  - Nowy profil priorytetowy `Gry & Konsole` z limitem ceny 200 PLN.
- **Obsługa Etykiet i Ikon w GUI:**
  - Dodanie mapowania ikon `🎮` dla Łowców Gier oraz `🎲` dla Peppera Gier w panelu `tools/dashboard`.

---

## [1.3.0] - 2026-11-08

### Added
- **Raport Analityczny Bazy (8 624 ofert):**
  - Przeprowadzenie pełnego audytu bazy: wykrycie 59.7% szumu informacyjnego (`irrelevant` o nocie $\le 1.9$) oraz 21.4 godzin czasu GPU zmarnowanego na ocenę produktów spożywczych/odzieżowych.
- **Restrukturyzacja Źródeł pod Profil AI & IT (Workflow A):**
  - Wyłączenie ogólnych feedów `/rss/nowe` i zastąpienie ich 8 wyspecjalizowanymi kanałami:
    - Szybkie (15 min): `Pepper Elektronika`, `Pepper Komputery`, `Pepper Oprogramowanie`, `MyDealz Elektronik`, `Reddit r/buildapcsales`.
    - Spokojne (60 min): `Reddit r/homelabsales`, `Product Hunt Tech`, `Hacker News Show HN`.
- **Heurystyczny Pre-Filter Szumu (Zero-Waste GPU):**
  - Węzeł w Workflow A odrzucający oferty z czarnej listy (`etui`, `szkło`, `folia`, `uszkodzone`, `refub`, `pampersy`, `czekolada`) bezpośrednio w fazie Ingestii do statusu `IGNORED` (0 ms czasu LLM).
- **Rozszerzenie Panelu Operatorskiego o Silnik Reguł i Wykluczeń:**
  - Sekcja zarządzania regułami pre-filteringu w `tools/dashboard` z edycją czarnej listy w czasie rzeczywistym i zapisem do `system_settings` (`RULES_CONFIG`).
  - Podgląd profili priorytetowych AI, Hardware, Homelab, Peryferia z limitami cenowymi.
  - Zwiększenie czytelności kafelków RSS o etykiety interwałów (`⚡ co 15 min` / `⏳ co 60 min`) i diodę aktywności.

---

## [1.2.0] - 2026-11-06

### Changed
- **Migracja na Model google/gemma-4-e4b:**
  - Zmiana runtime inferencji w LM Studio na `google/gemma-4-e4b` w ścisłym reżimie **1 sesji równoległej** (ochrona VRAM i stabilności slotów).
- **Przebudowa Architektury Pętli Ewaluatora (Workflow B):**
  - Zastąpienie zewnętrznej pętli pobieraniem pojedynczej paczki `LIMIT 25` z bazy oraz sekwencyjnym przetwarzaniem 1-by-1 (`batchSize: 1` w `splitInBatches`).
  - Zmiana trybu odpowiedzi Webhooka na `responseMode: "lastNode"` dla pełnej synchronizacji wywołujących.
- **Optymalizacja Rozładowywania Kolejki (Workflow D):**
  - Wydłużenie timeoutu żądań HTTP w Queue Drainer do 600 s (10 minut), zapobiegające timeoutom przy ewaluacji dużych partii 25 ofert.

---

## [1.1.1] - 2026-11-05

### Added
- **Workflow E: Cleanup & Retention (`workflow_e_cleanup.json`):**
  - Samoczynne czyszczenie starych rekordów o 03:00 w nocy (usunięcie ofert zignorowanych > 7 dni oraz powiadomionych > 30 dni).
  - Endpoint API `POST /api/proc_001_deals_radar/actions/cleanup` umożliwiający ręczne czyszczenie bazy z Dashboardu.

---

## [1.1.0] - 2026-11-02

### Added
- **Rozszerzenie Ingestii (Workflow A):**
  - Podłączenie 4 równoległych źródeł: Pepper.pl (PL), MyDealz.de (DE), HotUKDeals (UK) oraz Reddit BuildAPCSales.
  - Automatyczne wykrywanie źródła na podstawie domen w węźle Code.
  - Delegowanie wyliczania hasha SHA-256 do silnika PostgreSQL (`encode(sha256($1::bytea), 'hex')`).
- **Pętla opróżniania kolejki (Workflow B - Queue Drain Loop):**
  - Zaimplementowanie pętli warunkowej w n8n dla partii ofert ze statusem `NEW`.
- **Panel operatorski (Tools Dashboard):**
  - Dedykowana lekka aplikacja operatorska w `tools/dashboard/` (Node.js + Tailwind CSS) na porcie `8080`.

---

## [1.0.0] - 2026-11-02

### Added
- **Faza 01 (Analiza Biznesowa):** HLD (`01_business/hld.md`) z 12 wymaganiami biznesowymi `R-01` do `R-12`.
- **Faza 02 (Architektura):** ADR-01 do ADR-05.
- **Faza 03 (Analiza Systemowa):** Specyfikacja kroków, schematy JSON Schema, prompty AI.
- **Faza 04 (Development):** Kontener Docker `deals-postgres`, workflowy n8n A, B, C, skrypty testowe i sanityzacja.
