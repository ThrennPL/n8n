# Wywiad 04: Wymagania dotyczące rozładowywania kolejki ofert (Queue Drainer)

**Data:** 2026-11-03  
**Uczestnicy:** Właściciel procesu (USER), Antigravity AI  

---

## 1. Kontekst biznesowy i problem

W procesie Deals Radar oferty trafiają do bazy PostgreSQL ze statusem `NEW`.
- Workflow B przetwarza oferty wsadowo po 10 sztuk (`ORDER BY created_at DESC LIMIT 10`) co 5 minut.
- Gdy ze źródeł (Pepper, Reddit, HotUKDeals, MyDealz) przychodzi więcej niż 10 ofert na raz, nadmiarowe oferty pozostają ze statusem `NEW` i tworzą nawarstwiającą się "górkę" (backlog).
- Dodatkowo w statusie `EVALUATED` powstał zator (ponad 500 ofert oczekujących na przekazanie przez Workflow C).

---

## 2. Decyzja właściciela procesu

Cytat dosłowny właściciela:
> "B wybiera najnowsze 10 i przesyła, a jeżeli przyjdzie więcej ofert niż 10 to zostają one na statusier NEW i górka rośnie z każdym odczytem. dlatego poza naszą aktualną ścieżką A->B->C chciałbym by uruchamiał się raz na 30 min workflow, który w pętli będzie uruchamiał 10x B lub do wyczerpania ofert w statusie NEW. Czy to ma sens?"
> "Tak Akceptuję"

---

## 3. Ustalenia techniczne i architektoniczne

1. **Wzorzec dwutorowy (Fast Lane + Queue Drainer):**
   - Ścieżka czasu rzeczywistego (`A -> B -> C`) nadal monitoruje najświeższe oferty co 5 minut, gwarantując natychmiastowe alerty dla nowych perełek.
   - Nowy mikroproces nadrzędny (**Workflow D: Queue Drainer**) uruchamia się co 30 minut (oraz na żądanie z webhooka/dashboardu).
2. **Mechanizm pętli i bezpiecznik (Circuit Breaker):**
   - Workflow D wykonuje w pętli do 10 wywołań Workflow B (obsługując max 100 ofert na cykl 30 min).
   - Warunek wyjścia: jeśli `COUNT(NEW) == 0`, pętla przerywa działanie natychmiast.
   - Po każdej partii Workflow B następuje krótka pauza (3–5s) na ustabilizowanie obciążenia bazy i karty graficznej z LM Studio.
3. **Rozładowanie kolejki `EVALUATED`:**
   - Limit w Workflow C zostaje zwiększony z `LIMIT 10` do `LIMIT 50`.
   - Na zakończenie pracy Workflow D wywołuje Workflow C, aby rozładować nagromadzone pozycje w `EVALUATED`.

