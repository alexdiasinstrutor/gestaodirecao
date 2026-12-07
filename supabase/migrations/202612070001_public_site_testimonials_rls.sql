-- ==============================================================================
-- MIGRACAO v2.5: LEITURA PUBLICA DE DEPOIMENTOS DO SITE (GESTAO AD)
-- Permite leitura publica (anon/authenticated) dos depoimentos da plataforma
-- publicados pelo Administrador Master em audit_logs (entidade = 'SiteTestimonial').
-- ==============================================================================

GRANT SELECT ON public.audit_logs TO anon, authenticated;
GRANT INSERT, UPDATE ON public.audit_logs TO authenticated;

DROP POLICY IF EXISTS "public_read_site_testimonials" ON public.audit_logs;
CREATE POLICY "public_read_site_testimonials" ON public.audit_logs
  FOR SELECT TO anon, authenticated
  USING (entidade = 'SiteTestimonial');

DROP POLICY IF EXISTS "authenticated_write_site_testimonials" ON public.audit_logs;
CREATE POLICY "authenticated_write_site_testimonials" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (entidade = 'SiteTestimonial' AND acao = 'PUBLICAR_DEPOIMENTO_SITE');
