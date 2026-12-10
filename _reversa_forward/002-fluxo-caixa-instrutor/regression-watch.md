# Regressão do Financeiro do instrutor

> Feature `002-fluxo-caixa-instrutor`
> 2026-12-08
> Estado **implementado localmente, homologação pendente**

| ID | Origem | Comportamento esperado | Verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `storage.ts` e função `record_agd_payment` | Confirmação legítima e baixa em uma transação, com reenvio idempotente | Presença | Duplicidade, divergência de saldo ou lançamento persistido com falha |
| W002 | `FinanceView.tsx` e recibo | Modalidade, número e meio de pagamento correspondem ao registro | Presença | Recibo parcial como quitação ou segunda via com outro número |
| W003 | `InstructorDashboard.tsx` | Mês e ano exibem os próprios totais, pendências atravessam períodos | Redação | Recebimentos de períodos anteriores no caixa corrente ou vencidos omitidos |
| W004 | `FinanceView.tsx` e `storage.ts` | Vencimento e pagamento permanecem datas distintas | Presença | Baixa altera o vencimento ou usa uma data diferente da informada |

## Evidências desta rodada

| Verificação | Resultado |
|---|---|
| Lint e build | Aprovados |
| Sete suítes de `npm run test:all` | 56/56 |
| Contratos e aceites | 8/8 |
| PostgreSQL em memória | Migração reexecutável, parcial, quitação, reenvio, perfis e rollback aprovados |
| Chrome desktop e celular | Oito abas acessíveis, cobrança cancelada filtrada, recibo parcial protegido e segunda via estável |
| Chrome dezembro e janeiro | Recebido mensal e anual e pendências com vencidos aprovados |
| Integridade financeira ampliada | 10/12. As duas falhas anteriores do IRPF tratam da virada de ano e da elegibilidade de deduções |
| Regressão ampliada | 24/27, com as falhas preexistentes T13, T18 e T24 |

Evidências [dos testes financeiros](qa/finance-integrity-after.log), [do Chrome](qa/finance-browser-after.log), [do calendário](qa/cash-periods-browser-after.log) e [da regressão ampliada](qa/regression-after.log).

A migração foi executada em PostgreSQL em memória com o esquema versionado e a política de isolamento aplicável. A consulta a dados reais, a concorrência com sessões separadas no ambiente alvo, a validação no Supabase de homologação e a resolução das falhas anteriores seguem como condições de publicação. O dossiê de homologação, os commits e a publicação permanecem pendentes.

## Histórico de re-extrações

## Arquivadas

## QA de fechamento em 08/12/2026

As cinco falhas registradas na rodada anterior foram resolvidas no repositório original. A ficha usa contratos normalizados na seleção de pacote e categoria, e os testes acompanham os controles atuais em desktop e celular. O relatório de apoio ao IRPF usa data civil de São Paulo e mostra despesas pagas separadas de qualquer dedução. Os geradores de PDF do relatório e do recibo foram testados pelo arquivo produzido.

| Verificação | Resultado |
|---|---|
| Lint, build e sete suítes principais | Aprovados, com 56/56 testes das suítes |
| Regressão ampliada | 27/27 |
| Integridade financeira, datas e exportações | 13/13 |
| Contratos e aceites | 8/8 no fluxo e 19 verificações da migração legal |
| PostgreSQL isolado | Migração financeira, reenvio, quitação, permissões e rollback aprovados |
| Chrome desktop e celular | Financeiro, calendário, recibo parcial, segunda via, edição de quantidade e consistência de pacote aprovados |
| Contrato antigo no Chrome | JSON serializado, mudança de pacote, preservação de aulas extras, cancelamento da cobrança anterior e novo saldo aprovados |

Evidências [da regressão](qa/regression-closure.log), [da integridade](qa/finance-integrity-closure.log), [da ficha](qa/student-regressions-browser.log), [do Financeiro](qa/finance-browser-closure.log), [do PostgreSQL financeiro](qa/finance-database-closure.log) e [do PostgreSQL de contratos](qa/legal-database-closure.log).

O projeto não tem Supabase de homologação separado. A migração permanece local. O QA usa dados fictícios, Chrome e PostgreSQL isolado. A publicação e a aplicação da migração no Supabase real ficam para uma etapa autorizada separadamente. Nenhuma versão foi enviada ao Git remoto.
