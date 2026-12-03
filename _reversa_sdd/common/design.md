# Módulo `common` — Design Técnico

## Interface
Principais componentes em `src/components/common/`:
- `ErrorBoundary.tsx`, `Header.tsx`, `SmartScrollNav.tsx`, `DataUpdateBar.tsx`
- `LessonCheckinView.tsx`, `LessonRouteMap.tsx`, `InteractiveGeoMap.tsx`
- `PixQrCodeModal.tsx`, `PixConfigModal.tsx`, `PaymentReceiptModal.tsx`
- `CouponsManager.tsx`, `ApplyDiscountModal.tsx`, `TwoFactorModal.tsx`, `AuditLogViewer.tsx`, `SecurityAgentsModal.tsx`

## Dependências
- `lib/storage.ts`, `lib/lessonCheckinService.ts`, `lib/routeSnapToRoad.ts`, `lib/cepService.ts`, `lib/receiptPdfGenerator.ts`.
