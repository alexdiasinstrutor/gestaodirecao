-- =============================================================================
-- Migration: 202612290001_modulo_previdencia_gps.sql
-- Módulo P1: Controle de Guias da Previdência Social (GPS) — Emissão Assistida
-- O Gestão AD NÃO processa pagamentos de GPS nem coleta credenciais Gov.br/bancárias.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Perfil Previdenciário do Instrutor
CREATE TABLE IF NOT EXISTS public.previdencia_perfis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  user_id text NOT NULL,
  tipo_perfil text NOT NULL DEFAULT 'CI_SIMPLIFICADO'
    CHECK (tipo_perfil IN ('CI_SIMPLIFICADO', 'CI_NORMAL', 'MEI_DAS', 'CLT_CONCOMITANTE', 'A_VERIFICAR')),
  fonte_renda text NOT NULL DEFAULT 'CONTA_PROPRIA_PF'
    CHECK (fonte_renda IN ('CONTA_PROPRIA_PF', 'SERVICO_PJ', 'CLT_CONCOMITANTE', 'MEI', 'OUTRO_CI')),
  plano text NOT NULL DEFAULT 'SIMPLIFICADO_1163',
  regra_versao text NOT NULL DEFAULT 'INSS-2026.1',
  condicao_validacao text NOT NULL DEFAULT 'DECLARADA_TITULAR',
  identificador_mascarado text,
  lembretes_opt_in boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- 2. Competências Mensais (12 meses por ano)
CREATE TABLE IF NOT EXISTS public.previdencia_competencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  user_id text NOT NULL,
  competencia text NOT NULL, -- MM/AAAA
  referencia_regra text NOT NULL,
  base_estimada_centavos bigint NOT NULL DEFAULT 0,
  contribuicao_estimada_centavos bigint NOT NULL DEFAULT 0,
  codigo_gps text NOT NULL DEFAULT '1163',
  vencimento date NOT NULL,
  motivo_dispensa_ou_pendencia text,
  status_planejamento text NOT NULL DEFAULT 'PREVISTA'
    CHECK (status_planejamento IN ('SEM_OBRIGACAO_CONFIRMADA', 'A_VERIFICAR', 'PREVISTA', 'AGUARDANDO_PAGAMENTO', 'PAGAMENTO_INFORMADO', 'COMPROVANTE_ANEXADO', 'DIVERGENCIA', 'CONFERIDO_NO_CNIS')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id, competencia)
);

-- 3. Pagamentos Externos Informados pelo Titular
CREATE TABLE IF NOT EXISTS public.previdencia_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL,
  user_id text NOT NULL,
  competencia text NOT NULL, -- MM/AAAA
  data_efetiva date NOT NULL,
  codigo_gps text NOT NULL,
  valor_principal_centavos bigint NOT NULL CHECK (valor_principal_centavos > 0),
  juros_centavos bigint NOT NULL DEFAULT 0 CHECK (juros_centavos >= 0),
  multa_centavos bigint NOT NULL DEFAULT 0 CHECK (multa_centavos >= 0),
  total_pago_centavos bigint NOT NULL CHECK (total_pago_centavos > 0),
  status_evidencia text NOT NULL DEFAULT 'PAGAMENTO_INFORMADO'
    CHECK (status_evidencia IN ('PAGAMENTO_INFORMADO', 'COMPROVANTE_ANEXADO', 'DIVERGENCIA', 'CONFERIDO_NO_CNIS')),
  origem text NOT NULL DEFAULT 'DECLARADO_EXTERNO',
  canal_opcional text,
  observacoes text,
  idempotency_key text NOT NULL,
  updated_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id, idempotency_key)
);

-- 4. Anexos Privados de Comprovantes (JPEG, GIF, PNG, WebP, PDF até 10 MB)
CREATE TABLE IF NOT EXISTS public.previdencia_anexos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pagamento_id uuid NOT NULL REFERENCES public.previdencia_pagamentos(id) ON DELETE CASCADE,
  organization_id text NOT NULL,
  user_id text NOT NULL,
  storage_key text NOT NULL,
  nome_original text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/gif', 'image/png', 'image/webp', 'application/pdf')),
  tamanho_bytes bigint NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 10485760),
  hash_sha256 text NOT NULL,
  removido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Bucket privado (sem URL pública)
INSERT INTO storage.buckets (id, name, public)
VALUES ('previdencia-comprovantes', 'previdencia-comprovantes', false)
ON CONFLICT (id) DO NOTHING;

-- RLS Multi-Tenant Estrito por Titular
ALTER TABLE public.previdencia_perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.previdencia_competencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.previdencia_pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.previdencia_anexos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS prev_perfis_owner ON public.previdencia_perfis;
CREATE POLICY prev_perfis_owner ON public.previdencia_perfis
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  );

DROP POLICY IF EXISTS prev_comp_owner ON public.previdencia_competencias;
CREATE POLICY prev_comp_owner ON public.previdencia_competencias
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  );

DROP POLICY IF EXISTS prev_pag_owner ON public.previdencia_pagamentos;
CREATE POLICY prev_pag_owner ON public.previdencia_pagamentos
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  );

DROP POLICY IF EXISTS prev_anexos_owner ON public.previdencia_anexos;
CREATE POLICY prev_anexos_owner ON public.previdencia_anexos
  FOR ALL USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR (organization_id = public.current_app_org_id() AND user_id = public.current_app_user_id())
  );
