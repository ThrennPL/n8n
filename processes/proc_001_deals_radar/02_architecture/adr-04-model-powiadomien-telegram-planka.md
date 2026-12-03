---
id: "PROC-001-ADR-04"
process_id: "proc_001_deals_radar"
type: "ADR"
phase: "02_architecture"
title: "Decyzja Architektoniczna: Model Integracji Powiadomień (Telegram & Planka Kanban)"
version: "1.0.0"
created_at: "2026-11-01"
updated_at: "2026-11-01"
author: "solution-architect"
traceability:
  implements_requirements: ["R-06", "R-07", "R-09", "R-10"]
  upstream_documents: ["PROC-001-HLD", "PROC-001-ADR-01"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# ADR-04: Model Integracji Powiadomień (Telegram & Planka Kanban)

---

## 1. Kontekst i Problem (Context)

Zgodnie z wymaganiami biznesowymi `R-06`, `R-07`, `R-09` oraz `R-10`, system musi realizować dwutorową strategię prezentacji:
1. **Kanał natychmiastowy (Push):** Dla okazji krytycznych (`deal_score >= 80` lub `price_error`), gdzie liczą się minuty.
2. **Kanał rejestru i digestu (Kanban):** Dla trwałego śledzenia zadań, oznaczania statusu („Skorzystano”, „Wygasła”) oraz agregacji okazji o umiarkowanym scoringu (50–79).

W architekturze należy zdefiniować:
- Strukturę dedykowanej tablicy w Plance (`http://localhost:3000`),
- Format i treść wiadomości Push w Telegramie.

---

## 2. Architektura Tablicy w Plance (Kanban Design)

Na instancji Planka tworzony jest dedykowany projekt **„Deals Radar”** z tablicą o 4 kolumnach:

```
┌─────────────────┬─────────────────┬─────────────────┬─────────────────┐
│ 🔥 ALERTY PILNE │ 📋 DO PRZEJRZENIA│ ✅ SKORZYSTANO  │ ⏳ WYGASŁE      │
│ (Score >= 80 /  │ (Digest 50-79)  │ (Archiwum       │ (Nieaktualne)   │
│  Price Errors)  │                 │  sukcesów)      │                 │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┤
│ [Karta 1...]    │ [Karta 3...]    │ [Karta 5...]    │ [Karta 7...]    │
│ [Karta 2...]    │ [Karta 4...]    │                 │                 │
└─────────────────┴─────────────────┴─────────────────┴─────────────────┘
```

### Format Karty w Plance:
- **Tytuł karty:** `[Score: XX] [Cena: X PLN] Nazwa Usługi - Tytuł okazji`
- **Opis:**
  - Link bezpośredni do oferty,
  - Cena nominalna vs promocyjna (% rabatu),
  - Podsumowanie i ocena ryzyka (Low/Med/High),
  - Checklista kroków do realizacji (np. „1. Włącz VPN”, „2. Wpisz kod XYZ”, „3. Anuluj autoodnawianie”).
- **Etykiety (Labels):** `Price Error` (czerwona), `Tier 1 AI` (niebieska), `LTD` (zielona).

---

## 3. Format Powiadomienia w Telegramie (Telegram Push Alert)

Wiadomość wysyłana przez bota n8n Telegram API:

```text
🔥 [DEALS RADAR] WYKRYTO OKAZJĘ AI! 🔥
--------------------------------------------------
🎯 Usługa: Perplexity Pro (Roczna subskrypcja)
💰 Cena: 0 PLN / rok (Cena nominalna: 960 PLN) [-100%]
⭐ Deal Score: 95/100 | Typ: partnership / bundle
⚠️ Ryzyko: NISKIE
--------------------------------------------------
📝 Opis:
Oferta w ramach promocji Revolut / Samsung. Potwierdzone działanie przez 40+ użytkowników.

⚡ Instrukcja realizacji:
1. Aktywuj kod w aplikacji Revolut Perks.
2. Zaloguj się na nowe konto Perplexity.
3. Wklej voucher i zweryfikuj zerową kwotę.

🔗 Link: https://pepper.pl/promocje/...
📌 Karta w Plance: http://localhost:3000/cards/...
```

---

## 4. Wybrana Decyzja (Decision)

`(D:raw/wywiad-01.md#quote="1: Tak, Telegram jest ok, ale też dodatkowo Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma czy będą to pojedyńcze zadania per goldenshot")` Wybrano architekturę **Telegram Push dla powiadomień natychmiastowych** oraz **Planka REST API do tworzenia pojedynczych kart per okazja**.

---

## 5. Model Idempotentności w Plance

- Przed wysłaniem zapytania `POST /api/cards`, n8n pobiera listę kart z danej tablicy.
- Jeśli opis karty zawiera unikalny hash `deal_hash`, operacja tworzenia jest pomijana (brak duplikatów).

---

## 6. Diagram Sekwencji Routingu Powiadomień (PlantUML)

![Diagram 1](diagrams/adr-04-model-powiadomien-telegram-planka-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml
autonumber
participant "Mikro-proces C (Router)" as R
participant "Telegram Bot API" as TG
participant "Planka API (localhost:3000)" as PL

R -> R : Analiza parametrów: deal_score i deal_type
alt deal_score >= 80 LUB price_error (Krytyczne)
    par Powiadomienie natychmiastowe
        R -> TG : sendMessage(format alertu z checklistą)
    else Rejestracja w Plance
        R -> PL : POST /api/cards (Kolumna: ALERTY PILNE)
    end
else deal_score w przedziale 50-79 (Średni priorytet)
    R -> PL : POST /api/cards (Kolumna: DO PRZEJRZENIA)
else deal_score < 50
    R -> R : Zrzut do logu audytowego (Skip)
end
@enduml
```

</details>

