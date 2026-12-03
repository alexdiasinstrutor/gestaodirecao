# Módulo `auth` — Design Técnico

## Interface
| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `finalizeLogin` | `(user: User)` | `void` | Persiste sessão e define aba inicial |
| `LoginScreen` | `props` | `JSX.Element` | Tela de autenticação |
| `StudentSelfRegisterModal` | `props` | `JSX.Element` | Cadastro de aluno com `inviteParams` |

## Fluxo Principal
1. `App.tsx` inicializa `currentUser` via `db.getCurrentUser()`.
2. Sem sessão ativa, renderiza `LoginScreen` e modais de cadastro/recuperação.
3. Ao autenticar, `finalizeLogin` grava usuário no `localStorage` e direciona conforme `UserRole`.

## Dependências
- `lib/storage.ts`, `common/TwoFactorModal.tsx`, `legal/RegistrationTerms.tsx`.
