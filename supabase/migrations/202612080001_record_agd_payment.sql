
-- Confirm payment and amortize its receivable in one PostgreSQL transaction.
CREATE OR REPLACE FUNCTION public.record_agd_payment(p_payment jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  payment public.payment_records%ROWTYPE;
  receipt public.accounts_receivable%ROWTYPE;
  previous public.payment_records%ROWTYPE;
  actor_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Faça login para confirmar o recebimento.' USING ERRCODE = '42501';
  END IF;
  actor_role := public.current_app_user_role();
  IF actor_role IS NULL OR actor_role NOT IN ('SUPER_ADMIN', 'ADMIN_ORG', 'INSTRUTOR') THEN
    RAISE EXCEPTION 'Seu perfil não pode confirmar recebimentos.' USING ERRCODE = '42501';
  END IF;

  payment := jsonb_populate_record(NULL::public.payment_records, p_payment);
  IF NULLIF(btrim(payment.id), '') IS NULL OR payment.valor_centavos IS NULL OR payment.valor_centavos <= 0
      OR payment.data_pagamento IS NULL OR payment.data_pagamento > (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'Informe o valor e a data de pagamento válidos.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO receipt
  FROM public.accounts_receivable
  WHERE id = payment.conta_receber_id
  FOR UPDATE;

  IF NOT FOUND OR receipt.organizacao_id IS DISTINCT FROM payment.organizacao_id
      OR receipt.aluno_id IS DISTINCT FROM payment.aluno_id
      OR (actor_role <> 'SUPER_ADMIN' AND receipt.organizacao_id IS DISTINCT FROM public.current_app_org_id())
      OR NOT EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = payment.aluno_id AND s.organizacao_id = receipt.organizacao_id
          AND (actor_role <> 'INSTRUTOR' OR EXISTS (
            SELECT 1 FROM public.users u
            WHERE lower(u.email) = lower(auth.jwt() ->> 'email')
              AND u.organizacao_id = receipt.organizacao_id AND u.id = s.instrutor_id
          ))
      ) THEN
    RAISE EXCEPTION 'Você não pode confirmar pagamentos para esta cobrança.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO previous FROM public.payment_records WHERE id = payment.id;
  IF FOUND THEN
    IF (previous.conta_receber_id, previous.organizacao_id, previous.aluno_id, previous.valor_centavos,
        previous.metodo, previous.data_pagamento) IS DISTINCT FROM
       (payment.conta_receber_id, payment.organizacao_id, payment.aluno_id, payment.valor_centavos,
        payment.metodo, payment.data_pagamento) THEN
      RAISE EXCEPTION 'Este identificador já está vinculado a outro pagamento.' USING ERRCODE = '23505';
    END IF;
    RETURN to_jsonb(receipt);
  END IF;

  IF receipt.status NOT IN ('PENDENTE', 'PARCIAL', 'VENCIDO') OR
      strpos(upper(coalesce(receipt.descricao, '')), '[CANCELADO') > 0 THEN
    RAISE EXCEPTION 'Esta cobrança não aceita novos pagamentos.' USING ERRCODE = '22023';
  END IF;
  IF payment.valor_centavos > receipt.saldo_devedor_centavos THEN
    RAISE EXCEPTION 'O valor do pagamento não pode superar o saldo pendente.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.payment_records (
    id, organizacao_id, conta_receber_id, aluno_id, valor_centavos, metodo, parcelas,
    taxa_centavos, data_pagamento, comprovante_numero, observacao
  ) VALUES (
    payment.id, payment.organizacao_id, payment.conta_receber_id, payment.aluno_id,
    payment.valor_centavos, payment.metodo, coalesce(payment.parcelas, 1),
    coalesce(payment.taxa_centavos, 0), payment.data_pagamento,
    payment.comprovante_numero, payment.observacao
  );

  UPDATE public.accounts_receivable
  SET valor_pago_centavos = coalesce(valor_pago_centavos, 0) + payment.valor_centavos,
      saldo_devedor_centavos = saldo_devedor_centavos - payment.valor_centavos,
      status = CASE WHEN saldo_devedor_centavos = payment.valor_centavos THEN 'PAGO' ELSE 'PARCIAL' END
  WHERE id = receipt.id
  RETURNING * INTO receipt;

  RETURN to_jsonb(receipt);
END;
$$;

REVOKE ALL ON FUNCTION public.record_agd_payment(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_agd_payment(jsonb) TO authenticated;
