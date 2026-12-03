# Módulo `instructor` — Design Técnico

## Interface
Componentes principais em `src/components/instructor/`:
- `InstructorDashboard.tsx`, `ScheduleView.tsx`, `StudentsView.tsx`, `VehiclesView.tsx`, `PackagesManager.tsx`
- `FinanceView.tsx`, `FinancialHealthView.tsx`, `ReportsView.tsx`, `WhatsAppRemindersView.tsx`, `InstructorGeoDemandView.tsx`
- Modais: `AddStudentPackageModal.tsx`, `StudentTransferModal.tsx`

## Fluxo Principal
1. `App.tsx` valida `canAccessModule` para a aba selecionada.
2. Cada view consulta e persiste entidades via `db` (`src/lib/storage.ts`), enfileirando alterações para sincronização Supabase.

## Dependências
- `lib/storage.ts`, `lib/saasPlans.ts`, `lib/irpfReportGenerator.ts`, `lib/receiptPdfGenerator.ts`, `legal/contractStore.ts`, `common/*`.
