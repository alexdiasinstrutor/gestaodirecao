# Módulo `lib` — Design Técnico

## Interface
| Símbolo | Arquivo | Observação |
|---------|---------|------------|
| `db`, `initDatabase`, `syncFromSupabase` | `src/lib/storage.ts` | Motor local-first + sync |
| `canAccessModule`, `getSaaSPlans`, `saveSaaSPlan` | `src/lib/saasPlans.ts` | Gating de planos SaaS |
| `evaluateHardwareForLiveMap` | `src/lib/lessonCheckinService.ts` | Anti-falha GPS |
| `codeGuardAgent` | `src/lib/agents/codeGuardAgent.ts` | Snapshots e trava de integridade |

## Dependências
- `@supabase/supabase-js`, `firebase/firestore`, `jspdf`, `@google/genai`.
