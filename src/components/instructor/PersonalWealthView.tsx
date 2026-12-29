import React, { useEffect, useMemo, useState } from 'react';
import { MinhasGuiasGpsView } from '../../previdencia/MinhasGuiasGpsView';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
  Trash2
} from 'lucide-react';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { formatCurrencyBRL, formatDateBR } from '../../lib/validation';
import {
  calculateAnnualIrpf2026Summary,
  computeGrossMonthlyIncomeSummary,
  computeInstructorNetBridge,
  currencyCentsToPortugueseWords,
  downloadAutonomousWorkDeclarationPdf,
  downloadPersonalAccountantKitPdf,
  downloadPersonalIrpfCsv,
  personalWealthStore,
  simulatePersonalInvestments,
} from '../../lib/personalWealthEngine';
import type {
  Organization,
  PersonalAssetClass,
  PersonalExpense,
  PersonalExpenseDeductionType,
  PersonalIncome,
  PersonalIncomeIrpfClass,
  PersonalPortfolioAsset,
  PersonalTaxDependent,
  User,
} from '../../types';

interface PersonalWealthViewProps {
  currentOrg: Organization;
  currentUser: User;
}

type SubTab = 'OVERVIEW' | 'CASHFLOW' | 'PORTFOLIO' | 'IRPF_2026' | 'DECLARATION' | 'GPS';

const INCOME_CATEGORIES = [
  'Repasse Líquido das Aulas',
  'Aluguel / Imóvel',
  'Renda Extra / Serviços',
  'Dividendos / FIIs',
  'Rendimento Renda Fixa',
  'Outros Rendimentos',
];

const EXPENSE_CATEGORIES = [
  'Moradia / Aluguel / Condomínio',
  'Alimentação & Supermercado',
  'Saúde / Plano / Consultas',
  'Educação / Cursos / Escola',
  'Transporte Pessoal',
  'Família & Dependentes',
  'Cartão de Crédito Pessoal',
  'Previdência / PGBL / INSS',
  'Lazer & Viagens',
  'Outras Despesas Pessoais',
];

const ASSET_CLASS_LABELS: Record<PersonalAssetClass, string> = {
  RESERVA_LIQUIDEZ: 'Reserva / CDB Liquidez Diária',
  RENDA_FIXA: 'Renda Fixa (CDB / RDB)',
  LCI_LCA_ISENTO: 'LCI / LCA (Isento IR PF)',
  TESOURO_DIRETO: 'Tesouro Direto (Selic / IPCA+)',
  ACOES_BR: 'Ações (Bolsa B3)',
  FIIS: 'Fundos Imobiliários (FIIs)',
  PREVIDENCIA_PGBL: 'Previdência PGBL (Dedutível)',
  PREVIDENCIA_VGBL: 'Previdência VGBL',
  IMOVEL_VEICULO_BEM: 'Imóvel / Veículo / Bem Físico',
};

export const PersonalWealthView: React.FC<PersonalWealthViewProps> = ({
  currentOrg,
  currentUser,
}) => {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [activeTab, setActiveTab] = useState<SubTab>('OVERVIEW');
  const [version, setVersion] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filtros e paginação de Rendas/Despesas Pessoais
  const [cashSearch, setCashSearch] = useState<string>('');
  const [incomePage, setIncomePage] = useState<number>(1);
  const [incomePageSize, setIncomePageSize] = useState<number>(10);
  const [expensePage, setExpensePage] = useState<number>(1);
  const [expensePageSize, setExpensePageSize] = useState<number>(10);

  // Modais CRUD
  const [incomeModal, setIncomeModal] = useState<{ open: boolean; editing: PersonalIncome | null }>({ open: false, editing: null });
  const [incomeForm, setIncomeForm] = useState({
    titulo: '',
    categoria: 'Renda Extra / Serviços',
    classificacaoIrpf: 'TRIBUTAVEL' as PersonalIncomeIrpfClass,
    origemNome: '',
    origemCpfCnpj: '',
    valorReais: '',
    dataRecebimento: now.toISOString().slice(0, 10),
    recorrente: false,
    observacoes: '',
  });

  const [expenseModal, setExpenseModal] = useState<{ open: boolean; editing: PersonalExpense | null }>({ open: false, editing: null });
  const [expenseForm, setExpenseForm] = useState({
    descricao: '',
    categoria: 'Moradia / Aluguel / Condomínio',
    natureza: 'VARIAVEL' as 'FIXA' | 'VARIAVEL' | 'PATRIMONIAL',
    dedutivelIrpf: 'NAO_DEDUTIVEL' as PersonalExpenseDeductionType,
    beneficiarioNome: '',
    beneficiarioCpfCnpj: '',
    valorReais: '',
    dataVencimento: now.toISOString().slice(0, 10),
    status: 'PAGA' as 'PAGA' | 'PENDENTE',
    formaPagamento: 'PIX',
    recorrente: false,
  });

  const [assetModal, setAssetModal] = useState<{ open: boolean; editing: PersonalPortfolioAsset | null }>({ open: false, editing: null });
  const [assetForm, setAssetForm] = useState({
    nome: '',
    classe: 'RESERVA_LIQUIDEZ' as PersonalAssetClass,
    horizonte: 'CURTO_PRAZO' as 'CURTO_PRAZO' | 'MEDIO_PRAZO' | 'LONGO_PRAZO',
    instituicaoNome: '',
    instituicaoCnpj: '',
    codigoAtivo: '',
    grupoRfb: '04',
    codigoRfb: '02',
    custoReais: '',
    saldoAnteriorReais: '',
    valorAtualReais: '',
    aporteMensalReais: '',
    taxaAnual: '11.0',
    proventosAnoReais: '',
    vendasAnoReais: '',
    vendasMesAcima20k: false,
  });

  // Simulador de aplicações
  const [simForm, setSimForm] = useState({
    valorInicialReais: '2000',
    aporteMensalReais: '600',
    taxaAnual: '11.5',
    prazoMeses: '24' as number | string,
    classe: 'RENDA_FIXA' as PersonalAssetClass,
  });

  // Dependentes (IRPF)
  const [depForm, setDepForm] = useState({
    nome: '',
    cpf: '',
    dataNascimento: '2015-01-01',
    relacao: 'FILHO_ENTEADO' as PersonalTaxDependent['relacao'],
  });

  // Declaração de Trabalho Autônomo
  const [declMonthsCount, setDeclMonthsCount] = useState<number>(6);
  const [declDetran, setDeclDetran] = useState<string>(currentUser.registroDetran || '');
  const [declUf, setDeclUf] = useState<string>(currentUser.estado || currentOrg.estado || 'MG');
  const [declCats, setDeclCats] = useState<string>('B');
  const [declFinalidade, setDeclFinalidade] = useState<string>('Comprovação de renda e atividade profissional autônoma');
  const [declObs, setDeclObs] = useState<string>('');
  const [declOverrideReais, setDeclOverrideReais] = useState<string>('');
  const [declMobileTab, setDeclMobileTab] = useState<'FORM' | 'PREVIEW'>('FORM');

  useEscapeKey(() => setIncomeModal({ open: false, editing: null }), incomeModal.open);
  useEscapeKey(() => setExpenseModal({ open: false, editing: null }), expenseModal.open);
  useEscapeKey(() => setAssetModal({ open: false, editing: null }), assetModal.open);

  useEffect(() => {
    void personalWealthStore.syncFromCloud(currentUser.id).then(() => setVersion((v) => v + 1));
  }, [currentUser.id]);

  const taxProfile = useMemo(
    () => personalWealthStore.getTaxProfile(currentUser.id, currentOrg.id, selectedYear, currentUser),
    [currentUser, currentOrg.id, selectedYear, version]
  );

  useEffect(() => {
    if (taxProfile.registroDetran && !declDetran) setDeclDetran(taxProfile.registroDetran);
    if (taxProfile.categoriasCnhHabilitadas) setDeclCats(taxProfile.categoriasCnhHabilitadas);
  }, [taxProfile.registroDetran, taxProfile.categoriasCnhHabilitadas]);

  const bridge = useMemo(
    () =>
      computeInstructorNetBridge(
        currentOrg.id,
        currentUser,
        selectedYear,
        selectedMonth,
        taxProfile.aliquotaInssSugerida || 11
      ),
    [currentOrg.id, currentUser, selectedYear, selectedMonth, taxProfile.aliquotaInssSugerida, version]
  );

  const annualSummary = useMemo(
    () => calculateAnnualIrpf2026Summary(currentOrg.id, currentUser, selectedYear),
    [currentOrg.id, currentUser, selectedYear, version]
  );

  const grossSummary = useMemo(
    () => computeGrossMonthlyIncomeSummary(currentOrg.id, currentUser, declMonthsCount),
    [currentOrg.id, currentUser, declMonthsCount, version]
  );

  const effectiveMediaBrutaCentavos = useMemo(() => {
    const manual = Math.round(parseFloat(declOverrideReais.replace(',', '.') || '0') * 100);
    return Number.isFinite(manual) && manual > 0 ? manual : grossSummary.mediaMensalBrutaCentavos;
  }, [declOverrideReais, grossSummary.mediaMensalBrutaCentavos]);

  const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const monthIncomes = useMemo(
    () =>
      personalWealthStore
        .getIncomes(currentUser.id)
        .filter((i) => (i.dataRecebimento || '').startsWith(monthPrefix)),
    [currentUser.id, monthPrefix, version]
  );
  const monthExpenses = useMemo(
    () =>
      personalWealthStore
        .getExpenses(currentUser.id)
        .filter((e) => (e.dataPagamento || e.dataVencimento || '').startsWith(monthPrefix)),
    [currentUser.id, monthPrefix, version]
  );

  const totalMonthIncomesCentavos = monthIncomes.reduce((acc, i) => acc + i.valorCentavos, 0);
  const totalMonthExpensesPaidCentavos = monthExpenses
    .filter((e) => e.status === 'PAGA')
    .reduce((acc, e) => acc + e.valorCentavos, 0);
  const totalMonthExpensesAllCentavos = monthExpenses.reduce((acc, e) => acc + e.valorCentavos, 0);
  const baseMensalPessoal = totalMonthIncomesCentavos > 0 ? totalMonthIncomesCentavos : bridge.liquidoDisponivelPessoalCentavos;
  const sobraMensalPessoalCentavos = baseMensalPessoal - totalMonthExpensesAllCentavos;

  const filteredIncomes = useMemo(() => {
    const term = cashSearch.trim().toLowerCase();
    return annualSummary.incomesList.filter(
      (i) => !term || i.titulo.toLowerCase().includes(term) || i.categoria.toLowerCase().includes(term)
    );
  }, [annualSummary.incomesList, cashSearch]);

  const filteredExpenses = useMemo(() => {
    const term = cashSearch.trim().toLowerCase();
    return annualSummary.expensesList.filter(
      (e) =>
        !term ||
        e.descricao.toLowerCase().includes(term) ||
        e.categoria.toLowerCase().includes(term) ||
        (e.beneficiarioNome || '').toLowerCase().includes(term)
    );
  }, [annualSummary.expensesList, cashSearch]);

  const { pageItems: pagedIncomes, safePage: safeIncPage } = paginateList(filteredIncomes, incomePage, incomePageSize);
  const { pageItems: pagedExpenses, safePage: safeExpPage } = paginateList(filteredExpenses, expensePage, expensePageSize);

  const simResult = useMemo(
    () =>
      simulatePersonalInvestments({
        valorInicialCentavos: Math.round((parseFloat(simForm.valorInicialReais.replace(',', '.')) || 0) * 100),
        aporteMensalCentavos: Math.round((parseFloat(simForm.aporteMensalReais.replace(',', '.')) || 0) * 100),
        taxaAnualPercent: parseFloat(simForm.taxaAnual.replace(',', '.')) || 0,
        prazoMeses: Number(simForm.prazoMeses) || 12,
        classe: simForm.classe,
      }),
    [simForm]
  );

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleTransferNetFromLessons = async () => {
    if (bridge.liquidoDisponivelPessoalCentavos <= 0) {
      notify('Não há saldo líquido positivo apurado nas aulas deste mês para transferir.', 'error');
      return;
    }
    const existing = monthIncomes.find(
      (i) => i.classificacaoIrpf === 'REPASSE_AULAS' && i.id === `pinc_repasse_${currentUser.id}_${monthPrefix}`
    );
    await personalWealthStore.saveIncome({
      id: existing?.id || `pinc_repasse_${currentUser.id}_${monthPrefix}`,
      organizacaoId: currentOrg.id,
      usuarioId: currentUser.id,
      titulo: `Líquido das Aulas (${String(selectedMonth).padStart(2, '0')}/${selectedYear})`,
      categoria: 'Repasse Líquido das Aulas',
      classificacaoIrpf: 'REPASSE_AULAS',
      origemNome: currentOrg.nome,
      valorCentavos: bridge.liquidoDisponivelPessoalCentavos,
      dataRecebimento: `${monthPrefix}-28`,
      observacoes: 'Repasse automático apurado após despesas operacionais e provisão INSS/Carnê-Leão.',
      criadoEm: existing?.criadoEm || new Date().toISOString(),
    });
    setVersion((v) => v + 1);
    notify(`Líquido de ${formatCurrencyBRL(bridge.liquidoDisponivelPessoalCentavos)} lançado no orçamento pessoal (sem bitributar no IRPF)!`);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const valorCentavos = Math.round(parseFloat(incomeForm.valorReais.replace(',', '.') || '0') * 100);
    if (!incomeForm.titulo.trim() || !Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
      notify('Informe título e valor válido para o rendimento.', 'error');
      return;
    }
    await personalWealthStore.saveIncome({
      id: incomeModal.editing?.id || `pinc_${Date.now()}`,
      organizacaoId: currentOrg.id,
      usuarioId: currentUser.id,
      titulo: incomeForm.titulo.trim(),
      categoria: incomeForm.categoria,
      classificacaoIrpf: incomeForm.classificacaoIrpf,
      origemNome: incomeForm.origemNome.trim() || undefined,
      origemCpfCnpj: incomeForm.origemCpfCnpj.trim() || undefined,
      valorCentavos,
      dataRecebimento: incomeForm.dataRecebimento,
      recorrente: incomeForm.recorrente,
      observacoes: incomeForm.observacoes.trim() || undefined,
      criadoEm: incomeModal.editing?.criadoEm || new Date().toISOString(),
    });
    setIncomeModal({ open: false, editing: null });
    setVersion((v) => v + 1);
    notify('Rendimento pessoal salvo com sucesso.');
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const valorCentavos = Math.round(parseFloat(expenseForm.valorReais.replace(',', '.') || '0') * 100);
    if (!expenseForm.descricao.trim() || !Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
      notify('Informe descrição e valor válido para a despesa pessoal.', 'error');
      return;
    }
    await personalWealthStore.saveExpense({
      id: expenseModal.editing?.id || `pexp_${Date.now()}`,
      organizacaoId: currentOrg.id,
      usuarioId: currentUser.id,
      descricao: expenseForm.descricao.trim(),
      categoria: expenseForm.categoria,
      natureza: expenseForm.natureza,
      dedutivelIrpf: expenseForm.dedutivelIrpf,
      beneficiarioNome: expenseForm.beneficiarioNome.trim() || undefined,
      beneficiarioCpfCnpj: expenseForm.beneficiarioCpfCnpj.trim() || undefined,
      valorCentavos,
      dataVencimento: expenseForm.dataVencimento,
      dataPagamento: expenseForm.status === 'PAGA' ? expenseForm.dataVencimento : undefined,
      status: expenseForm.status,
      formaPagamento: expenseForm.formaPagamento,
      recorrente: expenseForm.recorrente,
      criadoEm: expenseModal.editing?.criadoEm || new Date().toISOString(),
    });
    setExpenseModal({ open: false, editing: null });
    setVersion((v) => v + 1);
    notify('Despesa pessoal salva com sucesso.');
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const valorAtualCentavos = Math.round(parseFloat(assetForm.valorAtualReais.replace(',', '.') || '0') * 100);
    if (!assetForm.nome.trim() || !Number.isSafeInteger(valorAtualCentavos) || valorAtualCentavos < 0) {
      notify('Informe nome e valor atual válido para o ativo/aplicação.', 'error');
      return;
    }
    await personalWealthStore.saveAsset({
      id: assetModal.editing?.id || `pass_${Date.now()}`,
      organizacaoId: currentOrg.id,
      usuarioId: currentUser.id,
      nome: assetForm.nome.trim(),
      classe: assetForm.classe,
      horizonte: assetForm.horizonte,
      instituicaoNome: assetForm.instituicaoNome.trim() || undefined,
      instituicaoCnpj: assetForm.instituicaoCnpj.trim() || undefined,
      codigoAtivo: assetForm.codigoAtivo.trim() || undefined,
      grupoRfb: assetForm.grupoRfb.trim() || '04',
      codigoRfb: assetForm.codigoRfb.trim() || '02',
      custoAquisicaoCentavos: Math.round(parseFloat(assetForm.custoReais.replace(',', '.') || '0') * 100) || valorAtualCentavos,
      saldo3112AnteriorCentavos: Math.round(parseFloat(assetForm.saldoAnteriorReais.replace(',', '.') || '0') * 100),
      valorAtualCentavos,
      aporteMensalPlanejadoCentavos: Math.round(parseFloat(assetForm.aporteMensalReais.replace(',', '.') || '0') * 100),
      taxaAnualEstimada: parseFloat(assetForm.taxaAnual.replace(',', '.')) || 11,
      proventosAnoCentavos: Math.round(parseFloat(assetForm.proventosAnoReais.replace(',', '.') || '0') * 100),
      vendasAnoCentavos: Math.round(parseFloat(assetForm.vendasAnoReais.replace(',', '.') || '0') * 100),
      vendasMesAcima20k: assetForm.vendasMesAcima20k,
      criadoEm: assetModal.editing?.criadoEm || new Date().toISOString(),
    });
    setAssetModal({ open: false, editing: null });
    setVersion((v) => v + 1);
    notify('Aplicação / bem patrimonial salvo com sucesso.');
  };

  const monthsReserva =
    totalMonthExpensesAllCentavos > 0
      ? (annualSummary.patrimonio.saldoAtualCentavos / totalMonthExpensesAllCentavos).toFixed(1)
      : '—';

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-5 shadow-md border border-slate-700/60">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-black tracking-tight">
                  Gestão Pessoal, Patrimônio & IRPF {selectedYear}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Tabelas Isoladas · Lei 15.270/2025
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Separe seu salário líquido das aulas, organize despesas pessoais, simule aplicações e gere documentos para a Receita Federal e comprovação de renda.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Mês de referência"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {new Date(2026, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              aria-label="Ano-calendário"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white cursor-pointer"
            >
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  Ano {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-abas */}
        <div className="mt-4 pt-3 border-t border-slate-700/70 flex flex-wrap gap-1.5">
          {[
            { id: 'OVERVIEW' as SubTab, label: 'Visão Geral & Líquido', icon: TrendingUp },
            { id: 'CASHFLOW' as SubTab, label: 'Rendas & Despesas Pessoais', icon: Wallet },
            { id: 'PORTFOLIO' as SubTab, label: 'Patrimônio & Aplicações', icon: PiggyBank },
            { id: 'IRPF_2026' as SubTab, label: 'IRPF 2026 & Kit Contador', icon: Calculator },
            { id: 'GPS' as SubTab, label: 'Minhas Guias GPS', icon: Briefcase },
            { id: 'DECLARATION' as SubTab, label: 'Declaração de Autônomo (PDF)', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-0.5 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ABA 1: VISÃO GERAL & PONTE DO LÍQUIDO */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  Ponte do Líquido Real das Aulas ({String(selectedMonth).padStart(2, '0')}/{selectedYear})
                </h2>
                <p className="text-xs text-slate-500">
                  Quanto você recebeu nas aulas menos custos do veículo e provisão fiscal — o valor seguro para usar na vida pessoal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleTransferNetFromLessons()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Transferir Líquido p/ Orçamento Pessoal</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">1. Receita Bruta Aulas</span>
                <p className="text-lg font-black text-slate-900 font-mono mt-1">
                  {formatCurrencyBRL(bridge.receitaBrutaAulasCentavos)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                <span className="text-[11px] font-bold uppercase text-rose-700">2. Despesas das Aulas (Pagas)</span>
                <p className="text-lg font-black text-rose-800 font-mono mt-1">
                  - {formatCurrencyBRL(bridge.despesasOperacionaisPagasCentavos)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200">
                <span className="text-[11px] font-bold uppercase text-amber-800">3. Provisão INSS + IRPF Mês</span>
                <p className="text-lg font-black text-amber-900 font-mono mt-1">
                  - {formatCurrencyBRL(bridge.provisaoInssCentavos + bridge.provisaoCarneLeaoCentavos)}
                </p>
                <span className="text-[10px] text-amber-700 block mt-0.5">{bridge.faixaIrpf}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300">
                <span className="text-[11px] font-bold uppercase text-emerald-800">4. Líquido Livre p/ Vida Pessoal</span>
                <p className="text-xl font-black text-emerald-700 font-mono mt-1">
                  {formatCurrencyBRL(bridge.liquidoDisponivelPessoalCentavos)}
                </p>
              </div>
            </div>
          </div>

          {/* Resumo Vida Pessoal + Patrimônio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Base Mensal Pessoal</span>
              <p className="text-lg font-black text-slate-900 font-mono mt-1">{formatCurrencyBRL(baseMensalPessoal)}</p>
              <span className="text-[11px] text-slate-500">
                {totalMonthIncomesCentavos > 0 ? 'Rendas lançadas no mês' : 'Usando líquido estimado das aulas'}
              </span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Despesas Pessoais (Mês)</span>
              <p className="text-lg font-black text-rose-700 font-mono mt-1">{formatCurrencyBRL(totalMonthExpensesAllCentavos)}</p>
              <span className="text-[11px] text-slate-500">Pagas: {formatCurrencyBRL(totalMonthExpensesPaidCentavos)}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Sobra / Capacidade de Aporte</span>
              <p className={`text-lg font-black font-mono mt-1 ${sobraMensalPessoalCentavos >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatCurrencyBRL(sobraMensalPessoalCentavos)}
              </p>
              <span className="text-[11px] text-slate-500">Meta sugerida 20%: {formatCurrencyBRL(Math.round(baseMensalPessoal * 0.2))}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Patrimônio & Reserva</span>
              <p className="text-lg font-black text-indigo-700 font-mono mt-1">{formatCurrencyBRL(annualSummary.patrimonio.saldoAtualCentavos)}</p>
              <span className="text-[11px] text-slate-500">Cobertura estimada: {monthsReserva} mês(es)</span>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: RENDAS & DESPESAS PESSOAIS */}
      {activeTab === 'CASHFLOW' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                aria-label="Buscar rendas ou despesas pessoais"
                type="text"
                placeholder="Buscar lançamento pessoal por nome, categoria ou CPF/CNPJ..."
                value={cashSearch}
                onChange={(e) => {
                  setCashSearch(e.target.value);
                  setIncomePage(1);
                  setExpensePage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIncomeForm({
                    titulo: '',
                    categoria: 'Renda Extra / Serviços',
                    classificacaoIrpf: 'TRIBUTAVEL',
                    origemNome: '',
                    origemCpfCnpj: '',
                    valorReais: '',
                    dataRecebimento: `${monthPrefix}-15`,
                    recorrente: false,
                    observacoes: '',
                  });
                  setIncomeModal({ open: true, editing: null });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Renda Pessoal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpenseForm({
                    descricao: '',
                    categoria: 'Moradia / Aluguel / Condomínio',
                    natureza: 'VARIAVEL',
                    dedutivelIrpf: 'NAO_DEDUTIVEL',
                    beneficiarioNome: '',
                    beneficiarioCpfCnpj: '',
                    valorReais: '',
                    dataVencimento: `${monthPrefix}-15`,
                    status: 'PAGA',
                    formaPagamento: 'PIX',
                    recorrente: false,
                  });
                  setExpenseModal({ open: true, editing: null });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Despesa Pessoal</span>
              </button>
            </div>
          </div>

          {/* Tabela Rendas */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-emerald-50/70 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase text-emerald-900">Rendimentos Pessoais ({filteredIncomes.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Data</th>
                    <th className="py-2.5 px-3">Descrição</th>
                    <th className="py-2.5 px-3">Classificação IRPF</th>
                    <th className="py-2.5 px-3 text-right">Valor</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedIncomes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        Nenhum rendimento pessoal cadastrado para {selectedYear}.
                      </td>
                    </tr>
                  ) : (
                    pagedIncomes.map((inc) => (
                      <tr key={inc.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">{formatDateBR(inc.dataRecebimento)}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 block">{inc.titulo}</span>
                          <span className="text-[11px] text-slate-500">{inc.categoria}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            {inc.classificacaoIrpf}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                          {formatCurrencyBRL(inc.valorCentavos)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setIncomeForm({
                                titulo: inc.titulo,
                                categoria: inc.categoria,
                                classificacaoIrpf: inc.classificacaoIrpf,
                                origemNome: inc.origemNome || '',
                                origemCpfCnpj: inc.origemCpfCnpj || '',
                                valorReais: (inc.valorCentavos / 100).toFixed(2),
                                dataRecebimento: inc.dataRecebimento,
                                recorrente: Boolean(inc.recorrente),
                                observacoes: inc.observacoes || '',
                              });
                              setIncomeModal({ open: true, editing: inc });
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 cursor-pointer"
                            title="Editar rendimento"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Excluir rendimento "${inc.titulo}"?`)) return;
                              await personalWealthStore.deleteIncome(inc.id);
                              setVersion((v) => v + 1);
                            }}
                            className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                            title="Excluir rendimento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {filteredIncomes.length > 0 && (
              <div className="p-3 border-t border-slate-100">
                <ListPaginationBar
                  totalItems={filteredIncomes.length}
                  currentPage={safeIncPage}
                  pageSize={incomePageSize}
                  onPageChange={setIncomePage}
                  onPageSizeChange={(n) => {
                    setIncomePageSize(n);
                    setIncomePage(1);
                  }}
                />
              </div>
            )}
          </div>

          {/* Tabela Despesas */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-rose-50/70 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase text-rose-900">Despesas Pessoais & Pagamentos ({filteredExpenses.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Data</th>
                    <th className="py-2.5 px-3">Descrição</th>
                    <th className="py-2.5 px-3">IRPF</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Valor</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Nenhuma despesa pessoal lançada para {selectedYear}.
                      </td>
                    </tr>
                  ) : (
                    pagedExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          {formatDateBR(exp.dataPagamento || exp.dataVencimento)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 block">{exp.descricao}</span>
                          <span className="text-[11px] text-slate-500">
                            {exp.categoria}
                            {exp.beneficiarioCpfCnpj ? ` · Doc: ${exp.beneficiarioCpfCnpj}` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${exp.dedutivelIrpf !== 'NAO_DEDUTIVEL' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'}`}>
                            {exp.dedutivelIrpf}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${exp.status === 'PAGA' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {exp.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                          {formatCurrencyBRL(exp.valorCentavos)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setExpenseForm({
                                descricao: exp.descricao,
                                categoria: exp.categoria,
                                natureza: exp.natureza,
                                dedutivelIrpf: exp.dedutivelIrpf,
                                beneficiarioNome: exp.beneficiarioNome || '',
                                beneficiarioCpfCnpj: exp.beneficiarioCpfCnpj || '',
                                valorReais: (exp.valorCentavos / 100).toFixed(2),
                                dataVencimento: exp.dataPagamento || exp.dataVencimento,
                                status: exp.status,
                                formaPagamento: exp.formaPagamento || 'PIX',
                                recorrente: Boolean(exp.recorrente),
                              });
                              setExpenseModal({ open: true, editing: exp });
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 cursor-pointer"
                            title="Editar despesa"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Excluir despesa "${exp.descricao}"?`)) return;
                              await personalWealthStore.deleteExpense(exp.id);
                              setVersion((v) => v + 1);
                            }}
                            className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                            title="Excluir despesa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {filteredExpenses.length > 0 && (
              <div className="p-3 border-t border-slate-100">
                <ListPaginationBar
                  totalItems={filteredExpenses.length}
                  currentPage={safeExpPage}
                  pageSize={expensePageSize}
                  onPageChange={setExpensePage}
                  onPageSizeChange={(n) => {
                    setExpensePageSize(n);
                    setExpensePage(1);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 3: PATRIMÔNIO & APLICAÇÕES */}
      {activeTab === 'PORTFOLIO' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  Carteira Patrimonial & Aplicações ({annualSummary.assetsList.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Controle depósitos de curto/longo prazo, LCI/LCA isentos, Tesouro, Ações/FIIs e bens com código RFB para o IRPF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAssetForm({
                    nome: '',
                    classe: 'RESERVA_LIQUIDEZ',
                    horizonte: 'CURTO_PRAZO',
                    instituicaoNome: '',
                    instituicaoCnpj: '',
                    codigoAtivo: '',
                    grupoRfb: '04',
                    codigoRfb: '02',
                    custoReais: '',
                    saldoAnteriorReais: '0.00',
                    valorAtualReais: '',
                    aporteMensalReais: '',
                    taxaAnual: '11.0',
                    proventosAnoReais: '0.00',
                    vendasAnoReais: '0.00',
                    vendasMesAcima20k: false,
                  });
                  setAssetModal({ open: true, editing: null });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Aplicação / Bem</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Ativo / Bem</th>
                    <th className="py-2.5 px-3">Classe & Horizonte</th>
                    <th className="py-2.5 px-3">RFB (Grupo/Cód)</th>
                    <th className="py-2.5 px-3 text-right">Saldo Atual</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualSummary.assetsList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        Nenhuma aplicação ou bem cadastrado ainda.
                      </td>
                    </tr>
                  ) : (
                    annualSummary.assetsList.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 block">{a.nome}</span>
                          <span className="text-[11px] text-slate-500">
                            {a.instituicaoNome || 'Instituição não informada'}
                            {a.codigoAtivo ? ` · ${a.codigoAtivo}` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-700 block">{ASSET_CLASS_LABELS[a.classe]}</span>
                          <span className="text-[11px] text-slate-500">{a.horizonte}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {a.grupoRfb || '04'}/{a.codigoRfb || '02'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-extrabold text-indigo-700">
                          {formatCurrencyBRL(a.valorAtualCentavos)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setAssetForm({
                                nome: a.nome,
                                classe: a.classe,
                                horizonte: a.horizonte,
                                instituicaoNome: a.instituicaoNome || '',
                                instituicaoCnpj: a.instituicaoCnpj || '',
                                codigoAtivo: a.codigoAtivo || '',
                                grupoRfb: a.grupoRfb || '04',
                                codigoRfb: a.codigoRfb || '02',
                                custoReais: (a.custoAquisicaoCentavos / 100).toFixed(2),
                                saldoAnteriorReais: (a.saldo3112AnteriorCentavos / 100).toFixed(2),
                                valorAtualReais: (a.valorAtualCentavos / 100).toFixed(2),
                                aporteMensalReais: ((a.aporteMensalPlanejadoCentavos || 0) / 100).toFixed(2),
                                taxaAnual: String(a.taxaAnualEstimada ?? 11),
                                proventosAnoReais: ((a.proventosAnoCentavos || 0) / 100).toFixed(2),
                                vendasAnoReais: ((a.vendasAnoCentavos || 0) / 100).toFixed(2),
                                vendasMesAcima20k: Boolean(a.vendasMesAcima20k),
                              });
                              setAssetModal({ open: true, editing: a });
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 cursor-pointer"
                            title="Editar ativo"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Remover "${a.nome}" do patrimônio?`)) return;
                              await personalWealthStore.deleteAsset(a.id);
                              setVersion((v) => v + 1);
                            }}
                            className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                            title="Excluir ativo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Simulador Educativo de Aplicações */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">Simulador Educativo de Aplicações (Curto, Médio e Longo Prazo)</h3>
              <p className="text-xs text-slate-500">
                Projeção matemática com desconto automático de IR regressivo (22,5% a 15%, ou isento em LCI/LCA e FIIs). Caráter estritamente educativo, não constitui recomendação de valores mobiliários.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Valor Inicial (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={simForm.valorInicialReais}
                  onChange={(e) => setSimForm({ ...simForm, valorInicialReais: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Aporte Mensal (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={simForm.aporteMensalReais}
                  onChange={(e) => setSimForm({ ...simForm, aporteMensalReais: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Taxa Anual (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={simForm.taxaAnual}
                  onChange={(e) => setSimForm({ ...simForm, taxaAnual: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prazo (Meses)</label>
                <input
                  type="number"
                  min={1}
                  max={480}
                  value={simForm.prazoMeses}
                  onChange={(e) => setSimForm({ ...simForm, prazoMeses: e.target.value === '' ? '' : Number(e.target.value) })}
                  onBlur={() => {
                    if (simForm.prazoMeses === '' || Number(simForm.prazoMeses) < 1) setSimForm({ ...simForm, prazoMeses: 12 });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Classe</label>
                <select
                  value={simForm.classe}
                  onChange={(e) => setSimForm({ ...simForm, classe: e.target.value as PersonalAssetClass })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {Object.entries(ASSET_CLASS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Aportado</span>
                <p className="text-sm font-black font-mono text-slate-900 mt-1">{formatCurrencyBRL(simResult.totalAportadoCentavos)}</p>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <span className="text-[11px] font-bold uppercase text-blue-700">Rendimento Bruto</span>
                <p className="text-sm font-black font-mono text-blue-900 mt-1">{formatCurrencyBRL(simResult.rendimentoBrutoCentavos)}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] font-bold uppercase text-amber-800">IR Estimado ({simResult.aliquotaIrPercent}%)</span>
                <p className="text-sm font-black font-mono text-amber-900 mt-1">- {formatCurrencyBRL(simResult.irEstimadoCentavos)}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300">
                <span className="text-[11px] font-bold uppercase text-emerald-800">Saldo Líquido Final</span>
                <p className="text-base font-black font-mono text-emerald-700 mt-1">{formatCurrencyBRL(simResult.saldoLiquidoCentavos)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: IRPF 2026 & KIT CONTADOR */}
      {activeTab === 'IRPF_2026' && (
        <div className="space-y-4">
          {/* Alerta consolidado */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            annualSummary.obrigatoriedade.precisaDeclarar
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : !annualSummary.obrigatoriedade.regraEntregaValidada
              ? 'bg-blue-50 border-blue-200 text-blue-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}>
            <div className="flex items-start gap-3">
              {annualSummary.obrigatoriedade.precisaDeclarar ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              ) : !annualSummary.obrigatoriedade.regraEntregaValidada ? (
                <AlertTriangle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-black">
                  {annualSummary.obrigatoriedade.precisaDeclarar
                    ? 'Atenção: pelos índices atuais, você se enquadra em critério de entrega da DIRPF — procure seu contador!'
                    : !annualSummary.obrigatoriedade.regraEntregaValidada
                    ? `Regra de entrega ainda não validada para o ano-calendário ${selectedYear}`
                    : `Pelos limites validados de ${selectedYear} (${annualSummary.obrigatoriedade.atoNormativoEntrega}), você está abaixo dos critérios analisados.`}
                </h3>
                <p className="text-xs mt-0.5">
                  {selectedYear >= 2026
                    ? `Simulação pela Lei nº 15.270/2025: Modelo ${annualSummary.consolidado.melhorModelo} (economia de ${formatCurrencyBRL(annualSummary.consolidado.economiaEntreModelosCentavos)}). A redução de imposto não define, sozinha, a obrigação de entregar a DIRPF.`
                    : `Simulação para ${selectedYear} (sem redutor da Lei 15.270/2025, vigente a partir de 2026): Modelo ${annualSummary.consolidado.melhorModelo} (economia de ${formatCurrencyBRL(annualSummary.consolidado.economiaEntreModelosCentavos)}).`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadPersonalAccountantKitPdf(annualSummary, currentUser)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Kit Contador (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPersonalIrpfCsv('carneLeaoCsv', annualSummary)}
                className="inline-flex items-center gap-1 px-2.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>CSV Carnê-Leão</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPersonalIrpfCsv('pagamentosDedutiveisCsv', annualSummary)}
                className="inline-flex items-center gap-1 px-2.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                <span>CSV Deduções</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPersonalIrpfCsv('bensDireitosCsv', annualSummary)}
                className="inline-flex items-center gap-1 px-2.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                <span>CSV Bens</span>
              </button>
            </div>
          </div>

          {/* Comparativo Completa vs Simplificada */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-4 rounded-2xl border bg-white ${annualSummary.consolidado.melhorModelo === 'COMPLETO' ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-black uppercase text-slate-800">Modelo Completo (Deduções Legais)</h4>
                {annualSummary.consolidado.melhorModelo === 'COMPLETO' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">RECOMENDADO</span>
                )}
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between"><span>Renda Tributável Total (Autônomo + Pessoal):</span><strong className="font-mono">{formatCurrencyBRL(annualSummary.consolidado.rendaTributavelTotalCentavos)}</strong></div>
                <div className="flex justify-between"><span>Deduções (Saúde, Instrução, INSS, Dep., PGBL):</span><strong className="font-mono text-blue-700">- {formatCurrencyBRL(annualSummary.consolidado.modeloCompleto.deducoesTotaisCentavos)}</strong></div>
                <div className="flex justify-between"><span>Redutor Lei 15.270/2025:</span><strong className="font-mono text-emerald-700">- {formatCurrencyBRL(annualSummary.consolidado.modeloCompleto.redutorLei15270Centavos)}</strong></div>
                <div className="flex justify-between pt-2 border-t border-slate-100 text-sm"><span>Imposto Anual Estimado:</span><strong className="font-mono">{formatCurrencyBRL(annualSummary.consolidado.modeloCompleto.impostoFinalCentavos)}</strong></div>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border bg-white ${annualSummary.consolidado.melhorModelo === 'SIMPLIFICADO' ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-black uppercase text-slate-800">Modelo Simplificado (20% até R$ 16.754,34)</h4>
                {annualSummary.consolidado.melhorModelo === 'SIMPLIFICADO' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">RECOMENDADO</span>
                )}
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between"><span>Renda Tributável Total:</span><strong className="font-mono">{formatCurrencyBRL(annualSummary.consolidado.rendaTributavelTotalCentavos)}</strong></div>
                <div className="flex justify-between"><span>Desconto Simplificado 20%:</span><strong className="font-mono text-blue-700">- {formatCurrencyBRL(annualSummary.consolidado.modeloSimplificado.descontoSimplificadoCentavos)}</strong></div>
                <div className="flex justify-between"><span>Redutor Lei 15.270/2025:</span><strong className="font-mono text-emerald-700">- {formatCurrencyBRL(annualSummary.consolidado.modeloSimplificado.redutorLei15270Centavos)}</strong></div>
                <div className="flex justify-between pt-2 border-t border-slate-100 text-sm"><span>Imposto Anual Estimado:</span><strong className="font-mono">{formatCurrencyBRL(annualSummary.consolidado.modeloSimplificado.impostoFinalCentavos)}</strong></div>
              </div>
            </div>
          </div>

          {/* Tabela de Índices de Obrigatoriedade */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-xs font-black uppercase text-slate-900">
                Tabela de Índices — Preciso Declarar IRPF {selectedYear} e Procurar um Contador?
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Critério Receita Federal</th>
                    <th className="py-2.5 px-3 text-right">Apurado</th>
                    <th className="py-2.5 px-3 text-right">Limite Legal</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Orientação Prática</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualSummary.obrigatoriedade.criterios.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-900 block">{c.titulo}</span>
                        <span className="text-[11px] text-slate-500">{c.regraLegal}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {c.id === 'GANHO_CAPITAL' ? (c.status === 'OBRIGATORIO' ? 'Sim' : 'Não') : formatCurrencyBRL(c.valorApuradoCentavos)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {c.limiteTexto || (c.id === 'GANHO_CAPITAL' ? '—' : formatCurrencyBRL(c.limiteLegalCentavos))}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          c.status === 'OBRIGATORIO'
                            ? 'bg-red-100 text-red-800'
                            : c.status === 'ATENCAO'
                            ? 'bg-amber-100 text-amber-800'
                            : c.status === 'NAO_VALIDADO'
                            ? 'bg-slate-100 text-slate-700 border border-slate-300'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {c.status === 'NAO_VALIDADO' ? 'REGRA NÃO VALIDADA' : c.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{c.orientacaoContador}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Dependentes & INSS Autônomo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <h3 className="text-xs font-black uppercase text-slate-900">Dependentes IRPF & INSS Autônomo Recolhido</h3>
            <div className="flex flex-col sm:flex-row gap-2 items-end text-xs">
              <div className="flex-1 w-full">
                <label className="block font-semibold text-slate-700 mb-1">Nome do Dependente</label>
                <input
                  type="text"
                  value={depForm.nome}
                  onChange={(e) => setDepForm({ ...depForm, nome: e.target.value })}
                  placeholder="Nome completo"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="w-full sm:w-44">
                <label className="block font-semibold text-slate-700 mb-1">CPF</label>
                <input
                  type="text"
                  value={depForm.cpf}
                  onChange={(e) => setDepForm({ ...depForm, cpf: e.target.value })}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!depForm.nome.trim() || !depForm.cpf.trim()) {
                    notify('Informe nome e CPF do dependente.', 'error');
                    return;
                  }
                  const nextDeps = [
                    ...(taxProfile.dependentes || []),
                    { id: `dep_${Date.now()}`, ...depForm },
                  ];
                  await personalWealthStore.saveTaxProfile({ ...taxProfile, dependentes: nextDeps });
                  setDepForm({ nome: '', cpf: '', dataNascimento: '2015-01-01', relacao: 'FILHO_ENTEADO' });
                  setVersion((v) => v + 1);
                }}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shrink-0"
              >
                + Adicionar Dependente
              </button>
            </div>
            {taxProfile.dependentes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {taxProfile.dependentes.map((d) => (
                  <span key={d.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-800">
                    {d.nome} ({d.cpf})
                    <button
                      type="button"
                      onClick={async () => {
                        await personalWealthStore.saveTaxProfile({
                          ...taxProfile,
                          dependentes: taxProfile.dependentes.filter((x) => x.id !== d.id),
                        });
                        setVersion((v) => v + 1);
                      }}
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'GPS' && (
        <MinhasGuiasGpsView
          currentOrg={currentOrg}
          currentUser={currentUser}
          initialYear={selectedYear}
        />
      )}

      {/* ABA 5: DECLARAÇÃO DE TRABALHO AUTÔNOMO (PDF) */}
      {activeTab === 'DECLARATION' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Declaração de Trabalho Autônomo & Renda Média Mensal (PDF)
              </h2>
              <p className="text-xs text-slate-500">
                Documento formal informando atividade autônoma como principal fonte de renda, registro no DETRAN, categorias CNH habilitadas e ganho médio mensal bruto.
              </p>
            </div>
            <div className="flex lg:hidden gap-1 bg-slate-100 p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setDeclMobileTab('FORM')}
                className={`px-3 py-1 rounded-lg font-bold ${declMobileTab === 'FORM' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}
              >
                Dados
              </button>
              <button
                type="button"
                onClick={() => setDeclMobileTab('PREVIEW')}
                className={`px-3 py-1 rounded-lg font-bold ${declMobileTab === 'PREVIEW' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}
              >
                Prévia
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Formulário */}
            <div className={`lg:col-span-5 space-y-3 text-xs ${declMobileTab === 'PREVIEW' ? 'hidden lg:block' : ''}`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Registro no DETRAN *</label>
                  <input
                    aria-label="Registro no DETRAN"
                    type="text"
                    value={declDetran}
                    onChange={(e) => setDeclDetran(e.target.value)}
                    placeholder="Ex: MG-004821"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">UF DETRAN</label>
                  <input
                    aria-label="UF DETRAN"
                    type="text"
                    maxLength={2}
                    value={declUf}
                    onChange={(e) => setDeclUf(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categorias CNH Habilitadas *</label>
                  <input
                    aria-label="Categorias CNH Habilitadas"
                    type="text"
                    value={declCats}
                    onChange={(e) => setDeclCats(e.target.value.toUpperCase())}
                    placeholder="Ex: A e B / AB"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Período de Apuração</label>
                  <select
                    aria-label="Período de Apuração"
                    value={declMonthsCount}
                    onChange={(e) => setDeclMonthsCount(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value={3}>Últimos 3 meses</option>
                    <option value={6}>Últimos 6 meses</option>
                    <option value={12}>Últimos 12 meses</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Ganho Médio Mensal Bruto Manual (R$) — opcional
                </label>
                <input
                  aria-label="Ganho Médio Mensal Bruto Manual"
                  type="number"
                  step="0.01"
                  value={declOverrideReais}
                  onChange={(e) => setDeclOverrideReais(e.target.value)}
                  placeholder={`Automático das aulas: ${(grossSummary.mediaMensalBrutaCentavos / 100).toFixed(2)}`}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Finalidade / Destinatário</label>
                <input
                  type="text"
                  value={declFinalidade}
                  onChange={(e) => setDeclFinalidade(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Observações Complementares</label>
                <textarea
                  rows={2}
                  value={declObs}
                  onChange={(e) => setDeclObs(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl resize-none"
                />
              </div>

              <button
                type="button"
                onClick={async () => {
                  await personalWealthStore.saveTaxProfile({
                    ...taxProfile,
                    registroDetran: declDetran.trim(),
                    categoriasCnhHabilitadas: declCats.trim() || 'B',
                  });
                  downloadAutonomousWorkDeclarationPdf({
                    user: currentUser,
                    org: currentOrg,
                    registroDetran: declDetran.trim(),
                    ufDetran: declUf.trim() || 'MG',
                    categoriasHabilitadas: declCats.trim() || 'B',
                    mediaMensalBrutaCentavos: effectiveMediaBrutaCentavos,
                    mesesApurados: grossSummary.meses,
                    finalidade: declFinalidade.trim(),
                    observacoes: declObs.trim(),
                  });
                  notify('Declaração de Trabalho Autônomo gerada em PDF com sucesso!');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold cursor-pointer shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Declaração de Trabalho Autônomo (PDF A4)</span>
              </button>
            </div>

            {/* Prévia */}
            <div className={`lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 text-xs text-slate-800 ${declMobileTab === 'FORM' ? 'hidden lg:block' : ''}`}>
              <div className="border-b border-slate-200 pb-2 text-center">
                <h3 className="font-black text-slate-900 text-sm">DECLARAÇÃO DE ATIVIDADE AUTÔNOMA E RENDA BRUTA MENSAL</h3>
                <p className="text-[11px] text-slate-500">
                  DETRAN/{declUf || 'MG'} nº {declDetran || 'em regularização'} · Categorias CNH {declCats || 'B'}
                </p>
              </div>
              <p className="leading-relaxed">
                Eu, <strong>{currentUser.nome}</strong>, inscrito(a) no CPF sob o nº{' '}
                <strong>{currentUser.cpfCompleto || currentUser.cpfMascarado || currentOrg.cnpjCpf || '—'}</strong>, credenciado(a) junto ao{' '}
                <strong>DETRAN/{declUf || 'MG'}</strong> sob registro nº <strong>{declDetran || 'em regularização'}</strong>, DECLARO para fins de{' '}
                {declFinalidade || 'comprovação de renda'} que exerço regularmente a atividade de{' '}
                <strong>Instrutor(a) de Trânsito Autônomo(a)</strong> na(s) categoria(s) <strong>CNH {declCats || 'B'}</strong>, sendo esta a minha{' '}
                <strong>principal fonte de renda</strong>.
              </p>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-[11px] font-bold uppercase text-emerald-800 block">Ganho Médio Mensal Bruto</span>
                <strong className="text-base font-black text-emerald-700 font-mono">
                  {formatCurrencyBRL(effectiveMediaBrutaCentavos)}
                </strong>
                <span className="block text-[11px] text-emerald-800 mt-0.5">
                  ({currencyCentsToPortugueseWords(effectiveMediaBrutaCentavos)})
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RENDA PESSOAL */}
      {incomeModal.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900">{incomeModal.editing ? 'Editar Renda Pessoal' : 'Nova Renda Pessoal'}</h3>
              <button type="button" onClick={() => setIncomeModal({ open: false, editing: null })} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveIncome(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3 text-xs min-h-0 flex-1 overflow-y-auto">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Descrição *</label>
                  <input type="text" required value={incomeForm.titulo} onChange={(e) => setIncomeForm({ ...incomeForm, titulo: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Categoria</label>
                    <select value={incomeForm.categoria} onChange={(e) => setIncomeForm({ ...incomeForm, categoria: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      {INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Classificação IRPF</label>
                    <select value={incomeForm.classificacaoIrpf} onChange={(e) => setIncomeForm({ ...incomeForm, classificacaoIrpf: e.target.value as PersonalIncomeIrpfClass })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      <option value="TRIBUTAVEL">Tributável</option>
                      <option value="REPASSE_AULAS">Repasse das Aulas (Não bitributar)</option>
                      <option value="ISENTO">Isento (Dividendos / Poupança / LCI)</option>
                      <option value="EXCLUSIVO_FONTE">Tributação Exclusiva na Fonte</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor (R$) *</label>
                    <input type="number" step="0.01" required value={incomeForm.valorReais} onChange={(e) => setIncomeForm({ ...incomeForm, valorReais: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Data *</label>
                    <input type="date" required value={incomeForm.dataRecebimento} onChange={(e) => setIncomeForm({ ...incomeForm, dataRecebimento: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                </div>
              </div>
              <div className="p-4 border-t border-slate-100 flex justify-end gap-2 shrink-0 bg-white">
                <button type="button" onClick={() => setIncomeModal({ open: false, editing: null })} className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DESPESA PESSOAL */}
      {expenseModal.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900">{expenseModal.editing ? 'Editar Despesa Pessoal' : 'Nova Despesa Pessoal'}</h3>
              <button type="button" onClick={() => setExpenseModal({ open: false, editing: null })} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveExpense(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3 text-xs min-h-0 flex-1 overflow-y-auto">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Descrição *</label>
                  <input type="text" required value={expenseForm.descricao} onChange={(e) => setExpenseForm({ ...expenseForm, descricao: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Categoria</label>
                    <select value={expenseForm.categoria} onChange={(e) => setExpenseForm({ ...expenseForm, categoria: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dedutibilidade IRPF</label>
                    <select value={expenseForm.dedutivelIrpf} onChange={(e) => setExpenseForm({ ...expenseForm, dedutivelIrpf: e.target.value as PersonalExpenseDeductionType })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      <option value="NAO_DEDUTIVEL">Não Dedutível</option>
                      <option value="SAUDE">Saúde (Médico / Odonto / Plano)</option>
                      <option value="INSTRUCAO">Educação / Instrução</option>
                      <option value="PREVIDENCIA_OFICIAL">INSS / Previdência Oficial</option>
                      <option value="PGBL">Previdência PGBL (até 12%)</option>
                      <option value="PENSAO_JUDICIAL">Pensão Alimentícia Judicial</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor (R$) *</label>
                    <input type="number" step="0.01" required value={expenseForm.valorReais} onChange={(e) => setExpenseForm({ ...expenseForm, valorReais: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Data *</label>
                    <input type="date" required value={expenseForm.dataVencimento} onChange={(e) => setExpenseForm({ ...expenseForm, dataVencimento: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                </div>
                {expenseForm.dedutivelIrpf !== 'NAO_DEDUTIVEL' && (
                  <div className="grid grid-cols-2 gap-3 p-2.5 bg-blue-50 border border-blue-200 rounded-xl">
                    <div>
                      <label className="block font-semibold text-blue-900 mb-1">Nome Prestador/Clínica</label>
                      <input type="text" value={expenseForm.beneficiarioNome} onChange={(e) => setExpenseForm({ ...expenseForm, beneficiarioNome: e.target.value })} className="w-full px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold text-blue-900 mb-1">CPF / CNPJ (IRPF)</label>
                      <input type="text" value={expenseForm.beneficiarioCpfCnpj} onChange={(e) => setExpenseForm({ ...expenseForm, beneficiarioCpfCnpj: e.target.value })} className="w-full px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white font-mono" />
                    </div>
                  </div>
                )}
              </div>
              <div className="p-4 border-t border-slate-100 flex justify-end gap-2 shrink-0 bg-white">
                <button type="button" onClick={() => setExpenseModal({ open: false, editing: null })} className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ATIVO PATRIMONIAL */}
      {assetModal.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900">{assetModal.editing ? 'Editar Aplicação / Bem' : 'Nova Aplicação / Bem'}</h3>
              <button type="button" onClick={() => setAssetModal({ open: false, editing: null })} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveAsset(e)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3 text-xs min-h-0 flex-1 overflow-y-auto">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nome da Aplicação ou Bem *</label>
                  <input type="text" required value={assetForm.nome} onChange={(e) => setAssetForm({ ...assetForm, nome: e.target.value })} placeholder="Ex: CDB Liquidez 100% CDI / PETR4 / Imóvel Residencial" className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Classe</label>
                    <select value={assetForm.classe} onChange={(e) => setAssetForm({ ...assetForm, classe: e.target.value as PersonalAssetClass })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      {Object.entries(ASSET_CLASS_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Horizonte</label>
                    <select value={assetForm.horizonte} onChange={(e) => setAssetForm({ ...assetForm, horizonte: e.target.value as any })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                      <option value="CURTO_PRAZO">Curto Prazo (Reserva)</option>
                      <option value="MEDIO_PRAZO">Médio Prazo</option>
                      <option value="LONGO_PRAZO">Longo Prazo</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Instituição / Corretora</label>
                    <input type="text" value={assetForm.instituicaoNome} onChange={(e) => setAssetForm({ ...assetForm, instituicaoNome: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">CNPJ Instituição (IRPF)</label>
                    <input type="text" value={assetForm.instituicaoCnpj} onChange={(e) => setAssetForm({ ...assetForm, instituicaoCnpj: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Saldo Atual (R$) *</label>
                    <input type="number" step="0.01" required value={assetForm.valorAtualReais} onChange={(e) => setAssetForm({ ...assetForm, valorAtualReais: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Proventos Ano (R$)</label>
                    <input type="number" step="0.01" value={assetForm.proventosAnoReais} onChange={(e) => setAssetForm({ ...assetForm, proventosAnoReais: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Vendas Bolsa (R$)</label>
                    <input type="number" step="0.01" value={assetForm.vendasAnoReais} onChange={(e) => setAssetForm({ ...assetForm, vendasAnoReais: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                  </div>
                </div>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={assetForm.vendasMesAcima20k} onChange={(e) => setAssetForm({ ...assetForm, vendasMesAcima20k: e.target.checked })} />
                  <span>Teve venda de ações acima de R$ 20.000,00 em algum mês</span>
                </label>
              </div>
              <div className="p-4 border-t border-slate-100 flex justify-end gap-2 shrink-0 bg-white">
                <button type="button" onClick={() => setAssetModal({ open: false, editing: null })} className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
