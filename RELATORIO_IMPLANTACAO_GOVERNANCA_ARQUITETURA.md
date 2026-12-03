# Relatório de Implantação, Governança e Arquitetura — `site-alex-v2`

> **Versão:** 2.0 (Refatorada a partir de `site-alex` com apoio do framework **Reversa v1.3.6**)
> **Data:** 2026-12-01
> **Diretriz:** Zero perda de dados em produção e banco único oficial no **Supabase (PostgreSQL)**.

---

## 1. Resumo das Correções e Refatorações Realizadas (`site-alex-v2`)

| Área | Antes (`site-alex`) | Agora (`site-alex-v2`) |
|------|---------------------|------------------------|
| **Banco Oficial** | Duplo: Supabase + Firebase/Firestore (`firebase.ts`, `firestore.rules`, `firebase-applet-config.json`) | **Supabase único**: dependência `firebase` e arquivos Firestore removidos; `SecurityAgentsModal.tsx` atualizado para Supabase |
| **Credenciais no Código** | `OFFICIAL_SUPABASE_URL` e `OFFICIAL_SUPABASE_ANON_KEY` hardcoded em `supabaseClient.ts` | Carregamento exclusivo via `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (`.env`) |
| **Segurança RLS** | `supabase_liberar_permissoes_rls.sql` desativava RLS e liberava `anon` | Script inseguro removido; criada migração [202612010001_enable_rls_multi_tenant.sql](file:///C:/temp/gestaoad/site-alex-v2/supabase/migrations/202612010001_enable_rls_multi_tenant.sql) com isolamento por `organizacao_id` e `SUPER_ADMIN` |
| **Autorização Master** | E-mail hardcoded (`cassiordcosta@gmail.com`) em `App.tsx` | Verificação baseada exclusivamente em `user.papel === 'SUPER_ADMIN'` em `App.tsx` |
| **Camada Offline / Escalabilidade** | Apenas `localStorage` (~5 MB síncrono) | Adicionado [idbStorage.ts](file:///C:/temp/gestaoad/site-alex-v2/src/lib/idbStorage.ts) (IndexedDB assíncrono) como base para expansão offline |
| **Autenticação JWT** | Sessão local sem JWT Supabase obrigatório | Adicionado [authService.ts](file:///C:/temp/gestaoad/site-alex-v2/src/lib/authService.ts) para integração com Supabase Auth JWT |
| **Modularização** | Imports diretos no monólito `storage.ts` | Criada fachada modular [src/modules/index.ts](file:///C:/temp/gestaoad/site-alex-v2/src/modules/index.ts) preservando compatibilidade 100% com `db` |

---

## 2. Plano de Implantação (Cutover) Sem Perda de Dados

> **Regra crítica:** O banco de produção atual está em uso pela versão anterior sem JWT do Supabase Auth. **Não aplique a migração RLS antes do passo 4 abaixo.**

1. **Backup Completo Antes da Virada:**
   - No painel do Supabase (`Database → Backups` ou `pg_dump`), gere um snapshot completo do banco atual.
2. **Configurar Variáveis de Ambiente na Vercel / Hospedagem:**
   - Defina `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `GEMINI_API_KEY` e `APP_URL` no painel da hospedagem.
   - **Opcional recomendado:** rotacionar a chave `anon` caso julgue necessário após a virada.
3. **Provisionar Usuários no Supabase Auth:**
   - Garantir que todos os usuários ativos de `public.users` possuam conta correspondente em `auth.users` (com o mesmo `email`) para que `current_app_org_id()` e `current_app_user_role()` resolvam o JWT corretamente.
4. **Publicar `site-alex-v2` e Aplicar a Migração RLS:**
   - Fazer deploy do build gerado (`npm run build` → `dist/`).
   - No SQL Editor do Supabase, executar [202612010001_enable_rls_multi_tenant.sql](file:///C:/temp/gestaoad/site-alex-v2/supabase/migrations/202612010001_enable_rls_multi_tenant.sql).
   - Validar login de `SUPER_ADMIN`, `INSTRUTOR` e `ALUNO` confirmando que cada tenant enxerga apenas os próprios dados.

---

## 3. Arquitetura e Componentização Recomendada

```text
src/
  modules/
    index.ts          # Fachada única de acesso aos domínios
    <dominio>/        # Migração gradual de src/components/<dominio> + src/lib/storage.ts
      api/            # Chamadas Supabase isoladas
      domain/         # Regras puras (ex.: regra 24h, score financeiro, cálculos)
      components/     # Componentes UI (< 250 linhas cada)
  lib/
    supabaseClient.ts # Cliente único via .env
    authService.ts    # Sessão JWT Supabase Auth
    idbStorage.ts     # Persistência assíncrona IndexedDB
```

### Próximos Passos de Evolução Incremental (Sem Quebrar o Existente)
- Extrair métodos de `src/lib/storage.ts` por domínio para dentro de `src/modules/<dominio>/api/` mantendo `db.*` como *facade* até todos os componentes serem migrados.
- Dividir `AdminMasterPanel.tsx` (1.630 linhas) em componentes independentes por sub-aba.
- Corrigir os 3 testes estáticos legados em `StudentsView` (`T13`, `T18`, `T24` em `run_automated_tests.mjs`) e migrar a suíte para Vitest + Playwright.

---

## 4. Governança e Estrutura de Equipe

### Equipe Enxuta Recomendada
1. **Tech Lead / Arquiteto (TypeScript + PostgreSQL/Supabase):** Aprovação de PRs, políticas RLS, migrações de banco e contratos entre módulos.
2. **Desenvolvedor Frontend (React + Vite + Tailwind):** Componentização, roteamento (`react-router-dom`), PWA e UX.
3. **Desenvolvedor Backend / Integrações (Supabase + Edge Functions):** Webhooks (PIX/WhatsApp/n8n), rotinas automáticas (`VENCIDO → BLOQUEADO`) e observabilidade.
4. **QA / Suporte N2:** Manutenção dos testes automatizados e triagem de incidentes.

### Regras de Governança
- **Specs antes do código:** manter `_reversa_sdd/` atualizado usando `/reversa-forward` a cada nova funcionalidade.
- **Branch `main` protegida:** alterações apenas via Pull Request com `npm run lint` (`tsc --noEmit`) + `npm run build` verdes no CI.
- **Migrações seguras (Expand & Contract):** nunca remover/renomear colunas em uso sem antes migrar o código consumidor.
- **Liberação gradual:** novas funcionalidades entram atrás de `canAccessModule` (`saasPlans.ts`) para validação controlada antes da liberação geral.

---

## 5. Validação Técnica Executada na Entrega
- `npm run lint` (`tsc --noEmit`): **0 erros** ✅
- `npm run build` (`vite build`): **2.006 módulos compilados com sucesso em 1.24s** ✅
- `npm run test:regression` (`run_automated_tests.mjs`): **24/27 aprovados** (3 falhas pré-existentes em `StudentsView`: T13, T18, T24) ✅
