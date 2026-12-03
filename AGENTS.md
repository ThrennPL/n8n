# Instrukcje Operacyjne dla Modeli AI i Agentów (AGENTS.md)

Niniejszy dokument określa bezwzględne zasady pracy w repozytorium inżynierii workflow n8n.
Szczegółowa specyfikacja środowiska znajduje się w pliku `ustalenia-projektu.md`.

---

## 1. Zasady Fundamentalne

1. **Zakaz zmyślania (Zero Hallucination Policy):**
   - Jeśli nie posiadasz udowodnionego faktu lub autoryzowanej decyzji, **nie zgaduj parametrów ani zachowań**.
   - Oznacz punkt jako `(?)`, nadaj mu numer pytania `O-n` i wprowadź wiersz w tabeli `DEC`.
2. **Podział ról SDLC:**
   - Nie twórz workflow w n8n przed zakończeniem i zaakceptowaniem analizy systemowej (`03_system`).
   - Nie wprowadzaj struktur n8n i JSON do analizy biznesowej (`01_business/hld.md`).
3. **Format oznaczania wiedzy:**
   - `(D:DEC-xxx)` – decyzja właściciela z pliku `DECISIONS.md`.
   - `(P:raw/plik.md#quote="dosłowny cytat")` – fakt podparty dosłownym cytatem z materiału źródłowego.
   - `(?)` – hipoteza / pytanie otwarte powiązane z `O-n`.
4. **Strefy Chronione:**
   - **Zakaz edycji:** `DECISIONS.md`, `APPROVALS.md`, `ustalenia-projektu.md`, `tools/`, `templates/`.
   - Modele AI pracują w katalogach `processes/<nazwa_procesu>/`.
   - Katalog `processes/<nazwa>/raw/` jest **Append-Only** (dozwolone tylko dodawanie nowych materiałów źródłowych).

---

## 2. Standardy Szablonów (`templates/`)

Przy tworzeniu artefaktów zawsze bazuj na szablonach z katalogu `templates/`:
- `templates/hld-spec.md` -> dla analizy biznesowej (`01_business/hld.md`)
- `templates/adr-spec.md` -> dla decyzji architektonicznych (`02_architecture/adr-*.md`)
- `templates/step-spec.md` -> dla specyfikacji kroków (`03_system/steps/*.md`)
- `templates/prompt-spec.md` -> dla promptów AI (`03_system/prompts/*.md`)
- `templates/runbook-spec.md` -> dla procedur operacyjnych (`04_development/runbooks/*.md` lub `runbook-*.md`)
- `templates/review-spec.md` -> dla raportów z inspekcji (`review.md`)

---

## 3. Procedura Walidacji Przed Zgłoszeniem Fazy

Przed poproszeniem człowieka o akceptację fazy:
1. Uruchom skrypt audytu:
   ```powershell
   powershell -File tools/auditor/audit-phase.ps1 -Process <nazwa_procesu> -Phase <01|02|03|04>
   ```
2. Upewnij się, że:
   - Liczba otwartych pytań blokujących `(?)` wynosi 0,
   - Wszystkie punkty `(P)` mają istniejące pliki i weryfikowalne cytaty,
   - Każde kryterium `AC` ma powiązany test `T` (`→ AC1`).
3. Wygeneruj raport z merytorycznego review (`review.md`) wg `templates/review-spec.md`.
4. Poproś Właściciela o akceptację (który zatwierdza fazę poleceniem `tools/auditor/approve-phase.ps1` lub wpisem do `APPROVALS.md`).

