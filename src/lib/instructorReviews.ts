import { supabaseAdapter } from './supabaseAdapter';
import { db } from './storage';

export const INSTRUCTOR_REVIEWS_STORAGE_KEY = 'agd_instructor_reviews';
export const INSTRUCTOR_REVIEWS_DELETED_KEY = 'agd_instructor_reviews_deleted';
export const INSTRUCTOR_REVIEWS_UPDATED_EVENT = 'agd:instructor-reviews-updated';
export const MAX_REVIEW_COMMENT_LENGTH = 100;

export const SITE_TESTIMONIALS_STORAGE_KEY = 'agd_site_testimonials';
export const SITE_TESTIMONIALS_DELETED_KEY = 'agd_site_testimonials_deleted';
export const SITE_TESTIMONIALS_UPDATED_EVENT = 'agd:site-testimonials-updated';
export const MAX_SITE_TESTIMONIAL_LENGTH = 160;

export type StarRating = 1 | 2 | 3 | 4 | 5;

export interface InstructorReview {
  id: string;
  instrutorId: string;
  instrutorNome: string;
  instrutorCidadeUf?: string;
  alunoId: string;
  alunoNomeExibicao: string;
  nota: StarRating;
  comentario: string;
  mesRef: string; // YYYY-MM
  anoRef: number; // YYYY
  criadoEm: string;
  atualizadoEm: string;
  criadoPorMaster?: boolean;
}

export interface SaveInstructorReviewInput {
  instrutorId: string;
  instrutorNome: string;
  instrutorCidadeUf?: string;
  alunoId: string;
  alunoNome: string;
  nota: number;
  comentario: string;
  dataRef?: Date;
  criadoPorMaster?: boolean;
}

export interface InstructorRatingSummary {
  instrutorId: string;
  media: number;
  total: number;
  distribuicao: Record<StarRating, number>;
  avaliacoes: InstructorReview[];
}

export interface InstructorRankingEntry {
  posicao: number;
  instrutorId: string;
  instrutorNome: string;
  instrutorCidadeUf?: string;
  media: number;
  totalAvaliacoes: number;
  scoreOrdenacao: number;
}

export type SiteTestimonialAuthorRole = 'Instrutor Autônomo' | 'Aluno CNH';

export interface SiteTestimonial {
  id: string;
  autorNome: string;
  perfilAutor: SiteTestimonialAuthorRole;
  cidadeUf?: string;
  nota: StarRating;
  comentario: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface SaveSiteTestimonialInput {
  autorNome: string;
  perfilAutor: SiteTestimonialAuthorRole;
  cidadeUf?: string;
  nota: number;
  comentario: string;
}

const ALEXSANDRO_SEED_KEY = 'agd_alexsandro_reviews_seeded_v1';

const ALEXSANDRO_INITIAL_REVIEWS_DATA: Array<{ aluno: string; comentario: string; daysAgo: number }> = [
  {
    aluno: 'Lucas Mendes',
    comentario: 'Instrutor incrível! Muito paciente na baliza e me passou total confiança para dirigir.',
    daysAgo: 1,
  },
  {
    aluno: 'Mariana Souza',
    comentario: 'Didática excelente! Passei de primeira no exame prático graças às aulas do AlexSandro.',
    daysAgo: 2,
  },
  {
    aluno: 'Gabriel Rocha',
    comentario: 'Super pontual, calmo e explica cada detalhe do trânsito com clareza. Recomendo demais!',
    daysAgo: 3,
  },
  {
    aluno: 'Fernanda Costa',
    comentario: 'Tinha muito medo de dirigir e hoje dirijo tranquila. Melhor instrutor que já conheci!',
    daysAgo: 4,
  },
  {
    aluno: 'Rafael Pereira',
    comentario: 'Aulas muito bem aproveitadas, carro impecável e atendimento nota 10 do início ao fim.',
    daysAgo: 5,
  },
  {
    aluno: 'Camila Oliveira',
    comentario: 'Atenção total em cada manobra, zero estresse e evolução rápida já nas primeiras aulas!',
    daysAgo: 6,
  },
  {
    aluno: 'Matheus Almeida',
    comentario: 'Profissional exemplar! Ensina de verdade para o dia a dia, não só para passar na prova.',
    daysAgo: 7,
  },
  {
    aluno: 'Juliana Ferreira',
    comentario: 'Amei as aulas! Super educado, respeitoso e com uma paciência gigante para ensinar.',
    daysAgo: 8,
  },
  {
    aluno: 'Pedro Henrique',
    comentario: 'Domina muito a técnica de embreagem e ladeira. Fui para o exame super seguro e aprovado!',
    daysAgo: 9,
  },
  {
    aluno: 'Beatriz Lima',
    comentario: 'Recomendo de olhos fechados! Organização nota mil e acompanhamento completo no app.',
    daysAgo: 10,
  },
];

const DEFAULT_SITE_TESTIMONIALS: SiteTestimonial[] = [
  {
    id: 'site_dep_1',
    autorNome: 'AlexSandro Dias',
    perfilAutor: 'Instrutor Autônomo',
    cidadeUf: 'Betim/MG',
    nota: 5,
    comentario: 'O Gestão AD organizou toda minha agenda, financeiro e recibos. Profissionalizou muito meu atendimento!',
    criadoEm: '2026-12-01T14:00:00.000Z',
    atualizadoEm: '2026-12-01T14:00:00.000Z',
  },
  {
    id: 'site_dep_2',
    autorNome: 'Mariana S.',
    perfilAutor: 'Aluno CNH',
    cidadeUf: 'Belo Horizonte/MG',
    nota: 5,
    comentario: 'Encontrei meu instrutor pelo mapa de graça, acompanhei minhas notas e baixei todos os recibos no celular!',
    criadoEm: '2026-12-03T16:30:00.000Z',
    atualizadoEm: '2026-12-03T16:30:00.000Z',
  },
  {
    id: 'site_dep_3',
    autorNome: 'Rodrigo N.',
    perfilAutor: 'Instrutor Autônomo',
    cidadeUf: 'Contagem/MG',
    nota: 5,
    comentario: 'Alunos ilimitados, PIX direto na minha conta sem comissão e Check-in GPS. Melhor investimento do mês!',
    criadoEm: '2026-12-05T10:15:00.000Z',
    atualizadoEm: '2026-12-05T10:15:00.000Z',
  },
];

function notifyReviewsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(INSTRUCTOR_REVIEWS_UPDATED_EVENT));
  }
}

function notifyTestimonialsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SITE_TESTIMONIALS_UPDATED_EVENT));
  }
}

function normalizeNameKey(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAlexSandroName(name: string): boolean {
  const n = normalizeNameKey(name);
  return n.includes('alexsandro') || n.includes('alex sandro') || n.includes('alex dias');
}

function getDeletedIds(storageKey: string): Set<string> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function addDeletedId(storageKey: string, id: string): void {
  if (typeof localStorage === 'undefined') return;
  const set = getDeletedIds(storageKey);
  set.add(id);
  localStorage.setItem(storageKey, JSON.stringify(Array.from(set)));
}

/**
 * Localiza o cadastro real do Instrutor AlexSandro na plataforma (quando já sincronizado),
 * ou retorna a identidade oficial padrão para garantir as 10 avaliações 5★ desde o primeiro acesso.
 */
function resolveAlexSandroIdentity(): { id: string; nome: string; cidadeUf: string } {
  try {
    const instructors = db.getAllInstructors();
    const match = instructors.find((u) => isAlexSandroName(u.nome || ''));
    if (match) {
      const cidadeUf =
        match.cidade && match.estado ? `${match.cidade}/${match.estado}` : 'Betim/MG';
      return { id: match.id, nome: match.nome, cidadeUf };
    }
  } catch {
    // ambiente sem localStorage (testes)
  }
  return { id: 'alexsandro_oficial', nome: 'AlexSandro', cidadeUf: 'Betim/MG' };
}

function buildAlexSandroSeedReviews(): InstructorReview[] {
  const identity = resolveAlexSandroIdentity();
  const now = new Date();
  const deleted = getDeletedIds(INSTRUCTOR_REVIEWS_DELETED_KEY);

  return ALEXSANDRO_INITIAL_REVIEWS_DATA.map((item, idx) => {
    const id = `rev_alexsandro_seed_${idx + 1}`;
    const d = new Date(now.getTime() - item.daysAgo * 24 * 60 * 60 * 1000);
    // Garante que fique no mês atual para pontuar tanto no Ranking do Mês quanto no Anual
    if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) {
      d.setFullYear(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - (idx % Math.max(1, now.getDate()))));
    }
    const iso = d.toISOString();
    return {
      id,
      instrutorId: identity.id,
      instrutorNome: identity.nome,
      instrutorCidadeUf: identity.cidadeUf,
      alunoId: `seed_aluno_alex_${idx + 1}`,
      alunoNomeExibicao: formatStudentPublicDisplayName(item.aluno),
      nota: 5 as StarRating,
      comentario: item.comentario.slice(0, MAX_REVIEW_COMMENT_LENGTH),
      mesRef: getMonthRef(now),
      anoRef: now.getFullYear(),
      criadoEm: iso,
      atualizadoEm: iso,
      criadoPorMaster: true,
    };
  }).filter((r) => !deleted.has(r.id));
}

function ensureAlexSandroReviewsSynced(list: InstructorReview[]): InstructorReview[] {
  if (typeof localStorage === 'undefined') return list;
  const identity = resolveAlexSandroIdentity();
  const deleted = getDeletedIds(INSTRUCTOR_REVIEWS_DELETED_KEY);

  // Re-vincula o instrutorId das avaliações seed do AlexSandro caso o ID real dele tenha sido sincronizado depois
  let changed = false;
  const updated = list
    .filter((r) => !deleted.has(r.id))
    .map((r) => {
      if (r.id.startsWith('rev_alexsandro_seed_') && r.instrutorId !== identity.id) {
        changed = true;
        return {
          ...r,
          instrutorId: identity.id,
          instrutorNome: identity.nome,
          instrutorCidadeUf: identity.cidadeUf,
        };
      }
      return r;
    });

  const alreadySeeded = localStorage.getItem(ALEXSANDRO_SEED_KEY) === '1';
  if (!alreadySeeded) {
    const existingIds = new Set(updated.map((r) => r.id));
    const seeds = buildAlexSandroSeedReviews().filter((s) => !existingIds.has(s.id));
    if (seeds.length > 0) {
      updated.push(...seeds);
      changed = true;
    }
    localStorage.setItem(ALEXSANDRO_SEED_KEY, '1');
  }

  if (changed) {
    localStorage.setItem(INSTRUCTOR_REVIEWS_STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

/**
 * Formata o nome do aluno para exibição pública respeitando LGPD (ex: "Lucas M.").
 */
export function formatStudentPublicDisplayName(fullName: string): string {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Aluno Gestão AD';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export function getMonthRef(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getInstructorReviews(): InstructorReview[] {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(INSTRUCTOR_REVIEWS_STORAGE_KEY)
        : null;
    const parsed = raw ? JSON.parse(raw) : [];
    const baseList = Array.isArray(parsed) ? parsed : [];
    const withSeeds = ensureAlexSandroReviewsSynced(baseList);
    return withSeeds
      .filter((r) => r && r.instrutorId && r.nota >= 1 && r.nota <= 5)
      .sort((a, b) => (b.atualizadoEm || b.criadoEm || '').localeCompare(a.atualizadoEm || a.criadoEm || ''));
  } catch {
    return [];
  }
}

function persistLocalReviews(list: InstructorReview[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(INSTRUCTOR_REVIEWS_STORAGE_KEY, JSON.stringify(list));
  notifyReviewsUpdated();
}

export function getStudentReviewForInstructor(
  alunoId: string,
  instrutorId: string
): InstructorReview | null {
  if (!alunoId || !instrutorId) return null;
  return (
    getInstructorReviews().find(
      (r) => r.alunoId === alunoId && r.instrutorId === instrutorId
    ) || null
  );
}

export async function saveInstructorReview(
  input: SaveInstructorReviewInput
): Promise<{ review: InstructorReview; syncedRemote: boolean }> {
  const notaNum = Math.round(Number(input.nota));
  if (!Number.isFinite(notaNum) || notaNum < 1 || notaNum > 5) {
    throw new Error('Selecione uma nota entre 1 e 5 estrelas.');
  }

  const comentarioLimpo = String(input.comentario || '').trim();
  if (comentarioLimpo.length > MAX_REVIEW_COMMENT_LENGTH) {
    throw new Error(`O comentário deve ter no máximo ${MAX_REVIEW_COMMENT_LENGTH} caracteres.`);
  }
  if (!input.instrutorId || !input.alunoId) {
    throw new Error('Instrutor ou aluno não identificado para registrar a avaliação.');
  }

  const refDate = input.dataRef || new Date();
  const nowIso = refDate.toISOString();
  const list = getInstructorReviews();

  // Quando criado pelo Master, gera ID exclusivo para permitir cadastrar múltiplos depoimentos de alunos variados
  const existingIdx = input.criadoPorMaster
    ? -1
    : list.findIndex((r) => r.alunoId === input.alunoId && r.instrutorId === input.instrutorId);

  const reviewId =
    existingIdx >= 0
      ? list[existingIdx].id
      : input.criadoPorMaster
        ? `rev_master_${input.instrutorId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`
        : `rev_${input.instrutorId}_${input.alunoId}`;

  const review: InstructorReview = {
    id: reviewId,
    instrutorId: input.instrutorId,
    instrutorNome: input.instrutorNome || 'Instrutor Credenciado',
    instrutorCidadeUf: input.instrutorCidadeUf,
    alunoId: input.alunoId,
    alunoNomeExibicao: formatStudentPublicDisplayName(input.alunoNome),
    nota: notaNum as StarRating,
    comentario: comentarioLimpo,
    mesRef: getMonthRef(refDate),
    anoRef: refDate.getFullYear(),
    criadoEm: existingIdx >= 0 ? list[existingIdx].criadoEm : nowIso,
    atualizadoEm: nowIso,
    criadoPorMaster: Boolean(input.criadoPorMaster),
  };

  const next = [...list];
  if (existingIdx >= 0) {
    next[existingIdx] = review;
  } else {
    next.unshift(review);
  }
  persistLocalReviews(next);

  let syncedRemote = false;
  try {
    await supabaseAdapter.addAuditLog({
      id: review.id,
      organizacaoId: input.instrutorId,
      usuarioId: input.alunoId,
      usuarioNome: review.alunoNomeExibicao,
      acao: 'AVALIAR_INSTRUTOR',
      entidade: 'InstructorReview',
      entidadeId: review.instrutorId,
      detalhes: JSON.stringify(review),
      timestamp: nowIso,
    });
    syncedRemote = true;
  } catch {
    syncedRemote = false;
  }

  return { review, syncedRemote };
}

export function deleteInstructorReview(reviewId: string): void {
  addDeletedId(INSTRUCTOR_REVIEWS_DELETED_KEY, reviewId);
  const next = getInstructorReviews().filter((r) => r.id !== reviewId);
  persistLocalReviews(next);
}

export async function syncInstructorReviewsFromCloud(): Promise<InstructorReview[]> {
  const local = getInstructorReviews();
  const deleted = getDeletedIds(INSTRUCTOR_REVIEWS_DELETED_KEY);
  const byId = new Map<string, InstructorReview>();
  for (const r of local) {
    if (!deleted.has(r.id)) byId.set(r.id, r);
  }

  try {
    const remoteLogs = await supabaseAdapter.getInstructorReviewAuditLogs();
    for (const log of remoteLogs) {
      if (!log.detalhes) continue;
      try {
        const parsed = JSON.parse(log.detalhes) as InstructorReview;
        if (!parsed.id || deleted.has(parsed.id) || !parsed.instrutorId || parsed.nota < 1 || parsed.nota > 5) continue;
        parsed.comentario = String(parsed.comentario || '').slice(0, MAX_REVIEW_COMMENT_LENGTH);
        const existing = byId.get(parsed.id);
        if (!existing || (parsed.atualizadoEm || '') > (existing.atualizadoEm || '')) {
          byId.set(parsed.id, parsed);
        }
      } catch {
        // ignora registro inválido
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      (b.atualizadoEm || b.criadoEm || '').localeCompare(a.atualizadoEm || a.criadoEm || '')
    );
    persistLocalReviews(merged);
    return merged;
  } catch {
    return local;
  }
}

export function getInstructorRatingSummary(
  instrutorId: string,
  allReviews?: InstructorReview[],
  instructorNameHint?: string
): InstructorRatingSummary {
  const source = allReviews || getInstructorReviews();
  const isTargetAlex = Boolean(instructorNameHint && isAlexSandroName(instructorNameHint));
  const avaliacoes = source
    .filter(
      (r) =>
        r.instrutorId === instrutorId ||
        (isTargetAlex && isAlexSandroName(r.instrutorNome))
    )
    .sort((a, b) => (b.atualizadoEm || b.criadoEm || '').localeCompare(a.atualizadoEm || a.criadoEm || ''));

  const distribuicao: Record<StarRating, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let soma = 0;
  for (const rev of avaliacoes) {
    const n = Math.min(5, Math.max(1, Math.round(rev.nota))) as StarRating;
    distribuicao[n] += 1;
    soma += n;
  }

  const total = avaliacoes.length;
  const media = total > 0 ? Math.round((soma / total) * 10) / 10 : 0;

  return {
    instrutorId,
    media,
    total,
    distribuicao,
    avaliacoes,
  };
}

function buildRankingFromReviews(
  reviews: InstructorReview[],
  limit = 10
): InstructorRankingEntry[] {
  const grouped = new Map<
    string,
    { nome: string; cidadeUf?: string; soma: number; count: number }
  >();

  for (const r of reviews) {
    const curr = grouped.get(r.instrutorId) || {
      nome: r.instrutorNome,
      cidadeUf: r.instrutorCidadeUf,
      soma: 0,
      count: 0,
    };
    curr.soma += r.nota;
    curr.count += 1;
    if (!curr.cidadeUf && r.instrutorCidadeUf) curr.cidadeUf = r.instrutorCidadeUf;
    grouped.set(r.instrutorId, curr);
  }

  const entries = Array.from(grouped.entries()).map(([instrutorId, data]) => {
    const media = Math.round((data.soma / data.count) * 10) / 10;
    const scoreOrdenacao = media + Math.min(0.45, Math.log10(data.count + 1) * 0.25);
    return {
      posicao: 0,
      instrutorId,
      instrutorNome: data.nome,
      instrutorCidadeUf: data.cidadeUf,
      media,
      totalAvaliacoes: data.count,
      scoreOrdenacao,
    };
  });

  entries.sort((a, b) => {
    if (b.scoreOrdenacao !== a.scoreOrdenacao) return b.scoreOrdenacao - a.scoreOrdenacao;
    if (b.totalAvaliacoes !== a.totalAvaliacoes) return b.totalAvaliacoes - a.totalAvaliacoes;
    return a.instrutorNome.localeCompare(b.instrutorNome, 'pt-BR');
  });

  return entries.slice(0, limit).map((item, idx) => ({
    ...item,
    posicao: idx + 1,
  }));
}

export function getMonthlyInstructorRanking(
  mesRef = getMonthRef(),
  allReviews?: InstructorReview[],
  limit = 10
): InstructorRankingEntry[] {
  const source = allReviews || getInstructorReviews();
  const filtered = source.filter((r) => r.mesRef === mesRef);
  return buildRankingFromReviews(filtered, limit);
}

export function getAnnualInstructorRanking(
  anoRef = new Date().getFullYear(),
  allReviews?: InstructorReview[],
  limit = 10
): InstructorRankingEntry[] {
  const source = allReviews || getInstructorReviews();
  const filtered = source.filter((r) => r.anoRef === anoRef);
  return buildRankingFromReviews(filtered, limit);
}

// ============================================================================
// DEPOIMENTOS DO SITE / PLATAFORMA (GERENCIADOS PELO ADMINISTRADOR MASTER)
// ============================================================================

export function getSiteTestimonials(): SiteTestimonial[] {
  try {
    const deleted = getDeletedIds(SITE_TESTIMONIALS_DELETED_KEY);
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(SITE_TESTIMONIALS_STORAGE_KEY)
        : null;
    if (!raw) {
      const initial = DEFAULT_SITE_TESTIMONIALS.filter((t) => !deleted.has(t.id));
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SITE_TESTIMONIALS_STORAGE_KEY, JSON.stringify(initial));
      }
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && t.id && !deleted.has(t.id))
      .sort((a, b) => (b.atualizadoEm || b.criadoEm || '').localeCompare(a.atualizadoEm || a.criadoEm || ''));
  } catch {
    return DEFAULT_SITE_TESTIMONIALS;
  }
}

function persistSiteTestimonials(list: SiteTestimonial[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(SITE_TESTIMONIALS_STORAGE_KEY, JSON.stringify(list));
  notifyTestimonialsUpdated();
}

export async function saveSiteTestimonial(
  input: SaveSiteTestimonialInput
): Promise<{ testimonial: SiteTestimonial; syncedRemote: boolean }> {
  const autorNome = String(input.autorNome || '').trim();
  const comentario = String(input.comentario || '').trim();
  const notaNum = Math.round(Number(input.nota));

  if (autorNome.length < 2) {
    throw new Error('Informe o nome do autor do depoimento.');
  }
  if (!Number.isFinite(notaNum) || notaNum < 1 || notaNum > 5) {
    throw new Error('Selecione uma nota entre 1 e 5 estrelas.');
  }
  if (comentario.length < 10) {
    throw new Error('Escreva um comentário com pelo menos 10 caracteres.');
  }
  if (comentario.length > MAX_SITE_TESTIMONIAL_LENGTH) {
    throw new Error(`O comentário do site deve ter no máximo ${MAX_SITE_TESTIMONIAL_LENGTH} caracteres.`);
  }

  const nowIso = new Date().toISOString();
  const testimonial: SiteTestimonial = {
    id: `site_dep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    autorNome,
    perfilAutor: input.perfilAutor,
    cidadeUf: (input.cidadeUf || '').trim() || undefined,
    nota: notaNum as StarRating,
    comentario,
    criadoEm: nowIso,
    atualizadoEm: nowIso,
  };

  const current = getSiteTestimonials();
  persistSiteTestimonials([testimonial, ...current]);

  let syncedRemote = false;
  try {
    await supabaseAdapter.addAuditLog({
      id: testimonial.id,
      organizacaoId: 'public_site',
      usuarioId: 'super_admin',
      usuarioNome: testimonial.autorNome,
      acao: 'PUBLICAR_DEPOIMENTO_SITE',
      entidade: 'SiteTestimonial',
      entidadeId: testimonial.id,
      detalhes: JSON.stringify(testimonial),
      timestamp: nowIso,
    });
    syncedRemote = true;
  } catch {
    syncedRemote = false;
  }

  return { testimonial, syncedRemote };
}

export function deleteSiteTestimonial(id: string): void {
  addDeletedId(SITE_TESTIMONIALS_DELETED_KEY, id);
  const next = getSiteTestimonials().filter((t) => t.id !== id);
  persistSiteTestimonials(next);
}

export async function syncSiteTestimonialsFromCloud(): Promise<SiteTestimonial[]> {
  const local = getSiteTestimonials();
  const deleted = getDeletedIds(SITE_TESTIMONIALS_DELETED_KEY);
  const byId = new Map<string, SiteTestimonial>();
  for (const t of local) {
    if (!deleted.has(t.id)) byId.set(t.id, t);
  }

  try {
    const remoteLogs = await supabaseAdapter.getSiteTestimonialAuditLogs();
    for (const log of remoteLogs) {
      if (!log.detalhes) continue;
      try {
        const parsed = JSON.parse(log.detalhes) as SiteTestimonial;
        if (!parsed.id || deleted.has(parsed.id) || !parsed.comentario) continue;
        const existing = byId.get(parsed.id);
        if (!existing || (parsed.atualizadoEm || '') > (existing.atualizadoEm || '')) {
          byId.set(parsed.id, parsed);
        }
      } catch {
        // ignora registro inválido
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      (b.atualizadoEm || b.criadoEm || '').localeCompare(a.atualizadoEm || a.criadoEm || '')
    );
    persistSiteTestimonials(merged);
    return merged;
  } catch {
    return local;
  }
}
