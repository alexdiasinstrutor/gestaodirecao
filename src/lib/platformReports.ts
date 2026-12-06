import { supabaseAdapter } from './supabaseAdapter';
import { db } from './storage';

export type ReportRelationType =
  | 'ALUNO_CONTRA_INSTRUTOR'
  | 'INSTRUTOR_CONTRA_ALUNO'
  | 'OUTRO';

export type ReportCategory =
  | 'CONDUTA_INADEQUADA'
  | 'DESCUMPRIMENTO_FINANCEIRO'
  | 'FALTA_OU_ATRASO'
  | 'SEGURANCA_DIRECAO_VEICULO'
  | 'FRAUDE_OU_CREDENCIAMENTO'
  | 'ASSEDIO_OU_DESRESPEITO'
  | 'OUTRO';

export type ReportStatus =
  | 'PENDENTE'
  | 'EM_ANALISE_JURIDICA'
  | 'PROVIDENCIA_TOMADA'
  | 'ARQUIVADA';

export type ReportSourceChannel = 'SITE_GUIA_DENUNCIA' | 'MASCOTE_TURBO_AD';

export interface PlatformReport {
  id: string;
  protocolo: string;
  tipoRelacao: ReportRelationType;
  categoria: ReportCategory;
  // Dados do denunciante (preservados em sigilo para eventual intervenção jurídica)
  denuncianteNome: string;
  denuncianteTelefone: string;
  denuncianteEmail: string;
  denuncianteCidadeUf?: string;
  // Dados do envolvido / denunciado (instrutor ou aluno)
  denunciadoNome: string;
  denunciadoTelefone?: string;
  denunciadoEmail?: string;
  denunciadoCidadeUf?: string;
  denunciadoUsuarioId?: string;
  denunciadoEncontradoNaPlataforma?: boolean;
  dataOcorrido?: string;
  // Relato e amparo legal
  descricao: string;
  aceitouIsencaoLegal: boolean;
  origem: ReportSourceChannel;
  // Fluxo interno do Departamento Jurídico
  status: ReportStatus;
  parecerJuridico?: string;
  analisadoPor?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface CreatePlatformReportInput {
  tipoRelacao: ReportRelationType;
  categoria: ReportCategory;
  denuncianteNome: string;
  denuncianteTelefone: string;
  denuncianteEmail: string;
  denuncianteCidadeUf?: string;
  denunciadoNome: string;
  denunciadoTelefone?: string;
  denunciadoEmail?: string;
  denunciadoCidadeUf?: string;
  dataOcorrido?: string;
  descricao: string;
  aceitouIsencaoLegal: boolean;
  origem: ReportSourceChannel;
}

export const PLATFORM_REPORTS_STORAGE_KEY = 'agd_platform_reports';
export const PLATFORM_REPORTS_UPDATED_EVENT = 'agd:platform-reports-updated';

export const REPORT_RELATION_LABELS: Record<ReportRelationType, string> = {
  ALUNO_CONTRA_INSTRUTOR: 'Aluno denunciando Instrutor',
  INSTRUTOR_CONTRA_ALUNO: 'Instrutor denunciando Aluno',
  OUTRO: 'Terceiro / Relato Geral',
};

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  CONDUTA_INADEQUADA: 'Conduta inadequada ou antiprofissional',
  DESCUMPRIMENTO_FINANCEIRO: 'Descumprimento de acordo financeiro / pagamento',
  FALTA_OU_ATRASO: 'Faltas recorrentes, atrasos ou cancelamentos abusivos',
  SEGURANCA_DIRECAO_VEICULO: 'Segurança na direção ou condições do veículo',
  FRAUDE_OU_CREDENCIAMENTO: 'Suspeita de fraude, dados falsos ou credenciamento',
  ASSEDIO_OU_DESRESPEITO: 'Desrespeito, ofensa ou assédio',
  OUTRO: 'Outro motivo',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDENTE: 'Nova · Aguardando Jurídico',
  EM_ANALISE_JURIDICA: 'Em Análise Jurídica',
  PROVIDENCIA_TOMADA: 'Providência Tomada',
  ARQUIVADA: 'Arquivada',
};

function notifyPlatformReportsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLATFORM_REPORTS_UPDATED_EVENT));
  }
}

export function generateReportProtocol(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `DEN-${y}${m}${d}-${rand}`;
}

export function getPlatformReports(): PlatformReport[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PLATFORM_REPORTS_STORAGE_KEY) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
  } catch {
    return [];
  }
}

function persistLocalReports(list: PlatformReport[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(PLATFORM_REPORTS_STORAGE_KEY, JSON.stringify(list));
  notifyPlatformReportsUpdated();
}

function normalizeSearchToken(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isValidEmailBasic(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

/**
 * Localiza discretamente um usuário ou aluno cadastrado na plataforma para
 * auxiliar o Departamento Jurídico a identificar a pessoa denunciada.
 * Não expõe dados sensíveis ao visitante público.
 */
export function locateReportedPersonOnPlatform(
  nameOrHint: string,
  phone?: string,
  email?: string
): { found: boolean; userId?: string; matchedName?: string } {
  try {
    const qName = normalizeSearchToken(nameOrHint);
    const qPhone = String(phone || nameOrHint || '').replace(/\D/g, '');
    const qEmail = normalizeSearchToken(email || '');

    const users = db.getUsers();
    for (const u of users) {
      const uEmail = normalizeSearchToken(u.email || '');
      const uPhone = String(u.telefone || '').replace(/\D/g, '');
      const uName = normalizeSearchToken(u.nome || '');
      if (qEmail && uEmail && uEmail === qEmail) {
        return { found: true, userId: u.id, matchedName: u.nome };
      }
      if (qPhone.length >= 8 && uPhone.length >= 8 && uPhone.endsWith(qPhone.slice(-8))) {
        return { found: true, userId: u.id, matchedName: u.nome };
      }
      if (qName.length >= 4 && uName && (uName.includes(qName) || qName.includes(uName))) {
        return { found: true, userId: u.id, matchedName: u.nome };
      }
    }
  } catch {
    // Em ambiente sem localStorage (testes), segue sem falha
  }
  return { found: false };
}

export async function submitPlatformReport(
  input: CreatePlatformReportInput
): Promise<{ report: PlatformReport; syncedRemote: boolean }> {
  if (!input.aceitouIsencaoLegal) {
    throw new Error('É obrigatório declarar ciência da Política de Responsabilidades e encaminhamento jurídico.');
  }
  const denuncianteNome = (input.denuncianteNome || '').trim();
  const denuncianteTelefone = (input.denuncianteTelefone || '').trim();
  const denuncianteEmail = (input.denuncianteEmail || '').trim();
  const denunciadoNome = (input.denunciadoNome || '').trim();
  const descricao = (input.descricao || '').trim();

  if (denuncianteNome.length < 3) {
    throw new Error('Informe o nome completo do denunciante.');
  }
  if (denuncianteTelefone.replace(/\D/g, '').length < 8) {
    throw new Error('Informe um telefone/WhatsApp válido para contato do Departamento Jurídico.');
  }
  if (!isValidEmailBasic(denuncianteEmail)) {
    throw new Error('Informe um e-mail válido do denunciante para eventual contato do Departamento Jurídico.');
  }
  if (denunciadoNome.length < 2) {
    throw new Error('Informe o nome do profissional ou aluno envolvido.');
  }
  if (descricao.length < 15) {
    throw new Error('Descreva o ocorrido com pelo menos 15 caracteres para avaliação jurídica.');
  }

  const located = locateReportedPersonOnPlatform(
    denunciadoNome,
    input.denunciadoTelefone,
    input.denunciadoEmail
  );

  const nowIso = new Date().toISOString();
  const protocolo = generateReportProtocol();
  const report: PlatformReport = {
    id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    protocolo,
    tipoRelacao: input.tipoRelacao,
    categoria: input.categoria,
    denuncianteNome,
    denuncianteTelefone,
    denuncianteEmail,
    denuncianteCidadeUf: (input.denuncianteCidadeUf || '').trim() || undefined,
    denunciadoNome,
    denunciadoTelefone: (input.denunciadoTelefone || '').trim() || undefined,
    denunciadoEmail: (input.denunciadoEmail || '').trim() || undefined,
    denunciadoCidadeUf: (input.denunciadoCidadeUf || '').trim() || undefined,
    denunciadoUsuarioId: located.userId,
    denunciadoEncontradoNaPlataforma: located.found,
    dataOcorrido: (input.dataOcorrido || '').trim() || undefined,
    descricao,
    aceitouIsencaoLegal: true,
    origem: input.origem,
    status: 'PENDENTE',
    criadoEm: nowIso,
    atualizadoEm: nowIso,
  };

  const current = getPlatformReports();
  persistLocalReports([report, ...current]);

  let syncedRemote = false;
  try {
    await supabaseAdapter.addAuditLog({
      id: report.id,
      organizacaoId: 'public_site',
      usuarioId: 'public_visitor',
      usuarioNome: report.denuncianteNome,
      acao: 'DENUNCIA_RECEBIDA',
      entidade: 'PlatformReport',
      entidadeId: report.protocolo,
      detalhes: JSON.stringify(report),
      timestamp: nowIso,
    });
    syncedRemote = true;
  } catch {
    // Mantém salvo localmente mesmo se offline ou antes de aplicar migration RLS no Supabase
    syncedRemote = false;
  }

  return { report, syncedRemote };
}

export async function updatePlatformReportStatus(
  reportId: string,
  status: ReportStatus,
  parecerJuridico: string,
  analisadoPor: string
): Promise<PlatformReport | null> {
  const list = getPlatformReports();
  const idx = list.findIndex((r) => r.id === reportId);
  if (idx === -1) return null;

  const updated: PlatformReport = {
    ...list[idx],
    status,
    parecerJuridico: parecerJuridico.trim() || undefined,
    analisadoPor,
    atualizadoEm: new Date().toISOString(),
  };

  const next = [...list];
  next[idx] = updated;
  persistLocalReports(next);

  try {
    await supabaseAdapter.addAuditLog({
      id: `${updated.id}_status_${Date.now()}`,
      organizacaoId: 'master_legal',
      usuarioId: 'super_admin',
      usuarioNome: analisadoPor,
      acao: 'ATUALIZAR_DENUNCIA_JURIDICA',
      entidade: 'PlatformReport',
      entidadeId: updated.protocolo,
      detalhes: JSON.stringify(updated),
      timestamp: updated.atualizadoEm,
    });
  } catch {
    // fallback local preservado
  }

  return updated;
}

export async function syncPlatformReportsFromCloud(): Promise<PlatformReport[]> {
  const local = getPlatformReports();
  const byProtocol = new Map<string, PlatformReport>();
  for (const r of local) {
    byProtocol.set(r.protocolo, r);
  }

  try {
    const auditLogs = await supabaseAdapter.getPlatformReportAuditLogs();
    for (const log of auditLogs) {
      if (log.entidade !== 'PlatformReport' || !log.detalhes) continue;
      try {
        const parsed = JSON.parse(log.detalhes) as PlatformReport;
        if (!parsed.protocolo) continue;
        const existing = byProtocol.get(parsed.protocolo);
        if (!existing || (parsed.atualizadoEm || '') > (existing.atualizadoEm || '')) {
          byProtocol.set(parsed.protocolo, parsed);
        }
      } catch {
        // ignora registro malformado
      }
    }
    const merged = Array.from(byProtocol.values()).sort((a, b) =>
      (b.criadoEm || '').localeCompare(a.criadoEm || '')
    );
    persistLocalReports(merged);
    return merged;
  } catch {
    return local;
  }
}
