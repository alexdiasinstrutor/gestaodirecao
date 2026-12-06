-- ==============================================================================
-- MIGRACAO v2.3: REGISTRO PUBLICO DE DENUNCIAS (CANAL JURIDICO GESTAO AD)
-- Permite que visitantes (anon) ou usuarios autenticados registrem denuncias
-- oficiais (Aluno x Instrutor / Instrutor x Aluno) na tabela audit_logs com
-- entidade = 'PlatformReport', SEM permitir leitura publica (privacidade LGPD).
-- ==============================================================================

GRANT INSERT ON public.audit_logs TO anon, authenticated;

DROP POLICY IF EXISTS "public_insert_platform_reports" ON public.audit_logs;
CREATE POLICY "public_insert_platform_reports" ON public.audit_logs
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    entidade = 'PlatformReport'
    AND acao = 'DENUNCIA_RECEBIDA'
  );
