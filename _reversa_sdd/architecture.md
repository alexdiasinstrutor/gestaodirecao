# Arquitetura do Sistema — site-alex (Auto Gestão de Direção)

> Gerado pelo **Architect (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## Resumo Arquitetural 🟢

- **Estilo:** SPA/PWA React + TypeScript (`local-first`) com sincronização em nuvem (Supabase PostgreSQL + Firebase/Firestore) e deploy estático na Vercel.
- **Integrações Externas:**
  1. **Supabase** (`@supabase/supabase-js`) — Banco relacional, Auth e RLS.
  2. **Firebase / Firestore** (`firebase`) — Persistência auxiliar / configuração applet.
  3. **Google GenAI** (`@google/genai`) — Recursos de IA Gemini.
  4. **OSRM** (`routeSnapToRoad.ts`) — Ajuste de rotas GPS (Snap-to-Road).
  5. **ViaCEP / CEP Service** (`cepService.ts`) — Consulta de endereços.
  6. **WhatsApp** (`whatsapp.ts`) — Deep links de cobrança e lembretes.

## Dívidas Técnicas Identificadas

1. **`src/lib/storage.ts` monolítico (5.749 linhas)** 🟢 — Concentra persistência local, regras de negócio, seed demo e sincronização cloud em um único arquivo.
2. **Duplicidade de backends (Supabase + Firebase)** 🟢 — Presença simultânea de `supabaseClient.ts`/`supabaseAdapter.ts` e `firebase.ts`/`firestore.rules` aumenta a superfície de sincronização.
3. **Suite de testes heterogênea** 🟢 — Mistura scripts `.mjs` customizados com `.test.ts` sem runner único padronizado (ex.: Vitest/Jest).
4. **Credenciais/Login Google desabilitado temporariamente** 🟢 — Commit `04e4d04` desativou OAuth Google na UI.

## Documentos Complementares
- [c4-context.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/c4-context.md)
- [c4-containers.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/c4-containers.md)
- [c4-components.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/c4-components.md)
- [erd-complete.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/erd-complete.md)
- [deployment.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/deployment.md)
- [spec-impact-matrix.md](file:///C:/temp/gestaoad/site-alex/_reversa_sdd/traceability/spec-impact-matrix.md)
