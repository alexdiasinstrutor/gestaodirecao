import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Copy,
  Download,
  Gift,
  Link2,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  DollarSign,
  Users,
  Sparkles,
} from 'lucide-react';
import type { User } from '../../types';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import { formatCurrencyBRL } from '../../lib/validation';
import {
  calculatePartnerPointsSummary,
  getPartnerAnnualVouchers,
  getPartnerByUserId,
  getPartnerCommissionPayments,
  getPartnerReferrals,
  MONTHLY_BONUS_THRESHOLD,
  PARTNER_DATA_UPDATED_EVENT,
  PartnerCommissionPayment,
  POINTS_REQUIRED_FOR_ANNUAL_VOUCHER,
  redeemAnnualFreeVoucher,
} from '../../lib/partnerCommissions';
import { downloadPartnerCommissionReceiptPdf } from '../../lib/partnerCommissionReceiptPdf';

interface PartnerNetworkViewProps {
  currentUser: User;
}

export const PartnerNetworkView: React.FC<PartnerNetworkViewProps> = ({ currentUser }) => {
  const [version, setVersion] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState<string>('TODOS');
  const [referralsPage, setReferralsPage] = useState<number>(1);
  const [referralsPageSize, setReferralsPageSize] = useState<number>(10);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    window.addEventListener(PARTNER_DATA_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(PARTNER_DATA_UPDATED_EVENT, refresh);
  }, []);

  const partner = useMemo(() => getPartnerByUserId(currentUser.id), [currentUser.id, version]);
  const myReferrals = useMemo(
    () => (partner ? getPartnerReferrals().filter((r) => r.parceiroId === partner.id) : []),
    [partner, version]
  );
  const myPayments = useMemo(
    () => (partner ? getPartnerCommissionPayments().filter((p) => p.parceiroId === partner.id) : []),
    [partner, version]
  );
  const myVouchers = useMemo(
    () => (partner ? getPartnerAnnualVouchers().filter((v) => v.parceiroId === partner.id) : []),
    [partner, version]
  );
  const pointsSummary = useMemo(
    () => (partner ? calculatePartnerPointsSummary(partner.id) : null),
    [partner, version]
  );

  const availableMonths = useMemo(() => {
    return Array.from(new Set(myReferrals.map((r) => r.mesCadastro))).sort((a, b) => b.localeCompare(a));
  }, [myReferrals]);

  const filteredReferrals = useMemo(
    () =>
      selectedMonth === 'TODOS'
        ? myReferrals
        : myReferrals.filter((r) => r.mesCadastro === selectedMonth),
    [myReferrals, selectedMonth]
  );

  if (!partner || !partner.ativo || !pointsSummary) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <Award className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
        <p className="text-sm font-bold text-slate-700">Programa de Parceiros não ativo nesta conta.</p>
        <p className="text-xs text-slate-500">
          Solicite ao Administrador Master a ativação do seu perfil como Instrutor Parceiro.
        </p>
      </div>
    );
  }

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/site?indicacao=${partner.codigoIndicacao}#planos`
      : `https://gestaoad.vercel.app/site?indicacao=${partner.codigoIndicacao}#planos`;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setFeedback(`${label} copiado!`);
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const handleRedeemAnnualVoucher = async () => {
    setErrorMsg('');
    setRedeeming(true);
    try {
      const voucher = await redeemAnnualFreeVoucher(partner.id);
      setVersion((v) => v + 1);
      setFeedback(
        `Parabéns! Cupom anual 100% gerado: ${voucher.codigo} (válido até ${new Date(
          voucher.validoAte
        ).toLocaleDateString('pt-BR')}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível gerar o cupom.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleDownloadReceipt = (payment: PartnerCommissionPayment) => {
    const idSet = new Set(payment.referralIds);
    const linked = myReferrals.filter((r) => idSet.has(r.id));
    downloadPartnerCommissionReceiptPdf(payment, linked);
  };

  const totalLiberado = myReferrals
    .filter((r) => r.status === 'COMISSAO_LIBERADA')
    .reduce((s, r) => s + r.valorComissaoCentavos, 0);
  const totalPago = myReferrals
    .filter((r) => r.status === 'COMISSAO_PAGA')
    .reduce((s, r) => s + r.valorComissaoCentavos, 0);

  const progressPct = Math.min(
    100,
    Math.round((pointsSummary.saldoPontosDisponiveis / POINTS_REQUIRED_FOR_ANNUAL_VOUCHER) * 100)
  );
  const monthProgressPct = Math.min(
    100,
    Math.round((pointsSummary.mesAtualBreakdown.indicadosConfirmados / MONTHLY_BONUS_THRESHOLD) * 100)
  );

  return (
    <div className="space-y-5">
      {/* Banner Principal do Parceiro + Código e Link de Indicação */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-950 text-white p-5 sm:p-6 shadow-xl border border-indigo-500/30 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold uppercase">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              Instrutor Parceiro Oficial · Rede de Indicação
            </span>
            <h2 className="text-lg sm:text-2xl font-black tracking-tight">
              Indique novos Instrutores e ganhe 10% + Pontos!
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100/90 max-w-2xl">
              Compartilhe seu código exclusivo para <strong>cadastro de novos instrutores</strong> (não se aplica a
              alunos). Você ganha <strong>10% sobre a 1ª mensalidade confirmada</strong> +{' '}
              <strong>1.000 pontos por cadastro</strong> (ao bater 20 no mês, ganha +50% de bônus!).
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5 shrink-0 min-w-[240px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200 block">
              Seu Código Exclusivo de Indicação
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-lg font-black text-amber-300 tracking-wide">
                {partner.codigoIndicacao}
              </span>
              <button
                type="button"
                onClick={() => copyText(partner.codigoIndicacao, 'Código de indicação')}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                title="Copiar código"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'Link de indicação')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copiar Link Direto de Cadastro</span>
            </button>
          </div>
        </div>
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

      {/* KPIs de Comissões & Pontuação */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card Pontos 50.000 -> 1 Ano Grátis */}
        <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase text-amber-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Saldo de Pontos (Ciclo 24m)
            </span>
            <span className="text-xs font-mono font-bold text-amber-700">{progressPct}%</span>
          </div>
          <div className="text-3xl font-black text-slate-900">
            {pointsSummary.saldoPontosDisponiveis.toLocaleString('pt-BR')}{' '}
            <span className="text-xs font-bold text-slate-500">/ 50.000 pts</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-600">
            {pointsSummary.cicloExpiraEm
              ? `Validade do ciclo de 24 meses: até ${new Date(pointsSummary.cicloExpiraEm).toLocaleDateString('pt-BR')} (${pointsSummary.diasRestantesCiclo} dias).`
              : 'Seu ciclo de 24 meses inicia no primeiro cadastro de instrutor confirmado.'}
          </p>
          <button
            type="button"
            disabled={!pointsSummary.podeGerarVoucherAnual || redeeming}
            onClick={handleRedeemAnnualVoucher}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed"
          >
            {redeeming
              ? 'Gerando Cupom...'
              : pointsSummary.podeGerarVoucherAnual
                ? 'Gerar Cupom 100% OFF (1 Ano Grátis)'
                : pointsSummary.motivoBloqueioVoucher || 'Acumule 50.000 pts para resgatar'}
          </button>
        </div>

        {/* Card Meta Mensal de 20 Cadastros = +50% Bônus */}
        <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase text-indigo-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
              Meta Mensal (+50% Bônus)
            </span>
            <span className="text-xs font-mono font-bold text-indigo-700">
              {pointsSummary.mesAtualBreakdown.indicadosConfirmados}/20
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {pointsSummary.mesAtualBreakdown.pontosTotaisMes.toLocaleString('pt-BR')}{' '}
            <span className="text-xs font-bold text-slate-500">pts em {pointsSummary.mesAtualBreakdown.mesRef}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500 transition-all"
              style={{ width: `${monthProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-600">
            {pointsSummary.mesAtualBreakdown.bonus50Aplicado
              ? `Meta batida! Você ganhou +${pointsSummary.mesAtualBreakdown.pontosBonus.toLocaleString('pt-BR')} pts extras (+50% de bônus) neste mês!`
              : `Faltam ${Math.max(0, MONTHLY_BONUS_THRESHOLD - pointsSummary.mesAtualBreakdown.indicadosConfirmados)} cadastro(s) confirmado(s) neste mês para ganhar +50% de bônus (20 = 30.000 pts)!`}
          </p>
        </div>

        {/* Card Comissões 10% */}
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs space-y-3">
          <span className="text-xs font-extrabold uppercase text-emerald-900 flex items-center gap-1.5">
            <DollarSign className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            Minhas Comissões (10% · 1ª Mensal.)
          </span>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">A Receber (Liberado):</p>
            <p className="text-2xl font-black text-blue-700">{formatCurrencyBRL(totalLiberado)}</p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total Já Recebido:</span>
            <strong className="font-mono text-emerald-700">{formatCurrencyBRL(totalPago)}</strong>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Total de Indicados:</span>
            <strong className="font-mono text-slate-900">{myReferrals.length}</strong>
          </div>
        </div>
      </div>

      {/* Meus Vouchers 100% 1 Ano */}
      {myVouchers.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-300 p-4 space-y-2">
          <h3 className="text-xs font-extrabold uppercase text-amber-950">
            Meus Cupons de 100% OFF (1 Ano Grátis)
          </h3>
          {myVouchers.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-amber-200 text-xs">
              <div>
                <span className="font-mono font-black text-amber-900 text-sm">{v.codigo}</span>
                <span className="ml-2 text-slate-600">
                  100% OFF por 12 meses · Válido até {new Date(v.validoAte).toLocaleDateString('pt-BR')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyText(v.codigo, 'Cupom anual')}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer"
              >
                Copiar Cupom
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Lista de Instrutores que entraram pelo meu código (por data/mês) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Instrutores Cadastrados pelo Meu Código ({filteredReferrals.length})</span>
          </h3>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="TODOS">Todos os Meses</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  Mês {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredReferrals.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Nenhum instrutor cadastrado ainda com o seu código. Compartilhe seu link acima para começar!
          </p>
        ) : (() => {
          const { pageItems: pagedReferrals, safePage: safeRefPage } = paginateList(
            filteredReferrals,
            referralsPage,
            referralsPageSize
          );
          return (
          <div className="space-y-3">
          <div className="responsive-table-wrap">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2 pr-3">Data / Mês</th>
                  <th className="py-2 pr-3">Instrutor</th>
                  <th className="py-2 pr-3">Cidade</th>
                  <th className="py-2 pr-3">Plano</th>
                  <th className="py-2 pr-3">Comissão 10%</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedReferrals.map((ref) => (
                  <tr key={ref.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 whitespace-nowrap font-mono">
                      {new Date(ref.dataCadastro).toLocaleDateString('pt-BR')} ({ref.mesCadastro})
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{ref.instrutorNome}</td>
                    <td className="py-2.5 pr-3">{ref.instrutorCidadeUf}</td>
                    <td className="py-2.5 pr-3 font-semibold">{ref.planoContratado}</td>
                    <td className="py-2.5 pr-3 font-mono font-extrabold text-emerald-700">
                      {formatCurrencyBRL(ref.valorComissaoCentavos)}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      {ref.status === 'AGUARDANDO_1A_MENSALIDADE' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          Aguardando 1ª Mensalidade
                        </span>
                      )}
                      {ref.status === 'COMISSAO_LIBERADA' && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-bold">
                          Liberada (+1.000 pts)
                        </span>
                      )}
                      {ref.status === 'COMISSAO_PAGA' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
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
            totalItems={filteredReferrals.length}
            currentPage={safeRefPage}
            pageSize={referralsPageSize}
            onPageChange={setReferralsPage}
            onPageSizeChange={setReferralsPageSize}
            itemLabel="indicação(ões)"
            compact
          />
          </div>
          );
        })()}
      </div>

      {/* Meus Recibos de Comissão em PDF */}
      {myPayments.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900">
            Meus Recibos de Comissão Recebidos ({myPayments.length})
          </h3>
          <div className="space-y-2">
            {myPayments.map((pay) => (
              <div
                key={pay.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs"
              >
                <div>
                  <span className="font-mono font-black text-slate-900">{pay.codigoAutenticidade}</span>
                  <span className="ml-2 text-slate-600">
                    Mês {pay.mesReferencia} · {pay.quantidadeIndicados} indicado(s) ·{' '}
                    <strong className="text-emerald-800">{formatCurrencyBRL(pay.valorTotalComissaoCentavos)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(pay)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer self-start sm:self-center"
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
  );
};
