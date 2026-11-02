---
id: "PROC-001-ADR-03"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Dobór Modeli LLM, Budżet Kontekstu (40k) i Rate-Limiting"
version: "1.0.0"
created_at: "2026-11-01"
updated_at: "2026-11-01"
author: "solution-architect"
traceability:
  implements_requirements: ["R-02", "R-03"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-03: Dobór Modeli LLM, Budżet Kontekstu (40k) i Kontrola Kosztów

---

## 1. Kontekst i Problem (Context)

Ekstrakcja struktury oferty (cena nominalna, promocyjna, rabat, rodzaj okazji, ryzyko i scoring 1-100) wymaga modelu o wysokich zdolnościach wnioskowania i przestrzegania schematów Structured Outputs (JSON Schema).
Wyzwania techniczne:
1. Koszt i limity tokenów w chmurze przy ciągłym monitoringu forów.
2. Wielkość okna kontekstowego: pojedynczy wątek na Pepperze lub Reddicie może zawierać dziesiątki lub setki komentarzy użytkowników.
3. Czy okno kontekstowe **40k tokenów** na lokalnym serwerze LM Studio jest wystarczające?

---

## 2. Analiza Budżetu Kontekstu (Context Budget Calculation)

Szacunkowe zużycie tokenów dla pojedynczej okazji wraz z dyskusją społeczności:

| Składnik promptu | Typowa wielkość | Zużycie tokenów |
|---|---|---|
| **System Prompt + JSON Schema** | ~ 400 słów | ~ 600 tokenów |
| **Treść właściwa posta (Tytuł + Opis)** | 200 – 1 000 słów | 300 – 1 500 tokenów |
| **Wyselekcjonowane komentarze (Top 15–20)** | 1 000 – 3 000 słów | 1 500 – 4 500 tokenów |
| **Metadata (oceny punktowe, data, autor)** | ~ 100 słów | ~ 150 tokenów |
| **ŁĄCZNIE NA 1 OKAZJĘ:** | - | **2 500 – 6 750 tokenów** |

### Wniosek dot. okna 40k tokenów:
Okno **40 000 tokenów (40k)** zapewnia **ponad 6-krotny margines bezpieczeństwa** dla pojedynczej okazji.
Ponadto:
- Wartość 40k jest optymalna dla lokalnego serwera LM Studio (mieści się w pamięci VRAM GPU, bufor KV-cache nie spowalnia inferencji).
- Ładowanie pełnych 100k+ tokenów (z setkami jałowych komentarzy typu „dzięki”, „kupione”) degradowałoby uwagę modelu i drastycznie wydłużało czas odpowiedzi.

---

## 3. Strategia Selekcji Komentarzy (Heurystyka Jakościowa)

Zamiast przekazywać cały wątek „jak leci”, węzeł hydratacji w n8n stosuje filtr przed wysłaniem do LLM:
1. Pobranie maksymalnie **20 komentarzy o najwyższej liczbie polubień/upvote'ów**.
2. Priorytetyzacja komentarzy zawierających słowa kluczowe weryfikacji: `działa`, `kod`, `nie działa`, `anulowane`, `błąd`, `fake`, `revolut`, `vpn`, `subskrypcja`.
3. Obcięcie pojedynczego komentarza do max 500 znaków (eliminacja wklejania długich regulaminów).

---

## 4. Wybrana Decyzja (Decision)

`(D:DEC-001)` Wybrano model hybrydowy z priorytetem lokalnym:
1. **Model Główny (Primary):** **`qwen2.5-7b-instruct-1m`** w lokalnym LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`).
   - Przypięta konfiguracja: okno kontekstu = **40 960 tokenów**, `temperature = 0.0`.
   - Zapewnia zerowy koszt API, brak limitów TPM/RPM i pełną prywatność.
2. **Model Zapasowy (Fallback / Cloud):** **`gpt-4o-mini`** lub **`gemini-2.0-flash`**.
   - Aktywowany wyłącznie w razie niedostępności serwera lokalnego (np. kod błędu sieciowego / timeout > 45s).

---

## 5. Konsekwencje i Wpływ (Consequences)

- **Pozytywne:**
  - 100% niezależność od limitów i kosztów chmury przy codziennym monitoringu.
  - Szybka inferencja (model 7B na GPU/LM Studio przetwarza 4k tokenów w kilka sekund).
- **Negatywne / Obciążenia:**
  - Wymóg uruchomionej maszyny z LM Studio w sieci lokalnej.

---

## 6. Diagram Sekwencji Ewaluacji LLM z Fallbackiem (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant W as Worker n8n
    participant LM as LM Studio (Host: 1234)
    participant Cloud as Gemini Flash / OpenAI

    W->>W: Filtruj treść posta i top 20 komentarzy (< 7k tokenów)
    W->>LM: POST /v1/chat/completions (Qwen 2.5, temp=0, ctx=40k)
    alt LM Studio dostępne (Success)
        LM-->>W: JSON z wyekstrahowaną ofertą i scoringiem
    else Timeout / Błąd połączenia (Fallback)
        Note over W: Przełączenie na model chmurowy
        W->>Cloud: POST /v1/chat/completions (Gemini / GPT-4o-mini)
        Cloud-->>W: JSON z wyekstrahowaną ofertą i scoringiem
    end
    W->>W: Walidacja zgodności z JSON Schema
```

