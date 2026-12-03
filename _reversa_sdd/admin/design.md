# Módulo `admin` — Design Técnico

## Interface
| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `AdminMasterPanel` | `(props: AdminMasterPanelProps)` | `JSX.Element` | Orquestra 8 sub-abas |
| `SaaSPlansTableView` | `()` | `JSX.Element` | Edição de planos SaaS |
| `SupabaseMigrationModal` | `(props: { isOpen, onClose })` | `JSX.Element \| null` | Wizard de 3 passos (`CREDENTIALS`, `SCHEMA`, `SYNC`) |

## Fluxo Principal
1. `AdminMasterPanel` carrega organizações, usuários, alunos, pagamentos e leads via `db.*` (`src/components/admin/AdminMasterPanel.tsx:83-89`).
2. Executa `db.verifyCadastrosIntegrity()` na inicialização e sob demanda em `runIntegrityScan`.
3. Delega operações específicas para modais (`OrganizationNewModal`, `OrganizationEditModal`, `SupabaseMigrationModal`, etc.).

## Dependências
- `lib/storage.ts`, `lib/saasPlans.ts`, `lib/supabaseMigration.ts`, `common/CouponsManager.tsx`.

## Decisões de Design Identificadas
| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Sub-abas internas sem roteador externo | `AdminMasterPanel.tsx:91` | 🟢 |
