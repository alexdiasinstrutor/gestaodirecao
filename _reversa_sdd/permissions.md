# Matriz de Permissões (RBAC) — site-alex

> Gerado pelo **Detective (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).
> Fonte: `src/types/index.ts` (`UserRole`), `src/App.tsx`, `src/lib/saasPlans.ts`, `src/legal/contractStore.ts`.

## Papéis do Sistema (`UserRole`) 🟢

| Papel | Descrição | Tela Inicial |
|-------|-----------|--------------|
| `SUPER_ADMIN` | Administrador Master da plataforma SaaS | `AdminMasterPanel` (`ADMIN`) |
| `ADMIN_ORG` | Gestor de Autoescola / CFC | `InstructorDashboard` (`DASHBOARD`) |
| `INSTRUTOR` | Instrutor de direção (autônomo ou vinculado a CFC) | `InstructorDashboard` (`DASHBOARD`) |
| `ALUNO` | Candidato / Aluno | `StudentPortal` |

## Matriz de Capacidades

| Funcionalidade / Módulo | `SUPER_ADMIN` | `ADMIN_ORG` | `INSTRUTOR` | `ALUNO` |
|-------------------------|:-------------:|:-----------:|:-----------:|:-------:|
| Painel Master (Organizações, Planos SaaS, Supabase Live, Leads) | ✅ | ❌ | ❌ | ❌ |
| Backup e Restauração Global da Base (commit `31839ce`) | ✅ | ❌ | ❌ | ❌ |
| Gestão de Alunos, Agenda, Veículos e Pacotes | ✅ (via troca de usuário) | ✅ (conforme plano) | ✅ (conforme plano) | ❌ |
| Financeiro (Contas a Receber, PIX, DRE, IRPF) | ✅ | ✅ (conforme plano) | ✅ (conforme plano) | ❌ |
| Check-in GPS de Aula Prática | ✅ | ✅ | ✅ | 👁️ (visualização no portal) |
| Portal do Aluno (Aulas, Progresso, Recibos, Remarcação 24h) | ❌ | ❌ | ❌ | ✅ |
| Aceite Digital de Contratos (`LegalAcceptanceRecord`) | ✅ | ✅ | ✅ | ✅ |
