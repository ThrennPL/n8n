---
id: "PROC-002-ADR-11"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Akcje Masowe w Kuracji Artykułów (Bulk Actions) w Portalu Operatorskim"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-06"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01", "PROC-002-ADR-03"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-11: Akcje Masowe w Kuracji Artykułów (Bulk Actions) w Portalu Operatorskim

---

## 1. Kontekst i Problem (Context)

W procesie Human-in-the-Loop operator weryfikuje artykuły zebrane przez Workflow A.
Przy intensywnej agregacji liczba pozycji w statusie `COLLECTED` może wynosić od kilkudziesięciu do ponad stu wpisów.
Dotychczasowy mechanizm wymagał klikania przycisków *Zatwierdź* / *Odrzuć* indywidualnie dla każdego artykułu, co przy dużej liczbie materiałów stawało się czasochłonne i nużące.

Brakowało mechanizmu wielokrotnego wyboru (multi-select) oraz masowej zmiany statusu dla zaznaczonej grupy artykułów.

Powiązane wymagania:
- `(D:raw/brief.md#quote="Ruszamy z Faza 1")` R-06 (Interfejs operatorski HITL).

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Pętla po stronie klienta (N równoległych zapytań HTTP do `/articles/:id/status`):**
   - *Zalety:* Brak konieczności tworzenia nowego endpointu backendowego.
   - *Wady:* Duży narzut sieciowy (overhead HTTP), brak atomowości operacji (część zapytań mogłaby się udać, część nie w razie błędu), ryzyko przekroczenia limitu równoległych połączeń.
2. **Opcja 2: Dedykowany endpoint masowy `POST /api/proc_002_ai_newsletter/articles/bulk-status`:**
   - *Zalety:*
     - Pojedyncze, atomowe zapytanie SQL w PostgreSQL:
       `UPDATE newsletter_articles SET status = $1 WHERE id = ANY($2::int[]) RETURNING id;`
     - Czas wykonania rzędu 5–15 ms dla dowolnej liczby zaznaczonych elementów.
     - Płynna integracja z deklaratywnym stanem Alpine.js (`selectedArticleIds`, `x-model`).
     - Pływający pasek akcji masowych (Floating Action Bar) pojawiający się dynamicznie u dołu ekranu tylko w momencie zaznaczenia co najmniej jednego artykułu.
     - Opcja *Zaznacz wszystkie widoczne* skorelowana z bieżącymi filtrami wyszukiwania i taksonomii.
   - *Wady:* Wymóg dodania nowego endpointu REST w `routes.js`.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-BL-05)` Wybrano **Opcję 2**.
1. Wdrożono endpoint masowy:
   - `POST /api/proc_002_ai_newsletter/articles/bulk-status` z payloadem `{ ids: number[], status: 'APPROVED' | 'REJECTED' | 'COLLECTED' }`.
2. W widoku Alpine.js dodano:
   - Checkboxy przy każdej karcie artykułu zintegrowane z tablicą `selectedArticleIds`,
   - Przełącznik *Zaznacz wszystkie* w pasku filtrów,
   - Pływający pasek akcji u dołu ekranu z przyciskami *Zatwierdź zaznaczone (N)*, *Odrzuć zaznaczone (N)*, *Przywróć do zebranych (N)* oraz *Odznacz*.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Drastyczne skrócenie czasu kuracji dużej partii artykułów (np. po weekendzie lub z nowego feeda).
  - Pełna atomowość i brak desynchronizacji stanu bazy.
  - Spójność z wytycznymi ergonomii interfejsu (operator ma pełną kontrolę).
- **Negatywne / Ryzyka:**
  - Ryzyko przypadkowego masowego odrzucenia/zatwierdzenia; wyeliminowane poprzez wyświetlanie dokładnej liczby modyfikowanych elementów oraz możliwość cofnięcia operacji (*Przywróć do zebranych*).

