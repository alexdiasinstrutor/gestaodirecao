# Análise Técnica de Código — site-alex (Auto Gestão de Direção)

> Gerado pelo **Archaeologist (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## Visão Arquitetural

O **site-alex** (`Auto Gestão de Direção`) é uma plataforma SaaS multi-tenant para instrutores autônomos de direção e autoescolas (CFCs), construída como SPA/PWA em **React 19 + TypeScript + Vite 8 + Tailwind CSS v4**, com persistência híbrida **local-first (`localStorage`) + Supabase (PostgreSQL/RLS) + Firebase/Firestore**.

### Controle de Acesso e Papéis (`src/types/index.ts`, `src/App.tsx`, `src/lib/saasPlans.ts`)
- **Papéis (`UserRole`):** `SUPER_ADMIN`, `ADMIN_ORG`, `INSTRUTOR`, `ALUNO`.
- **Tipos de Organização (`OrganizationType`):** `INSTRUTOR_AUTONOMO`, `AUTOESCOLA_CFC`.
- **Status de Organização (`OrganizationStatus`):** `ATIVO`, `BLOQUEADO`, `PENDENTE_APROVACAO`, `VENCIDO`, `TESTE`.
- **Planos SaaS (`SaaSPlanType`):** `DEMO`, `BASICO`, `AVANCADO`, `MASTER`, `PRO`, `ENTERPRISE`.
- **Gating por módulo (`canAccessModule`):** Controla acesso aos módulos (`DASHBOARD`, `STUDENTS`, `SCHEDULE`, `FINANCE_RECEIVABLES`, `FINANCE_PACKAGES`, `FINANCE_EXPENSES`, `FINANCE_INVESTMENTS`, `FINANCE_DRE`, `FINANCE_RECEIPTS`, `WHATSAPP`, `REPORTS`, `FINANCIAL_HEALTH`, `FINANCE_IRPF`, etc.) conforme o plano da organização ou `modulosCustomizados`.

---

## Análise por Módulo

### 1. Módulo `admin` (`src/components/admin/`) 🟢
- **Propósito:** Painel Master (`SUPER_ADMIN`) para gestão multi-tenant de organizações, planos SaaS, usuários master, leads de alunos, cupons, integridade de cadastros e diagnóstico/migração Supabase.
- **Arquivos principais:**
  - `AdminMasterPanel.tsx` (1.630 linhas) — Orquestra sub-abas: `VERIFICADOR`, `ORGS`, `MASTERS`, `DEMANDAS`, `PLANS`, `COUPONS`, `MAINTENANCE`, `SUPABASE_LIVE`. Executa `runIntegrityScan` via `db.verifyCadastrosIntegrity()`, remoção de aulas órfãs (`db.deleteOrphanLesson`) e reatribuição de alunos.
  - `SaaSPlansTableView.tsx` — Edição de preços, limites de alunos/instrutores e matriz de módulos permitidos por plano (`saveSaaSPlan`, `resetSaaSPlans`).
  - `SupabaseMigrationModal.tsx` & `SupabaseLiveView.tsx` & `SupabaseFlowTester.tsx` — Geração de schema SQL, dump de dados, teste de conexão e sincronização com Supabase.
  - `AdminStudentLeadsView.tsx`, `DirectStudentLeadModal.tsx`, `EditStudentLeadModal.tsx` — Gestão de demandas de alunos aguardando instrutor (`AGUARDANDO_INSTRUTOR`).
  - Modais de Organização e Usuários: `OrganizationNewModal.tsx`, `OrganizationEditModal.tsx`, `OrganizationDetailsModal.tsx`, `OrganizationAccessKeyModal.tsx`, `MasterUserEditModal.tsx`, `MasterPasswordModal.tsx`, `ResetPasswordModal.tsx`.

### 2. Módulo `auth` (`src/components/auth/`) 🟢
- **Propósito:** Autenticação, cadastro de instrutores, convite e auto-cadastro de alunos (via deep-link `?instrutorId=...&cupom=...&convite=...`), recuperação de senha e mapa localizador de instrutores.
- **Arquivos principais:**
  - `LoginScreen.tsx`, `InstructorRegisterModal.tsx`, `StudentSelfRegisterModal.tsx`, `StudentInviteModal.tsx`, `PasswordRecoveryModal.tsx`, `InstructorLocatorMapModal.tsx`.
- **Fluxo de login (`src/App.tsx:finalizeLogin`):** Persiste sessão no `localStorage` por 60 minutos (`db.setCurrentUser`), carrega `Organization` vinculada e direciona `SUPER_ADMIN` para aba `ADMIN` e demais usuários para `DASHBOARD` (ou `StudentPortal` para `ALUNO`). Suporta 2FA via `TwoFactorModal`.

### 3. Módulo `instructor` (`src/components/instructor/`) 🟢
- **Propósito:** Operação diária de instrutores e CFCs — dashboard, agenda (06h às 00h com suporte a carga noturna), alunos e progresso pedagógico (8 habilidades CONTRAN), veículos, pacotes, finanças, saúde financeira, demanda geográfica, lembretes WhatsApp e relatórios A4.
- **Arquivos principais:**
  - `InstructorDashboard.tsx`, `ScheduleView.tsx`, `StudentsView.tsx`, `VehiclesView.tsx`, `PackagesManager.tsx`, `AddStudentPackageModal.tsx`, `StudentTransferModal.tsx`.
  - `FinanceView.tsx`, `FinancialHealthView.tsx` (score 0-100, regra dos 4 potes, limite de 8 anos da frota).
  - `InstructorGeoDemandView.tsx`, `WhatsAppRemindersView.tsx`, `ReportsView.tsx`.

### 4. Módulo `student` (`src/components/student/`) 🟢
- **Propósito:** Portal dedicado ao aluno (`StudentPortal.tsx`) para acompanhar aulas agendadas, progresso pedagógico, pacotes contratados, pagamentos/recibos e documentos jurídicos.

### 5. Módulo `legal` (`src/components/legal/` e `src/legal/`) 🟢
- **Propósito:** Gestão de contratos de prestação de serviços, termos de uso, política de privacidade LGPD, versionamento com hash SHA-256 e registro de aceites digitais.
- **Arquivos principais:**
  - `src/legal/contractStore.ts` — `loadLegalContracts()` mescla versões locais (`agd_legal_contract_versions_v1`) com tabelas remotas do Supabase (`legal_contract_versions`). Registra `LegalAcceptanceRecord` com `accepted_general`, `accepted_clauses_4_5` e `content_sha256`.
  - `src/legal/documents.ts`, `registrationConsent.ts`, `contractReminder.ts`, `documentExport.ts`, `legacyPackages.ts`, `studentIdentity.ts`.
  - Modelos em `src/legal/documentos_juridicos_plataforma/` (`01_contrato_prestacao_servicos.md`, `02_termos_de_uso_plataforma.md`, `03_politica_privacidade_lgpd.md`).
  - UI em `src/components/legal/`: `LegalDocument.tsx`, `LegalDocumentsAccess.tsx`, `RegistrationTerms.tsx`, `ContractReminder.tsx`, `ContractConditionsFields.tsx`.

### 6. Módulo `common` (`src/components/common/`) 🟢
- **Propósito:** Componentes transversais reutilizáveis em toda a plataforma.
- **Destaques:**
  - `LessonCheckinView.tsx` & `LessonRouteMap.tsx` & `InteractiveGeoMap.tsx` — Check-in de aula com telemetria GPS.
  - `PixQrCodeModal.tsx`, `PixConfigModal.tsx`, `PaymentReceiptModal.tsx` — Recebimento via PIX e emissão de recibos.
  - `CouponsManager.tsx`, `ApplyDiscountModal.tsx` — Gestão e aplicação de cupons de desconto.
  - `TwoFactorModal.tsx`, `AuditLogViewer.tsx`, `SecurityAgentsModal.tsx` — Segurança e auditoria.
  - `OfficialDossierPdfViewer.tsx`, `DataUpdateBar.tsx`, `AddressCepFields.tsx`, `Header.tsx`, `ErrorBoundary.tsx`, `SmartScrollNav.tsx`.

### 7. Módulos `lib` e `hooks` (`src/lib/`, `src/hooks/`) 🟢
- **Persistência e Sincronização:** `storage.ts` (5.749 linhas, motor local-first + sync), `supabaseClient.ts`, `supabaseAdapter.ts`, `supabaseMigration.ts`, `firebase.ts`, `cloudOutbox.ts`, `dataHistory.ts`.
- **Check-in GPS (`src/lib/lessonCheckinService.ts`):** `evaluateHardwareForLiveMap` avalia `deviceMemory` (< 2 GB), `hardwareConcurrency` (< 2 núcleos), `saveData` / conexão `2g`/`slow-2g` e suporte a `<canvas>` 2D antes de habilitar mapa ao vivo, ativando modo leve como fallback anti-falha.
- **Agentes Internos de Segurança (`src/lib/agents/`):** `codeGuardAgent.ts` (snapshots e trava de integridade em `agd_code_guard_state_v1`) e `monitoringAgent.ts`.
- **Hooks (`src/hooks/`):** `useInterfaceMode.ts`, `useOnlineStatus.ts`, `usePWAInstall.ts`.
