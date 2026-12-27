# Manual Técnico e Operacional — Módulo Contábil & Emissão Nacional de NFS-e (`/contabil`)

> **Versão:** v9.5 (27/12/2026) • **Ambiente Atual:** `MOCK_LOCAL` (*fail-closed* — sem transmissão real à SEFIN até credenciamento, procuração eletrônica e-CAC e Produção Restrita).

---

## 1. Arquitetura Isolada e Garantia de Não-Quebra

O **Módulo Contábil & Emissão Nacional de NFS-e** foi projetado para operar de forma **totalmente independente** do núcleo operacional do Gestão AD (alunos, agenda, veículos, check-in GPS e financeiro padrão):

- **Carregamento sob demanda (`React.lazy`):** reside em `src/accounting/AccountingStandaloneApp.tsx` e é carregado exclusivamente na rota `/contabil` (chunk isolado no build de produção).
- **Ponte Somente Leitura (`src/accounting/dbReadBridge.ts`):** consulta `students`, `payment_records` e `organizations` apenas em modo leitura (`.select(...)`), sem alterar esquemas nem gravar dados nas tabelas pré-existentes.
- **Zero impacto em usuários sem contratação:** quem não contratou o módulo continua operando o Gestão AD normalmente sem ver o atalho ou carregar o código contábil.

---

## 2. Regra Comercial (`ACCOUNTING_NFSE`)

- **Contratação Avulsa (`contratacaoAvulsa: true`):** definido em `src/lib/saasPlans.ts`, nasce **desativado por padrão em todos os planos** (`DEMO`, `BASICO`, `AVANCADO` e `MASTER`).
- **Habilitação pelo Administrador Master:** no **Console Master → Instrutores → Editar Organização**, o módulo aparece com o selo `ADICIONAL CONTRATADO À PARTE`. O botão **"Selecionar Todos"** preserva os módulos padrão sem marcar `ACCOUNTING_NFSE` automaticamente; o `SUPER_ADMIN` deve marcá-lo explicitamente após a contratação.
- **Bloqueio de Acesso Direto:** se um instrutor sem o módulo tentar acessar `/contabil` diretamente pela URL, o sistema exibe a tela de proteção *"Módulo Contábil & NFS-e (Contratação Adicional)"* com botão para retornar ao sistema principal.

---

## 3. Separação Estrita em Duas Tabelas de Emissão (`SQL + RLS`)

A migration [202612270001_modulo_contabil_nfse.sql](file:///c:/temp/gestaoad/site-alex-v2/supabase/migrations/202612270001_modulo_contabil_nfse.sql) cria 4 tabelas isoladas com **RLS multi-tenant estrito**:

1. **`public.emissao_nf_instrutor`** — NFS-e emitidas ou importadas pelos **instrutores** (`prestador` = CPF/CNPJ do instrutor; `tomador` = aluno/contratante).
   - O aluno visualiza **exclusivamente** as notas vinculadas ao seu `student_id` onde `liberar_para_aluno = true`.
2. **`public.emissao_nf_sistema`** — NFS-e emitidas pela **operadora do sistema (Gestão AD)** para os **instrutores/organizações** que contrataram o plano SaaS ou o módulo adicional.
   - Escrita restrita a `SUPER_ADMIN`; leitura liberada apenas ao tenant destinatário (`target_organization_id`).
3. **`public.fiscal_perfis_instrutor`** — Cadastro fiscal PF/PJ, município IBGE, regime tributário, série/numeração DPS, `habilitacao_individual_pf` e status da procuração e-CAC.
4. **`public.fiscal_auditoria_log`** — Trilha *append-only* de ações fiscais (sem armazenamento de PFX, senhas ou tokens).

---

## 4. Guia Passo a Passo por Perfil

### 4.1 Administrador Master (`SUPER_ADMIN`)
1. **Habilitar o módulo:** em `Console Master → Editar Organização`, marque `Módulo Contábil & Emissão Nacional de NFS-e` (`ADICIONAL CONTRATADO À PARTE`) e salve.
2. **Acessar `/contabil`:** clique em **Contábil & NFS-e** na barra lateral.
3. **Faturamento Sistema (`emissao_nf_sistema`):** clique em **Emitir NFS-e do Sistema**, selecione a organização em ordem alfabética `A–Z`, informe módulo/plano, competência e valor. É possível baixar o **PDF DANFSe** e cancelar notas em simulação.
4. **Clientes Adicionais & Saúde SQL:** clique em **Verificar Tabelas** para confirmar se as 4 tabelas da migration estão ativas no Supabase, confira as organizações habilitadas e acompanhe a **Trilha de Auditoria Fiscal**.
5. **Catálogo Nacional (5.571 IBGE):** pesquise por município ou código IBGE, filtre por UF ou por adesão ao Emissor Nacional e navegue de forma paginada.

### 4.2 Instrutor / Organização Habilitada (`INSTRUTOR` / `ADMIN_ORG`)
1. **Configuração Fiscal & e-CAC:** informe tipo de pessoa (`PF` ou `PJ`), CPF/CNPJ, regime tributário (`AUTONOMO_PF`, `MEI`, `SIMPLES_NACIONAL`, `LUCRO_PRESUMIDO`), código IBGE de 7 dígitos, série DPS e status da procuração eletrônica e-CAC.
2. **Notas Instrutor → Aluno (`emissao_nf_instrutor`):**
   - **Nova NFS-e Simulada:** selecione o aluno em ordem alfabética `A–Z` (ou informe tomador manual), competência, `cTribNac` (padrão `080201`), valor, desconto, alíquota ISS e marque **Liberar DANFSe para o aluno no portal**.
   - **Ver XML & PDF DANFSe:** inspecione o XML padrão nacional (`DPS v1.02`) com `TSIdDPS` de 45 caracteres e baixe o PDF DANFSe (com tarja de simulação `MOCK_LOCAL`).
   - **Importar XML Externo (Anti-XXE):** cole XML emitido externamente (Emissor Nacional ou prefeitura). Payloads com `<!DOCTYPE>`, `<!ENTITY>` ou DTD externo são bloqueados automaticamente.
3. **Rascunho Assistido (Leitura DB):** visualize recebimentos reais (`payment_records`) e clique em **Gerar Rascunho DPS** para abrir o modal já preenchido.
4. **Kit Contador & Notas Recebidas:** selecione o mês (`AAAA-MM`), baixe o pacote consolidado em **CSV** (UTF-8 com BOM) ou **JSON**, e consulte as notas emitidas pelo Gestão AD em `emissao_nf_sistema`.

### 4.3 Aluno (`ALUNO`)
- Ao acessar `/contabil`, o aluno visualiza **exclusivamente** a aba **Minhas Notas Fiscais** com as NFS-e da sua organização marcadas como liberadas para o seu `student_id`, podendo baixar o **DANFSe PDF**.

---

## 5. Conformidade Normativa, Segurança e Virada para SEFIN Nacional

- **Padrão Nacional DPS v1.02:** `TSIdDPS` com 45 posições (`DPS` + `cLocEmi(7)` + `tpInsc(1)` + `inscFed(14)` + `serie(5)` + `nDPS(15)`), namespace `http://www.sped.fazenda.gov.br/nfse` e competência `AAAA-MM-DD`.
- **Catálogo 5.571 Municípios (`public/fiscal/municipios_nfse_5571.json`):** contém os 5.571 códigos IBGE (`3.550` com Emissor Nacional ativo, `1.995` sem, `26` inativos). A coluna `habilitacaoIndividualPf` permanece **`VERIFICAR`** por padrão — a adesão municipal **não** implica habilitação automática de CPF autônomo.
- **Reforma Tributária (`LC 214/2025`):** em 2026, a transição IBS/CBS opera com alíquotas-teste e dispensa de recolhimento condicionada às obrigações acessórias.
- **Segurança & Fail-Closed:** `isRealSefinEnabled()` retorna `false` por padrão (`MOCK_LOCAL`). Nenhuma chave privada, `.pfx`, senha de certificado ou `service_role` trafega ou é salva no frontend.
- **Operação SQL e Rollback:** consulte [ROLLBACK_E_OPERACAO_SQL.md](file:///c:/temp/gestaoad/site-alex-v2/docs/fiscal/nfse/ROLLBACK_E_OPERACAO_SQL.md) e [ADR-001-arquitetura-modulo-contabil-nfse.md](file:///c:/temp/gestaoad/site-alex-v2/docs/fiscal/nfse/ADR-001-arquitetura-modulo-contabil-nfse.md).
