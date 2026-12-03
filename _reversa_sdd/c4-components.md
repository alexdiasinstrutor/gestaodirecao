# Diagrama C4 — Componentes (Nível 3)

```mermaid
flowchart TD
    App["src/App.tsx (Roteamento por UserRole e activeTab)"]
    Admin["admin (AdminMasterPanel, SaaSPlansTableView)"]
    Auth["auth (LoginScreen, Register/Invite Modals)"]
    Instructor["instructor (Dashboard, Schedule, Students, Finance, Vehicles)"]
    Student["student (StudentPortal)"]
    Legal["legal (contractStore, LegalDocument, RegistrationTerms)"]
    Common["common (LessonCheckinView, PixQrCodeModal, TwoFactorModal)"]
    Lib["lib (storage.ts, supabaseAdapter, saasPlans, lessonCheckinService, codeGuardAgent)"]

    App --> Admin
    App --> Auth
    App --> Instructor
    App --> Student
    App --> Common

    Admin --> Lib
    Auth --> Lib
    Instructor --> Lib
    Instructor --> Legal
    Student --> Lib
    Student --> Legal
    Common --> Lib
    Legal --> Lib
```
