# ADR 002 — Aceite Jurídico Não-Bloqueante com Versionamento SHA-256

- **Status:** Aceito (Retroativo) 🟢
- **Evidências:** `src/legal/contractStore.ts`, `src/components/legal/ContractReminder.tsx`, commit `31839ce`.

## Contexto
Contratos de prestação de serviços, termos de uso e política LGPD precisam de rastreabilidade jurídica sem travar o onboarding e o agendamento inicial de aulas.

## Decisão
Versionar contratos com hash criptográfico (`content_sha256`) em `LegalContractVersion` e registrar aceites granulares (`accepted_general`, `accepted_clauses_4_5`) em `LegalAcceptanceRecord` de forma **não-bloqueante**, exibindo lembretes persistentes até a assinatura.

## Alternativas Consideradas
- Bloqueio rígido de acesso até assinatura (rejeitado no commit `31839ce` por prejudicar a experiência de uso).

## Consequências
- **Positivas:** Prova de integridade do texto aceito e menor fricção no fluxo comercial.
- **Negativas:** Exige monitoramento de pendências de aceite (`ContractReminder`).
