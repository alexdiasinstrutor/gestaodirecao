import { supabase, supabaseUrl } from '../lib/supabaseClient';

export const GPS_OFFICIAL_LINKS = {
  sal: 'https://sal.rfb.gov.br/PortalSalInternet/',
  meuInss: 'https://meu.inss.gov.br/',
  simularAposentadoria: 'https://www.gov.br/pt-br/servicos/simular-aposentadoria',
  calculoGps: 'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/calculo-da-guia-da-previdencia-social-gps',
} as const;

export type GpsIncomeSource =
  | 'CONTA_PROPRIA_PF'
  | 'SERVICO_PJ'
  | 'CLT_CONCOMITANTE'
  | 'MEI'
  | 'OUTRO_CI';

export type GpsPlanType =
  | 'CI_SIMPLIFICADO'
  | 'CI_NORMAL'
  | 'MEI_DAS'
  | 'CLT_CONCOMITANTE'
  | 'A_VERIFICAR';

export type GpsPlanningStatus =
  | 'SEM_OBRIGACAO_CONFIRMADA'
  | 'A_VERIFICAR'
  | 'PREVISTA'
  | 'AGUARDANDO_PAGAMENTO'
  | 'PAGAMENTO_INFORMADO'
  | 'COMPROVANTE_ANEXADO'
  | 'DIVERGENCIA'
  | 'CONFERIDO_NO_CNIS';

export interface GpsProfile {
  id: string;
  organizationId: string;
  userId: string;
  tipoPerfil: GpsPlanType;
  fonteRenda: GpsIncomeSource;
  codigoPadrao: string; // '1163' | '1007' | 'DAS'
  lembretesOptIn: boolean;
  updatedAt: string;
}

export interface GpsCompetenceRule {
  ano: number;
  pisoCentavos: number;
  tetoCentavos: number | null;
  tetoPendentePortaria: boolean;
  ciSimplificado11Centavos: number;
  ciNormalMin20Centavos: number;
  meiInss5Centavos: number;
  fonteNormativa: string;
  atualizadoEm: string;
}

export interface GpsAttachmentRecord {
  id: string;
  pagamentoId: string;
  organizationId: string;
  userId: string;
  nomeOriginal: string;
  mimeType: 'image/jpeg' | 'image/gif' | 'image/png' | 'image/webp' | 'application/pdf';
  tamanhoBytes: number;
  hashSha256: string;
  dataUrlPreview?: string;
  createdAt: string;
}

export interface GpsPaymentRecord {
  id: string;
  organizationId: string;
  userId: string;
  competencia: string; // MM/AAAA
  dataEfetiva: string; // YYYY-MM-DD
  codigoGps: string;
  valorPrincipalCentavos: number;
  jurosCentavos: number;
  multaCentavos: number;
  totalPagoCentavos: number;
  statusEvidencia: 'PAGAMENTO_INFORMADO' | 'COMPROVANTE_ANEXADO' | 'DIVERGENCIA' | 'CONFERIDO_NO_CNIS';
  canalOpcional?: string;
  observacoes?: string;
  idempotencyKey: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GpsAnnualRow {
  competencia: string; // MM/AAAA
  vencimento: string; // YYYY-MM-DD
  codigoGps: string;
  regraRef: string;
  estimadoCentavos: number;
  informadoPagoCentavos: number;
  pendenteCentavos: number;
  status: GpsPlanningStatus;
  pagamentos: GpsPaymentRecord[];
  anexos: GpsAttachmentRecord[];
  emAtraso: boolean;
}

export interface GpsAnnualPanel {
  ano: number;
  totalPrevistoCentavos: number;
  totalInformadoPagoCentavos: number;
  totalPendenteCentavos: number;
  atrasosCount: number;
  rows: GpsAnnualRow[];
}

export interface GpsActor {
  userId: string;
  organizationId: string;
  role: string;
}

export const MAX_GPS_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const STORAGE_KEYS = {
  profiles: 'gestaoad_gps_v1_profiles',
  payments: 'gestaoad_gps_v1_payments',
  attachments: 'gestaoad_gps_v1_attachments',
  cnis: 'gestaoad_gps_v1_cnis_status',
} as const;

const memoryStore = new Map<string, string>();

function readStore<T>(key: string, fallback: T): T {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    }
    const raw = memoryStore.get(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, serialized);
  } else {
    memoryStore.set(key, serialized);
  }
}

function newId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

function hasRemoteSupabase(): boolean {
  return Boolean(supabaseUrl) && !supabaseUrl.includes('placeholder.supabase.co');
}

export function getGpsRuleForCompetence(competenciaMmYyyy: string): GpsCompetenceRule {
  const parts = competenciaMmYyyy.split('/');
  const ano = Number(parts[1] || 2026);
  if (ano >= 2027) {
    return {
      ano,
      pisoCentavos: 174300, // R$ 1.743,00 (Decreto 13.219/2026)
      tetoCentavos: null, // Teto 2027 pendente de portaria anual
      tetoPendentePortaria: true,
      ciSimplificado11Centavos: 19173, // R$ 191,73
      ciNormalMin20Centavos: 34860, // R$ 348,60
      meiInss5Centavos: 8715, // R$ 87,15
      fonteNormativa: 'Decreto nº 13.219/2026 (mínimo R$ 1.743,00; teto pendente de portaria)',
      atualizadoEm: '2026-12-29',
    };
  }
  return {
    ano: 2026,
    pisoCentavos: 162100, // R$ 1.621,00
    tetoCentavos: 847555, // R$ 8.475,55
    tetoPendentePortaria: false,
    ciSimplificado11Centavos: 17831, // R$ 178,31
    ciNormalMin20Centavos: 32420, // R$ 324,20
    meiInss5Centavos: 8105, // R$ 81,05
    fonteNormativa: 'Tabela Oficial INSS 2026 (piso R$ 1.621,00 / teto R$ 8.475,55)',
    atualizadoEm: '2026-12-29',
  };
}

export function computeCompetenceDueDate(competenciaMmYyyy: string): string {
  const [mmStr, yyyyStr] = competenciaMmYyyy.split('/');
  const mm = Number(mmStr || 1);
  const yyyy = Number(yyyyStr || 2026);
  const nextMonth = mm === 12 ? 1 : mm + 1;
  const nextYear = mm === 12 ? yyyy + 1 : yyyy;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-15`;
}

export function sanitizeAttachmentFilename(name: string): string {
  return String(name ?? 'comprovante')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
}

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/gif',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export function validateGpsAttachment(params: {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}): { ok: boolean; error?: string; sanitizedName?: string } {
  if (!ALLOWED_MIMES.has(params.mimeType)) {
    return {
      ok: false,
      error: 'Tipo de arquivo não permitido. Aceito apenas JPEG, GIF, PNG, WebP e PDF.',
    };
  }
  if (!params.bytes || params.bytes.byteLength === 0) {
    return { ok: false, error: 'Arquivo vazio.' };
  }
  if (params.bytes.byteLength > MAX_GPS_ATTACHMENT_BYTES) {
    return { ok: false, error: 'Arquivo excede o limite de 10 MB.' };
  }

  const b = params.bytes;
  // Rejeitar executáveis Windows (MZ) ou ELF
  if ((b[0] === 0x4d && b[1] === 0x5a) || (b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46)) {
    return { ok: false, error: 'Arquivo executável bloqueado por segurança.' };
  }

  let magicOk = false;
  if (params.mimeType === 'image/jpeg') {
    magicOk = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  } else if (params.mimeType === 'image/png') {
    magicOk = b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  } else if (params.mimeType === 'image/gif') {
    const head = String.fromCharCode(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0);
    magicOk = head === 'GIF8';
  } else if (params.mimeType === 'image/webp') {
    const riff = String.fromCharCode(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0);
    const webp = String.fromCharCode(b[8] || 0, b[9] || 0, b[10] || 0, b[11] || 0);
    magicOk = riff === 'RIFF' && webp === 'WEBP';
  } else if (params.mimeType === 'application/pdf') {
    const head = String.fromCharCode(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0, b[4] || 0);
    magicOk = head === '%PDF-';
  }

  if (!magicOk) {
    return {
      ok: false,
      error: 'Assinatura binária do arquivo não corresponde ao MIME informado.',
    };
  }

  return { ok: true, sanitizedName: sanitizeAttachmentFilename(params.name) };
}

export function getGpsProfile(actor: GpsActor): GpsProfile {
  const all = readStore<GpsProfile[]>(STORAGE_KEYS.profiles, []);
  const found = all.find((p) => p.organizationId === actor.organizationId && p.userId === actor.userId);
  if (found) return found;
  return {
    id: `gps_prof_${actor.userId}`,
    organizationId: actor.organizationId,
    userId: actor.userId,
    tipoPerfil: 'CI_SIMPLIFICADO',
    fonteRenda: 'CONTA_PROPRIA_PF',
    codigoPadrao: '1163',
    lembretesOptIn: false,
    updatedAt: new Date().toISOString(),
  };
}

export function saveGpsProfile(
  actor: GpsActor,
  update: Pick<GpsProfile, 'tipoPerfil' | 'fonteRenda' | 'codigoPadrao' | 'lembretesOptIn'>
): GpsProfile {
  const all = readStore<GpsProfile[]>(STORAGE_KEYS.profiles, []);
  const idx = all.findIndex((p) => p.organizationId === actor.organizationId && p.userId === actor.userId);
  const saved: GpsProfile = {
    id: idx >= 0 ? all[idx].id : newId('gps_prof'),
    organizationId: actor.organizationId,
    userId: actor.userId,
    ...update,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) all[idx] = saved;
  else all.unshift(saved);
  writeStore(STORAGE_KEYS.profiles, all);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('previdencia_perfis').upsert(
        {
          organization_id: saved.organizationId,
          user_id: saved.userId,
          tipo_perfil: saved.tipoPerfil,
          fonte_renda: saved.fonteRenda,
          plano: saved.codigoPadrao,
          lembretes_opt_in: saved.lembretesOptIn,
          updated_at: saved.updatedAt,
        },
        { onConflict: 'organization_id,user_id' }
      )
    ).catch(() => {});
  }
  return saved;
}

export function registerGpsPayment(
  actor: GpsActor,
  input: {
    competencia: string;
    dataEfetiva: string;
    codigoGps: string;
    valorPrincipalCentavos: number;
    jurosCentavos?: number;
    multaCentavos?: number;
    canalOpcional?: string;
    observacoes?: string;
    idempotencyKey?: string;
  }
): GpsPaymentRecord {
  if (actor.role === 'STUDENT' || actor.role === 'ALUNO') {
    throw new Error('Aluno não possui acesso ao módulo previdenciário.');
  }
  if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(input.competencia)) {
    throw new Error('Competência deve estar no formato MM/AAAA.');
  }
  if (input.valorPrincipalCentavos <= 0) {
    throw new Error('Valor principal deve ser maior que zero.');
  }

  const all = readStore<GpsPaymentRecord[]>(STORAGE_KEYS.payments, []);
  const key = input.idempotencyKey || newId('idem');
  const existing = all.find(
    (p) => p.organizationId === actor.organizationId && p.userId === actor.userId && p.idempotencyKey === key
  );
  if (existing) return existing;

  const juros = Math.max(0, Math.round(input.jurosCentavos ?? 0));
  const multa = Math.max(0, Math.round(input.multaCentavos ?? 0));
  const principal = Math.round(input.valorPrincipalCentavos);
  const now = new Date().toISOString();

  const record: GpsPaymentRecord = {
    id: newId('gps_pay'),
    organizationId: actor.organizationId,
    userId: actor.userId,
    competencia: input.competencia,
    dataEfetiva: input.dataEfetiva,
    codigoGps: input.codigoGps,
    valorPrincipalCentavos: principal,
    jurosCentavos: juros,
    multaCentavos: multa,
    totalPagoCentavos: principal + juros + multa,
    statusEvidencia: 'PAGAMENTO_INFORMADO',
    canalOpcional: input.canalOpcional?.trim() || undefined,
    observacoes: input.observacoes?.trim() || undefined,
    idempotencyKey: key,
    updatedBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };

  writeStore(STORAGE_KEYS.payments, [record, ...all]);
  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('previdencia_pagamentos').insert({
        id: record.id,
        organization_id: record.organizationId,
        user_id: record.userId,
        competencia: record.competencia,
        data_efetiva: record.dataEfetiva,
        codigo_gps: record.codigoGps,
        valor_principal_centavos: record.valorPrincipalCentavos,
        juros_centavos: record.jurosCentavos,
        multa_centavos: record.multaCentavos,
        total_pago_centavos: record.totalPagoCentavos,
        status_evidencia: record.statusEvidencia,
        canal_opcional: record.canalOpcional ?? null,
        observacoes: record.observacoes ?? null,
        idempotency_key: record.idempotencyKey,
        updated_by: record.updatedBy,
      })
    ).catch(() => {});
  }
  return record;
}

export function attachGpsReceipt(
  actor: GpsActor,
  pagamentoId: string,
  file: {
    name: string;
    mimeType: GpsAttachmentRecord['mimeType'];
    bytes: Uint8Array;
    dataUrlPreview?: string;
  }
): { ok: boolean; attachment?: GpsAttachmentRecord; error?: string } {
  const payments = readStore<GpsPaymentRecord[]>(STORAGE_KEYS.payments, []);
  const payIdx = payments.findIndex((p) => p.id === pagamentoId);
  if (payIdx < 0) return { ok: false, error: 'Pagamento não encontrado.' };
  const pay = payments[payIdx];
  if (pay.organizationId !== actor.organizationId || pay.userId !== actor.userId) {
    return { ok: false, error: 'Acesso negado ao pagamento de outro titular.' };
  }

  const check = validateGpsAttachment({
    name: file.name,
    mimeType: file.mimeType,
    bytes: file.bytes,
  });
  if (!check.ok || !check.sanitizedName) {
    return { ok: false, error: check.error };
  }

  const attachments = readStore<GpsAttachmentRecord[]>(STORAGE_KEYS.attachments, []);
  const att: GpsAttachmentRecord = {
    id: newId('gps_att'),
    pagamentoId,
    organizationId: actor.organizationId,
    userId: actor.userId,
    nomeOriginal: check.sanitizedName,
    mimeType: file.mimeType,
    tamanhoBytes: file.bytes.byteLength,
    hashSha256: `len_${file.bytes.byteLength}_${Date.now().toString(16)}`,
    dataUrlPreview: file.dataUrlPreview,
    createdAt: new Date().toISOString(),
  };

  writeStore(STORAGE_KEYS.attachments, [att, ...attachments]);
  payments[payIdx] = {
    ...pay,
    statusEvidencia: pay.statusEvidencia === 'CONFERIDO_NO_CNIS' ? 'CONFERIDO_NO_CNIS' : 'COMPROVANTE_ANEXADO',
    updatedAt: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.payments, payments);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('previdencia_anexos').insert({
        id: att.id,
        pagamento_id: att.pagamentoId,
        organization_id: att.organizationId,
        user_id: att.userId,
        storage_key: `previdencia-comprovantes/${att.organizationId}/${att.userId}/${att.id}_${att.nomeOriginal}`,
        nome_original: att.nomeOriginal,
        mime_type: att.mimeType,
        tamanho_bytes: att.tamanhoBytes,
        hash_sha256: att.hashSha256,
      })
    ).catch(() => {});
    void Promise.resolve(
      supabase
        .from('previdencia_pagamentos')
        .update({ status_evidencia: payments[payIdx].statusEvidencia, updated_at: payments[payIdx].updatedAt })
        .eq('id', pay.id)
    ).catch(() => {});
  }

  return { ok: true, attachment: att };
}

export function listGpsAttachmentsForUser(actor: GpsActor): GpsAttachmentRecord[] {
  if (actor.role === 'STUDENT' || actor.role === 'ALUNO') return [];
  const all = readStore<GpsAttachmentRecord[]>(STORAGE_KEYS.attachments, []);
  return all.filter((a) => a.organizationId === actor.organizationId && a.userId === actor.userId);
}

export function removeGpsAttachment(actor: GpsActor, attachmentId: string): boolean {
  const all = readStore<GpsAttachmentRecord[]>(STORAGE_KEYS.attachments, []);
  const target = all.find((a) => a.id === attachmentId);
  if (!target || target.organizationId !== actor.organizationId || target.userId !== actor.userId) {
    return false;
  }
  writeStore(
    STORAGE_KEYS.attachments,
    all.filter((a) => a.id !== attachmentId)
  );
  return true;
}

export function setCompetenceCnisVerified(actor: GpsActor, competencia: string, verified: boolean): void {
  const map = readStore<Record<string, boolean>>(STORAGE_KEYS.cnis, {});
  const key = `${actor.organizationId}:${actor.userId}:${competencia}`;
  if (verified) map[key] = true;
  else delete map[key];
  writeStore(STORAGE_KEYS.cnis, map);
}

export function buildAnnualGpsPanel(
  actor: GpsActor,
  ano: number,
  todayIso = new Date().toISOString().slice(0, 10)
): GpsAnnualPanel {
  const profile = getGpsProfile(actor);
  const allPayments = readStore<GpsPaymentRecord[]>(STORAGE_KEYS.payments, []).filter(
    (p) => p.organizationId === actor.organizationId && p.userId === actor.userId
  );
  const allAttachments = listGpsAttachmentsForUser(actor);
  const cnisMap = readStore<Record<string, boolean>>(STORAGE_KEYS.cnis, {});

  const rows: GpsAnnualRow[] = [];
  let totalPrevistoCentavos = 0;
  let totalInformadoPagoCentavos = 0;
  let totalPendenteCentavos = 0;
  let atrasosCount = 0;

  for (let m = 1; m <= 12; m += 1) {
    const competencia = `${String(m).padStart(2, '0')}/${ano}`;
    const rule = getGpsRuleForCompetence(competencia);
    const vencimento = computeCompetenceDueDate(competencia);

    let estimadoCentavos = 0;
    if (profile.tipoPerfil === 'CI_SIMPLIFICADO') estimadoCentavos = rule.ciSimplificado11Centavos;
    else if (profile.tipoPerfil === 'CI_NORMAL') estimadoCentavos = rule.ciNormalMin20Centavos;
    else if (profile.tipoPerfil === 'MEI_DAS') estimadoCentavos = 0; // MEI recolhe via DAS

    const pagamentos = allPayments.filter((p) => p.competencia === competencia);
    const payIds = new Set(pagamentos.map((p) => p.id));
    const anexos = allAttachments.filter((a) => payIds.has(a.pagamentoId));
    const informadoPagoCentavos = pagamentos.reduce((acc, p) => acc + p.valorPrincipalCentavos, 0);
    const pendenteCentavos = Math.max(0, estimadoCentavos - informadoPagoCentavos);
    const cnisOk = Boolean(cnisMap[`${actor.organizationId}:${actor.userId}:${competencia}`]);
    const emAtraso = pendenteCentavos > 0 && vencimento < todayIso && profile.tipoPerfil !== 'A_VERIFICAR';

    let status: GpsPlanningStatus = 'PREVISTA';
    if (profile.tipoPerfil === 'MEI_DAS') status = 'SEM_OBRIGACAO_CONFIRMADA';
    else if (profile.tipoPerfil === 'A_VERIFICAR') status = 'A_VERIFICAR';
    else if (cnisOk) status = 'CONFERIDO_NO_CNIS';
    else if (anexos.length > 0) status = 'COMPROVANTE_ANEXADO';
    else if (pagamentos.length > 0) status = 'PAGAMENTO_INFORMADO';
    else if (emAtraso) status = 'AGUARDANDO_PAGAMENTO';

    totalPrevistoCentavos += estimadoCentavos;
    totalInformadoPagoCentavos += informadoPagoCentavos;
    totalPendenteCentavos += pendenteCentavos;
    if (emAtraso) atrasosCount += 1;

    rows.push({
      competencia,
      vencimento,
      codigoGps: profile.codigoPadrao,
      regraRef: rule.fonteNormativa,
      estimadoCentavos,
      informadoPagoCentavos,
      pendenteCentavos,
      status,
      pagamentos,
      anexos,
      emAtraso,
    });
  }

  return {
    ano,
    totalPrevistoCentavos,
    totalInformadoPagoCentavos,
    totalPendenteCentavos,
    atrasosCount,
    rows,
  };
}

export function exportGpsAnnualCsv(panel: GpsAnnualPanel): string {
  const esc = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = ['Competencia', 'Vencimento', 'Codigo_GPS', 'Estimado_R$', 'Efetivamente_Informado_R$', 'Pendente_R$', 'Status', 'Anexos']
    .map(esc)
    .join(';');
  const lines = panel.rows.map((r) =>
    [
      r.competencia,
      r.vencimento,
      r.codigoGps,
      (r.estimadoCentavos / 100).toFixed(2),
      (r.informadoPagoCentavos / 100).toFixed(2),
      (r.pendenteCentavos / 100).toFixed(2),
      r.status,
      String(r.anexos.length),
    ]
      .map(esc)
      .join(';')
  );
  return `\uFEFF${[header, ...lines].join('\n')}`;
}

export async function syncGpsFromSupabase(actor: GpsActor): Promise<boolean> {
  if (!hasRemoteSupabase() || actor.role === 'STUDENT' || actor.role === 'ALUNO') return false;
  try {
    const [profRes, payRes, attRes] = await Promise.all([
      supabase
        .from('previdencia_perfis')
        .select('*')
        .eq('organization_id', actor.organizationId)
        .eq('user_id', actor.userId)
        .limit(1),
      supabase
        .from('previdencia_pagamentos')
        .select('*')
        .eq('organization_id', actor.organizationId)
        .eq('user_id', actor.userId)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('previdencia_anexos')
        .select('*')
        .eq('organization_id', actor.organizationId)
        .eq('user_id', actor.userId)
        .is('removido_em', null)
        .limit(200),
    ]);
    if (profRes.error && payRes.error && attRes.error) return false;

    if (!profRes.error && Array.isArray(profRes.data) && profRes.data[0]) {
      const r = profRes.data[0] as Record<string, unknown>;
      const mapped: GpsProfile = {
        id: String(r.id),
        organizationId: String(r.organization_id),
        userId: String(r.user_id),
        tipoPerfil: r.tipo_perfil as GpsPlanType,
        fonteRenda: r.fonte_renda as GpsIncomeSource,
        codigoPadrao: String(r.plano ?? '1163'),
        lembretesOptIn: Boolean(r.lembretes_opt_in),
        updatedAt: String(r.updated_at),
      };
      const all = readStore<GpsProfile[]>(STORAGE_KEYS.profiles, []).filter(
        (p) => !(p.organizationId === mapped.organizationId && p.userId === mapped.userId)
      );
      writeStore(STORAGE_KEYS.profiles, [mapped, ...all]);
    }

    if (!payRes.error && Array.isArray(payRes.data) && payRes.data.length > 0) {
      const local = readStore<GpsPaymentRecord[]>(STORAGE_KEYS.payments, []);
      const map = new Map(local.map((i) => [i.id, i]));
      for (const r of payRes.data as Array<Record<string, unknown>>) {
        map.set(String(r.id), {
          id: String(r.id),
          organizationId: String(r.organization_id),
          userId: String(r.user_id),
          competencia: String(r.competencia),
          dataEfetiva: String(r.data_efetiva),
          codigoGps: String(r.codigo_gps),
          valorPrincipalCentavos: Number(r.valor_principal_centavos),
          jurosCentavos: Number(r.juros_centavos ?? 0),
          multaCentavos: Number(r.multa_centavos ?? 0),
          totalPagoCentavos: Number(r.total_pago_centavos),
          statusEvidencia: r.status_evidencia as GpsPaymentRecord['statusEvidencia'],
          canalOpcional: r.canal_opcional ? String(r.canal_opcional) : undefined,
          observacoes: r.observacoes ? String(r.observacoes) : undefined,
          idempotencyKey: String(r.idempotency_key),
          updatedBy: String(r.updated_by),
          createdAt: String(r.created_at),
          updatedAt: String(r.updated_at),
        });
      }
      writeStore(STORAGE_KEYS.payments, Array.from(map.values()));
    }

    if (!attRes.error && Array.isArray(attRes.data) && attRes.data.length > 0) {
      const local = readStore<GpsAttachmentRecord[]>(STORAGE_KEYS.attachments, []);
      const map = new Map(local.map((i) => [i.id, i]));
      for (const r of attRes.data as Array<Record<string, unknown>>) {
        map.set(String(r.id), {
          id: String(r.id),
          pagamentoId: String(r.pagamento_id),
          organizationId: String(r.organization_id),
          userId: String(r.user_id),
          nomeOriginal: String(r.nome_original),
          mimeType: r.mime_type as GpsAttachmentRecord['mimeType'],
          tamanhoBytes: Number(r.tamanho_bytes),
          hashSha256: String(r.hash_sha256),
          createdAt: String(r.created_at),
        });
      }
      writeStore(STORAGE_KEYS.attachments, Array.from(map.values()));
    }

    return true;
  } catch {
    return false;
  }
}
