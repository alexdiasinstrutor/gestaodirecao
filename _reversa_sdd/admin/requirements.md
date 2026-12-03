# Módulo `admin` — Requisitos

## Visão Geral
Painel administrativo Master (`SUPER_ADMIN`) para gestão multi-tenant de organizações (`INSTRUTOR_AUTONOMO` e `AUTOESCOLA_CFC`), planos SaaS, usuários master, demandas de alunos, cupons, integridade da base e migração/diagnóstico Supabase.

## Responsabilidades
- Gerenciar ciclo de vida de organizações (`ATIVO`, `BLOQUEADO`, `PENDENTE_APROVACAO`, `VENCIDO`, `TESTE`).
- Configurar valores, limites e matriz de módulos por plano SaaS (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`).
- Executar verificação de integridade de cadastros, remoção de aulas órfãs e reatribuição de alunos.
- Gerenciar demandas de alunos aguardando instrutor (`AGUARDANDO_INSTRUTOR`).
- Diagnosticar conexão, schema e sincronização com o Supabase.

## Regras de Negócio
- Acesso exclusivo ao papel `SUPER_ADMIN` (`src/App.tsx:84-85`). 🟢
- `AdminMasterPanel` inicia na aba `VERIFICADOR` (ou `ORGS` em modo simplificado) (`src/components/admin/AdminMasterPanel.tsx:91-93`). 🟢
- Backup/restauração global restrito ao perfil Master (commit `31839ce`). 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listar, filtrar por status/plano e editar organizações | Must | Alterações persistem em `db.getOrganizations()` |
| RF-02 | Editar e restaurar planos SaaS (`SaaSPlansTableView`) | Must | `saveSaaSPlan` atualiza limites e módulos permitidos |
| RF-03 | Executar varredura de integridade e remover aulas órfãs | Should | `db.verifyCadastrosIntegrity` retorna relatório atualizado |
| RF-04 | Gerar SQL de schema/dump e testar conexão Supabase | Should | `testSupabaseConnection` retorna sucesso/erro claro |

## Critérios de Aceitação
```gherkin
Dado um usuário autenticado com papel SUPER_ADMIN
Quando acessa o Painel Master e altera módulos de um plano SaaS
Então saveSaaSPlan persiste a alteração e canAccessModule reflete o novo escopo
```
