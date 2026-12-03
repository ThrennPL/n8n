---
id: "PROC-002-ADR-01"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Migracja magazynu stanu z Qdrant do relacyjnej bazy PostgreSQL"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-01", "R-05"]
  upstream_documents: ["PROC-002-HLD"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-01: Migracja magazynu stanu z Qdrant do relacyjnej bazy PostgreSQL

---

## 1. Kontekst i Problem (Context)

W dotychczasowej implementacji procesu zbierania i wysyłki newslettera technologicznego:
- Zbieranie dzienne zapisywało artykuły do bazy wektorowej Qdrant (kolekcja `ai_news_loc`), dzieląc każdy artykuł na fragmenty i licząc embeddingi modelem `text-embedding-bge-m3`.
- Wysyłka tygodniowa pobierała artykuły metodą `scroll` wyłącznie po filtrze metadanych (`metadata.relevance_score >= 8`) bez wykorzystania wyszukiwania semantycznego (similarity search).
- Właściciel podjął decyzję o weryfikacji konieczności utrzymywania Qdrant: `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")`.

Wymaganie biznesowe `R-05` nakazuje uproszczenie architektury i oparcie magazynu danych o relacyjną bazę PostgreSQL, która funkcjonuje w lokalnym środowisku Docker.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Utrzymanie bazy wektorowej Qdrant:**
   - *Zalety:* Możliwość wyszukiwania podobieństwa kosinusowego w przyszłości.
   - *Wady:* Duży narzut obliczeniowy na CPU/GPU (generowanie embeddingów przy każdym artykule), trudność w aktualizowaniu statusów redakcyjnych (Approve/Reject) w panelu operatorskim, brak transakcyjności i trudniejsza integracja z portalem operatorskim.
2. **Opcja 2: Pełna migracja do PostgreSQL (Wybrana):**
   - *Zalety:* Natywna integracja z portalem operatorskim (`tools/dashboard`), atomowa deduplikacja kluczem unikalnym `UNIQUE (link)`, zerowy narzut na embeddingi, proste zarządzanie cyklem życia artykułu za pomocą kolumny `status` oraz prosta archiwizacja wydań.
   - *Wady:* Brak natywnego wyszukiwania podobieństwa semantycznego bez rozszerzenia `pgvector`.

---

## 3. Wybrana Decyzja (Decision)

`(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` Wybrano **Opcję 2: Pełna migracja magazynu danych do bazy PostgreSQL**.

Qdrant zostaje całkowicie wyeliminowany z potoku przetwarzania newslettera. Artykuły, ich oceny, statusy kwalifikacji oraz archiwalne wydania przechowywane są w dwóch tabelach:
1. `newsletter_articles`:
   - `id SERIAL PRIMARY KEY`
   - `link VARCHAR(1024) UNIQUE NOT NULL`
   - `title VARCHAR(512) NOT NULL`
   - `content TEXT`
   - `feed_name VARCHAR(128)`
   - `category VARCHAR(64)`
   - `relevance_score INT CHECK (relevance_score BETWEEN 1 AND 10)`
   - `ai_reasoning TEXT`
   - `status VARCHAR(32) DEFAULT 'COLLECTED'` (`COLLECTED`, `APPROVED`, `REJECTED`, `SENT`)
   - `published_at TIMESTAMPTZ`
   - `created_at TIMESTAMPTZ DEFAULT NOW()`
   - `sent_at TIMESTAMPTZ`
2. `newsletter_editions`:
   - `id SERIAL PRIMARY KEY`
   - `subject VARCHAR(256) NOT NULL`
   - `html_body TEXT NOT NULL`
   - `articles_count INT NOT NULL`
   - `sent_at TIMESTAMPTZ DEFAULT NOW()`
   - `recipient_count INT`

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Całkowite wyeliminowanie obciążenia GPU/CPU generowaniem embeddingów wektorowych podczas zbierania dziennego.
  - Błyskawiczna deduplikacja na poziomie silnika bazy danych (`ON CONFLICT (link) DO NOTHING`).
  - Bezpośrednia integracja z REST API portalu operatorskiego (Node.js `pg` pool).
  - Precyzyjne śledzenie stanu każdego artykułu i wykluczenie powtórek w kolejnych wydaniach (`sent_at IS NULL`).
- **Negatywne / Obciążenia:**
  - Konieczność utworzenia schematu tabel w bazie PostgreSQL przed uruchomieniem zaktualizowanych workflowów.

---

## 5. Model Idempotentności i Odporności

- **Klucz idempotentności:** `link` (unikalny indeks `idx_newsletter_articles_link`).
- **Klauzula zapisu w n8n:** `INSERT INTO newsletter_articles (...) VALUES (...) ON CONFLICT (link) DO NOTHING`.
- **Zapobieganie duplikatom wydania:** Artykuły zakwalifikowane do wydania pobierane są zapytaniem:
  `SELECT * FROM newsletter_articles WHERE status = 'APPROVED' AND sent_at IS NULL ORDER BY relevance_score DESC;`
  Po wysłaniu następuje natychmiastowa aktualizacja:
  `UPDATE newsletter_articles SET status = 'SENT', sent_at = NOW() WHERE id = ANY($1::int[]);`

---

## 6. Diagram Architektury Danych

![Diagram 1](diagrams/adr-01-magazyn-stanu-postgresql-eliminacja-qdrant-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
entity "newsletter_articles" {
  * id : int <<PK>>
  --
  * link : string <<UK>>
  title : string
  content : text
  feed_name : string
  category : string
  relevance_score : int
  ai_reasoning : text
  status : string
  published_at : timestamptz
  created_at : timestamptz
  sent_at : timestamptz
}

entity "newsletter_editions" {
  * id : int <<PK>>
  --
  subject : string
  html_body : text
  articles_count : int
  sent_at : timestamptz
  recipient_count : int
}
@enduml
```

</details>

