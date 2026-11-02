# BRIEF INICJUJĄCY: System monitorowania i ewaluacji promocji AI (Deals Radar)

## 1. Cel i Zakres Biznesowy
Celem jest zaprojektowanie i wdrożenie zautomatyzowanego workflow (lub zestawu współpracujących mikro-procesów), którego zadaniem jest:
1. Agregacja informacji o okazjach cenowych, błędach taryfowych, pakietach partnerskich (bundling) oraz ofertach subskrypcyjnych na usługi i modele AI (np. Google One AI Premium/Pro, ChatGPT Plus/Team, Claude Pro, Perplexity Pro, API credits, licencje LTD).
2. Weryfikacja techniczna i merytoryczna znalezisk (odsiewanie fake newsów, referral spamów, ofert wygasłych).
3. Ocena opłacalności (scoring wartości) oraz natychmiastowe powiadamianie o anomaliach cenowych (np. roczna/półtoraroczna subskrypcja za ułamek ceny).

---

## 2. Architektura Systemu i Źródła Danych (Inbound)

Zaprojektujcie architekturę modułową opartą na separacji ingestii, parsowania, ekstrakcji i powiadomień:

### Źródła pierwotne:
- **Kanały RSS/Atom:** Pepper.pl (wyszukiwania sparametryzowane pod słowa kluczowe: AI, ChatGPT, Gemini, Copilot, Perplexity), MyDealz.de, HotUKDeals.
- **REST API / Webhooks:** Wybrane subreddity (np. r/ChatGPT, r/GoogleGeminiAI, r/LocalLLaMA) przez feed JSON/RSS lub API Reddita.
- **Scraping selektywny / Headless:** Dedykowane sekcje promocji partnerów (np. oferty operatorów telco, strony promocyjne Chromebook/Samsung/Revolut Perks).
- **Repozytoria / Agregatory:** AppSumo LTD feed, bazy darmowych kredytów chmurowych (GCP/AWS/Azure credits).

---

## 3. Oczekiwany Pipeline Danych i Zadania dla Agentów

W ramach analizy podzielcie system na konkretne etapy i zaproponujcie dla każdego optymalne narzędzia oraz przepływy:

1. **Warstwa Ingestii (Data Ingestion & Deduplication):**
   - Mechanizm pull/push (częstotliwość odpytywania per źródło: od 5 min dla Pepper/Reddit do 12-24h dla agregatorów LTD).
   - Deterministyczna deduplikacja (haszowanie URL / normalizacja linków bez parametrów śledzących UTM/affiliate) – **zero użycia LLM na tym etapie**.
   - Warunkowy filtr słów kluczowych (regex / fuzzy match) do odrzucania nieistotnych wątków przed przekazaniem do modelu.

2. **Warstwa Ekstrakcji i Weryfikacji (Context Hydration & LLM Agent):**
   - Pobranie właściwej treści (surowy tekst wątku, komentarze użytkowników – weryfikacja czy społeczność potwierdza działanie oferty).
   - Ekstrakcja struktury JSON przez model:
     ```json
     {
       "deal_title": "string",
       "service": "string",
       "nominal_price": "float / currency",
       "promo_price": "float / currency",
       "discount_pct": "int",
       "duration_months": "int",
       "deal_type": "price_error | regional_pricing | bundle | partnership | educational | cloud_credit",
       "requirements": ["string"],
       "risk_level": "low | medium | high",
       "deal_score": "int (1-100)",
       "summary": "string"
     }
     ```
   - Reguły oceny: wyższe wagi dla błędów cenowych, długoterminowych pakietów (np. >6 mies.) i ofert tier-1 (Google, OpenAI, Anthropic).

3. **Warstwa Decyzyjna i Powiadomień (Routing & Alerting):**
   - Bramka decyzyjna (Quality Gate):
     - `deal_score >= 80` LUB `deal_type == price_error`: Natychmiastowy alert Push (np. n8n webhook -> Telegram/Discord/Pushover) z bezpośrednim linkiem i krótkim checklistem jak zrealizować.
     - `deal_score 50-79`: Agregacja do dziennego raportu / digestu (np. zapis do lokalnej bazy/notatek).
     - `< 50`: Odrzucenie (log audytowy).

---

## 4. Oczekiwane Artefakty Projektowe (Co macie dostarczyć)

W odpowiedzi oczekuję sformalizowanej analizy technicznej zawierającej:
1. **Diagram architektury przepływu (rekomendowany format: PlantUML / Mermaid):** Podział na proces ingestii, kolejkę zadań, węzły decyzyjne i interfejs wyjściowy.
2. **Dekonstrukcja na mikro-procesy:** Czy powinien to być jeden workflow typu monolith czy 2-3 mniejsze procesy (np. Worker Ingestii -> Kolejka/Baza pośrednia -> Worker Oceny LLM -> Notyfikator)? Uzasadnijcie wybór.
3. **Specyfikacja payloadu danych:** Przykładowe schematy JSON dla każdego etapu wymiany danych.
4. **Strategia odporności i limitów (Rate Limiting & Cost Control):** Jak zabezpieczyć źródła przed banem IP, jak uniknąć pętli tokenowych i który model (lokalny SLM vs szybki chmurowy model per token) powinien realizować ocenę.