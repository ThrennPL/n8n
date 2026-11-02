# Wywiad Architektoniczny Faza 02 (ADR) - Ustalenia dot. Bazy Danych

*Data: 2026-11-02*
*Uczestnicy: Grzegorz (Właściciel Projektu), solution-architect (AI)*

---

## Pytanie o wprowadzenie nierelacyjnej/relacyjnej bazy danych na Dockerze:

Pytanie: Czy wdrażamy dedykowaną bazę PostgreSQL w Dockerze jako trwałą szynę stanu, kolejkę zadań dla mikro-procesów oraz magazyn historii okazji i generowania digestu?

Odpowiedź Właściciela Projektu:
```text
Tak PostgreSQL to dobry pomysł, akceptuję
```

