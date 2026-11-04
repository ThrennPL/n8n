# Faza 04: Development & Runtime (Tools Dashboard Hub)

Dokumentacja implementacji i architektury wykonawczej komponentu `tools_dashboard_hub`.

---

## 1. Struktura Komponentu

Kod wykonawczy panelu operatorskiego został podzielony na rdzeń i moduły:
- **`../core/`**:
  - `hub-server.js` – lekki serwer HTTP (Vanilla Node.js) realizujący routing API i serwowanie widoków,
  - `module-loader.js` – automatyczne wykrywanie modułów wtyczkowych z katalogu `modules/`,
  - `public/` – strona startowa Huba (Launcher kafelkowy), wspólne style oraz biblioteka `shared-kit.js`.
- **`../modules/`**:
  - `proc_001_deals_radar/` – referencyjny moduł panelu procesu Deals Radar z własnym manifestem, routerem i interfejsem.
- **`../Dockerfile`** & **`../docker-compose.yml`**:
  - Konteneryzacja w ultra-lekkim obrazie `node:20-alpine` współdzielącym sieć z n8n i PostgreSQL.
- **`../start-dashboard.ps1`**:
  - Skrypt uruchomieniowy dla lokalnego środowiska developerskiego (Dual-Runtime).

---

## 2. Weryfikacja Działania

- Testy składniowe JavaScript: `node -c` (zakończone sukcesem bez błędów).
- Test autodiscovery modułów: pomyślne załadowanie manifestu `proc_001_deals_radar`.
- Wsteczna kompatybilność: zachowanie wszystkich dotychczasowych endpointów `/api/*` jako aliasów.

