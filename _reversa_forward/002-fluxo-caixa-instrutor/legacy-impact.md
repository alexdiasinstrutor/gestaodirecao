# Impacto no legado

> Feature `002-fluxo-caixa-instrutor`
> 2026-12-08
> Âncora `_reversa_sdd/architecture.md` e `_reversa_sdd/domain.md`
> Edição do legado liberada nos arquivos financeiros e na nova migração por `allowedPaths`.

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `src/lib/storage.ts` | Persistência local | Regra alterada | HIGH | Validação, idempotência, resposta da confirmação e data efetiva da despesa |
| `src/lib/supabaseAdapter.ts` | Persistência Supabase | Delta de contrato externo | HIGH | Confirmação via RPC, com retorno da cobrança atualizada |
| `supabase/migrations/202612080001_record_agd_payment.sql` | Supabase | Regra nova | HIGH | Gravação de pagamento e baixa na mesma transação, com bloqueio da cobrança e validação de acesso |
| `src/components/instructor/FinanceView.tsx` | Financeiro | Regra alterada | HIGH | Estado de confirmação, tratamento de canceladas, datas e modalidade do recibo |
| `src/components/common/PaymentReceiptModal.tsx` | Recibos | Regra alterada | MEDIUM | Mantém modalidade e meio de pagamento do registro confirmado |
| `src/components/instructor/InstructorDashboard.tsx` | Painel | Regra alterada | MEDIUM | Recebimentos por período, cadastros, despesas pagas no mês e pendências de qualquer período |

## Preservadas

Os cadastros continuam criando cobrança pendente. O Financeiro mantém os recebimentos, as despesas, os pacotes, o acesso por perfil e a emissão de recibos existentes. A migração adiciona uma função e seus privilégios, sem modificar colunas ou excluir registros. O código de check-in em andamento foi preservado. O gerador de IRPF e as verificações preexistentes de regressão permanecem fora desta intervenção.

## Modificadas

- A confirmação só altera a cobrança local após resposta da transação configurada. O modo de demonstração sem Supabase usa armazenamento local.
- O recibo associado ao lançamento tem número estável e usa a modalidade parcial quando o pagamento não equivale à quitação integral do pacote.
- Os indicadores de recebimentos usam a data civil de São Paulo e o período corrente. O aberto inclui vencidos e exclui cancelados.
- Uma edição de despesa preserva vencimento e respeita a data de pagamento informada.

## Complemento de 08/12/2026

| Arquivo | Componente | Tipo | Validação |
|---|---|---|---|
| `src/components/instructor/StudentsView.tsx` | Ficha do aluno | Regra alterada | Seleção usa a normalização já existente, preserva extras e expõe botão navegável nas duas larguras |
| `src/lib/irpfReportGenerator.ts` e `src/components/instructor/FinanceView.tsx` | Relatório financeiro | Regra alterada | Apuração gerencial por data civil e despesas sem classificação fiscal automática |
| `src/lib/receiptPdfGenerator.ts` | Recibos | Regra alterada | Gerador carregado e PDF parcial válido |
| `run_automated_tests.mjs`, `tests/lesson-quantity-inputs.mjs` e `tests/student-package-consistency.mjs` | QA | Regra alterada | Verificações acompanham os fluxos reais. O Chrome cobre também o caminho legado |

O relatório segue como apoio. Os registros de despesas operacionais pagas continuam disponíveis para conferência, sem serem somados automaticamente como deduções. Não foi criado fluxo de emissão de documento fiscal.
