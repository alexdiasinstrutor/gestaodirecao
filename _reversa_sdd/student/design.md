# Módulo `student` — Design Técnico

## Interface
- `StudentPortal` (`src/components/student/StudentPortal.tsx`)

## Fluxo Principal
1. `App.tsx` identifica `currentUser.papel === 'ALUNO'` e renderiza `StudentPortal`.
2. O portal carrega dados do aluno, aulas, contratos e notificações via `db`.

## Dependências
- `lib/storage.ts`, `legal/ContractReminder.tsx`, `common/PaymentReceiptModal.tsx`, `common/LessonCheckinView.tsx`.
