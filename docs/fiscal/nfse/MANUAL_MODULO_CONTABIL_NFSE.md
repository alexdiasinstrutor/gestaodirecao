# Manual Técnico e Operacional Completo — Módulo Contábil & Emissão Nacional de NFS-e (`/contabil`)

> **Versão:** `v9.5` (27/12/2026) • **Rota Isolada:** `/contabil` • **Modo Operacional Atual:** `MOCK_LOCAL` (*fail-closed* — sem transmissão real à SEFIN até credenciamento oficial, procuração eletrônica e-CAC e homologação em Produção Restrita).

---

## Sumário Rápido
1. [Visão Geral, Padrão Nacional (DPS v1.02) e Isolamento Arquitetural](#1-visão-geral-padrão-nacional-dps-v102-e-isolamento-arquitetural)
2. [Regra Comercial (`ACCOUNTING_NFSE`) e Matriz RBAC](#2-regra-comercial-accounting_nfse-e-matriz-rbac)
3. [Modelagem SQL e Diferença entre as Duas Tabelas de Emissão](#3-modelagem-sql-e-diferença-entre-as-duas-tabelas-de-emissão)
4. [Manual do Instrutor — Tela por Tela e Campo por Campo](#4-manual-do-instrutor--tela-por-tela-e-campo-por-campo)
5. [Manual do Administrador Master (`SUPER_ADMIN`)](#5-manual-do-administrador-master-super_admin)
6. [Manual do Aluno (`ALUNO`)](#6-manual-do-aluno-aluno)
7. [Operação SQL no Supabase, Rollback e Virada para SEFIN Nacional](#7-operação-sql-no-supabase-rollback-e-virada-para-sefin-nacional)
8. [Perguntas Frequentes (FAQ) e Solução de Problemas](#8-perguntas-frequentes-faq-e-solução-de-problemas)

---

## 1. Visão Geral, Padrão Nacional (DPS v1.02) e Isolamento Arquitetural

O **Módulo Contábil & Emissão Nacional de NFS-e** prepara o **Gestão AD** para o **Padrão Nacional da NFS-e (DPS v1.02)** com **zero impacto** no núcleo operacional do sistema (agenda, alunos, check-in GPS, veículos, cobranças PIX e DRE).

### Como o isolamento garante que nada no sistema atual quebre
- **Carregamento sob demanda (`React.lazy`):** todo o módulo reside em `src/accounting/` e é compilado em um *chunk* separado no Vite (`AccountingStandaloneApp`). Usuários que não contratam o módulo não carregam esse código nem veem o atalho no menu.
- **Ponte Somente Leitura (`src/accounting/dbReadBridge.ts`):** lê `students`, `payment_records` e `organizations` exclusivamente com `.select(...)` (ou fallback local de leitura). **Nenhuma tabela pré-existente sofre `INSERT`, `UPDATE`, `DELETE` ou `ALTER TABLE`.**
- **Persistência Híbrida Isolada (`src/accounting/accountingStore.ts`):** grava exclusivamente nas 4 tabelas contábeis dedicadas (ou em chaves `localStorage` próprias com prefixo `gestaoad_acc_v1_*` quando offline).

---

## 2. Regra Comercial (`ACCOUNTING_NFSE`) e Matriz RBAC

### 2.1 Contratação Avulsa (`contratacaoAvulsa: true`)
Em `src/lib/saasPlans.ts`, o módulo `ACCOUNTING_NFSE` possui `contratacaoAvulsa: true`:
- Nasce **desativado por padrão em todos os planos** (`DEMO`, `BASICO`, `AVANCADO` e `MASTER`).
- No modal **Editar Organização** (`Console Master → Instrutores → Editar`), aparece com o selo **`ADICIONAL CONTRATADO À PARTE`**.
- Ao clicar em **"Liberar Todos"**, o sistema libera todos os módulos padrão do plano **sem marcar `ACCOUNTING_NFSE` automaticamente** — o `SUPER_ADMIN` deve marcá-lo explicitamente após a contratação.
- **Bloqueio de acesso direto:** se um instrutor não contratante digitar `/contabil` na barra de endereços, o sistema exibe a tela de proteção *"Módulo Contábil & NFS-e (Contratação Adicional)"* com o botão **"Voltar ao Sistema Principal"**.

### 2.2 Matriz de Permissões por Perfil (RBAC)

| Funcionalidade / Aba | `SUPER_ADMIN` (Master) | `INSTRUTOR` / `ADMIN_ORG` (Contratante) | `ALUNO` |
| :--- | :---: | :---: | :---: |
| Atalho `Contábil & NFS-e` no menu lateral | Sempre visível | Visível apenas com `ACCOUNTING_NFSE` ativo | Não exibido |
| `Faturamento Sistema (emissao_nf_sistema)` | Leitura + Emissão + Cancelamento | Somente leitura das notas recebidas | Sem acesso |
| `Clientes Adicionais & Saúde SQL` | Acesso total | Sem acesso | Sem acesso |
| `Notas Instrutor → Aluno (emissao_nf_instrutor)` | Acesso total | Emissão, XML, DANFSe, Importação, Cancelamento | Somente suas notas liberadas |
| `Rascunho Assistido (Leitura DB)` | Acesso total | Acesso ao próprio tenant | Sem acesso |
| `Configuração Fiscal & e-CAC` | Acesso total | Acesso ao próprio tenant | Sem acesso |
| `Kit Contador & Notas Recebidas` | Acesso total | Exportação CSV/JSON do próprio tenant | Sem acesso |
| `Catálogo Nacional (5.571 IBGE)` | Acesso total | Acesso total (consulta) | Sem acesso |

---

## 3. Modelagem SQL e Diferença entre as Duas Tabelas de Emissão

A migration [202612270001_modulo_contabil_nfse.sql](file:///c:/temp/gestaoad/site-alex-v2/supabase/migrations/202612270001_modulo_contabil_nfse.sql) cria **4 tabelas dedicadas** com **RLS multi-tenant estrito**:

### 3.1 Por que existem duas tabelas de NFS-e?
1. **`public.emissao_nf_instrutor` (Instrutor → Aluno):**
   - **Quem presta o serviço:** o instrutor autônomo (CPF) ou organização/CFC (CNPJ).
   - **Quem toma o serviço:** o aluno ou contratante das aulas práticas.
   - **Visibilidade:** instrutor/organização gerencia todas as notas do seu `organization_id`; o aluno enxerga **somente** as notas com `student_id = current_app_user_id()` e `liberar_para_aluno = true`.
2. **`public.emissao_nf_sistema` (Operadora Gestão AD → Instrutor/Organização):**
   - **Quem presta o serviço:** a operadora da plataforma Gestão AD (`prestador_cnpj`).
   - **Quem toma o serviço:** o instrutor ou organização que contratou a assinatura SaaS ou o módulo adicional `ACCOUNTING_NFSE`.
   - **Visibilidade:** apenas o `SUPER_ADMIN` pode emitir ou cancelar; o instrutor/organização destinatária (`target_organization_id`) pode consultar e baixar o DANFSe na aba **Kit Contador & Notas Recebidas**.

### 3.2 Dicionário Resumido das 4 Tabelas

| Tabela | Colunas-Chave | Regra RLS & Segurança |
| :--- | :--- | :--- |
| `fiscal_perfis_instrutor` | `organization_id`, `user_id`, `tipo_pessoa` (`PF`/`PJ`), `cpf_cnpj`, `regime_tributario`, `municipio_ibge`, `habilitacao_individual_pf` (`VERIFICAR`/`HABILITADO`/`NAO_HABILITADO`), `procuracao_ecac_status`, `serie_dps`, `ultimo_n_dps`, `ambiente_emissao` | Nunca armazena `.pfx`, senha ou token Gov.br. Leitura/escrita restrita ao próprio tenant ou `SUPER_ADMIN`. |
| `emissao_nf_instrutor` | `organization_id`, `instructor_user_id`, `student_id`, `payment_record_id`, `origem_emissao` (`MOCK_LOCAL`/`PROVEDOR_SEFIN`/`IMPORTADA_XML`), `status`, `id_dps` (45 chars), `numero_nfse`, `chave_acesso`, `competencia`, `ctrib_nac`, `valor_servicos`, `valor_desconto`, `valor_iss`, `valor_liquido`, `liberar_para_aluno`, `xml_dps_preview`, `xml_nfse_autorizada`, `hash_sha256` | Tenant escreve/lê suas notas; aluno lê somente suas notas com `liberar_para_aluno = true`. |
| `emissao_nf_sistema` | `target_organization_id`, `target_user_id`, `issued_by_user_id`, `plano_ou_modulo`, `status`, `id_dps`, `numero_nfse`, `prestador_cnpj`, `tomador_cpf_cnpj`, `ctrib_nac` (`010301`), `valor_servicos`, `valor_iss`, `valor_liquido` | Escrita exclusiva `SUPER_ADMIN`; leitura permitida ao `target_organization_id`. |
| `fiscal_auditoria_log` | `organization_id`, `actor_user_id`, `actor_role`, `tabela_origem`, `registro_id`, `acao`, `detalhes_resumo`, `created_at` | *Append-only* (`INSERT` + `SELECT` por tenant). Todos os campos sensíveis passam por `sanitizeSecretFields` (`[REDACTED]`). |

---

## 4. Manual do Instrutor — Tela por Tela e Campo por Campo

Ao entrar em `/contabil` (pelo atalho **Contábil & NFS-e** no menu lateral, expandindo **+ itens** caso o menu esteja resumido), você vê no cabeçalho fixo:
- **Voltar ao Sistema:** retorna à rota `/` preservando sua sessão autenticada.
- **Manual NFS-e (PDF):** abre este guia ilustrado em PDF em nova aba.
- **Selo `AMBIENTE: MOCK_LOCAL (SEFIN REAL DESLIGADA)`** + faixa normativa **LC 214/2025**: confirma que nenhuma transmissão real está sendo enviada à Receita/Prefeitura durante a fase de preparação.

### 4.1 Aba: Configuração Fiscal & e-CAC (`fiscal_perfis_instrutor`)
Preencha antes de emitir sua primeira NFS-e simulada:

| Campo | Valores / Formato | Explicação Prática |
| :--- | :--- | :--- |
| **Tipo de Pessoa** | `PF` ou `PJ` | Define se o `tpInsc` do `TSIdDPS` será `1` (CPF) ou `2` (CNPJ). |
| **CPF / CNPJ** | 11 ou 14 dígitos | Somente números; validado na geração do XML DPS v1.02. |
| **Nome / Razão Social** | Texto livre | Preenchido no bloco `<prest><xNome>` e no DANFSe. |
| **Regime Tributário** | `AUTONOMO_PF`, `MEI`, `SIMPLES_NACIONAL`, `LUCRO_PRESUMIDO` | Mapeia automaticamente `<opSimpNac>`: `1` (Não optante / Autônomo PF / Presumido), `2` (MEI) ou `3` (Simples Nacional). |
| **Código IBGE (7 dígitos)** | Ex.: `3106705` (Betim/MG) | Município emissor (`cLocEmi`) e de prestação (`cLocPrestacao`). |
| **Inscrição Municipal** | Opcional | Preencha se possuir cadastro mobiliário na prefeitura (`<IM>`). |
| **Habilitação Individual PF** | `VERIFICAR` (padrão), `HABILITADO`, `NAO_HABILITADO` | **Regra crítica:** a adesão da prefeitura ao Emissor Nacional **não** habilita automaticamente um CPF autônomo; confirme na prefeitura antes de mudar para `HABILITADO`. |
| **Procuração Eletrônica e-CAC** | `NAO_OUTORGADA`, `PENDENTE_VALIDACAO`, `ATIVA`, `EXPIRADA`, `REVOGADA` | Controle do status de outorga eletrônica no portal e-CAC para futura transmissão assistida. |
| **Série DPS** | 5 dígitos (padrão `00001`) | Compõe o identificador único da DPS. O contador `ultimoNDps` incrementa automaticamente a cada emissão. |

### 4.2 Aba: Notas Instrutor → Aluno (`emissao_nf_instrutor`)

#### Listagem Principal
Exibe `#Número / Origem` (`MOCK_LOCAL` ou `IMPORTADA_XML`), `Competência`, `Tomador (Aluno)`, `Valor` e `Status` (`AUTORIZADA`, `CANCELADA`). Ações disponíveis por linha:
- **PDF DANFSe:** gera e baixa o Documento Auxiliar da NFS-e em PDF com tarja `SIMULAÇÃO LOCAL (MOCK_LOCAL) — SEM VALOR FISCAL`.
- **Ver XML:** abre o modal com o XML completo (`DPS v1.02` + wrapper simulado `NFSe`). Fecha com `Esc`.
- **Cancelar:** altera o status para `CANCELADA` e grava evento na trilha de auditoria.

#### Modal: Nova NFS-e Simulada (10 Campos + Fórmulas)
- **Aluno Cadastrado (`<select>` A–Z):** lista todos os alunos da organização em ordem alfabética (ou *"Tomador avulso / manual"*). Ao selecionar um aluno, preenche automaticamente Nome, CPF e E-mail.
- **Nome do Tomador** (obrigatório) e **CPF/CNPJ do Tomador** (opcional; se informado, exige 11 ou 14 dígitos).
- **Competência (`AAAA-MM-DD`):** segue estritamente o tipo `TSData` do schema nacional v1.02.
- **`cTribNac` (6 dígitos):** código de tributação nacional (padrão `080201` — instrução/ensino prático; CNAE `8599-6/01`).
- **Valor Serviço (R$), Desconto (R$) e Alíquota ISS (%):** campos numéricos permitem digitação livre e normalizam para 2 casas decimais no `onBlur`.
  - **Cálculo automático:**
    - $\text{Base de Cálculo} = \max(0,\; \text{Valor Serviços} - \text{Desconto})$
    - $\text{Valor ISS} = \text{Base} \times \frac{\text{Alíquota ISS}}{100}$
    - $\text{Valor Líquido} = \text{Base} - \text{Valor ISS}$
- **Discriminação do Serviço:** descrição clara (mínimo 5 caracteres), ex.: *"Aulas práticas de direção veicular — Categoria B"*.
- **Liberar DANFSe para o aluno no portal:** quando marcado, torna a nota imediatamente visível na visão do aluno em `/contabil`.

#### Modal: Ver XML — Anatomia do `TSIdDPS` (45 caracteres)
O identificador `Id` dentro de `<infDPS Id="...">` possui exatamente **45 caracteres**:
`DPS` (3) + `cLocEmi` (7 dígitos IBGE) + `tpInsc` (1: `'1'` CPF / `'2'` CNPJ) + `inscFed` (14 dígitos com zeros à esquerda) + `serie` (5 dígitos) + `nDPS` (15 dígitos).
- Exemplo (Betim `3106705`, CPF `12345678909`, série `00001`, nº `42`):
  `DPS310670510001234567890900001000000000000042` (45 posições).

#### Modal: Importar XML Externo (Segurança Anti-XXE)
Permite importar notas já emitidas diretamente no Portal Nacional ou na prefeitura para centralizar seu histórico e Kit Contador:
- **6 Travas Anti-XXE (`xmlSecurityValidator.ts`):** rejeita arquivos vazios ou `> 2 MB`, bytes nulos (`\u0000`), declarações `<!DOCTYPE>`, `<!ENTITY>`, DTDs (`<!ELEMENT>`, `<!ATTLIST>`, `<!NOTATION>`), referências externas `SYSTEM`/`PUBLIC` e tags `<script>`/`javascript:`.

### 4.3 Aba: Rascunho Assistido (Leitura DB)
Consulta os recebimentos reais (`payment_records`) cruzados com `students` **sem alterar o financeiro**. Clique em **"Gerar Rascunho DPS"** em qualquer linha para abrir o modal *Nova NFS-e Simulada* já preenchido com aluno, data, descrição e valor.

### 4.4 Aba: Kit Contador & Notas Recebidas
1. Selecione a competência mensal (`AAAA-MM`).
2. **Baixar CSV:** exporta arquivo UTF-8 com BOM (abre acentuação corretamente no Excel) separado por `;` com **16 colunas**:
   `TIPO_TABELA; STATUS; AMBIENTE; NUMERO_NFSE; ID_DPS; COMPETENCIA; PRESTADOR_DOC; PRESTADOR_NOME; TOMADOR_DOC; TOMADOR_NOME; CTRIB_NAC; VALOR_SERVICOS; VALOR_DESCONTO; VALOR_ISS; VALOR_LIQUIDO; CHAVE_ACESSO`.
3. **Baixar JSON:** exporta pacote completo estruturado com resumo financeiro e matrizes `emissaoNfInstrutor` e `emissaoNfSistemaRecebidas`.
4. **Notas Emitidas pelo Sistema para Sua Organização:** lista as notas da tabela `emissao_nf_sistema` com botão de download **DANFSe PDF**.

### 4.5 Aba: Catálogo Nacional (5.571 IBGE)
Consulte qualquer município brasileiro (`public/fiscal/municipios_nfse_5571.json`):
- **Total na base:** `5.571` municípios (`3.550` com Emissor Nacional `Sim`, `1.995` `Não`, `26` convênios inativos).
- **Filtros combinados:** busca por nome/IBGE, filtro por UF e caixa **"Somente Emissor Nacional"**, com paginação de 20 registros por página.

---

## 5. Manual do Administrador Master (`SUPER_ADMIN`)

1. **Habilitação Avulsa (`Console Master → Instrutores → Editar`):** localize o módulo `Módulo Contábil & Emissão Nacional de NFS-e` (`ADICIONAL CONTRATADO À PARTE`), marque-o e clique em **Salvar Alterações**.
2. **Aba `Faturamento Sistema (emissao_nf_sistema)`:**
   - Clique em **Emitir NFS-e do Sistema**, selecione a organização em ordem alfabética `A–Z`, informe `Plano / Módulo` (ex.: `ACCOUNTING_NFSE`), competência, valor e discriminação (`cTribNac` padrão `010301`).
   - Baixe o **PDF DANFSe** corporativo ou cancele notas simuladas quando necessário.
3. **Aba `Clientes Adicionais & Saúde SQL`:**
   - Clique em **Verificar Tabelas** para validar em tempo real se as 4 tabelas (`fiscal_perfis_instrutor`, `emissao_nf_instrutor`, `emissao_nf_sistema`, `fiscal_auditoria_log`) já foram criadas no Supabase e estão acessíveis via RLS.
   - Confira a lista de organizações com `ACCOUNTING_NFSE` ativo e acompanhe a **Trilha de Auditoria Fiscal**.

---

## 6. Manual do Aluno (`ALUNO`)

- Ao acessar `/contabil`, o aluno vê **exclusivamente** a aba **Minhas Notas Fiscais Liberadas**.
- **Privacidade e LGPD:** notas de outros alunos, notas não liberadas (`liberar_para_aluno = false`) e notas corporativas (`emissao_nf_sistema`) são bloqueadas tanto na interface quanto pelas políticas RLS do banco.
- **Recibo × NFS-e:** o recibo de pagamento emitido no sistema comprova a quitação financeira entre aluno e instrutor; a **NFS-e / DANFSe** é o documento fiscal de serviço (em fase `MOCK_LOCAL` exibe tarja clara informando tratar-se de simulação sem valor fiscal).

---

## 7. Operação SQL no Supabase, Rollback e Virada para SEFIN Nacional

1. **Aplicar a Migration:** execute [202612270001_modulo_contabil_nfse.sql](file:///c:/temp/gestaoad/site-alex-v2/supabase/migrations/202612270001_modulo_contabil_nfse.sql) no SQL Editor do Supabase e confira as 4 tabelas clicando em **Verificar Tabelas** no `/contabil` (ou seguindo [ROLLBACK_E_OPERACAO_SQL.md](file:///c:/temp/gestaoad/site-alex-v2/docs/fiscal/nfse/ROLLBACK_E_OPERACAO_SQL.md)).
2. **Checklist de 6 Etapas para Ativação Futura da SEFIN Nacional (Produção Real):**
   1. Credenciamento oficial da operadora/provedor na SEFIN Nacional.
   2. Implementação do cofre seguro no backend (Edge Function / servidor) para custódia do Certificado Digital A1 (`.pfx`) — jamais no frontend.
   3. Coleta e validação da **Procuração Eletrônica no e-CAC** para cada cliente PJ/PF (`procuracao_ecac_status = 'ATIVA'`).
   4. Confirmação individual de habilitação municipal para instrutores PF (`habilitacao_individual_pf = 'HABILITADO'`).
   5. Bateria de testes em **Produção Restrita (`tpAmb = 2`)** validando assinatura XML-DSig e retorno de chave de 50 posições.
   6. Liberação controlada da flag `VITE_NFSE_REAL_SEFIN_ENABLED` e política `realSefinAllowed` para `tpAmb = 1`.

---

## 8. Perguntas Frequentes (FAQ) e Solução de Problemas

- **"Não vejo o botão Contábil & NFS-e no menu lateral do instrutor":** verifique se o `SUPER_ADMIN` habilitou `ACCOUNTING_NFSE` na organização e, se o menu lateral estiver resumido pela altura da tela, clique em **`+ itens (N)`** na parte inferior do menu.
- **"Recebi bloqueio ao acessar `/contabil`":** a organização ainda não contratou o módulo adicional `ACCOUNTING_NFSE`.
- **"Erro `Declaração <!DOCTYPE> bloqueada por política anti-XXE` ao importar XML":** o arquivo XML colado contém cabeçalho DTD proibido por segurança; remova declarações `<!DOCTYPE>`/`<!ENTITY>` ou importe o XML limpo baixado do Emissor Nacional.
- **"Emissão real SEFIN bloqueada (fail-closed)":** comportamento esperado e seguro enquanto o módulo operar em `MOCK_LOCAL`.
