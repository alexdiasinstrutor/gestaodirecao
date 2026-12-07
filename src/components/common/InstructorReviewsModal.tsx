import React from 'react';
import { Star, X, Trophy, MessageSquareQuote, Calendar } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  getInstructorRatingSummary,
  InstructorReview,
  StarRating,
} from '../../lib/instructorReviews';

export interface InstructorReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructorId: string;
  instructorName: string;
  instructorCityUf?: string;
  reviews?: InstructorReview[];
  monthlyRankPosition?: number | null;
  annualRankPosition?: number | null;
}

export const InstructorReviewsModal: React.FC<InstructorReviewsModalProps> = ({
  isOpen,
  onClose,
  instructorId,
  instructorName,
  instructorCityUf,
  reviews,
  monthlyRankPosition,
  annualRankPosition,
}) => {
  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  const summary = getInstructorRatingSummary(instructorId, reviews, instructorName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instructor-reviews-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho fixo com média em destaque */}
        <div className="shrink-0 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 text-white px-5 py-4 border-b border-white/10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                  Avaliações Verificadas de Alunos
                </span>
                {monthlyRankPosition && monthlyRankPosition <= 3 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-extrabold">
                    <Trophy className="w-3 h-3" aria-hidden="true" />
                    Top #{monthlyRankPosition} do Mês
                  </span>
                )}
                {annualRankPosition && annualRankPosition <= 3 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[10px] font-extrabold">
                    <Trophy className="w-3 h-3" aria-hidden="true" />
                    Top #{annualRankPosition} do Ano
                  </span>
                )}
              </div>
              <h2 id="instructor-reviews-modal-title" className="text-base sm:text-lg font-extrabold truncate">
                {instructorName}
              </h2>
              {instructorCityUf && (
                <p className="text-xs text-slate-300 truncate">📍 {instructorCityUf}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar avaliações do instrutor"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {/* Resumo da nota + distribuição 5★ -> 1★ */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-4 text-center sm:border-r sm:border-slate-200 sm:pr-3">
              <div className="text-4xl font-black text-slate-900 tracking-tight">
                {summary.total > 0 ? summary.media.toFixed(1).replace('.', ',') : '—'}
              </div>
              <div className="mt-1 flex items-center justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(summary.media)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {summary.total === 0
                  ? 'Nenhuma avaliação ainda'
                  : `${summary.total} avaliação${summary.total > 1 ? 'ões' : ''}`}
              </p>
            </div>

            <div className="sm:col-span-8 space-y-1.5">
              {([5, 4, 3, 2, 1] as StarRating[]).map((star) => {
                const count = summary.distribuicao[star] || 0;
                const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-8 font-bold text-slate-700 flex items-center gap-0.5 shrink-0">
                      {star}
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-[11px] text-slate-500 shrink-0">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lista de avaliações individuais */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <MessageSquareQuote className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Avaliações Individuais dos Alunos</span>
            </h3>

            {summary.avaliacoes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-1.5">
                <Star className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-slate-700">
                  Este instrutor ainda não recebeu avaliações.
                </p>
                <p className="text-xs text-slate-500">
                  Alunos matriculados podem dar notas de 1 a 5 estrelas e deixar um comentário diretamente no Portal do
                  Aluno.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.avaliacoes.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-800 font-extrabold text-xs flex items-center justify-center shrink-0">
                          {rev.alunoNomeExibicao.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {rev.alunoNomeExibicao}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0" aria-label={`Nota ${rev.nota} de 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.nota ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>

                    {rev.comentario ? (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                        “{rev.comentario}”
                      </p>
                    ) : (
                      <p className="text-[11px] italic text-slate-400">Avaliação registrada sem comentário.</p>
                    )}

                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="w-3 h-3" aria-hidden="true" />
                      <span>{new Date(rev.atualizadoEm || rev.criadoEm).toLocaleDateString('pt-BR')}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Rodapé fixo */}
        <div className="shrink-0 px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
