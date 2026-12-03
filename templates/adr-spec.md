---
id: "PROC-XXX-ADR-01"
process_id: "proc_xxx_nazwa"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: {{Tytuł decyzji}}"
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
verified_at: "YYYY-MM-DD"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-03"]
  upstream_documents: ["PROC-XXX-HLD"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-01: {{Tytuł decyzji architektonicznej}}

---

## 1. Kontekst i Problem (Context)

Opis wyzwania technicznego lub architektonicznego. Do jakiego wymagania biznesowego (`R-xx`) się odnosi? Jakie są ograniczenia infrastrukturalne (Docker, n8n, limity API)?

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1 (np. Synchroniczne odpytanie bazy SQL):**
   - *Zalety:* Prostota, natychmiastowa spójność.
   - *Wady:* Blokowanie wątku n8n, podatność na przeciążenie bazy.
2. **Opcja 2 (np. Wyszukiwanie wektorowe w Qdrant z asynchroniczną kolejką):**
   - *Zalety:* Wysoka wydajność, wyszukiwanie semantyczne, odporność na błędy.
   - *Wady:* Wymóg utrzymania kontenera Qdrant, spójność ostateczna (eventual consistency).

---

## 3. Wybrana Decyzja (Decision)

`(D:DEC-xxx)` Wybrano **Opcję 2**.
Uzasadnienie: Rozwiązanie spełnia wymóg skalowalności i odporności na przerwy w łączności.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:** Czas odpowiedzi workflow skrócony do < 200ms.
- **Negatywne / Obciążenia:** Konieczność wdrożenia procedury reindeksacji wektorów w Qdrant.

---

## 5. Model Idempotentności i Bezpieczeństwo Odporności

- **Klucz idempotentności:** `sha256(kontrahent_nip + data_faktury + kwota_brutto)`
- **Polityka Retry:** Węzły sieciowe skonfigurowane na 3 próby z wykładniczym opóźnieniem (Exponential Backoff: 1s, 2s, 4s).
- **Obsługa awarii krytycznej:** W razie wyczerpania prób rekord trafia do sub-workflow `common/subworkflows/error-handler.json`.

---

## 6. Diagram Architektury / Sekwencji (PlantUML)

> Zasady jakościowe: jeden kierunek przepływu, etykieta na każdej krawędzi, max ~15 węzłów.

```plantuml
@startuml
autonumber
participant "Webhook n8n" as W
participant "Węzeł Code (Walidacja)" as C
participant "Qdrant (Wektory)" as Q
participant "Serwis Zewnętrzny" as API

W -> C : Przekazanie payloadu wejściowego
C -> Q : Zapytanie o podobne dokumenty
Q --> C : Wynik wektorowy
C -> API : Autoryzowane zapytanie HTTP
API --> C : Potwierdzenie zapisu (200 OK)
C --> W : Zwrócenie odpowiedzi do klienta
@enduml
```

