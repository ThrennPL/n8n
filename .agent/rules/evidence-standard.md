---
description: "Standard twardych dowodów dla faktów (P) i rejestru decyzji (D)"
trigger: "always_on"
---

# Reguła Dowodowa: Zakaz Zmyślania i Weryfikacja Źródeł

1. Każdy fakt `(P)` musi mieć format `(P:raw/plik.md#quote="dosłowny cytat")`. Jeśli nie możesz wskazać istniejącego pliku i dosłownego cytatu w `raw/`, punkt **musi** otrzymać status `(?)`.
2. Każda decyzja `(D)` musi odwoływać się do `DECISIONS.md` (`(D:DEC-xxx)`) lub dosłownego cytatu wypowiedzi człowieka.
3. Wiersz `DEC` i rejestr pytań `O-n` jest obowiązkowy dla każdego punktu oznaczonego `(?)`.
4. Zakaz modyfikacji i usuwania plików w `raw/` (katalog jest Append-Only).

