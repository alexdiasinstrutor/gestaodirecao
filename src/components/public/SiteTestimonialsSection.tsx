import React, { useEffect, useState } from 'react';
import { Star, MessageSquareQuote } from 'lucide-react';
import {
  getSiteTestimonials,
  SITE_TESTIMONIALS_UPDATED_EVENT,
  SiteTestimonial,
  syncSiteTestimonialsFromCloud,
} from '../../lib/instructorReviews';

export const SiteTestimonialsSection: React.FC = () => {
  const [testimonials, setTestimonials] = useState<SiteTestimonial[]>(() => getSiteTestimonials());

  useEffect(() => {
    const refresh = () => setTestimonials(getSiteTestimonials());
    syncSiteTestimonialsFromCloud().then(setTestimonials).catch(() => {});
    window.addEventListener(SITE_TESTIMONIALS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(SITE_TESTIMONIALS_UPDATED_EVENT, refresh);
  }, []);

  if (testimonials.length === 0) return null;

  const avg =
    testimonials.reduce((acc, item) => acc + item.nota, 0) / testimonials.length;

  return (
    <section
      id="depoimentos"
      className="scroll-mt-20 py-14 sm:py-16 bg-slate-950 text-white border-t border-slate-800"
      aria-labelledby="site-testimonials-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-extrabold uppercase tracking-wider">
              <MessageSquareQuote className="w-3.5 h-3.5" aria-hidden="true" />
              Avaliações sobre a Plataforma Gestão AD
            </span>
            <h2
              id="site-testimonials-heading"
              className="font-extrabold tracking-tight"
              style={{ fontSize: 'clamp(1.5rem, 1.15rem + 1.4vw, 2.3rem)' }}
            >
              Quem usa o Gestão AD aprova no dia a dia
            </h2>
          </div>

          <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.06] border border-white/10 shrink-0 self-start sm:self-auto">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-4 h-4 ${
                    n <= Math.round(avg) ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <span className="text-sm font-black text-white">
              {avg.toFixed(1).replace('.', ',')} / 5
            </span>
            <span className="text-xs text-slate-400">
              ({testimonials.length} avaliação{testimonials.length > 1 ? 'ões' : ''})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {testimonials.slice(0, 6).map((dep) => (
            <article
              key={dep.id}
              className="rounded-2xl bg-white/[0.05] border border-white/10 p-5 flex flex-col justify-between gap-4 shadow-lg"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-0.5" aria-label={`Nota ${dep.nota} de 5 estrelas`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= dep.nota ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">“{dep.comentario}”</p>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-white truncate">{dep.autorNome}</p>
                  <p className="text-xs text-sky-300 truncate">
                    {dep.perfilAutor}
                    {dep.cidadeUf ? ` · ${dep.cidadeUf}` : ''}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
