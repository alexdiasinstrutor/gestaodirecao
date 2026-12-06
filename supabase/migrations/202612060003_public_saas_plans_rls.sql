-- ==============================================================================
-- MIGRACAO v2.2: LEITURA PUBLICA DE PLANOS SAAS PARA CADASTRO DE INSTRUTORES
-- Permite que visitantes nao autenticados (anon) na tela de cadastro de
-- instrutor visualizem os precos, limites e modulos atualizados pelo Master
-- sem expor nenhum outro registro de audit_logs.
-- ==============================================================================

GRANT SELECT ON public.audit_logs TO anon;

DROP POLICY IF EXISTS "public_read_saas_plan_definitions" ON public.audit_logs;
CREATE POLICY "public_read_saas_plan_definitions" ON public.audit_logs
  FOR SELECT TO anon, authenticated
  USING (entidade = 'SaaSPlanDefinition');
