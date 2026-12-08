import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  DollarSign,
  FileText,
  Gift,
  Link2,
  ShieldCheck,
  Users,
  Calendar,
  AlertTriangle,
  Search,
  Filter,
  X,
} from 'lucide-react';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import { db } from '../../lib/storage';
import { formatCurrencyBRL } from '../../lib/validation';
import { isTestOrDemoInstructor } from '../../lib/geoService';
import {
  calculatePartnerPointsSummary,
  confirmFirstMonthPaymentForReferral,
  getMonthRefFromIso,
  getMonthlyPartnerSettlements,
  getPartnerAnnualVouchers,
  getPartnerCommissionPayments,
  getPartnerReferrals,
  getPartners,
  PARTNER_DATA_UPDATED_EVENT,
  PartnerCommissionPayment,
  PartnerProfile,
  PartnerReferral,
  PartnerReferralStatus,
  payPartnerCommissions,
  setInstructorAsPartner,
} from '../../lib/partnerCommissions';
import { downloadPartnerCommissionReceiptPdf } from '../../lib/partnerCommissionReceiptPdf';

interface AdminPartnersModuleViewProps {
  currentUserName: string;
}

function normSearch(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export const AdminPartnersModuleView: React.FC<AdminPartnersModuleViewProps> = ({
  currentUserName,
}) => {
  const [subView, setSubView] = useState<'PARCEIROS' | 'PAGAMENTOS' | 'RELATORIO_RECEBIMENTOS'>('PARCEIROS');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthRefFromIso());
  const [version, setVersion] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [payingPartnerId, setPayingPartnerId] = useState<string | null>(null);

  // Filtros — Aba 1: Seleção de Parceiro / Instrutor via Busca + Listbox (zero poluição na tela)
  const [partnerSearchQuery, setPartnerSearchQuery] = useState('');
  const [partnerStatusFilter, setPartnerStatusFilter] = useState<'TODOS' | 'ATIVOS' | 'NAO_PARCEIROS'>('TODOS');
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>('');
  const [referralSearchQuery, setReferralSearchQuery] = useState('');
  const [referralStatusFilter, setReferralStatusFilter] = useState<'TODOS' | PartnerReferralStatus>('TODOS');
  const [referralMonthFilter, setReferralMonthFilter] = useState<string>('TODOS');

  // Filtros — Aba 2: Pagamento de Parceiros
  const [payPartnerIdFilter, setPayPartnerIdFilter] = useState<string>('TODOS');
  const [paySearchQuery, setPaySearchQuery] = useState('');
  const [payStatusFilter, setPayStatusFilter] = useState<'TODOS' | 'LIBERADO' | 'AGUARDANDO' | 'PAGO'>('TODOS');

  // Filtros — Aba 3: Relatório de Recebimentos
  const [reportOriginFilter, setReportOriginFilter] = useState<'TODOS' | 'INDICACAO' | 'DIRETO'>('TODOS');
  const [reportPartnerFilter, setReportPartnerFilter] = useState<string>('TODOS');
  const [reportSearchQuery, setReportSearchQuery] = useState('');
  const [referralsPage, setReferralsPage] = useState<number>(1);
  const [referralsPageSize, setReferralsPageSize] = useState<number>(10);
  const [receiptsPage, setReceiptsPage] = useState<number>(1);
  const [receiptsPageSize, setReceiptsPageSize] = useState<number>(10);

  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    window.addEventListener(PARTNER_DATA_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(PARTNER_DATA_UPDATED_EVENT, refresh);
  }, []);

  const showOk = (msg: string) => {
    setFeedback(msg);
    setErrorMsg('');
    window.setTimeout(() => setFeedback(''), 4500);
  };

  const showErr = (msg: string) => {
    setErrorMsg(msg);
    setFeedback('');
  };

  const realInstructors = useMemo(
    () =>
      db
        .getAllInstructors()
        .filter((u) => !isTestOrDemoInstructor(u))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [version]
  );

  const partners = useMemo(() => getPartners(), [version]);
  const referrals = useMemo(() => getPartnerReferrals(), [version]);
  const payments = useMemo(() => getPartnerCommissionPayments(), [version]);
  const vouchers = useMemo(() => getPartnerAnnualVouchers(), [version]);
  const settlements = useMemo(() => getMonthlyPartnerSettlements(selectedMonth), [selectedMonth, version]);

  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.userId, p])), [partners]);
  const referralByInstructorId = useMemo(
    () => new Map(referrals.map((r) => [r.instrutorId, r])),
    [referrals]
  );

  // Listbox filtrada de instrutores/parceiros (Aba 1)
  const filteredInstructorsForListbox = useMemo(() => {
    const q = normSearch(partnerSearchQuery);
    return realInstructors.filter((inst) => {
      const p = partnerMap.get(inst.id);
      const isActivePartner = Boolean(p?.ativo);
      if (partnerStatusFilter === 'ATIVOS' && !isActivePartner) return false;
      if (partnerStatusFilter === 'NAO_PARCEIROS' && isActivePartner) return false;
      if (!q) return true;
      return (
        normSearch(inst.nome).includes(q) ||
        normSearch(inst.email).includes(q) ||
        normSearch(inst.cidade || '').includes(q) ||
        normSearch(p?.codigoIndicacao || '').includes(q)
      );
    });
  }, [realInstructors, partnerMap, partnerSearchQuery, partnerStatusFilter]);

  const selectedInstructor = useMemo(
    () => realInstructors.find((u) => u.id === selectedInstructorId) || null,
    [realInstructors, selectedInstructorId]
  );
  const selectedPartner = selectedInstructor ? partnerMap.get(selectedInstructor.id) || null : null;
  const selectedPartnerPoints = useMemo(
    () => (selectedPartner?.ativo ? calculatePartnerPointsSummary(selectedPartner.id) : null),
    [selectedPartner, version]
  );

  const selectedPartnerReferrals = useMemo(() => {
    if (!selectedPartner) return [];
    const q = normSearch(referralSearchQuery);
    return referrals.filter((r) => {
      if (r.parceiroId !== selectedPartner.id) return false;
      if (referralMonthFilter !== 'TODOS' && r.mesCadastro !== referralMonthFilter) return false;
      if (referralStatusFilter !== 'TODOS' && r.status !== referralStatusFilter) return false;
      if (!q) return true;
      return (
        normSearch(r.instrutorNome).includes(q) ||
        normSearch(r.instrutorEmail).includes(q) ||
        normSearch(r.instrutorCidadeUf).includes(q) ||
        normSearch(r.instrutorCpfMascarado).includes(q) ||
        normSearch(r.planoContratado).includes(q)
      );
    });
  }, [selectedPartner, referrals, referralMonthFilter, referralStatusFilter, referralSearchQuery]);

  const selectedPartnerMonths = useMemo(() => {
    if (!selectedPartner) return [];
    return Array.from(
      new Set(referrals.filter((r) => r.parceiroId === selectedPartner.id).map((r) => r.mesCadastro))
    ).sort((a, b) => b.localeCompare(a));
  }, [selectedPartner, referrals]);

  const selectedPartnerVouchers = useMemo(
    () => (selectedPartner ? vouchers.filter((v) => v.parceiroId === selectedPartner.id) : []),
    [selectedPartner, vouchers]
  );

  // Settlements filtrados (Aba 2: Pagamento de Parceiros)
  const filteredSettlements = useMemo(() => {
    const q = normSearch(paySearchQuery);
    return settlements.filter((row) => {
      if (payPartnerIdFilter !== 'TODOS' && row.parceiroId !== payPartnerIdFilter) return false;
      if (payStatusFilter === 'LIBERADO' && row.liberadosParaPagamento === 0) return false;
      if (payStatusFilter === 'AGUARDANDO' && row.aguardandoConfirmacao === 0) return false;
      if (payStatusFilter === 'PAGO' && row.jaPagos === 0) return false;
      if (!q) return true;
      return (
        normSearch(row.parceiroNome).includes(q) ||
        normSearch(row.parceiroCodigo).includes(q) ||
        normSearch(row.parceiroEmail).includes(q)
      );
    });
  }, [settlements, payPartnerIdFilter, payStatusFilter, paySearchQuery]);

  const filteredPaymentsHistory = useMemo(() => {
    const q = normSearch(paySearchQuery);
    return payments.filter((pay) => {
      if (payPartnerIdFilter !== 'TODOS' && pay.parceiroId !== payPartnerIdFilter) return false;
      if (selectedMonth && pay.mesReferencia !== selectedMonth) return false;
      if (!q) return true;
      return (
        normSearch(pay.parceiroNome).includes(q) ||
        normSearch(pay.codigoAutenticidade).includes(q)
      );
    });
  }, [payments, payPartnerIdFilter, selectedMonth, paySearchQuery]);

  const handleTogglePartner = async (user: (typeof realInstructors)[number], nextActive: boolean) => {
    try {
      const profile = await setInstructorAsPartner(user, nextActive);
      setVersion((v) => v + 1);
      showOk(
        nextActive
          ? `${profile.nome} ativado como Parceiro! Código exclusivo: ${profile.codigoIndicacao}`
          : `${profile.nome} desativado como Parceiro.`
      );
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Erro ao atualizar parceiro.');
    }
  };

  const handleCopyInviteLink = (partner: PartnerProfile) => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://gestaoad.vercel.app';
    const url = `${base}/site?indicacao=${partner.codigoIndicacao}#planos`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showOk(`Link de indicação de ${partner.nome} copiado: ${url}`);
  };

  const handleConfirmFirstMonth = async (ref: PartnerReferral) => {
    try {
      await confirmFirstMonthPaymentForReferral(ref.id, currentUserName);
      setVersion((v) => v + 1);
      showOk(
        `1ª mensalidade de ${ref.instrutorNome} confirmada! Comissão de ${formatCurrencyBRL(
          ref.valorComissaoCentavos
        )} liberada + 1.000 pts creditados.`
      );
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Erro ao confirmar 1ª mensalidade.');
    }
  };

  const handlePayPartnerMonth = async (parceiroId: string, liberados: PartnerReferral[]) => {
    if (liberados.length === 0) return;
    setPayingPartnerId(parceiroId);
    try {
      const { payment, paidReferrals } = await payPartnerCommissions({
        parceiroId,
        mesReferencia: selectedMonth,
        referralIds: liberados.map((r) => r.id),
        formaPagamento: 'PIX',
        pagoPorNome: currentUserName,
      });
      setVersion((v) => v + 1);
      downloadPartnerCommissionReceiptPdf(payment, paidReferrals);
      showOk(
        `Pagamento de ${formatCurrencyBRL(payment.valorTotalComissaoCentavos)} confirmado! Recibo ${payment.codigoAutenticidade} gerado em PDF.`
      );
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Erro ao registrar pagamento.');
    } finally {
      setPayingPartnerId(null);
    }
  };

  const handleDownloadExistingReceipt = (payment: PartnerCommissionPayment) => {
    const idSet = new Set(payment.referralIds);
    const linked = referrals.filter((r) => idSet.has(r.id));
    downloadPartnerCommissionReceiptPdf(payment, linked);
  };

  // Relatório de Recebimentos filtrado (Aba 3)
  const receiptsReportRows = useMemo(() => {
    const q = normSearch(reportSearchQuery);
    return realInstructors
      .map((inst) => {
        const org = db.getOrganization(inst.organizacaoId);
        const ref = referralByInstructorId.get(inst.id);
        const createdIso = org?.criadoEm || inst.ultimoAcesso || new Date().toISOString();
        const mesRef = ref?.mesCadastro || getMonthRefFromIso(createdIso);
        return {
          instrutorId: inst.id,
          instrutorNome: inst.nome,
          cidadeUf: inst.cidade && inst.estado ? `${inst.cidade}/${inst.estado}` : org?.cidade || '—',
          cpf: ref?.instrutorCpfMascarado || inst.cpfMascarado || '***.***.***-**',
          telefone: inst.telefone || '—',
          email: inst.email,
          plano: ref?.planoContratado || org?.plano || 'BASICO',
          valorMensalCentavos: ref?.valorMensalidadeCentavos ?? org?.valorMensalidadeCentavos ?? 0,
          mesRef,
          dataCadastro: createdIso,
          teveIndicacao: Boolean(ref),
          codigoIndicacao: ref?.codigoIndicacao || null,
          parceiroId: ref?.parceiroId || null,
          parceiroNome: ref?.parceiroNome || null,
          statusComissao: ref?.status || null,
          comissaoCentavos: ref?.valorComissaoCentavos || 0,
        };
      })
      .filter((row) => {
        if (selectedMonth && row.mesRef !== selectedMonth) return false;
        if (reportOriginFilter === 'INDICACAO' && !row.teveIndicacao) return false;
        if (reportOriginFilter === 'DIRETO' && row.teveIndicacao) return false;
        if (reportPartnerFilter !== 'TODOS' && row.parceiroId !== reportPartnerFilter) return false;
        if (!q) return true;
        return (
          normSearch(row.instrutorNome).includes(q) ||
          normSearch(row.email).includes(q) ||
          normSearch(row.cidadeUf).includes(q) ||
          normSearch(row.cpf).includes(q) ||
          normSearch(row.codigoIndicacao || '').includes(q) ||
          normSearch(row.parceiroNome || '').includes(q)
        );
      })
      .sort((a, b) => (b.dataCadastro || '').localeCompare(a.dataCadastro || ''));
  }, [
    realInstructors,
    referralByInstructorId,
    selectedMonth,
    reportOriginFilter,
    reportPartnerFilter,
    reportSearchQuery,
  ]);

  const monthTotals = useMemo(() => {
    return filteredSettlements.reduce(
      (acc, s) => ({
        indicados: acc.indicados + s.totalIndicadosMes,
        aguardando: acc.aguardando + s.valorAguardandoCentavos,
        liberado: acc.liberado + s.valorLiberadoCentavos,
        pago: acc.pago + s.valorPagoCentavos,
      }),
      { indicados: 0, aguardando: 0, liberado: 0, pago: 0 }
    );
  }, [filteredSettlements]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho do Módulo Parceiros */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 border border-indigo-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-extrabold">
              Módulo de Parceiros · Comissões 10%, Pontos (24m) &amp; Recibos
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            10% sobre a 1ª mensalidade confirmada · 1.000 pts/cadastro (≥ 20/mês = +50% bônus) · 50.000 pts = 1 ano
            grátis · Trava anti-duplicidade e Recibo PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Mês:</span>
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold border border-slate-300"
          />
        </div>
      </div>

      {/* Sub-navegação interna */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubView('PARCEIROS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            subView === 'PARCEIROS'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Consultar Parceiro ({partners.filter((p) => p.ativo).length} ativos)</span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('PAGAMENTOS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            subView === 'PAGAMENTOS'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <DollarSign className="w-4 h-4" aria-hidden="true" />
          <span>Pagamento de Parceiros</span>
          {monthTotals.liberado > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
              {formatCurrencyBRL(monthTotals.liberado)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubView('RELATORIO_RECEBIMENTOS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            subView === 'RELATORIO_RECEBIMENTOS'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Relatório de Recebimentos</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ABA 1: BUSCA + LISTBOX DE PARCEIRO (EXIBE DADOS SOMENTE DO PARCEIRO SELECIONADO) */}
      {subView === 'PARCEIROS' && (
        <div className="space-y-4">
          {/* Painel de Busca e Seleção no Listbox */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
              <Filter className="w-4 h-4 text-indigo-600" aria-hidden="true" />
              <span>Buscar e Selecionar Parceiro / Instrutor</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* Busca por texto */}
              <div className="md:col-span-5 relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={partnerSearchQuery}
                  onChange={(e) => setPartnerSearchQuery(e.target.value)}
                  placeholder="Filtrar por nome, e-mail, cidade ou código PARC-..."
                  aria-label="Buscar parceiro ou instrutor"
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {partnerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setPartnerSearchQuery('')}
                    aria-label="Limpar busca de parceiro"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filtro de status */}
              <div className="md:col-span-3">
                <select
                  aria-label="Filtrar por status de parceiro"
                  value={partnerStatusFilter}
                  onChange={(e) => setPartnerStatusFilter(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
                >
                  <option value="TODOS">Todos os Instrutores ({realInstructors.length})</option>
                  <option value="ATIVOS">Apenas Parceiros Ativos ({partners.filter((p) => p.ativo).length})</option>
                  <option value="NAO_PARCEIROS">Ainda Não Parceiros</option>
                </select>
              </div>

              {/* Listbox para selecionar o Parceiro cadastrado */}
              <div className="md:col-span-4">
                <select
                  aria-label="Selecionar parceiro cadastrado no listbox"
                  value={selectedInstructorId}
                  onChange={(e) => {
                    setSelectedInstructorId(e.target.value);
                    setReferralSearchQuery('');
                    setReferralStatusFilter('TODOS');
                    setReferralMonthFilter('TODOS');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-indigo-300 bg-indigo-50/40 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">
                    -- Selecione o Parceiro ({filteredInstructorsForListbox.length} disponível) --
                  </option>
                  {filteredInstructorsForListbox.map((inst) => {
                    const p = partnerMap.get(inst.id);
                    const tag = p?.ativo ? `★ ${p.codigoIndicacao}` : 'Não Parceiro';
                    return (
                      <option key={inst.id} value={inst.id}>
                        {inst.nome} · {tag}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>

          {/* Área de Detalhes: só exibe os dados quando um parceiro/instrutor for selecionado no listbox */}
          {!selectedInstructor ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <Users className="w-8 h-8 text-indigo-300 mx-auto" aria-hidden="true" />
              <p className="text-sm font-extrabold text-slate-800">
                Selecione um parceiro ou instrutor no listbox acima
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Para manter a tela limpa mesmo com dezenas de cadastros, use a busca e escolha o parceiro no seletor
                para visualizar seu código, pontos, meta mensal, vouchers e a lista de instrutores indicados.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Card Principal do Parceiro Selecionado */}
              <div
                className={`p-5 rounded-2xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  selectedPartner?.ativo ? 'bg-indigo-50/60 border-indigo-200' : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-extrabold text-base text-slate-900">{selectedInstructor.nome}</h4>
                    {selectedPartner?.ativo ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white font-mono text-xs font-bold">
                        {selectedPartner.codigoIndicacao}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                        Ainda não é Parceiro
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    {selectedInstructor.email} · {selectedInstructor.telefone || 'S/N'} ·{' '}
                    {selectedInstructor.cidade || '—'}/{selectedInstructor.estado || 'MG'}
                  </p>
                  {selectedPartner?.ativo && selectedPartnerPoints && (
                    <div className="flex flex-wrap items-center gap-2 pt-1.5 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 font-extrabold">
                        Saldo: {selectedPartnerPoints.saldoPontosDisponiveis.toLocaleString('pt-BR')} / 50.000 pts
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-bold">
                        Mês atual: {selectedPartnerPoints.mesAtualBreakdown.indicadosConfirmados}/20 (
                        {selectedPartnerPoints.mesAtualBreakdown.pontosTotaisMes.toLocaleString('pt-BR')} pts)
                      </span>
                      {selectedPartnerPoints.cicloExpiraEm && (
                        <span className="text-slate-600">
                          Ciclo 24m até {new Date(selectedPartnerPoints.cicloExpiraEm).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedPartner?.ativo && (
                    <button
                      type="button"
                      onClick={() => handleCopyInviteLink(selectedPartner)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar Link</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTogglePartner(selectedInstructor, !selectedPartner?.ativo)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      selectedPartner?.ativo
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {selectedPartner?.ativo ? 'Desativar Parceiro' : 'Ativar como Parceiro'}
                  </button>
                </div>
              </div>

              {/* Tabela filtrada de indicados do parceiro selecionado */}
              {selectedPartner && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-slate-900">
                      Indicados de {selectedPartner.nome} ({selectedPartnerReferrals.length})
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={referralSearchQuery}
                        onChange={(e) => setReferralSearchQuery(e.target.value)}
                        placeholder="Buscar indicado (nome, CPF, cidade)..."
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white"
                      />
                      <select
                        value={referralMonthFilter}
                        onChange={(e) => setReferralMonthFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value="TODOS">Todos os Meses</option>
                        {selectedPartnerMonths.map((m) => (
                          <option key={m} value={m}>
                            Mês {m}
                          </option>
                        ))}
                      </select>
                      <select
                        value={referralStatusFilter}
                        onChange={(e) => setReferralStatusFilter(e.target.value as any)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value="TODOS">Todos os Status</option>
                        <option value="AGUARDANDO_1A_MENSALIDADE">Aguardando 1ª Mensal.</option>
                        <option value="COMISSAO_LIBERADA">Comissão Liberada</option>
                        <option value="COMISSAO_PAGA">Comissão Paga</option>
                      </select>
                    </div>
                  </div>

                  {selectedPartnerReferrals.length === 0 ? (
                    <p className="text-xs text-slate-500 py-5 text-center">
                      Nenhum indicado encontrado para este parceiro com os filtros selecionados.
                    </p>
                  ) : (
                    <div className="space-y-3">
                    {(() => {
                      const { pageItems: pagedPartnerRefs, safePage: safePartnerRefPage } = paginateList(
                        selectedPartnerReferrals,
                        referralsPage,
                        referralsPageSize
                      );
                      return (
                      <>
                    <div className="responsive-table-wrap">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                            <th className="py-2 pr-3">Mês / Data</th>
                            <th className="py-2 pr-3">Instrutor Indicado</th>
                            <th className="py-2 pr-3">Cidade / CPF</th>
                            <th className="py-2 pr-3">Plano / 1ª Mensal.</th>
                            <th className="py-2 pr-3">Comissão 10%</th>
                            <th className="py-2">Status / Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pagedPartnerRefs.map((ref) => (
                            <tr key={ref.id} className="hover:bg-slate-50">
                              <td className="py-2.5 pr-3 whitespace-nowrap font-mono">
                                <div className="font-bold text-slate-900">{ref.mesCadastro}</div>
                                <div className="text-[10px] text-slate-500">
                                  {new Date(ref.dataCadastro).toLocaleDateString('pt-BR')}
                                </div>
                              </td>
                              <td className="py-2.5 pr-3">
                                <div className="font-bold text-slate-900">{ref.instrutorNome}</div>
                                <div className="text-[10px] text-slate-500">
                                  {ref.instrutorEmail} · {ref.instrutorTelefone}
                                </div>
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <div>{ref.instrutorCidadeUf}</div>
                                <div className="font-mono text-[10px] text-slate-500">{ref.instrutorCpfMascarado}</div>
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <span className="font-bold">{ref.planoContratado}</span>
                                <div className="font-mono text-[11px]">
                                  {formatCurrencyBRL(ref.valorMensalidadeCentavos)}
                                </div>
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap font-mono font-extrabold text-emerald-700">
                                {formatCurrencyBRL(ref.valorComissaoCentavos)}
                              </td>
                              <td className="py-2.5 whitespace-nowrap">
                                {ref.status === 'AGUARDANDO_1A_MENSALIDADE' && (
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmFirstMonth(ref)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
                                  >
                                    Confirmar 1ª Mensalidade
                                  </button>
                                )}
                                {ref.status === 'COMISSAO_LIBERADA' && (
                                  <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                                    Liberada (Pagar em Pagamentos)
                                  </span>
                                )}
                                {ref.status === 'COMISSAO_PAGA' && (
                                  <span className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                    ✓ Comissão Paga
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ListPaginationBar
                      totalItems={selectedPartnerReferrals.length}
                      currentPage={safePartnerRefPage}
                      pageSize={referralsPageSize}
                      onPageChange={setReferralsPage}
                      onPageSizeChange={setReferralsPageSize}
                      itemLabel="indicação(ões)"
                      compact
                    />
                    </>
                      );
                    })()}
                    </div>
                  )}
                </div>
              )}

              {/* Vouchers 100% do parceiro selecionado */}
              {selectedPartnerVouchers.length > 0 && (
                <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4 space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>Cupons 100% (1 Ano Grátis) de {selectedPartner?.nome}</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedPartnerVouchers.map((v) => (
                      <div key={v.id} className="p-3 rounded-xl bg-white border border-amber-200 text-xs">
                        <span className="font-mono font-black text-amber-900">{v.codigo}</span>
                        <p className="text-[11px] text-slate-600 mt-1">
                          50.000 pts · 100% OFF por 12 meses · Válido até{' '}
                          {new Date(v.validoAte).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: PAGAMENTO DE PARCEIROS (COM FILTROS POR MÊS, PARCEIRO, STATUS E BUSCA) */}
      {subView === 'PAGAMENTOS' && (
        <div className="space-y-4">
          {/* Barra de Filtros */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={paySearchQuery}
                onChange={(e) => setPaySearchQuery(e.target.value)}
                placeholder="Buscar parceiro ou código..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white"
              />
            </div>

            <select
              aria-label="Filtrar pagamento por parceiro"
              value={payPartnerIdFilter}
              onChange={(e) => setPayPartnerIdFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="TODOS">Todos os Parceiros no Mês ({settlements.length})</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.codigoIndicacao})
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar pagamento por status"
              value={payStatusFilter}
              onChange={(e) => setPayStatusFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="TODOS">Todos os Status</option>
              <option value="LIBERADO">Liberados para Pagar (10%)</option>
              <option value="AGUARDANDO">Aguardando 1ª Mensalidade</option>
              <option value="PAGO">Já Pagos</option>
            </select>
          </div>

          {/* KPIs do Mês (refletindo os filtros) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Indicados ({selectedMonth})</span>
              <p className="text-2xl font-black text-slate-900 mt-1">{monthTotals.indicados}</p>
            </div>
            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4">
              <span className="text-[11px] font-bold text-amber-800 uppercase">Aguardando 1ª Mensal.</span>
              <p className="text-2xl font-black text-amber-900 mt-1">{formatCurrencyBRL(monthTotals.aguardando)}</p>
            </div>
            <div className="bg-blue-50 rounded-2xl border border-blue-200 p-4">
              <span className="text-[11px] font-bold text-blue-800 uppercase">Liberado para Pagar (10%)</span>
              <p className="text-2xl font-black text-blue-900 mt-1">{formatCurrencyBRL(monthTotals.liberado)}</p>
            </div>
            <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4">
              <span className="text-[11px] font-bold text-emerald-800 uppercase">Já Pago no Mês</span>
              <p className="text-2xl font-black text-emerald-900 mt-1">{formatCurrencyBRL(monthTotals.pago)}</p>
            </div>
          </div>

          {filteredSettlements.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Nenhum parceiro encontrado para o mês <strong>{selectedMonth}</strong> com os filtros aplicados.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSettlements.map((row) => {
                const liberadosList = row.referrals.filter((r) => r.status === 'COMISSAO_LIBERADA');
                return (
                  <div
                    key={row.parceiroId}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-extrabold text-sm text-slate-900">{row.parceiroNome}</h4>
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 text-sky-300 font-mono text-[10px] font-bold">
                            {row.parceiroCodigo}
                          </span>
                          {row.bonus50NoMes && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                              META 20+ ATINGIDA (+50% BÔNUS)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Indicados em {row.mesReferencia}: <strong>{row.totalIndicadosMes}</strong> · Pontos do mês:{' '}
                          <strong>{row.pontosMes.toLocaleString('pt-BR')} pts</strong> · PIX:{' '}
                          <span className="font-mono">{row.parceiroChavePix || 'Não cadastrada'}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {liberadosList.length > 0 ? (
                          <button
                            type="button"
                            disabled={payingPartnerId === row.parceiroId}
                            onClick={() => handlePayPartnerMonth(row.parceiroId, liberadosList)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                          >
                            <DollarSign className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {payingPartnerId === row.parceiroId
                                ? 'Processando...'
                                : `Pagar ${formatCurrencyBRL(row.valorLiberadoCentavos)} & Gerar Recibo PDF`}
                            </span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            <span>
                              {row.jaPagos > 0
                                ? `Quitado (${formatCurrencyBRL(row.valorPagoCentavos)})`
                                : 'Aguardando confirmação da 1ª mensalidade'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {row.referrals.map((ref) => (
                        <div
                          key={ref.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900">{ref.instrutorNome}</span>
                            <span className="text-slate-500 ml-2">
                              {ref.instrutorCidadeUf} · {ref.planoContratado} (
                              {formatCurrencyBRL(ref.valorMensalidadeCentavos)})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-emerald-700">
                              10%: {formatCurrencyBRL(ref.valorComissaoCentavos)}
                            </span>
                            {ref.status === 'AGUARDANDO_1A_MENSALIDADE' && (
                              <button
                                type="button"
                                onClick={() => handleConfirmFirstMonth(ref)}
                                className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Confirmar 1ª Mensal.
                              </button>
                            )}
                            {ref.status === 'COMISSAO_LIBERADA' && (
                              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                                Liberada
                              </span>
                            )}
                            {ref.status === 'COMISSAO_PAGA' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                ✓ Paga (Bloqueada)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Histórico de Recibos Pagos filtrado */}
          {filteredPaymentsHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Recibos de Pagamento Emitidos ({filteredPaymentsHistory.length})
              </h4>
              <div className="space-y-2">
                {filteredPaymentsHistory.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-slate-900">{pay.codigoAutenticidade}</span>
                        <span className="font-bold text-slate-800">{pay.parceiroNome}</span>
                        <span className="text-slate-500">Mês {pay.mesReferencia}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {pay.quantidadeIndicados} indicado(s) · Pago em{' '}
                        {new Date(pay.pagoEm).toLocaleString('pt-BR')} · Total:{' '}
                        <strong className="text-emerald-800">
                          {formatCurrencyBRL(pay.valorTotalComissaoCentavos)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadExistingReceipt(pay)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer self-start sm:self-center shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Baixar Recibo PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ABA 3: RELATÓRIO DE RECEBIMENTOS (COM FILTROS POR ORIGEM, PARCEIRO E BUSCA) */}
      {subView === 'RELATORIO_RECEBIMENTOS' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Relatório de Recebimentos &amp; Origem de Indicação — {selectedMonth} ({receiptsReportRows.length})
              </h4>
              <p className="text-xs text-slate-500">
                Acusa automaticamente se cada instrutor cadastrado utilizou código de indicação e qual parceiro está
                vinculado.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={reportSearchQuery}
                onChange={(e) => setReportSearchQuery(e.target.value)}
                placeholder="Buscar instrutor, CPF, cidade ou código..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white"
              />
            </div>

            <select
              aria-label="Filtrar origem do cadastro"
              value={reportOriginFilter}
              onChange={(e) => setReportOriginFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="TODOS">Todas as Origens</option>
              <option value="INDICACAO">Somente com Código de Indicação</option>
              <option value="DIRETO">Somente Cadastro Direto</option>
            </select>

            <select
              aria-label="Filtrar relatório por parceiro vinculado"
              value={reportPartnerFilter}
              onChange={(e) => setReportPartnerFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="TODOS">Todos os Parceiros</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.codigoIndicacao})
                </option>
              ))}
            </select>
          </div>

          {receiptsReportRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Nenhum registro encontrado para os filtros aplicados no mês {selectedMonth}.
            </p>
          ) : (
            <div className="responsive-table-wrap">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <th className="py-2 pr-3">Mês/Cadastro</th>
                    <th className="py-2 pr-3">Instrutor</th>
                    <th className="py-2 pr-3">Cidade / CPF</th>
                    <th className="py-2 pr-3">Contato</th>
                    <th className="py-2 pr-3">Plano / Valor</th>
                    <th className="py-2 pr-3">Teve Indicação?</th>
                    <th className="py-2">Parceiro Vinculado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginateList(receiptsReportRows, receiptsPage, receiptsPageSize).pageItems.map((row) => (
                    <tr key={row.instrutorId} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap font-mono">{row.mesRef}</td>
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{row.instrutorNome}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div>{row.cidadeUf}</div>
                        <div className="font-mono text-[10px] text-slate-500">{row.cpf}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{row.telefone}</div>
                        <div className="text-[10px] text-slate-500">{row.email}</div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className="font-bold">{row.plano}</span> ·{' '}
                        <span className="font-mono">{formatCurrencyBRL(row.valorMensalCentavos)}</span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {row.teveIndicacao ? (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-extrabold text-[10px]">
                            SIM · {row.codigoIndicacao}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold text-[10px]">
                            Cadastro Direto
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 whitespace-nowrap">
                        {row.parceiroNome ? (
                          <div>
                            <span className="font-bold text-indigo-900">{row.parceiroNome}</span>
                            <span className="ml-1.5 font-mono text-[11px] text-emerald-700 font-bold">
                              ({formatCurrencyBRL(row.comissaoCentavos)})
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ListPaginationBar
            totalItems={receiptsReportRows.length}
            currentPage={receiptsPage}
            pageSize={receiptsPageSize}
            onPageChange={setReceiptsPage}
            onPageSizeChange={setReceiptsPageSize}
            itemLabel="recebimento(s)"
          />
        </div>
      )}
    </div>
  );
};
