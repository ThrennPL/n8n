---
id: "PROC-001-ADR-02"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Strategia Deduplikacji i Idempotentności"
version: "1.0.0"
created_at: "2026-11-01"
updated_at: "2026-11-01"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-02"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-02: Strategia Deterministycznej Deduplikacji i Idempotentności

---

## 1. Kontekst i Problem (Context)

Źródła danych (Pepper RSS, Reddit JSON) przy każdym cyklicznym odpytaniu (np. co 5 minut) zwracają listę ostatnich 20-50 postów. Większość z nich to wpisy już wcześniej przetworzone. Ponadto linki w postach zawierają zmienne parametry śledzące (`utm_source`, `utm_campaign`, `ref`, identyfikatory sesji), co sprawia, że ten sam link może mieć różną postać tekstową.
Konieczne jest zapewnienie mechanizmu, który:
1. Odfiltruje duplikaty ze 100% determinizmem **przed** wywołaniem modelu LLM (ochrona zasobów obliczeniowych).
2. Zabezpieczy użytkownika przed powtórnym otrzymaniem tego samego alertu na Telegramie lub duplikowaniem kart w Plance.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Porównywanie semantyczne przez wektory (Qdrant)**
   - Wrzucanie tytułu wątku do bazy wektorowej i sprawdzanie podobieństwa kosinusowego > 0.95.
   - *Wady:* Narzut obliczeniowy modelu embeddingów przy każdym zapytaniu, ryzyko fałszywych dopasowań (np. dwie różne promocje na ten sam model ChatGPT).

2. **Opcja 2: Deterministyczny Hash Kanonicznego URL (Canonical URL Hash) z buforem kluczy (Rekomendowana)**
   - Algorytm normalizacji URL w węźle Code (JS):
     1. Usunięcie parametrów zapytania (`query params`): `utm_*`, `ref`, `aff_id`, `fbclid`, `gclid`, hash fragmentów (`#...`).
     2. Usunięcie końcowego ukośnika (`trailing slash`) oraz ujednolicenie protokołu do `https://` i domeny do małych liter.
     3. Wyliczenie hasha `SHA-256` z kanonicznego URL oraz identyfikatora wątku w danym portalu (np. `pepper_123456`).
     4. Sprawdzenie obecności hasha w lokalnym magazynie (np. n8n workflow static data / tabela SQLite / Qdrant payload id).
   - *Zalety:* Czas wykonania < 1ms, 100% determinizm, zero użycia tokenów LLM.

---

## 3. Wybrana Decyzja (Decision)

`(D:DEC-002)` Wybrano **Opcję 2 (Deterministyczny Hash Kanonicznego URL)**.
Uzasadnienie: Najbardziej wydajna i niezawodna metoda eliminacji powtórzeń, całkowicie odciążająca model AI.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Z 50 postów w feedzie do analizy LLM trafia średnio 0-2 nowe okazje per cykl.
  - Ochrona przed spamowaniem powiadomieniami.
- **Negatywne / Obciążenia:**
  - Wymóg retencji bazy hashy (przechowywanie hashy przez 30 dni – po tym czasie okazja i tak jest wygasła).

---

## 5. Model Idempotentności w Notyfikacjach (Planka & Telegram)

- **Identyfikator idempotentności:** `deal_hash = sha256(source + source_id + canonical_url)`
- **Zabezpieczenie w Plance:** Przed utworzeniem nowej karty w API Planki, następuje zapytanie z filtrem po `deal_hash` w polu custom / opisie. W razie istnienia – karta nie jest dublowana.
- **Zabezpieczenie w Telegramie:** Idempotentny bufor ID wysłanych wiadomości w pamięci workflow (`workflowStaticData`).

---

## 6. Diagram Sekwencji Normalizacji i Deduplikacji (PlantUML)

![Diagram 1](diagrams/adr-02-idempotentnosc-deduplikacja-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Źródło (Pepper / Reddit)" as RSS
participant "Węzeł Code (Normalizator)" as C
participant "Rejestr Hashy (Storage)" as Store
participant "Mikro-proces B (LLM)" as LLM

RSS -> C : Surowy rekord (Title, Link z UTM, Opis)
note over C : Oczyszczenie URL: usunięcie utm_*, ref, fragmentów\nHash = sha256(canonical_url)
C -> Store : Czy Hash istnieje w bazie?
alt Hash istnieje (Duplikat)
    Store --> C : Znaleziono (TRUE)
    C -> C : Odrzuć rekord (Stop)
else Hash nie istnieje (Nowa okazja)
    Store --> C : Brak rekordu (FALSE)
    C -> Store : Zapisz Hash do rejestru
    C -> LLM : Przekaż oczyszczoną okazję do ewaluacji
end
@enduml
```

</details>

