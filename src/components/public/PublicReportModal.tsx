import React, { useState } from 'react';
import {
  ShieldAlert,
  X,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Send,
  FileWarning,
} from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  PlatformReport,
  REPORT_CATEGORY_LABELS,
  REPORT_RELATION_LABELS,
  ReportCategory,
  ReportRelationType,
  submitPlatformReport,
} from '../../lib/platformReports';

export interface PublicReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPolicyModal: () => void;
}

export const PublicReportModal: React.FC<PublicReportModalProps> = ({
  isOpen,
  onClose,
  onOpenPolicyModal,
}) => {
  const [tipoRelacao, setTipoRelacao] = useState<ReportRelationType>('ALUNO_CONTRA_INSTRUTOR');
  const [categoria, setCategoria] = useState<ReportCategory>('CONDUTA_INADEQUADA');
  const [denuncianteNome, setDenuncianteNome] = useState('');
  const [denuncianteTelefone, setDenuncianteTelefone] = useState('');
  const [denuncianteEmail, setDenuncianteEmail] = useState('');
  const [denuncianteCidadeUf, setDenuncianteCidadeUf] = useState('');
  const [denunciadoNome, setDenunciadoNome] = useState('');
  const [denunciadoTelefone, setDenunciadoTelefone] = useState('');
  const [denunciadoCidadeUf, setDenunciadoCidadeUf] = useState('');
  const [dataOcorrido, setDataOcorrido] = useState('');
  const [descricao, setDescricao] = useState('');
  const [aceitouIsencaoLegal, setAceitouIsencaoLegal] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdReport, setCreatedReport] = useState<PlatformReport | null>(null);

  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  const resetForm = () => {
    setTipoRelacao('ALUNO_CONTRA_INSTRUTOR');
    setCategoria('CONDUTA_INADEQUADA');
    setDenuncianteNome('');
    setDenuncianteTelefone('');
    setDenuncianteEmail('');
    setDenuncianteCidadeUf('');
    setDenunciadoNome('');
    setDenunciadoTelefone('');
    setDenunciadoCidadeUf('');
    setDataOcorrido('');
    setDescricao('');
    setAceitouIsencaoLegal(false);
    setErrorMsg('');
    setCreatedReport(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const { report } = await submitPlatformReport({
        tipoRelacao,
        categoria,
        denuncianteNome,
        denuncianteTelefone,
        denuncianteEmail,
        denuncianteCidadeUf,
        denunciadoNome,
        denunciadoTelefone,
        denunciadoCidadeUf,
        dataOcorrido,
        descricao,
        aceitouIsencaoLegal,
        origem: 'SITE_GUIA_DENUNCIA',
      });
      setCreatedReport(report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível registrar a denúncia. Verifique os campos.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlunoDenunciando = tipoRelacao === 'ALUNO_CONTRA_INSTRUTOR';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-report-title"
      onClick={handleClose}
    >
      <div
        className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header fixo */}
        <div className="shrink-0 bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="public-report-title" className="text-base sm:text-lg font-extrabold truncate">
                Guia de Denúncia · Aluno × Profissional
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Encaminhamento direto para avaliação do Departamento Jurídico
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar guia de denúncia"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo */}
        {createdReport ? (
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">Denúncia Protocolada com Sucesso</h3>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-sky-300 font-mono text-sm font-extrabold">
              <span>Protocolo: {createdReport.protocolo}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              A plataforma Gestão AD recebeu sua notificação e encaminhou o registro para análise do{' '}
              <strong>Departamento Jurídico</strong>, que avaliará as providências administrativas cabíveis dentro da
              plataforma.
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Lembramos que a Gestão AD é apenas uma ferramenta de gestão isenta de responsabilidade sobre os acordos e
              condutas entre Aluno e Instrutor. Em situações urgentes ou criminais, procure também as autoridades
              competentes.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
              >
                Concluir e Fechar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              {/* Aviso legal claro */}
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                <Scale className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>Isenção de Responsabilidade &amp; Sigilo (LGPD):</strong> A Gestão AD é apenas uma ferramenta
                  de gestão e não é corresponsável por condutas ou acordos entre Aluno × Instrutor. Seus dados
                  encaminhados serão <strong>preservados em sigilo e não serão divulgados</strong>, sendo utilizados
                  exclusivamente pelo <strong>Departamento Jurídico</strong> caso seja necessária intervenção.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Tipo de Relação + Categoria */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Quem está fazendo a denúncia? *
                  </label>
                  <select
                    value={tipoRelacao}
                    onChange={(e) => setTipoRelacao(e.target.value as ReportRelationType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    {(Object.keys(REPORT_RELATION_LABELS) as ReportRelationType[]).map((k) => (
                      <option key={k} value={k}>
                        {REPORT_RELATION_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Motivo / Categoria *
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value as ReportCategory)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    {(Object.keys(REPORT_CATEGORY_LABELS) as ReportCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {REPORT_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dados do Denunciante */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  1. Seus Dados ({isAlunoDenunciando ? 'Aluno Denunciante' : 'Denunciante'})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome completo *</label>
                    <input
                      type="text"
                      required
                      value={denuncianteNome}
                      onChange={(e) => setDenuncianteNome(e.target.value)}
                      placeholder="Seu nome completo"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp / Telefone *</label>
                    <input
                      type="tel"
                      required
                      value={denuncianteTelefone}
                      onChange={(e) => setDenuncianteTelefone(e.target.value)}
                      placeholder="(31) 99999-9999"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mail para contato jurídico *
                    </label>
                    <input
                      type="email"
                      required
                      value={denuncianteEmail}
                      onChange={(e) => setDenuncianteEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade / UF</label>
                    <input
                      type="text"
                      value={denuncianteCidadeUf}
                      onChange={(e) => setDenuncianteCidadeUf(e.target.value)}
                      placeholder="Ex: Belo Horizonte - MG"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Dados do Denunciado */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  2. Dados da Outra Parte ({isAlunoDenunciando ? 'Instrutor Denunciado' : 'Aluno / Envolvido'})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nome do {isAlunoDenunciando ? 'Instrutor' : 'Aluno / Envolvido'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={denunciadoNome}
                      onChange={(e) => setDenunciadoNome(e.target.value)}
                      placeholder="Nome completo ou apelido conhecido"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Telefone / WhatsApp (se souber)
                    </label>
                    <input
                      type="tel"
                      value={denunciadoTelefone}
                      onChange={(e) => setDenunciadoTelefone(e.target.value)}
                      placeholder="(31) 99999-9999"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade / Região</label>
                    <input
                      type="text"
                      value={denunciadoCidadeUf}
                      onChange={(e) => setDenunciadoCidadeUf(e.target.value)}
                      placeholder="Ex: Contagem - MG"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Data aproximada do fato</label>
                    <input
                      type="date"
                      value={dataOcorrido}
                      onChange={(e) => setDataOcorrido(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Relato */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  3. Relato detalhado do ocorrido *
                </label>
                <textarea
                  required
                  rows={4}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descreva com clareza o que aconteceu, datas, horários e informações relevantes para análise do Departamento Jurídico..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm resize-y"
                />
              </div>

              {/* Aceite Legal Obrigatório */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-100 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aceitouIsencaoLegal}
                  onChange={(e) => setAceitouIsencaoLegal(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-400 text-blue-600 shrink-0"
                />
                <span className="text-[11px] sm:text-xs text-slate-700 leading-relaxed">
                  Declaro que as informações acima são verdadeiras, tenho ciência da{' '}
                  <button
                    type="button"
                    onClick={onOpenPolicyModal}
                    className="text-blue-700 font-bold underline cursor-pointer"
                  >
                    Política de Responsabilidades &amp; LGPD
                  </button>{' '}
                  — compreendendo que a <strong>Gestão AD</strong> é apenas uma ferramenta de gestão isenta de
                  responsabilidade pela relação Aluno × Instrutor — e concordo que esta denúncia será analisada pelo{' '}
                  <strong>Departamento Jurídico</strong> da plataforma. *
                </span>
              </label>
            </div>

            {/* Rodapé fixo */}
            <div className="shrink-0 px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <FileWarning className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                <span>Protocolo sigiloso · LGPD</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Protocolando...' : 'Enviar para o Jurídico'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
