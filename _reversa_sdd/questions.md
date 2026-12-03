# Perguntas para Validação Humana — site-alex

> Gerado pelo **Reviewer (Reversa v1.3.6)** em 2026-12-01.

1. **[Crítico — `admin` / `lib`]** A transição de status de organização `ATIVO` → `VENCIDO` → `BLOQUEADO` é feita exclusivamente de forma manual pelo `SUPER_ADMIN` no `AdminMasterPanel`, ou existe algum job/webhook externo (ex.: n8n/Supabase Edge Function) que executa esse bloqueio?
2. **[Moderado — `lib`]** Em produção, o **Firebase/Firestore** ainda recebe gravações ativas ou o **Supabase** já é 100% a fonte principal de verdade?
3. **[Moderado — `auth`]** Há previsão de reativação do login/cadastro via **Google OAuth** (desabilitado no commit `04e4d04`)?
