# Domínio e Regras de Negócio — site-alex (Auto Gestão de Direção)

> Gerado pelo **Detective (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## Glossário de Domínio 🟢

| Termo | Significado no Sistema |
|-------|------------------------|
| **Organização (`Organization`)** | Tenant do SaaS: pode ser `INSTRUTOR_AUTONOMO` ou `AUTOESCOLA_CFC`. |
| **Plano SaaS (`SaaSPlanType`)** | Nível de assinatura (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`, `PRO`, `ENTERPRISE`) que define limites e módulos liberados. |
| **Pacote (`PackageOffer` / `StudentPackageContract`)** | Contrato de aulas do aluno (`PACOTE_BASE`, `PACOTE_ADICIONAL`, `AULA_AVULSA`, `PACOTE_PERSONALIZADO`). |
| **Check-in GPS (`LessonCheckinRecord`)** | Registro telemétrico da aula prática com coordenadas, velocidade, modo leve anti-falha e ajuste OSRM Snap-to-Road. |
| **Demanda Reversa (`StudentLeadRequest`)** | Lead de aluno aguardando direcionamento para um instrutor compatível por categoria CNH e região (`AGUARDANDO_INSTRUTOR`). |
| **Cloud Vault Tombstone** | Marcador de exclusão definitiva para evitar que itens removidos localmente ressuscitem durante sincronização com a nuvem. |

## Regras de Negócio Extraídas

1. **Sessão de Usuário (60 minutos)** 🟢 — `src/App.tsx:54`
   - A sessão ativa no `localStorage` é válida por 60 minutos; ao expirar ou fazer logout, exige nova autenticação.
2. **Direcionamento Inicial por Papel** 🟢 — `src/App.tsx:84-86, 116-119`
   - Usuários `SUPER_ADMIN` são direcionados à aba `ADMIN` (`AdminMasterPanel`); `ALUNO` ao `StudentPortal`; demais papéis (`ADMIN_ORG`, `INSTRUTOR`) ao `DASHBOARD`.
3. **Regra de 24h para Cancelamento/Remarcação pelo Aluno** 🟢 — Commit `b98761d`
   - Alunos respeitam janela mínima de 24 horas para cancelamento e remarcação, com exclusividade de instrutor e redirecionamento para WhatsApp.
4. **Modo Leve Anti-Falha no Check-in GPS** 🟢 — `src/lib/lessonCheckinService.ts:50-105`
   - Se `deviceMemory < 2 GB`, `hardwareConcurrency < 2`, conexão `2g`/`slow-2g`, `saveData` ativo ou ausência de Canvas 2D, o mapa ao vivo é desativado durante a aula para evitar travamentos, gravando coordenadas em segundo plano para exibição ao término.
5. **Aceite Jurídico Não-Bloqueante com Rastreabilidade SHA-256** 🟢 — `src/legal/contractStore.ts`, Commit `31839ce`
   - Contratos de prestação de serviços geram hash `content_sha256` e registram `LegalAcceptanceRecord` (`accepted_general`, `accepted_clauses_4_5`) sem bloquear o uso operacional imediato, mantendo lembretes (`ContractReminder`).
6. **Gating de Módulos por Plano SaaS** 🟢 — `src/lib/saasPlans.ts`
   - `canAccessModule` libera funcionalidades conforme `Organization.plano` e eventuais `modulosCustomizados`.
7. **Login via Google Temporariamente Desabilitado** 🟢 — Commit `04e4d04`
   - Botões de login e cadastro via Google OAuth foram desabilitados temporariamente no fluxo de autenticação.
8. **Saúde Financeira e Limite de Frota (DETRAN)** 🟡 — `src/lib/saasPlans.ts:91`
   - O módulo `FINANCIAL_HEALTH` calcula score 0–100, aplica regra dos 4 potes e considera limite de 8 anos da frota de veículos.

## Lacunas Identificadas 🔴
- Política exata de expiração/renovação automática de assinaturas `VENCIDO` → `BLOQUEADO` no servidor (backend/webhook) não foi inspecionada em profundidade neste estágio.
