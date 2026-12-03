---
id: "PROC-002-ADR-06"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Dynamiczne Zarządzanie Subskrybentami Newslettera w PostgreSQL"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-08"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-01"]
  downstream_documents: ["PROC-002-STEPS"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-06: Dynamiczne Zarządzanie Subskrybentami Newslettera w PostgreSQL

---

## 1. Kontekst i Problem (Context)

Dotychczasowy węzeł n8n odpowiedzialny za wysyłkę e-mail (`Send a message` via Gmail API) posiadał statycznie zaszytą listę adresatów ukrytych (BCC) w postaci ciągu znaków wewnątrz parametru wyrażenia:
`'gmajka1@wp.pl, Grzegorz.A.Majewski@erste.pl, dwagrupa@gmail.com, pawel.iwanowicz@gmail.com, mmajewski@cellfast.com.pl, miika@vp.pl'`

Wiązało się to z:
- Koniecznością ręcznej modyfikacji kodu i schematu węzła n8n przy każdej zmianie na liście subskrybentów (dodanie nowego odbiorcy, tymczasowe wyłączenie wysyłki do danej osoby, usunięcie adresu),
- Ryzykiem przypadkowego naruszenia logiki workflow podczas edycji w UI n8n,
- Brakiem widoczności listy odbiorców dla operatora w portalu operatorskim Dashboard Hub,
- Statyczną, zakodowaną na sztywno liczbą odbiorców (`recipient_count = 6`) zapisywaną w tabeli `newsletter_editions`.

Dotyczy wymagania: `(P:raw/brief.md#quote="Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów.")` R-08.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Utrzymanie statycznej listy adresatów w parametrach węzła Gmail n8n:**
   - *Zalety:* Brak konieczności tworzenia nowej tabeli w PostgreSQL.
   - *Wady:* Ręczne edycje workflowu, brak integracji z portalem operatorskim, błędy przy rotacji subskrybentów.
2. **Opcja 2: Dedykowana tabela `newsletter_subscribers` w PostgreSQL z panelem CRUD w Dashboard Hub:**
   - *Zalety:* Pełna kontrola nad subskrybentami z poziomu interfejsu webowego (dodawanie, przełączanie `is_active`, usuwanie); dynamiczne odpytanie bazy w Workflow B przez zapytanie `SELECT string_agg(email, ', ') as bcc_list, count(*)::int as recipient_count FROM newsletter_subscribers WHERE is_active = TRUE;`; automatyczne i precyzyjne rejestrowanie rzeczywistej liczby odbiorców w `newsletter_editions`.
   - *Wady:* Konieczność wdrożenia migracji tabeli w bazie i dodania węzła PostgreSQL w potoku n8n.

---

## 3. Wybrana Decyzja (Decision)

`(D:Właściciel-Decyzja-Krok-8-9)` Wybrano **Opcję 2**.
Utworzono tabelę `newsletter_subscribers` w relacyjnej bazie `deals_radar` w kontenerze `deals-postgres`. W portalu operatorskim udostępniono pełny panel zarządzania odbiorcami (zakładka *Źródła, Taksonomia & Odbiorcy* oraz wskaźnik KPI w nagłówku), a w n8n Workflow B dodano węzeł odczytujący aktywną listę BCC przed wysyłką wiadomości.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Dodawanie i wykluczanie odbiorców odbywa się jednym kliknięciem bez dotykania workflow n8n.
  - W trybie testowym (`test_mode = true`) parametr `bccList` jest czyszczony, a mail trafia wyłącznie do Redaktora.
  - Rejestracja wydań (`newsletter_editions`) precyzyjnie zapisuje liczbę odbiorców, do których faktycznie trafiło wydanie.
- **Negatywne / Obciążenia:** Wymóg zachowania unikalności adresu e-mail (`UNIQUE(email)`) i walidacji formatu przy wprowadzaniu.

---

## 5. Model Danych i Integracja

```sql
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(128),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 6. Diagram Sekwencji Dystrybucji

![Diagram 1](diagrams/adr-06-zarzadzanie-subskrybentami-w-postgresql-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Dashboard Hub" as UI
participant "Workflow B (Dystrybucja n8n)" as W
participant "PostgreSQL (deals-postgres)" as DB
participant "Gmail API (OAuth2)" as G

UI -> W : Webhook Trigger (Wydanie / Test)
W -> DB : Fetch Approved Articles
DB --> W : Artykuły o statusie APPROVED
W -> W : AI Synthesis & Render Email HTML
W -> DB : Fetch Active Subscribers (is_active = TRUE)
DB --> W : { bcc_list: "a@a.pl, b@b.pl", recipient_count: 6 }
W -> G : Send a message (BCC: bcc_list)
G --> W : Message Sent OK (messageId)
W -> DB : Mark Articles SENT & Insert Edition (recipient_count)
DB --> W : Zapisano stan
@enduml
```

</details>

