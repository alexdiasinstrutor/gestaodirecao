import React, { useEffect, useMemo, useState } from 'react';
import {
  Star,
  Plus,
  Trash2,
  CheckCircle2,
  MessageSquareQuote,
  Trophy,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { ListPaginationBar, paginateList } from '../common/ListPaginationBar';
import { db } from '../../lib/storage';
import { isTestOrDemoInstructor } from '../../lib/geoService';
import {
  deleteInstructorReview,
  deleteSiteTestimonial,
  getInstructorReviews,
  getSiteTestimonials,
  INSTRUCTOR_REVIEWS_UPDATED_EVENT,
  InstructorReview,
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_SITE_TESTIMONIAL_LENGTH,
  saveInstructorReview,
  saveSiteTestimonial,
  SITE_TESTIMONIALS_UPDATED_EVENT,
  SiteTestimonial,
  SiteTestimonialAuthorRole,
  syncInstructorReviewsFromCloud,
  syncSiteTestimonialsFromCloud,
} from '../../lib/instructorReviews';

export const AdminReviewsManagerView: React.FC = () => {
  const [section, setSection] = useState<'INSTRUTORES' | 'SITE'>('INSTRUTORES');
  const [reviews, setReviews] = useState<InstructorReview[]>(() => getInstructorReviews());
  const [testimonials, setTestimonials] = useState<SiteTestimonial[]>(() => getSiteTestimonials());
  const [reviewsPage, setReviewsPage] = useState<number>(1);
  const [reviewsPageSize, setReviewsPageSize] = useState<number>(10);
  const [testimonialsPage, setTestimonialsPage] = useState<number>(1);
  const [testimonialsPageSize, setTestimonialsPageSize] = useState<number>(10);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Instrutores reais disponíveis para receber avaliações
  const realInstructors = useMemo(() => {
    const fromDb = db.getAllInstructors().filter((u) => !isTestOrDemoInstructor(u));
    const list = fromDb.map((u) => ({
      id: u.id,
      nome: u.nome,
      cidadeUf: u.cidade && u.estado ? `${u.cidade}/${u.estado}` : 'MG',
    }));
    if (!list.some((i) => /alexsandro|alex dias/i.test(i.nome))) {
      list.unshift({ id: 'alexsandro_oficial', nome: 'AlexSandro', cidadeUf: 'Betim/MG' });
    }
    return list;
  }, []);

  // Form: Avaliação de Instrutor
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>(
    () => realInstructors[0]?.id || 'alexsandro_oficial'
  );
  const [studentName, setStudentName] = useState('');
  const [instructorNota, setInstructorNota] = useState<number>(5);
  const [instructorComment, setInstructorComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [filterInstructorId, setFilterInstructorId] = useState<string>('TODOS');

  // Form: Depoimento do Site / Plataforma
  const [siteAuthorName, setSiteAuthorName] = useState('');
  const [siteAuthorRole, setSiteAuthorRole] = useState<SiteTestimonialAuthorRole>('Instrutor Autônomo');
  const [siteCityUf, setSiteCityUf] = useState('');
  const [siteNota, setSiteNota] = useState<number>(5);
  const [siteComment, setSiteComment] = useState('');
  const [savingSiteDep, setSavingSiteDep] = useState(false);

  const showSuccess = (msg: string) => {
    setFeedback(msg);
    setErrorMsg('');
    window.setTimeout(() => setFeedback(''), 4000);
  };

  const handleSyncAll = async () => {
    setSyncing(true);
    try {
      const [revs, deps] = await Promise.all([
        syncInstructorReviewsFromCloud(),
        syncSiteTestimonialsFromCloud(),
      ]);
      setReviews(revs);
      setTestimonials(deps);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const refreshRevs = () => setReviews(getInstructorReviews());
    const refreshDeps = () => setTestimonials(getSiteTestimonials());
    handleSyncAll();
    window.addEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, refreshRevs);
    window.addEventListener(SITE_TESTIMONIALS_UPDATED_EVENT, refreshDeps);
    return () => {
      window.removeEventListener(INSTRUCTOR_REVIEWS_UPDATED_EVENT, refreshRevs);
      window.removeEventListener(SITE_TESTIMONIALS_UPDATED_EVENT, refreshDeps);
    };
  }, []);

  const handleCreateInstructorReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const inst = realInstructors.find((i) => i.id === selectedInstructorId) || realInstructors[0];
    if (!inst) {
      setErrorMsg('Selecione um instrutor.');
      return;
    }
    if (studentName.trim().length < 2) {
      setErrorMsg('Informe o nome do aluno.');
      return;
    }
    setSavingReview(true);
    try {
      await saveInstructorReview({
        instrutorId: inst.id,
        instrutorNome: inst.nome,
        instrutorCidadeUf: inst.cidadeUf,
        alunoId: `master_student_${Date.now()}`,
        alunoNome: studentName.trim(),
        nota: instructorNota,
        comentario: instructorComment.trim(),
        criadoPorMaster: true,
      });
      setReviews(getInstructorReviews());
      setStudentName('');
      setInstructorComment('');
      setInstructorNota(5);
      showSuccess(`Avaliação ${instructorNota}★ adicionada para ${inst.nome}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar avaliação.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleCreateSiteTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavingSiteDep(true);
    try {
      await saveSiteTestimonial({
        autorNome: siteAuthorName,
        perfilAutor: siteAuthorRole,
        cidadeUf: siteCityUf,
        nota: siteNota,
        comentario: siteComment,
      });
      setTestimonials(getSiteTestimonials());
      setSiteAuthorName('');
      setSiteCityUf('');
      setSiteComment('');
      setSiteNota(5);
      showSuccess('Depoimento publicado com sucesso no site público!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao publicar depoimento.');
    } finally {
      setSavingSiteDep(false);
    }
  };

  const filteredReviews = reviews.filter(
    (r) => filterInstructorId === 'TODOS' || r.instrutorId === filterInstructorId
  );

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-extrabold">
              Avaliações de Instrutores &amp; Depoimentos do Site
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            Crie notas (1 a 5★) e comentários para fortalecer o perfil dos instrutores no mapa/ranking e publicar
            depoimentos sobre a plataforma Gestão AD no site.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncAll}
          disabled={syncing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{syncing ? 'Sincronizando...' : 'Sincronizar'}</span>
        </button>
      </div>

      {/* Alternador Instrutores vs Site */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection('INSTRUTORES')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            section === 'INSTRUTORES'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Star className="w-4 h-4 fill-current" aria-hidden="true" />
          <span>Avaliações de Instrutores ({reviews.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('SITE')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
            section === 'SITE'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Globe className="w-4 h-4" aria-hidden="true" />
          <span>Depoimentos do Site ({testimonials.length})</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* SEÇÃO 1: AVALIAÇÕES DE INSTRUTORES */}
      {section === 'INSTRUTORES' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateInstructorReview}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Adicionar Avaliação para um Instrutor (Mapa &amp; Ranking)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Instrutor *</label>
                <select
                  value={selectedInstructorId}
                  onChange={(e) => setSelectedInstructorId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                >
                  {realInstructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.nome} ({inst.cidadeUf})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome do Aluno *</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Ex: Lucas Mendes"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nota (1 a 5 estrelas) *</label>
                <div className="flex items-center gap-1 pt-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setInstructorNota(n)}
                      aria-label={`${n} estrelas`}
                      className="p-1 cursor-pointer hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= instructorNota ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-1 text-xs font-extrabold text-slate-700">{instructorNota},0 ★</span>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Comentário do Aluno (até {MAX_REVIEW_COMMENT_LENGTH} caracteres)
                </label>
                <span className="text-[11px] font-mono text-slate-500">
                  {instructorComment.length}/{MAX_REVIEW_COMMENT_LENGTH}
                </span>
              </div>
              <input
                type="text"
                maxLength={MAX_REVIEW_COMMENT_LENGTH}
                value={instructorComment}
                onChange={(e) => setInstructorComment(e.target.value.slice(0, MAX_REVIEW_COMMENT_LENGTH))}
                placeholder="Ex: Excelente instrutor, super paciente e didático nas aulas práticas!"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingReview}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{savingReview ? 'Salvando...' : 'Adicionar Avaliação ao Instrutor'}</span>
              </button>
            </div>
          </form>

          {/* Filtro e lista */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Avaliações Publicadas ({filteredReviews.length})
              </h4>
              <select
                value={filterInstructorId}
                onChange={(e) => setFilterInstructorId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
              >
                <option value="TODOS">Todos os Instrutores</option>
                {realInstructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome}
                  </option>
                ))}
              </select>
            </div>

            {(() => {
              const { pageItems: pagedReviews, safePage: safeRevPage } = paginateList(
                filteredReviews,
                reviewsPage,
                reviewsPageSize
              );
              return (
              <div className="space-y-3">
                <div className="space-y-2">
                  {pagedReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-slate-900">{rev.instrutorNome}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-blue-700">Aluno: {rev.alunoNomeExibicao}</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500 font-extrabold">
                        {rev.nota}★
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">“{rev.comentario || 'Sem comentário'}”</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      deleteInstructorReview(rev.id);
                      setReviews(getInstructorReviews());
                    }}
                    aria-label="Excluir avaliação"
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer self-end sm:self-center shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
                </div>
                <ListPaginationBar
                  totalItems={filteredReviews.length}
                  currentPage={safeRevPage}
                  pageSize={reviewsPageSize}
                  onPageChange={setReviewsPage}
                  onPageSizeChange={setReviewsPageSize}
                  itemLabel="avaliação(ões)"
                  compact
                />
              </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* SEÇÃO 2: DEPOIMENTOS DO SITE / PLATAFORMA */}
      {section === 'SITE' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateSiteTestimonial}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquareQuote className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Publicar Depoimento sobre o Site / Plataforma Gestão AD</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={siteAuthorName}
                  onChange={(e) => setSiteAuthorName(e.target.value)}
                  placeholder="Ex: Fernanda C."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Perfil *</label>
                <select
                  value={siteAuthorRole}
                  onChange={(e) => setSiteAuthorRole(e.target.value as SiteTestimonialAuthorRole)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                >
                  <option value="Instrutor Autônomo">Instrutor Autônomo</option>
                  <option value="Aluno CNH">Aluno CNH</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Cidade / UF</label>
                <input
                  type="text"
                  value={siteCityUf}
                  onChange={(e) => setSiteCityUf(e.target.value)}
                  placeholder="Ex: Betim/MG"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nota (1 a 5★) *</label>
                <div className="flex items-center gap-1 pt-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSiteNota(n)}
                      aria-label={`${n} estrelas`}
                      className="p-1 cursor-pointer hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= siteNota ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Comentário sobre a Plataforma (até {MAX_SITE_TESTIMONIAL_LENGTH} caracteres) *
                </label>
                <span className="text-[11px] font-mono text-slate-500">
                  {siteComment.length}/{MAX_SITE_TESTIMONIAL_LENGTH}
                </span>
              </div>
              <input
                type="text"
                required
                maxLength={MAX_SITE_TESTIMONIAL_LENGTH}
                value={siteComment}
                onChange={(e) => setSiteComment(e.target.value.slice(0, MAX_SITE_TESTIMONIAL_LENGTH))}
                placeholder="Ex: Plataforma excelente! Facilitou demais o agendamento das aulas e o controle financeiro."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSiteDep}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{savingSiteDep ? 'Publicando...' : 'Publicar Depoimento no Site'}</span>
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Depoimentos Ativos no Site Público ({testimonials.length})
            </h4>
            {(() => {
              const { pageItems: pagedDeps, safePage: safeDepPage } = paginateList(
                testimonials,
                testimonialsPage,
                testimonialsPageSize
              );
              return (
              <div className="space-y-2.5">
                {pagedDeps.map((dep) => (
              <div
                key={dep.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-extrabold text-slate-900">{dep.autorNome}</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                      {dep.perfilAutor}
                    </span>
                    {dep.cidadeUf && <span className="text-slate-500">{dep.cidadeUf}</span>}
                    <span className="text-amber-500 font-extrabold">{dep.nota}★</span>
                  </div>
                  <p className="text-xs text-slate-700">“{dep.comentario}”</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    deleteSiteTestimonial(dep.id);
                    setTestimonials(getSiteTestimonials());
                  }}
                  aria-label="Excluir depoimento"
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer self-end sm:self-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
                <ListPaginationBar
                  totalItems={testimonials.length}
                  currentPage={safeDepPage}
                  pageSize={testimonialsPageSize}
                  onPageChange={setTestimonialsPage}
                  onPageSizeChange={setTestimonialsPageSize}
                  itemLabel="depoimento(s)"
                  compact
                />
              </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
