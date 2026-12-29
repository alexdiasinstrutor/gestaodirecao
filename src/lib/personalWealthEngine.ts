import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { db, financeDate } from './storage';
import { supabaseAdapter } from './supabaseAdapter';
import { formatCurrencyBRL, formatDateBR } from './validation';
import type {
  Organization,
  PersonalAssetClass,
  PersonalExpense,
  PersonalIncome,
  PersonalPortfolioAsset,
  PersonalTaxProfile,
  User,
} from '../types';

const KEYS = {
  INCOMES: 'agd_personal_incomes_v1',
  EXPENSES: 'agd_personal_expenses_v1',
  ASSETS: 'agd_personal_assets_v1',
  PROFILES: 'agd_personal_tax_profiles_v1',
};

function readStore<T>(key: string): T[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeStore<T>(key: string, items: T[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

// ─── Persistência isolada por usuarioId ──────────────────────────────────────

export const personalWealthStore = {
  getIncomes(userId: string): PersonalIncome[] {
    return readStore<PersonalIncome>(KEYS.INCOMES)
      .filter((i) => i.usuarioId === userId)
      .sort((a, b) => (b.dataRecebimento || '').localeCompare(a.dataRecebimento || ''));
  },
  async saveIncome(income: PersonalIncome): Promise<void> {
    const all = readStore<PersonalIncome>(KEYS.INCOMES);
    const next = { ...income, atualizadoEm: new Date().toISOString() };
    const idx = all.findIndex((i) => i.id === next.id);
    if (idx >= 0) all[idx] = next;
    else all.unshift(next);
    writeStore(KEYS.INCOMES, all);
    await supabaseAdapter.savePersonalIncome(next).catch(() => {});
  },
  async deleteIncome(id: string): Promise<void> {
    writeStore(
      KEYS.INCOMES,
      readStore<PersonalIncome>(KEYS.INCOMES).filter((i) => i.id !== id)
    );
    await supabaseAdapter.deletePersonalIncome(id).catch(() => {});
  },

  getExpenses(userId: string): PersonalExpense[] {
    return readStore<PersonalExpense>(KEYS.EXPENSES)
      .filter((e) => e.usuarioId === userId)
      .sort((a, b) => (b.dataPagamento || b.dataVencimento || '').localeCompare(a.dataPagamento || a.dataVencimento || ''));
  },
  async saveExpense(expense: PersonalExpense): Promise<void> {
    const all = readStore<PersonalExpense>(KEYS.EXPENSES);
    const next = { ...expense, atualizadoEm: new Date().toISOString() };
    const idx = all.findIndex((e) => e.id === next.id);
    if (idx >= 0) all[idx] = next;
    else all.unshift(next);
    writeStore(KEYS.EXPENSES, all);
    await supabaseAdapter.savePersonalExpense(next).catch(() => {});
  },
  async deleteExpense(id: string): Promise<void> {
    writeStore(
      KEYS.EXPENSES,
      readStore<PersonalExpense>(KEYS.EXPENSES).filter((e) => e.id !== id)
    );
    await supabaseAdapter.deletePersonalExpense(id).catch(() => {});
  },

  getAssets(userId: string): PersonalPortfolioAsset[] {
    return readStore<PersonalPortfolioAsset>(KEYS.ASSETS)
      .filter((a) => a.usuarioId === userId)
      .sort((a, b) => (b.valorAtualCentavos || 0) - (a.valorAtualCentavos || 0));
  },
  async saveAsset(asset: PersonalPortfolioAsset): Promise<void> {
    const all = readStore<PersonalPortfolioAsset>(KEYS.ASSETS);
    const next = { ...asset, atualizadoEm: new Date().toISOString() };
    const idx = all.findIndex((a) => a.id === next.id);
    if (idx >= 0) all[idx] = next;
    else all.unshift(next);
    writeStore(KEYS.ASSETS, all);
    await supabaseAdapter.savePersonalAsset(next).catch(() => {});
  },
  async deleteAsset(id: string): Promise<void> {
    writeStore(
      KEYS.ASSETS,
      readStore<PersonalPortfolioAsset>(KEYS.ASSETS).filter((a) => a.id !== id)
    );
    await supabaseAdapter.deletePersonalAsset(id).catch(() => {});
  },

  getTaxProfile(userId: string, orgId: string, year: number, user?: User): PersonalTaxProfile {
    const all = readStore<PersonalTaxProfile>(KEYS.PROFILES);
    const found = all.find((p) => p.usuarioId === userId && p.anoCalendario === year);
    if (found) return found;
    return {
      id: `ptax_${userId}_${year}`,
      organizacaoId: orgId,
      usuarioId: userId,
      anoCalendario: year,
      dependentes: [],
      inssAutonomoPagoAnoCentavos: 0,
      aliquotaInssSugerida: 11,
      percentualMetaInvestimento: 20,
      possuiGanhoCapitalBens: false,
      possuiAtividadeRural: false,
      registroDetran: user?.registroDetran || '',
      categoriasCnhHabilitadas: 'B',
    };
  },
  async saveTaxProfile(profile: PersonalTaxProfile): Promise<void> {
    const all = readStore<PersonalTaxProfile>(KEYS.PROFILES);
    const next = { ...profile, atualizadoEm: new Date().toISOString() };
    const idx = all.findIndex((p) => p.id === next.id);
    if (idx >= 0) all[idx] = next;
    else all.push(next);
    writeStore(KEYS.PROFILES, all);
    await supabaseAdapter.savePersonalTaxProfile(next).catch(() => {});
  },

  async syncFromCloud(userId: string): Promise<void> {
    if (!supabaseAdapter.enabled || !userId) return;
    const [incomes, expenses, assets, profiles] = await Promise.all([
      supabaseAdapter.getPersonalIncomes(userId).catch(() => [] as PersonalIncome[]),
      supabaseAdapter.getPersonalExpenses(userId).catch(() => [] as PersonalExpense[]),
      supabaseAdapter.getPersonalAssets(userId).catch(() => [] as PersonalPortfolioAsset[]),
      supabaseAdapter.getPersonalTaxProfiles(userId).catch(() => [] as PersonalTaxProfile[]),
    ]);

    const merge = <T extends { id: string }>(key: string, remote: T[]) => {
      if (!remote.length) return;
      const map = new Map<string, T>();
      readStore<T>(key).forEach((item) => map.set(item.id, item));
      remote.forEach((item) => map.set(item.id, item));
      writeStore(key, Array.from(map.values()));
    };
    merge(KEYS.INCOMES, incomes);
    merge(KEYS.EXPENSES, expenses);
    merge(KEYS.ASSETS, assets);
    merge(KEYS.PROFILES, profiles);
  },
};

// ─── Motor IRPF 2026 (Lei nº 15.270/2025) ────────────────────────────────────

export interface MonthlyIrpfCalculation {
  rendimentoTributavelCentavos: number;
  deducoesLegaisCentavos: number;
  descontoSimplificadoCentavos: number;
  deducaoAplicadaCentavos: number;
  baseCalculoCentavos: number;
  impostoTabelaBaseCentavos: number;
  redutorLei15270Centavos: number;
  impostoDevidoCentavos: number;
  aliquotaEfetivaPercent: number;
  faixaDescricao: string;
}

function progressiveMonthlyTableBRL(baseBRL: number, ano = 2026, mes = 12): number {
  if (ano === 2025 && mes >= 1 && mes <= 4) {
    // Tabela vigente Jan–Abr/2025 (MP 1.206/2024 / Lei 14.848/2024)
    if (baseBRL <= 2259.2) return 0;
    if (baseBRL <= 2826.65) return Math.max(0, baseBRL * 0.075 - 169.44);
    if (baseBRL <= 3751.05) return Math.max(0, baseBRL * 0.15 - 381.44);
    if (baseBRL <= 4664.68) return Math.max(0, baseBRL * 0.225 - 662.77);
    return Math.max(0, baseBRL * 0.275 - 896.0);
  }
  if (baseBRL <= 2428.8) return 0;
  if (baseBRL <= 2826.65) return Math.max(0, baseBRL * 0.075 - 182.16);
  if (baseBRL <= 3751.05) return Math.max(0, baseBRL * 0.15 - 394.16);
  if (baseBRL <= 4664.68) return Math.max(0, baseBRL * 0.225 - 675.49);
  return Math.max(0, baseBRL * 0.275 - 908.73);
}

/**
 * Calcula o IR mensal aplicando a tabela progressiva por competência (Jan–Abr/2025,
 * Mai–Dez/2025 e >= 2026 com redutor da Lei nº 15.270/2025).
 * Importante: deduções legais (como INSS) só reduzem a base quando efetivamente pagas/comprovadas.
 */
export function calculateMonthlyIrpf2026(
  rendimentoTributavelCentavos: number,
  deducoesLegaisCentavos = 0,
  ano = 2026,
  mes = 12
): MonthlyIrpfCalculation {
  const grossBRL = Math.max(0, rendimentoTributavelCentavos) / 100;
  const legalBRL = Math.max(0, deducoesLegaisCentavos) / 100;
  const simplifiedBRL = ano === 2025 && mes >= 1 && mes <= 4 ? 564.8 : 607.2;
  const appliedDeductionBRL = Math.max(legalBRL, simplifiedBRL);
  const baseBRL = Math.max(0, grossBRL - appliedDeductionBRL);
  const baseTaxBRL = progressiveMonthlyTableBRL(baseBRL, ano, mes);

  let reducerBRL = 0;
  let faixaDescricao = 'Tabela progressiva mensal (vigência anterior à Lei 15.270/2025)';
  let netTaxBRL = baseTaxBRL;

  if (ano >= 2026) {
    if (grossBRL <= 5000) {
      reducerBRL = Math.min(312.89, baseTaxBRL);
      faixaDescricao = 'Isento (até R$ 5.000,00/mês — Lei 15.270/2025)';
      netTaxBRL = 0;
    } else if (grossBRL <= 7350) {
      reducerBRL = Math.max(0, Math.min(baseTaxBRL, 978.62 - 0.133145 * grossBRL));
      faixaDescricao = 'Redução gradual (R$ 5.000,01 a R$ 7.350,00/mês)';
      netTaxBRL = Math.max(0, baseTaxBRL - reducerBRL);
    } else {
      reducerBRL = 0;
      faixaDescricao = 'Tabela progressiva integral (acima de R$ 7.350,00/mês)';
      netTaxBRL = baseTaxBRL;
    }
  }

  const impostoDevidoCentavos = Math.round(netTaxBRL * 100);
  const aliquotaEfetivaPercent =
    rendimentoTributavelCentavos > 0
      ? Number(((impostoDevidoCentavos / rendimentoTributavelCentavos) * 100).toFixed(2))
      : 0;

  return {
    rendimentoTributavelCentavos: Math.max(0, Math.round(rendimentoTributavelCentavos)),
    deducoesLegaisCentavos: Math.round(legalBRL * 100),
    descontoSimplificadoCentavos: Math.round(simplifiedBRL * 100),
    deducaoAplicadaCentavos: Math.round(appliedDeductionBRL * 100),
    baseCalculoCentavos: Math.round(baseBRL * 100),
    impostoTabelaBaseCentavos: Math.round(baseTaxBRL * 100),
    redutorLei15270Centavos: Math.round(reducerBRL * 100),
    impostoDevidoCentavos,
    aliquotaEfetivaPercent,
    faixaDescricao,
  };
}

// ─── Ponte do Líquido Real & Média Bruta das Aulas ───────────────────────────

export interface InstructorNetBridge {
  ano: number;
  mes: number;
  receitaBrutaAulasCentavos: number;
  despesasOperacionaisPagasCentavos: number;
  resultadoOperacionalAulasCentavos: number;
  provisaoInssCentavos: number;
  provisaoCarneLeaoCentavos: number;
  liquidoDisponivelPessoalCentavos: number;
  aliquotaEfetivaIrpf: number;
  faixaIrpf: string;
}

function getInstructorScopedIds(orgId: string, user?: User): Set<string> | null {
  if (!user || user.papel !== 'INSTRUTOR') return null;
  const students = db.getStudents(orgId, user.id);
  return new Set(students.map((s) => s.id));
}

export function computeInstructorNetBridge(
  orgId: string,
  user: User,
  ano: number,
  mes: number,
  aliquotaInssPercent = 11,
  inssEfetivamentePagoCentavos = 0
): InstructorNetBridge {
  const prefix = `${ano}-${String(mes).padStart(2, '0')}`;
  const scopedStudentIds = getInstructorScopedIds(orgId, user);
  const payments = db
    .getPayments(orgId)
    .filter((p) => financeDate(p.dataPagamento || '').startsWith(prefix))
    .filter((p) => !scopedStudentIds || scopedStudentIds.has(p.alunoId));

  const expenses = db
    .getExpenses(orgId)
    .filter((e) => e.status === 'PAGA' && financeDate(e.dataPagamento || '').startsWith(prefix));

  const receitaBrutaAulasCentavos = payments.reduce((acc, p) => acc + (p.valorCentavos || 0), 0);
  const despesasOperacionaisPagasCentavos = expenses.reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const resultadoOperacionalAulasCentavos = receitaBrutaAulasCentavos - despesasOperacionaisPagasCentavos;

  // Parâmetros oficiais INSS por competência:
  // 2026: piso R$ 1.621,00 | teto R$ 8.475,55 | CI Simplificado 11% = R$ 178,31
  // 2027+: piso R$ 1.743,00 (Decreto 13.219/2026) | CI Simplificado 11% = R$ 191,73 | teto 2027 pendente de portaria
  const pisoInssCentavos = ano >= 2027 ? 174300 : 162100;
  const tetoInssCentavos = ano >= 2027 ? null : 847555;
  let provisaoInssCentavos = 0;
  if (receitaBrutaAulasCentavos > 0) {
    if (aliquotaInssPercent === 11) {
      // CI Plano Simplificado (código 1163): 11% sobre o salário mínimo vigente
      provisaoInssCentavos = Math.round(pisoInssCentavos * 0.11);
    } else {
      const cappedBase =
        tetoInssCentavos !== null
          ? Math.min(receitaBrutaAulasCentavos, tetoInssCentavos)
          : receitaBrutaAulasCentavos;
      const baseInss = Math.max(pisoInssCentavos, cappedBase);
      provisaoInssCentavos = Math.round(baseInss * (aliquotaInssPercent / 100));
    }
  }

  // Nunca deduzir provisão de INSS não paga no Carnê-Leão/IRPF: apenas INSS efetivamente pago
  const baseTributavelAulas = Math.max(0, receitaBrutaAulasCentavos - despesasOperacionaisPagasCentavos);
  const irpf = calculateMonthlyIrpf2026(baseTributavelAulas, inssEfetivamentePagoCentavos, ano, mes);
  const liquidoDisponivelPessoalCentavos = Math.max(
    0,
    resultadoOperacionalAulasCentavos - provisaoInssCentavos - irpf.impostoDevidoCentavos
  );

  return {
    ano,
    mes,
    receitaBrutaAulasCentavos,
    despesasOperacionaisPagasCentavos,
    resultadoOperacionalAulasCentavos,
    provisaoInssCentavos,
    provisaoCarneLeaoCentavos: irpf.impostoDevidoCentavos,
    liquidoDisponivelPessoalCentavos,
    aliquotaEfetivaIrpf: irpf.aliquotaEfetivaPercent,
    faixaIrpf: irpf.faixaDescricao,
  };
}

export interface GrossMonthlyIncomeSummary {
  monthsCount: number;
  meses: { ym: string; label: string; brutoCentavos: number; qtdPagamentos: number }[];
  totalPeriodoCentavos: number;
  mediaMensalBrutaCentavos: number;
}

export function computeGrossMonthlyIncomeSummary(
  orgId: string,
  user: User,
  monthsCount = 6,
  refDate = new Date()
): GrossMonthlyIncomeSummary {
  const scopedStudentIds = getInstructorScopedIds(orgId, user);
  const allPayments = db
    .getPayments(orgId)
    .filter((p) => !scopedStudentIds || scopedStudentIds.has(p.alunoId));

  const meses: { ym: string; label: string; brutoCentavos: number; qtdPagamentos: number }[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
    const monthPays = allPayments.filter((p) => financeDate(p.dataPagamento || '').startsWith(ym));
    meses.push({
      ym,
      label,
      brutoCentavos: monthPays.reduce((acc, p) => acc + (p.valorCentavos || 0), 0),
      qtdPagamentos: monthPays.length,
    });
  }

  const totalPeriodoCentavos = meses.reduce((acc, m) => acc + m.brutoCentavos, 0);
  const activeMonths = meses.filter((m) => m.brutoCentavos > 0).length;
  const divisor = activeMonths > 0 ? activeMonths : Math.max(1, monthsCount);
  const mediaMensalBrutaCentavos = Math.round(totalPeriodoCentavos / divisor);

  return { monthsCount, meses, totalPeriodoCentavos, mediaMensalBrutaCentavos };
}

// ─── Consolidação Anual IRPF 2026 & Matriz de Obrigatoriedade RFB ───────────

export interface IrpfObligationCriterion {
  id: string;
  titulo: string;
  regraLegal: string;
  valorApuradoCentavos: number;
  limiteLegalCentavos: number;
  limiteTexto?: string;
  percentualUso: number;
  status: 'DISPENSADO' | 'ATENCAO' | 'OBRIGATORIO' | 'NAO_VALIDADO';
  orientacaoContador: string;
}

export interface IrpfFilingYearRule {
  anoCalendario: number;
  exercicio: number;
  regraEntregaValidada: boolean;
  atoNormativo: string;
  limiteRendaTributavelCentavos: number | null;
  limiteRendaIsentaExclusivaCentavos: number | null;
  limitePatrimonioCentavos: number | null;
  limiteBolsaAnualCentavos: number | null;
}

export function getIrpfFilingRulesForCalendarYear(ano: number): IrpfFilingYearRule {
  if (ano === 2025) {
    return {
      anoCalendario: 2025,
      exercicio: 2026,
      regraEntregaValidada: true,
      atoNormativo: 'IN RFB nº 2.312/2026 (Exercício 2026 · Ano-Calendário 2025)',
      limiteRendaTributavelCentavos: 3558400, // R$ 35.584,00 (exige valor superior)
      limiteRendaIsentaExclusivaCentavos: 20000000, // R$ 200.000,00
      limitePatrimonioCentavos: 80000000, // R$ 800.000,00
      limiteBolsaAnualCentavos: 4000000, // R$ 40.000,00
    };
  }
  if (ano === 2024) {
    return {
      anoCalendario: 2024,
      exercicio: 2025,
      regraEntregaValidada: true,
      atoNormativo: 'IN RFB Exercício 2025 (Ano-Calendário 2024 — histórico preservado)',
      limiteRendaTributavelCentavos: 3388800, // R$ 33.888,00
      limiteRendaIsentaExclusivaCentavos: 20000000,
      limitePatrimonioCentavos: 80000000,
      limiteBolsaAnualCentavos: 4000000,
    };
  }
  return {
    anoCalendario: ano,
    exercicio: ano + 1,
    regraEntregaValidada: false,
    atoNormativo: 'Regra de entrega ainda não validada (aguardando IN RFB do exercício)',
    limiteRendaTributavelCentavos: null,
    limiteRendaIsentaExclusivaCentavos: null,
    limitePatrimonioCentavos: null,
    limiteBolsaAnualCentavos: null,
  };
}

export interface AnnualIrpf2026Summary {
  ano: number;
  autonomo: {
    receitaBrutaAnualCentavos: number;
    despesasLivroCaixaCentavos: number;
    rendimentoLiquidoAutonomoCentavos: number;
    carneLeaoMensalEstimadoTotalCentavos: number;
  };
  pessoal: {
    repasseAulasCentavos: number;
    rendasTributaveisCentavos: number;
    rendasIsentasCentavos: number;
    rendasExclusivasFonteCentavos: number;
    despesasPessoaisPagasCentavos: number;
    deducaoSaudeCentavos: number;
    deducaoInstrucaoBrutaCentavos: number;
    deducaoInstrucaoLimitadaCentavos: number;
    deducaoDependentesCentavos: number;
    deducaoInssCentavos: number;
    deducaoPgblLimitadaCentavos: number;
    deducaoPensaoCentavos: number;
    saudeSemCpfCnpjCount: number;
  };
  patrimonio: {
    saldoAnteriorCentavos: number;
    saldoAtualCentavos: number;
    proventosIsentosCentavos: number;
    vendasBolsaAnoCentavos: number;
    possuiVendasAcoesAcima20kMes: boolean;
  };
  consolidado: {
    rendaTributavelTotalCentavos: number;
    modeloCompleto: {
      deducoesTotaisCentavos: number;
      baseCalculoCentavos: number;
      impostoBaseCentavos: number;
      redutorLei15270Centavos: number;
      impostoFinalCentavos: number;
    };
    modeloSimplificado: {
      descontoSimplificadoCentavos: number;
      baseCalculoCentavos: number;
      impostoBaseCentavos: number;
      redutorLei15270Centavos: number;
      impostoFinalCentavos: number;
    };
    melhorModelo: 'COMPLETO' | 'SIMPLIFICADO';
    economiaEntreModelosCentavos: number;
    alertaAltasRendas600k: boolean;
  };
  obrigatoriedade: {
    regraEntregaValidada: boolean;
    atoNormativoEntrega: string;
    precisaDeclarar: boolean;
    precisaContador: boolean;
    motivos: string[];
    criterios: IrpfObligationCriterion[];
  };
  incomesList: PersonalIncome[];
  expensesList: PersonalExpense[];
  assetsList: PersonalPortfolioAsset[];
  profile: PersonalTaxProfile;
}

function progressiveAnnualTableBRL(baseBRL: number): number {
  if (baseBRL <= 29145.6) return 0;
  if (baseBRL <= 33919.8) return Math.max(0, baseBRL * 0.075 - 2185.92);
  if (baseBRL <= 45012.6) return Math.max(0, baseBRL * 0.15 - 4729.92);
  if (baseBRL <= 55976.16) return Math.max(0, baseBRL * 0.225 - 8105.88);
  return Math.max(0, baseBRL * 0.275 - 10904.76);
}

function applyAnnualLei15270Reducer(grossAnnualBRL: number, taxBeforeReducerBRL: number): number {
  if (grossAnnualBRL <= 60000) {
    return Math.min(3754.68, taxBeforeReducerBRL);
  }
  if (grossAnnualBRL <= 88200) {
    const linear = 11743.44 - 0.133145 * grossAnnualBRL;
    return Math.max(0, Math.min(taxBeforeReducerBRL, linear));
  }
  return 0;
}

export function calculateAnnualIrpf2026Summary(
  orgId: string,
  user: User,
  ano: number
): AnnualIrpf2026Summary {
  const yearPrefix = `${ano}-`;
  const scopedStudentIds = getInstructorScopedIds(orgId, user);
  const allPayments = db
    .getPayments(orgId)
    .filter((p) => financeDate(p.dataPagamento || '').startsWith(yearPrefix))
    .filter((p) => !scopedStudentIds || scopedStudentIds.has(p.alunoId));
  const allAutonomoExpenses = db
    .getExpenses(orgId)
    .filter((e) => e.status === 'PAGA' && financeDate(e.dataPagamento || '').startsWith(yearPrefix));

  const receitaBrutaAnualCentavos = allPayments.reduce((acc, p) => acc + (p.valorCentavos || 0), 0);
  const despesasLivroCaixaCentavos = allAutonomoExpenses.reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const rendimentoLiquidoAutonomoCentavos = Math.max(0, receitaBrutaAnualCentavos - despesasLivroCaixaCentavos);

  let carneLeaoMensalEstimadoTotalCentavos = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = `${ano}-${String(m).padStart(2, '0')}`;
    const revM = allPayments
      .filter((p) => financeDate(p.dataPagamento || '').startsWith(ym))
      .reduce((acc, p) => acc + (p.valorCentavos || 0), 0);
    const expM = allAutonomoExpenses
      .filter((e) => financeDate(e.dataPagamento || '').startsWith(ym))
      .reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
    carneLeaoMensalEstimadoTotalCentavos += calculateMonthlyIrpf2026(Math.max(0, revM - expM), 0, ano).impostoDevidoCentavos;
  }

  const profile = personalWealthStore.getTaxProfile(user.id, orgId, ano, user);
  const incomesList = personalWealthStore
    .getIncomes(user.id)
    .filter((i) => (i.dataRecebimento || '').startsWith(yearPrefix));
  const expensesList = personalWealthStore
    .getExpenses(user.id)
    .filter((e) => (e.dataPagamento || e.dataVencimento || '').startsWith(yearPrefix));
  const assetsList = personalWealthStore.getAssets(user.id);

  // REPASSE_AULAS não entra em rendasTributaveisCentavos para evitar dupla tributação
  const repasseAulasCentavos = incomesList
    .filter((i) => i.classificacaoIrpf === 'REPASSE_AULAS')
    .reduce((acc, i) => acc + (i.valorCentavos || 0), 0);
  const rendasTributaveisCentavos = incomesList
    .filter((i) => i.classificacaoIrpf === 'TRIBUTAVEL')
    .reduce((acc, i) => acc + (i.valorCentavos || 0), 0);
  const rendasIsentasCentavos = incomesList
    .filter((i) => i.classificacaoIrpf === 'ISENTO')
    .reduce((acc, i) => acc + (i.valorCentavos || 0), 0);
  const rendasExclusivasFonteCentavos = incomesList
    .filter((i) => i.classificacaoIrpf === 'EXCLUSIVO_FONTE')
    .reduce((acc, i) => acc + (i.valorCentavos || 0), 0);

  const paidPersonalExpenses = expensesList.filter((e) => e.status === 'PAGA');
  const despesasPessoaisPagasCentavos = paidPersonalExpenses.reduce((acc, e) => acc + (e.valorCentavos || 0), 0);

  const saudeItems = paidPersonalExpenses.filter((e) => e.dedutivelIrpf === 'SAUDE');
  const deducaoSaudeCentavos = saudeItems.reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const saudeSemCpfCnpjCount = saudeItems.filter((e) => !e.beneficiarioCpfCnpj?.trim()).length;

  const deducaoInstrucaoBrutaCentavos = paidPersonalExpenses
    .filter((e) => e.dedutivelIrpf === 'INSTRUCAO')
    .reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const instrucaoTetoTotalCentavos = (1 + (profile.dependentes?.length || 0)) * 356150;
  const deducaoInstrucaoLimitadaCentavos = Math.min(deducaoInstrucaoBrutaCentavos, instrucaoTetoTotalCentavos);

  const deducaoDependentesCentavos = (profile.dependentes?.length || 0) * 227508;
  const inssDespesasCentavos = paidPersonalExpenses
    .filter((e) => e.dedutivelIrpf === 'PREVIDENCIA_OFICIAL')
    .reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const deducaoInssCentavos = (profile.inssAutonomoPagoAnoCentavos || 0) + inssDespesasCentavos;

  const rendaTributavelTotalCentavos = rendimentoLiquidoAutonomoCentavos + rendasTributaveisCentavos;

  const pgblBrutoCentavos = paidPersonalExpenses
    .filter((e) => e.dedutivelIrpf === 'PGBL')
    .reduce((acc, e) => acc + (e.valorCentavos || 0), 0);
  const deducaoPgblLimitadaCentavos = Math.min(pgblBrutoCentavos, Math.round(rendaTributavelTotalCentavos * 0.12));

  const deducaoPensaoCentavos = paidPersonalExpenses
    .filter((e) => e.dedutivelIrpf === 'PENSAO_JUDICIAL')
    .reduce((acc, e) => acc + (e.valorCentavos || 0), 0);

  const deducoesTotaisCentavos =
    deducaoSaudeCentavos +
    deducaoInstrucaoLimitadaCentavos +
    deducaoDependentesCentavos +
    deducaoInssCentavos +
    deducaoPgblLimitadaCentavos +
    deducaoPensaoCentavos;

  const grossAnnualBRL = rendaTributavelTotalCentavos / 100;
  const appliesLei15270 = ano >= 2026;

  const baseCompBRL = Math.max(0, (rendaTributavelTotalCentavos - deducoesTotaisCentavos) / 100);
  const taxBaseCompBRL = progressiveAnnualTableBRL(baseCompBRL);
  const redCompBRL = appliesLei15270 ? applyAnnualLei15270Reducer(grossAnnualBRL, taxBaseCompBRL) : 0;
  const finalCompBRL = appliesLei15270 && grossAnnualBRL <= 60000 ? 0 : Math.max(0, taxBaseCompBRL - redCompBRL);

  const descontoSimplificadoCentavos = Math.min(Math.round(rendaTributavelTotalCentavos * 0.2), 1675434);
  const baseSimpBRL = Math.max(0, (rendaTributavelTotalCentavos - descontoSimplificadoCentavos) / 100);
  const taxBaseSimpBRL = progressiveAnnualTableBRL(baseSimpBRL);
  const redSimpBRL = appliesLei15270 ? applyAnnualLei15270Reducer(grossAnnualBRL, taxBaseSimpBRL) : 0;
  const finalSimpBRL = appliesLei15270 && grossAnnualBRL <= 60000 ? 0 : Math.max(0, taxBaseSimpBRL - redSimpBRL);

  const impostoFinalCompCentavos = Math.round(finalCompBRL * 100);
  const impostoFinalSimpCentavos = Math.round(finalSimpBRL * 100);
  const melhorModelo = impostoFinalCompCentavos <= impostoFinalSimpCentavos ? 'COMPLETO' : 'SIMPLIFICADO';
  const economiaEntreModelosCentavos = Math.abs(impostoFinalCompCentavos - impostoFinalSimpCentavos);

  const saldoAnteriorCentavos = assetsList.reduce((acc, a) => acc + (a.saldo3112AnteriorCentavos || 0), 0);
  const saldoAtualCentavos = assetsList.reduce((acc, a) => acc + (a.valorAtualCentavos || 0), 0);
  const proventosIsentosCentavos = assetsList.reduce((acc, a) => acc + (a.proventosAnoCentavos || 0), 0);
  const vendasBolsaAnoCentavos = assetsList
    .filter((a) => a.classe === 'ACOES_BR' || a.classe === 'FIIS')
    .reduce((acc, a) => acc + (a.vendasAnoCentavos || 0), 0);
  const possuiVendasAcoesAcima20kMes = assetsList.some((a) => a.vendasMesAcima20k);

  const totalIsentosExclusivos = rendasIsentasCentavos + rendasExclusivasFonteCentavos + proventosIsentosCentavos;
  const alertaAltasRendas600k = rendaTributavelTotalCentavos + totalIsentosExclusivos > 60000000;

  const pct = (v: number, lim: number) => (lim > 0 ? Math.min(100, Math.round((v / lim) * 100)) : 0);
  const filingRule = getIrpfFilingRulesForCalendarYear(ano);
  const LIM_TRIB_DIRPF = filingRule.limiteRendaTributavelCentavos;
  const LIM_ISENTOS = filingRule.limiteRendaIsentaExclusivaCentavos;
  const LIM_PATRIMONIO = filingRule.limitePatrimonioCentavos;
  const LIM_BOLSA = filingRule.limiteBolsaAnualCentavos;

  const criterios: IrpfObligationCriterion[] = [
    {
      id: 'RENDA_TRIBUTAVEL',
      titulo: '1. Renda Tributável Anual (Aulas + Pessoal)',
      regraLegal: filingRule.regraEntregaValidada && LIM_TRIB_DIRPF
        ? `${filingRule.atoNormativo}: exige rendimentos tributáveis superiores a ${formatCurrencyBRL(LIM_TRIB_DIRPF)}`
        : 'Regra de entrega ainda não validada pela Receita Federal para este ano-calendário (redução da Lei 15.270/2025 não define entrega sozinha).',
      valorApuradoCentavos: rendaTributavelTotalCentavos,
      limiteLegalCentavos: LIM_TRIB_DIRPF ?? 0,
      limiteTexto: LIM_TRIB_DIRPF ? formatCurrencyBRL(LIM_TRIB_DIRPF) : 'Regra de entrega ainda não validada',
      percentualUso: LIM_TRIB_DIRPF ? pct(rendaTributavelTotalCentavos, LIM_TRIB_DIRPF) : 0,
      status: !filingRule.regraEntregaValidada || !LIM_TRIB_DIRPF
        ? 'NAO_VALIDADO'
        : rendaTributavelTotalCentavos > LIM_TRIB_DIRPF
        ? 'OBRIGATORIO'
        : rendaTributavelTotalCentavos >= LIM_TRIB_DIRPF * 0.85
        ? 'ATENCAO'
        : 'DISPENSADO',
      orientacaoContador: !filingRule.regraEntregaValidada || !LIM_TRIB_DIRPF
        ? 'Regra de entrega ainda não validada: aguarde a publicação da IN RFB deste exercício e confirme com seu contador.'
        : rendaTributavelTotalCentavos > LIM_TRIB_DIRPF
        ? `Ultrapassou o limite oficial de ${formatCurrencyBRL(LIM_TRIB_DIRPF)} (${filingRule.atoNormativo}). Mesmo com imposto reduzido/zero, a entrega é obrigatória por este critério.`
        : `Até ${formatCurrencyBRL(LIM_TRIB_DIRPF)} não obriga por este critério isolado (${filingRule.atoNormativo}); verifique os demais critérios.`,
    },
    {
      id: 'RENDA_ISENTA',
      titulo: '2. Rendimentos Isentos ou Exclusivos na Fonte',
      regraLegal: filingRule.regraEntregaValidada && LIM_ISENTOS
        ? `LCI/LCA, Poupança, Dividendos e Renda Fixa tributada na fonte > ${formatCurrencyBRL(LIM_ISENTOS)}/ano`
        : 'Regra de entrega ainda não validada para o exercício selecionado.',
      valorApuradoCentavos: totalIsentosExclusivos,
      limiteLegalCentavos: LIM_ISENTOS ?? 0,
      limiteTexto: LIM_ISENTOS ? formatCurrencyBRL(LIM_ISENTOS) : 'Regra de entrega ainda não validada',
      percentualUso: LIM_ISENTOS ? pct(totalIsentosExclusivos, LIM_ISENTOS) : 0,
      status: !filingRule.regraEntregaValidada || !LIM_ISENTOS
        ? 'NAO_VALIDADO'
        : totalIsentosExclusivos > LIM_ISENTOS
        ? 'OBRIGATORIO'
        : totalIsentosExclusivos >= LIM_ISENTOS * 0.8
        ? 'ATENCAO'
        : 'DISPENSADO',
      orientacaoContador: !filingRule.regraEntregaValidada
        ? 'Regra de entrega ainda não validada: guarde os Informes de Rendimentos dos bancos/corretoras.'
        : 'Informe os rendimentos financeiros pelos Informes de Rendimentos dos bancos/corretoras.',
    },
    {
      id: 'PATRIMONIO_31_12',
      titulo: '3. Posse de Bens, Direitos e Aplicações (31/12)',
      regraLegal: filingRule.regraEntregaValidada && LIM_PATRIMONIO
        ? `Custo de aquisição total de bens, imóveis, veículos e aplicações > ${formatCurrencyBRL(LIM_PATRIMONIO)}`
        : 'Regra de entrega ainda não validada para o exercício selecionado.',
      valorApuradoCentavos: saldoAtualCentavos,
      limiteLegalCentavos: LIM_PATRIMONIO ?? 0,
      limiteTexto: LIM_PATRIMONIO ? formatCurrencyBRL(LIM_PATRIMONIO) : 'Regra de entrega ainda não validada',
      percentualUso: LIM_PATRIMONIO ? pct(saldoAtualCentavos, LIM_PATRIMONIO) : 0,
      status: !filingRule.regraEntregaValidada || !LIM_PATRIMONIO
        ? 'NAO_VALIDADO'
        : saldoAtualCentavos > LIM_PATRIMONIO
        ? 'OBRIGATORIO'
        : saldoAtualCentavos >= LIM_PATRIMONIO * 0.8
        ? 'ATENCAO'
        : 'DISPENSADO',
      orientacaoContador: 'Use a Ficha de Bens e Direitos exportada em CSV com CNPJ da instituição e código RFB.',
    },
    {
      id: 'BOLSA_B3',
      titulo: '4. Operações em Bolsa de Valores (Ações / FIIs)',
      regraLegal: filingRule.regraEntregaValidada && LIM_BOLSA
        ? `Vendas > ${formatCurrencyBRL(LIM_BOLSA)}/ano ou vendas mensais de ações > R$ 20.000,00 com lucro tributável`
        : 'Regra de entrega ainda não validada para o exercício selecionado.',
      valorApuradoCentavos: vendasBolsaAnoCentavos,
      limiteLegalCentavos: LIM_BOLSA ?? 0,
      limiteTexto: LIM_BOLSA ? formatCurrencyBRL(LIM_BOLSA) : 'Regra de entrega ainda não validada',
      percentualUso: LIM_BOLSA ? pct(vendasBolsaAnoCentavos, LIM_BOLSA) : 0,
      status: !filingRule.regraEntregaValidada || !LIM_BOLSA
        ? 'NAO_VALIDADO'
        : vendasBolsaAnoCentavos > LIM_BOLSA || possuiVendasAcoesAcima20kMes
        ? 'OBRIGATORIO'
        : vendasBolsaAnoCentavos > 0
        ? 'ATENCAO'
        : 'DISPENSADO',
      orientacaoContador: !filingRule.regraEntregaValidada
        ? 'Regra de entrega ainda não validada: mantenha notas de corretagem e DARFs de lucros mensais.'
        : possuiVendasAcoesAcima20kMes
        ? 'Vendas acima de R$ 20 mil no mês exigem apuração de DARF 6015 (15%) com apoio do contador.'
        : 'Abaixo do limite de obrigatoriedade; se houve lucro em FIIs, verifique DARF mensal de 20%.',
    },
    {
      id: 'GANHO_CAPITAL',
      titulo: '5. Ganho de Capital ou Atividade Rural',
      regraLegal: 'Venda de imóvel/veículo com lucro tributável ou receita bruta rural acima do teto',
      valorApuradoCentavos: profile.possuiGanhoCapitalBens || profile.possuiAtividadeRural ? 100 : 0,
      limiteLegalCentavos: 100,
      limiteTexto: 'Evento tributável',
      percentualUso: profile.possuiGanhoCapitalBens || profile.possuiAtividadeRural ? 100 : 0,
      status: profile.possuiGanhoCapitalBens || profile.possuiAtividadeRural ? 'OBRIGATORIO' : 'DISPENSADO',
      orientacaoContador: 'Requer preenchimento do GCAP (Receita Federal) e revisão contábil antes do envio.',
    },
    {
      id: 'CARNE_LEAO_MENSAL',
      titulo: '6. Recolhimento Mensal Carnê-Leão (DARF 0190)',
      regraLegal: 'Recolhimento mensal até o último dia útil do mês seguinte quando houver IR mensal > R$ 10,00 sobre recebimentos PF',
      valorApuradoCentavos: carneLeaoMensalEstimadoTotalCentavos,
      limiteLegalCentavos: 1000,
      limiteTexto: 'R$ 10,00 / mês',
      percentualUso: carneLeaoMensalEstimadoTotalCentavos > 1000 ? 100 : 0,
      status: carneLeaoMensalEstimadoTotalCentavos > 1000 ? 'OBRIGATORIO' : 'DISPENSADO',
      orientacaoContador: 'Exporte o CSV mensal de Livro-Caixa para importar no Carnê-Leão Web (e-CAC).',
    },
    {
      id: 'REFORMA_TRIBUTARIA_2026',
      titulo: '7. Transição Reforma Tributária (LC 214/2025)',
      regraLegal: 'Monitoramento preventivo IBS/CBS para prestador pessoa física vs abertura de CNPJ',
      valorApuradoCentavos: receitaBrutaAnualCentavos,
      limiteLegalCentavos: 8100000, // Referência anual comparativa R$ 81.000,00
      limiteTexto: 'R$ 81.000,00 (ref.)',
      percentualUso: pct(receitaBrutaAnualCentavos, 8100000),
      status: receitaBrutaAnualCentavos > 8100000 ? 'ATENCAO' : 'DISPENSADO',
      orientacaoContador: 'Com faturamento anual acima de R$ 81 mil, avalie com um contador planejamento PF vs Simples Nacional.',
    },
  ];

  const motivos = criterios.filter((c) => c.status === 'OBRIGATORIO').map((c) => c.titulo);
  const precisaDeclarar = motivos.length > 0;
  const precisaContador =
    !filingRule.regraEntregaValidada ||
    precisaDeclarar ||
    alertaAltasRendas600k ||
    saudeSemCpfCnpjCount > 0 ||
    criterios.some((c) => c.status === 'ATENCAO' || c.status === 'NAO_VALIDADO');

  return {
    ano,
    autonomo: {
      receitaBrutaAnualCentavos,
      despesasLivroCaixaCentavos,
      rendimentoLiquidoAutonomoCentavos,
      carneLeaoMensalEstimadoTotalCentavos,
    },
    pessoal: {
      repasseAulasCentavos,
      rendasTributaveisCentavos,
      rendasIsentasCentavos,
      rendasExclusivasFonteCentavos,
      despesasPessoaisPagasCentavos,
      deducaoSaudeCentavos,
      deducaoInstrucaoBrutaCentavos,
      deducaoInstrucaoLimitadaCentavos,
      deducaoDependentesCentavos,
      deducaoInssCentavos,
      deducaoPgblLimitadaCentavos,
      deducaoPensaoCentavos,
      saudeSemCpfCnpjCount,
    },
    patrimonio: {
      saldoAnteriorCentavos,
      saldoAtualCentavos,
      proventosIsentosCentavos,
      vendasBolsaAnoCentavos,
      possuiVendasAcoesAcima20kMes,
    },
    consolidado: {
      rendaTributavelTotalCentavos,
      modeloCompleto: {
        deducoesTotaisCentavos,
        baseCalculoCentavos: Math.round(baseCompBRL * 100),
        impostoBaseCentavos: Math.round(taxBaseCompBRL * 100),
        redutorLei15270Centavos: Math.round(redCompBRL * 100),
        impostoFinalCentavos: impostoFinalCompCentavos,
      },
      modeloSimplificado: {
        descontoSimplificadoCentavos,
        baseCalculoCentavos: Math.round(baseSimpBRL * 100),
        impostoBaseCentavos: Math.round(taxBaseSimpBRL * 100),
        redutorLei15270Centavos: Math.round(redSimpBRL * 100),
        impostoFinalCentavos: impostoFinalSimpCentavos,
      },
      melhorModelo,
      economiaEntreModelosCentavos,
      alertaAltasRendas600k,
    },
    obrigatoriedade: {
      regraEntregaValidada: filingRule.regraEntregaValidada,
      atoNormativoEntrega: filingRule.atoNormativo,
      precisaDeclarar,
      precisaContador,
      motivos,
      criterios,
    },
    incomesList,
    expensesList,
    assetsList,
    profile,
  };
}

// ─── Simulador Educativo de Aplicações Financeiras ───────────────────────────

export interface InvestmentSimulationResult {
  totalAportadoCentavos: number;
  saldoBrutoCentavos: number;
  rendimentoBrutoCentavos: number;
  aliquotaIrPercent: number;
  irEstimadoCentavos: number;
  saldoLiquidoCentavos: number;
}

export function simulatePersonalInvestments(params: {
  valorInicialCentavos: number;
  aporteMensalCentavos: number;
  taxaAnualPercent: number;
  prazoMeses: number;
  classe: PersonalAssetClass;
}): InvestmentSimulationResult {
  const meses = Math.max(1, Math.min(480, Math.round(params.prazoMeses || 12)));
  const taxaAnual = Math.max(0, Number(params.taxaAnualPercent) || 0) / 100;
  const taxaMensal = Math.pow(1 + taxaAnual, 1 / 12) - 1;

  let saldo = Math.max(0, params.valorInicialCentavos || 0);
  const aporte = Math.max(0, params.aporteMensalCentavos || 0);
  for (let m = 0; m < meses; m++) {
    saldo = saldo * (1 + taxaMensal) + aporte;
  }

  const totalAportadoCentavos = Math.max(0, params.valorInicialCentavos || 0) + aporte * meses;
  const saldoBrutoCentavos = Math.round(saldo);
  const rendimentoBrutoCentavos = Math.max(0, saldoBrutoCentavos - totalAportadoCentavos);

  let aliquotaIrPercent = 15;
  if (params.classe === 'LCI_LCA_ISENTO' || params.classe === 'FIIS') {
    aliquotaIrPercent = 0;
  } else if (params.classe === 'ACOES_BR') {
    aliquotaIrPercent = 15;
  } else {
    if (meses <= 6) aliquotaIrPercent = 22.5;
    else if (meses <= 12) aliquotaIrPercent = 20;
    else if (meses <= 24) aliquotaIrPercent = 17.5;
    else aliquotaIrPercent = 15;
  }

  const irEstimadoCentavos = Math.round(rendimentoBrutoCentavos * (aliquotaIrPercent / 100));
  return {
    totalAportadoCentavos,
    saldoBrutoCentavos,
    rendimentoBrutoCentavos,
    aliquotaIrPercent,
    irEstimadoCentavos,
    saldoLiquidoCentavos: saldoBrutoCentavos - irEstimadoCentavos,
  };
}

// ─── Valor por Extenso (PT-BR) + PDF Declaração de Trabalho Autônomo ────────

export function currencyCentsToPortugueseWords(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const reais = Math.floor(safe / 100);
  const centavos = safe % 100;

  const units = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
  const teens = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const tens = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const hundreds = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

  const under1000 = (n: number): string => {
    if (n === 0) return '';
    if (n === 100) return 'cem';
    const c = Math.floor(n / 100);
    const rest = n % 100;
    const parts: string[] = [];
    if (c > 0) parts.push(hundreds[c]);
    if (rest >= 10 && rest <= 19) {
      parts.push(teens[rest - 10]);
    } else {
      const d = Math.floor(rest / 10);
      const u = rest % 10;
      if (d > 0) parts.push(tens[d]);
      if (u > 0) parts.push(units[u]);
    }
    return parts.join(' e ');
  };

  const intWords = (n: number): string => {
    if (n === 0) return 'zero';
    const millions = Math.floor(n / 1_000_000);
    const thousands = Math.floor((n % 1_000_000) / 1000);
    const rem = n % 1000;
    const parts: string[] = [];
    if (millions > 0) parts.push(`${under1000(millions)} ${millions === 1 ? 'milhão' : 'milhões'}`);
    if (thousands > 0) parts.push(thousands === 1 ? 'mil' : `${under1000(thousands)} mil`);
    if (rem > 0) parts.push(under1000(rem));
    return parts.join(' e ');
  };

  const rPart = `${intWords(reais)} ${reais === 1 ? 'real' : 'reais'}`;
  if (centavos === 0) return rPart;
  return `${rPart} e ${intWords(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`;
}

export interface AutonomousDeclarationParams {
  user: User;
  org: Organization;
  registroDetran: string;
  ufDetran: string;
  categoriasHabilitadas: string;
  mediaMensalBrutaCentavos: number;
  mesesApurados: { label: string; brutoCentavos: number }[];
  finalidade?: string;
  observacoes?: string;
}

export function generateAutonomousWorkDeclarationPdf(params: AutonomousDeclarationParams): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 18;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;
  const docCode = `DECL-AUT-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  // Cabeçalho institucional
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('DECLARAÇÃO DE ATIVIDADE AUTÔNOMA E RENDA BRUTA MENSAL', pageWidth / 2, 12, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Instrutor de Trânsito Autônomo · Registro DETRAN/${params.ufDetran || params.org.estado || 'MG'} · Código ${docCode}`, pageWidth / 2, 19, { align: 'center' });

  let y = 36;
  doc.setTextColor(15, 23, 42);

  // Quadro de identificação
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('IDENTIFICAÇÃO DO DECLARANTE (PROFISSIONAL AUTÔNOMO)', margin + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const cpfDoc = params.user.cpfCompleto || params.user.cpfMascarado || params.org.cnpjCpf || 'Não informado';
  const endereco = [params.user.logradouro, params.user.numero, params.user.bairro, params.user.cidade || params.org.cidade, params.user.estado || params.org.estado]
    .filter(Boolean)
    .join(', ');
  doc.text(`Nome Completo: ${params.user.nome}`, margin + 4, y + 12.5);
  doc.text(`CPF: ${cpfDoc}   |   RG: ${params.user.rg || 'Não informado'}   |   Telefone: ${params.user.telefone || params.org.telefone || '-'}`, margin + 4, y + 18.5);
  doc.text(`Registro DETRAN/${params.ufDetran || 'MG'}: ${params.registroDetran || 'Não informado'}   |   Categorias Habilitadas (Aulas Práticas): CNH ${params.categoriasHabilitadas || 'B'}`, margin + 4, y + 24.5);
  doc.text(`Endereço / Base: ${endereco || 'Não informado'}   |   E-mail: ${params.user.email}`, margin + 4, y + 30.5);

  y += 42;

  const valorBrutoFmt = formatCurrencyBRL(params.mediaMensalBrutaCentavos);
  const valorExtenso = currencyCentsToPortugueseWords(params.mediaMensalBrutaCentavos);
  const textoPrincipal =
    `Eu, ${params.user.nome}, inscrito(a) no CPF sob o nº ${cpfDoc}, devidamente credenciado(a) junto ao ` +
    `Departamento Estadual de Trânsito (DETRAN/${params.ufDetran || 'MG'}) sob o registro nº ${params.registroDetran || 'em regularização'}, ` +
    `DECLARO, para os devidos fins${params.finalidade ? ` (${params.finalidade})` : ' de comprovação de atividade profissional e rendimentos'}, ` +
    `que exerço regularmente a atividade de INSTRUTOR(A) DE TRÂNSITO AUTÔNOMO(A), ministrando aulas práticas de direção veicular ` +
    `na(s) categoria(s) CNH ${params.categoriasHabilitadas || 'B'}, constituindo esta atividade a minha PRINCIPAL FONTE DE RENDA.\n\n` +
    `Declaro ainda que o meu ganho médio mensal bruto apurado pelos recebimentos de aulas práticas é de ` +
    `${valorBrutoFmt} (${valorExtenso}), conforme histórico operacional consolidado na tabela abaixo.${
      params.observacoes ? `\n\nObservações complementares: ${params.observacoes}` : ''
    }`;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(textoPrincipal, contentWidth);
  doc.text(lines, margin, y);
  y += lines.length * 5 + 6;

  // Destaque do ganho médio mensal bruto
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  doc.text(`GANHO MÉDIO MENSAL BRUTO APURADO: ${valorBrutoFmt}`, margin + 4, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Por extenso: ${valorExtenso}`, margin + 4, y + 12.5);
  y += 22;

  if (params.mesesApurados.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Mês de Referência', 'Receita Bruta Apurada (R$)']],
      body: params.mesesApurados.map((m) => [m.label, formatCurrencyBRL(m.brutoCentavos)]),
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    });
    y = ((doc as any).lastAutoTable?.finalY || y + 30) + 10;
  }

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  const notaLegal =
    'Declaração firmada sob as penas da Lei nº 7.115/1983 e do art. 299 do Código Penal Brasileiro. Para fins bancários ou fiscais que exijam DECORE formal, apresente este demonstrativo acompanhado do Livro-Caixa/Carnê-Leão ao seu contador habilitado (CRC).';
  const notaLines = doc.splitTextToSize(notaLegal, contentWidth);
  doc.text(notaLines, margin, y);
  y += notaLines.length * 4 + 10;

  const cityUf = `${params.user.cidade || params.org.cidade || 'Brasil'}/${params.user.estado || params.org.estado || 'BR'}`;
  const todayBR = formatDateBR(new Date().toISOString().slice(0, 10));
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${cityUf}, ${todayBR}.`, margin, y);
  y += 14;

  if (params.user.assinaturaUrl && params.user.assinaturaUrl.startsWith('data:image/')) {
    try {
      const fmt = params.user.assinaturaUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(params.user.assinaturaUrl, fmt, pageWidth / 2 - 28, y - 12, 56, 16);
      y += 6;
    } catch {
      // ignora assinatura inválida
    }
  }

  doc.setDrawColor(51, 65, 85);
  doc.line(pageWidth / 2 - 48, y, pageWidth / 2 + 48, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(params.user.nome, pageWidth / 2, y + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Instrutor de Trânsito Autônomo · DETRAN/${params.ufDetran || 'MG'} ${params.registroDetran || ''} · CNH ${params.categoriasHabilitadas || 'B'}`,
    pageWidth / 2,
    y + 9.5,
    { align: 'center' }
  );

  return doc;
}

export function downloadAutonomousWorkDeclarationPdf(params: AutonomousDeclarationParams): void {
  const doc = generateAutonomousWorkDeclarationPdf(params);
  doc.save(`Declaracao_Trabalho_Autonomo_${params.user.nome.replace(/\s+/g, '_')}.pdf`);
}

// ─── Kit Contador PDF + 3 Extratos CSV ──────────────────────────────────────

export function generatePersonalAccountantKitPdf(summary: AnnualIrpf2026Summary, user: User): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`KIT CONTADOR IRPF ${summary.ano} — AUTÔNOMO + VIDA PESSOAL & PATRIMÔNIO`, margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Contribuinte: ${user.nome} | CPF: ${user.cpfMascarado || user.cpfCompleto || '-'} | ${summary.obrigatoriedade.atoNormativoEntrega}`,
    margin,
    18
  );

  autoTable(doc, {
    startY: 30,
    margin: { left: margin, right: margin },
    head: [['Quadro Resumo Anual', 'Valor Apurado (R$)']],
    body: [
      ['1. Receita Bruta das Aulas (Autônomo)', formatCurrencyBRL(summary.autonomo.receitaBrutaAnualCentavos)],
      ['2. Despesas Livro-Caixa da Atividade', formatCurrencyBRL(summary.autonomo.despesasLivroCaixaCentavos)],
      ['3. Rendimento Líquido Autônomo', formatCurrencyBRL(summary.autonomo.rendimentoLiquidoAutonomoCentavos)],
      ['4. Outras Rendas Pessoais Tributáveis', formatCurrencyBRL(summary.pessoal.rendasTributaveisCentavos)],
      ['5. Rendas Isentas / Exclusivas + Proventos', formatCurrencyBRL(summary.pessoal.rendasIsentasCentavos + summary.pessoal.rendasExclusivasFonteCentavos + summary.patrimonio.proventosIsentosCentavos)],
      ['6. Deduções Legais (Saúde + Instrução + INSS + Dependentes + PGBL)', formatCurrencyBRL(summary.consolidado.modeloCompleto.deducoesTotaisCentavos)],
      ['7. Imposto Estimado — Modelo Completo (Lei 15.270/2025)', formatCurrencyBRL(summary.consolidado.modeloCompleto.impostoFinalCentavos)],
      ['8. Imposto Estimado — Modelo Simplificado (Lei 15.270/2025)', formatCurrencyBRL(summary.consolidado.modeloSimplificado.impostoFinalCentavos)],
      ['9. Patrimônio Total Declarado (31/12)', formatCurrencyBRL(summary.patrimonio.saldoAtualCentavos)],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 64, 175], textColor: 255 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  const yAfterSummary = ((doc as any).lastAutoTable?.finalY || 110) + 8;
  autoTable(doc, {
    startY: yAfterSummary,
    margin: { left: margin, right: margin },
    head: [['Critério RFB (Obrigatoriedade)', 'Apurado', 'Limite / Regra', 'Status']],
    body: summary.obrigatoriedade.criterios.map((c) => [
      c.titulo,
      c.id === 'GANHO_CAPITAL' ? (c.status === 'OBRIGATORIO' ? 'Sim' : 'Não') : formatCurrencyBRL(c.valorApuradoCentavos),
      c.limiteTexto || (c.limiteLegalCentavos > 0 ? formatCurrencyBRL(c.limiteLegalCentavos) : '—'),
      c.status === 'NAO_VALIDADO' ? 'Regra de entrega ainda não validada' : c.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
  });

  if (summary.assetsList.length > 0) {
    const yAfterCrit = ((doc as any).lastAutoTable?.finalY || 175) + 8;
    autoTable(doc, {
      startY: yAfterCrit,
      margin: { left: margin, right: margin },
      head: [['Bem / Aplicação', 'Grupo/Cód RFB', 'Instituição / CNPJ', 'Saldo 31/12 Anterior', 'Saldo Atual']],
      body: summary.assetsList.map((a) => [
        a.nome,
        `${a.grupoRfb || '04'}/${a.codigoRfb || '02'}`,
        `${a.instituicaoNome || '-'} ${a.instituicaoCnpj || ''}`.trim(),
        formatCurrencyBRL(a.saldo3112AnteriorCentavos),
        formatCurrencyBRL(a.valorAtualCentavos),
      ]),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    });
  }

  return doc;
}

export function downloadPersonalAccountantKitPdf(summary: AnnualIrpf2026Summary, user: User): void {
  const doc = generatePersonalAccountantKitPdf(summary, user);
  doc.save(`Kit_Contador_IRPF_${summary.ano}_${user.nome.replace(/\s+/g, '_')}.pdf`);
}

export function buildPersonalIrpfCsvFiles(summary: AnnualIrpf2026Summary): {
  carneLeaoCsv: string;
  pagamentosDedutiveisCsv: string;
  bensDireitosCsv: string;
  obrigatoriedadeRfbCsv: string;
} {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const carneLeaoRows = [
    ['Tipo', 'Data', 'Descricao', 'Classificacao_IRPF', 'Origem_CPF_CNPJ', 'Valor_BRL', 'Norma_Obrigatoriedade_Ano'],
    ...summary.incomesList.map((i) => [
      'RENDA_PESSOAL',
      i.dataRecebimento,
      i.titulo,
      i.classificacaoIrpf,
      i.origemCpfCnpj || '',
      (i.valorCentavos / 100).toFixed(2),
      summary.obrigatoriedade.atoNormativoEntrega,
    ]),
  ];

  const dedutiveisRows = [
    ['Data', 'Descricao', 'Categoria', 'Dedutibilidade_IRPF', 'Prestador_Nome', 'Prestador_CPF_CNPJ', 'Valor_BRL'],
    ...summary.expensesList.map((e) => [
      e.dataPagamento || e.dataVencimento,
      e.descricao,
      e.categoria,
      e.dedutivelIrpf,
      e.beneficiarioNome || '',
      e.beneficiarioCpfCnpj || '',
      (e.valorCentavos / 100).toFixed(2),
    ]),
  ];

  const bensRows = [
    ['Nome_Ativo', 'Classe', 'Grupo_RFB', 'Codigo_RFB', 'Instituicao', 'CNPJ', 'Custo_Aquisicao_BRL', 'Saldo_31_12_Anterior_BRL', 'Saldo_Atual_BRL', 'Proventos_Ano_BRL'],
    ...summary.assetsList.map((a) => [
      a.nome,
      a.classe,
      a.grupoRfb || '04',
      a.codigoRfb || '02',
      a.instituicaoNome || '',
      a.instituicaoCnpj || '',
      (a.custoAquisicaoCentavos / 100).toFixed(2),
      (a.saldo3112AnteriorCentavos / 100).toFixed(2),
      (a.valorAtualCentavos / 100).toFixed(2),
      ((a.proventosAnoCentavos || 0) / 100).toFixed(2),
    ]),
  ];

  const obrigatoriedadeRows = [
    ['Ano_Calendario', 'Regra_Validada', 'Ato_Normativo', 'Criterio', 'Apurado_BRL', 'Limite_Ou_Regra', 'Status', 'Orientacao'],
    ...summary.obrigatoriedade.criterios.map((c) => [
      String(summary.ano),
      summary.obrigatoriedade.regraEntregaValidada ? 'SIM' : 'NAO',
      summary.obrigatoriedade.atoNormativoEntrega,
      c.titulo,
      (c.valorApuradoCentavos / 100).toFixed(2),
      c.limiteTexto || (c.limiteLegalCentavos > 0 ? (c.limiteLegalCentavos / 100).toFixed(2) : '-'),
      c.status === 'NAO_VALIDADO' ? 'Regra de entrega ainda não validada' : c.status,
      c.orientacaoContador,
    ]),
  ];

  const toCsv = (rows: unknown[][]) => '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\n');
  return {
    carneLeaoCsv: toCsv(carneLeaoRows),
    pagamentosDedutiveisCsv: toCsv(dedutiveisRows),
    bensDireitosCsv: toCsv(bensRows),
    obrigatoriedadeRfbCsv: toCsv(obrigatoriedadeRows),
  };
}

export interface PromotionalPlanOfferEvaluation {
  planoBase: 'AVANCADO';
  incluiGestaoPessoal: boolean;
  grupoOferta: string;
  mesCobranca: number;
  valorMensalCentavos: number;
  emPeriodoPromocional: boolean;
}

/**
 * Avalia cronograma de oferta promocional em homologação (12 primeiros meses R$ 19,90;
 * a partir do 13º mês retorna ao valor padrão de R$ 39,90 do plano Avançado).
 */
export function evaluatePromotionalPlanSchedule(params: {
  mesCobranca: number;
  valorPromocionalCentavos?: number;
  valorPadraoCentavos?: number;
  mesesPromocionais?: number;
  grupoOferta?: string;
}): PromotionalPlanOfferEvaluation {
  const mes = Math.max(1, Math.round(params.mesCobranca));
  const promoMonths = Math.max(1, params.mesesPromocionais ?? 12);
  const promoVal = params.valorPromocionalCentavos ?? 1990;
  const standardVal = params.valorPadraoCentavos ?? 3990;
  const emPeriodoPromocional = mes <= promoMonths;
  return {
    planoBase: 'AVANCADO',
    incluiGestaoPessoal: true,
    grupoOferta: params.grupoOferta || 'OFERTA_AVANCADO_PESSOAL_12M',
    mesCobranca: mes,
    valorMensalCentavos: emPeriodoPromocional ? promoVal : standardVal,
    emPeriodoPromocional,
  };
}

export function downloadPersonalIrpfCsv(
  type: 'carneLeaoCsv' | 'pagamentosDedutiveisCsv' | 'bensDireitosCsv',
  summary: AnnualIrpf2026Summary
): void {
  const files = buildPersonalIrpfCsvFiles(summary);
  const blob = new Blob([files[type]], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IRPF_${summary.ano}_${type}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
