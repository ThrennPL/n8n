---
id: "PROC-001-PROMPT-01"
process_id: "proc_001_deals_radar"
type: "PROMPT_SPEC"
phase: "03_system"
title: "Specyfikacja Promptu AI: Dynamiczna Ekstrakcja, Kategoryzacja i Scoring Ofert v2.3 (Gemma 4 E4B)"
version: "2.3.0"
created_at: "2026-11-02"
updated_at: "2026-11-08"
author: "system-analyst"
traceability:
  implements_requirements: ["R-02", "R-03", "R-06", "R-07", "R-13", "R-14", "R-15"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-03", "PROC-001-ADR-06"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Promptu AI: Deals Evaluation & Scoring Prompt v2.3

Powiązanie z krokiem n8n: `B.2` (Mikro-proces B: Ocena i Ekstrakcja LLM) oraz modułem operatorskim Hub (`evaluateDealWithLLM`).

---

## 1. Konfiguracja Modelu

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| **Dostawca / Runtime** | LM Studio (`${LM_STUDIO_URL:-http://localhost:1234}/v1`) | 100% lokalne środowisko bez kosztów tokenów i wycieku danych |
| **Model** | `google/gemma-4-e4b` | Wysoka efektywność inferencji (~2-4s/deal), wysoka jakość formatowania JSON i determinizm logiczny |
| **Temperatura** | `0.0` | Pełny determinizm scoringu i klasyfikacji |
| **Max Tokens** | `1500` | Bufor na pełny obiekt JSON z metadanymi i podsumowaniem |
| **Współbieżność** | `1 (sekwencyjna)` | Zabezpieczenie przed przepełnieniem pamięci VRAM GPU i błędami współbieżności |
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
- KATEGORIE DOCELOWE / AKTYWNE (usługi AI, sprzęt IT, gaming, narzędzia dev, książki IT itp.):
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
- merchant: Wykryty sklep/platforma (np. "Allegro", "Amazon", "AliExpress", "Humble Bundle", "Steam", "GOG") lub null.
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

1. `ai_services` (🤖 Usługi & Modele AI): Subskrypcje LLM, kredyty chmurowe API, asystenci kodowania (ChatGPT, Claude, Cursor, Copilot, Perplexity, RunPod, Hetzner, AWS, Azure).
2. `hardware_it` (💻 Sprzęt & Komponenty IT): GPU (RTX, Radeon), CPU (Ryzen, Intel Core Ultra), RAM DDR5, dyski SSD/NVMe, laptopy (MacBook, ThinkPad), minipc, monitory OLED.
3. `gaming` (🎮 Gry & Konsole): Gry cyfrowe (Steam, GOG, Epic, Humble Bundle), konsole (PlayStation, Xbox, Nintendo), akcesoria dla graczy.
4. `smart_home_network` (🏠 Smart Home & Homelab): Urządzenia Zigbee, UniFi, MikroTik, Home Assistant, serwery NAS, switche PoE, 10GbE, Proxmox.
5. `peripherals` (⌨️ Peryferia IT): Klawiatury mechaniczne, myszy bezprzewodowe (Logitech MX), słuchawki ANC.
6. `it_books` (📚 Książki & Edukacja IT): E-booki techniczne (Helion, Ebookpoint, Humble Bundle), kursy programowania, architektura systemów, devops.
7. `electronics_rtv` (📺 Elektronika & RTV - Tylko błędy cenowe): Telewizory, sprzęt audio.
8. `appliances_agd` (☕ AGD - Tylko błędy cenowe): Roboty sprzątające, ekspresy do kawy.
9. `other` (📦 Inne): Pozostały asortyment (kwalifikowany wyłącznie przy wystąpieniu błędu cenowego).
