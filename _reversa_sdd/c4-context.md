# Diagrama C4 — Contexto (Nível 1)

```mermaid
flowchart TB
    SuperAdmin["SUPER_ADMIN (Gestor SaaS)"]
    Instructor["INSTRUTOR / ADMIN_ORG (Autônomo ou CFC)"]
    Student["ALUNO (Candidato CNH)"]

    System["Auto Gestão de Direção (site-alex)\nSPA / PWA React + TypeScript"]

    Supabase["Supabase\n(PostgreSQL, Auth, RLS)"]
    Firebase["Firebase / Firestore\n(Persistência auxiliar)"]
    Gemini["Google GenAI\n(API Gemini)"]
    OSRM["OSRM\n(Snap-to-Road GPS)"]
    WhatsApp["WhatsApp\n(Links de lembretes e cobrança)"]

    SuperAdmin --> System
    Instructor --> System
    Student --> System

    System --> Supabase
    System --> Firebase
    System --> Gemini
    System --> OSRM
    System --> WhatsApp
```
