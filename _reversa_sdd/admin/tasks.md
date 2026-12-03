# Módulo `admin` — Tarefas de Implementação

## Pré-requisitos
- [ ] Dependências `lib/storage.ts` e `lib/saasPlans.ts` disponíveis

## Tarefas
- [ ] T-01, Implementar `AdminMasterPanel` com sub-abas e `runIntegrityScan`
  - Origem no legado: `src/components/admin/AdminMasterPanel.tsx:74-158`
  - Critério de pronto: Todas as 8 sub-abas renderizam e `verifyCadastrosIntegrity` executa sem erros
  - Confiança: 🟢
- [ ] T-02, Implementar `SaaSPlansTableView` com edição e reset de planos
  - Origem no legado: `src/components/admin/SaaSPlansTableView.tsx:24-79`
  - Critério de pronto: Planos salvos e restaurados corretamente
  - Confiança: 🟢
- [ ] T-03, Implementar `SupabaseMigrationModal` e `SupabaseLiveView`
  - Origem no legado: `src/components/admin/SupabaseMigrationModal.tsx:39-76`
  - Critério de pronto: Teste de conexão e geração de SQL operacionais
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Validar acesso restrito ao `SUPER_ADMIN`
- [ ] TT-02, Validar tratamento de erro quando o banco não confirma atualização de plano (`saveError`)
