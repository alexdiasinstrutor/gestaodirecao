import assert from 'node:assert/strict';
import {
  computeAvulsoTotalCentavos,
  describeAvulsoBreakdown,
  parseBRLInputToCents,
  resolveContractBreakdown,
  resolveContractPendingAmount
} from '../src/lib/receiptAmounts';
import { resolvePendingReceiptAmount } from '../src/lib/packageChangeLogic';
import { generateWhatsAppReceiptMessage } from '../src/lib/receiptPdfGenerator';
import type { PaymentReceiptData } from '../src/lib/receiptPdfGenerator';
import type { AccountReceivable, StudentPackageContract } from '../src/types';

const account = (over: Partial<AccountReceivable>): AccountReceivable => ({
  id: 'acc', organizacaoId: 'org', alunoId: 'alu', descricao: 'x',
  valorTotalCentavos: 0, valorPagoCentavos: 0, saldoDevedorCentavos: 0,
  dataVencimento: '2026-12-30', status: 'PENDENTE', parcelasTotal: 1, criadoEm: '2026-12-01T00:00:00Z',
  ...over
} as AccountReceivable);

const contract = (over: Partial<StudentPackageContract>): StudentPackageContract => ({
  id: 'cnt', alunoId: 'alu', organizacaoId: 'org', tipo: 'AULA_AVULSA', nome: '2 Aula(s) Avulsa(s)',
  categoriaCnh: 'B', quantidadeAulas: 2, valorCentavos: 0, dataContratacao: '2026-12-10',
  ...over
} as StudentPackageContract);

// Cenário do Alexsandro: pacote base de 20 aulas (R$ 1.600) em aberto + avulsa 2 aulas x R$ 100 + locação R$ 250
const baseAccount = account({ id: 'acc_base', pacoteId: 'pkg_base', valorTotalCentavos: 160000, saldoDevedorCentavos: 160000 });
const avulsaAccount = account({ id: 'acc_avl', valorTotalCentavos: 45000, saldoDevedorCentavos: 45000 });
const avulsa = contract({
  contaReceberId: 'acc_avl', valorCentavos: 45000, valorAulasCentavos: 20000,
  locacaoExameContratada: true, valorLocacaoExameCentavos: 25000
});

// 1. Recibo da avulsa sai SOMENTE pelo valor dela (nunca pelo total do aluno)
assert.equal(resolvePendingReceiptAmount(avulsa, [baseAccount, avulsaAccount]), 45000);
console.log('✓ Recibo avulso usa apenas a fatura da própria contratação');

// 2. Avulsa sem fatura vinculada (instrutor desmarcou "gerar fatura") não herda saldo de outra fatura
const avulsaSemFatura = contract({ valorCentavos: 45000, valorAulasCentavos: 20000, locacaoExameContratada: true, valorLocacaoExameCentavos: 25000 });
const baseSemPacote = account({ id: 'acc_b2', valorTotalCentavos: 160000, saldoDevedorCentavos: 160000 });
assert.equal(resolveContractPendingAmount(avulsaSemFatura, [baseSemPacote]), 45000);
console.log('✓ Avulsa sem fatura não herda saldo do pacote base');

// 3. Fatura vinculada ausente/cancelada não "empresta" saldo de outra fatura
assert.equal(resolveContractPendingAmount({ ...avulsa, contaReceberId: 'nao_existe' }, [baseAccount]), 45000);
assert.equal(resolveContractPendingAmount(avulsa, [baseAccount, { ...avulsaAccount, status: 'CANCELADO' }]), 45000);
console.log('✓ Fatura ausente/cancelada cai no valor do próprio contrato');

// 4. Pagamento parcial: recibo pelo saldo pendente da própria avulsa
assert.equal(resolveContractPendingAmount(avulsa, [baseAccount, { ...avulsaAccount, valorPagoCentavos: 20000, saldoDevedorCentavos: 25000 }]), 25000);
console.log('✓ Pagamento parcial respeita o saldo da avulsa');

// 5. Contratos legados com pacoteId ainda usam o fallback por pacote
const legacy = contract({ tipo: 'PACOTE_ADICIONAL', pacoteId: 'pkg_base', valorCentavos: 160000 });
assert.equal(resolveContractPendingAmount(legacy, [{ ...baseAccount, saldoDevedorCentavos: 80000 }]), 80000);
console.log('✓ Fallback legado por pacote preservado');

// 6. Composição aulas + locação
const breakdown = resolveContractBreakdown(avulsa);
assert.deepEqual(breakdown, { quantidadeAulasAvulsas: 2, valorUnitarioAulaCentavos: 10000, valorAulasCentavos: 20000, valorLocacaoCentavos: 25000 });
assert.equal(computeAvulsoTotalCentavos(breakdown), 45000);
assert.equal(computeAvulsoTotalCentavos({ quantidadeAulasAvulsas: 3, valorUnitarioAulaCentavos: 9000, valorLocacaoCentavos: 0 }), 27000);
assert.match(describeAvulsoBreakdown(breakdown), /2 aula\(s\) x R\$\s?100,00 = R\$\s?200,00 \+ Locação do veículo R\$\s?250,00/);
console.log('✓ Composição (aulas + locação do veículo) calculada corretamente');

// 7. Entrada de valores em BRL
assert.equal(parseBRLInputToCents(''), 0);
assert.equal(parseBRLInputToCents('1.234,56'), 123456);
assert.equal(parseBRLInputToCents('250,5'), 25050);
assert.equal(parseBRLInputToCents('99.90'), 9990);
assert.equal(parseBRLInputToCents('-10'), 1000);
console.log('✓ Conversão de valores digitados (aceita vazio, vírgula e ponto)');

// 8. WhatsApp/PDF mostram a composição
const receipt: PaymentReceiptData = {
  id: 'r', numeroRecibo: '123', dataEmissao: '2026-12-19', dataPagamento: '2026-12-19', valorCentavos: 45000,
  metodo: 'PIX', tipoRecibo: 'AVULSO', descricaoServico: avulsa.nome, ...breakdown,
  aluno: { nome: 'Aluno', cpfMascarado: '***', telefone: '', email: '', categoriaCnh: 'B' },
  instrutor: { nome: 'Alexsandro' }, codigoAutenticacao: 'AUT-1'
};
const msg = decodeURIComponent(generateWhatsAppReceiptMessage(receipt));
assert.match(msg, /Locação do veículo/);
assert.match(msg, /450,00/);
console.log('✓ Mensagem do recibo traz aulas avulsas + locação e o valor correto');

console.log('=== Recibo de aula avulsa: todos os testes passaram ===');
