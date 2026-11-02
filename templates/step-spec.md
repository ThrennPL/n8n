---
id: "PROC-XXX-STEPS"
process_id: "proc_xxx_nazwa"
type: "STEP_SPEC"
phase: "03_system"
title: "Specyfikacja kroków workflow"
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
author: "system-analyst"
traceability:
  implements_requirements: ["R-01", "R-02"]
  upstream_documents: ["PROC-XXX-HLD", "PROC-XXX-ADR-01"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja kroków procesu: {{Nazwa Procesu}}

Format specyfikacji kroków w n8n. Każdy krok stanowi atomową jednostkę przetwarzania i jest opisany ustandaryzowaną tabelą o stałych wierszach.

---

## 1. Diagram ułożenia i przepływu kroków (Workflow Flowchart)

```mermaid
flowchart TD
    Start([Start: Webhook / Trigger]) --> S1["N.1 Nazwa Kroku 1"]
    S1 --> Cond{"Warunek walidacji"}
    Cond -->|Poprawny| S2["N.2 Nazwa Kroku 2"]
    Cond -->|Błąd / Odchylenie| EX1["EX.1 Obsługa Wyjątku"]
    S2 --> S3["N.3 Nazwa Kroku 3"]
    S3 --> EndOk([Koniec: Sukces])
    EX1 --> EndError([Koniec: Error Handler])
```

---

## 2. Zasady Rygoru Inżynierskiego

- **ID kroku:** `<litera pasa>.<numer>` (np. `N.1`, `N.2`). Litery pasów definiuje proces. Numer zgodny z kolejnością przepływu.
- **ID punktu:** `<sekcja><n>` w obrębie kroku, np. `AC1`. Pełny adres: `N.2/AC1`.
- **Znacznik źródła (obowiązkowy na początku każdego punktu):**
  - **`(D:DEC-xxx)`** – autoryzowana decyzja z rejestru `DECISIONS.md` lub cytat z wypowiedzi właściciela w `raw/`.
  - **`(P:raw/plik.md#quote="dosłowny cytat")`** – fakt/pomiar sprawdzony, podparty twardym dowodem w `raw/`. Brak cytatu unieważnia punkt.
  - **`(?)`** – hipoteza / punkt otwarty, z obowiązkowym numerem pytania `O-n` w wierszu `DEC` i rejestrze pytań.
- **Reguła AC -> T:** Każde kryterium akceptacji `AC` musi wskazywać procedurę testową `T` (`→ AC1`). Kryterium bez testu blokuje krok.
- **Reguła DEC -> O-n:** Pytania do właściciela żyją w wierszu `DEC`. Nierozstrzygnięta decyzja blokuje implementację kroku.
- **Idempotentność:** Każdy krok wykonujący operację zapisu/mutacji musi w sekcji wymagań definiować procedurę idempotentności (`idempotency_key` lub sprawdzenie stanu).

---

## 3. Tabela Specyfikacji Kroku

### X.n {{Nazwa kroku}}

| Pole | Treść i Wymagania |
|---|---|
| **Use case** | Jako `<rola>` chcę `<co>`, aby `<po co>`. (Powiązanie z wymaganiem: `implements: R-xx`). |
| **Wymagania** | **R1** `(D:DEC-xxx)` Co krok musi robić lub jakie ograniczenie spełnia.<br>**R2** `(P:raw/...#quote="...")` Wymóg wynikający z technicznych faktów.<br>**R3** `(?)` Kwestia do ustalenia **O-n**. |
| **Idempotentność** | **IDP1** `(D:...)` Identyfikator unikalności (np. hash payloadu / ID rekordu) oraz zachowanie przy powtórzeniu (skip / overwrite / alert). |
| **Wejście** | **IN1** `(D:...)` Warunek wstępny (precondition) i format danych wejściowych (referencja do `schemas/X.n.in.schema.json`). |
| **Wyjście** | **OUT1** `(D:...)` Stan po zakończeniu kroku i format danych wyjściowych (referencja do `schemas/X.n.out.schema.json`). |
| **Obsługa błędów (Wyjątki)** | **EX1** `(P:...)` Znane odchylenie (np. timeout API 504) i akcja: ponowienie (retry 3x backoff) / alert / skierowanie do Dead Letter Queue. |
| **Kryteria akceptacji** | **AC1** `(?)` Jednoznaczny, testowalny zero-jedynkowo warunek uznania kroku za zrealizowany. |
| **Decyzje (DEC)** | **DEC1** (→ R3, O-n) Pytanie do właściciela. Opcje: a) ..., b) .... Rekomendacja: .... **Odp.:** (puste = otwarte; po podjęciu decyzji wpisz ID z `DECISIONS.md` i datę). |
| **Testy (T)** | **T1** (→ AC1) Dokładna procedura testowa i oczekiwany wynik. Kto wykonuje: `auto` (skrypt `run-tests.ps1` na fixture) / `właściciel`. **Wynik:** (puste = niewykonany; po teście wpisz wynik i datę). |
| **Status specyfikacji** | (D): n, (P): n, (?): n. Otwarte pytania: O-n. DEC otwarte: n. Testy bez wyniku: n. |

---

## 4. Rejestr pytań otwartych (Spis zbiorczy)

| ID Pytania | Treść pytania | Powiązany krok / wiersz DEC | Status | Data rozstrzygnięcia |
|---|---|---|---|---|
| **O-1** | Czy w przypadku błędu API ponawiamy zapytanie natychmiast czy z opóźnieniem? | N.1 / DEC1 | OTWARTE | - |

