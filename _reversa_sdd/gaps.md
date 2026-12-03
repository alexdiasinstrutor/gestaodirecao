# Lacunas e Inconsistências — site-alex

> Gerado pelo **Reviewer (Reversa v1.3.6)** em 2026-12-01 (`doc_level: detalhado`).

## Severidade: Crítico
- **🔴 Transição automática `VENCIDO` → `BLOQUEADO`:** Não foi localizada rotina server-side/cron explícita no repositório que altere automaticamente organizações vencidas para bloqueadas sem intervenção manual do `SUPER_ADMIN`.

## Severidade: Moderado
- **🟡 Dualidade Supabase + Firebase:** O projeto mantém configurações e regras de ambos (`supabase_schema.sql` e `firestore.rules`), exigindo confirmação de qual banco é a fonte canônica em produção e qual permanece apenas como legado/auxiliar.
- **🟡 Regra de 8 anos da frota e 4 potes (`FinancialHealthView`):** Inferida a partir de `src/lib/saasPlans.ts:91`; recomenda-se validar pesos exatos do score 0–100 caso haja evolução do módulo.

## Severidade: Cosmético
- **🟢 Login Google desabilitado:** Commit `04e4d04` desabilitou temporariamente os botões Google; manter documentado para reativação futura.
