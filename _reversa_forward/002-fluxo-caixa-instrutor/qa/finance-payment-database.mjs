
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from './build/postgres/node_modules/@electric-sql/pglite/dist/index.js';

const pg = new PGlite();
const sql = (name) => fs.readFile(name, 'utf8');
const stamp = '11111111-1111-4111-8111-111111111111';

async function actor(email, role = 'authenticated') {
  await pg.exec('RESET ROLE');
  await pg.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify({ email, sub: stamp })]);
  if (role === 'anon') await pg.exec('SET ROLE anon');
  else await pg.exec('SET ROLE authenticated');
}

const payment = (overrides = {}) => ({
  id: 'qa-pay-1', organizacao_id: 'qa-org', aluno_id: 'qa-student', conta_receber_id: 'qa-account',
  valor_centavos: 3000, metodo: 'PIX', data_pagamento: '2024-12-08',
  comprovante_numero: 'AUT-QAFIN1', ...overrides
});
async function confirm(row) {
  return (await pg.query('SELECT public.record_agd_payment($1::jsonb) AS receipt', [JSON.stringify(row)])).rows[0].receipt;
}

try {
  await pg.exec([
    'CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;',
    "CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;",
    "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(auth.jwt()->>'sub', '')::uuid $$;",
    'GRANT USAGE ON SCHEMA auth TO anon, authenticated;'
  ].join('\n'));
  const schema = await sql('supabase_schema.sql');
  await pg.exec(schema.replace('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";', ''));
  await pg.exec(await sql('supabase/migrations/202612010001_enable_rls_multi_tenant.sql'));
  const migration = await sql('supabase/migrations/202612080001_record_agd_payment.sql');
  await pg.exec(migration);
  await pg.exec(migration);
  await pg.exec([
    "INSERT INTO public.organizations (id,nome,cnpj_cpf) VALUES ('qa-org','Org A','00000000000'),('qa-other','Org B','00000000001');",
    "INSERT INTO public.users (id,organizacao_id,nome,email,papel) VALUES ('qa-instructor','qa-org','Instrutor','instructor@example.invalid','INSTRUTOR'),('qa-instructor2','qa-org','Outro instrutor','teacher2@example.invalid','INSTRUTOR'),('qa-user','qa-org','Aluno','student@example.invalid','ALUNO'),('qa-outsider','qa-other','Outro','outsider@example.invalid','ADMIN_ORG');",
    "INSERT INTO public.students (id,organizacao_id,instrutor_id,nome,cpf_mascarado,cpf_fingerprint,data_nascimento,idade) VALUES ('qa-student','qa-org','qa-instructor','Aluno','Fictício','1','1990-01-01',30),('qa-student2','qa-org','qa-instructor2','Outro','Fictício','2','1990-01-01',30);",
    "INSERT INTO public.accounts_receivable (id,organizacao_id,aluno_id,descricao,valor_total_centavos,saldo_devedor_centavos,data_vencimento,status) VALUES ('qa-account','qa-org','qa-student','Cobrança',10000,10000,'2024-12-10','PENDENTE'),('qa-fault','qa-org','qa-student','Outro',10000,10000,'2024-12-10','PENDENTE'),('qa-cancel','qa-org','qa-student','Cancelada',10000,10000,'2024-12-10','CANCELADO');",
    'ALTER TABLE public.accounts_receivable ADD CONSTRAINT qa_force_rollback CHECK (saldo_devedor_centavos <> 1234);'
  ].join('\n'));

  await actor('instructor@example.invalid');
  const first = await confirm(payment());
  assert.equal(first.saldo_devedor_centavos, 7000);
  assert.equal(first.status, 'PARCIAL');
  assert.deepEqual(await confirm(payment()), first);
  await assert.rejects(confirm(payment({ valor_centavos: 3001 })), /identificador/);
  await assert.rejects(confirm(payment({ id: 'qa-pay-2', valor_centavos: 7001 })), /superar/);
  await assert.rejects(confirm(payment({ id: 'qa-invalid', valor_centavos: 0 })), /válidos/);
  await assert.rejects(confirm(payment({ id: 'qa-invalid', valor_centavos: -1 })), /válidos/);
  await assert.rejects(confirm(payment({ id: 'qa-invalid', valor_centavos: 12.5 })), /integer/);
  await assert.rejects(confirm(payment({ id: 'qa-cancel-payment', conta_receber_id: 'qa-cancel' })), /não aceita/);
  await assert.rejects(confirm(payment({ id: 'qa-wrong', aluno_id: 'qa-student2' })), /não pode/);
  await assert.rejects(confirm(payment({ id: 'qa-failed', conta_receber_id: 'qa-fault', valor_centavos: 8766 })), /qa_force_rollback/);
  assert.equal((await pg.query("SELECT count(*)::integer AS n FROM public.payment_records WHERE id='qa-failed'")).rows[0].n, 0);
  assert.equal((await pg.query("SELECT saldo_devedor_centavos FROM public.accounts_receivable WHERE id='qa-fault'")).rows[0].saldo_devedor_centavos, 10000);
  const final = await confirm(payment({ id: 'qa-settlement', valor_centavos: 7000 }));
  assert.equal(final.status, 'PAGO');
  assert.equal(final.saldo_devedor_centavos, 0);
  assert.equal(final.valor_pago_centavos, 10000);
  assert.equal((await pg.query("SELECT count(*)::integer AS n FROM public.payment_records WHERE conta_receber_id='qa-account'")).rows[0].n, 2);
  await actor('student@example.invalid');
  await assert.rejects(confirm(payment()), /perfil/);
  await actor('outsider@example.invalid');
  await assert.rejects(confirm(payment()), /não pode/);
  await actor('teacher2@example.invalid');
  await assert.rejects(confirm(payment()), /não pode/);
  await actor('anonymous@example.invalid', 'anon');
  await assert.rejects(confirm(payment()), /permission denied/);
  console.log('PostgreSQL em memória: migração reexecutável, pagamento parcial, quitação, reenvio, vínculo, perfis, valores e rollback aprovados.');
} finally {
  await pg.close();
}
