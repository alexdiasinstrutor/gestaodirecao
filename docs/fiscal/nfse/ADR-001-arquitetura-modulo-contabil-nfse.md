# ADR-001: Arquitetura Isolada do Módulo Contábil & Emissão Nacional de NFS-e

- **Status:** Aceito (Fase 1 — Base, Catálogo 5.571, Motor DPS v1.02 e Simulação Local)
- **Data:** 2026-12-27
- **Escopo:** Módulo adicional pago à parte (`ACCOUNTING_NFSE`), acessível via rota isolada `/contabil` com carregamento *lazy* (`React.lazy`).

## 1. Contexto e Decisões

1. **Zero Acoplamento e Garantia de Não-Quebra:**
   - O módulo contábil reside em `src/accounting/` e é carregado sob demanda na rota `/contabil`.
   - A leitura de dados existentes (`users`, `organizations`, `students`, `lessons`, `accounts_receivable`, `payment_records`) ocorre **exclusivamente em modo somente leitura** via `src/accounting/dbReadBridge.ts`.
   - Nenhuma tabela existente sofre alteração de schema ou escrita pelo módulo contábil.

2. **Separação Estrita de Emissões em Duas Tabelas:**
   - `public.emissao_nf_instrutor`: Armazena NFS-e emitidas/importadas pelos **instrutores** (`prestador` = instrutor CPF/CNPJ, `tomador` = aluno/contratante). Alunos visualizam apenas notas com `liberar_para_aluno = true` vinculadas ao seu `student_id`.
   - `public.emissao_nf_sistema`: Armazena NFS-e emitidas pelo **sistema/operadora (Gestão AD)** para **instrutores/organizações** que contrataram o plano SaaS ou o módulo adicional. Escrita restrita a `SUPER_ADMIN`; leitura liberada ao tenant destinatário (`target_organization_id`).

3. **Gate Comercial (`contratacaoAvulsa: true`):**
   - `ACCOUNTING_NFSE` nasce **desativado por padrão em todos os planos** (`DEMO`, `BASICO`, `AVANCADO`, `MASTER`), sendo habilitado individualmente pelo `SUPER_ADMIN` em `org.modulosCustomizados` após contratação.

4. **Segurança e Fail-Closed na SEFIN Nacional:**
   - Emissão real na SEFIN (`PRODUCAO_SEFIN` / `HOMOLOGACAO_SEFIN`) permanece bloqueada (*fail-closed*) enquanto não houver credenciamento oficial, procuração eletrônica e-CAC validada e homologação em Produção Restrita.
   - Certificados A1 (`.pfx`), senhas e segredos de Gov.br **nunca** trafegam ou são armazenados no frontend, `localStorage`, logs ou banco em texto puro.
   - Toda entrada XML passa por `validateXmlSecurity` (bloqueio de `<!DOCTYPE>`, `<!ENTITY>`, DTD externo e XXE) antes de qualquer parser.
