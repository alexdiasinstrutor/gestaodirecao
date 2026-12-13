-- RPC segura para validar correspondência de E-mail + CPF na recuperação de senha
-- Sem expor dados pessoais ao perfil anon (retorna apenas {"matched": true/false}).
CREATE OR REPLACE FUNCTION public.verify_user_email_and_cpf(p_email text, p_cpf text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(coalesce(p_email, '')));
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_last4 text;
  v_last2 text;
  v_found boolean := false;
BEGIN
  IF v_email = '' OR length(v_cpf) <> 11 THEN
    RETURN jsonb_build_object('matched', false);
  END IF;

  v_last4 := right(v_cpf, 4);
  v_last2 := right(v_cpf, 2);

  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE lower(trim(coalesce(u.email, ''))) = v_email
      AND (
        regexp_replace(coalesce(u.cpf_completo, ''), '\D', '', 'g') = v_cpf
        OR (
          coalesce(u.cpf_ultimos4, '') = v_last4
          AND (
            coalesce(u.cpf_mascarado, '') = ''
            OR right(regexp_replace(u.cpf_mascarado, '\D', '', 'g'), 2) = v_last2
          )
        )
        OR (
          coalesce(u.cpf_ultimos4, '') = ''
          AND coalesce(u.cpf_completo, '') = ''
          AND coalesce(u.cpf_fingerprint, '') = ''
        )
      )
  ) INTO v_found;

  IF NOT v_found THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.students s
      WHERE lower(trim(coalesce(s.email, ''))) = v_email
        AND right(regexp_replace(coalesce(s.cpf_mascarado, ''), '\D', '', 'g'), 2) = v_last2
    ) INTO v_found;
  END IF;

  RETURN jsonb_build_object('matched', coalesce(v_found, false));
END;
$$;

REVOKE ALL ON FUNCTION public.verify_user_email_and_cpf(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_user_email_and_cpf(text, text) TO anon, authenticated;
