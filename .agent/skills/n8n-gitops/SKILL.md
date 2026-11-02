---
name: n8n-gitops
description: "Obsługuje dwukierunkową synchronizację workflowów n8n (pull, push, list) z detekcją konfliktów wersji i sanityzacją sekretów."
---

# Skill: n8n GitOps Manager

Używaj tego skilla do komunikacji z API n8n (`http://localhost:5678`) przy użyciu klucza `N8N_LOCAL_API_KEY_TMD`.

## Dostępne operacje:

1. **Wylistowanie workflowów z n8n:**
   ```powershell
   powershell -File tools/n8n/sync-workflow.ps1 -Action list
   ```

2. **Pobranie workflow do repozytorium (z sanityzacją):**
   ```powershell
   powershell -File tools/n8n/sync-workflow.ps1 -Action pull -WorkflowId <ID> -Process <nazwa_procesu>
   ```

3. **Wypchnięcie workflow do n8n (ze sprawdzeniem konfliktów versionId):**
   ```powershell
   powershell -File tools/n8n/sync-workflow.ps1 -Action push -WorkflowId <ID> -Process <nazwa_procesu>
   ```

