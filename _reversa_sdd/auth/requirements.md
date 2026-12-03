# Módulo `auth` — Requisitos

## Visão Geral
Gerencia autenticação de usuários, verificação em duas etapas (2FA), recuperação de senha, cadastro de instrutores, convite/auto-cadastro de alunos por deep-link e mapa localizador de instrutores.

## Responsabilidades
- Autenticar usuários e persistir sessão local de 60 minutos.
- Acionar fluxo 2FA quando `user.twoFactorAtivo` for verdadeiro.
- Suportar auto-cadastro de aluno via parâmetros de URL (`instrutorId`, `cupom`, `convite`).

## Regras de Negócio
- Sessão no `localStorage` expira em 60 minutos (`src/App.tsx:54`). 🟢
- Login/cadastro via Google OAuth temporariamente desabilitado (commit `04e4d04`). 🟢
- Após login, `SUPER_ADMIN` vai para `ADMIN`; `ALUNO` para `StudentPortal`; demais para `DASHBOARD` (`src/App.tsx:116-119`). 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Autenticar usuário e iniciar sessão local | Must | `finalizeLogin` persiste usuário e carrega `Organization` |
| RF-02 | Exigir 2FA quando habilitado no usuário | Must | `pending2FAUser` abre `TwoFactorModal` antes de `finalizeLogin` |
| RF-03 | Capturar deep-link de convite de aluno | Should | `inviteParams` pré-preenche `StudentSelfRegisterModal` |

## Critérios de Aceitação
```gherkin
Dado um usuário com twoFactorAtivo = true
Quando submete credenciais válidas na LoginScreen
Então o sistema abre TwoFactorModal antes de finalizar a sessão
```
