---
description: "Rygor sekwencyjnego przechodzenia przez fazy SDLC i bramki jakościowe"
trigger: "always_on"
---

# Reguła SDLC: Sekwencja Faz i Zakaz Pomijania Kroków

1. Fazy muszą być realizowane w kolejności: `01_business` -> `02_architecture` -> `03_system` -> `04_development`.
2. Nie wolno rozpoczynać implementacji w n8n przed zakończeniem i zatwierdzeniem analizy systemowej (`03_system`).
3. Przejście do kolejnej fazy wymaga wpisu `ACCEPTED` w centralnym pliku `APPROVALS.md`.
4. Zakaz samodzielnego zatwierdzania statusu przez model AI – akceptacja należy wyłącznie do człowieka.

