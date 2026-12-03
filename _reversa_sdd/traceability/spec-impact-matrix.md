# Spec Impact Matrix — site-alex

> Gerado pelo **Architect (Reversa v1.3.6)** em 2026-12-01.

| Módulo Origem | Módulos Impactados | Motivo / Acoplamento |
|---------------|--------------------|----------------------|
| `lib` (`storage.ts`, `saasPlans.ts`) | `admin`, `auth`, `instructor`, `student`, `legal`, `common` | Motor central de persistência e controle de planos SaaS |
| `types` (`src/types/index.ts`) | Todos os módulos | Contrato único de tipos e enums de domínio |
| `legal` (`contractStore.ts`) | `instructor`, `student`, `auth` | Versionamento SHA-256 e registro de aceites no cadastro/contrato |
| `common` (`LessonCheckinView`, `PixQrCodeModal`) | `instructor`, `student`, `admin` | Componentes compartilhados de telemetria GPS e pagamento PIX |
| `admin` (`SaaSPlansTableView`) | `instructor`, `App.tsx` | Alteração de limites/módulos de planos afeta `canAccessModule` |
