# Wywiad Systemowy Faza 03 - Uszczegółowienie Kategoryzacji i Alertów

*Data: 2026-11-03*
*Uczestnicy: Grzegorz (Właściciel Projektu), Antigravity (AI)*

---

## Zagadnienie: Kategoryzacja ofert (zwłaszcza o score >= 80) oraz alerty Telegram

### Pytania:
1. Gdzie ma odbywać się klasyfikacja?
   - A: Bezpośrednio w modelu LLM podczas oceny (Workflow B) – model przypisuje jedną ze stałych kategorii (ai_services, hardware_it, electronics_rtv, appliances_agd, gaming, other) do każdej oferty.
   - B: Dopiero w routerze powiadomień (Workflow C) na podstawie heurystyki słów kluczowych.
2. Czy interesują Cię okazje AGD/RTV o standardowej dobrej promocji, czy wyłącznie błędy cenowe?
3. Prezentacja w alertach Telegram (tagi i emoji kategorii w nagłówku alertu, np. [🤖 AI / USŁUGI], [💻 SPRZĘT IT], [☕ AGD / BŁĄD])?

### Dosłowne odpowiedzi Właściciela Projektu:
```text
Odpowiedzi:
1: A
2: Tylko błędy cenowe
3. Tak
```

