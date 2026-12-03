# Módulo `instructor` — Requisitos

## Visão Geral
Módulo operacional central para instrutores autônomos e autoescolas (CFCs), cobrindo dashboard, agenda (06h–00h), alunos, veículos, pacotes, finanças, saúde financeira, demanda geográfica, lembretes WhatsApp e relatórios A4.

## Responsabilidades
- Exibir métricas diárias e alertas no `InstructorDashboard`.
- Gerenciar agenda de aulas com suporte a carga horária noturna (`ScheduleView`).
- Controlar alunos, matriz de 8 habilidades CONTRAN, pacotes e transferências.
- Controlar contas a receber, PIX, despesas (25 categorias de manutenção), DRE, investimentos, IRPF/Carnê-Leão e Saúde Financeira (score 0–100).

## Regras de Negócio
- Acesso a sub-módulos controlado por `canAccessModule(org, moduleId)` (`src/lib/saasPlans.ts`). 🟢
- Troca de pacote recalcula diferença financeira e gera auditoria (commit `74d7a05`). 🟢
- Exclusão de veículo usa Cloud Vault tombstone para evitar ressurreição na nuvem (commit `bc35155`). 🟢
- Saúde financeira aplica regra dos 4 potes e limite de 8 anos da frota (`src/lib/saasPlans.ts:91`). 🟡

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Agendar, concluir, remarcar e cancelar aulas | Must | Saldo do plano do aluno é atualizado automaticamente |
| RF-02 | Gerenciar pacotes (`PACOTE_BASE`, `PACOTE_ADICIONAL`, `AULA_AVULSA`, `PACOTE_PERSONALIZADO`) | Must | Contratos e parcelas refletem valores corretos |
| RF-03 | Calcular DRE, IRPF e Saúde Financeira | Should | Indicadores consistentes com receitas e despesas |

## Critérios de Aceitação
```gherkin
Dado um instrutor com plano BASICO
Quando tenta acessar módulo restrito ao plano MASTER
Então canAccessModule bloqueia o acesso e exibe orientação de upgrade
```
