# Diagrama C4 — Containers (Nível 2)

```mermaid
flowchart LR
    Browser["Navegador / PWA (React 19 + Vite 8)"]
    SW["Service Worker (public/sw.js)"]
    LocalStore["localStorage (Motor local-first + CloudOutbox)"]
    SupabaseDB["Supabase PostgreSQL + RLS"]
    FirestoreDB["Firebase Firestore"]

    Browser --> SW
    Browser --> LocalStore
    LocalStore -- "supabaseAdapter.ts / syncFromSupabase" --> SupabaseDB
    Browser -- "firebase.ts" --> FirestoreDB
```
