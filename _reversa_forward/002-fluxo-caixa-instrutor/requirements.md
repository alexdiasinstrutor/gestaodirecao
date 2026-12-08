# Fluxo de caixa do instrutor por mês e ano

> Identificador `002-fluxo-caixa-instrutor`
> Data 2026-12-08
> Extração reversa `_reversa_sdd/`
> Prioridade urgente

## 1. Resumo executivo

O painel do instrutor mostra recebimentos confirmados do mês e do ano, cadastros ativos do mês e valores que ainda precisam ser recebidos. As viradas de mês e de ano mudam o período do painel e preservam o histórico e as cobranças abertas.

## 2. Contexto a partir do legado

| Fonte | Evidência | Confidência |
|---|---|---|
| `_reversa_sdd/instructor/requirements.md#responsabilidades` | O instrutor opera contas a receber e pagamentos no módulo Financeiro | 🟢 |
| `_reversa_sdd/permissions.md#matriz-de-capacidades` | Acesso ao Financeiro depende do perfil e do plano | 🟢 |
| `src/components/instructor/InstructorDashboard.tsx` | O cartão atual soma pagamentos de todos os períodos. O total principal a receber omite vencidas, exibidas à parte | 🟢 |
| `src/components/instructor/FinanceView.tsx` e `src/lib/storage.ts` | Confirmar Recebimento registra um pagamento e abate o valor da cobrança | 🟢 |
| `src/components/auth/StudentSelfRegisterModal.tsx` | Cadastro com pacote gera cobrança pendente, com valor pago inicial igual a zero | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---|---|---|
| Instrutor e administrador da organização | Conferir o caixa do período e decidir quais cobranças acompanhar | Confirma um recebimento no Financeiro e volta ao painel |
| Aluno | Concluir o cadastro e receber a cobrança do pacote | O cadastro entra na contagem e sua cobrança aguarda confirmação do instrutor |

## 4. Regras de negócio

1. **RN-01** O recebimento entra no mês da confirmação pelo instrutor e no acumulado daquele ano. A data de cadastro e o vencimento da cobrança servem aos respectivos indicadores. 🟢
2. **RN-02** A confirmação aproveita a ação **Confirmar Recebimento** do Financeiro. Cadastrar aluno, gerar cobrança, informar pagamento sem confirmação ou emitir recibo não cria valor recebido. 🟢
3. **RN-03** Um pagamento parcial confirmado acrescenta ao caixa somente o valor recebido. O saldo restante continua pendente. Cada pagamento entra uma vez no total. 🟢
4. **RN-04** O total em aberto soma os saldos das cobranças pendentes, parciais e vencidas em qualquer período. Cobranças canceladas e quitadas ficam excluídas. Os atrasos são um detalhamento desse total. 🟢
5. **RN-05** O cartão de cadastros ativos do mês conta alunos em andamento pela data de cadastro. Exibe quanto ainda falta confirmar nesses cadastros. O cartão de pendências também discrimina o valor com vencimento no mês corrente. 🟡 Critério adotado para separar o mês do cadastro do mês de vencimento.
6. **RN-06** O total confirmado do mês inclui pagamentos de cadastros antigos confirmados no período. O painel discrimina também a parcela dos recebimentos que veio dos cadastros do próprio mês. 🟢
7. **RN-07** Os períodos seguem o calendário civil de São Paulo. Ao mudar o mês, o total do mês passa a refletir apenas confirmações do novo período. Na virada do ano, o acumulado passa a refletir apenas confirmações do novo ano. As pendências e o histórico permanecem. 🟡 Fuso adotado de acordo com a operação atual.

## 5. Requisitos funcionais

| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Mostrar **Cadastros ativos no mês** | Must | Exibe o mês, a quantidade de alunos em andamento cadastrados no mês, o saldo em aberto desses cadastros e o valor confirmado desses cadastros no período |
| RF-02 | Mostrar **Recebido no mês** e **Recebido no ano** | Must | Soma registros confirmados nos períodos, com atualização após a confirmação, retorno ao painel e virada do calendário |
| RF-03 | Mostrar **Pagamentos pendentes** | Must | Soma os saldos abertos de todos os períodos e informa quanto vence no mês e quanto já está vencido |
| RF-04 | Aproveitar a confirmação existente no Financeiro | Must | Confirmar um pagamento altera o caixa e o saldo da cobrança uma única vez, inclusive para amortizações parciais |

## 6. Requisitos não funcionais

| Tipo | Requisito | Evidência |
|---|---|---|
| Integridade | Calcular em centavos, preservar as relações entre aluno, pagamento e cobrança e reutilizar as tabelas existentes | Comparação do estado antes e depois e revisão do diff |
| Autorização | Respeitar o acesso aos dados da organização e o escopo do perfil | Casos com outra organização e visualização por instrutor |
| Regressão | Preservar cadastro, confirmação, parcelas, recibos, despesas, sincronização e histórico | Lint, build, suítes e QA no repositório original antes de homologar |
| Usabilidade | Apresentar período e totais legíveis no desktop e celular, nos modos normal e simplificado | QA de dashboard nos dois modos |

## 7. Critérios de aceitação

```gherkin
Cenário: Cadastro aguardando pagamento
  Dado um aluno em andamento cadastrado neste mês com cobrança de R$ 900
  Quando o instrutor abre o dashboard antes de confirmar qualquer pagamento
  Então o cartão mostra um cadastro ativo e R$ 900 aguardando confirmação
  E o recebido no mês e no ano continua em R$ 0

Cenário: Confirmação parcial
  Dado um aluno do mês com cobrança de R$ 900 em aberto
  Quando o instrutor confirma R$ 300 no Financeiro
  Então o recebido do mês e do ano aumenta em R$ 300
  E o saldo em aberto do aluno passa a R$ 600
  E uma retentativa do mesmo pagamento não aumenta o total

Cenário: Pagamento atrasado no mês seguinte
  Dado um cadastro do mês anterior com R$ 600 em aberto
  Quando o instrutor entra no mês seguinte sem confirmar pagamentos
  Então o recebido do novo mês é R$ 0 e os R$ 600 continuam pendentes
  Quando confirma R$ 200 dessa cobrança no novo mês
  Então o recebido do novo mês é R$ 200
  E o cadastro não entra na contagem de novos cadastros
  E R$ 400 continuam pendentes

Cenário: Virada de dezembro para janeiro
  Dado que dezembro terminou com recebimentos confirmados e uma cobrança vencida em aberto
  Quando chega janeiro em São Paulo sem novas confirmações
  Então o recebido de janeiro e o acumulado do novo ano estão em R$ 0
  E a cobrança vencida continua visível no total aberto
  E os lançamentos históricos permanecem disponíveis

Cenário: Separação de organização e situação
  Dado contas quitadas, canceladas, parcialmente pagas e vencidas
  E uma cobrança pertencente a outra organização
  Quando o instrutor consulta o painel
  Então somente os saldos abertos acessíveis entram em pendências
  E quitadas, canceladas e cobranças de outra organização ficam fora do total
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|---|---|---|
| RF-01 a RF-04 | Must | Controle urgente de recebimentos, cobranças e saldo por período |
| Regressão no repositório original | Must | Preservar o funcionamento antes de atualizar dossiê ou produção |

## 9. Esclarecimentos

A confirmação posterior de um cadastro antigo pertence ao caixa do mês em que for recebida. A quantidade de cadastros continua no mês em que o aluno entrou.

## 10. Lacunas

O dashboard da revisão atual ainda soma recebimentos sem filtro temporal. A implementação e a validação no repositório original aguardam liberação da política de escrita do Reversa. A feature de check-in permanece como ativa.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-08 | Especificação e critérios de aceite iniciais | Reversa |
