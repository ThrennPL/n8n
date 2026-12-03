
# Reguła Jakości Inżynierskiej: Diagramy PlantUML, Dokumentacja i Kryteria AC

1. **Standard diagramów (PlantUML):**
   - Wszystkie nowe diagramy w dokumentacji i szablonach tworzymy w **PlantUML** jako bloki ```` ```plantuml ```` bezpośrednio w plikach Markdown.
   - Każdy diagram musi spełniać checklistę jakościową:
     - jeden spójny kierunek przepływu (`top to bottom direction` lub `left to right direction`),
     - w razie zbyt dużego zagęszczenia podziel diagram na przegląd i szczegóły,
     - etykieta na każdej krawędzi / przejściu,
     - maksymalnie ~15 węzłów na jednym diagramie,
     - nazwy produktów tylko na węzłach-produktach; role domenowe nazywamy domenowo,
     - w diagramach kroków ID węzłów (`N.1`, `EX.1`) muszą odpowiadać nagłówkom `### X.n` w dokumencie.

2. **Nawigacja w specyfikacjach kroków (`03_system/steps/*.md`):**
   - Dokument specyfikacji kroków zawiera na początku **Indeks kroków** (`ID (link) | Krok | Pas | Stan`).
   - Każdy krok `### X.n` posiada stałą kotwicę HTML tuż przed nagłówkiem (np. `<a id="n1"></a>`), niezmienianą przy edycji tytułu kroku.

3. **Kryteria akceptacji (`AC`) i makiety przed kodem:**
   - Kryteria akceptacji w nowych specyfikacjach formułujemy obserwowalnie w stylu **„Mając… / Kiedy… / Wtedy…”**.
   - Dla nowych przepływów UI lub złożonych formularzy w `tools/dashboard/` przygotowujemy statyczną makietę/draft przed właściwą implementacją.

4. **Aktualna dokumentacja techniczna i pochodzenie artefaktów:**
   - Przed użyciem składni API, zewnętrznych bibliotek lub węzłów n8n weryfikujemy aktualną dokumentację wersji używanej w projekcie (bez zgadywania parametrów z pamięci; bez wysyłania sekretów lub prywatnego kodu do narzędzi wyszukiwania).
   - Przetwarzane artefakty i wyniki workflow powinny zapisywać wymagane kontraktem pochodzenie (źródło/ID, czas wykonania, wersję workflow), aby operator mógł odtworzyć przyczynę wyniku bez historii czatu.
