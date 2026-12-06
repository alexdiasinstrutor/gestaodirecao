import React, { useEffect } from 'react';
import { BookOpen, Download, ExternalLink, ShieldCheck, X, FileText, CheckCircle2 } from 'lucide-react';
import type { UserRole } from '../../types';
import { getAuthorizedManualsForRole, type SystemManualEntry } from '../../lib/systemManuals';

interface SystemManualsModalProps {
  isOpen: boolean;
  onClose: () => void;
  role?: UserRole | null;
}

const ACCENT_STYLES: Record<
  SystemManualEntry['accent'],
  {
    badge: string;
    border: string;
    iconBg: string;
    primaryBtn: string;
  }
> = {
  emerald: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    border: 'border-emerald-200/80 hover:border-emerald-300',
    iconBg: 'bg-emerald-100 text-emerald-700',
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  blue: {
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    border: 'border-blue-200/80 hover:border-blue-300',
    iconBg: 'bg-blue-100 text-blue-700',
    primaryBtn: 'bg-blue-600 hover:bg-blue-700 text-white',
  },
  purple: {
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
    border: 'border-purple-200/80 hover:border-purple-300',
    iconBg: 'bg-purple-100 text-purple-700',
    primaryBtn: 'bg-purple-600 hover:bg-purple-700 text-white',
  },
};

export const SystemManualsModal: React.FC<SystemManualsModalProps> = ({ isOpen, onClose, role }) => {
  const manuals = getAuthorizedManualsForRole(role);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isMaster = role === 'SUPER_ADMIN';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-manuals-modal-title"
    >
      <div
        className="bg-white text-slate-900 rounded-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header fixo */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h2 id="system-manuals-modal-title" className="text-base sm:text-lg font-bold leading-tight truncate">
                {isMaster ? 'Manuais Oficiais do Sistema (Todos os Perfis)' : 'Manual Oficial do Sistema'}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Documentação ilustrada em 300 DPI com Sumário e Índice Remissivo (A–Z) clicáveis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de manuais"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com rolagem interna */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50/60">
          {isMaster && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-xs">
              <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <p>
                <strong>Acesso Master habilitado:</strong> como Administrador Master, você possui acesso irrestrito aos{' '}
                <strong>3 manuais oficiais</strong> (Administrador, Instrutor/CFC e Aluno). Alunos visualizam apenas o
                Manual do Aluno e Instrutores visualizam apenas o Manual do Instrutor.
              </p>
            </div>
          )}

          {manuals.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-600">
              Nenhum manual disponível para o perfil atual.
            </div>
          ) : (
            <div className="space-y-3.5">
              {manuals.map((manual) => {
                const styles = ACCENT_STYLES[manual.accent];
                return (
                  <div
                    key={manual.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 shadow-xs transition-all ${styles.border}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}
                        >
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-slate-900">{manual.title}</h3>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${styles.badge}`}
                            >
                              {manual.audience}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {manual.pages} páginas · PDF
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-500 mt-0.5">{manual.subtitle}</p>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 mt-3 leading-relaxed">{manual.description}</p>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                      {manual.highlights.map((item) => (
                        <span key={item} className="inline-flex items-center gap-1 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{item}</span>
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <a
                        href={manual.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors ${styles.primaryBtn}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir Manual (PDF)</span>
                      </a>
                      <a
                        href={manual.url}
                        download={manual.fileName}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar PDF</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rodapé fixo */}
        <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            Gestão AD (Auto Direção) v9.0 · Pressione <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px]">Esc</kbd> para fechar
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
