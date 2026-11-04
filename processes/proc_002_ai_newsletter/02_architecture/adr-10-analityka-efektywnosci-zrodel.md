---
id: "PROC-002-ADR-10"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Analityka Efektywności Źródeł (Source Efficiency) w Hubie Operatorskim"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-02", "R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01", "PROC-002-ADR-04"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-10: Analityka Efektywności Źródeł (Source Efficiency) w Hubie Operatorskim

---

## 1. Kontekst i Problem (Context)

Potok agregacji RSS pobiera setki artykułów tygodniowo, które następnie przechodzą przez scoring modelu językowego (Qwen 2.5 7B) oraz kurację redaktora.
Wydawcy prezentują zróżnicowaną jakość merytoryczną:
- Niektóre kanały (np. *arXiv*, *Dan Luu*, *MIT Technology Review*) charakteryzują się bardzo wysokim wskaźnikiem akceptacji ($\ge 60\%$) i średnią oceną merytoryczną $\ge 7.0$.
- Inne portale masowe (np. *Wired*, *Engadget*) generują duży szum informacyjny, gdzie zaledwie $< 7\%$ pobranych publikacji kwalifikuje się do wydania, generując niepotrzebne obciążenie scoringowe i zaciemniając widok kuracji.

Dotychczas operator nie posiadał skonsolidowanego wglądu w statystyki konwersji i rentowności poszczególnych źródeł RSS.

Powiązane wymagania:
- `(P:raw/brief.md#quote="Źródła wejściowe: Lista feedów RSS oraz taksonomia zainteresowań pobierana z arkusza Google Sheets 'Newsletter AI'.")` R-02 (źródła wejściowe),
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 (interfejs operatorski HITL).

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Ręczna kalkulacja w arkuszu kalkulacyjnym:**
   - *Zalety:* Brak modyfikacji aplikacji.
   - *Wady:* Wymaga manualnego eksportu danych, podatna na błędy, nie zapewnia wglądu w czasie rzeczywistym.
2. **Opcja 2: Osobny moduł analityczny OLAP / Hurtownia danych:**
   - *Zalety:* Dostęp do zaawansowanych dashboardów analitycznych (np. Metabase / Grafana).
   - *Wady:* Zbyt duży narzut infrastrukturalny, niepotrzebna złożoność dla małego portalu.
3. **Opcja 3: Agregacja w czasie rzeczywistym w PostgreSQL + dedykowana sekcja analityczna w Dashboard Hub:**
   - *Zalety:*
     - Pojedyncze, zoptymalizowane zapytanie SQL agregujące relację `newsletter_feeds` i `newsletter_articles` (`COUNT`, `FILTER`, `AVG`).
     - Wyliczenie kluczowych metryk per feed: całkowita liczba zebranych artykułów, liczba zatwierdzonych (`APPROVED` + `SENT`), liczba odrzuconych (`REJECTED`), wskaźnik akceptacji (`acceptance_rate`), średnia nota merytoryczna oraz liczba materiałów top-tier ($\ge 9$).
     - Wyliczenie metryk globalnych: ogólny współczynnik konwersji, najlepsze źródło inżynieryjne, źródło generujące największy szum.
     - Bezpośrednia prezentacja w zakładce *⚙️ Źródła, Taksonomia & Odbiorcy* za pomocą pasków postępu i etykiet efektywności (Wysoka, Umiarkowana, Niski ROI/Szum).
   - *Wady:* Lekki narzut obliczeniowy przy żądaniu endpointu (niwelowany przez indeksy PostgreSQL).

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-BL-07)` Wybrano **Opcję 3**.
1. Zaimplementowano endpoint analityczny w backendzie:
   - `GET /api/proc_002_ai_newsletter/analytics/sources`
2. Zintegrowano widok analityczny w Alpine.js:
   - Karty KPI w nagłówku sekcji źródeł: *Średnia Konwersja Puli*, *Lider Efektywności*, *Największy Szum*.
   - Wizualna tabela efektywności źródeł z kolorystycznymi paskami akceptacji i bezpośrednim przyciskiem wstrzymania nieefektywnego kanału.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Operator natychmiast widzi, które źródła RSS dostarczają wartość merytoryczną, a które warto wyłączyć (`is_active = FALSE`), oszczędzając zasoby procesora i tokeny modeli językowych.
  - Transparentność procesu scoringu Qwen i kuracji człowieka.
- **Negatywne / Ryzyka:**
  - Nowo dodane feedy z małą liczbą próbek mogą mieć skrajne wartości wskaźnika akceptacji; wprowadzono oznaczenie *Zbyt mało danych* dla źródeł z $< 5$ zebranymi wpisami.

