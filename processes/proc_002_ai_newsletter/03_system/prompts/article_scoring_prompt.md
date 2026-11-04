---
id: "PROC-002-PROMPT-01"
process_id: "proc_002_ai_newsletter"
type: "PROMPT_SPEC"
phase: "03_system"
title: "Specyfikacja Promptu AI: Ocena i scoring artykułu technologicznego (Qwen 2.5 7B)"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "system-analyst"
traceability:
  implements_requirements: ["R-03", "R-04"]
  upstream_documents: ["PROC-002-HLD", "PROC-002-ADR-02"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# Specyfikacja Promptu AI: Ocena merytoryczna artykułu (Qwen 2.5 7B)

Powiązanie z krokiem n8n: `A.4` (Węzeł HTTP Request / OpenAI Chat Model do LM Studio).

---

## 1. Konfiguracja Modelu

| Parametr | Wartość | Uzasadnienie |
|---|---|---|
| **Dostawca / Host** | LM Studio (`http://host.docker.internal:1234/v1`) | `(D:raw/brief.md#quote="zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy")` |
| **Model** | `qwen2.5-7b-instruct-1m` | Wysoka precyzja, wsparcie JSON i polszczyzny |
| **Temperatura** | `0.1` | Determinizm oceniania i powtarzalność punktacji |
| **Format odpowiedzi** | `json_object` | Wymuszenie czystego JSON zgodnego ze schematem |
| **Maksymalna długość** | `256 tokenów` | Wymóg zwięzłości (wyłącznie ocena i 1 zdanie) |

---

## 2. Treść Promptu Systemowego (System Prompt)

```text
Jesteś rygorystycznym filtrem merytorycznym dla newslettera technologicznego.
Twoim zadaniem jest ocena potencjału artykułu w skali od 1 do 10 pod kątem zgodności z zainteresowaniami inżynierskimi odbiorcy.

Kategoria źródła: {{ $json.category }}
Priorytetowe zagadnienia (Interests):
{{ $json.interests }}

Zasady punktacji:
- 8-10: Artykuł bezpośrednio dotyczy priorytetowych tematów (konkretne wdrożenia, architektura systemowa, deep tech, modele AI, infrastruktura, optymalizacja, analizy ilościowe).
- 5-7: Pokrewny temat technologiczny, ale ogólny, publicystyczny lub częściowo marketingowy.
- 1-4: Szum, popkultura, plotki sprzętowe, powierzchowne recenzje konsumenckie, reklamy, spekulacje giełdowe.

Odpowiedz wyłącznie poprawnym obiektem JSON:
{
  "score": <liczba całkowita 1-10>,
  "reasoning": "<1 zdanie uzasadnienia po polsku>"
}
```

---

## 3. Treść Promptu Użytkownika (User Prompt)

```text
Tytuł: {{ $json.title }}
Fragment: {{ $json.content ? $json.content.slice(0, 10000) : '' }}
```

---

## 4. Walidacja Syntaktyczna (JSON Schema)

Odpowiedź modelu musi być w 100% zgodna ze schematem `schemas/article_scored.schema.json`.
Wszelkie znaczniki markdown (np. ````json`) są eliminowane przez natywny tryb JSON API.

