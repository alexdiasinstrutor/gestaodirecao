import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Star, Medal, Award, Sparkles } from 'lucide-react';
import {
  getAnnualInstructorRanking,
  getInstructorReviews,
  getMonthlyInstructorRanking,
  INSTRUCTOR_REVIEWS_UPDATED_EVENT,
  InstructorRankingEntry,
  InstructorReview,
  syncInstructorReviewsFromCloud,
} from '../../lib/instructorReviews';
import { InstructorReviewsModal } from './InstructorReviewsModal';

export interface InstructorRankingBoardProps {
  compact?: boolean;
  onOpenFindInstructorMap?: () => void;
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const InstructorRankingBoard: React.FC<InstructorRankingBoardProps> = ({
  compact = false,
  onOpenFindInstructorMap,
}) => {
  const [period, setPeriod] = useState<'MES' | 'ANO'>('MES');
  const [reviews, setReviews] = useState<InstructorReview[]>(() => getInstructorReviews());
  const [selectedInstructor, setSelectedInstructor] = useState<InstructorRankingEntry | null>(null);

  useEffect(() => {
    const refresh = () => setReviews(getInstructorReviews());
    syncInstructorReviewsFromCloud().then(setReviews).catch(() => {});
    window.addEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, refresh);
  }, []);

  const now = new Date();
  const currentMonthLabel = `${MONTH_NAMES_PT[now.getMonth()]} / ${now.getFullYear()}`;
  const currentYear = now.getFullYear();

  const monthlyRanking = useMemo(() => getMonthlyInstructorRanking(undefined, reviews, 6), [reviews]);
  const annualRanking = useMemo(() => getAnnualInstructorRanking(currentYear, reviews, 6), [reviews, currentYear]);
  const activeRanking = period === 'MES' ? monthlyRanking : annualRanking;

  const getRankBadgeStyle = (pos: number) => {
    if (pos === 1) {
      return {
        card: 'bg-gradient-to-br from-amber-50 via-yellow-50/70 to-white border-amber-400 ring-2 ring-amber-400/25',
        pill: 'bg-amber-400 text-slate-950',
        label: '1º Lugar · Ouro',
        icon: Trophy,
      };
    }
    if (pos === 2) {
      return {
        card: 'bg-gradient-to-br from-slate-100 via-white to-white border-slate-300',
        pill: 'bg-slate-300 text-slate-900',
        label: '2º Lugar · Prata',
        icon: Medal,
      };
    }
    if (pos === 3) {
      return {
        card: 'bg-gradient-to-br from-orange-50/70 via-white to-white border-orange-300',
        pill: 'bg-orange-300 text-slate-950',
        label: '3º Lugar · Bronze',
        icon: Award,
      };
    }
    return {
      card: 'bg-white border-slate-200',
      pill: 'bg-slate-900 text-white',
      label: `${pos}º Lugar`,
      icon: Star,
    };
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            Ranking Oficial de Instrutores · Notas 1 a 5 ★
          </span>
          <h2
            className={
              compact
                ? 'text-sm sm:text-base font-extrabold text-slate-900'
                : 'text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'
            }
          >
            Melhores Instrutores {period === 'MES' ? `de ${currentMonthLabel}` : `do Ano ${currentYear}`}
          </h2>
          {!compact && (
            <p className="text-xs sm:text-sm text-slate-600">
              Avaliações reais feitas pelos alunos na plataforma. Clique nas estrelas de qualquer instrutor para ler os
              comentários individuais.
            </p>
          )}
        </div>

        {/* Alternador Mês / Ano */}
        <div
          className="inline-flex p-1 rounded-2xl bg-slate-200/80 border border-slate-300/70 self-start sm:self-auto shrink-0"
          role="tablist"
          aria-label="Período do ranking de instrutores"
        >
          <button
            type="button"
            role="tab"
            aria-selected={period === 'MES'}
            onClick={() => setPeriod('MES')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              period === 'MES'
                ? 'bg-slate-950 text-amber-300 shadow-xs'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            Melhor do Mês
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'ANO'}
            onClick={() => setPeriod('ANO')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              period === 'ANO'
                ? 'bg-slate-950 text-sky-300 shadow-xs'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            Ranking Anual {currentYear}
          </button>
        </div>
      </div>

      {activeRanking.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            Ranking {period === 'MES' ? `de ${currentMonthLabel}` : `de ${currentYear}`} em formação!
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto">
            Assim que os alunos avaliarem seus instrutores com notas de 1 a 5 estrelas no Portal do Aluno, o pódio dos
            melhores instrutores do mês e do ano aparece automaticamente aqui e no mapa de busca.
          </p>
          {onOpenFindInstructorMap && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenFindInstructorMap}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
              >
                Buscar Instrutores no Mapa
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-3' : 'md:grid-cols-3'} gap-3.5`}>
          {activeRanking.map((entry) => {
            const style = getRankBadgeStyle(entry.posicao);
            const Icon = style.icon;
            return (
              <article
                key={entry.instrutorId}
                className={`rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3 transition-all hover:shadow-md ${style.card}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${style.pill}`}>
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{style.label}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {entry.totalAvaliacoes} aval.
                    </span>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                      {entry.instrutorNome}
                    </h3>
                    {entry.instrutorCidadeUf && (
                      <p className="text-xs text-slate-500 truncate">📍 {entry.instrutorCidadeUf}</p>
                    )}
                  </div>
                </div>

                {/* Estrelas clicáveis para abrir avaliações individuais */}
                <button
                  type="button"
                  onClick={() => setSelectedInstructor(entry)}
                  aria-label={`Ver avaliações individuais de ${entry.instrutorNome}, média ${entry.media.toFixed(1)} estrelas`}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/5 hover:bg-amber-100/70 border border-slate-200/80 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= Math.round(entry.media)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span className="text-xs font-extrabold text-slate-900">
                    {entry.media.toFixed(1).replace('.', ',')} ★ · Ler
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {selectedInstructor && (
        <InstructorReviewsModal
          isOpen={true}
          onClose={() => setSelectedInstructor(null)}
          instructorId={selectedInstructor.instrutorId}
          instructorName={selectedInstructor.instrutorNome}
          instructorCityUf={selectedInstructor.instrutorCidadeUf}
          reviews={reviews}
          monthlyRankPosition={
            monthlyRanking.find((r) => r.instrutorId === selectedInstructor.instrutorId)?.posicao || null
          }
          annualRankPosition={
            annualRanking.find((r) => r.instrutorId === selectedInstructor.instrutorId)?.posicao || null
          }
        />
      )}
    </div>
  );
};
