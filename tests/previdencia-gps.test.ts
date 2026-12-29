import assert from 'node:assert/strict';
import {
  GPS_OFFICIAL_LINKS,
  GpsActor,
  attachGpsReceipt,
  buildAnnualGpsPanel,
  exportGpsAnnualCsv,
  getGpsRuleForCompetence,
  registerGpsPayment,
  saveGpsProfile,
  validateGpsAttachment,
} from '../src/previdencia/gpsEngine';
import {
  calculateMonthlyIrpf2026,
  computeInstructorNetBridge,
} from '../src/lib/personalWealthEngine';
import { buildManagementReport } from '../src/lib/managementReports';
import { buildKitContadorBundle } from '../src/accounting/kitContadorExporter';
import { db } from '../src/lib/storage';

console.log('=== QA R03: Controle de Guias GPS + Correções P0 INSS/IRPF/NFS-e ===');

// 1. Regras INSS por competência (2026 vs Jan/2027; Dez/2026 pago em 15/01/2027 usa 2026)
const ruleDec2026 = getGpsRuleForCompetence('12/2026');
assert.equal(ruleDec2026.pisoCentavos, 162100);
assert.equal(ruleDec2026.tetoCentavos, 847555);
assert.equal(ruleDec2026.ciSimplificado11Centavos, 17831, 'Dez/2026 CI Simplificado = R$ 178,31');

const ruleJan2027 = getGpsRuleForCompetence('01/2027');
assert.equal(ruleJan2027.pisoCentavos, 174300);
assert.equal(ruleJan2027.tetoCentavos, null, 'Teto 2027 deve permanecer pendente de portaria');
assert.equal(ruleJan2027.tetoPendentePortaria, true);
assert.equal(ruleJan2027.ciSimplificado11Centavos, 19173, 'Jan/2027 CI Simplificado = R$ 191,73');

// 2. Links oficiais sem dados sensíveis na URL
assert.equal(GPS_OFFICIAL_LINKS.sal.includes('cpf='), false);
assert.equal(GPS_OFFICIAL_LINKS.meuInss.includes('nit='), false);

// 3. Registro de pagamento externo R$ 178,31 (competência 12/2026 paga em 15/01/2027) + 5 formatos de anexo + bloqueio cross-tenant
const actorA: GpsActor = { userId: 'inst-gps-a', organizationId: 'org-gps-a', role: 'INSTRUTOR' };
const actorB: GpsActor = { userId: 'inst-gps-b', organizationId: 'org-gps-b', role: 'INSTRUTOR' };

saveGpsProfile(actorA, {
  tipoPerfil: 'CI_SIMPLIFICADO',
  fonteRenda: 'CONTA_PROPRIA_PF',
  codigoPadrao: '1163',
  lembretesOptIn: true,
});

const payDec = registerGpsPayment(actorA, {
  competencia: '12/2026',
  dataEfetiva: '2027-01-15',
  codigoGps: '1163',
  valorPrincipalCentavos: 17831,
  idempotencyKey: 'dec2026-test',
});
assert.equal(payDec.valorPrincipalCentavos, 17831);
assert.equal(payDec.statusEvidencia, 'PAGAMENTO_INFORMADO');

// Idempotência
const payDecDup = registerGpsPayment(actorA, {
  competencia: '12/2026',
  dataEfetiva: '2027-01-15',
  codigoGps: '1163',
  valorPrincipalCentavos: 17831,
  idempotencyKey: 'dec2026-test',
});
assert.equal(payDecDup.id, payDec.id, 'Chave idempotente evita duplicação');

// Teste parametrizado dos 5 formatos permitidos (JPEG, GIF, PNG, WebP, PDF)
const validSamples: Array<{ name: string; mime: 'image/jpeg' | 'image/gif' | 'image/png' | 'image/webp' | 'application/pdf'; bytes: Uint8Array }> = [
  { name: 'comp.jpg', mime: 'image/jpeg', bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]) },
  { name: 'comp.gif', mime: 'image/gif', bytes: new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]) },
  { name: 'comp.png', mime: 'image/png', bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]) },
  {
    name: 'comp.webp',
    mime: 'image/webp',
    bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]),
  },
  { name: 'comp.pdf', mime: 'application/pdf', bytes: new TextEncoder().encode('%PDF-1.7\n1 0 obj') },
];

for (const sample of validSamples) {
  const res = attachGpsReceipt(actorA, payDec.id, {
    name: sample.name,
    mimeType: sample.mime,
    bytes: sample.bytes,
  });
  assert.equal(res.ok, true, `Formato ${sample.mime} deve ser aceito`);
}

// Rejeição de executável / MIME falso / > 10 MB
const exeCheck = validateGpsAttachment({
  name: 'virus.pdf',
  mimeType: 'application/pdf',
  bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), // MZ header disfarçado de PDF
});
assert.equal(exeCheck.ok, false, 'Executável disfarçado de PDF deve ser rejeitado');

const bigCheck = validateGpsAttachment({
  name: 'grande.pdf',
  mimeType: 'application/pdf',
  bytes: new Uint8Array(10 * 1024 * 1024 + 1),
});
assert.equal(bigCheck.ok, false, 'Arquivo > 10 MB deve ser rejeitado');

// Bloqueio cross-tenant
const crossRes = attachGpsReceipt(actorB, payDec.id, {
  name: 'roubo.pdf',
  mimeType: 'application/pdf',
  bytes: new TextEncoder().encode('%PDF-1.7'),
});
assert.equal(crossRes.ok, false, 'Tenant B não pode anexar comprovante em pagamento do Tenant A');

const panel2026 = buildAnnualGpsPanel(actorA, 2026, '2027-01-20');
assert.equal(panel2026.rows.length, 12);
const decRow = panel2026.rows[11];
assert.equal(decRow.estimadoCentavos, 17831);
assert.equal(decRow.informadoPagoCentavos, 17831);
assert.equal(decRow.status, 'COMPROVANTE_ANEXADO');
const gpsCsv = exportGpsAnnualCsv(panel2026);
assert.ok(gpsCsv.includes('Estimado_R$') && gpsCsv.includes('Efetivamente_Informado_R$'));

// 4. Correção P0 IRPF: R$ 8.000,00 em 2026 sem dedução paga => R$ 1.124,29 (desconto simplificado R$ 607,20)
const irpf8k = calculateMonthlyIrpf2026(800000, 0, 2026, 12);
assert.equal(irpf8k.impostoDevidoCentavos, 112429, 'IRPF R$ 8.000 sem dedução paga deve ser R$ 1.124,29');

// Jan–Abr/2025 vs Mai–Dez/2025 para R$ 3.000,00
const irpfAbr2025 = calculateMonthlyIrpf2026(300000, 0, 2025, 4);
assert.equal(irpfAbr2025.impostoDevidoCentavos, 1320, 'Abril/2025 R$ 3.000 deve ser R$ 13,20');
const irpfMai2025 = calculateMonthlyIrpf2026(300000, 0, 2025, 5);
assert.equal(irpfMai2025.impostoDevidoCentavos, 0, 'Maio/2025 R$ 3.000 deve ser R$ 0,00');

// computeInstructorNetBridge não deduz provisão não paga no IRPF
const origGetPayments = db.getPayments.bind(db);
const origGetExpenses = db.getExpenses.bind(db);
const origGetStudents = db.getStudents.bind(db);
db.getStudents = () => [];
db.getExpenses = () => [];
db.getPayments = () => [
  {
    id: 'p-8k',
    organizacaoId: 'org-test',
    contaReceberId: 'c-1',
    alunoId: 'a-1',
    valorCentavos: 800000,
    metodo: 'PIX',
    dataPagamento: '2026-10-10',
  },
];
const bridge = computeInstructorNetBridge(
  'org-test',
  { id: 'u1', nome: 'Teste', email: 't@t.com', telefone: '', cpfUltimos4: '0000', cpfFingerprint: 'fp', twoFactorAtivo: false, papel: 'ADMIN_ORG', organizacaoId: 'org-test' },
  2026,
  10
);
db.getPayments = origGetPayments;
db.getExpenses = origGetExpenses;
db.getStudents = origGetStudents;
assert.equal(bridge.provisaoInssCentavos, 17831, 'Provisão CI Simplificado 2026 = R$ 178,31');
assert.equal(bridge.provisaoCarneLeaoCentavos, 112429, 'Não deve deduzir provisão não paga no IRPF');

// 5. Segregação NFS-e Oficial vs Simulada/Pendente + Neutralização de fórmulas CSV
const baseNote = {
  organizationId: 'org-1',
  instructorUserId: 'inst-1',
  ambiente: 'MOCK_LOCAL' as const,
  idDps: 'DPS310670510001234567890900001000000000000001',
  serieDps: '00001',
  numeroDps: 1,
  dataEmissao: '2026-12-20T10:00:00Z',
  competencia: '2026-12-20',
  municipioIbge: '3106705',
  municipioNome: 'Betim',
  uf: 'MG',
  prestadorCpfCnpj: '12345678909',
  prestadorNome: 'Alex',
  tomadorNome: '=CMD() Aluno',
  ctribNac: '080201',
  descricaoServico: 'Aulas',
  valorDesconto: 0,
  valorIss: 0,
  aliquotaIss: 0,
  liberarParaAluno: false,
  createdAt: '2026-12-20T10:00:00Z',
  updatedAt: '2026-12-20T10:00:00Z',
};

const nfseReport = buildManagementReport('NFSE_COMPETENCIA', {
  students: [],
  lessons: [],
  slots: [],
  accounts: [],
  payments: [],
  expenses: [],
  vehicles: [],
  checkins: [],
  packages: [],
  nfseNotes: [
    { ...baseNote, id: 'n1', origemEmissao: 'MOCK_LOCAL', status: 'SIMULADA', valorServicos: 2000, valorLiquido: 2000 },
    { ...baseNote, id: 'n2', origemEmissao: 'IMPORTADA_XML', status: 'PENDENTE_VALIDACAO', valorServicos: 300, valorLiquido: 300 },
    { ...baseNote, id: 'n3', origemEmissao: 'PROVEDOR_SEFIN', ambiente: 'PRODUCAO_SEFIN', status: 'AUTORIZADA', valorServicos: 500, valorLiquido: 500 },
    { ...baseNote, id: 'n4', origemEmissao: 'PROVEDOR_SEFIN', ambiente: 'PRODUCAO_SEFIN', status: 'CANCELADA', valorServicos: 100, valorLiquido: 100 },
  ],
});
assert.ok(nfseReport.kpis[0].value.includes('500,00'), 'Total Oficial Autorizado deve somar apenas R$ 500,00');
assert.ok(nfseReport.csvContent.includes("'=CMD() Aluno"), 'Fórmula CSV perigosa deve ser neutralizada');

const kit = buildKitContadorBundle({
  competenciaMonth: '2026-12',
  instructorNotes: [
    { ...baseNote, id: 'n1', origemEmissao: 'MOCK_LOCAL', status: 'SIMULADA', valorServicos: 2000, valorLiquido: 2000 },
    { ...baseNote, id: 'n3', origemEmissao: 'PROVEDOR_SEFIN', ambiente: 'PRODUCAO_SEFIN', status: 'AUTORIZADA', valorServicos: 500, valorLiquido: 500 },
  ],
  systemNotesReceived: [],
});
assert.equal(kit.valorBrutoEmitido, 500, 'Kit Contador só soma oficial autorizada (R$ 500,00)');
assert.equal(kit.valorSimuladoMock, 2000, 'Kit Contador separa simulado (R$ 2.000,00)');

console.log('PASS: Todos os critérios R03 (GPS + INSS/IRPF + Segregação NFS-e + CSV) passaram!');
