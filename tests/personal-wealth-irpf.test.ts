import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const memStorage = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => memStorage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memStorage.set(k, String(v));
  },
  removeItem: (k: string) => {
    memStorage.delete(k);
  },
  clear: () => {
    memStorage.clear();
  },
  key: (i: number) => Array.from(memStorage.keys())[i] ?? null,
  get length() {
    return memStorage.size;
  },
};

(globalThis as any).window = {
  localStorage: mockLocalStorage,
  location: { origin: 'http://localhost:3000', search: '', hash: '', href: 'http://localhost:3000/' },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};
(globalThis as any).localStorage = mockLocalStorage;
(globalThis as any).CustomEvent = class CustomEvent {
  type: string;
  detail: any;
  constructor(type: string, init?: any) {
    this.type = type;
    this.detail = init?.detail;
  }
};

import { db, initDatabase } from '../src/lib/storage';
import { canAccessModule, getSaaSPlans } from '../src/lib/saasPlans';
import { supabaseAdapter } from '../src/lib/supabaseAdapter';
import {
  buildPersonalIrpfCsvFiles,
  calculateAnnualIrpf2026Summary,
  calculateMonthlyIrpf2026,
  computeGrossMonthlyIncomeSummary,
  computeInstructorNetBridge,
  currencyCentsToPortugueseWords,
  evaluatePromotionalPlanSchedule,
  generateAutonomousWorkDeclarationPdf,
  generatePersonalAccountantKitPdf,
  personalWealthStore,
  simulatePersonalInvestments,
} from '../src/lib/personalWealthEngine';

async function run() {
  initDatabase();
  (supabaseAdapter as any).savePersonalIncome = async () => {};
  (supabaseAdapter as any).deletePersonalIncome = async () => {};
  (supabaseAdapter as any).savePersonalExpense = async () => {};
  (supabaseAdapter as any).deletePersonalExpense = async () => {};
  (supabaseAdapter as any).savePersonalAsset = async () => {};
  (supabaseAdapter as any).deletePersonalAsset = async () => {};
  (supabaseAdapter as any).savePersonalTaxProfile = async () => {};
  (supabaseAdapter as any).saveAccountReceivable = async () => {};
  (supabaseAdapter as any).savePayment = async () => {};
  (supabaseAdapter as any).addAuditLog = async () => {};

  const org = db.getOrganizations()[0];
  assert.ok(org, 'Organização padrão deve existir');

  // 1. Gating SaaS: AVANCADO e MASTER liberados; DEMO e BASICO bloqueados
  const plans = getSaaSPlans();
  assert.equal(plans.AVANCADO.modulosPermitidos.includes('PERSONAL_WEALTH'), true, 'Plano AVANCADO deve incluir PERSONAL_WEALTH');
  assert.equal(plans.MASTER.modulosPermitidos.includes('PERSONAL_WEALTH'), true, 'Plano MASTER deve incluir PERSONAL_WEALTH');
  assert.equal(plans.BASICO.modulosPermitidos.includes('PERSONAL_WEALTH'), false, 'Plano BASICO não deve incluir PERSONAL_WEALTH por padrão');
  assert.equal(plans.DEMO.modulosPermitidos.includes('PERSONAL_WEALTH'), false, 'Plano DEMO não deve incluir PERSONAL_WEALTH por padrão');

  const instUser = {
    id: 'usr_pw_inst_1',
    organizacaoId: org.id,
    nome: 'Carlos Instrutor Autônomo',
    email: 'carlos.pw@gestaoad.local',
    papel: 'INSTRUTOR' as const,
    telefone: '(31) 99999-0000',
    cpfUltimos4: '9988',
    cpfCompleto: '123.456.789-00',
    cpfFingerprint: 'fp_pw_inst',
    registroDetran: 'MG-004821',
    cidade: 'Betim',
    estado: 'MG',
    twoFactorAtivo: false,
  };
  assert.equal(canAccessModule({ ...org, plano: 'BASICO', modulosCustomizados: undefined }, 'PERSONAL_WEALTH', instUser), false);
  assert.equal(canAccessModule({ ...org, plano: 'AVANCADO', modulosCustomizados: undefined }, 'PERSONAL_WEALTH', instUser), true);
  assert.equal(canAccessModule({ ...org, plano: 'MASTER', modulosCustomizados: undefined }, 'PERSONAL_WEALTH', instUser), true);

  // 2. Exatidão matemática da Lei nº 15.270/2025 (Mensal)
  const ir5k = calculateMonthlyIrpf2026(500000); // R$ 5.000,00
  assert.equal(ir5k.impostoDevidoCentavos, 0, 'Até R$ 5.000,00/mês deve ser isento (IR = 0)');

  const ir6k = calculateMonthlyIrpf2026(600000); // R$ 6.000,00
  // Redutor esperado: 978.62 - 0.133145 * 6000 = 179.75
  assert.ok(Math.abs(ir6k.redutorLei15270Centavos - 17975) <= 2, 'Redutor em R$ 6.000,00 deve seguir 978,62 - 0,133145 * R');
  assert.ok(ir6k.impostoDevidoCentavos > 0 && ir6k.impostoDevidoCentavos < ir6k.impostoTabelaBaseCentavos, 'Faixa intermediária deve reduzir imposto');

  const ir9k = calculateMonthlyIrpf2026(900000); // R$ 9.000,00
  assert.equal(ir9k.redutorLei15270Centavos, 0, 'Acima de R$ 7.350,00 não há redutor');

  // 3. Não bitributação de REPASSE_AULAS + Tetos legais + Matriz de obrigatoriedade
  await personalWealthStore.saveIncome({
    id: 'pinc_repasse_test',
    organizacaoId: org.id,
    usuarioId: instUser.id,
    titulo: 'Líquido Aulas Dezembro',
    categoria: 'Repasse Líquido das Aulas',
    classificacaoIrpf: 'REPASSE_AULAS',
    valorCentavos: 400000,
    dataRecebimento: '2026-12-10',
  });
  await personalWealthStore.saveIncome({
    id: 'pinc_aluguel_test',
    organizacaoId: org.id,
    usuarioId: instUser.id,
    titulo: 'Aluguel Residencial',
    categoria: 'Aluguel / Imóvel',
    classificacaoIrpf: 'TRIBUTAVEL',
    valorCentavos: 2400000, // R$ 24.000,00/ano
    dataRecebimento: '2026-06-10',
  });
  await personalWealthStore.saveExpense({
    id: 'pexp_edu_test',
    organizacaoId: org.id,
    usuarioId: instUser.id,
    descricao: 'Faculdade',
    categoria: 'Educação / Cursos / Escola',
    natureza: 'FIXA',
    dedutivelIrpf: 'INSTRUCAO',
    beneficiarioNome: 'Universidade Exemplo',
    beneficiarioCpfCnpj: '12.345.678/0001-99',
    valorCentavos: 1000000, // R$ 10.000,00 (teto R$ 3.561,50 por titular)
    dataVencimento: '2026-06-15',
    dataPagamento: '2026-06-15',
    status: 'PAGA',
  });
  await personalWealthStore.saveAsset({
    id: 'pass_imovel_test',
    organizacaoId: org.id,
    usuarioId: instUser.id,
    nome: 'Apartamento Próprio',
    classe: 'IMOVEL_VEICULO_BEM',
    horizonte: 'LONGO_PRAZO',
    custoAquisicaoCentavos: 85000000, // R$ 850.000,00 (> R$ 800k)
    saldo3112AnteriorCentavos: 85000000,
    valorAtualCentavos: 85000000,
    vendasAnoCentavos: 5000000,
  });
  await personalWealthStore.saveAsset({
    id: 'pass_acoes_test',
    organizacaoId: org.id,
    usuarioId: instUser.id,
    nome: 'Ações B3',
    classe: 'ACOES_BR',
    horizonte: 'LONGO_PRAZO',
    custoAquisicaoCentavos: 3000000,
    saldo3112AnteriorCentavos: 2000000,
    valorAtualCentavos: 3500000,
    vendasAnoCentavos: 4500000, // > R$ 40k
    vendasMesAcima20k: true,
  });

  const summary = calculateAnnualIrpf2026Summary(org.id, instUser, 2026);
  assert.equal(summary.pessoal.repasseAulasCentavos, 400000);
  assert.equal(summary.pessoal.rendasTributaveisCentavos, 2400000, 'REPASSE_AULAS não pode somar em rendasTributaveisCentavos');
  assert.equal(summary.pessoal.deducaoInstrucaoLimitadaCentavos, 356150, 'Dedução de instrução deve respeitar teto de R$ 3.561,50');
  assert.equal(summary.obrigatoriedade.regraEntregaValidada, false, 'Ano-calendário 2026 deve indicar regra de entrega ainda não validada');
  assert.equal(
    summary.obrigatoriedade.criterios.find((c) => c.id === 'RENDA_TRIBUTAVEL')?.status,
    'NAO_VALIDADO',
    'Critério de renda em ano sem IN publicada não pode ser DISPENSADO nem OBRIGATORIO'
  );
  assert.ok(summary.obrigatoriedade.criterios.length === 7, 'Devem existir 7 critérios na matriz RFB');

  // 3B. Dossiê Legislador — Ano-calendário 2025 (IN RFB 2.312/2026: > R$ 35.584,00) + R$ 35.000 / R$ 35.584 / R$ 35.584,01
  const legUser = { ...instUser, id: 'usr_pw_leg_2025' };
  const ir2025SemRedutor = calculateMonthlyIrpf2026(450000, 0, 2025);
  assert.equal(ir2025SemRedutor.redutorLei15270Centavos, 0, 'Em 2025 não se aplica o redutor da Lei 15.270/2025');
  assert.ok(ir2025SemRedutor.impostoDevidoCentavos > 0, 'R$ 4.500/mês em 2025 tem IR pela tabela progressiva sem redutor 2026');

  const testThreshold2025 = async (valorCentavos: number) => {
    localStorage.setItem('agd_personal_incomes_v1', JSON.stringify([{
      id: `leg_inc_${valorCentavos}`,
      organizacaoId: org.id,
      usuarioId: legUser.id,
      titulo: 'Renda Tributável 2025',
      categoria: 'Renda Extra',
      classificacaoIrpf: 'TRIBUTAVEL',
      valorCentavos,
      dataRecebimento: '2025-07-10',
    }]));
    localStorage.setItem('agd_personal_expenses_v1', '[]');
    localStorage.setItem('agd_personal_assets_v1', '[]');
    return calculateAnnualIrpf2026Summary(org.id, legUser, 2025);
  };

  const s35000 = await testThreshold2025(3500000);
  assert.equal(s35000.obrigatoriedade.regraEntregaValidada, true);
  assert.notEqual(s35000.obrigatoriedade.criterios.find((c) => c.id === 'RENDA_TRIBUTAVEL')?.status, 'OBRIGATORIO');
  assert.equal(s35000.obrigatoriedade.precisaDeclarar, false, 'R$ 35.000,00 em 2025 não obriga entrega por renda tributável');

  const s35584 = await testThreshold2025(3558400);
  assert.notEqual(s35584.obrigatoriedade.criterios.find((c) => c.id === 'RENDA_TRIBUTAVEL')?.status, 'OBRIGATORIO');
  assert.equal(s35584.obrigatoriedade.precisaDeclarar, false, 'R$ 35.584,00 exatos em 2025 não obriga entrega (regra exige superior a R$ 35.584,00)');

  const s3558401 = await testThreshold2025(3558401);
  assert.equal(s3558401.obrigatoriedade.criterios.find((c) => c.id === 'RENDA_TRIBUTAVEL')?.status, 'OBRIGATORIO');
  assert.equal(s3558401.obrigatoriedade.precisaDeclarar, true, 'R$ 35.584,01 em 2025 obriga entrega pela IN RFB 2.312/2026');

  // Critério independente positivo em 2025 mesmo com renda <= 35.584
  localStorage.setItem('agd_personal_assets_v1', JSON.stringify([{
    id: 'leg_pat_2025',
    organizacaoId: org.id,
    usuarioId: legUser.id,
    nome: 'Imóvel 2025',
    classe: 'IMOVEL_VEICULO_BEM',
    horizonte: 'LONGO_PRAZO',
    custoAquisicaoCentavos: 85000000,
    saldo3112AnteriorCentavos: 85000000,
    valorAtualCentavos: 85000000,
  }]));
  localStorage.setItem('agd_personal_incomes_v1', JSON.stringify([{
    id: 'leg_inc_indep',
    organizacaoId: org.id,
    usuarioId: legUser.id,
    titulo: 'Renda Baixa 2025',
    categoria: 'Renda Extra',
    classificacaoIrpf: 'TRIBUTAVEL',
    valorCentavos: 2000000,
    dataRecebimento: '2025-07-10',
  }]));
  const sIndep = calculateAnnualIrpf2026Summary(org.id, legUser, 2025);
  assert.equal(sIndep.obrigatoriedade.precisaDeclarar, true, 'Patrimônio > R$ 800k deve obrigar em 2025 independentemente da renda');

  // Ano sem regra publicada (2027) -> CSV e PDF devem refletir "Regra de entrega ainda não validada"
  const s2027 = calculateAnnualIrpf2026Summary(org.id, legUser, 2027);
  assert.equal(s2027.obrigatoriedade.regraEntregaValidada, false);
  const csv2027 = buildPersonalIrpfCsvFiles(s2027);
  assert.ok(csv2027.obrigatoriedadeRfbCsv.includes('Regra de entrega ainda não validada'));

  // 3C. Homologação em memória da oferta fictícia (Avançado + Gestão Pessoal R$ 19,90 por 12 meses; 13º mês R$ 39,90)
  const dev1Org = { ...org, plano: 'AVANCADO' as const, modulosCustomizados: undefined };
  const dev2Org = { ...org, plano: 'AVANCADO' as const, modulosCustomizados: undefined };
  assert.equal(canAccessModule(dev1Org, 'PERSONAL_WEALTH', instUser), true);
  assert.equal(canAccessModule(dev2Org, 'PERSONAL_WEALTH', instUser), true);
  const m1 = evaluatePromotionalPlanSchedule({ mesCobranca: 1 });
  const m12 = evaluatePromotionalPlanSchedule({ mesCobranca: 12 });
  const m13 = evaluatePromotionalPlanSchedule({ mesCobranca: 13 });
  assert.equal(m1.valorMensalCentavos, 1990);
  assert.equal(m1.emPeriodoPromocional, true);
  assert.equal(m12.valorMensalCentavos, 1990);
  assert.equal(m12.emPeriodoPromocional, true);
  assert.equal(m13.valorMensalCentavos, 3990);
  assert.equal(m13.emPeriodoPromocional, false);

  // 4. Simulador educativo
  const sim = simulatePersonalInvestments({
    valorInicialCentavos: 100000,
    aporteMensalCentavos: 50000,
    taxaAnualPercent: 12,
    prazoMeses: 12,
    classe: 'LCI_LCA_ISENTO',
  });
  assert.equal(sim.aliquotaIrPercent, 0, 'LCI/LCA deve ter IR = 0%');
  assert.equal(sim.saldoLiquidoCentavos, sim.saldoBrutoCentavos);

  // 5. Declaração de Trabalho Autônomo PDF + Kit Contador PDF + CSVs
  assert.equal(currencyCentsToPortugueseWords(452050), 'quatro mil e quinhentos e vinte reais e cinquenta centavos');
  const grossSummary = computeGrossMonthlyIncomeSummary(org.id, instUser, 6);
  const declPdf = generateAutonomousWorkDeclarationPdf({
    user: instUser,
    org,
    registroDetran: 'MG-004821',
    ufDetran: 'MG',
    categoriasHabilitadas: 'A e B',
    mediaMensalBrutaCentavos: 452050,
    mesesApurados: grossSummary.meses,
  });
  const declBuf = Buffer.from(declPdf.output('arraybuffer'));
  assert.equal(declBuf.subarray(0, 5).toString('ascii'), '%PDF-', 'Declaração de autônomo deve gerar PDF válido');
  assert.ok(declBuf.length > 1500, 'PDF da declaração deve ter conteúdo substancial');

  const kitPdf = generatePersonalAccountantKitPdf(summary, instUser);
  const kitBuf = Buffer.from(kitPdf.output('arraybuffer'));
  assert.equal(kitBuf.subarray(0, 5).toString('ascii'), '%PDF-', 'Kit contador deve gerar PDF válido');

  const csvs = buildPersonalIrpfCsvFiles(summary);
  assert.ok(csvs.carneLeaoCsv.includes('RENDA_PESSOAL'), 'CSV Carnê-Leão deve conter linhas');
  assert.ok(csvs.pagamentosDedutiveisCsv.includes('INSTRUCAO'), 'CSV Deduções deve conter linhas');
  assert.ok(csvs.bensDireitosCsv.includes('IMOVEL_VEICULO_BEM'), 'CSV Bens deve conter linhas');

  // 6. Teste de eficiência/performance (1.200 lançamentos + 200 ativos em < 250ms)
  const perfUserId = 'usr_pw_perf';
  const bulkIncomes = Array.from({ length: 600 }, (_, i) => ({
    id: `perf_i_${i}`,
    organizacaoId: org.id,
    usuarioId: perfUserId,
    titulo: `Renda ${i}`,
    categoria: 'Renda Extra / Serviços',
    classificacaoIrpf: 'TRIBUTAVEL' as const,
    valorCentavos: 10000,
    dataRecebimento: '2026-05-10',
  }));
  const bulkExpenses = Array.from({ length: 600 }, (_, i) => ({
    id: `perf_e_${i}`,
    organizacaoId: org.id,
    usuarioId: perfUserId,
    descricao: `Despesa ${i}`,
    categoria: 'Saúde / Plano / Consultas',
    natureza: 'VARIAVEL' as const,
    dedutivelIrpf: 'SAUDE' as const,
    beneficiarioCpfCnpj: '111.222.333-44',
    valorCentavos: 5000,
    dataVencimento: '2026-05-10',
    dataPagamento: '2026-05-10',
    status: 'PAGA' as const,
  }));
  const bulkAssets = Array.from({ length: 200 }, (_, i) => ({
    id: `perf_a_${i}`,
    organizacaoId: org.id,
    usuarioId: perfUserId,
    nome: `Ativo ${i}`,
    classe: 'RENDA_FIXA' as const,
    horizonte: 'LONGO_PRAZO' as const,
    custoAquisicaoCentavos: 100000,
    saldo3112AnteriorCentavos: 90000,
    valorAtualCentavos: 110000,
  }));
  localStorage.setItem('agd_personal_incomes_v1', JSON.stringify(bulkIncomes));
  localStorage.setItem('agd_personal_expenses_v1', JSON.stringify(bulkExpenses));
  localStorage.setItem('agd_personal_assets_v1', JSON.stringify(bulkAssets));

  const t0 = performance.now();
  const perfSum = calculateAnnualIrpf2026Summary(org.id, { ...instUser, id: perfUserId }, 2026);
  computeInstructorNetBridge(org.id, { ...instUser, id: perfUserId }, 2026, 5);
  const elapsedMs = performance.now() - t0;
  assert.equal(perfSum.incomesList.length, 600);
  assert.equal(perfSum.assetsList.length, 200);
  assert.ok(elapsedMs < 250, `Cálculo em lote deve ser rápido (<250ms), levou ${elapsedMs.toFixed(1)}ms`);

  // 7. Validação das 4 tabelas no SupabaseFlowTester e integridade base
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const flowTesterSrc = fs.readFileSync(path.join(root, 'src/components/admin/SupabaseFlowTester.tsx'), 'utf8');
  for (const tbl of ['personal_incomes', 'personal_expenses', 'personal_portfolio_assets', 'personal_tax_profiles']) {
    assert.ok(flowTesterSrc.includes(tbl), `SupabaseFlowTester deve monitorar ${tbl}`);
  }
  assert.equal(db.verifyCadastrosIntegrity(org.id).isAllConsistent, true);

  console.log(`ALL_PERSONAL_WEALTH_IRPF_PASSED (${elapsedMs.toFixed(1)}ms em lote)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
