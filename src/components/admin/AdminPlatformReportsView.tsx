import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Scale,
  RefreshCw,
  CheckCircle2,
  Clock,
  Phone,
  User,
  MessageSquare,
} from 'lucide-react';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import {
  getPlatformReports,
  PLATFORM_REPORTS_UPDATED_EVENT,
  PlatformReport,
  REPORT_CATEGORY_LABELS,
  REPORT_RELATION_LABELS,
  REPORT_STATUS_LABELS,
  ReportStatus,
  syncPlatformReportsFromCloud,
  updatePlatformReportStatus,
} from '../../lib/platformReports';

interface AdminPlatformReportsViewProps {
  currentUserName: string;
}

export const AdminPlatformReportsView: React.FC<AdminPlatformReportsViewProps> = ({
  currentUserName,
}) => {
  const [reports, setReports] = useState<PlatformReport[]>(() => getPlatformReports());
  const [syncing, setSyncing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('TODOS');
  const [reportsPage, setReportsPage] = useState<number>(1);
  const [reportsPageSize, setReportsPageSize] = useState<number>(10);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string>('');

  const refreshLocal = () => setReports(getPlatformReports());

  const handleSync = async () => {
    setSyncing(true);
    try {
      const merged = await syncPlatformReportsFromCloud();
      setReports(merged);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    handleSync();
    window.addEventListener(PLATFORM_REPORTS_UPDATED_EVENT, refreshLocal);
    return () => window.removeEventListener(PLATFORM_REPORTS_UPDATED_EVENT, refreshLocal);
  }, []);

  const handleStatusChange = async (report: PlatformReport, nextStatus: ReportStatus) => {
    const parecer = notesById[report.id] ?? report.parecerJuridico ?? '';
    await updatePlatformReportStatus(report.id, nextStatus, parecer, currentUserName);
    refreshLocal();
    setFeedback(`Protocolo ${report.protocolo} atualizado para "${REPORT_STATUS_LABELS[nextStatus]}".`);
    window.setTimeout(() => setFeedback(''), 3500);
  };

  const filtered = reports.filter((r) => filterStatus === 'TODOS' || r.status === filterStatus);
  const pendingCount = reports.filter((r) => r.status === 'PENDENTE').length;

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-extrabold">
              Canal de Denúncias · Departamento Jurídico ({reports.length})
            </h3>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black">
                {pendingCount} pendente(s)
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300">
            Notificações recebidas pelo site público (Guia de Denúncia) e pelo assistente 3D Turbo AD para análise
            jurídica e providências administrativas internas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{syncing ? 'Sincronizando...' : 'Atualizar Denúncias'}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Filtros de status */}
      <div className="flex flex-wrap gap-2">
        {(['TODOS', 'PENDENTE', 'EM_ANALISE_JURIDICA', 'PROVIDENCIA_TOMADA', 'ARQUIVADA'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              filterStatus === st
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st === 'TODOS' ? `Todas (${reports.length})` : REPORT_STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-700">Nenhuma denúncia encontrada neste filtro.</p>
          <p className="text-xs text-slate-500">
            Quando um aluno ou instrutor registrar uma ocorrência no site ou pelo mascote Turbo AD, ela aparecerá aqui
            automaticamente com protocolo.
          </p>
        </div>
      ) : (() => {
        const { pageItems: pagedReports, safePage: safeRepPage } = paginateList(
          filtered,
          reportsPage,
          reportsPageSize
        );
        return (
        <div className="space-y-3">
          {pagedReports.map((rep) => (
            <article
              key={rep.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-sky-300 font-mono text-xs font-extrabold">
                    {rep.protocolo}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      rep.status === 'PENDENTE'
                        ? 'bg-amber-100 text-amber-900'
                        : rep.status === 'EM_ANALISE_JURIDICA'
                          ? 'bg-blue-100 text-blue-900'
                          : rep.status === 'PROVIDENCIA_TOMADA'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {REPORT_STATUS_LABELS[rep.status]}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    {rep.origem === 'MASCOTE_TURBO_AD' ? 'Via Mascote Turbo AD' : 'Via Guia do Site'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{new Date(rep.criadoEm).toLocaleString('pt-BR')}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1">
                  <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    <span>Denunciante ({REPORT_RELATION_LABELS[rep.tipoRelacao]})</span>
                  </p>
                  <p className="text-slate-700 font-semibold">{rep.denuncianteNome}</p>
                  <p className="text-slate-600 flex items-center gap-1">
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    <span>{rep.denuncianteTelefone}</span>
                    {rep.denuncianteEmail ? ` · ${rep.denuncianteEmail}` : ''}
                  </p>
                  {rep.denuncianteCidadeUf && <p className="text-slate-500">{rep.denuncianteCidadeUf}</p>}
                </div>

                <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="font-extrabold text-amber-950">Envolvido / Denunciado</p>
                    {rep.denunciadoEncontradoNaPlataforma && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Localizado na plataforma
                      </span>
                    )}
                  </div>
                  <p className="text-slate-900 font-semibold">{rep.denunciadoNome}</p>
                  <p className="text-slate-700">
                    Categoria: <strong>{REPORT_CATEGORY_LABELS[rep.categoria]}</strong>
                  </p>
                  {(rep.denunciadoTelefone || rep.denunciadoCidadeUf || rep.dataOcorrido) && (
                    <p className="text-slate-600">
                      {[rep.denunciadoTelefone, rep.denunciadoCidadeUf, rep.dataOcorrido ? `Fato: ${rep.dataOcorrido}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 whitespace-pre-line">
                <span className="font-bold text-slate-600 block mb-1 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Relato registrado (ciência da isenção legal confirmada):</span>
                </span>
                {rep.descricao}
              </div>

              {/* Ação do Departamento Jurídico */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <input
                  type="text"
                  value={notesById[rep.id] ?? rep.parecerJuridico ?? ''}
                  onChange={(e) => setNotesById((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                  placeholder="Parecer / providência interna do Departamento Jurídico..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                />
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStatusChange(rep, 'EM_ANALISE_JURIDICA')}
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Em Análise
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(rep, 'PROVIDENCIA_TOMADA')}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Providência Tomada
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(rep, 'ARQUIVADA')}
                    className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    Arquivar
                  </button>
                </div>
              </div>
            </article>
          ))}
          <ListPaginationBar
            totalItems={filtered.length}
            currentPage={safeRepPage}
            pageSize={reportsPageSize}
            onPageChange={setReportsPage}
            onPageSizeChange={setReportsPageSize}
            itemLabel="denúncia(s)"
          />
        </div>
        );
      })()}
    </div>
  );
};
