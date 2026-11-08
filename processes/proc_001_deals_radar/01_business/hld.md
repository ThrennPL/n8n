---
id: "PROC-001-HLD"
process_id: "proc_001_deals_radar"
type: "HLD"
phase: "01_business"
title: "Analiza Biznesowa: System monitorowania i ewaluacji promocji AI, IT & Gaming (Deals Radar)"
version: "1.4.0"
created_at: "2026-11-01"
updated_at: "2026-11-08"
author: "ba-analyst"
traceability:
  implements_requirements: []
  upstream_documents: ["raw/brief.md", "raw/wywiad-01.md", "raw/wywiad-02.md", "raw/wywiad-03.md", "raw/wywiad-04.md", "raw/wywiad-05.md"]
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
  - id: "R-BIZ-03"
    desc: "Przeciążenie kolejki LLM szumem asortymentowym (spożywka, odzież, drobnica)"
    impact: "HIGH"
    probability: "HIGH"
    mitigation: "Heurystyczny Pre-Filter w węźle Ingestii eliminujący 65% szumu przed modelem LLM"
---

# Dokument Analizy Biznesowej (HLD): Deals Radar (Monitor Promocji AI, IT & Gaming)

---

## 1. Cel Biznesowy i Kontekst (Business Case)

### 1.1 Problem biznesowy
Oferty subskrypcyjne na modele i usługi AI (ChatGPT Plus/Team, Claude Pro, Perplexity Pro, Google One AI Premium, API credits), promocje na sprzęt i komponenty IT (GPU, CPU, NVMe, laptopy, serwery Homelab) oraz gry cyfrowe i peryferia pojawiają się w wielu rozproszonych kanałach. Okazje cenowe i błędy taryfowe charakteryzują się bardzo krótkim czasem dostępności (często kilkanaście minut). Ręczne monitorowanie dziesiątek forów i agregatorów jest nieefektywne, a większość wątków stanowi szum asortymentowy (spożywka, ubrania, etui, scam) lub niezweryfikowane linki afiliacyjne.

### 1.2 Cel wdrożenia
Zautomatyzowane pozyskiwanie z wyselekcjonowanych źródeł, natychmiastowy heurystyczny odsiew szumu przed modelem AI, inteligentna ewaluacja jakościowa oraz powiadamianie o anomaliach cenowych i okazjach AI/IT/Gaming w celu natychmiastowej reakcji użytkownika.

### 1.3 Wskaźniki sukcesu (KPI)
- **KPI-1 (Czas reakcji):** Wykrycie i dostarczenie alertu o błędzie cenowym w czasie $\le$ 5 minut od publikacji w źródle pierwotnym.
- **KPI-2 (Trafność powiadomień - Precision):** $\ge$ 90% alertów natychmiastowych to działające, realne okazje (brak spamu i referrali).
- **KPI-3 (Efektywność przetwarzania GPU):** Eliminacja minimum 60% szumu asortymentowego na poziomie Pre-Filtera bez angażowania lokalnego modelu LLM.
- **KPI-4 (Oszczędność czasu):** Wyeliminowanie konieczności manualnego przeglądania forów i agregatorów.

---

## 2. Aktorzy i Role

| Rola / Aktor | Typ | Odpowiedzialność w procesie |
|---|---|---|
| **Właściciel / Użytkownik** | Człowiek wewnętrzny | Odbiorca alertów natychmiastowych oraz dziennych zestawień; konfiguruje reguły w Dashboardzie; podejmuje decyzję o zakupie. |
| **Społeczność źródłowa** | Człowiek zewnętrzny | Użytkownicy portali (Pepper, Reddit) oceniający okazję i zgłaszający błędy lub potwierdzający działanie w komentarzach. |
| **Agregatory & Fora** | System zewnętrzny | Źródła danych wejściowych (Pepper.pl kanały branżowe, Łowcy Gier, MyDealz.de Elektronik, Reddit buildapcsales/homelabsales, Product Hunt, Hacker News). |
| **Dostawcy usług & platformy** | Podmiot rynkowy | Dostawcy AI, platformy gier (Steam, GOG, Epic) oraz dystrybutorzy sprzętu wprowadzający promocje. |

---

## 3. Granice Procesu (Scope)

### 3.1 W zakresie (In-Scope)
- Monitorowanie wyselekcjonowanych kanałów branżowych: AI & Cloud, Hardware & Komponenty PC, Smart Home / Sieć / Homelab, Peryferia IT, Książki i Edukacja IT oraz Gry i Konsole.
- Heurystyczny Pre-Filter w locie odrzucający szum na podstawie czarnej listy słów (`GLOBAL_EXCLUSIONS`) w czasie 0 ms.
- Weryfikacja merytoryczna i ocena opłacalności znaleziska przez lokalny model LLM (Google Gemma 4 E4B).
- Natychmiastowe alarmowanie Push (Telegram + Planka) dla ofert spełniających progi punktowe per kategoria.
- Gromadzenie ofert o umiarkowanym priorytecie na dedykowanej tablicy Planka.
- Interfejs operatorski (Tools Dashboard Hub) do zarządzania źródłami i regułami wykluczeń w czasie rzeczywistym.

### 3.2 Poza zakresem (Out-of-Scope)
- Automatyczny zakup subskrypcji lub dokonywanie transakcji w imieniu użytkownika (decyzja finansowa w 100% po stronie człowieka).
- Zakładanie kont u operatorów i generowanie wirtualnych kart.
- Asortyment niezwiązany z profilem: klocki Lego, żywność, chemia domowa, odzież, kryminały, konta współdzielone do serwisów VOD/muzycznych.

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
- **R-10:** `(D:raw/wywiad-01.md#quote="2. Planc (dedykowane zgłoszenie na dedykowanej tablicy tylko pod ten proces) do ustalenia forma, czy będzie to np zadanie jako odnaczenie daty z listą podzadań dedykowanych danej promocji")` Zestawienie dzienne ofert (scoring 50-79) jest rejestrowane na dedykowanej tablicy w Plance.
- **R-11:** `(D:raw/wywiad-01.md#quote="3: Zaczynamy od źródeł bezpłatnych")` W pierwszej iteracji (MVP) system przetwarza wyłącznie bezpłatne źródła danych.
- **R-12:** `(P:raw/wywiad-05.md#quote="OK, to akceptuję zmiany w workflow. a co z dashbordem? Czy tam warto coś zmianić i czy ewentualne zmiany na dashbordzie mogą mieć skutem w workflow?")` System musi obsługiwać dwutorowy harmonogram ingestii (Tor Szybki 15 min dla okazji handlowych oraz Tor Spokojny 60 min dla forów technicznych) dla 10 wyspecjalizowanych kanałów.
- **R-13:** `(P:raw/wywiad-05.md#quote="W bazie Deals Radar mamy już ponad 8500 rekordów. Mślę, że warto zrobić analizę źródeł oraz efektywaności naszego mechanizmu. Zastanawiam się nad dodaniem kilku nowych źródeł ale nie wiem czy nie warto zamiest dodawać jakieś zamienić a może i to i to")` System musi eliminować szum w fazie ingestii w czasie 0 ms poprzez heurystyczny Pre-Filter czarnej listy, zapisując rekordy jako `status = 'IGNORED'` bez angażowania kolejki LLM.
- **R-14:** `(P:raw/wywiad-05.md#quote="Mnie nie interesuje Lego a przede wszystkim AI i to co jest związane z IT")` Profilowanie ofert musi ściśle koncentrować się na technologii AI, komponentach PC, sprzęcie Homelab, peryferiach oraz edukacji IT, z twardym wykluczeniem Lego, spożywki, odzieży i kryminałów.
- **R-15:** `(P:raw/wywiad-05.md#quote="Przydały by się jeszcze promki na gry")` System musi monitorować okazje gamingowe (Łowcy Gier, Pepper Gry) i wysyłać powiadomienia Telegram przy spełnieniu progu jakościowego.
- **R-16:** `(P:raw/wywiad-05.md#quote="OK, przejdźmy na zaproponowaną przez Ciebie tabelę. A co z tej części warto do nas zgarnąć?")` Konfiguracja źródeł, reguł wykluczeń i progów alertów musi być dynamicznie modyfikowalna z poziomu Tools Dashboard Hub i natychmiast uwzględniana przez mikroprocesy n8n.

---

## 5. Reguły Biznesowe (Business Rules)

1. **BR-01 (Priorytet Błędów Taryfowych):** Błąd taryfowy/cenowy (`price_error`) zawsze traktowany jest jako zdarzenie krytyczne i omija progi punktowe – wymaga natychmiastowej notyfikacji.
2. **BR-02 (Separacja Promocji od Referral Spam):** Wpisy zawierające wyłącznie prywatne kody polecające bez realnej obniżki bazowej są bezwzględnie odrzucane.
3. **BR-03 (Weryfikacja Społeczna):** Przed podniesieniem priorytetu oferty, proces uwzględnia sentyment komentarzy społeczności.
4. **BR-04 (Heurystyczny Pre-Filter Zero-Waste GPU):** Rekordy zawierające frazy z czarnej listy wykluczeń są oznaczane jako `status: 'IGNORED'` na etapie ingestii i nie trafiają do kolejki NEW.
5. **BR-05 (Selektywne Progi Notyfikacji):** Kategoria `ai_services` i `hardware_it` wymagają `deal_score >= 80`, a kategoria `gaming` wymaga `deal_score >= 85` do wyzwolenia natychmiastowego alertu Push na Telegram.

---

## 6. Diagram Przebiegu Biznesowego (High-Level Process Flow)

```mermaid
flowchart TD
    A1["Kanały Szybkie (co 15 min)<br><i>Pepper Elektronika, Komputery, Oprogramowanie, Gry, Łowcy Gier, MyDealz, buildapcsales</i>"] --> B["Ingestia i Normalizacja URL (Workflow A)"]
    A2["Kanały Spokojne (co 60 min)<br><i>Reddit homelabsales, Product Hunt Tech, Hacker News Show HN</i>"] --> B
    B --> C{"Heurystyczny Pre-Filter<br><i>(Czarna lista słów kluczowych)</i>"}
    C -->|Trafienie w wykluczenie| D["Zapis do bazy jako IGNORED<br><i>(0 ms, ominięcie GPU)</i>"]
    C -->|Czysty kandydat technologiczny| E["Zapis do bazy jako NEW<br><i>(Kolejka do analizy AI)</i>"]
    E --> F["Ewaluacja LLM Gemma 4 E4B (Workflow B)<br><i>(Scoring 1-100, ekstrakcja, JSON)</i>"]
    F --> G{"Routing Powiadomień (Workflow C)"}
    G -->|Błąd cenowy LUB Score >= Progu| H["Natychmiastowy Alert Telegram + Karta Planka"]
    G -->|Score 50 - 79| I["Zadanie Zbiorcze w Plance"]
    G -->|Score < 50| J["Status IGNORED (Log audytowy)"]
```

---

## 7. Rejestr Pytań Otwartych (O-n)

| ID Pytania | Treść pytania | Wymaganie | Status | Odpowiedź / Data |
|---|---|---|---|---|
| **O-1** | Jaki jest preferowany docelowy kanał dla alertów natychmiastowych? | R-09 | ROZSTRZYGNIĘTE | Telegram + zgłoszenie na tablicy Planka (2026-11-01) |
| **O-2** | Gdzie ma być prezentowany/gromadzony dzienny digest (scoring 50-79)? | R-10 | ROZSTRZYGNIĘTE | Dedykowana tablica w Plance (2026-11-01) |
| **O-3** | Które źródła stanowią zakres MVP? | R-11 | ROZSTRZYGNIĘTE | Wyłącznie źródła bezpłatne (Pepper + Reddit) (2026-11-01) |
| **O-4** | Czy stosować odrębne interwały dla źródeł szybkich i spokojnych? | R-12 | ROZSTRZYGNIĘTE | Tak: 15 min dla okazji handlowych, 60 min dla forów technicznych (2026-11-08) |
| **O-5** | Jak odciążyć GPU przed zalewem 60% ofert o charakterze szumu? | R-13 | ROZSTRZYGNIĘTE | Heurystyczny Pre-Filter w węźle Ingestii na czarnej liście regex (2026-11-08) |
| **O-6** | Czy system ma obsługiwać okazje gamingowe? | R-15 | ROZSTRZYGNIĘTE | Tak: kanały Łowcy Gier + Pepper Gry, min_score: 85, alert Telegram włączony (2026-11-08) |
