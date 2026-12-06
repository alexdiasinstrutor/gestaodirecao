import React, { useEffect, useState } from 'react';
import { Star, Trophy, CheckCircle2, Send, Sparkles } from 'lucide-react';
import {
  getInstructorRatingSummary,
  getStudentReviewForInstructor,
  INSTRUCTOR_REVIEWS_UPDATED_EVENT,
  MAX_REVIEW_COMMENT_LENGTH,
  saveInstructorReview,
  syncInstructorReviewsFromCloud,
} from '../../lib/instructorReviews';
import { InstructorReviewsModal } from '../common/InstructorReviewsModal';

export interface StudentInstructorReviewCardProps {
  instructorId: string;
  instructorName: string;
  instructorCityUf?: string;
  studentId: string;
  studentName: string;
}

const STAR_LABELS: Record<number, string> = {
  1: '1 estrela — Precisa melhorar',
  2: '2 estrelas — Regular',
  3: '3 estrelas — Bom',
  4: '4 estrelas — Muito bom',
  5: '5 estrelas — Excelente!',
};

export const StudentInstructorReviewCard: React.FC<StudentInstructorReviewCardProps> = ({
  instructorId,
  instructorName,
  instructorCityUf,
  studentId,
  studentName,
}) => {
  const existing = getStudentReviewForInstructor(studentId, instructorId);
  const [nota, setNota] = useState<number>(existing?.nota || 5);
  const [hoverNota, setHoverNota] = useState<number>(0);
  const [comentario, setComentario] = useState<string>(existing?.comentario || '');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [summaryVersion, setSummaryVersion] = useState(0);
  const [showReviewsModal, setShowReviewsModal] = useState(false);

  useEffect(() => {
    syncInstructorReviewsFromCloud()
      .then(() => {
        const synced = getStudentReviewForInstructor(studentId, instructorId);
        if (synced) {
          setNota(synced.nota);
          setComentario(synced.comentario);
        }
        setSummaryVersion((v) => v + 1);
      })
      .catch(() => {});

    const onUpdate = () => setSummaryVersion((v) => v + 1);
    window.addEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, onUpdate);
  }, [studentId, instructorId]);

  const summary = React.useMemo(
    () => getInstructorRatingSummary(instructorId),
    [instructorId, summaryVersion]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedFeedback('');
    setSaving(true);
    try {
      await saveInstructorReview({
        instrutorId: instructorId,
        instrutorNome: instructorName,
        instrutorCidadeUf: instructorCityUf,
        alunoId: studentId,
        alunoNome: studentName,
        nota,
        comentario,
      });
      setSummaryVersion((v) => v + 1);
      setSavedFeedback('Avaliação registrada com sucesso! Obrigado por contribuir com o Ranking.');
      window.setTimeout(() => setSavedFeedback(''), 4500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar avaliação.');
    } finally {
      setSaving(false);
    }
  };

  const activeStar = hoverNota || nota;
  const remaining = MAX_REVIEW_COMMENT_LENGTH - comentario.length;

  return (
    <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white p-5 sm:p-6 shadow-xl border border-sky-400/20 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold uppercase">
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              Avalie seu Instrutor · Ranking Mensal &amp; Anual
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
            Como estão sendo suas aulas com {instructorName}?
          </h3>
          <p className="text-xs text-slate-300">
            Dê uma nota de 1 a 5 estrelas e deixe um comentário curto (até 100 caracteres) para ajudar outros alunos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReviewsModal(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-left transition-colors cursor-pointer shrink-0"
        >
          <Star className="w-5 h-5 fill-amber-400 text-amber-400 shrink-0" aria-hidden="true" />
          <div className="leading-tight">
            <span className="text-sm font-black text-white block">
              {summary.total > 0 ? `${summary.media.toFixed(1).replace('.', ',')} / 5` : 'Novo'}
            </span>
            <span className="text-[11px] text-sky-200">
              {summary.total > 0 ? `Ver ${summary.total} avaliação(ões)` : 'Seja o 1º a avaliar'}
            </span>
          </div>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5 bg-white/[0.06] rounded-2xl p-4 border border-white/10">
        {/* Seletor de 1 a 5 estrelas */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
            {[1, 2, 3, 4, 5].map((starValue) => {
              const filled = starValue <= activeStar;
              return (
                <button
                  key={starValue}
                  type="button"
                  role="radio"
                  aria-checked={nota === starValue}
                  aria-label={STAR_LABELS[starValue]}
                  onMouseEnter={() => setHoverNota(starValue)}
                  onMouseLeave={() => setHoverNota(0)}
                  onClick={() => setNota(starValue)}
                  className="p-1 rounded-xl hover:bg-white/10 transition-transform hover:scale-110 cursor-pointer"
                >
                  <Star
                    className={`w-8 h-8 transition-colors ${
                      filled ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{STAR_LABELS[activeStar]}</span>
          </span>
        </div>

        {/* Comentário limitado a 100 caracteres */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="student-review-comment" className="text-xs font-bold text-slate-200">
              Seu comentário sobre o instrutor (opcional)
            </label>
            <span
              className={`text-[11px] font-mono font-bold ${
                remaining <= 15 ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {comentario.length}/{MAX_REVIEW_COMMENT_LENGTH}
            </span>
          </div>
          <input
            id="student-review-comment"
            type="text"
            maxLength={MAX_REVIEW_COMMENT_LENGTH}
            value={comentario}
            onChange={(e) => setComentario(e.target.value.slice(0, MAX_REVIEW_COMMENT_LENGTH))}
            placeholder="Ex: Muito paciente, explica bem baliza e deixa super seguro no trânsito!"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        {errorMsg && (
          <p className="text-xs font-semibold text-red-300">{errorMsg}</p>
        )}
        {savedFeedback && (
          <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedFeedback}</span>
          </p>
        )}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-600 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{saving ? 'Salvando...' : existing ? 'Atualizar Minha Avaliação' : 'Enviar Avaliação'}</span>
          </button>
        </div>
      </form>

      <InstructorReviewsModal
        isOpen={showReviewsModal}
        onClose={() => setShowReviewsModal(false)}
        instructorId={instructorId}
        instructorName={instructorName}
        instructorCityUf={instructorCityUf}
      />
    </section>
  );
};
