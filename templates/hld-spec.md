---
id: "PROC-XXX-HLD"
process_id: "proc_xxx_nazwa"
type: "HLD"
phase: "01_business"
title: "Analiza Biznesowa i High-Level Design (HLD)"
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
verified_at: "YYYY-MM-DD"
author: "ba-analyst"
traceability:
  implements_requirements: []
  upstream_documents: []
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Dokument Analizy Biznesowej (HLD): {{Nazwa Procesu}}

*Uwaga dla analityka: Niniejszy dokument opisuje perspektywę biznesową (CO i DLACZEGO). Bezwzględny zakaz wprowadzania szczegółów technicznych n8n, nazw węzłów, JSON czy SQL.*

---

## 1. Cel Biznesowy i Kontekst (Business Case)

- **Problem biznesowy:** Jaki realny problem rozwiązuje ten proces? Kto ponosi koszty obecnego stanu?
- **Cel wdrożenia:** Co chcemy osiągnąć dzięki automatyzacji?
- **Wskaźniki sukcesu (KPI / Metryki):**
  - KPI-1: Oszczędność czasu (np. skrócenie z 2h do 3 minut),
  - KPI-2: Redukcja błędów człowieka do 0%,
  - KPI-3: SLA przetworzenia zgłoszenia.

---

## 2. Aktorzy i Role

| Rola / Aktor | Typ (Człowiek / System) | Odpowiedzialność w procesie |
|---|---|---|
| **Klient** | Człowiek zewnętrzny | Przesyła zgłoszenie/fakturę przez formularz |
| **Operator** | Człowiek wewnętrzny | Weryfikuje przypadki brzegowe wymagające interwencji |
| **System CRM** | System zewnętrzny | Baza kontrahentów i historii kontaktów |

---

## 3. Granice Procesu (Scope)

- **W zakresie (In-Scope):**
  - Automatyczne pobranie danych z wejścia X,
  - Weryfikacja poprawności wg reguł biznesowych,
  - Notyfikacja mailowa o statusie.
- **Poza zakresem (Out-of-Scope):**
  - Ręczne korygowanie błędnych danych kontrahenta,
  - Księgowanie płatności (realizowane w osobnym procesie).

---

## 4. Wymagania Biznesowe (Numerowane jednostki śledzenia)

*Każde wymaganie posiada unikalny identyfikator R-xx, do którego referują późniejsze specyfikacje kroków i testy.*

- **R-01:** `(D:DEC-xxx)` System musi weryfikować poprawność numeru NIP kontrahenta przed zapisaniem dokumentu.
- **R-02:** `(D:DEC-xxx)` Zgłoszenia o wartości powyżej 10 000 PLN wymagają powiadomienia kierownika działu.
- **R-03:** `(P:raw/...#quote="...")` Czas odpowiedzi systemu zewnętrznego nie może blokować przyjęcia nowego zgłoszenia.
- **R-04:** `(?)` O-1: Jaki jest maksymalny dopuszczalny czas oczekiwania na potwierdzenie od klienta?

---

## 5. Reguły Biznesowe i Wyjątki Domenowe

1. **BR-1 (Biznesowa reguła walidacji):** Jeśli kontrahent ma status „zawieszony”, proces wstrzymuje automatyczne przetwarzanie i generuje alert dla operatora.
2. **BR-2 (Termin płatności):** Domyślny termin wynosi 14 dni, chyba że umowa ramowa definiuje termin specjalny.

---

## 6. Diagram Przebiegu Biznesowego (PlantUML)

> Zasady jakościowe: jeden kierunek przepływu, etykieta na każdej krawędzi, max ~15 węzłów.

```plantuml
@startuml
left to right direction
start
:Klient przesyła dokument;
:Weryfikacja danych kontrahenta;
if (Czy dane poprawne?) then (Tak)
  :Zarejestrowanie w systemie;
  :Powiadomienie o sukcesie;
else (Nie)
  :Wysłanie prośby o korektę;
endif
stop
@enduml
```

---

## 7. Rejestr Pytań Otwartych (O-n)

| ID Pytania | Treść pytania | Wymaganie | Data rozstrzygnięcia |
|---|---|---|---|
| **O-1** | Czy dopuszczamy automatyczne odrzucenie zgłoszenia bez numeru telefonu? | R-04 | - |

