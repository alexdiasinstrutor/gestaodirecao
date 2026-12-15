-- ==============================================================================
-- MÓDULO PERSONAL_WEALTH: ADMINISTRAÇÃO PESSOAL, PATRIMONIAL & IRPF 2026
-- Migração aditiva e idempotente (4 tabelas isoladas por usuario_id com RLS estrito)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT id::text
  FROM public.users
  WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  LIMIT 1;
$$;

CREATE TABLE IF NOT EXISTS public.personal_incomes (
  id VARCHAR(100) PRIMARY KEY,
  organizacao_id VARCHAR(100) NOT NULL,
  usuario_id VARCHAR(100) NOT NULL,
  titulo VARCHAR(255) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  classificacao_irpf VARCHAR(40) NOT NULL DEFAULT 'TRIBUTAVEL',
  origem_nome VARCHAR(255),
  origem_cpf_cnpj VARCHAR(30),
  valor_centavos INTEGER NOT NULL,
  data_recebimento DATE NOT NULL,
  recorrente BOOLEAN DEFAULT FALSE,
  observacoes TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.personal_expenses (
  id VARCHAR(100) PRIMARY KEY,
  organizacao_id VARCHAR(100) NOT NULL,
  usuario_id VARCHAR(100) NOT NULL,
  descricao VARCHAR(255) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  natureza VARCHAR(30) NOT NULL DEFAULT 'VARIAVEL',
  dedutivel_irpf VARCHAR(40) NOT NULL DEFAULT 'NAO_DEDUTIVEL',
  beneficiario_nome VARCHAR(255),
  beneficiario_cpf_cnpj VARCHAR(30),
  dependente_cpf VARCHAR(30),
  valor_centavos INTEGER NOT NULL,
  data_vencimento DATE NOT NULL,
  data_pagamento DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'PAGA',
  forma_pagamento VARCHAR(40) DEFAULT 'PIX',
  recorrente BOOLEAN DEFAULT FALSE,
  observacoes TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.personal_portfolio_assets (
  id VARCHAR(100) PRIMARY KEY,
  organizacao_id VARCHAR(100) NOT NULL,
  usuario_id VARCHAR(100) NOT NULL,
  nome VARCHAR(255) NOT NULL,
  classe VARCHAR(50) NOT NULL,
  horizonte VARCHAR(30) NOT NULL DEFAULT 'LONGO_PRAZO',
  instituicao_nome VARCHAR(255),
  instituicao_cnpj VARCHAR(30),
  codigo_ativo VARCHAR(40),
  grupo_rfb VARCHAR(10) DEFAULT '04',
  codigo_rfb VARCHAR(10) DEFAULT '02',
  custo_aquisicao_centavos BIGINT NOT NULL DEFAULT 0,
  saldo_31_12_anterior_centavos BIGINT NOT NULL DEFAULT 0,
  valor_atual_centavos BIGINT NOT NULL DEFAULT 0,
  aporte_mensal_planejado_centavos INTEGER DEFAULT 0,
  taxa_anual_estimada NUMERIC(6,2) DEFAULT 11.00,
  proventos_ano_centavos BIGINT DEFAULT 0,
  vendas_ano_centavos BIGINT DEFAULT 0,
  vendas_mes_acima_20k BOOLEAN DEFAULT FALSE,
  observacoes TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.personal_tax_profiles (
  id VARCHAR(100) PRIMARY KEY,
  organizacao_id VARCHAR(100) NOT NULL,
  usuario_id VARCHAR(100) NOT NULL,
  ano_calendario INTEGER NOT NULL DEFAULT 2026,
  dependentes JSONB DEFAULT '[]'::jsonb,
  inss_autonomo_pago_ano_centavos BIGINT DEFAULT 0,
  aliquota_inss_sugerida NUMERIC(5,2) DEFAULT 11.00,
  percentual_meta_investimento NUMERIC(5,2) DEFAULT 20.00,
  possui_ganho_capital_bens BOOLEAN DEFAULT FALSE,
  possui_atividade_rural BOOLEAN DEFAULT FALSE,
  registro_detran VARCHAR(60),
  categorias_cnh_habilitadas VARCHAR(30) DEFAULT 'B',
  observacoes_contador TEXT,
  atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.personal_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_portfolio_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_tax_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.personal_incomes, public.personal_expenses, public.personal_portfolio_assets, public.personal_tax_profiles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.personal_incomes, public.personal_expenses, public.personal_portfolio_assets, public.personal_tax_profiles TO authenticated;

DO $$
DECLARE
  p_tbl text;
BEGIN
  FOREACH p_tbl IN ARRAY ARRAY['personal_incomes', 'personal_expenses', 'personal_portfolio_assets', 'personal_tax_profiles']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "personal_owner_isolation_policy" ON public.%I', p_tbl);
    EXECUTE format(
      'CREATE POLICY "personal_owner_isolation_policy" ON public.%I
       FOR ALL TO authenticated
       USING (
         public.current_app_user_role() = ''SUPER_ADMIN''
         OR usuario_id = public.current_app_user_id()
       )
       WITH CHECK (
         public.current_app_user_role() = ''SUPER_ADMIN''
         OR usuario_id = public.current_app_user_id()
       )',
      p_tbl
    );
  END LOOP;
END
$$;
