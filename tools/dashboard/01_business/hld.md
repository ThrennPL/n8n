---
id: "HUB-HLD-01"
component_id: "tools_dashboard_hub"
type: "HLD"
phase: "01_business"
title: "Wysokopoziomowy Projekt Biznesowy: Globalny Portal Operatorski (Tools Dashboard Hub)"
version: "1.0.0"
created_at: "2026-11-04"
updated_at: "2026-11-04"
author: "solution-architect"
traceability:
  implements_requirements: ["HUB-R01", "HUB-R02", "HUB-R03", "HUB-R04", "HUB-R05", "HUB-R06"]
  upstream_documents: ["ustalenia-projektu.md"]
  downstream_documents: ["TOOLS-ADR-01"]
audit_summary:
  open_questions_count: 0
  unverified_facts_count: 0
risks: []
---

# HLD: Globalny Portal Operatorski (Tools Dashboard Hub)

---

## 1. Cel Biznesowy i Wizja

W ekosystemie inżynierii procesów n8n powstaje wiele zróżnicowanych przepływów danych (monitoring okazji, fakturowanie, synchronizacja wektorowa Qdrant, alerting techniczny). 
Uruchamianie osobnego serwera panelu operatorskiego dla każdego procesu prowadzi do:
- Fragmentacji portów sieciowych i chaosu operacyjnego,
- Zbędnego powielania kodu (HTML, boilerplate serwera HTTP, obsługa baz danych, toasty powiadomień),
- Trudności w monitorowaniu całego ekosystemu z jednego miejsca.

**Cel Biznesowy:**
Stworzenie scentralizowanego, jednolitego i wysoce responsywnego **Portalu Operatorskiego (Tools Dashboard Hub)** uruchamianego w kontenerze Docker, który:
1. Stanowi pojedynczy punkt wejścia (`Single Pane of Glass`) dla operatora procesów n8n,
2. Działa w modelu wtyczkowym (każdy proces n8n rejestruje swój dedykowany moduł i widok),
3. Narzuca spójny standard wizualny (Design System) i ergonomię pracy.

---

## 2. Aktorzy Systemowi

| Aktor | Rola i Uprawnienia |
|:---|:---|
| **Operator / Inżynier Automatyzacji** | Przegląda metryki procesów z poziomu Huba, przechodzi do widoków dedykowanych, wyzwala akcje natychmiastowe (webhooki), zarządza kolejkami i zatwierdza anomalie. |
| **Silnik n8n (Runtime)** | Odbiera żądania HTTP z portalu (wyzwalanie webhooków, kolejki naprawcze, manualne ewaluacje). |
| **Bazy Danych (PostgreSQL / Qdrant)** | Magazyny stanu, z których moduły portalu pobierają metryki w czasie rzeczywistym. |

---

## 3. Wymagania Funkcjonalne i Biznesowe

- **HUB-R01 (Centralny Launcher Procesów):** Pod adresem głównym (`/`) portal wyświetla kafelki wszystkich zarejestrowanych procesów wraz z nazwą, opisem, statusem operacyjnym i tagami technologicznymi.
- **HUB-R02 (Architektura Wtyczkowa):** Każdy proces rejestruje swój moduł poprzez kontrakt `manifest.json` oraz plik tras `routes.js`. Nowy moduł nie wymaga żadnej modyfikacji kodu rdzenia Huba.
- **HUB-R03 (Pełna Wsteczna Kompatybilność):** Wszystkie dotychczasowe funkcjonalności procesu `proc_001_deals_radar` (filtrowanie, paginacja, podgląd JSON z LLM, wyzwalanie webhooków B/C/D) muszą działać bez zakłóceń.
- **HUB-R04 (Spójny Standard UI):** Wszystkie widoki stosują ujednolicony standard (Tailwind Dark Theme Slate, semantykę kolorów statusów, układ nawigacyjny z przyciskiem powrotu do Huba).
- **HUB-R05 (Konteneryzacja i Współdzielenie Sieci):** Portal działa jako usługa w Dockerze w tej samej sieci co n8n i PostgreSQL, z automatycznym restartem i konfiguracją z pliku `.env`.
- **HUB-R06 (Dual-Runtime):** Możliwość uruchomienia serwera zarówno w Dockerze, jak i lokalnie w Node.js w celach szybkiego developmentu.

