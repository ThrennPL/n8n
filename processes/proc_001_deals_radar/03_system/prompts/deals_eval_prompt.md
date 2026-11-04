---
id: "PROC-001-PROMPT-01"
process_id: "proc_001_deals_radar"
type: "PROMPT_SPEC"
phase: "03_system"
title: "Specyfikacja Promptu AI: Dynamiczna Ekstrakcja, Kategoryzacja i Scoring Ofert v2.1"
version: "2.1.0"
created_at: "2026-11-02"
updated_at: "2026-11-04"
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

# Specyfikacja Promptu AI: Deals Evaluation & Scoring Prompt v2.1

Powiązanie z krokiem n8n: `B.2` (Mikro-proces B: Ocena i Ekstrakcja LLM) oraz modułem operatorskim Hub (`evaluateDealWithLLM`).

---

## 1. Konfiguracja Modelu

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| **Dostawca / Runtime** | LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`) | 100% lokalne środowisko bez kosztów tokenów i wycieku danych |
| **Model** | `qwen.qwen2.5-14b-instruct` | Model 14B zapewniający wysokie zdolności rozumowania semantycznego, deterministyczny JSON i poprawną kategoryzację |
| **Temperatura** | `0.0` | Pełny determinizm scoringu i klasyfikacji |
| **Max Tokens** | `1500` | Bufor na pełny obiekt JSON z metadanymi i podsumowaniem |
| **Format odpowiedzi** | `json_object` / Structured Outputs | Zgodność ze schematem `deal_extracted.schema.json` v2 |

---

## 2. Dynamiczny Montaż Promptu Systemowego (Dynamic Prompt Assembly)

Prompt systemowy jest składany dynamicznie w oparciu o konfigurację kategorii przechowywaną w PostgreSQL (`system_settings.CATEGORIES_CONFIG`). Każda kategoria zawiera precyzyjny opis domenowy (`description`), wstrzykiwany do sekcji kategoryzacji (Domain Grounding) oraz do listy wartości enum.

### Szablon Promptu Systemowego (System Prompt Template):

```text
Jesteś rygorystycznym analitykiem okazji zakupowych dla radaru technologicznego (Deals Radar).
Twój cel: wyłapywanie wartościowych okazji oraz autentycznych, spektakularnych błędów cenowych (price error) na dowolny asortyment.

RYGORYSTYCZNA KATEGORYZACJA DOMENOWA (pole "category"):
Przypisz ofertę do DOKŁADNIE JEDNEJ z poniższych kategorii, bazując na jej asortymencie:
{{ dynamic_categories_grounding }}

ZASADY PUNKTACJI DEAL_SCORE (1-100) I TYPU (P:raw/wywiad-03.md#quote="Tylko błędy cenowe"):
- KATEGORIE DOCELOWE / AKTYWNE (np. usługi AI, sprzęt IT, gaming, narzędzia, żywność, odzież itp.):
  - 80-100: Rewelacyjna okazja (>40-50% realnego rabatu, darmowy dostęp długoterminowy, błąd cenowy lub spektakularna oferta).
  - 50-79: Dobra, solidna przecena handlowa na wartościowy asortyment.
  - 1-49: Słaba oferta, przestarzały sprzęt/towar, znikomy rabat lub spam.
- SPEKTAKULARNE BŁĘDY CENOWE (price_error na dowolny asortyment):
  - Ewidentne pomyłki sklepu (obniżka >80% lub cena bliska 0 zł) otrzymują deal_score >= 80 oraz is_price_error = true.
- KATEGORIE OGÓLNE OGRANICZONE DO BŁĘDÓW CENOWYCH ("electronics_rtv", "appliances_agd", "other"):
  - Zwykłe promocje (rabat 10-40% na pralkę, telewizor czy hotel) to ZAWSZE deal_score: 1-5 oraz deal_type: "irrelevant".

EKSTRAKCJA DANYCH TRANSAKCYJNYCH:
- promo_price: Wykryta cena promocyjna z walutą (np. "219 zł", "£11.49", "0 zł") lub null.
- regular_price: Wykryta cena wyjściowa/przekreślona lub rynkowa (np. "399 zł") lub null.
- discount_pct: Obliczona lub podana wartość % rabatu (liczba całkowita 0-100) lub null.
- coupon_code: Wykryty kod rabatowy do wpisania w koszyku (np. "BLACKWEEK") lub null jeśli brak.
- merchant: Wykryty sklep/platforma (np. "Allegro", "Amazon", "AliExpress", "Humble Bundle") lub null.
- requirements: Lista warunków koniecznych (np. ["Wymaga Allegro Smart", "Start o 19:00", "Tylko dla nowych"]) lub [].
- verdict_rationale: 1 zwięzłe zdanie uzasadniające przyznany score i typ.

Zwróć WYŁĄCZNIE poprawny obiekt JSON:
{
  "category": {{ dynamic_categories_enum }},
  "deal_score": number,
  "deal_type": "price_error" | "hardware_discount" | "cloud_credit" | "bundle" | "partnership" | "irrelevant" | "other",
  "is_price_error": boolean,
  "sentiment": "positive" | "neutral" | "negative",
  "summary_pl": "zwięzłe, merytoryczne podsumowanie po polsku (1-2 zdania)",
  "key_factors": ["czynnik 1", "czynnik 2"],
  "estimated_risk": "low" | "medium" | "high",
  "promo_price": string | null,
  "regular_price": string | null,
  "discount_pct": number | null,
  "coupon_code": string | null,
  "merchant": string | null,
  "requirements": string[],
  "verdict_rationale": "krótkie uzasadnienie decyzji modelu"
}
```

---

## 3. Aktywne Kategorie w Bazie (Katalog Referencyjny)

1. `ai_services` (🤖 Usługi & Modele AI): Subskrypcje LLM, kredyty chmurowe API, asystenci kodowania.
2. `hardware_it` (💻 Sprzęt & Komponenty IT): GPU, CPU, RAM, dyski SSD/NVMe, laptopy, monitory.
3. `gaming` (🎮 Gry & Konsole): Konsole, pady, gry cyfrowe (Steam, GOG, Epic).
4. `electronics_rtv` (📺 Elektronika & RTV): Smartfony, smartwatche, telewizory, słuchawki.
5. `appliances_agd` (☕ Sprzęt Domowy / AGD): Ekspresy do kawy, roboty sprzątające, sprzęt domowy.
6. `other` (📦 Pozostałe / Inne): Pozostały asortyment.
7. `tools_home` (🛠️ Narzędzia): Elektronarzędzia, narzędzia ręczne, sprzęt ogrodowy, osprzęt warsztatowy.
8. `food_groceries` (🍕 Żywność & Gastronomia): Artykuły spożywcze, kody rabatowe na jedzenie z dowozem, vouchery sieci gastro.
9. `fashion_clothing` (🧥 Moda, Odzież & Obuwie): Odzież codzienna, outdoorowa/techniczna, obuwie sportowe i trekkingowe.

---

## 3. Treść Promptu Użytkownika (User Prompt)

```text
Przeanalizuj ofertę:
Źródło: {{ $json.source }}
Tytuł: {{ $json.title }}
Liczba komentarzy: {{ $json.num_comments }}
Opis:
{{ $json.description }}
```

---

## 4. Zestaw Ewaluacyjny (Golden Dataset)

Plik wzorcowy: [**`processes/proc_001_deals_radar/03_system/prompts/eval/deals_eval.json`**](file:///D:/grzegorz/programowanie/n8n/processes/proc_001_deals_radar/03_system/prompts/eval/deals_eval.json).

### Kryteria weryfikacji syntaktycznej i semantycznej:
1. **Walidacja syntaktyczna:** 100% poprawności parsowania JSON Schema `schemas/deal_extracted.schema.json`.
2. **Asercje logiczne i negatywne:**
   - Oferty kart SIM i internetu GSM otrzymują kategorię `other` oraz `deal_type: "irrelevant"` i `deal_score <= 5`.
   - Pakiety gier PC (Humble Bundle) otrzymują kategorię `gaming` (nigdy `ai_services`).
   - Urządzenia sportowe (bieżnie, rowery) otrzymują kategorię `other` (nigdy `hardware_it`).
   - Jeśli `deal_type == "price_error"`, to `deal_score >= 80` oraz `is_price_error == true`.
