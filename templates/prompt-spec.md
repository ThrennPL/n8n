---
id: "PROC-XXX-PROMPT-01"
process_id: "proc_xxx_nazwa"
type: "PROMPT_SPEC"
phase: "03_system"
title: "Specyfikacja Promptu AI: {{Nazwa promptu}}"
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
author: "system-analyst"
traceability:
  implements_requirements: ["R-02"]
  upstream_documents: ["PROC-XXX-STEPS"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Promptu AI: {{Nazwa Węzła / Promptu}}

Powiązanie z krokiem n8n: `N.2` (Węzeł AI Agent / Basic LLM Chain).

---

## 1. Konfiguracja Modelu

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| **Dostawca / Model** | `gpt-4o-2024-08-06` (przypięta wersja) | Wymóg determinizmu i Structured Outputs |
| **Temperatura** | `0.0` | Eliminacja losowości w przetwarzaniu danych biznesowych |
| **Max Tokens** | `1000` | Ograniczenie kosztów i zabezpieczenie przed pętlą |
| **Format odpowiedzi** | `json_object` / Structured Output | Wymuszenie ścisłego JSON Schema |

---

## 2. Treść Promptu Systemowego (System Prompt)

```text
Jesteś precyzyjnym asystentem analitycznym weryfikującym dane z faktur.
Twoim jedynym zadaniem jest wyekstrahowanie kluczowych pól z przekazanego tekstu i zwrócenie ich w formacie JSON zgodnym ze schematem.
Nigdy nie dodawaj komentarzy, wstępów ani znaczników markdown poza czystym JSON-em.
Jeśli jakieś pole jest nieczytelne, ustaw jego wartość na null.
```

---

## 3. Treść Promptu Użytkownika (User Prompt) i Zmienne n8n

```text
Oto treść dokumentu do przeanalizowania:
---
{{ $json.tresc_dokumentu }}
---
Zidentyfikowany kontrahent: {{ $json.kontrahent_nazwa }}
```

---

## 4. Schemat Wyjściowy (Output JSON Schema)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "numer_dokumentu": { "type": "string" },
    "kwota_netto": { "type": "number" },
    "kwota_vat": { "type": "number" },
    "kwota_brutto": { "type": "number" },
    "stawka_vat": { "type": "string", "enum": ["23%", "8%", "5%", "0%", "zw"] },
    "pozycje": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "nazwa": { "type": "string" },
          "ilosc": { "type": "number" },
          "cena_jednostkowa": { "type": "number" }
        },
        "required": ["nazwa", "ilosc", "cena_jednostkowa"]
      }
    }
  },
  "required": ["numer_dokumentu", "kwota_brutto", "pozycje"]
}
```

---

## 5. Zestaw Ewaluacyjny (Golden Dataset)

Plik z testami regresyjnymi i wzorcowymi danymi wejście-wyjście znajduje się w:
`processes/<nazwa_procesu>/03_system/prompts/eval/{{prompt_id}}.json`

Kryteria weryfikacji:
1. **Walidacja syntaktyczna (Bramka blokująca CI):** 100% zgodności ze schematem JSON Schema.
2. **Asercje deterministyczne:** `kwota_netto + kwota_vat == kwota_brutto` (z tolerancją zaokrąglenia 0.02 PLN).

