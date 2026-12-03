# Fluxograma — Módulo `auth` (`finalizeLogin`)

```mermaid
flowchart TD
    A["Usuário submete credenciais (LoginScreen)"] --> B{"2FA ativo?"}
    B -- Sim --> C["Abre TwoFactorModal (pending2FAUser)"]
    C --> D{"Código 2FA válido?"}
    D -- Não --> C
    D -- Sim --> E["finalizeLogin(user)"]
    B -- Não --> E
    E --> F["db.setCurrentUser(user) — sessão 60 min"]
    F --> G{"papel == SUPER_ADMIN?"}
    G -- Sim --> H["activeTab = ADMIN (AdminMasterPanel)"]
    G -- Não --> I{"papel == ALUNO?"}
    I -- Sim --> J["Renderiza StudentPortal"]
    I -- Não --> K["activeTab = DASHBOARD (InstructorDashboard)"]
```
