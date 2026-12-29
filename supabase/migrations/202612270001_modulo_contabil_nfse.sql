-- =============================================================================
-- Migration: 202612270001_modulo_contabil_nfse.sql
-- Módulo Contábil & Emissão Nacional de NFS-e (ADR-001)
-- Tabelas dedicadas e isoladas (somente leitura nas tabelas core):
--   1) public.fiscal_perfis_instrutor
--   2) public.emissao_nf_instrutor  (NFS-e emitidas/importadas pelos instrutores aos alunos)
--   3) public.emissao_nf_sistema    (NFS-e emitidas pelo sistema/operadora aos instrutores/orgs)
--   4) public.fiscal_auditoria_log  (Trilha append-only sem PII/chaves/PFX)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Perfis Fiscais de Instrutores / Organizações
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fiscal_perfis_instrutor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  user_id text NOT NULL,
  tipo_pessoa text NOT NULL CHECK (tipo_pessoa IN ('PF', 'PJ')),
  cpf_cnpj text NOT NULL,
  razao_social text NOT NULL,
  inscricao_municipal text,
  regime_tributario text NOT NULL DEFAULT 'AUTONOMO_PF'
    CHECK (regime_tributario IN ('AUTONOMO_PF', 'MEI', 'SIMPLES_NACIONAL', 'LUCRO_PRESUMIDO')),
  cnae_principal text DEFAULT '8599601',
  ctrib_nac_padrao text NOT NULL DEFAULT '080201',
  municipio_ibge text NOT NULL,
  municipio_nome text NOT NULL,
  uf text NOT NULL,
  municipio_emissor_nacional boolean NOT NULL DEFAULT false,
  habilitacao_individual_pf text NOT NULL DEFAULT 'VERIFICAR'
    CHECK (habilitacao_individual_pf IN ('VERIFICAR', 'HABILITADO', 'NAO_HABILITADO')),
  procuracao_ecac_status text NOT NULL DEFAULT 'NAO_OUTORGADA'
    CHECK (procuracao_ecac_status IN ('NAO_OUTORGADA', 'PENDENTE_VALIDACAO', 'ATIVA', 'EXPIRADA', 'REVOGADA')),
  procuracao_validade date,
  serie_dps text NOT NULL DEFAULT '00001',
  ultimo_n_dps bigint NOT NULL DEFAULT 0,
  ambiente_emissao text NOT NULL DEFAULT 'MOCK_LOCAL'
    CHECK (ambiente_emissao IN ('MOCK_LOCAL', 'HOMOLOGACAO_SEFIN', 'PRODUCAO_SEFIN')),
  -- Nunca armazenar senha de certificado ou PFX em texto puro no banco
  credencial_ecac_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_fiscal_perfis_org_user
  ON public.fiscal_perfis_instrutor (organization_id, user_id);

-- -----------------------------------------------------------------------------
-- 2. Emissões de NFS-e do Instrutor para o Aluno (emissao_nf_instrutor)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emissao_nf_instrutor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  instructor_user_id text NOT NULL,
  student_id text,
  payment_record_id text,
  origem_emissao text NOT NULL DEFAULT 'MOCK_LOCAL'
    CHECK (origem_emissao IN ('MOCK_LOCAL', 'PROVEDOR_SEFIN', 'IMPORTADA_XML')),
  ambiente text NOT NULL DEFAULT 'MOCK_LOCAL'
    CHECK (ambiente IN ('MOCK_LOCAL', 'HOMOLOGACAO_SEFIN', 'PRODUCAO_SEFIN')),
  status text NOT NULL DEFAULT 'RASCUNHO'
    CHECK (status IN ('RASCUNHO', 'SIMULADA', 'PENDENTE_VALIDACAO', 'VALIDADA_XSD', 'TRANSMITIDA', 'AUTORIZADA', 'REJEITADA', 'CANCELADA', 'SUBSTITUIDA')),
  id_dps text NOT NULL,
  serie_dps text NOT NULL DEFAULT '00001',
  numero_dps bigint NOT NULL,
  numero_nfse text,
  chave_acesso text,
  codigo_verificacao text,
  data_emissao timestamptz NOT NULL DEFAULT now(),
  competencia text NOT NULL, -- YYYY-MM-DD
  municipio_ibge text NOT NULL,
  municipio_nome text NOT NULL,
  uf text NOT NULL,
  prestador_cpf_cnpj text NOT NULL,
  prestador_nome text NOT NULL,
  tomador_cpf_cnpj text,
  tomador_nome text NOT NULL,
  tomador_email text,
  ctrib_nac text NOT NULL DEFAULT '080201',
  descricao_servico text NOT NULL,
  valor_servicos numeric(12,2) NOT NULL CHECK (valor_servicos > 0),
  valor_desconto numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_desconto >= 0),
  valor_iss numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_iss >= 0),
  valor_liquido numeric(12,2) NOT NULL CHECK (valor_liquido >= 0),
  aliquota_iss numeric(5,2) NOT NULL DEFAULT 0,
  liberar_para_aluno boolean NOT NULL DEFAULT true,
  motivo_rejeicao_ou_cancelamento text,
  chave_substituida text,
  xml_dps_preview text,
  xml_nfse_autorizada text,
  hash_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id_dps)
);

CREATE INDEX IF NOT EXISTS idx_emissao_nf_instrutor_org_comp
  ON public.emissao_nf_instrutor (organization_id, competencia DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emissao_nf_instrutor_student
  ON public.emissao_nf_instrutor (organization_id, student_id, liberar_para_aluno);
CREATE INDEX IF NOT EXISTS idx_emissao_nf_instrutor_chave
  ON public.emissao_nf_instrutor (chave_acesso) WHERE chave_acesso IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Emissões de NFS-e do Sistema para Instrutores/Organizações (emissao_nf_sistema)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emissao_nf_sistema (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_organization_id text NOT NULL,
  target_user_id text,
  issued_by_user_id text NOT NULL,
  plano_ou_modulo text NOT NULL DEFAULT 'ACCOUNTING_NFSE',
  referencia_cobranca text,
  origem_emissao text NOT NULL DEFAULT 'MOCK_LOCAL'
    CHECK (origem_emissao IN ('MOCK_LOCAL', 'PROVEDOR_SEFIN', 'IMPORTADA_XML')),
  ambiente text NOT NULL DEFAULT 'MOCK_LOCAL'
    CHECK (ambiente IN ('MOCK_LOCAL', 'HOMOLOGACAO_SEFIN', 'PRODUCAO_SEFIN')),
  status text NOT NULL DEFAULT 'RASCUNHO'
    CHECK (status IN ('RASCUNHO', 'SIMULADA', 'PENDENTE_VALIDACAO', 'VALIDADA_XSD', 'TRANSMITIDA', 'AUTORIZADA', 'REJEITADA', 'CANCELADA', 'SUBSTITUIDA')),
  id_dps text NOT NULL UNIQUE,
  serie_dps text NOT NULL DEFAULT '00001',
  numero_dps bigint NOT NULL,
  numero_nfse text,
  chave_acesso text,
  codigo_verificacao text,
  data_emissao timestamptz NOT NULL DEFAULT now(),
  competencia text NOT NULL, -- YYYY-MM-DD
  municipio_ibge text NOT NULL,
  municipio_nome text NOT NULL,
  uf text NOT NULL,
  prestador_cnpj text NOT NULL,
  prestador_nome text NOT NULL,
  tomador_cpf_cnpj text NOT NULL,
  tomador_nome text NOT NULL,
  tomador_email text,
  ctrib_nac text NOT NULL DEFAULT '010301',
  descricao_servico text NOT NULL,
  valor_servicos numeric(12,2) NOT NULL CHECK (valor_servicos > 0),
  valor_desconto numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_desconto >= 0),
  valor_iss numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_iss >= 0),
  valor_liquido numeric(12,2) NOT NULL CHECK (valor_liquido >= 0),
  aliquota_iss numeric(5,2) NOT NULL DEFAULT 0,
  motivo_rejeicao_ou_cancelamento text,
  chave_substituida text,
  xml_dps_preview text,
  xml_nfse_autorizada text,
  hash_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emissao_nf_sistema_target_org
  ON public.emissao_nf_sistema (target_organization_id, competencia DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emissao_nf_sistema_chave
  ON public.emissao_nf_sistema (chave_acesso) WHERE chave_acesso IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. Trilha de Auditoria Fiscal (append-only, sem segredos/PFX)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fiscal_auditoria_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  actor_user_id text NOT NULL,
  actor_role text NOT NULL,
  tabela_origem text NOT NULL CHECK (tabela_origem IN ('fiscal_perfis_instrutor', 'emissao_nf_instrutor', 'emissao_nf_sistema')),
  registro_id text NOT NULL,
  acao text NOT NULL,
  detalhes_resumo text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fiscal_auditoria_org_date
  ON public.fiscal_auditoria_log (organization_id, created_at DESC);

-- =============================================================================
-- RLS Multi-Tenant Estrito (S01..S04)
-- Requer helpers existentes:
--   public.current_app_user_role()
--   public.current_app_org_id()
--   public.current_app_user_id()
-- =============================================================================

ALTER TABLE public.fiscal_perfis_instrutor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emissao_nf_instrutor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emissao_nf_sistema ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fiscal_auditoria_log ENABLE ROW LEVEL SECURITY;

-- fiscal_perfis_instrutor
DROP POLICY IF EXISTS fiscal_perfis_select_policy ON public.fiscal_perfis_instrutor;
CREATE POLICY fiscal_perfis_select_policy ON public.fiscal_perfis_instrutor
  FOR SELECT USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND (
        public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
        OR user_id = public.current_app_user_id()
      )
    )
  );

DROP POLICY IF EXISTS fiscal_perfis_write_policy ON public.fiscal_perfis_instrutor;
CREATE POLICY fiscal_perfis_write_policy ON public.fiscal_perfis_instrutor
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  );

-- emissao_nf_instrutor (instrutor/org vê e gerencia suas notas; aluno vê somente as liberadas para si)
DROP POLICY IF EXISTS emissao_nf_instrutor_select_policy ON public.emissao_nf_instrutor;
CREATE POLICY emissao_nf_instrutor_select_policy ON public.emissao_nf_instrutor
  FOR SELECT USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND (
        public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
        OR (
          public.current_app_user_role() = 'STUDENT'
          AND liberar_para_aluno = true
          AND student_id = public.current_app_user_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS emissao_nf_instrutor_write_policy ON public.emissao_nf_instrutor;
CREATE POLICY emissao_nf_instrutor_write_policy ON public.emissao_nf_instrutor
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  );

-- emissao_nf_sistema (SUPER_ADMIN gerencia tudo; instrutor/org lê apenas as notas emitidas contra o próprio tenant)
DROP POLICY IF EXISTS emissao_nf_sistema_select_policy ON public.emissao_nf_sistema;
CREATE POLICY emissao_nf_sistema_select_policy ON public.emissao_nf_sistema
  FOR SELECT USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      target_organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  );

DROP POLICY IF EXISTS emissao_nf_sistema_write_policy ON public.emissao_nf_sistema;
CREATE POLICY emissao_nf_sistema_write_policy ON public.emissao_nf_sistema
  FOR ALL USING (public.current_app_user_role() = 'SUPER_ADMIN')
  WITH CHECK (public.current_app_user_role() = 'SUPER_ADMIN');

-- fiscal_auditoria_log (append-only por tenant / SUPER_ADMIN)
DROP POLICY IF EXISTS fiscal_auditoria_select_policy ON public.fiscal_auditoria_log;
CREATE POLICY fiscal_auditoria_select_policy ON public.fiscal_auditoria_log
  FOR SELECT USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (
      organization_id = public.current_app_org_id()
      AND public.current_app_user_role() IN ('ADMIN', 'INSTRUCTOR')
    )
  );

DROP POLICY IF EXISTS fiscal_auditoria_insert_policy ON public.fiscal_auditoria_log;
CREATE POLICY fiscal_auditoria_insert_policy ON public.fiscal_auditoria_log
  FOR INSERT WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR organization_id = public.current_app_org_id()
  );
