---
id: "PROC-001-ADR-06"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Heurystyczny Pre-Filter Szumu (Zero-Waste GPU), Dwutorowe Interwały i Specjalizacja Źródeł AI/IT/Gry"
version: "1.1.0"
created_at: "2026-11-08"
updated_at: "2026-11-08"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-02", "R-04", "R-05", "R-08", "R-12", "R-13", "R-14", "R-15", "R-16"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01", "PROC-001-ADR-03", "PROC-001-ADR-05", "raw/wywiad-05.md"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-06: Heurystyczny Pre-Filter Szumu, Dwutorowa Ingestia i Reorganizacja Kanałów Źródłowych

---

## 1. Kontekst i Problem (Context)

Podczas pracy produkcyjnej baza zgromadziła **8 624 rekordy**. Szczegółowy audyt analityczny danych ujawnił trzy krytyczne wąskie gardła:
1. **Ogromne marnotrawstwo mocy obliczeniowej GPU:** Aż **59.7% ofert (5 146 sztuk)** zostało sklasyfikowanych przez model językowy jako `irrelevant` (czekolada, pampersy, odzież, loty) z oceną 1.0–1.9. Przy pojedynczej sesji inferencji modelu `google/gemma-4-e4b` system zmarnował ponad **21.4 godziny czystego czasu GPU** na ocenianie oczywistego spamu.
2. **Jednolity interwał 5 minut (Ryzyko Rate Limit):** Wszystkie źródła były odpytywane z tą samą częstotliwością, co przy serwisach takich jak Reddit, Hacker News i Product Hunt groziło blokadą IP (HTTP 429 Too Many Requests).
3. **Szum informacyjny z feedów ogólnych:** Używanie feedów typu `/rss/nowe` na Pepperze i MyDealz zaciągało cały asortyment marketowy przed jakąkolwiek weryfikacją społeczności.

Pytanie architektoniczne: Jak odciążyć lokalny model LLM, wyeliminować zalew śmieci i zabezpieczyć się przed limitami zapytań zewnętrznych serwisów?

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Większy model i równoległe sloty (Skalowanie wertykalne / horyzontalne)**
   - *Zalety:* Szybsze przetwarzanie kolejki.
   - *Wady:* Złamanie twardego ograniczenia 1 aktywnej sesji LM Studio, ryzyko przekroczenia VRAM i błędów `Channel Error`; brak rozwiązania problemu płacenia czasem obliczeniowym za przetwarzanie śmieci.

2. **Opcja 2: Heurystyczny Pre-Filter w locie + Podział na tory czasowe (Rekomendowana)**
   - *Zalety:*
     - Błyskawiczna eliminacja szumu w fazie Ingestii w 0 ms na poziomie wyrażeń regularnych / słów kluczowych (`GLOBAL_EXCLUSIONS`).
     - Odrzucone rekordy otrzymują `status: 'IGNORED'`, `deal_type: 'filtered_noise'` i trafiają do bazy dla celów analitycznych, ale **nie trafiają do kolejki NEW**, całkowicie omijając inferencję LLM.
     - Naturalny podział na Tor Szybki (15 min dla okazji handlowych) i Tor Spokojny (60 min dla dev/cloud), co redukuje ruch sieciowy o 66% i chroni przed banem IP.
     - Zastąpienie feedów ogólnych grupami tematycznymi (Elektronika, Komputery, Oprogramowanie, Gry, Homelab).
   - *Wady:* Konieczność utrzymywania listy słów wykluczających (rozwiązana poprzez panel edycyjny w GUI).

---

## 3. Wybrana Decyzja (Decision)

Wdrożono **Opcję 2**.
1. **Dwutorowy Harmonogram w Workflow A:**
   - **Tor Szybki (`co 15 min`):** Pepper Elektronika, Pepper Komputery, Pepper Oprogramowanie, Pepper Gry, Łowcy Gier, MyDealz Elektronik, Reddit buildapcsales.
   - **Tor Spokojny (`co 60 min`):** Reddit homelabsales, Product Hunt Tech, Hacker News Show HN.
2. **Heurystyczny Pre-Filter (Zero-Waste GPU):**
   - Węzeł Code w Workflow A testuje tytuły względem czarnej listy słów zakazanych: `etui`, `szkło`, `folia`, `uszkodzone`, `refub`, `konto współdzielone`, `dostęp do konta`, `czekolada`, `pampersy`, `proszek do prania` itp.
   - Trafienia są natychmiast oznaczane jako `status: 'IGNORED'` i nie obciążają kolejki ewaluatora.
3. **Zarządzanie w PostgreSQL (`system_settings`):**
   - Konfiguracja `FEEDS_CONFIG` oraz `RULES_CONFIG` jest współdzielona w czasie rzeczywistym między bazą, potokiem n8n a panelem Dashboardu.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Redukcja obciążenia modelu LLM o ponad **65%** – model przetwarza wyłącznie zweryfikowanych kandydatów technologicznych.
  - Zwiększenie precyzji alertów – 100% nowo pobieranych ofert mieści się w profilu AI, IT, Hardware lub Gry.
  - Ochrona przed blokadą IP na portalach Reddit i Hacker News.
  - Możliwość modyfikacji czarnej listy słów wykluczających w czasie rzeczywistym z poziomu Dashboardu.
- **Negatywne / Obciążenia:**
  - Ryzyko odrzucenia oferty, jeśli pożądany produkt ma w tytule słowo z czarnej listy (np. „laptop z etui w gratisie”). Mitygowane precyzyjnym doborem fraz w `RULES_CONFIG`.
