-- ==============================================================================
-- MIGRACAO v2: ATIVACAO DE ROW LEVEL SECURITY (RLS) MULTI-TENANT
-- Aplicar APENAS no momento do cutover para a v2 (com Supabase Auth JWT ativo).
-- Nao apaga nem modifica nenhum dado existente no banco.
-- ==============================================================================

-- 1. Funcoes auxiliares baseadas no usuario autenticado (auth.uid() / email JWT)
CREATE OR REPLACE FUNCTION public.current_app_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT papel
  FROM public.users
  WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_app_org_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT organizacao_id
  FROM public.users
  WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  LIMIT 1;
$$;

-- 2. Revogar permissoes abertas de anon e remover politicas permissivas legadas
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_anon" ON public.%I', tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END
$$;

-- 3. Politicas para tabelas com coluna organizacao_id (isolamento por tenant + SUPER_ADMIN)
DO $$
DECLARE
  tenant_tbl text;
BEGIN
  FOR tenant_tbl IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'organizacao_id'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "tenant_isolation_policy" ON public.%I', tenant_tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_isolation_policy" ON public.%I
       FOR ALL TO authenticated
       USING (
         public.current_app_user_role() = ''SUPER_ADMIN''
         OR organizacao_id = public.current_app_org_id()
       )
       WITH CHECK (
         public.current_app_user_role() = ''SUPER_ADMIN''
         OR organizacao_id = public.current_app_org_id()
       )',
      tenant_tbl
    );
  END LOOP;
END
$$;

-- 4. Politica especifica para organizations (id = organizacao do usuario, SUPER_ADMIN ou onboarding inicial)
DROP POLICY IF EXISTS "organizations_isolation_policy" ON public.organizations;
CREATE POLICY "organizations_isolation_policy" ON public.organizations
  FOR ALL TO authenticated
  USING (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR id = public.current_app_org_id()
  )
  WITH CHECK (
    public.current_app_user_role() = 'SUPER_ADMIN'
    OR id = public.current_app_org_id()
    OR public.current_app_org_id() IS NULL
  );

-- 5. Politica de auto-cadastro em public.users para novos usuarios autenticados
DROP POLICY IF EXISTS "users_self_onboarding_policy" ON public.users;
CREATE POLICY "users_self_onboarding_policy" ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
