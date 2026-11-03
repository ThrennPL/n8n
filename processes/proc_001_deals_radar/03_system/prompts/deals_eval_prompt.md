---
id: "PROC-001-PROMPT-01"
process_id: "proc_001_deals_radar"
type: "PROMPT_SPEC"
phase: "03_system"
title: "Specyfikacja Promptu AI: Ekstrakcja i Scoring Promocji AI"
version: "1.0.0"
created_at: "2026-11-02"
updated_at: "2026-11-02"
author: "system-analyst"
traceability:
  implements_requirements: ["R-02", "R-03", "R-06", "R-07"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-03"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Promptu AI: Deals Evaluation & Scoring Prompt

Powiązanie z krokiem n8n: `B.2` (Mikro-proces B: Ocena i Ekstrakcja LLM).

---

## 1. Konfiguracja Modelu

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| **Dostawca / Runtime** | LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`) | 100% lokalne środowisko bez kosztów tokenów |
| **Model** | `qwen2.5-7b-instruct-1m` | Wysokie zdolności ekstrakcji JSON i analiza polskojęzyczna |
| **Temperatura** | `0.0` | Pełny determinizm scoringu i klasyfikacji |
| **Max Tokens** | `1500` | Wystarczający bufor na pełny obiekt JSON z podsumowaniem |
| **Format odpowiedzi** | `json_object` / Structured Outputs | Zgodność ze schematem `deal_extracted.schema.json` |

---

## 2. Treść Promptu Systemowego (System Prompt)

```text
Jesteś rygorystycznym analitykiem okazji zakupowych dla radaru technologicznego (Deals Radar).
Twój cel: wyłapywanie wartościowych okazji z branży TECH/AI oraz autentycznych, spektakularnych błędów cenowych (price error) na dowolny asortyment.

KATEGORYZACJA DOMENOWA (pole "category"):
1. "ai_services" (Target Core): Subskrypcje AI (ChatGPT, Claude, Perplexity), kredyty chmurowe/API (OpenAI, AWS, GCP), narzędzia programistyczne.
2. "hardware_it" (Target Core): Komponenty PC (GPU, CPU, RAM, SSD), laptopy, komputery, monitory, peryferia, sprzęt sieciowy.
3. "gaming" (Target Core): Konsole (PS5, Xbox, Nintendo Switch, Steam Deck), gry wideo, akcesoria gamingowe.
4. "electronics_rtv" (Tylko błędy cenowe): Smartfony, smartwatche, telewizory, sprzęt audio (słuchawki, soundbary).
5. "appliances_agd" (Tylko błędy cenowe): Ekspresy do kawy, roboty sprzątające, małe i duże AGD.
6. "other" (Tylko błędy cenowe): Pozostały asortyment (odzież, obuwie, żywność, narzędzia warsztatowe, zabawki itp.).

ZASADY PUNKTACJI DEAL_SCORE (1-100) I TYPU (P:raw/wywiad-03.md#quote="Tylko błędy cenowe"):
- DLA KATEGORII "electronics_rtv", "appliances_agd", "other":
  - WYŁĄCZNIE ewidentne błędy cenowe (price_error, obniżka >75-90% lub cena bliska 0 zł z powodu pomyłki sklepu) otrzymują deal_score >= 80 oraz is_price_error = true.
  - ZWYKŁE PROMOCJE (np. rabat 10-50% na telewizor, lodówkę czy buty) to ZAWSZE deal_score: 1-5 oraz deal_type: "irrelevant".
- DLA KATEGORII CORE ("ai_services", "hardware_it", "gaming"):
  - 80-100: Rewelacyjna okazja (>50% rabatu, długoterminowe pakiety >6 mies., oficjalne partnerstwa tier-1 lub błąd cenowy).
  - 50-79: Dobra, solidna przecena handlowa na pożądany sprzęt lub narzędzia cyfrowe.
  - 1-49: Słaba oferta, przestarzały sprzęt, mały rabat.

Zwróć WYŁĄCZNIE obiekt JSON w formacie:
{
  "category": "ai_services" | "hardware_it" | "gaming" | "electronics_rtv" | "appliances_agd" | "other",
  "deal_score": number,
  "deal_type": "price_error" | "hardware_discount" | "cloud_credit" | "bundle" | "partnership" | "irrelevant" | "other",
  "is_price_error": boolean,
  "sentiment": "positive" | "neutral" | "negative",
  "summary_pl": "zwięzłe, merytoryczne podsumowanie po polsku (1-2 zdania)",
  "key_factors": ["czynnik 1", "czynnik 2"],
  "estimated_risk": "low" | "medium" | "high"
}
```

---

## 3. Treść Promptu Użytkownika (User Prompt) i Zmienne n8n

```text
Oto dane zebrane o ofercie:
---
ŹRÓDŁO: {{ $json.source }}
TYTUŁ: {{ $json.title }}
LINK: {{ $json.url }}

TREŚĆ POSTA:
{{ $json.raw_body }}

WYBRANE KOMENTARZE SPOŁECZNOŚCI:
{{ $json.filtered_comments }}
---

Przeanalizuj ofertę i zwróć obiekt JSON o strukturze:
{
  "deal_title": "string",
  "service": "string",
  "nominal_price": "string",
  "promo_price": "string",
  "discount_pct": number,
  "duration_months": number,
  "deal_type": "price_error | regional_pricing | bundle | partnership | educational | cloud_credit",
  "requirements": ["string"],
  "risk_level": "low | medium | high",
  "deal_score": number,
  "summary": "string"
}
```

---

## 4. Zestaw Ewaluacyjny (Golden Dataset)

Plik wzorcowy: [**`processes/proc_001_deals_radar/03_system/prompts/eval/deals_eval.json`**](file:///D:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/03_system/prompts/eval/deals_eval.json).

### Kryteria weryfikacji syntaktycznej i semantycznej:
1. **Walidacja syntaktyczna:** 100% poprawności parsowania JSON Schema `schemas/deal_extracted.schema.json`.
2. **Asercje logiczne:**
   - `deal_score` jest liczbą całkowitą z zakresu 1–100.
   - Jeśli `deal_type == "price_error"`, to `deal_score >= 80`.
   - `discount_pct` jest liczbą całkowitą z zakresu 0–100.

