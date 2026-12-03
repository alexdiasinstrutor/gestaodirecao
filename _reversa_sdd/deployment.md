# Infraestrutura e Deployment — site-alex

> Gerado pelo **Architect (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## Hospedagem Frontend (`vercel.json`) 🟢
- **Plataforma:** Vercel
- **Build Command:** `vite build`
- **Output Directory:** `dist`
- **Roteamento SPA:** Rewrite `/(.*)` → `/index.html`

## Variáveis de Ambiente (`.env.example`) 🟢
- `GEMINI_API_KEY` — Chave da API Google Gemini
- `APP_URL` — URL pública da aplicação
- `VITE_SUPABASE_URL` — Endpoint do projeto Supabase
- `VITE_SUPABASE_ANON_KEY` — Chave pública anônima do Supabase

## Banco de Dados e Regras de Segurança
- **Supabase:** `supabase_schema.sql` + 9 migrações incrementais + `supabase_liberar_permissoes_rls.sql`.
- **Firebase:** `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`.
