---
id: "PROC-001-ADR-03"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Dobór Modeli LLM, Budżet Kontekstu (40k) i Kontrola Współbieżności GPU"
version: "1.4.0"
created_at: "2026-11-01"
updated_at: "2026-11-08"
author: "solution-architect"
traceability:
  implements_requirements: ["R-02", "R-03", "R-13", "R-14"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-03: Dobór Modeli LLM, Budżet Kontekstu (40k) i Kontrola Współbieżności GPU

---

## 1. Kontekst i Problem (Context)

Ekstrakcja struktury oferty (cena nominalna, promocyjna, rabat, kategoria asortymentowa, ryzyko i scoring 1-100) wymaga modelu o wysokich zdolnościach wnioskowania semantycznego oraz ścisłego przestrzegania schematów Structured Outputs (JSON Schema).
Wyzwania techniczne:
1. Koszt i limity tokenów w chmurze przy ciągłym monitoringu agregatorów.
2. Wielkość okna kontekstowego: pojedynczy wątek na Pepperze lub Reddicie może zawierać dziesiątki komentarzy.
3. Stabilność i narzut pamięci VRAM na karcie graficznej: lokalny serwer LM Studio wymaga ścisłej serializacji zapytań (max 1 współbieżna sesja inferencji), aby uniknąć błędów alokacji bufora KV-cache i `Channel Error`.

---

## 2. Analiza Budżetu Kontekstu (Context Budget Calculation)

Szacunkowe zużycie tokenów dla pojedynczej okazji wraz z dyskusją społeczności:

| Składnik promptu | Typowa wielkość | Zużycie tokenów |
|---|---|---|
| **System Prompt + Dynamiczne Kategorie** | ~ 450 słów | ~ 650 tokenów |
| **Treść właściwa posta (Tytuł + Opis)** | 200 – 1 000 słów | 300 – 1 500 tokenów |
| **Wyselekcjonowane komentarze (Top 15–20)** | 1 000 – 3 000 słów | 1 500 – 4 500 tokenów |
| **Metadata (oceny punktowe, data, autor)** | ~ 100 słów | ~ 150 tokenów |
| **ŁĄCZNIE NA 1 OKAZJĘ:** | - | **2 600 – 6 800 tokenów** |

### Wniosek dot. okna 40k tokenów:
Okno **40 000 tokenów (40k)** zapewnia **ponad 5-krotny margines bezpieczeństwa** dla pojedynczej okazji.
Ponadto:
- Wartość 40k jest w pełni stabilna dla lokalnego serwera LM Studio (mieści się w pamięci VRAM GPU, bufor KV-cache nie spowalnia inferencji).
- Ładowanie pełnych 100k+ tokenów (z setkami jałowych komentarzy) degradowałoby uwagę modelu i drastycznie wydłużało czas odpowiedzi.

---

## 3. Strategia Selekcji Komentarzy i Ochrona Kolejki

1. **Heurystyczny Pre-Filter w fazie Ingestii:** Odsiewa do 65% szumu (ADR-06) w 0 ms bez wywoływania modelu.
2. **Filtr hydratacji komentarzy:** Pobranie maksymalnie **20 komentarzy o najwyższej liczbie polubień/upvote'ów** z priorytetyzacją słów: `działa`, `kod`, `nie działa`, `anulowane`, `błąd`, `fake`.
3. **Serializacja inferencji (Single Concurrency):** Workflow B przetwarza oferty w pętli `SplitInBatches (batchSize: 1)` z wymuszeniem dokładnie 1 zapytania na raz do LM Studio, co gwarantuje 100% stabilności karty graficznej.

---

## 4. Wybrana Decyzja (Decision)

`(D:DEC-001)` Wybrano model hybrydowy z priorytetem lokalnym:
1. **Model Główny (Primary):** **`google/gemma-4-e4b`** w lokalnym LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`).
   - Przypięta konfiguracja: okno kontekstu = **40 960 tokenów**, `temperature = 0.0`.
   - Zapewnia zerowy koszt API, brak limitów TPM/RPM, pełną prywatność i szybkie generowanie deterministycznego formatu JSON.
   - Guardrail programistyczny: w Workflow B narzucono sekwencyjną pętlę (pojedynczy strumień inferencji na GPU).
2. **Model Zapasowy (Fallback / Cloud):** **`gemini-2.0-flash`** lub **`gpt-4o-mini`**.
   - Aktywowany wyłącznie w razie niedostępności serwera lokalnego (np. kod błędu sieciowego / timeout > 45s).

---

## 5. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - 100% niezależność od limitów i kosztów chmury przy codziennym monitoringu.
  - Szybka i stabilna inferencja modelu Gemma 4 E4B (czas odpowiedzi ~2-4s per deal).
  - Całkowite wyeliminowanie ryzyka przeciążenia pamięci VRAM i błędów równoległości w LM Studio.
- **Negatywne / Obciążenia:**
  - Wymóg uruchomionej maszyny z LM Studio w sieci lokalnej podczas sesji oceny.

---

## 6. Diagram Sekwencji Ewaluacji LLM z Fallbackiem (PlantUML)

![Diagram 1](diagrams/adr-03-modele-llm-routing-rate-limiting-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Worker n8n (Workflow B)" as W
participant "LM Studio (Gemma 4 E4B, Host: 1234)" as LM
participant "Gemini Flash / OpenAI" as Cloud

W -> W : Filtruj treść posta i top 20 komentarzy (< 7k tokenów)
W -> LM : POST /v1/chat/completions (Gemma 4 E4B, temp=0, ctx=40k)
alt LM Studio dostępne (Success)
    LM --> W : JSON ze scoringiem i kategorią
else Timeout / Błąd połączenia (Fallback)
    note over W : Przełączenie na model chmurowy
    W -> Cloud : POST /v1/chat/completions (Gemini / GPT-4o-mini)
    Cloud --> W : JSON ze scoringiem i kategorią
end
W -> W : Walidacja zgodności ze schematem deal_extracted
@enduml
```

</details>
