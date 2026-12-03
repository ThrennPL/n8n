---
id: "PROC-002-HLD"
process_id: "proc_002_ai_newsletter"
type: "HLD"
phase: "01_business"
title: "Analiza Biznesowa: Zautomatyzowany Newsletter Technologiczny AI z Kuracją Redakcyjną"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "ba-analyst"
traceability:
  implements_requirements: []
  upstream_documents: ["raw/brief.md"]
  downstream_documents: []
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks:
  - id: "R-BIZ-01"
    desc: "Zanurzenie odbiorców w powierzchownym szumie marketingowym zamiast twardej wiedzy inżynieryjnej"
    impact: "HIGH"
    probability: "MEDIUM"
    mitigation: "Preselekcja merytoryczna z wagami zgodności z taksonomią oraz redakcyjna weryfikacja HITL w panelu operatorskim"
  - id: "R-BIZ-02"
    desc: "Awaria lub zablokowanie pojedynczego kanału RSS powodująca przestój w dostarczaniu materiałów"
    impact: "MEDIUM"
    probability: "HIGH"
    mitigation: "Niezależna agregacja z wielu źródeł z wymogiem różnorodności wydań (min. 3 różne feedy w numerze)"
---

# Dokument Analizy Biznesowej (HLD): Newsletter Technologiczny AI

---

## 1. Cel Biznesowy i Kontekst (Business Case)

### 1.1 Problem biznesowy
Ewolucja technologii sztucznej inteligencji, modeli językowych, narzędzi programistycznych i chmurowych następuje w tempie uniemożliwiającym manualne śledzenie wszystkich istotnych publikacji. Inżynierowie i liderzy technologiczni poświęcają od kilku do kilkunastu godzin tygodniowo na przeglądanie dziesiątek rozproszonych portali, blogów inżynieryjnych i kanałów informacyjnych. Większość publikacji to powierzchowny szum marketingowy lub powtarzające się doniesienia prasowe. Równocześnie pełna automatyzacja tworzenia newslettera bez nadzoru człowieka niesie ryzyko publikacji halucynacji lub nieistotnych treści pod marką osobistą autora.

### 1.2 Cel wdrożenia
Wdrożenie zautomatyzowanego, dwuetapowego potoku agregacji, preselekcji i syntezy najważniejszych informacji technologicznych z rynkową kuracją redakcyjną (Human-in-the-Loop) w portalu operatorskim. System ma za zadanie dostarczać co tydzień wyselekcjonowane, wysokiej jakości kompendium wiedzy inżynieryjnej przy minimalnym nakładzie czasu redaktora.

### 1.3 Wskaźniki sukcesu (KPI)
- **KPI-1 (Oszczędność czasu kuracji):** Skrócenie czasu przygotowania cotygodniowego wydania newslettera z 4 godzin do maksymalnie 15 minut (czas potrzebny na przegląd w panelu operatorskim i akceptację).
- **KPI-2 (Różnorodność i jakość merytoryczna):** 100% wydań spełnia kryterium obecności materiałów z co najmniej 3 niezależnych źródeł, przy udziale żadnego źródła nieprzekraczającym 40% objętości.
- **KPI-3 (Pewność i kontrola wydań):** 0 przypadkowych wysyłek błędnych lub niesprawdzonych treści dzięki bramce akceptacji redaktora (Human-in-the-Loop) i funkcji podglądu na żywo (Live Preview).
- **KPI-4 (Efektywność kosztowa):** Zapewnienie zerowego lub minimalnego kosztu dziennej preselekcji poprzez wykorzystanie ekonomicznych modeli przetwarzania.
- **KPI-5 (Optymalizacja źródeł wejściowych):** Bieżące monitorowanie konwersji i wskaźnika akceptacji (Acceptance Rate) dla każdego feeda RSS w celu eliminacji źródeł o wysokim szumie (akceptacja < 15%) i promowania źródeł inżynieryjnych.

---

## 2. Aktorzy i Role

| Rola / Aktor | Typ | Odpowiedzialność w procesie |
|---|---|---|
| **Redaktor / Właściciel** | Człowiek wewnętrzny | Przegląda zebrane artykuły w panelu operatorskim, zatwierdza lub odrzuca pozycje, weryfikuje podgląd na żywo wydania i autoryzuje wysyłkę. |
| **Subskrybenci** | Człowiek zewnętrzny | Odbiorcy końcowi newslettera na zarejestrowanych adresach e-mail (lista dystrybucyjna). |
| **Wydawcy i Portale Branżowe** | System zewnętrzny | Źródła pierwotne udostępniające publikacje technologiczne poprzez kanały RSS. |
| **Arkusz Taksonomii i Źródeł** | System zewnętrzny | Centralny arkusz konfiguracyjny (Google Sheets) definiujący aktywne feedy oraz słowa kluczowe/interesy tematyczne. |
| **System Dystrybucji Poczty** | System zewnętrzny | Usługa pocztowa (Gmail API) realizująca fizyczne doręczenie wiadomości e-mail do subskrybentów. |

---

## 3. Granice Procesu (Scope)

### 3.1 W zakresie (In-Scope)
- Codzienne, zaplanowane pobieranie artykułów z kanałów RSS zdefiniowanych w centralnej taksonomii oraz walidacja ich dostępności i stanu technicznego (Healthcheck).
- Analityka efektywności źródeł (Source Efficiency) obejmująca zliczanie zebranych materiałów, wskaźnik akceptacji (% APPROVED vs % REJECTED) oraz średnią ocenę merytoryczną per feed.
- Wstępna filtracja i eliminacja duplikatów linków.
- Zautomatyzowana ocena merytoryczna w skali 1-10 pod kątem zgodności z zainteresowaniami technicznymi.
- Utrwalanie zebranych materiałów i historii wydań w centralnej relacyjnej bazie danych.
- Zapewnienie panelu operatorskiego do przeglądu zebranych newsów, kuracji indywidualnej oraz masowej (Bulk Actions: Approve/Reject All), pełnego stronicowania (Pagination), wizualizacji uzasadnienia oceny AI (Qwen Reasoning), podglądu treści artykułu oraz wygenerowanego e-maila.
- Cotygodniowa synteza wyselekcjonowanych 20 newsów z podziałem na sekcje merytoryczne i podsumowanie tygodnia.
- Bezpieczna wysyłka e-mail do listy dystrybucyjnej.

### 3.2 Poza zakresem (Out-of-Scope)
- Samodzielne pisanie pełnych artykułów publicystycznych przez AI (system tworzy zwięzłe syntezy i streszczenia ze wskazaniem źródeł).
- Automatyczne zarządzanie wypisami (Unsubscribe engine) i obsługa kampanii marketingowych CRM (zakres obejmuje zamkniętą grupę odbiorców).
- Płatne usługi scrapingowe wymagające omijania barier antybotowych (Cloudflare Turnstile itp.) – bazujemy wyłącznie na publicznych feedach RSS.

---

## 4. Wymagania Biznesowe (Numerowane jednostki śledzenia)

- **R-01:** `(P:raw/brief.md#quote="w n8n mam już definiowany proces do budowania newslettera technologicznego.")` System automatyzuje proces agregacji i publikacji newslettera technologicznego w podziale na zbieranie dzienne oraz wysyłkę tygodniową.
- **R-02:** `(P:raw/brief.md#quote="Źródła wejściowe: Lista feedów RSS oraz taksonomia zainteresowań pobierana z arkusza Google Sheets 'Newsletter AI'.")` Konfiguracja monitorowanych źródeł RSS oraz taksonomia dziedzinowa i tematy priorytetowe (Interests) pobierane są z centralnego arkusza konfiguracyjnego.
- **R-03:** `(P:raw/brief.md#quote="zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy")` Preselekcja i scoring merytoryczny artykułów w zbieraniu dziennym realizowane są przy użyciu ekonomicznego/lokalnego modelu, aby wyeliminować wysokie koszty stałe API.
- **R-04:** `(P:raw/brief.md#quote="Kryteria oceny: Selekcja artykułów technologicznych pod kątem istotności architektonicznej i inżynieryjnej w skali 1-10.")` Każdy pobrany artykuł podlega standaryzowanej ocenie w skali 1-10 pod kątem wagi inżynieryjnej i wdrożeniowej wraz z generowaniem 1 zdania uzasadnienia.
- **R-05:** `(D:raw/brief.md#quote="Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?")` Dane artykułów, ich oceny oraz stany cyklu życia przechowywane są w relacyjnej bazie danych PostgreSQL, zapewniając atomową deduplikację URL i pełną integrację z panelem operatorskim.
- **R-06:** `(D:raw/brief.md#quote="Ruszamy z Faza 1")` Proces udostępnia portal operatorski (Human-in-the-Loop) umożliwiający weryfikację zebranych artykułów, ręczną zmianę kwalifikacji, podgląd na żywo szablonu HTML oraz autoryzację wysyłki.
- **R-07:** `(P:raw/brief.md#quote="Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła).")` Gotowe wydanie newslettera składa się z maksymalnie 20 wyselekcjonowanych artykułów o ustrukturyzowanej formie (fakt, znaczenie inżynieryjne, źródło) z zachowaniem dywersyfikacji źródeł.
- **R-08:** `(P:raw/brief.md#quote="Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów.")` Dystrybucja gotowego wydania następuje bezpiecznym kanałem pocztowym do zdefiniowanej listy adresatów z obsługą odbiorców ukrytych (BCC).

---

## 5. Reguły Biznesowe (Business Rules)

1. **BR-01 (Kwalifikacja do Wydania):** Artykuł kwalifikuje się wstępnie do wydania cotygodniowego, jeśli uzyskał ocenę merytoryczną $\ge$ 8 lub został ręcznie oznaczony jako zatwierdzony (`APPROVED`) przez Redaktora w panelu operatorskim.
2. **BR-02 (Dywersyfikacja Wydawców):** Żadne pojedyncze źródło informacji (feed) nie może stanowić więcej niż 40% pozycji w danym wydaniu newslettera. W numerze muszą znaleźć się artykuły z co najmniej 3 różnych źródeł.
3. **BR-03 (Brak Duplikatów i Cykl Życia):** Artykuł o identycznym adresie URL nie może zostać wprowadzony ponownie do bazy. Artykuł, który został wysłany w poprzednim wydaniu, nie może zostać włączony do kolejnego numeru.
4. **BR-04 (Autoryzacja Dystrybucji):** Wysyłka masowa newslettera do subskrybentów wymaga akceptacji Redaktora lub następuje automatycznie w wyznaczonym oknie czasowym pod warunkiem pomyślnego wygenerowania podglądu spełniającego kryteria jakościowe.

---

## 6. Diagram Przebiegu Biznesowego (High-Level Process Flow)

![Diagram 1](diagrams/hld-1.svg)

<details>
<summary>Źródło diagramu (PlantUML)</summary>

```plantuml
@startuml

partition "Przebieg Dzienny: Pozyskanie i Selekcja" {
  start
  :Arkusz / Baza Konfiguracyjna (Feedy i Taksonomia);
  :Pobranie Artykułów RSS;
  :Odsiew Duplikatów URL;
  :Ekonomiczna Ocena Merytoryczna AI (1-10);
  :Zapis Artykułów z Oceną do Bazy;
}

partition "Przebieg Tygodniowy: Kuracja i Wydanie" {
  repeat
    :Panel Operatorski Redaktora (HITL);
    if (Weryfikacja i Wybór Artykułów) then (Zatwierdzone Score >= 8)
      :Synteza Tygodniowa AI (20 artykułów);
      :Generowanie Szablonu HTML i Podgląd na Żywo;
    endif
  repeat while (Decyzja Redaktora o Wysyłce) is (Wymagana korekta) not (Akceptacja)
  :Wysyłka Newslettera do Subskrybentów;
  stop
}
@enduml
```

</details>

---

## 7. Rejestr Pytań Otwartych (O-n)

*Brak otwartych pytań blokujących. Wszystkie założenia biznesowe zostały rozstrzygnięte w oparciu o materiały źródłowe i wytyczne Właściciela.*

| ID Pytania | Treść pytania | Wymaganie | Status | Data rozstrzygnięcia |
|---|---|---|---|---|
| - | Brak pytań otwartych | - | ROZSTRZYGNIĘTE | 2026-11-04 |

