# ADR 001 — Persistência Híbrida Local-First com Sincronização Supabase/Firebase

- **Status:** Aceito (Retroativo) 🟢
- **Evidências:** `src/lib/storage.ts`, `src/lib/supabaseAdapter.ts`, `src/lib/cloudOutbox.ts`, `src/lib/firebase.ts`, commits `bc35155`, `635c789`.

## Contexto
O sistema precisa operar em dispositivos móveis de instrutores em campo (aulas práticas com conectividade intermitente) sem perder dados de agenda, alunos ou check-in.

## Decisão
Adotar arquitetura **local-first** baseada em `localStorage` (`src/lib/storage.ts`) com fila de saída (`cloudOutbox.ts`), sincronização bidirecional com **Supabase** (PostgreSQL + RLS) e suporte auxiliar ao **Firebase/Firestore**, utilizando estratégia de *tombstone* (Cloud Vault) para evitar ressurreição de registros excluídos.

## Alternativas Consideradas
- Operação 100% online dependente de API REST síncrona (rejeitada pela instabilidade em campo). 🟡

## Consequências
- **Positivas:** Resposta imediata na UI e resiliência offline (PWA).
- **Negativas:** Maior complexidade na resolução de conflitos de sincronização e necessidade de ferramentas de diagnóstico (`SupabaseLiveView`, `SupabaseFlowTester`).
