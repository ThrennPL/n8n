# Wywiad 05: Reorganizacja Źródeł AI/IT, Heurystyczny Pre-Filtering, Obsługa Gier i Optymalizacja GPU

**Data:** 2026-11-08  
**Uczestnicy:** Właściciel procesu (USER), Antigravity AI  

---

## 1. Kontekst i Analiza Wolumenu Bazy

W bazie zgromadzono ponad 8500 rekordów. Właściciel procesu zgłosił potrzebę weryfikacji efektywności:
> "W bazie Deals Radar mamy już ponad 8500 rekordów. Mślę, że warto zrobić analizę źródeł oraz efektywaności naszego mechanizmu. Zastanawiam się nad dodaniem kilku nowych źródeł ale nie wiem czy nie warto zamiest dodawać jakieś zamienić a może i to i to"

Przeprowadzona analiza 8 624 ofert ujawniła, że 59.7% rekordów to szum (`irrelevant`: czekolada, pieluchy, ubrania), który niepotrzebnie angażował model LLM na GPU przez ponad 21 godzin.

---

## 2. Profil Zainteresowań Właściciela i Odrzucenie Szumu

Właściciel przedstawił konfigurację referencyjną i sprecyzował swoje twarde preferencje domenowe:
> "Mnie nie interesuje Lego a przede wszystkim AI i to co jest związane z IT"
> "OK, przejdźmy na zaproponowaną przez Ciebie tabelę. A co z tej części warto do nas zgarnąć?"

Ustalono:
- **Bezwzględne wykluczenia (Blacklist):** Lego, artykuły spożywcze, chemia, odzież, kryminały, konta współdzielone VOD, oferty uszkodzone i zamienniki.
- **Aktywne profile celowe:** AI & Cloud & Hosting, Hardware & PC, Smart Home / Sieć / Homelab, Peryferia IT, Książki & Edukacja IT.

---

## 3. Decyzja o Dwutorowych Interwałach i Heurystycznym Pre-Filteringu

Właściciel procesu zapytał o sensowność per-source polling intervals:
> "Zamin zaakceptuję powiedz mi co z interwałałi czy w naszym przypadku ma ono sens czy wprowadzamy to później?"

Po przedstawieniu architektury dwutorowej (Tor Szybki 15 min dla feedów handlowych i Tor Spokojny 60 min dla forów technicznych w celu ochrony przed blokadą IP):
> "OK, to akceptuję zmiany w workflow. a co z dashbordem? Czy tam warto coś zmianić i czy ewentualne zmiany na dashbordzie mogą mieć skutem w workflow?"
> "Tak"

Zatwierdzono:
1. **Dwutorowy harmonogram:** 15 min (Pepper, Łowcy Gier, Reddit buildapcsales) oraz 60 min (Reddit homelabsales, Product Hunt, Hacker News).
2. **Heurystyczny Pre-Filter w locie:** Węzeł w Workflow A odsiewający szum w 0 ms na bazie czarnej listy regex (`GLOBAL_EXCLUSIONS`), oznaczający rekordy jako `status = 'IGNORED'` i nie obciążający kolejki NEW modelu LLM.
3. **Synchronizacja z Dashboardem:** Zarządzanie regułami, słowami wykluczającymi i feedami bezpośrednio w PostgreSQL z poziomu panelu webowego.

---

## 4. Rozszerzenie o Okazje Gamingowe (Gry i Konsole)

Właściciel procesu zażądał uwzględnienia promocji na gry:
> "Przydały by się jeszcze promki na gry"
> "Tak"

Zatwierdzono:
1. Dodanie kanałów: `Łowcy Gier` (`https://lowcygier.pl/feed/`) oraz `Pepper Gry` (`https://www.pepper.pl/rss/grupa/gry`).
2. Włączenie powiadomień Telegram dla kategorii `gaming` (`telegram_enabled: true`, próg `min_score: 85`).
3. Konfigurację słów kluczowych (Steam, GOG, Epic, Humble, PlayStation, Xbox, Switch) oraz wykluczeń antyfraudowych (`konto współdzielone`, `dostęp do konta`).
