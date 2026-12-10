
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import type { AccountReceivable, Expense, PaymentRecord } from '../../../src/types/index.ts';

const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => void local.set(key, value),
    removeItem: (key: string) => void local.delete(key),
    clear: () => local.clear(),
    key: (index: number) => [...local.keys()][index] ?? null,
    get length() { return local.size; }
  }
});
globalThis.fetch = async () => { throw new Error('Rede indisponível no QA financeiro'); };

const { db, seedDemoData } = await import('../../../src/lib/storage.ts');
const { supabaseAdapter } = await import('../../../src/lib/supabaseAdapter.ts');
const { generateReceiptPdf } = await import('../../../src/lib/receiptPdfGenerator.ts');
const { buildIrpfReportData, generateIrpfCsv, generateIrpfPdf } = await import('../../../src/lib/irpfReportGenerator.ts');
const orgId = 'org_direcao_certa_01';
const actorId = 'usr_instrutor_carlos';
let account: AccountReceivable;
let amountSaves = 0;
let paymentSaves = 0;

beforeEach(() => {
  local.clear();
  seedDemoData();
  const student = db.getStudents(orgId)[0];
  assert.ok(student, 'O teste precisa de um aluno fictício');
  amountSaves = 0;
  paymentSaves = 0;
  supabaseAdapter.saveAccountReceivable = async () => { amountSaves++; };
  supabaseAdapter.confirmPayment = async () => { paymentSaves++; return null; };
  supabaseAdapter.saveExpense = async () => {};
  supabaseAdapter.addAuditLog = async () => {};
  account = {
    id: 'qa_fin_account', organizacaoId: orgId, alunoId: student.id,
    descricao: 'Cobrança fictícia', valorTotalCentavos: 10000, valorPagoCentavos: 0,
    saldoDevedorCentavos: 10000, dataVencimento: '2091-01-10',
    status: 'PENDENTE', criadoEm: '2091-01-01'
  };
  db.createAccountReceivable(account, actorId);
  amountSaves = 0;
});

function payment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: 'qa_fin_payment', organizacaoId: orgId, alunoId: account.alunoId,
    contaReceberId: account.id, valorCentavos: 3000, metodo: 'PIX', dataPagamento: '2091-01-01',
    ...overrides
  };
}
function storedAccount() {
  return db.getAccountsReceivable(orgId).find((item) => item.id === account.id)!;
}
function paymentsForAccount() {
  return db.getPayments(orgId).filter((item) => item.contaReceberId === account.id);
}

test('criar cobrança não gera recebimento', async () => {
  assert.equal(storedAccount().saldoDevedorCentavos, 10000);
  assert.equal(paymentsForAccount().length, 0);
});

test('pagamento parcial e quitação mantêm a equação do saldo', async () => {
  assert.equal((await db.recordPayment(payment(), actorId)).success, true);
  assert.equal(storedAccount().status, 'PARCIAL');
  assert.equal(storedAccount().saldoDevedorCentavos, 7000);
  const remaining = payment({ id: 'qa_fin_second', valorCentavos: 7000 });
  assert.equal((await db.recordPayment(remaining, actorId)).success, true);
  assert.equal(storedAccount().status, 'PAGO');
  assert.equal(storedAccount().saldoDevedorCentavos, 0);
  assert.equal(paymentsForAccount().reduce((total, item) => total + item.valorCentavos, 0), 10000);
});

test('pagamento acima do saldo e conta inexistente são rejeitados', async () => {
  assert.equal((await db.recordPayment(payment({ valorCentavos: 10001 }), actorId)).success, false);
  assert.equal((await db.recordPayment(payment({ contaReceberId: 'qa_missing' }), actorId)).success, false);
  assert.equal(storedAccount().saldoDevedorCentavos, 10000);
  assert.equal(paymentsForAccount().length, 0);
  assert.equal(amountSaves + paymentSaves, 0);
});

test('reenvio do mesmo recebimento não amortiza nem aparece duas vezes', async () => {
  const sent = payment();
  assert.equal((await db.recordPayment(sent, actorId)).success, true);
  await db.recordPayment(sent, actorId);
  assert.deepEqual([storedAccount().saldoDevedorCentavos, paymentsForAccount().length], [7000, 1]);
});

test('pagamento zero, negativo ou com moeda fracionada em centavos não altera a cobrança', async () => {
  const accepted = await Promise.all([0, -100, 10.5].map(async (valorCentavos, index) =>
    (await db.recordPayment(payment({ id: 'qa_invalid_' + index, valorCentavos }), actorId)).success));
  assert.deepEqual(accepted, [false, false, false]);
  assert.equal(storedAccount().saldoDevedorCentavos, 10000);
});

test('pagamento de cobrança cancelada com saldo residual é rejeitado', async () => {
  db.updateAccountReceivable({ ...storedAccount(), status: 'CANCELADO' }, actorId);
  assert.equal((await db.recordPayment(payment(), actorId)).success, false);
  assert.equal(storedAccount().status, 'CANCELADO');
  assert.equal(paymentsForAccount().length, 0);
});

test('a confirmação valida que o aluno é o titular da cobrança', async () => {
  const another = db.getStudents(orgId).find((student) => student.id !== account.alunoId);
  assert.ok(another);
  assert.equal((await db.recordPayment(payment({ alunoId: another.id }), actorId)).success, false);
  assert.equal(storedAccount().saldoDevedorCentavos, 10000);
});

test('falha de sincronização não deve informar sucesso definitivo ou perder a conciliação', async () => {
  supabaseAdapter.saveAccountReceivable = async () => { amountSaves++; };
  supabaseAdapter.confirmPayment = async () => { throw new Error('Falha simulada na gravação do pagamento'); };
  const originalError = console.error;
  console.error = () => {};
  try {
    const result = await db.recordPayment(payment(), actorId);
    await Promise.resolve();
    assert.equal(amountSaves, 0, 'Uma cobrança não deve ser gravada separadamente da confirmação');
    assert.equal(storedAccount().saldoDevedorCentavos, 10000);
    assert.equal(paymentsForAccount().length, 0);
    assert.notEqual(result.success, true, 'O lançamento local foi apresentado como sucesso após falha em uma das escritas');
  } finally {
    console.error = originalError;
  }
});

test('recebimento civil de 1º de janeiro pertence ao novo ano e ao mês de janeiro', async () => {
  assert.equal((await db.recordPayment(payment(), actorId)).success, true);
  const current = buildIrpfReportData(orgId, 2091);
  const previous = buildIrpfReportData(orgId, 2090);
  assert.deepEqual([
    current.totais.receitaBrutaCentavos, current.meses[0].receitaBrutaCentavos,
    previous.totais.receitaBrutaCentavos
  ], [3000, 3000, 0]);
});

test('ao baixar despesa, data real de pagamento e vencimento são preservados separadamente', async () => {
  const expense: Expense = {
    id: 'qa_expense', organizacaoId: orgId, descricao: 'Despesa de teste',
    categoria: 'COMBUSTIVEL', valorCentavos: 1000, dataVencimento: '2090-12-31',
    status: 'PENDENTE'
  };
  db.createExpense(expense, actorId);
  assert.equal(db.updateExpense({ ...expense, status: 'PAGA', dataPagamento: '2091-01-02' }, actorId).success, true);
  const stored = db.getExpenses(orgId).find((item) => item.id === expense.id)!;
  assert.deepEqual([stored.dataVencimento, stored.dataPagamento], ['2090-12-31', '2091-01-02']);
});

test('o esquema versionado declara os vínculos principais de contas e pagamentos', async () => {
  const schema = fs.readFileSync('supabase_schema.sql', 'utf8');
  const table = (name: string) =>
    schema.match(new RegExp('CREATE TABLE IF NOT EXISTS public\\.' + name + ' \\(([\\s\\S]*?)\\n\\);'))?.[1] ?? '';
  assert.match(table('accounts_receivable'), /aluno_id[^\n]+REFERENCES public\.students\(id\)/);
  assert.match(table('payment_records'), /conta_receber_id[^\n]+REFERENCES public\.accounts_receivable\(id\)/);
  assert.match(table('payment_records'), /aluno_id[^\n]+REFERENCES public\.students\(id\)/);
  assert.match(table('expenses'), /veiculo_id[^\n]+REFERENCES public\.vehicles\(id\)/);
});


test('despesa operacional sem classificação fiscal não entra automaticamente nas deduções', async () => {
  const expense: Expense = {
    id: 'qa_fiscal_operational', organizacaoId: orgId, descricao: 'Despesa operacional de teste',
    categoria: 'COMBUSTIVEL', valorCentavos: 1000, dataVencimento: '2091-02-03',
    dataPagamento: '2091-02-03', status: 'PAGA'
  };
  db.createExpense(expense, actorId);
  const annual = buildIrpfReportData(orgId, 2091);
  assert.equal(annual.totais.despesasLivroCaixaCentavos, 0,
    'A despesa operacional entrou como dedução sem classificação fiscal');
  assert.equal(annual.totais.despesasOperacionaisCentavos, 1000);
  assert.equal(annual.meses[1].despesasOperacionaisCentavos, 1000);
  assert.equal(annual.meses[1].rendimentoLiquidoCentavos, -1000);
  assert.equal(annual.despesasPorCategoria.find((group) => group.categoria === 'COMBUSTIVEL')?.totalCentavos, 1000);
  const csv = generateIrpfCsv(annual);
  assert.match(csv, /Fevereiro;0\.00;10\.00;-10\.00/);
  assert.match(csv, /DESPESAS SEM CLASSIFICACAO FISCAL/);
  assert.match(generateIrpfPdf(annual).output(), /^%PDF-/);
});


test('recibo parcial confirmado gera um PDF válido', () => {
  const data = {
    id: 'qa-recibo', numeroRecibo: 'QA-001', dataEmissao: '2026-12-08', dataPagamento: '2026-12-08',
    valorCentavos: 3000, metodo: 'PIX' as const, tipoRecibo: 'PARCELA' as const,
    parcelaReferente: 'Pagamento parcial', descricaoServico: 'Aulas práticas',
    aluno: { nome: 'Aluno fictício', cpfMascarado: '***', telefone: '', email: '', categoriaCnh: 'B' },
    instrutor: { nome: 'Instrutor fictício' }, codigoAutenticacao: 'AUT-QA-001'
  };
  assert.match(generateReceiptPdf(data).output(), /^%PDF-/);
});
