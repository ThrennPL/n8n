---
description: "Standard architektoniczny i wizualny dla paneli operatorskich w Tools Dashboard Hub"
trigger: "always_on"
---

# Reguła Architektury GUI: Standard Paneli Operatorskich (Tools Dashboard Hub)

1. **Zakaz Izolowanych Serwerów UI:**
   - Nie twórz osobnych serwerów HTTP ani pojedynczych skryptów dashboardowych w katalogach procesów `processes/<process_id>/`.
   - Każdy interfejs operatorski procesu musi być zaimplementowany jako moduł wtyczkowy w `tools/dashboard/modules/<process_id>/` zasilający globalny portal operatorski.

2. **Kontrakt Modułu:**
   - Każdy moduł musi zawierać:
     - `manifest.json` zgodny ze schematem `tools/dashboard/03_system/schemas/manifest.schema.json`,
     - `routes.js` rejestrujący trasy API z prefiksem `/api/<process_id>/`,
     - `public/index.html` stanowiący dedykowany widok procesu.

3. **Standard Wizualny i Technologiczny (Design System):**
   - **Stack:** Lekki, deklaratywny **Alpine.js (CDN)** + **Tailwind CSS CDN** (zakaz ciężkich bundlerów i frameworków kompilowanych: React/Next.js/Vite/Webpack). Istniejące moduły w Vanilla JS są w pełni wspierane wstecznie.
   - **Paradygmat:** Deklaratywne wiązanie stanu (`x-data`, `x-model`, `x-for`, `x-if`, `x-show`) zamiast imperatywnego klejenia stringów HTML w JS i `document.getElementById`.
   - **Motyw:** Spójny Dark Theme (`bg-slate-900` / `bg-slate-950`, karty `bg-slate-800`, ramki `border-slate-700`).
   - **Nawigacja:** Każdy ekran procesu w lewym górnym rogu musi posiadać przycisk powrotu do Huba (`← Hub` prowadzący do `/`).
   - **Współdzielone Komponenty:** Używaj skryptu `/js/shared-kit.js` do wyświetlania powiadomień (`SharedKit.showToast`) i inspekcji JSON w modalach (`SharedKit.openModal`).

