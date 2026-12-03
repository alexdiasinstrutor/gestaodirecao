# Módulo `student` — Requisitos

## Visão Geral
Portal do aluno (`StudentPortal.tsx`) para consulta de aulas agendadas, progresso pedagógico, pacotes contratados, recibos/pagamentos, check-in GPS e aceite de contratos.

## Regras de Negócio
- Acesso exclusivo quando `currentUser.papel === 'ALUNO'`. 🟢
- Regra de 24h para cancelamento e remarcação de aulas pelo aluno, com redirecionamento WhatsApp e exclusividade do instrutor (commit `b98761d`). 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Exibir aulas futuras/passadas e progresso do aluno | Must | Dados filtrados para o `student` autenticado |
| RF-02 | Permitir remarcação/cancelamento respeitando janela de 24h | Must | Bloqueia alteração com menos de 24h de antecedência |
| RF-03 | Exibir lembrete de aceite jurídico e recibos | Should | Integra `ContractReminder` e `PaymentReceiptModal` |

## Critérios de Aceitação
```gherkin
Dado um aluno com aula agendada para daqui a menos de 24 horas
Quando tenta cancelar ou remarcar pelo StudentPortal
Então o sistema impede a ação direta e orienta contato via WhatsApp
```
