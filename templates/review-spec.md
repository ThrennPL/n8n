---
id: "PROC-XXX-REVIEW-01"
process_id: "proc_xxx_nazwa"
type: "REVIEW"
phase: "01_business | 02_architecture | 03_system | 04_development"
title: "Raport z Formalnego Review Fazy: {{Nazwa Fazy}}"
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
author: "spec-reviewer"
traceability:
  implements_requirements: []
  upstream_documents: []
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Raport z Formalnego Review (Spec & Design Review): Faza {{Faza}}

*Data audytu:* YYYY-MM-DD  
*Audytor (Subagent):* `spec-reviewer`  
*Przedmiot audytu:* Artefakty fazy `{{Faza}}` procesu `{{Nazwa Procesu}}`  

---

## 1. Wyniki Weryfikacji Technicznej i Deterministycznej

| Kryterium weryfikacji | Oczekiwany stan | Wynik audytu | Status |
|---|---|---|---|
| **Istnienie fizyczne plików** | Wszystkie wymagane pliki na dysku | Sprawdzono (X/X plików obecnych) | PASS / FAIL |
| **Puste szablony (Placeholdery)** | Brak niewypełnionych sekcji | Sprawdzono | PASS / FAIL |
| **Otwarte pytania blokujące `(?)`** | 0 pytań blokujących | Liczba pytań: 0 | PASS / FAIL |
| **Weryfikacja cytatów dowodowych `(P)`** | 100% cytatów odnalezionych w `raw/` | Weryfikacja ciągów tekstowych | PASS / FAIL |
| **Powiązanie AC -> Test T** | Każde kryterium AC posiada test T | Wszystkie AC pokryte testami | PASS / FAIL |
| **Sanityzacja sekretów (w fazie 04)** | Brak hardkodowanych tokenów | Skaner JSON czysty | PASS / FAIL |

---

## 2. Ocena Merytoryczna i Analiza Ryzyk

### 2.1 Mocne strony specyfikacji
- Wymagania opisane w sposób precyzyjny i testowalny.
- Prawidłowa separacja poziomów abstrakcji (brak wycieku technikaliów).

### 2.2 Wykryte luki logiczne, niejasności lub ryzyka
- [ ] *Ryzyko 1:* Zewnętrzne API może posiadać limity wywołań (rate-limit) nieuwzględnione w polityce retry.
- [ ] *Ryzyko 2:* Brak specyfikacji zachowania w przypadku częściowego zapisu do bazy.

### 2.3 Rekomendacje dla Właściciela
1. Rekomendacja A: ...
2. Rekomendacja B: ...

---

## 3. Rekomendacja Końcowa Audytora

- [ ] **GOTOWY DO AKCEPTACJI (READY FOR APPROVAL)** – Faza spełnia wszystkie rygory inżynierskie. Właściciel może zatwierdzić fazę w `APPROVALS.md`.
- [ ] **WYMAGANE POPRAWKI (CHANGES REQUESTED)** – Faza zablokowana do czasu usunięcia wskazanych braków.

