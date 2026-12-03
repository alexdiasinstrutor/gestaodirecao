# Inventário do Projeto — site-alex

> Gerado pelo **Scout (Reversa v1.3.6)** em 2026-12-01.

## Visão Geral

- **Projeto:** `site-alex` (`package.json` name: `react-example`)
- **Arquitetura principal:** Aplicação web SPA/PWA em **React 19 + TypeScript + Vite 8 + Tailwind CSS v4**, com integração **Supabase** (PostgreSQL + RLS + migrações SQL), **Firebase/Firestore** (`firebase-applet-config.json`, `firestore.rules`), **Google GenAI** (`@google/genai`), **Express** e geração de PDFs (`jspdf`).
- **Total de arquivos analisados (excluindo `node_modules`, `.git`, `dist`, `.reversa`, `.agents`):** 475 arquivos (incluindo 281 imagens em `review-artifacts/` e `public/`).

## Contagem por Extensão

| Extensão | Quantidade |
|----------|------------|
| `.png` | 281 |
| `.tsx` | 60 |
| `.ts` | 44 |
| `.json` | 21 |
| `.mjs` | 18 |
| `.md` | 13 |
| `.sql` | 11 |
| `.log` | 11 |
| `.html` | 6 |
| `.svg` | 2 |
| `.css` | 1 |
| `.jsx` | 1 |
| `.js` | 1 |

## Estrutura de Pastas Principal

- `src/`
  - `src/components/admin/` — Painel administrativo master, gestão de organizações, planos SaaS, migração/diagnóstico Supabase e reset de senha.
  - `src/components/auth/` — Autenticação, login, recuperação de senha, convite e auto-cadastro de alunos/instrutores, mapa localizador.
  - `src/components/common/` — Componentes compartilhados (Header, ErrorBoundary, Check-in de aula, mapas geográficos/rotas, Pix/QRCode, auditoria, 2FA, CEP, cupons, PDF viewer).
  - `src/components/instructor/` — Portal do instrutor (dashboard, agenda, alunos, veículos, pacotes, finanças, saúde financeira, demanda geográfica, lembretes WhatsApp, relatórios).
  - `src/components/legal/` — Termos de cadastro, contratos, lembretes contratuais, acesso a documentos jurídicos.
  - `src/components/student/` — Portal do aluno (`StudentPortal.tsx`).
  - `src/hooks/` — Hooks customizados (`useInterfaceMode.ts`, `useOnlineStatus.ts`, `usePWAInstall.ts`).
  - `src/legal/` — Lógica jurídica, store de contratos, consentimento, exportação e modelos em Markdown (`documentos_juridicos_plataforma/`).
  - `src/lib/` — Serviços e integrações (`supabaseClient.ts`, `supabaseAdapter.ts`, `supabaseMigration.ts`, `firebase.ts`, `geoService.ts`, `cepService.ts`, `whatsapp.ts`, `cloudOutbox.ts`, `lessonCheckinService.ts`, geradores de PDF, `agents/codeGuardAgent.ts`, `agents/monitoringAgent.ts`, etc.).
  - `src/types/` — Definições TypeScript (`index.ts`).
- `public/` — Assets estáticos, ícones, `manifest.json` e `sw.js` (PWA).
- `tests/` — Suítes de teste e auditoria de UI (`*.test.ts`, `*.mjs`, `tests/ui/`).
- `review-artifacts/` — Artefatos visuais e logs de revisões anteriores.
- Raiz — Scripts SQL do Supabase (`supabase_schema.sql`, `supabase_liberar_permissoes_rls.sql`, `supabase_migracao_*.sql`), configurações (`vercel.json`, `vite.config.ts`, `tsconfig.json`, `firestore.rules`, `firebase-blueprint.json`, `.env.example`), documentação (`README.md`, `dossie.md`) e `run_automated_tests.mjs`.

## Pontos de Entrada e Scripts

- **Frontend Entry:** `index.html` → `src/main.tsx` → `src/App.tsx`
- **PWA Service Worker:** `public/sw.js` (registrado em `src/main.tsx` fora de `development`)
- **Scripts `package.json`:**
  - `dev`: `vite --port=3000 --host=0.0.0.0`
  - `build`: `vite build`
  - `preview`: `vite preview`
  - `lint`: `tsc --noEmit`
  - `test:ui`: `node tests/ui-audit.mjs`
  - `test:browser`: `node tests/browser-review.mjs`
  - `test:regression`: `node run_automated_tests.mjs`

## Banco de Dados (Superficial)

- **Supabase (PostgreSQL):** `supabase_schema.sql`, `supabase_liberar_permissoes_rls.sql` e 9 arquivos `supabase_migracao_*.sql`.
- **Firebase / Firestore:** `firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json`.
