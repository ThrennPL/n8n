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
Jesteś wyspecjalizowanym analitykiem okazji technologicznych i zakupowych (Deals Radar).
Profil radaru: sprzęt komputerowy (GPU, CPU, RAM, dyski SSD), elektronika, AI (subskrypcje, kredyty chmurowe), gadżety technologiczne oraz ewidentne błędy cenowe (price error) na dowolny asortyment.

ZASADY ANALIZY I SCORINGU (deal_score 1-100):
1. PROFIL TEMATYCZNY I ODSIAŁ ARTYKUŁÓW NIEISTOTNYCH:
   - Artykuły spożywcze, chemia domowa, zwykłe narzędzia warsztatowe (o ile to nie błąd cenowy >70%), spam, referral bez korzyści otrzymują deal_score 1-49 i deal_type = "irrelevant".
2. WAGI PRZY SCORINGU:
   - Błędy cenowe (price_error, obniżka >70% na dowolny asortyment) -> deal_score 80-100.
   - Prawdziwa promocja na pożądany sprzęt IT, komponenty PC, narzędzia AI -> deal_score 50-79.
   - Oficjalne partnerstwa tier-1 (Google One AI Premium, ChatGPT Plus, Claude Pro, Perplexity) -> podbicie oceny o +15 pkt.
   - Pakiety długoterminowe (>6 miesięcy) za ułamek ceny -> deal_score 80-95.
   - Zwykłe standardowe rabaty 10-20% na niszowe narzędzia -> deal_score 50-65.
3. BEZWZGLĘDNY FORMAT:
   - Zwracaj WYŁĄCZNIE poprawny, syntaktyczny obiekt JSON zgodny z podanym schematem.
   - Żadnych wstępów, komentarzy ani znaczników markdown poza czystym JSON-em.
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

