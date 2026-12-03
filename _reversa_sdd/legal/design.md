# Módulo `legal` — Design Técnico

## Interface
| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `loadLegalContracts` | `()` | `Promise<LegalContractVersion[]>` | Mescla `localStorage` e Supabase |
| `LegalDocument` | `props` | `JSX.Element` | Renderiza documento jurídico |
| `ContractReminder` | `props` | `JSX.Element` | Lembrete não-bloqueante |

## Fluxo Principal
1. Modelos em `src/legal/documentos_juridicos_plataforma/*.md` são interpolados com dados do cadastro/pacote.
2. `contractStore.ts` persiste versões em `agd_legal_contract_versions_v1` e aceites em `agd_legal_acceptances_v1`, sincronizando com Supabase quando autenticado.

## Dependências
- `lib/supabaseClient.ts`, `lib/supabaseAdapter.ts`, `types/index.ts`.
