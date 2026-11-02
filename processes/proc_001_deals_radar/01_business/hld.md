---
id: "PROC-001-HLD"
process_id: "proc_001_deals_radar"
type: "HLD"
phase: "01_business"
title: "Analiza Biznesowa: System monitorowania i ewaluacji promocji AI (Deals Radar)"
version: "1.0.0"
created_at: "2026-11-01"
updated_at: "2026-11-01"
author: "ba-analyst"
traceability:
  implements_requirements: []
  upstream_documents: ["raw/brief.md", "raw/wywiad-01.md"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks:
  - id: "R-BIZ-01"
    desc: "Zalew fałszywych okazji i referral spamu obniżający zaufanie do powiadomień"
    impact: "HIGH"
    probability: "HIGH"
    mitigation: "Wielostopniowa weryfikacja merytoryczna i analiza reakcji społeczności"
  - id: "R-BIZ-02"
    desc: "Brak reakcji na krytyczne błędy cenowe w krótkim oknie czasowym (np. <15 min)"
    impact: "HIGH"
    probability: "MEDIUM"
    mitigation: "Priorytetowy kanał powiadomień Push o statusie natychmiastowym"
---

# Dokument Analizy Biznesowej (HLD): Deals Radar (Monitor Promocji AI)

---

## 1. Cel Biznesowy i Kontekst (Business Case)

### 1.1 Problem biznesowy
Oferty subskrypcyjne na modele i usługi AI (ChatGPT Plus/Team, Claude Pro, Perplexity Pro, Google One AI Premium, pakiety API credits oraz licencje LTD) pojawiają się w wielu rozproszonych kanałach. Okazje cenowe, błędy taryfowe oraz oferty partnerskie (bundling) charakteryzują się bardzo krótkim czasem dostępności (często od kilkunastu minut do kilku godzin). Ręczne monitorowanie forów, agregatorów i mediów społecznościowych jest czasochłonne, a większość wątków stanowią niezweryfikowane linki afiliacyjne lub oferty wygasłe.

### 1.2 Cel wdrożenia
Zautomatyzowane pozyskiwanie, weryfikacja jakościowa oraz natychmiastowe alarmowanie o anomaliach cenowych i okazjach subskrypcyjnych AI, aby umożliwić skorzystanie z promocji przed ich wygaśnięciem lub naprawieniem błędu taryfowego przez dostawcę.

### 1.3 Wskaźniki sukcesu (KPI)
- **KPI-1 (Czas reakcji):** Wykrycie i dostarczenie alertu o błędzie cenowym w czasie $\le$ 5 minut od publikacji w źródle pierwotnym.
- **KPI-2 (Trafność powiadomień - Precision):** $\ge$ 90% alertów natychmiastowych to działające, realne okazje (brak spamu i referrali).
- **KPI-3 (Oszczędność czasu):** Wyeliminowanie konieczności manualnego przeglądania forów i agregatorów.

---

## 2. Aktorzy i Role

| Rola / Aktor | Typ | Odpowiedzialność w procesie |
|---|---|---|
| **Właściciel / Użytkownik** | Człowiek wewnętrzny | Odbiorca alertów natychmiastowych oraz dziennych zestawień; podejmuje decyzję o zakupie. |
| **Społeczność źródłowa** | Człowiek zewnętrzny | Użytkownicy portali (Pepper, Reddit) oceniający okazję i zgłaszający błędy lub potwierdzający działanie w komentarzach. |
| **Agregatory & Fora** | System zewnętrzny | Źródła danych wejściowych o promocjach (Pepper.pl, MyDealz.de, HotUKDeals, Reddit, AppSumo). |
| **Dostawcy usług AI** | Podmiot rynkowy | Dostawcy narzędzi i modeli (OpenAI, Anthropic, Google, Perplexity itp.) wprowadzający promocje. |

---

## 3. Granice Procesu (Scope)

### 3.1 W zakresie (In-Scope)
- Monitorowanie dedykowanych kanałów tematycznych AI (promocje, subskrypcje, błędy taryfowe, pakiety bundlingowe).
- Filtracja wstępna (odrzucanie duplikatów oraz wątków niezwiązanych z tematyką AI).
- Weryfikacja merytoryczna i ocena opłacalności znaleziska (scoring wartości).
- Natychmiastowe alarmowanie dla ofert o wysokim priorytecie / błędach cenowych.
- Gromadzenie ofert średniego priorytetu do zestawienia okresowego (digest).

### 3.2 Poza zakresem (Out-of-Scope)
- Automatyczny zakup subskrypcji lub dokonywanie płatności w imieniu użytkownika (decyzja finansowa należy w 100% do człowieka).
- Zakładanie kont u operatorów zagranicznych w sposób zautomatyzowany.
- Monitorowanie sprzętu fizycznego (GPU, laptopy) – monitorujemy wyłącznie oprogramowanie, subskrypcje, API i kredyty chmurowe.

---

## 4. Wymagania Biznesowe (Numerowane jednostki śledzenia)

- **R-01:** `(P:raw/brief.md#quote="Agregacja informacji o okazjach cenowych, błędach taryfowych, pakietach partnerskich (bundling) oraz ofertach subskrypcyjnych na usługi i modele AI")` System musi gromadzić informacje o okazjach cenowych na modele i usługi AI.
- **R-02:** `(P:raw/brief.md#quote="Weryfikacja techniczna i merytoryczna znalezisk (odsiewanie fake newsów, referral spamów, ofert wygasłych).")` System musi przeprowadzać automatyczną weryfikację merytoryczną eliminującą spam i nieaktywne oferty.
- **R-03:** `(P:raw/brief.md#quote="Ocena opłacalności (scoring wartości) oraz natychmiastowe powiadamianie o anomaliach cenowych")` System musi nadawać każdej ofercie znormalizowaną ocenę punktową (scoring).
- **R-04:** `(P:raw/brief.md#quote="Pepper.pl (wyszukiwania sparametryzowane pod słowa kluczowe: AI, ChatGPT, Gemini, Copilot, Perplexity), MyDealz.de, HotUKDeals.")` Źródła społecznościowe muszą obejmować agregatory zakupowe z dedykowanymi słowami kluczowymi.
- **R-05:** `(P:raw/brief.md#quote="Wybrane subreddity (np. r/ChatGPT, r/GoogleGeminiAI, r/LocalLLaMA) przez feed JSON/RSS lub API Reddita.")` Źródła dyskusyjne muszą obejmować wyselekcjonowane społeczności Reddit.
- **R-06:** `(P:raw/brief.md#quote="`deal_score >= 80` LUB `deal_type == price_error`: Natychmiastowy alert Push (np. n8n webhook -> Telegram/Discord/Pushover) z bezpośrednim linkiem i krótkim checklistem jak zrealizować.")` Oferty o scoringu $\ge$ 80 lub błędy cenowe muszą generować natychmiastowy alert Push z instrukcją realizacji.
- **R-07:** `(P:raw/brief.md#quote="`deal_score 50-79`: Agregacja do dziennego raportu / digestu (np. zapis do lokalnej bazy/notatek).")` Oferty o umiarkowanej atrakcyjności (50-79) muszą trafiać do raportu zbiorczego.
- **R-08:** `(P:raw/brief.md#quote="`< 50`: Odrzucenie (log audytowy).")` Oferty poniżej progu 50 punktów podlegają odrzuceniu z zachowaniem śladu audytowego.
- **R-09:** `(D:raw/wywiad-01.md#quote="1: Tak, Telegram jest ok, ale też dodatkowo Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma czy będą to pojedyńcze zadania per goldenshot")` Alerty natychmiastowe dla okazji krytycznych trafiają na Telegram oraz równolegle jako dedykowane zgłoszenie na dedykowanej tablicy w Plance.
- **R-10:** `(D:raw/wywiad-01.md#quote="2. Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma, czy będzie to np zadanie jako odnaczenie daty z listą podzadań dedykowanych danej promocji")` Zestawienie dzienne ofert (scoring 50-79) jest rejestrowane na dedykowanej tablicy w Plance (forma: data z listą podzadań lub pojedyncze zadania).
- **R-11:** `(D:raw/wywiad-01.md#quote="3: Zaczynamy od źródeł bezpłatnych")` W pierwszej iteracji (MVP) system przetwarza wyłącznie bezpłatne źródła danych (Pepper.pl RSS + Reddit feed).

---

## 5. Reguły Biznesowe (Business Rules)

1. **BR-01 (Priorytet Błędów Taryfowych):** Błąd taryfowy/cenowy (`price_error`) zawsze traktowany jest jako zdarzenie krytyczne i omija progi punktowe – wymaga natychmiastowej notyfikacji.
2. **BR-02 (Separacja Promocji od Referral Spam):** Wpisy zawierające wyłącznie prywatne kody polecające bez realnej obniżki bazowej są bezwzględnie odrzucane.
3. **BR-03 (Weryfikacja Społeczna):** Przed podniesieniem priorytetu oferty, proces uwzględnia sentyment komentarzy społeczności (np. czy inni użytkownicy potwierdzają pomyślne przejście płatności).

---

## 6. Diagram Przebiegu Biznesowego (High-Level Process Flow)

```mermaid
flowchart LR
    A["Bezpłatne Źródła Promocji<br><i>(Pepper RSS, Reddit JSON)</i>"] --> B["Ingestia i Odsiew Duplikatów"]
    B --> C["Analiza i Scoring Wartości"]
    C --> D{"Kwalifikacja Oferty"}
    D -->|Błąd cenowy LUB Score >= 80| E["Natychmiastowy Alert Push<br><i>(Telegram + Karta Planka)</i>"]
    D -->|Score 50 - 79| F["Zestawienie na Tablicy Planka<br><i>(Zadanie dzienne z checklistą)</i>"]
    D -->|Score < 50| G["Odrzucenie do Logu Audytowego"]
```

---

## 7. Rejestr Pytań Otwartych (O-n)

| ID Pytania | Treść pytania | Wymaganie | Status | Odpowiedź / Data |
|---|---|---|---|---|
| **O-1** | Jaki jest preferowany docelowy kanał dla alertów natychmiastowych? | R-09 | ROZSTRZYGNIĘTE | Telegram + zgłoszenie na tablicy Planka (2026-11-01) |
| **O-2** | Gdzie ma być prezentowany/gromadzony dzienny digest (scoring 50-79)? | R-10 | ROZSTRZYGNIĘTE | Dedykowana tablica w Plance (2026-11-01) |
| **O-3** | Które źródła stanowią zakres MVP? | R-11 | ROZSTRZYGNIĘTE | Wyłącznie źródła bezpłatne (Pepper + Reddit) (2026-11-01) |
