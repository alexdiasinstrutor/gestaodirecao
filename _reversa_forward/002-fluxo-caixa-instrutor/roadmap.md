# Escopo aprovado para o Financeiro do instrutor

> 2026-12-08
> Feature `002-fluxo-caixa-instrutor`
> Requisitos em `requirements.md`

## O que entra

| Ordem | Entrega | Critério de pronto |
|---|---|---|
| 1 | Proteger a confirmação existente contra reenvio, valor inválido, cobrança cancelada e titular incorreto | Uma confirmação gera uma baixa. Um resultado pendente de sincronização tem indicação adequada. Uma falha de escrita não aparece como confirmação definitiva |
| 2 | Corrigir o recibo existente | Pagamento com saldo restante abre como parcial. Quitação depende do saldo da cobrança. A segunda via mantém a identificação do documento |
| 3 | Mostrar mês, ano e pendências no painel | Recebimentos confirmados entram no período escolhido. Cadastros aparecem separados. Vencidos entram no aberto. A virada de ano muda o recorte sem alterar registros |
| 4 | Preservar datas de despesas | A baixa usa a data efetiva informada, mantendo o vencimento. A rotina de despesa atual continua como ponto de entrada |

## Recorte

O foco desta entrega é o instrutor. Gestão de repasses, hierarquia da autoescola, conciliação automatizada e emissão fiscal ficam como frentes futuras. Os recibos atuais continuam disponíveis. O painel usa as cobranças e pagamentos já cadastrados. A necessidade de alteração transacional no banco deve ser justificada e homologada antes da publicação, com preservação do histórico.

## Validação

- Rodar lint, build, sete suítes principais, regressão ampliada e testes de contrato no repositório original.
- Repetir o QA de integridade financeiro, a confirmação parcial e a emissão de recibo no Chrome em desktop e celular.
- Validar os indicadores com um pagamento de dezembro, outro de mês anterior, outro de ano anterior, cobrança vencida e cobrança cancelada. Verificar o mesmo conjunto em janeiro.
- Antes de homologar o recebimento, exercitar duas sessões e falha de escrita em banco de homologação, incluindo a relação entre cobrança, titular, organização e pagamento.
- Tratar as falhas existentes de regressão com verificação do fluxo real e preservar a cobertura. Registrar os resultados no Reversa e atualizar o dossiê após a homologação.

## Referência de execução

O relatório `qa/auditoria-financeira.md` registra a linha de base. A feature ativa de check-in continua cadastrada separadamente. A publicação depende de QA verde e conferência do diff.
