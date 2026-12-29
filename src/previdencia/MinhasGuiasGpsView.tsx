import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Paperclip,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { formatCurrencyBRL, formatDateBR } from '../lib/validation';
import { Organization, User } from '../types';
import {
  GPS_OFFICIAL_LINKS,
  GpsActor,
  GpsAttachmentRecord,
  GpsIncomeSource,
  GpsPlanType,
  attachGpsReceipt,
  buildAnnualGpsPanel,
  exportGpsAnnualCsv,
  getGpsProfile,
  getGpsRuleForCompetence,
  registerGpsPayment,
  removeGpsAttachment,
  saveGpsProfile,
  setCompetenceCnisVerified,
  syncGpsFromSupabase,
} from './gpsEngine';

interface MinhasGuiasGpsViewProps {
  currentOrg: Organization;
  currentUser: User;
  initialYear?: number;
}

export const MinhasGuiasGpsView: React.FC<MinhasGuiasGpsViewProps> = ({
  currentOrg,
  currentUser,
  initialYear = 2026,
}) => {
  const actor: GpsActor = useMemo(
    () => ({
      userId: currentUser.id,
      organizationId: currentOrg.id,
      role: currentUser.papel,
    }),
    [currentOrg.id, currentUser.id, currentUser.papel]
  );

  const [year, setYear] = useState(initialYear);
  const [refreshTick, setRefreshTick] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    void syncGpsFromSupabase(actor).then((ok) => {
      if (ok && mounted) setRefreshTick((t) => t + 1);
    });
    return () => {
      mounted = false;
    };
  }, [actor]);

  const profile = useMemo(() => getGpsProfile(actor), [actor, refreshTick]);
  const panel = useMemo(() => buildAnnualGpsPanel(actor, year), [actor, year, refreshTick]);

  const [tipoPerfil, setTipoPerfil] = useState<GpsPlanType>(profile.tipoPerfil);
  const [fonteRenda, setFonteRenda] = useState<GpsIncomeSource>(profile.fonteRenda);
  const [codigoPadrao, setCodigoPadrao] = useState(profile.codigoPadrao);
  const [lembretesOptIn, setLembretesOptIn] = useState(profile.lembretesOptIn);

  // Modal Registrar Pagamento + Anexo
  const [showPayModal, setShowPayModal] = useState(false);
  const [payCompetencia, setPayCompetencia] = useState(`12/${year}`);
  const [payDataEfetiva, setPayDataEfetiva] = useState(() => new Date().toISOString().slice(0, 10));
  const [payCodigo, setPayCodigo] = useState(profile.codigoPadrao);
  const [payPrincipalStr, setPayPrincipalStr] = useState('178.31');
  const [payJurosStr, setPayJurosStr] = useState('0');
  const [payMultaStr, setPayMultaStr] = useState('0');
  const [payCanal, setPayCanal] = useState('');
  const [payObs, setPayObs] = useState('');
  const [pendingFile, setPendingFile] = useState<{
    name: string;
    mimeType: GpsAttachmentRecord['mimeType'];
    bytes: Uint8Array;
    dataUrlPreview?: string;
  } | null>(null);

  const [previewAttachment, setPreviewAttachment] = useState<GpsAttachmentRecord | null>(null);

  useEscapeKey(() => {
    if (previewAttachment) setPreviewAttachment(null);
    else if (showPayModal) setShowPayModal(false);
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    saveGpsProfile(actor, {
      tipoPerfil,
      fonteRenda,
      codigoPadrao: tipoPerfil === 'MEI_DAS' ? 'DAS' : codigoPadrao,
      lembretesOptIn: tipoPerfil === 'MEI_DAS' ? false : lembretesOptIn,
    });
    setRefreshTick((t) => t + 1);
    setFeedback({ type: 'ok', text: 'Perfil previdenciário salvo com sucesso.' });
  };

  const handleOpenPayModal = (competencia: string, defaultCentavos: number, code: string) => {
    setPayCompetencia(competencia);
    setPayCodigo(code);
    setPayPrincipalStr((defaultCentavos / 100).toFixed(2));
    setPayJurosStr('0');
    setPayMultaStr('0');
    setPendingFile(null);
    setShowPayModal(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    const reader = new FileReader();
    reader.onload = () => {
      setPendingFile({
        name: file.name,
        mimeType: file.type as GpsAttachmentRecord['mimeType'],
        bytes: buf,
        dataUrlPreview: typeof reader.result === 'string' ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRegisterPayment = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const principalCentavos = Math.round(Number(payPrincipalStr.replace(',', '.') || 0) * 100);
      const jurosCentavos = Math.round(Number(payJurosStr.replace(',', '.') || 0) * 100);
      const multaCentavos = Math.round(Number(payMultaStr.replace(',', '.') || 0) * 100);

      const created = registerGpsPayment(actor, {
        competencia: payCompetencia,
        dataEfetiva: payDataEfetiva,
        codigoGps: payCodigo,
        valorPrincipalCentavos: principalCentavos,
        jurosCentavos,
        multaCentavos,
        canalOpcional: payCanal,
        observacoes: payObs,
      });

      if (pendingFile) {
        const attRes = attachGpsReceipt(actor, created.id, pendingFile);
        if (!attRes.ok) {
          setFeedback({ type: 'err', text: `Pagamento salvo, porém anexo rejeitado: ${attRes.error}` });
          setShowPayModal(false);
          setRefreshTick((t) => t + 1);
          return;
        }
      }

      setShowPayModal(false);
      setRefreshTick((t) => t + 1);
      setFeedback({ type: 'ok', text: `Pagamento externo registrado para ${payCompetencia}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao registrar pagamento.',
      });
    }
  };

  const handleDownloadCsv = () => {
    const csv = exportGpsAnnualCsv(panel);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Minhas_Guias_GPS_${year}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const rulePreview = getGpsRuleForCompetence(`01/${year}`);

  return (
    <div className="space-y-5">
      {/* Aviso de Emissão Assistida (Zero pagamento interno) */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              Controle Assistido de Guias GPS — Sem Processamento Financeiro no App
            </p>
            <p>
              O Gestão AD não recebe valores de INSS, não gera PIX/boleto de GPS e não coleta senha do Gov.br.
              Emita a guia no canal oficial da Receita/Meu INSS, pague no seu banco e registre aqui o pagamento e o comprovante.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href={GPS_OFFICIAL_LINKS.sal}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Emitir GPS no site oficial (SAL)
          </a>
          <a
            href={GPS_OFFICIAL_LINKS.meuInss}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Conferir no Meu INSS (CNIS)
          </a>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Fechar
          </button>
        </div>
      )}

      {/* Perfil Previdenciário */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Perfil Previdenciário &amp; Enquadramento</h3>
            <p className="text-slate-500">
              Regra de referência ({year}): {rulePreview.fonteNormativa}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
            Atualizado em {formatDateBR(rulePreview.atualizadoEm)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Enquadramento / Plano</label>
            <select
              value={tipoPerfil}
              onChange={(e) => {
                const v = e.target.value as GpsPlanType;
                setTipoPerfil(v);
                if (v === 'CI_SIMPLIFICADO') setCodigoPadrao('1163');
                else if (v === 'CI_NORMAL') setCodigoPadrao('1007');
                else if (v === 'MEI_DAS') setCodigoPadrao('DAS');
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="CI_SIMPLIFICADO">CI Plano Simplificado (11% piso · Cód. 1163)</option>
              <option value="CI_NORMAL">CI Plano Normal (20% · Cód. 1007)</option>
              <option value="MEI_DAS">MEI (Recolhimento via DAS — sem GPS)</option>
              <option value="CLT_CONCOMITANTE">CLT + Autônomo Concomitante</option>
              <option value="A_VERIFICAR">A Verificar com Contador / Fonte Pagadora</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fonte de Renda Principal</label>
            <select
              value={fonteRenda}
              onChange={(e) => setFonteRenda(e.target.value as GpsIncomeSource)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="CONTA_PROPRIA_PF">PF por conta própria (alunos)</option>
              <option value="SERVICO_PJ">Prestação de serviço a PJ/CFC</option>
              <option value="CLT_CONCOMITANTE">CLT concomitante</option>
              <option value="MEI">MEI</option>
              <option value="OUTRO_CI">Contribuinte Individual (outro)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Código GPS Padrão</label>
            <input
              type="text"
              value={codigoPadrao}
              onChange={(e) => setCodigoPadrao(e.target.value)}
              disabled={tipoPerfil === 'MEI_DAS'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div className="flex items-end justify-between gap-2">
            {tipoPerfil !== 'MEI_DAS' && (
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={lembretesOptIn}
                  onChange={(e) => setLembretesOptIn(e.target.checked)}
                />
                Lembretes (7, 3, 1 e dia 15)
              </label>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer ml-auto"
            >
              Salvar Perfil
            </button>
          </div>
        </div>
      </form>

      {/* KPIs + Painel Anual 12 Competências */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Painel Anual de Competências GPS</h3>
            <select
              aria-label="Ano do painel GPS"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold"
            >
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV (Kit Contador)
            </button>
            <button
              type="button"
              onClick={() =>
                handleOpenPayModal(
                  `${String(new Date().getMonth() + 1).padStart(2, '0')}/${year}`,
                  rulePreview.ciSimplificado11Centavos,
                  profile.codigoPadrao
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Registrar Pagamento
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-500 font-semibold block">Estimado no Ano</span>
            <strong className="text-base text-slate-900 font-mono">
              {formatCurrencyBRL(panel.totalPrevistoCentavos)}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-emerald-700 font-semibold block">Informado como Pago</span>
            <strong className="text-base text-emerald-900 font-mono">
              {formatCurrencyBRL(panel.totalInformadoPagoCentavos)}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-amber-700 font-semibold block">Pendente</span>
            <strong className="text-base text-amber-900 font-mono">
              {formatCurrencyBRL(panel.totalPendenteCentavos)}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
            <span className="text-rose-700 font-semibold block">Competências em Atraso</span>
            <strong className="text-base text-rose-900 font-mono">{panel.atrasosCount}</strong>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 uppercase">
              <tr>
                <th className="px-3 py-2.5">Competência</th>
                <th className="px-3 py-2.5">Vencimento</th>
                <th className="px-3 py-2.5">Cód.</th>
                <th className="px-3 py-2.5">Estimado</th>
                <th className="px-3 py-2.5">Informado Pago</th>
                <th className="px-3 py-2.5">Status / CNIS</th>
                <th className="px-3 py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {panel.rows.map((r) => (
                <tr key={r.competencia} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-bold">{r.competencia}</td>
                  <td className="px-3 py-2">{formatDateBR(r.vencimento)}</td>
                  <td className="px-3 py-2 font-mono">{r.codigoGps}</td>
                  <td className="px-3 py-2">{formatCurrencyBRL(r.estimadoCentavos)}</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">
                    {formatCurrencyBRL(r.informadoPagoCentavos)}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        r.status === 'CONFERIDO_NO_CNIS' || r.status === 'COMPROVANTE_ANEXADO'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.status === 'PAGAMENTO_INFORMADO'
                          ? 'bg-blue-100 text-blue-800'
                          : r.emAtraso
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleOpenPayModal(r.competencia, r.estimadoCentavos, r.codigoGps)}
                      className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                    >
                      Registrar
                    </button>
                    {r.anexos.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="inline-flex items-center gap-0.5 text-blue-700 hover:underline font-semibold cursor-pointer"
                      >
                        <Paperclip className="w-3 h-3" />
                        Ver Anexo
                      </button>
                    ))}
                    {r.pagamentos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompetenceCnisVerified(
                            actor,
                            r.competencia,
                            r.status !== 'CONFERIDO_NO_CNIS'
                          );
                          setRefreshTick((t) => t + 1);
                        }}
                        className="text-slate-700 hover:underline font-semibold cursor-pointer"
                      >
                        {r.status === 'CONFERIDO_NO_CNIS' ? 'Desmarcar CNIS' : 'Confirmar CNIS'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL REGISTRAR PAGAMENTO + ANEXO */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-600" />
                Registrar Pagamento Externo GPS
              </h3>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegisterPayment} className="flex flex-col min-h-0 flex-1">
              <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Competência (MM/AAAA)</label>
                    <input
                      type="text"
                      value={payCompetencia}
                      onChange={(e) => setPayCompetencia(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Data Efetiva do Pagamento</label>
                    <input
                      type="date"
                      value={payDataEfetiva}
                      onChange={(e) => setPayDataEfetiva(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Código GPS</label>
                    <input
                      type="text"
                      value={payCodigo}
                      onChange={(e) => setPayCodigo(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Principal (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={payPrincipalStr}
                      onChange={(e) => setPayPrincipalStr(e.target.value)}
                      onBlur={() => {
                        const n = Number(payPrincipalStr);
                        setPayPrincipalStr(Number.isFinite(n) && n > 0 ? n.toFixed(2) : '0.00');
                      }}
                      required
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Juros / Multa (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={payJurosStr}
                      onChange={(e) => {
                        setPayJurosStr(e.target.value);
                        setPayMultaStr('0');
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Canal / Banco (opcional)</label>
                  <input
                    type="text"
                    value={payCanal}
                    onChange={(e) => setPayCanal(e.target.value)}
                    placeholder="Ex.: App Banco do Brasil / Caixa"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Observações</label>
                  <input
                    type="text"
                    value={payObs}
                    onChange={(e) => setPayObs(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50 space-y-1.5">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-emerald-600" />
                    Anexar Comprovante (JPEG, GIF, PNG, WebP ou PDF até 10 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/gif,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="block w-full text-xs"
                  />
                  {pendingFile && (
                    <p className="text-emerald-700 font-semibold">
                      Selecionado: {pendingFile.name} ({Math.round(pendingFile.bytes.byteLength / 1024)} KB)
                    </p>
                  )}
                </div>
              </div>
              <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Salvar Registro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW ANEXO */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
            <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                {previewAttachment.nomeOriginal}
              </div>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 text-center">
              {previewAttachment.dataUrlPreview && previewAttachment.mimeType.startsWith('image/') ? (
                <img
                  src={previewAttachment.dataUrlPreview}
                  alt={previewAttachment.nomeOriginal}
                  className="max-w-full max-h-[60dvh] mx-auto rounded-lg border border-slate-200"
                />
              ) : (
                <p className="text-xs text-slate-600 py-8">
                  Arquivo PDF/documento validado ({Math.round(previewAttachment.tamanhoBytes / 1024)} KB ·{' '}
                  {previewAttachment.mimeType}).
                </p>
              )}
            </div>
            <div className="shrink-0 px-5 py-3 border-t border-slate-200 flex justify-between bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  removeGpsAttachment(actor, previewAttachment.id);
                  setPreviewAttachment(null);
                  setRefreshTick((t) => t + 1);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover Anexo
              </button>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
