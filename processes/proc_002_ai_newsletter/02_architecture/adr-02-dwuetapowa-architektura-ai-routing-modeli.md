---
id: "PROC-002-ADR-02"
process_id: "proc_002_ai_newsletter"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Dwuetapowa architektura modeli AI (Lokalny Qwen do preselekcji + Gemini do syntezy)"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["R-03", "R-04", "R-07"]
  upstream_documents: ["PROC-002-HLD"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-02: Dwuetapowa architektura modeli AI (Lokalny Qwen do preselekcji + Gemini do syntezy)

---

## 1. Kontekst i Problem (Context)

Proces tworzenia newslettera wymaga przetworzenia setek artykułów tygodniowo pobieranych z wielu feedów RSS. 
Wykorzystywanie komercyjnych modeli chmurowych (np. GPT-4o czy Claude) do oceniania każdego pobranego artykułu generuje znaczne, powtarzalne koszty API.
Właściciel wyraźnie zastrzegł:
`(D:raw/brief.md#quote="zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy")`.

Równocześnie końcowa synteza wydania cotygodniowego wymaga modelu o dużym oknie kontekstowym, wysokiej kulturze językowej w języku polskim oraz rygorystycznym stosowaniu się do wytycznych dywersyfikacji źródeł:
`(P:raw/brief.md#quote="Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła).")`.

---

## 2. Rozważane Opcje (Considered Options)

1. **Opcja 1: Monolityczne użycie jednego modelu komercyjnego (np. GPT-4o / Gemini) dla obu zadań:**
   - *Zalety:* Prosta konfiguracja jednego konektora AI w n8n.
   - *Wady:* Niepotrzebne koszty stałe za ocenianie setek bezwartościowych artykułów RSS dziennie.
2. **Opcja 2: Modele w 100% lokalne (Qwen do oceny i Qwen do syntezy tygodniowej):**
   - *Zalety:* Całkowity brak kosztów API.
   - *Wady:* Ograniczona jakość generowania obszernego, 20-pozycyjnego newslettera w języku polskim na lokalnym GPU oraz ryzyko przekroczenia okna kontekstowego modelu 7B.
3. **Opcja 3: Architektura hybrydowa dwuetapowa (Wybrana):**
   - *Etap 1 (Dzienna preselekcja):* Lokalny model Qwen 2.5 7B w LM Studio (`http://host.docker.internal:1234/v1`) – darmowy, szybki, wypluwający ustrukturyzowany JSON.
   - *Etap 2 (Tygodniowa synteza):* Google Gemini przez oficjalny węzeł n8n – duże okno kontekstowe, wysoka jakość redakcyjna, wywołanie tylko raz w tygodniu.

---

## 3. Wybrana Decyzja (Decision)

`(P:raw/brief.md#quote="Kryteria oceny: Selekcja artykułów technologicznych pod kątem istotności architektonicznej i inżynieryjnej w skali 1-10.")` Wybrano **Opcję 3: Architektura hybrydowa dwuetapowa**.

### Szczegóły implementacji węzłów AI:
1. **Preselekcja Dzienna (LM Studio / Qwen 2.5 7B Instruct):**
   - Wyeliminowanie powolnego agenta LangChain (`@n8n/n8n-nodes-langchain.agent`) na rzecz bezpośredniego wywołania HTTP lub dedykowanego węzła Chat Model z wymuszeniem Structured Outputs JSON:
     ```json
     {
       "score": 1,
       "reasoning": "Krótkie uzasadnienie po polsku"
     }
     ```
   - Odrzucanie artykułów starszych niż 48h przed przekazaniem do modelu.
2. **Synteza Tygodniowa (Google Gemini):**
   - Ograniczenie wejściowego kontekstu do top 30-40 zatwierdzonych artykułów (`relevance_score >= 8` lub `status = 'APPROVED'`), eliminując szum i zapobiegając degradacji uwagi modelu.
   - Generowanie ustrukturyzowanego formatu: Wstęp (Executive Synthesis) + 20 ustrukturyzowanych kart + Horyzont tygodnia.

---

## 4. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - Koszt dziennego zbierania i ewaluacji wynosi dokładnie **0 PLN** (przetwarzanie lokalne).
  - Tygodniowy koszt syntezy w Gemini jest pomijalny (pojedyncze zapytanie raz w tygodniu).
  - Determinizm parsowania – brak błędów regex w węźle n8n dzięki natywnemu formatowi JSON.
- **Negatywne / Obciążenia:**
  - Wymóg uruchomionej instancji LM Studio na hoście w trakcie okna zbierania dziennego (godz. 15:00).

---

## 5. Model Odporności i Retry

- Jeśli lokalne LM Studio nie odpowiada w ciągu 30 sekund: węzeł n8n ponawia próbę 2-krotnie z odstępem 5 sekund.
- W przypadku trwałej niedostępności lokalnego modelu, artykuł zapisywany jest ze statusem `COLLECTED` i `relevance_score = NULL`, umożliwiając ponowną ewaluację w kolejnym cyklu lub manualną ocenę w panelu operatorskim.

---

## 6. Diagram Sekwencji Przetwarzania AI

![Diagram 1](diagrams/adr-02-dwuetapowa-architektura-ai-routing-modeli-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "RSS Feed Reader" as RSS
participant "Węzeł Code (Filtr Daty)" as Code
participant "LM Studio (Qwen 2.5 7B)" as Qwen
participant "PostgreSQL" as PG
participant "Google Gemini" as Gemini
participant "Gmail Service" as Gmail

note over RSS, PG : Cykl Dzienny (godz. 15:00)
RSS -> Code : Lista nowych wpisów
Code -> Code : Odsiew wpisów > 48h
Code -> Qwen : Prompt oceny merytorycznej (JSON)
Qwen --> Code : { score: 9, reasoning: "..." }
Code -> PG : INSERT INTO newsletter_articles ON CONFLICT DO NOTHING

note over PG, Gmail : Cykl Tygodniowy (Wydanie)
PG -> Gemini : Top 30-40 artykułów (status = APPROVED)
Gemini --> Gemini : Selekcja 20 newsów i synteza Markdown
Gemini -> Gmail : Renderowany e-mail HTML
Gmail --> Gmail : Wysłanie do subskrybentów (BCC)
Gmail -> PG : UPDATE newsletter_articles SET sent_at = NOW()
@enduml
```

</details>

