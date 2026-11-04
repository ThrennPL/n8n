---
id: "PROC-002-ADR-09"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Walidator Dostępności Feedów RSS (Healthcheck) w Hubie Operatorskim"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-02", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-03", "PROC-002-ADR-04"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-09: Walidator Dostępności Feedów RSS (Healthcheck) w Hubie Operatorskim

---

## 1. Kontekst i Problem (Context)

Monitorowane kanały RSS podlegają ciągłym zmianom po stronie wydawców:
- zmiany adresów URL (przekierowania 301/302, błędy 404 Not Found),
- awarie serwerów wydawców (błędy HTTP 500, 502, 503),
- blokady sieciowe, restrykcyjne zapory antybotowe (np. Cloudflare) oraz wygasanie certyfikatów SSL/TLS,
- przekroczenia limitów czasu odpowiedzi (timeout).

Dotychczas potok n8n (Workflow A) pobierał feedy sekwencyjnie w zadaniu cron, przez co awaria pojedynczego źródła była trudna do natychmiastowej diagnozy przez operatora.
Brakowało wbudowanego mechanizmu audytu stanu technicznego feedów z poziomu panelu operatorskiego.

Powiązane wymagania:
- `(P:raw/brief.md#quote="Źródła wejściowe: Lista feedów RSS oraz taksonomia zainteresowań pobierana z arkusza Google Sheets 'Newsletter AI'.")` R-02 (zarządzanie źródłami),
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 (interfejs operatorski HITL).

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Ręczna weryfikacja przez operatora (klikanie w linki w przeglądarce):**
   - *Zalety:* Brak wymogu pisania kodu.
   - *Wady:* Wysoki koszt czasu, podatność na błędy ludzkie, brak persystencji statusów w bazie danych.
2. **Opcja 2: Zewnętrzny serwis monitoringu (np. Uptime Kuma / cron curl):**
   - *Zalety:* Niezależny system powiadomień.
   - *Wady:* Nadmiarowa infrastruktura, brak integracji z tabelą `newsletter_feeds` i widokiem Dashboard Hub.
3. **Opcja 3: Wbudowany serwis Healthcheck w backendzie Hub API (`routes.js`) + persystencja w PostgreSQL:**
   - *Zalety:*
     - Wykorzystanie wbudowanego w Node.js 20 natywnego silnika `fetch` z `AbortSignal.timeout(8000)` i nagłówkiem `User-Agent`.
     - Weryfikacja kodu HTTP, czasu odpowiedzi (latencji w ms) oraz podstawowej struktury XML/RSS/Atom.
     - Bezpośrednie utrwalenie wyników w kolumnach `newsletter_feeds` (`last_fetched_at`, `last_error`, `http_status`, `response_time_ms`).
     - Dwa tryby: test pojedynczego feeda (szybka weryfikacja po edycji URL) oraz masowy test równoległy (`Promise.allSettled`) wszystkich aktywnych kanałów.
     - Bezpośrednia wizualizacja stanu technicznego za pomocą etykiet statusu (200 OK, błędy HTTP, timeout) w widoku Alpine.js.
   - *Wady:* Wymóg dodania dwóch kolumn telemetrycznych do schematu bazy danych.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-BL-06)` Wybrano **Opcję 3**.
1. Rozszerzono tabelę `newsletter_feeds` w PostgreSQL o kolumny telemetryczne:
   - `http_status INTEGER` (np. 200, 404, 500, lub 0 w przypadku braku połączenia),
   - `response_time_ms INTEGER` (czas odpowiedzi serwera w milisekundach).
2. Wdrożono endpointy REST w `tools/dashboard/modules/proc_002_ai_newsletter/routes.js`:
   - `POST /api/proc_002_ai_newsletter/feeds/:id/test` – diagnostyka pojedynczego źródła,
   - `POST /api/proc_002_ai_newsletter/feeds/test-all` – równoległy audyt dostępności wszystkich skonfigurowanych kanałów.
3. Wzbogacono interfejs Alpine.js w zakładce *⚙️ Źródła, Taksonomia & Odbiorcy* o przycisk zbiorczego testu oraz kolumnę statusu technicznego dla każdego wiersza.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Natychmiastowa detekcja martwych lub blokowanych feedów bez konieczności oczekiwania na błędy w nocnym workflow n8n.
  - Wykrywanie wolnych źródeł (wysoka latencja > 3000 ms).
  - Operator może jednym kliknięciem wyłączyć niedziałający feed (`is_active = FALSE`).
- **Negatywne / Ryzyka:**
  - Niektóre serwisy mogą okresowo limitować częste zapytania (rate limiting). Wprowadzono bezpieczny nagłówek User-Agent oraz domyślny timeout 8 sekund.

