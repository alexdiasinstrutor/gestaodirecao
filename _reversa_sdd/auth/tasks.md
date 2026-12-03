# Módulo `auth` — Tarefas de Implementação

## Pré-requisitos
- [ ] `db.getCurrentUser()` e `db.setCurrentUser()` implementados em `src/lib/storage.ts`

## Tarefas
- [ ] T-01, Implementar `LoginScreen` e `PasswordRecoveryModal`
  - Origem no legado: `src/components/auth/LoginScreen.tsx`
  - Critério de pronto: Login e recuperação operacionais sem botões Google (desabilitados)
  - Confiança: 🟢
- [ ] T-02, Implementar `InstructorRegisterModal`, `StudentSelfRegisterModal` e `StudentInviteModal`
  - Origem no legado: `src/components/auth/`
  - Critério de pronto: Deep-link de convite funcional
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Validar expiração de sessão de 60 minutos
- [ ] TT-02, Validar redirecionamento por papel (`SUPER_ADMIN`, `ALUNO`, `INSTRUTOR`)
