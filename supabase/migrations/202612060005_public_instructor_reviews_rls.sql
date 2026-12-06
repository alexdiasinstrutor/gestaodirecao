-- ==============================================================================
-- MIGRACAO v2.4: AVALIACOES DE INSTRUTORES (1 A 5 ESTRELAS) E RANKING PUBLICO
-- Permite leitura publica (anon/authenticated) das avaliacoes de instrutores
-- (entidade = 'InstructorReview') para exibicao de estrelas, media e comentarios
-- no mapa de busca e no Ranking Mensal/Anual.
-- ==============================================================================

GRANT SELECT ON public.audit_logs TO anon, authenticated;
GRANT INSERT, UPDATE ON public.audit_logs TO authenticated;

DROP POLICY IF EXISTS "public_read_instructor_reviews" ON public.audit_logs;
CREATE POLICY "public_read_instructor_reviews" ON public.audit_logs
  FOR SELECT TO anon, authenticated
  USING (entidade = 'InstructorReview');

DROP POLICY IF EXISTS "authenticated_write_instructor_reviews" ON public.audit_logs;
CREATE POLICY "authenticated_write_instructor_reviews" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (entidade = 'InstructorReview' AND acao = 'AVALIAR_INSTRUTOR');
