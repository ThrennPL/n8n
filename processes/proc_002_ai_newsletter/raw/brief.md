# Brief Biznesowy i Ustalenia Projektowe: Newsletter Technologiczny AI

*Identyfikator procesu:* `proc_002_ai_newsletter`  
*Właściciel:* Grzegorz Majewski  
*Data rejestracji:* 2026-11-04  

---

## 1. Zgłoszenie Właściciela i Ustalenia Wstępne

- "w n8n mam już definiowany proces do budowania newslettera technologicznego."
- "1. [LOC] Tygodniowy newssletter  AI - zbieranie dzinne"
- "2. Tygodniowy newssletter  AI - wysyłka"
- "zwróć uwagę na uużycie \"[LOC] Tygodniowy newssletter  AI - zbieranie dzinne\" bo jerst jeszcze jeden ale on używa modeli otwartych i jest zbyt kosztowy"
- "Zastanawiam się, że skoro mamy PostgrSQL to czy potrzebujemy Qdrant?"
- "Ruszamy z Faza 1"

---

## 2. Istniejące Zasoby i Źródła Informacji

W oparciu o pobrane z n8n workflowy źródłowe (workflow-collect-loc.json oraz workflow-delivery.json):
- "Źródła wejściowe: Lista feedów RSS oraz taksonomia zainteresowań pobierana z arkusza Google Sheets 'Newsletter AI'."
- "Kryteria oceny: Selekcja artykułów technologicznych pod kątem istotności architektonicznej i inżynieryjnej w skali 1-10."
- "Format docelowy: Cotygodniowy newsletter e-mail zawierający 20 wyselekcjonowanych artykułów ('Co się stało', 'Dlaczego to ważne', 'Źródło') podzielonych na sekcje, z zachowaniem różnorodności źródeł (min. 3 różne feedy, max 40% z jednego źródła)."
- "Odbiorcy: Dystrybucja wiadomości e-mail za pośrednictwem Gmail do zdefiniowanej listy adresatów."
