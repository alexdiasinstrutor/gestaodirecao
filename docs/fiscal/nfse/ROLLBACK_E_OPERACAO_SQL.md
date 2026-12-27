# Rollback e Operação SQL — Módulo Contábil & NFS-e

## 1. Aplicação da Migration (Supabase SQL Editor)

Execute o arquivo [202612270001_modulo_contabil_nfse.sql](file:///c:/temp/gestaoad/site-alex-v2/supabase/migrations/202612270001_modulo_contabil_nfse.sql) no SQL Editor do projeto Supabase.

Pré-requisitos já existentes no banco:
- `public.current_app_user_role()`
- `public.current_app_org_id()`
- `public.current_app_user_id()`

## 2. Verificação Pós-Execução

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'fiscal_perfis_instrutor',
    'emissao_nf_instrutor',
    'emissao_nf_sistema',
    'fiscal_auditoria_log'
  );
```

## 3. Rollback Seguro (Caso Necessário)

Como todas as tabelas são aditivas e isoladas do núcleo do sistema, o rollback não afeta alunos, agenda, veículos ou financeiro:

```sql
DROP TABLE IF EXISTS public.fiscal_auditoria_log;
DROP TABLE IF EXISTS public.emissao_nf_sistema;
DROP TABLE IF EXISTS public.emissao_nf_instrutor;
DROP TABLE IF EXISTS public.fiscal_perfis_instrutor;
```
