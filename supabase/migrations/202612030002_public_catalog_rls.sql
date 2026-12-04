-- ==============================================================================
-- MIGRACAO v2.1: CATALOGO PUBLICO SEGURO PARA AUTO-CADASTRO DE ALUNOS
-- Permite que visitantes nao autenticados (anon) vejam apenas planos ativos e
-- dados publicos de instrutores (sem expor CPF, e-mail, telefone ou senhas).
-- ==============================================================================

-- 1. Leitura publica somente de pacotes ativos (package_offers)
GRANT SELECT ON public.package_offers TO anon;
DROP POLICY IF EXISTS "public_read_active_packages" ON public.package_offers;
CREATE POLICY "public_read_active_packages" ON public.package_offers
  FOR SELECT TO anon
  USING (ativo = true);

-- 2. Leitura publica somente de organizacoes ativas (organizations)
GRANT SELECT ON public.organizations TO anon;
DROP POLICY IF EXISTS "public_read_active_organizations" ON public.organizations;
CREATE POLICY "public_read_active_organizations" ON public.organizations
  FOR SELECT TO anon
  USING (status = 'ATIVO');

-- 3. RPC segura para listar instrutores no Auto-Cadastro e Mapa Publico
-- Nunca retorna cpf, email, telefone, senha_temporaria ou two_factor_secret.
CREATE OR REPLACE FUNCTION public.get_public_instructors()
RETURNS TABLE (
  id varchar,
  organizacao_id varchar,
  nome varchar,
  papel varchar,
  cidade varchar,
  estado varchar,
  avatar_url text,
  registro_detran varchar
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT
    u.id,
    u.organizacao_id,
    u.nome,
    u.papel,
    u.cidade,
    u.estado,
    u.avatar_url,
    u.registro_detran
  FROM public.users u
  JOIN public.organizations o ON o.id = u.organizacao_id
  WHERE u.papel IN ('ADMIN_ORG', 'INSTRUTOR')
    AND o.status = 'ATIVO';
$$;

REVOKE ALL ON FUNCTION public.get_public_instructors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_instructors() TO anon, authenticated;
