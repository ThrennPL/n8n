# Wytyczne Inżynierskie Tworzenia Modułów Dashboardu (Developer Guidelines)

Niniejszy dokument określa procedurę implementacji modułu operatorskiego dla dowolnego procesu n8n (`proc_xxx_...`).

---

## 1. Zasada Nadrzędna (Zero Isolated Dashboards)

> **ZAKAZ:** Nigdy nie twórz osobnego serwera HTTP ani dedykowanego portu wewnątrz katalogu `processes/<process_id>/` ani ad-hoc w `tools/`.
> **NAKAZ:** Każdy panel operatorski procesu musi zostać zaimplementowany jako moduł wtyczkowy w katalogu:
> `tools/dashboard/modules/<process_id>/`

---

## 2. Struktura Modułu Procesu

Katalog modułu musi zawierać 3 pliki:
```text
tools/dashboard/modules/<process_id>/
├── manifest.json       # Deklaracja metadanych procesu dla Huba (zgodna z manifest.schema.json)
├── routes.js           # Rejestracja dedykowanych endpointów API procesu
└── public/
    └── index.html      # Widok interfejsu dedykowanego (Tailwind CDN, Dark theme, z przyciskiem powrotu)
```

---

## 3. Implementacja API (`routes.js`)

Plik `routes.js` eksportuje asynchroniczną funkcję rejestrującą trasy w dispatcherze Huba:
```javascript
module.exports = async function register(router, context) {
  const { pool, env } = context;

  // 1. Endpoint statystyk kafelka Huba (opcjonalny, wywoływany przez statusEndpoint z manifest.json)
  router.get('/api/<process_id>/status', async (req, res) => {
    // Zwróć obiekt z kluczowymi metrykami, np. { active: 10, errors: 0 }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ active: 5, total: 100 }));
  });

  // 2. Dedykowane endpointy danych
  router.get('/api/<process_id>/data', async (req, res) => {
    // Zapytanie SQL z puli pool
  });

  // 3. Akcje operatorskie (wyzwalanie webhooków n8n)
  router.post('/api/<process_id>/actions/trigger', async (req, res) => {
    const n8nBase = env.N8N_BASE_URL || 'http://localhost:5678';
    // Wywołanie webhooka n8n
  });
};
```

---

## 4. Standard Wizualny Interfejsu (Design System)

Wszystkie ekrany w `public/index.html` muszą stosować spójny standard:
1. **Header & Nawigacja:**
   - W lewym górnym rogu **musi** znajdować się przycisk powrotu do Huba:
     ```html
     <a href="/" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition border border-slate-700">
       <span>← Hub</span>
     </a>
     ```
2. **Paleta Barw:**
   - Motyw ciemny: `bg-slate-900 text-slate-100`, karty `bg-slate-800 border-slate-700`.
3. **Współdzielone Helpery (`shared-kit.js`):**
   - W nagłówku należy dołączyć skrypt wspólny: `<script src="/js/shared-kit.js"></script>`.
   - Zamiast pisać własne alerty:
     - `SharedKit.showToast('Operacja udana', 'success')`
     - `SharedKit.showToast('Błąd bazy danych', 'error')`
     - `SharedKit.openModal(title, jsonPayload)`
4. **Semantyka Statusów (Design Tokens):**
   - Oczekujące / Nowe: Bursztyn (`amber`)
   - Sukces / Przetworzone: Szmaragd (`emerald`)
   - Błędy / Pilne: Karmin (`rose`)
   - Neutralne / Ignorowane: Szary (`slate`)

