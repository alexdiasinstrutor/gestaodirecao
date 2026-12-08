import { supabaseAdapter } from './supabaseAdapter';
import { db } from './storage';
import { maskCPF } from './validation';
import type { SaaSPlanType } from '../types';

export const PARTNERS_STORAGE_KEY = 'agd_partners_profiles';
export const PARTNER_REFERRALS_STORAGE_KEY = 'agd_partner_referrals';
export const PARTNER_PAYMENTS_STORAGE_KEY = 'agd_partner_commission_payments';
export const PARTNER_VOUCHERS_STORAGE_KEY = 'agd_partner_annual_vouchers';
export const PARTNER_DATA_UPDATED_EVENT = 'agd:partner-data-updated';

export const COMMISSION_RATE = 0.10; // 10% sobre a 1ª mensalidade
export const POINTS_PER_REFERRAL = 1000;
export const MONTHLY_BONUS_THRESHOLD = 20; // >= 20 cadastros confirmados no mês
export const MONTHLY_BONUS_RATE = 0.50; // +50% de bônus sobre os pontos do mês
export const POINTS_REQUIRED_FOR_ANNUAL_VOUCHER = 50000;
export const POINTS_EXPIRATION_MONTHS = 24;

export type PartnerReferralStatus =
  | 'AGUARDANDO_1A_MENSALIDADE'
  | 'COMISSAO_LIBERADA'
  | 'COMISSAO_PAGA'
  | 'CANCELADA';

export interface PartnerProfile {
  id: string; // mesmo id do user (ou id externo de vendedor)
  userId: string;
  nome: string;
  email: string;
  telefone?: string;
  cidadeUf?: string;
  codigoIndicacao: string; // Ex: PARC-ALEX-7K9P (exclusivo para cadastro de instrutor)
  ativo: boolean;
  chavePix?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface PartnerReferral {
  id: string;
  parceiroId: string;
  parceiroNome: string;
  codigoIndicacao: string;
  // Dados completos exigidos do instrutor indicado
  instrutorId: string;
  instrutorNome: string;
  instrutorCidadeUf: string;
  instrutorCpfMascarado: string;
  instrutorCpfFingerprint: string;
  instrutorTelefone: string;
  instrutorEmail: string;
  planoContratado: SaaSPlanType;
  valorMensalidadeCentavos: number;
  // Comissão fixa de 10% somente sobre a 1ª mensalidade
  valorComissaoCentavos: number;
  mesCadastro: string; // YYYY-MM (para agrupamento mensal de comissões e pontos)
  dataCadastro: string; // ISO
  status: PartnerReferralStatus;
  primeiraMensalidadeConfirmadaEm?: string;
  primeiraMensalidadeConfirmadaPor?: string;
  pagamentoComissaoId?: string;
  comissaoPagaEm?: string;
  atualizadoEm: string;
}

export interface PartnerCommissionPayment {
  id: string;
  codigoAutenticidade: string; // AUT-COM-XXXXXX-YYYY
  parceiroId: string;
  parceiroNome: string;
  parceiroEmail: string;
  parceiroTelefone?: string;
  parceiroChavePix?: string;
  mesReferencia: string; // YYYY-MM
  referralIds: string[];
  quantidadeIndicados: number;
  valorTotalMensalidadesCentavos: number;
  valorTotalComissaoCentavos: number;
  formaPagamento: 'PIX' | 'TRANSFERENCIA' | 'OUTRO';
  observacao?: string;
  pagoPorNome: string;
  pagoEm: string;
}

export interface PartnerAnnualVoucher {
  id: string;
  codigo: string; // ANUAL100-XXXXXX
  parceiroId: string;
  parceiroNome: string;
  pontosConsumidos: number; // 50000
  descontoPercentual: 100;
  duracaoMeses: 12;
  geradoEm: string;
  validoAte: string;
  ativo: boolean;
}

export interface MonthlyPointsBreakdown {
  mesRef: string;
  indicadosConfirmados: number;
  pontosBase: number;
  bonus50Aplicado: boolean;
  pontosBonus: number;
  pontosTotaisMes: number;
}

export interface PartnerPointsSummary {
  parceiroId: string;
  cicloInicioEm: string | null;
  cicloExpiraEm: string | null;
  cicloExpirado: boolean;
  diasRestantesCiclo: number | null;
  totalIndicadosNoCiclo: number;
  pontosAcumuladosBrutos: number;
  pontosResgatadosNoCiclo: number;
  saldoPontosDisponiveis: number;
  faltamParaVoucher50k: number;
  podeGerarVoucherAnual: boolean;
  motivoBloqueioVoucher?: string;
  possuiCupom100Ativo: boolean;
  mesAtualBreakdown: MonthlyPointsBreakdown;
  historicoMensal: MonthlyPointsBreakdown[];
}

export interface MonthlyPartnerSettlementRow {
  mesReferencia: string;
  parceiroId: string;
  parceiroNome: string;
  parceiroCodigo: string;
  parceiroEmail: string;
  parceiroTelefone?: string;
  parceiroChavePix?: string;
  totalIndicadosMes: number;
  aguardandoConfirmacao: number;
  liberadosParaPagamento: number;
  jaPagos: number;
  valorLiberadoCentavos: number;
  valorPagoCentavos: number;
  valorAguardandoCentavos: number;
  pontosMes: number;
  bonus50NoMes: boolean;
  referrals: PartnerReferral[];
}

function notifyPartnerDataUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PARTNER_DATA_UPDATED_EVENT));
  }
}

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, list: T[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(list));
  notifyPartnerDataUpdated();
}

export function normalizeReferralCode(code: string): string {
  return String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .trim();
}

export function getMonthRefFromIso(isoOrDate: string | Date = new Date()): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function addMonthsToIso(iso: string, months: number): string {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

export function buildCpfFingerprintSimple(rawCpf: string): string {
  const digits = String(rawCpf || '').replace(/\D/g, '');
  if (!digits) return '';
  // Hash determinístico leve (compatível síncrono em browser e Node)
  let hash = 2166136261;
  for (let i = 0; i < digits.length; i++) {
    hash ^= digits.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `cpf_${(hash >>> 0).toString(16).padStart(8, '0')}_${digits.slice(-4)}`;
}

function syncPartnerAuditLogNonBlocking(entry: {
  id: string;
  organizacaoId: string;
  usuarioId: string;
  usuarioNome: string;
  acao: string;
  entidade: string;
  entidadeId: string;
  detalhes: string;
  timestamp: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    void supabaseAdapter.addAuditLog(entry).catch(() => {
      // preservado localmente (cloudOutbox reenvia quando houver rede)
    });
  } catch {
    // preservado localmente
  }
}

export function generatePartnerCode(partnerName: string): string {
  const prefix = String(partnerName || 'AD')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(2, 'X');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PARC-${prefix}-${suffix}`;
}

export function generateCommissionReceiptCode(now = new Date()): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AUT-COM-${rand}-${now.getFullYear()}`;
}

// ============================================================================
// CRUD DE PARCEIROS
// ============================================================================

export function getPartners(): PartnerProfile[] {
  return readJsonArray<PartnerProfile>(PARTNERS_STORAGE_KEY).sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR')
  );
}

export function getPartnerByUserId(userId: string): PartnerProfile | null {
  if (!userId) return null;
  return getPartners().find((p) => p.userId === userId || p.id === userId) || null;
}

export function getPartnerByCode(code: string): PartnerProfile | null {
  const norm = normalizeReferralCode(code);
  if (!norm) return null;
  return (
    getPartners().find(
      (p) => p.ativo && normalizeReferralCode(p.codigoIndicacao) === norm
    ) || null
  );
}

export interface PartnerUserCandidate {
  id: string;
  nome: string;
  email: string;
  telefone?: string;
  cidade?: string;
  estado?: string;
  pixChave?: string;
  pixConfig?: { chave?: string };
}

export async function setInstructorAsPartner(
  user: PartnerUserCandidate,
  ativo: boolean
): Promise<PartnerProfile> {
  const list = getPartners();
  const idx = list.findIndex((p) => p.userId === user.id || p.id === user.id);
  const nowIso = new Date().toISOString();
  const cidadeUf = user.cidade && user.estado ? `${user.cidade}/${user.estado}` : undefined;
  const resolvedPix = user.pixConfig?.chave || user.pixChave;

  let profile: PartnerProfile;
  if (idx >= 0) {
    profile = {
      ...list[idx],
      nome: user.nome,
      email: user.email,
      telefone: user.telefone || list[idx].telefone,
      cidadeUf: cidadeUf || list[idx].cidadeUf,
      chavePix: resolvedPix || list[idx].chavePix,
      ativo,
      atualizadoEm: nowIso,
    };
    const next = [...list];
    next[idx] = profile;
    writeJsonArray(PARTNERS_STORAGE_KEY, next);
  } else {
    // Garante código único
    let code = generatePartnerCode(user.nome);
    while (list.some((p) => p.codigoIndicacao === code)) {
      code = generatePartnerCode(user.nome);
    }
    profile = {
      id: user.id,
      userId: user.id,
      nome: user.nome,
      email: user.email,
      telefone: user.telefone,
      cidadeUf,
      codigoIndicacao: code,
      ativo,
      chavePix: resolvedPix,
      criadoEm: nowIso,
      atualizadoEm: nowIso,
    };
    writeJsonArray(PARTNERS_STORAGE_KEY, [profile, ...list]);
  }

  syncPartnerAuditLogNonBlocking({
    id: `partner_${profile.id}`,
    organizacaoId: 'master_partners',
    usuarioId: user.id,
    usuarioNome: profile.nome,
    acao: ativo ? 'ATIVAR_PARCEIRO_INDICACAO' : 'DESATIVAR_PARCEIRO_INDICACAO',
    entidade: 'PartnerProfile',
    entidadeId: profile.id,
    detalhes: JSON.stringify(profile),
    timestamp: nowIso,
  });

  return profile;
}

// ============================================================================
// REGISTRO DE INDICAÇÃO (EXCLUSIVO PARA CADASTRO DE INSTRUTOR)
// ============================================================================

export function getPartnerReferrals(): PartnerReferral[] {
  return readJsonArray<PartnerReferral>(PARTNER_REFERRALS_STORAGE_KEY).sort((a, b) =>
    (b.dataCadastro || '').localeCompare(a.dataCadastro || '')
  );
}

export interface RegisterPartnerReferralInput {
  codigoIndicacao: string;
  instrutorId: string;
  instrutorNome: string;
  instrutorCidadeUf: string;
  instrutorCpf: string;
  instrutorTelefone: string;
  instrutorEmail: string;
  planoContratado: SaaSPlanType;
  valorMensalidadeCentavos: number;
  dataCadastroIso?: string;
}

export async function registerPartnerReferral(
  input: RegisterPartnerReferralInput
): Promise<PartnerReferral> {
  const partner = getPartnerByCode(input.codigoIndicacao);
  if (!partner) {
    throw new Error('Código de indicação inválido ou inativo.');
  }

  // Validação obrigatória de todos os campos cadastrais do instrutor indicado
  const instrutorNome = (input.instrutorNome || '').trim();
  const instrutorCidadeUf = (input.instrutorCidadeUf || '').trim();
  const instrutorTelefone = (input.instrutorTelefone || '').trim();
  const instEmail = (input.instrutorEmail || '').toLowerCase().trim();
  const cpfDigits = String(input.instrutorCpf || '').replace(/\D/g, '');

  if (instrutorNome.length < 3) {
    throw new Error('Nome do instrutor indicado é obrigatório (mínimo 3 caracteres).');
  }
  if (instrutorCidadeUf.length < 2) {
    throw new Error('Cidade/UF do instrutor indicado é obrigatória.');
  }
  if (cpfDigits.length !== 11) {
    throw new Error('CPF válido (11 dígitos) do instrutor indicado é obrigatório.');
  }
  if (instrutorTelefone.replace(/\D/g, '').length < 8) {
    throw new Error('Telefone válido do instrutor indicado é obrigatório.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(instEmail)) {
    throw new Error('E-mail válido do instrutor indicado é obrigatório.');
  }
  if (!input.planoContratado) {
    throw new Error('Plano contratado do instrutor indicado é obrigatório.');
  }

  // Anti-fraude 1: bloqueia auto-indicação (mesmo ID, e-mail ou telefone)
  const partnerEmail = (partner.email || '').toLowerCase().trim();
  const partnerPhone = (partner.telefone || '').replace(/\D/g, '');
  const instPhone = instrutorTelefone.replace(/\D/g, '');

  if (
    partner.userId === input.instrutorId ||
    (partnerEmail && instEmail && partnerEmail === instEmail) ||
    (partnerPhone.length >= 10 && instPhone.length >= 10 && partnerPhone === instPhone)
  ) {
    throw new Error('Auto-indicação não permitida: o parceiro não pode usar o próprio código de indicação.');
  }

  const cpfFp = buildCpfFingerprintSimple(cpfDigits);
  const existing = getPartnerReferrals();

  // Anti-fraude 2: o mesmo CPF ou mesmo instrutorId não pode gerar comissão duplicada de 1ª mensalidade
  const duplicate = existing.find(
    (r) =>
      r.status !== 'CANCELADA' &&
      (r.instrutorId === input.instrutorId ||
        (cpfFp && r.instrutorCpfFingerprint === cpfFp) ||
        (instEmail && r.instrutorEmail.toLowerCase() === instEmail))
  );
  if (duplicate) {
    throw new Error('Este instrutor (CPF/e-mail) já possui indicação registrada na plataforma.');
  }

  const nowIso = input.dataCadastroIso || new Date().toISOString();
  const valorMensal = Math.max(0, Math.round(Number(input.valorMensalidadeCentavos) || 0));
  const valorComissao = Math.round(valorMensal * COMMISSION_RATE);

  const referral: PartnerReferral = {
    id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    parceiroId: partner.id,
    parceiroNome: partner.nome,
    codigoIndicacao: partner.codigoIndicacao,
    instrutorId: input.instrutorId,
    instrutorNome: input.instrutorNome.trim(),
    instrutorCidadeUf: input.instrutorCidadeUf.trim() || 'Não informada',
    instrutorCpfMascarado: cpfDigits.length === 11 ? maskCPF(cpfDigits) : '***.***.***-**',
    instrutorCpfFingerprint: cpfFp,
    instrutorTelefone: input.instrutorTelefone.trim(),
    instrutorEmail: instEmail,
    planoContratado: input.planoContratado,
    valorMensalidadeCentavos: valorMensal,
    valorComissaoCentavos: valorComissao,
    mesCadastro: getMonthRefFromIso(nowIso),
    dataCadastro: nowIso,
    status: 'AGUARDANDO_1A_MENSALIDADE',
    atualizadoEm: nowIso,
  };

  writeJsonArray(PARTNER_REFERRALS_STORAGE_KEY, [referral, ...existing]);

  syncPartnerAuditLogNonBlocking({
    id: referral.id,
    organizacaoId: partner.id,
    usuarioId: input.instrutorId,
    usuarioNome: referral.instrutorNome,
    acao: 'REGISTRAR_INDICACAO_PARCEIRO',
    entidade: 'PartnerReferral',
    entidadeId: referral.id,
    detalhes: JSON.stringify(referral),
    timestamp: nowIso,
  });

  return referral;
}

/**
 * Confirma o recebimento da 1ª mensalidade do instrutor indicado:
 * - Libera a comissão de 10% (somente 1º mês) para pagamento no módulo Contábil
 * - Credita os 1.000 pontos (e conta para a meta mensal de 20 = +50% bônus)
 * - Idempotente: se já estiver liberada ou paga, impede re-processamento duplicado.
 */
export async function confirmFirstMonthPaymentForReferral(
  referralId: string,
  confirmedByName: string,
  confirmedAtIso?: string
): Promise<PartnerReferral> {
  const list = getPartnerReferrals();
  const idx = list.findIndex((r) => r.id === referralId);
  if (idx === -1) {
    throw new Error('Indicação não encontrada.');
  }

  const current = list[idx];
  if (current.status === 'COMISSAO_PAGA') {
    throw new Error('Esta indicação já teve a comissão paga e está bloqueada contra alterações.');
  }
  if (current.status === 'COMISSAO_LIBERADA') {
    return current; // idempotente
  }
  if (current.status === 'CANCELADA') {
    throw new Error('Indicação cancelada não pode ser confirmada.');
  }

  const nowIso = confirmedAtIso || new Date().toISOString();
  const updated: PartnerReferral = {
    ...current,
    status: 'COMISSAO_LIBERADA',
    primeiraMensalidadeConfirmadaEm: nowIso,
    primeiraMensalidadeConfirmadaPor: confirmedByName,
    atualizadoEm: nowIso,
  };

  const next = [...list];
  next[idx] = updated;
  writeJsonArray(PARTNER_REFERRALS_STORAGE_KEY, next);

  syncPartnerAuditLogNonBlocking({
    id: `${updated.id}_confirmed`,
    organizacaoId: updated.parceiroId,
    usuarioId: 'super_admin',
    usuarioNome: confirmedByName,
    acao: 'CONFIRMAR_1A_MENSALIDADE_INDICACAO',
    entidade: 'PartnerReferral',
    entidadeId: updated.id,
    detalhes: JSON.stringify(updated),
    timestamp: nowIso,
  });

  return updated;
}

// ============================================================================
// MOTOR DE PONTOS (1.000 PTS + META 20/MÊS = +50% + EXPIRAÇÃO 24 MESES)
// ============================================================================

export function getPartnerAnnualVouchers(): PartnerAnnualVoucher[] {
  return readJsonArray<PartnerAnnualVoucher>(PARTNER_VOUCHERS_STORAGE_KEY).sort((a, b) =>
    (b.geradoEm || '').localeCompare(a.geradoEm || '')
  );
}

/**
 * Verifica se o parceiro já possui um cupom de 100% ativo (seja voucher anual de pontos
 * ou cupom de 100% aplicado na assinatura da organização dele).
 */
export function hasPartnerActive100PercentCoupon(
  parceiroId: string,
  now = new Date()
): boolean {
  const nowIso = now.toISOString();
  const activeAnnualVoucher = getPartnerAnnualVouchers().some(
    (v) => v.parceiroId === parceiroId && v.ativo && v.validoAte > nowIso
  );
  if (activeAnnualVoucher) return true;

  // Checa também se a organização do instrutor parceiro já está usando um cupom de 100% na assinatura
  try {
    const user = db.getUsers().find((u) => u.id === parceiroId);
    if (user?.organizacaoId) {
      const org = db.getOrganization(user.organizacaoId) as any;
      const sub = org?.assinaturaPlataforma || org?.assinatura;
      if (sub && sub.valorFinalMensalCentavos === 0 && (sub.descontoAplicadoCentavos || 0) > 0) {
        if (!sub.validoAte || sub.validoAte > nowIso) {
          return true;
        }
      }
      if (org && org.valorMensalidadeCentavos === 0 && org.cupomAplicado) {
        if (!org.dataVencimentoPlano || org.dataVencimentoPlano > nowIso) {
          return true;
        }
      }
    }
  } catch {
    // ambiente sem localStorage completo
  }

  return false;
}

/**
 * Calcula toda a pontuação do parceiro respeitando:
 * - Somente indicações com 1ª mensalidade confirmada (COMISSAO_LIBERADA ou COMISSAO_PAGA)
 * - 1.000 pts por indicação no mês; >= 20 no mesmo mês recebe +50% de bônus sobre os pontos daquele mês
 * - Ciclo de 24 meses a partir do 1º cadastro confirmado do ciclo
 * - Se passar de 24 meses sem atingir 50.000 pts, expira e zera, reiniciando o ciclo no 1º cadastro após a expiração
 * - Resgate de 50.000 pts desconta 50.000 e preserva o excedente
 */
export function calculatePartnerPointsSummary(
  parceiroId: string,
  now = new Date()
): PartnerPointsSummary {
  const confirmedReferrals = getPartnerReferrals()
    .filter(
      (r) =>
        r.parceiroId === parceiroId &&
        (r.status === 'COMISSAO_LIBERADA' || r.status === 'COMISSAO_PAGA')
    )
    .sort((a, b) => (a.dataCadastro || '').localeCompare(b.dataCadastro || ''));

  const vouchers = getPartnerAnnualVouchers().filter((v) => v.parceiroId === parceiroId);
  const nowIso = now.toISOString();
  const currentMonthRef = getMonthRefFromIso(now);

  // Avança ciclos de 24 meses: se um ciclo expirou antes de atingir 50.000 pts,
  // os pontos daquele ciclo expiram (zeram) e um novo ciclo começa no próximo cadastro após a expiração.
  let cycleStartIso: string | null = null;
  let cycleEndIso: string | null = null;
  let activeCycleReferrals: PartnerReferral[] = [];

  for (const ref of confirmedReferrals) {
    if (!cycleStartIso) {
      cycleStartIso = ref.dataCadastro;
      cycleEndIso = addMonthsToIso(cycleStartIso, POINTS_EXPIRATION_MONTHS);
      activeCycleReferrals = [ref];
      continue;
    }

    if (cycleEndIso && ref.dataCadastro > cycleEndIso) {
      // O ciclo anterior terminou antes desta nova indicação -> inicia novo ciclo de 24 meses a partir deste cadastro
      cycleStartIso = ref.dataCadastro;
      cycleEndIso = addMonthsToIso(cycleStartIso, POINTS_EXPIRATION_MONTHS);
      activeCycleReferrals = [ref];
    } else {
      activeCycleReferrals.push(ref);
    }
  }

  // Checa se o ciclo atual já expirou na data "now"
  const cicloExpirado = Boolean(cycleEndIso && nowIso > cycleEndIso);
  if (cicloExpirado) {
    activeCycleReferrals = [];
  }

  // Agrupa por mês (YYYY-MM) dentro do ciclo vigente
  const byMonth = new Map<string, number>();
  for (const ref of activeCycleReferrals) {
    const m = ref.mesCadastro || getMonthRefFromIso(ref.dataCadastro);
    byMonth.set(m, (byMonth.get(m) || 0) + 1);
  }

  const historicoMensal: MonthlyPointsBreakdown[] = Array.from(byMonth.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mesRef, count]) => {
      const pontosBase = count * POINTS_PER_REFERRAL;
      const bonus50Aplicado = count >= MONTHLY_BONUS_THRESHOLD;
      const pontosBonus = bonus50Aplicado ? Math.round(pontosBase * MONTHLY_BONUS_RATE) : 0;
      return {
        mesRef,
        indicadosConfirmados: count,
        pontosBase,
        bonus50Aplicado,
        pontosBonus,
        pontosTotaisMes: pontosBase + pontosBonus,
      };
    });

  const pontosAcumuladosBrutos = historicoMensal.reduce((acc, m) => acc + m.pontosTotaisMes, 0);

  // Desconta apenas vouchers gerados dentro do ciclo vigente
  const pontosResgatadosNoCiclo =
    cicloExpirado || !cycleStartIso
      ? 0
      : vouchers
          .filter((v) => v.geradoEm >= cycleStartIso!)
          .reduce((acc, v) => acc + (v.pontosConsumidos || POINTS_REQUIRED_FOR_ANNUAL_VOUCHER), 0);

  const saldoPontosDisponiveis = Math.max(0, pontosAcumuladosBrutos - pontosResgatadosNoCiclo);
  const faltamParaVoucher50k = Math.max(0, POINTS_REQUIRED_FOR_ANNUAL_VOUCHER - saldoPontosDisponiveis);
  const possuiCupom100Ativo = hasPartnerActive100PercentCoupon(parceiroId, now);

  let podeGerarVoucherAnual = saldoPontosDisponiveis >= POINTS_REQUIRED_FOR_ANNUAL_VOUCHER && !possuiCupom100Ativo;
  let motivoBloqueioVoucher: string | undefined;
  if (possuiCupom100Ativo) {
    podeGerarVoucherAnual = false;
    motivoBloqueioVoucher = 'Você já possui um cupom de 100% de desconto ativo na plataforma.';
  } else if (saldoPontosDisponiveis < POINTS_REQUIRED_FOR_ANNUAL_VOUCHER) {
    motivoBloqueioVoucher = `Faltam ${faltamParaVoucher50k.toLocaleString('pt-BR')} pontos para liberar o cupom de 1 ano grátis.`;
  }

  const mesAtualBreakdown: MonthlyPointsBreakdown = historicoMensal.find(
    (m) => m.mesRef === currentMonthRef
  ) || {
    mesRef: currentMonthRef,
    indicadosConfirmados: 0,
    pontosBase: 0,
    bonus50Aplicado: false,
    pontosBonus: 0,
    pontosTotaisMes: 0,
  };

  const diasRestantesCiclo =
    cycleEndIso && !cicloExpirado
      ? Math.max(0, Math.ceil((new Date(cycleEndIso).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
      : null;

  return {
    parceiroId,
    cicloInicioEm: cicloExpirado ? null : cycleStartIso,
    cicloExpiraEm: cicloExpirado ? null : cycleEndIso,
    cicloExpirado,
    diasRestantesCiclo,
    totalIndicadosNoCiclo: activeCycleReferrals.length,
    pontosAcumuladosBrutos,
    pontosResgatadosNoCiclo,
    saldoPontosDisponiveis,
    faltamParaVoucher50k,
    podeGerarVoucherAnual,
    motivoBloqueioVoucher,
    possuiCupom100Ativo,
    mesAtualBreakdown,
    historicoMensal,
  };
}

/**
 * Resgata 50.000 pontos por um código de 100% de desconto na mensalidade por 1 ano (12 meses).
 * - Mantém pontos excedentes no saldo.
 * - Bloqueia se já existir cupom de 100% ativo.
 */
export async function redeemAnnualFreeVoucher(
  parceiroId: string,
  now = new Date()
): Promise<PartnerAnnualVoucher> {
  const partner = getPartnerByUserId(parceiroId);
  if (!partner) {
    throw new Error('Parceiro não encontrado.');
  }

  const summary = calculatePartnerPointsSummary(parceiroId, now);
  if (summary.possuiCupom100Ativo) {
    throw new Error('Não é permitido gerar outro cupom de 100% enquanto já houver um cupom de 100% ativo.');
  }
  if (summary.saldoPontosDisponiveis < POINTS_REQUIRED_FOR_ANNUAL_VOUCHER) {
    throw new Error(
      `Saldo insuficiente: são necessários ${POINTS_REQUIRED_FOR_ANNUAL_VOUCHER.toLocaleString('pt-BR')} pontos (saldo atual: ${summary.saldoPontosDisponiveis.toLocaleString('pt-BR')} pts).`
    );
  }

  const nowIso = now.toISOString();
  const validoAte = addMonthsToIso(nowIso, 12);
  const codigo = `ANUAL100-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const voucher: PartnerAnnualVoucher = {
    id: `vouch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    codigo,
    parceiroId: partner.id,
    parceiroNome: partner.nome,
    pontosConsumidos: POINTS_REQUIRED_FOR_ANNUAL_VOUCHER,
    descontoPercentual: 100,
    duracaoMeses: 12,
    geradoEm: nowIso,
    validoAte,
    ativo: true,
  };

  const list = getPartnerAnnualVouchers();
  writeJsonArray(PARTNER_VOUCHERS_STORAGE_KEY, [voucher, ...list]);

  syncPartnerAuditLogNonBlocking({
    id: voucher.id,
    organizacaoId: partner.id,
    usuarioId: partner.userId,
    usuarioNome: partner.nome,
    acao: 'RESGATAR_CUPOM_ANUAL_100',
    entidade: 'PartnerAnnualVoucher',
    entidadeId: voucher.codigo,
    detalhes: JSON.stringify(voucher),
    timestamp: nowIso,
  });

  return voucher;
}

// ============================================================================
// CONTÁBIL: FECHAMENTO MENSAL & PAGAMENTO ANTI-DUPLICIDADE COM RECIBO
// ============================================================================

export function getPartnerCommissionPayments(): PartnerCommissionPayment[] {
  return readJsonArray<PartnerCommissionPayment>(PARTNER_PAYMENTS_STORAGE_KEY).sort((a, b) =>
    (b.pagoEm || '').localeCompare(a.pagoEm || '')
  );
}

export function getMonthlyPartnerSettlements(mesReferencia: string): MonthlyPartnerSettlementRow[] {
  const partners = getPartners();
  const partnerById = new Map(partners.map((p) => [p.id, p]));
  const monthReferrals = getPartnerReferrals().filter(
    (r) => r.mesCadastro === mesReferencia && r.status !== 'CANCELADA'
  );

  const grouped = new Map<string, PartnerReferral[]>();
  for (const r of monthReferrals) {
    const arr = grouped.get(r.parceiroId) || [];
    arr.push(r);
    grouped.set(r.parceiroId, arr);
  }

  const rows: MonthlyPartnerSettlementRow[] = [];
  for (const [parceiroId, refs] of grouped.entries()) {
    const p = partnerById.get(parceiroId);
    const aguardando = refs.filter((r) => r.status === 'AGUARDANDO_1A_MENSALIDADE');
    const liberados = refs.filter((r) => r.status === 'COMISSAO_LIBERADA');
    const pagos = refs.filter((r) => r.status === 'COMISSAO_PAGA');
    const confirmados = liberados.length + pagos.length;
    const pontosBase = confirmados * POINTS_PER_REFERRAL;
    const bonus50NoMes = confirmados >= MONTHLY_BONUS_THRESHOLD;
    const pontosMes = bonus50NoMes ? Math.round(pontosBase * (1 + MONTHLY_BONUS_RATE)) : pontosBase;

    rows.push({
      mesReferencia,
      parceiroId,
      parceiroNome: p?.nome || refs[0].parceiroNome,
      parceiroCodigo: p?.codigoIndicacao || refs[0].codigoIndicacao,
      parceiroEmail: p?.email || '',
      parceiroTelefone: p?.telefone,
      parceiroChavePix: p?.chavePix,
      totalIndicadosMes: refs.length,
      aguardandoConfirmacao: aguardando.length,
      liberadosParaPagamento: liberados.length,
      jaPagos: pagos.length,
      valorAguardandoCentavos: aguardando.reduce((s, r) => s + r.valorComissaoCentavos, 0),
      valorLiberadoCentavos: liberados.reduce((s, r) => s + r.valorComissaoCentavos, 0),
      valorPagoCentavos: pagos.reduce((s, r) => s + r.valorComissaoCentavos, 0),
      pontosMes,
      bonus50NoMes,
      referrals: refs,
    });
  }

  return rows.sort((a, b) => b.valorLiberadoCentavos - a.valorLiberadoCentavos || a.parceiroNome.localeCompare(b.parceiroNome, 'pt-BR'));
}

export interface PayPartnerCommissionInput {
  parceiroId: string;
  mesReferencia: string;
  referralIds: string[];
  formaPagamento: 'PIX' | 'TRANSFERENCIA' | 'OUTRO';
  observacao?: string;
  pagoPorNome: string;
}

/**
 * Executa o pagamento das comissões liberadas de um parceiro no mês com TRAVA ANTI-DUPLICIDADE:
 * - Rejeita imediatamente se qualquer referralId já foi pago ou não pertence ao parceiro ou não teve a 1ª mensalidade confirmada.
 * - Marca todas as indicações como COMISSAO_PAGA (imutável) e gera o registro oficial do recibo.
 */
export async function payPartnerCommissions(
  input: PayPartnerCommissionInput
): Promise<{ payment: PartnerCommissionPayment; paidReferrals: PartnerReferral[] }> {
  const uniqueIds = Array.from(new Set(input.referralIds));
  if (uniqueIds.length === 0) {
    throw new Error('Nenhuma comissão liberada selecionada para pagamento.');
  }

  const allReferrals = getPartnerReferrals();
  const existingPayments = getPartnerCommissionPayments();
  const alreadyPaidIds = new Set(existingPayments.flatMap((p) => p.referralIds));

  const targetReferrals: PartnerReferral[] = [];
  for (const id of uniqueIds) {
    if (alreadyPaidIds.has(id)) {
      throw new Error('Bloqueio anti-duplicidade: uma ou mais indicações já possuem recibo de comissão paga.');
    }
    const ref = allReferrals.find((r) => r.id === id);
    if (!ref) {
      throw new Error(`Indicação ${id} não encontrada.`);
    }
    if (ref.parceiroId !== input.parceiroId) {
      throw new Error('Indicação não pertence ao parceiro informado.');
    }
    if (ref.status === 'COMISSAO_PAGA') {
      throw new Error(`Bloqueio anti-duplicidade: a comissão de ${ref.instrutorNome} já foi paga.`);
    }
    if (ref.status !== 'COMISSAO_LIBERADA') {
      throw new Error(
        `A comissão de ${ref.instrutorNome} ainda aguarda confirmação da 1ª mensalidade e não pode ser paga.`
      );
    }
    targetReferrals.push(ref);
  }

  const partner = getPartnerByUserId(input.parceiroId);
  const nowIso = new Date().toISOString();
  const paymentId = `paycom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const codigoAutenticidade = generateCommissionReceiptCode();

  const payment: PartnerCommissionPayment = {
    id: paymentId,
    codigoAutenticidade,
    parceiroId: input.parceiroId,
    parceiroNome: partner?.nome || targetReferrals[0].parceiroNome,
    parceiroEmail: partner?.email || '',
    parceiroTelefone: partner?.telefone,
    parceiroChavePix: partner?.chavePix,
    mesReferencia: input.mesReferencia,
    referralIds: uniqueIds,
    quantidadeIndicados: targetReferrals.length,
    valorTotalMensalidadesCentavos: targetReferrals.reduce((s, r) => s + r.valorMensalidadeCentavos, 0),
    valorTotalComissaoCentavos: targetReferrals.reduce((s, r) => s + r.valorComissaoCentavos, 0),
    formaPagamento: input.formaPagamento,
    observacao: (input.observacao || '').trim() || undefined,
    pagoPorNome: input.pagoPorNome,
    pagoEm: nowIso,
  };

  // Atualiza status das indicações para COMISSAO_PAGA atomicamente
  const idSet = new Set(uniqueIds);
  const updatedReferrals = allReferrals.map((r) =>
    idSet.has(r.id)
      ? {
          ...r,
          status: 'COMISSAO_PAGA' as const,
          pagamentoComissaoId: paymentId,
          comissaoPagaEm: nowIso,
          atualizadoEm: nowIso,
        }
      : r
  );

  writeJsonArray(PARTNER_PAYMENTS_STORAGE_KEY, [payment, ...existingPayments]);
  writeJsonArray(PARTNER_REFERRALS_STORAGE_KEY, updatedReferrals);

  syncPartnerAuditLogNonBlocking({
    id: payment.id,
    organizacaoId: input.parceiroId,
    usuarioId: 'super_admin',
    usuarioNome: input.pagoPorNome,
    acao: 'PAGAR_COMISSAO_PARCEIRO',
    entidade: 'PartnerCommissionPayment',
    entidadeId: payment.codigoAutenticidade,
    detalhes: JSON.stringify(payment),
    timestamp: nowIso,
  });

  return {
    payment,
    paidReferrals: updatedReferrals.filter((r) => idSet.has(r.id)),
  };
}
