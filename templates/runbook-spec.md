---
id: "PROC-XXX-RUN-01"
process_id: "proc_xxx_nazwa"
type: "RUNBOOK"
phase: "04_development"
title: "Runbook operacyjny: {{Nazwa procedury}}"
risk: "reversible" # read-only | reversible | destructive
hosts: ["n8n-prod"]
version: "1.0.0"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
verified_at: "YYYY-MM-DD"
author: "operator"
---

# Runbook operacyjny: {{Nazwa procedury}}

> Jedno lub dwa zdania: czego dotyczy procedura i w jakiej sytuacji operator ją uruchamia.

---

## 1. Kiedy uruchomić

- (D:DEC-xxx) Opis objawu, alertu lub zdarzenia wyzwalającego procedurę.

---

## 2. Warunki wejścia

- [ ] Potwierdzony dostęp do odpowiedniego środowiska (`hosts`).
- [ ] Brak trwającego równoległego wdrożenia lub naprawy.
- [ ] Wykonana kopia zapasowa / zrzut stanu (jeśli `risk != read-only`).

---

## 3. Podgląd skutków (wymagane dla `risk: destructive`)

- Zakres rekordów / plików / workflow, które zostaną zmodyfikowane lub usunięte.
- Sposób wykonania próby `dry-run` przed właściwą operacją.

---

## 4. Zatwierdzenie (wymagane dla `risk: destructive`)

- Wymagana zgoda Właściciela przed wykonaniem kroków mutujących (odnotowana z datą i zakresem).

---

## 5. Kroki procedury

1. **Krok 1:** Dokładna komenda lub akcja w UI n8n / CLI.
2. **Krok 2:** Kolejna czynność i oczekiwany komunikat pośredni.

---

## 6. Weryfikacja

- Jak jednoznacznie potwierdzić, że procedura zakończyła się sukcesem (logi, status workflow, wynik zapytania).

---

## 7. Wycofanie (Rollback)

- Kroki przywrócenia stanu sprzed procedury w razie niepowodzenia lub niepożądanych skutków.
