import { supabase, supabaseUrl } from '../lib/supabaseClient';
import { buildIdDps, formatDhEmi, onlyDigits, validateDpsInput } from './dpsXmlBuilder';
import { defaultFiscalProvider, FiscalProvider } from './fiscalProvider';
import { NFSE_RUNTIME_POLICY, sanitizeSecretFields } from './nfseConfig';
import {
  DpsInput,
  FiscalAuditEntry,
  FiscalEnvironment,
  FiscalProfile,
  InstructorNfseRecord,
  SystemNfseRecord,
} from './types';
import { parseImportedNfseXml } from './xmlSecurityValidator';

const STORAGE_KEYS = {
  profiles: 'gestaoad_acc_v1_profiles',
  instructorNotes: 'gestaoad_acc_v1_emissao_nf_instrutor',
  systemNotes: 'gestaoad_acc_v1_emissao_nf_sistema',
  audit: 'gestaoad_acc_v1_fiscal_auditoria',
} as const;

const memoryFallback = new Map<string, string>();

function readStore<T>(key: string, fallback: T): T {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    }
    const raw = memoryFallback.get(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, value: T): void {
  const serialized = JSON.stringify(sanitizeSecretFields(value));
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, serialized);
  } else {
    memoryFallback.set(key, serialized);
  }
}

function newUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `acc_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
}

function hasRemoteSupabase(): boolean {
  return Boolean(supabaseUrl) && !supabaseUrl.includes('placeholder.supabase.co');
}

export interface AccountingActor {
  userId: string;
  organizationId: string;
  role: string;
}

export interface SqlHealthReport {
  checkedAt: string;
  remoteConfigured: boolean;
  tables: Array<{ name: string; ready: boolean; detail: string }>;
}

export async function checkAccountingSqlHealth(): Promise<SqlHealthReport> {
  const tableNames = [
    'fiscal_perfis_instrutor',
    'emissao_nf_instrutor',
    'emissao_nf_sistema',
    'fiscal_auditoria_log',
  ];
  const remoteConfigured = hasRemoteSupabase();
  if (!remoteConfigured) {
    return {
      checkedAt: new Date().toISOString(),
      remoteConfigured: false,
      tables: tableNames.map((name) => ({
        name,
        ready: false,
        detail: 'Supabase remoto não configurado; operando em persistência local isolada.',
      })),
    };
  }

  const tables = await Promise.all(
    tableNames.map(async (name) => {
      try {
        const { error } = await supabase.from(name).select('id').limit(1);
        if (error) {
          return { name, ready: false, detail: error.message };
        }
        return { name, ready: true, detail: 'Tabela acessível e RLS operacional.' };
      } catch (err) {
        return {
          name,
          ready: false,
          detail: err instanceof Error ? err.message : 'Erro desconhecido ao consultar tabela.',
        };
      }
    })
  );

  return {
    checkedAt: new Date().toISOString(),
    remoteConfigured: true,
    tables,
  };
}

export function appendAuditLog(entry: Omit<FiscalAuditEntry, 'id' | 'createdAt'>): FiscalAuditEntry {
  const full: FiscalAuditEntry = sanitizeSecretFields({
    id: newUuid(),
    createdAt: new Date().toISOString(),
    ...entry,
  });
  const current = readStore<FiscalAuditEntry[]>(STORAGE_KEYS.audit, []);
  writeStore(STORAGE_KEYS.audit, [full, ...current].slice(0, 500));

  if (hasRemoteSupabase()) {
    void supabase.from('fiscal_auditoria_log').insert({
      id: full.id,
      organization_id: full.organizationId,
      actor_user_id: full.actorUserId,
      actor_role: full.actorRole,
      tabela_origem: full.tabelaOrigem,
      registro_id: full.registroId,
      acao: full.acao,
      detalhes_resumo: full.detalhesResumo,
    });
  }
  return full;
}

export function listAuditLogs(actor: AccountingActor): FiscalAuditEntry[] {
  const all = readStore<FiscalAuditEntry[]>(STORAGE_KEYS.audit, []);
  if (actor.role === 'SUPER_ADMIN') return all;
  if (actor.role === 'STUDENT') return [];
  return all.filter((item) => item.organizationId === actor.organizationId);
}

export function getFiscalProfile(actor: AccountingActor, organizationId?: string): FiscalProfile | undefined {
  const targetOrg = actor.role === 'SUPER_ADMIN' && organizationId ? organizationId : actor.organizationId;
  const all = readStore<FiscalProfile[]>(STORAGE_KEYS.profiles, []);
  return all.find((p) => p.organizationId === targetOrg);
}

export function saveFiscalProfile(
  actor: AccountingActor,
  payload: Omit<FiscalProfile, 'id' | 'createdAt' | 'updatedAt'>
): FiscalProfile {
  if (actor.role === 'STUDENT') {
    throw new Error('Perfil fiscal não pode ser alterado por aluno.');
  }
  if (actor.role !== 'SUPER_ADMIN' && payload.organizationId !== actor.organizationId) {
    throw new Error('Violação de isolamento multi-tenant ao salvar perfil fiscal.');
  }

  const all = readStore<FiscalProfile[]>(STORAGE_KEYS.profiles, []);
  const existingIdx = all.findIndex((p) => p.organizationId === payload.organizationId);
  const now = new Date().toISOString();

  const saved: FiscalProfile = sanitizeSecretFields({
    id: existingIdx >= 0 ? all[existingIdx].id : newUuid(),
    createdAt: existingIdx >= 0 ? all[existingIdx].createdAt : now,
    updatedAt: now,
    ...payload,
    cpfCnpj: onlyDigits(payload.cpfCnpj),
    municipioIbge: onlyDigits(payload.municipioIbge).padStart(7, '0').slice(0, 7),
    serieDps: onlyDigits(payload.serieDps || '1').padStart(5, '0').slice(-5),
  });

  if (existingIdx >= 0) {
    all[existingIdx] = saved;
  } else {
    all.unshift(saved);
  }
  writeStore(STORAGE_KEYS.profiles, all);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('fiscal_perfis_instrutor').upsert(
        {
          id: saved.id,
          organization_id: saved.organizationId,
          user_id: saved.userId,
          tipo_pessoa: saved.tipoPessoa,
          cpf_cnpj: saved.cpfCnpj,
          razao_social: saved.razaoSocial,
          inscricao_municipal: saved.inscricaoMunicipal ?? null,
          regime_tributario: saved.regimeTributario,
          cnae_principal: saved.cnaePrincipal,
          ctrib_nac_padrao: saved.ctribNacPadrao,
          municipio_ibge: saved.municipioIbge,
          municipio_nome: saved.municipioNome,
          uf: saved.uf,
          municipio_emissor_nacional: saved.municipioEmissorNacional,
          habilitacao_individual_pf: saved.habilitacaoIndividualPf,
          procuracao_ecac_status: saved.procuracaoEcacStatus,
          serie_dps: saved.serieDps,
          ultimo_n_dps: saved.ultimoNDps,
          ambiente_emissao: saved.ambienteEmissao,
          updated_at: saved.updatedAt,
        },
        { onConflict: 'organization_id,user_id' }
      )
    ).catch(() => {});
  }

  appendAuditLog({
    organizationId: saved.organizationId,
    actorUserId: actor.userId,
    actorRole: actor.role,
    tabelaOrigem: 'fiscal_perfis_instrutor',
    registroId: saved.id,
    acao: existingIdx >= 0 ? 'PERFIL_ATUALIZADO' : 'PERFIL_CRIADO',
    detalhesResumo: `Perfil ${saved.tipoPessoa} (${saved.regimeTributario}) IBGE ${saved.municipioIbge} / PF=${saved.habilitacaoIndividualPf}`,
  });

  return saved;
}

export function listInstructorNotes(actor: AccountingActor): InstructorNfseRecord[] {
  const all = readStore<InstructorNfseRecord[]>(STORAGE_KEYS.instructorNotes, []);
  if (actor.role === 'SUPER_ADMIN') return all;
  if (actor.role === 'STUDENT') {
    return all.filter(
      (n) =>
        n.organizationId === actor.organizationId &&
        n.liberarParaAluno &&
        n.studentId === actor.userId
    );
  }
  return all.filter((n) => n.organizationId === actor.organizationId);
}

export interface EmitInstructorNfseParams {
  actor: AccountingActor;
  profile: FiscalProfile;
  studentId?: string;
  paymentRecordId?: string;
  tomadorCpfCnpj?: string;
  tomadorNome: string;
  tomadorEmail?: string;
  competencia: string;
  ctribNac: string;
  descricaoServico: string;
  valorServicos: number;
  valorDesconto?: number;
  aliquotaIss?: number;
  liberarParaAluno?: boolean;
  ambiente?: FiscalEnvironment;
  provider?: FiscalProvider;
}

export async function emitInstructorNfse(
  params: EmitInstructorNfseParams
): Promise<{ ok: boolean; record?: InstructorNfseRecord; message: string }> {
  const { actor, profile } = params;
  if (actor.role === 'STUDENT') {
    throw new Error('Aluno não possui permissão para emitir NFS-e.');
  }
  if (actor.role !== 'SUPER_ADMIN' && profile.organizationId !== actor.organizationId) {
    throw new Error('Violação de isolamento multi-tenant na emissão do instrutor.');
  }

  const ambiente = params.ambiente ?? 'MOCK_LOCAL';
  const nextNDps = Math.max(1, (profile.ultimoNDps || 0) + 1);
  const serie = profile.serieDps || '00001';
  const valorDesconto = Math.max(0, Number(params.valorDesconto ?? 0));
  const valorServicos = Number(params.valorServicos);
  const aliquotaIss = Math.max(0, Number(params.aliquotaIss ?? 0));
  const baseCalculo = Math.max(0, valorServicos - valorDesconto);
  const valorIss = Number(((baseCalculo * aliquotaIss) / 100).toFixed(2));
  const valorLiquido = Number(Math.max(0, baseCalculo - valorIss).toFixed(2));

  const dpsInput: DpsInput = {
    tpAmb: ambiente === 'PRODUCAO_SEFIN' ? '1' : '2',
    dhEmi: formatDhEmi(),
    verAplic: NFSE_RUNTIME_POLICY.verAplic,
    serie,
    nDPS: nextNDps,
    dCompet: params.competencia,
    cLocEmi: profile.municipioIbge,
    prestador: {
      cpfCnpj: profile.cpfCnpj,
      xNome: profile.razaoSocial,
      inscricaoMunicipal: profile.inscricaoMunicipal,
      opSimpNac:
        profile.regimeTributario === 'MEI'
          ? '2'
          : profile.regimeTributario === 'SIMPLES_NACIONAL'
          ? '3'
          : '1',
    },
    tomador: {
      cpfCnpj: params.tomadorCpfCnpj,
      xNome: params.tomadorNome,
      email: params.tomadorEmail,
    },
    servico: {
      cLocPrestacao: profile.municipioIbge,
      cTribNac: params.ctribNac || profile.ctribNacPadrao,
      xDescServ: params.descricaoServico,
    },
    valores: {
      vServ: valorServicos,
      vDescIncond: valorDesconto,
    },
  };

  const validation = validateDpsInput(dpsInput);
  if (!validation.valid) {
    return { ok: false, message: validation.errors.join(' | ') };
  }

  const provider = params.provider ?? defaultFiscalProvider;
  const emission = await provider.emitirDps(dpsInput, ambiente);
  if (!emission.ok) {
    return { ok: false, message: emission.message };
  }

  const now = new Date().toISOString();
  const record: InstructorNfseRecord = {
    id: newUuid(),
    organizationId: profile.organizationId,
    instructorUserId: actor.userId,
    studentId: params.studentId,
    paymentRecordId: params.paymentRecordId,
    origemEmissao: emission.origem,
    ambiente: emission.ambiente,
    status: emission.status,
    idDps: validation.idDps,
    serieDps: serie,
    numeroDps: nextNDps,
    numeroNfse: emission.numeroNfse,
    chaveAcesso: emission.chaveAcesso,
    codigoVerificacao: emission.codigoVerificacao,
    dataEmissao: now,
    competencia: params.competencia,
    municipioIbge: profile.municipioIbge,
    municipioNome: profile.municipioNome,
    uf: profile.uf,
    prestadorCpfCnpj: profile.cpfCnpj,
    prestadorNome: profile.razaoSocial,
    tomadorCpfCnpj: params.tomadorCpfCnpj ? onlyDigits(params.tomadorCpfCnpj) : undefined,
    tomadorNome: params.tomadorNome,
    tomadorEmail: params.tomadorEmail,
    ctribNac: dpsInput.servico.cTribNac,
    descricaoServico: params.descricaoServico,
    valorServicos,
    valorDesconto,
    valorIss,
    valorLiquido,
    aliquotaIss,
    liberarParaAluno: params.liberarParaAluno ?? true,
    xmlDpsPreview: validation.xml,
    xmlNfseAutorizada: emission.xmlNfseAutorizada,
    hashSha256: emission.hashSha256,
    createdAt: now,
    updatedAt: now,
  };

  const current = readStore<InstructorNfseRecord[]>(STORAGE_KEYS.instructorNotes, []);
  writeStore(STORAGE_KEYS.instructorNotes, [record, ...current]);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('emissao_nf_instrutor').insert({
        id: record.id,
        organization_id: record.organizationId,
        instructor_user_id: record.instructorUserId,
        student_id: record.studentId ?? null,
        payment_record_id: record.paymentRecordId ?? null,
        origem_emissao: record.origemEmissao,
        ambiente: record.ambiente,
        status: record.status,
        id_dps: record.idDps,
        serie_dps: record.serieDps,
        numero_dps: record.numeroDps,
        numero_nfse: record.numeroNfse ?? null,
        chave_acesso: record.chaveAcesso ?? null,
        codigo_verificacao: record.codigoVerificacao ?? null,
        data_emissao: record.dataEmissao,
        competencia: record.competencia,
        municipio_ibge: record.municipioIbge,
        municipio_nome: record.municipioNome,
        uf: record.uf,
        prestador_cpf_cnpj: record.prestadorCpfCnpj,
        prestador_nome: record.prestadorNome,
        tomador_cpf_cnpj: record.tomadorCpfCnpj ?? null,
        tomador_nome: record.tomadorNome,
        tomador_email: record.tomadorEmail ?? null,
        ctrib_nac: record.ctribNac,
        descricao_servico: record.descricaoServico,
        valor_servicos: record.valorServicos,
        valor_desconto: record.valorDesconto,
        valor_iss: record.valorIss,
        valor_liquido: record.valorLiquido,
        aliquota_iss: record.aliquotaIss,
        liberar_para_aluno: record.liberarParaAluno,
        xml_dps_preview: record.xmlDpsPreview ?? null,
        xml_nfse_autorizada: record.xmlNfseAutorizada ?? null,
        hash_sha256: record.hashSha256 ?? null,
      })
    ).catch(() => {});
  }

  saveFiscalProfile(actor, { ...profile, ultimoNDps: nextNDps });
  appendAuditLog({
    organizationId: profile.organizationId,
    actorUserId: actor.userId,
    actorRole: actor.role,
    tabelaOrigem: 'emissao_nf_instrutor',
    registroId: record.id,
    acao: 'EMISSAO_INSTRUTOR',
    detalhesResumo: `NFS-e ${record.numeroNfse} (${record.ambiente}) para ${record.tomadorNome} R$ ${record.valorServicos.toFixed(2)}`,
  });

  return { ok: true, record, message: emission.message };
}

export async function cancelInstructorNfse(
  actor: AccountingActor,
  noteId: string,
  motivo: string,
  provider: FiscalProvider = defaultFiscalProvider
): Promise<{ ok: boolean; message: string }> {
  if (actor.role === 'STUDENT') {
    throw new Error('Aluno não pode cancelar NFS-e.');
  }
  const all = readStore<InstructorNfseRecord[]>(STORAGE_KEYS.instructorNotes, []);
  const idx = all.findIndex((n) => n.id === noteId);
  if (idx < 0) return { ok: false, message: 'NFS-e não encontrada.' };
  const note = all[idx];
  if (actor.role !== 'SUPER_ADMIN' && note.organizationId !== actor.organizationId) {
    throw new Error('Violação multi-tenant ao cancelar nota.');
  }

  const res = await provider.cancelarNfse(note.chaveAcesso || note.idDps, motivo, note.ambiente);
  if (!res.ok) return { ok: false, message: res.message };

  const updatedAt = new Date().toISOString();
  all[idx] = {
    ...note,
    status: 'CANCELADA',
    motivoRejeicaoOuCancelamento: motivo.trim(),
    updatedAt,
  };
  writeStore(STORAGE_KEYS.instructorNotes, all);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase
        .from('emissao_nf_instrutor')
        .update({
          status: 'CANCELADA',
          motivo_rejeicao_ou_cancelamento: motivo.trim(),
          updated_at: updatedAt,
        })
        .eq('id', note.id)
    ).catch(() => {});
  }

  appendAuditLog({
    organizationId: note.organizationId,
    actorUserId: actor.userId,
    actorRole: actor.role,
    tabelaOrigem: 'emissao_nf_instrutor',
    registroId: note.id,
    acao: 'CANCELAMENTO_INSTRUTOR',
    detalhesResumo: `Cancelada NFS-e ${note.numeroNfse || note.idDps}: ${motivo.trim()}`,
  });

  return { ok: true, message: res.message };
}

export function importInstructorXmlNote(
  actor: AccountingActor,
  rawXml: string,
  studentId?: string
): { ok: boolean; record?: InstructorNfseRecord; message: string } {
  if (actor.role === 'STUDENT') {
    throw new Error('Aluno não pode importar XML.');
  }
  const parsed = parseImportedNfseXml(rawXml);
  if (!parsed.safe || !parsed.valorServicos) {
    return { ok: false, message: parsed.errors.join(' | ') };
  }

  const now = new Date().toISOString();
  const ibge = (parsed.municipioIbge || NFSE_RUNTIME_POLICY.operatorIbge).padStart(7, '0').slice(0, 7);
  const prestDoc = parsed.prestadorCpfCnpj || '00000000000';
  const idDps =
    parsed.idDps ||
    buildIdDps({ cLocEmi: ibge, cpfCnpj: prestDoc, serie: '00001', nDPS: Date.now() % 1000000 });

  const record: InstructorNfseRecord = {
    id: newUuid(),
    organizationId: actor.organizationId,
    instructorUserId: actor.userId,
    studentId,
    origemEmissao: 'IMPORTADA_XML',
    ambiente: 'MOCK_LOCAL',
    status: 'PENDENTE_VALIDACAO',
    idDps,
    serieDps: '00001',
    numeroDps: 1,
    numeroNfse: parsed.numeroNfse || 'PENDENTE',
    chaveAcesso: parsed.chaveAcesso,
    dataEmissao: now,
    competencia: parsed.competencia || now.slice(0, 10),
    municipioIbge: ibge,
    municipioNome: 'Município não confirmado',
    uf: 'BR',
    prestadorCpfCnpj: prestDoc,
    prestadorNome: parsed.prestadorNome || 'Prestador Importado',
    tomadorCpfCnpj: parsed.tomadorCpfCnpj,
    tomadorNome: parsed.tomadorNome || 'Tomador Importado',
    ctribNac: parsed.ctribNac || NFSE_RUNTIME_POLICY.defaultCtribNacInstructor,
    descricaoServico: parsed.descricaoServico || 'Serviço importado via XML',
    valorServicos: parsed.valorServicos,
    valorDesconto: 0,
    valorIss: 0,
    valorLiquido: parsed.valorServicos,
    aliquotaIss: 0,
    // Nunca liberar XML externo a terceiros antes de validação oficial de autenticidade
    liberarParaAluno: false,
    xmlNfseAutorizada: rawXml,
    createdAt: now,
    updatedAt: now,
  };

  const all = readStore<InstructorNfseRecord[]>(STORAGE_KEYS.instructorNotes, []);
  writeStore(STORAGE_KEYS.instructorNotes, [record, ...all]);
  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('emissao_nf_instrutor').insert({
        id: record.id,
        organization_id: record.organizationId,
        instructor_user_id: record.instructorUserId,
        student_id: record.studentId ?? null,
        origem_emissao: record.origemEmissao,
        ambiente: record.ambiente,
        status: record.status,
        id_dps: record.idDps,
        serie_dps: record.serieDps,
        numero_dps: record.numeroDps,
        numero_nfse: record.numeroNfse ?? null,
        chave_acesso: record.chaveAcesso ?? null,
        data_emissao: record.dataEmissao,
        competencia: record.competencia,
        municipio_ibge: record.municipioIbge,
        municipio_nome: record.municipioNome,
        uf: record.uf,
        prestador_cpf_cnpj: record.prestadorCpfCnpj,
        prestador_nome: record.prestadorNome,
        tomador_cpf_cnpj: record.tomadorCpfCnpj ?? null,
        tomador_nome: record.tomadorNome,
        ctrib_nac: record.ctribNac,
        descricao_servico: record.descricaoServico,
        valor_servicos: record.valorServicos,
        valor_desconto: record.valorDesconto,
        valor_iss: record.valorIss,
        valor_liquido: record.valorLiquido,
        aliquota_iss: record.aliquotaIss,
        liberar_para_aluno: record.liberarParaAluno,
        xml_nfse_autorizada: record.xmlNfseAutorizada ?? null,
      })
    ).catch(() => {});
  }
  appendAuditLog({
    organizationId: actor.organizationId,
    actorUserId: actor.userId,
    actorRole: actor.role,
    tabelaOrigem: 'emissao_nf_instrutor',
    registroId: record.id,
    acao: 'IMPORTACAO_XML',
    detalhesResumo: `XML importado NFS-e ${record.numeroNfse} R$ ${record.valorServicos.toFixed(2)}`,
  });

  return { ok: true, record, message: 'XML validado (anti-XXE) e importado para emissao_nf_instrutor.' };
}

// =============================================================================
// Tabela emissao_nf_sistema (Sistema/Operadora -> Instrutor/Organização)
// =============================================================================

export function listSystemNotes(actor: AccountingActor): SystemNfseRecord[] {
  const all = readStore<SystemNfseRecord[]>(STORAGE_KEYS.systemNotes, []);
  if (actor.role === 'SUPER_ADMIN') return all;
  if (actor.role === 'STUDENT') return [];
  return all.filter((n) => n.targetOrganizationId === actor.organizationId);
}

export interface EmitSystemNfseParams {
  actor: AccountingActor;
  targetOrganizationId: string;
  targetUserId?: string;
  planoOuModulo: string;
  referenciaCobranca?: string;
  tomadorCpfCnpj: string;
  tomadorNome: string;
  tomadorEmail?: string;
  competencia: string;
  descricaoServico: string;
  valorServicos: number;
  valorDesconto?: number;
  aliquotaIss?: number;
  ambiente?: FiscalEnvironment;
  provider?: FiscalProvider;
}

export async function emitSystemNfse(
  params: EmitSystemNfseParams
): Promise<{ ok: boolean; record?: SystemNfseRecord; message: string }> {
  if (params.actor.role !== 'SUPER_ADMIN') {
    throw new Error('Somente SUPER_ADMIN pode emitir NFS-e na tabela emissao_nf_sistema.');
  }

  const ambiente = params.ambiente ?? 'MOCK_LOCAL';
  const existing = readStore<SystemNfseRecord[]>(STORAGE_KEYS.systemNotes, []);
  const nextNDps = existing.length + 1;
  const serie = '00001';
  const valorServicos = Number(params.valorServicos);
  const valorDesconto = Math.max(0, Number(params.valorDesconto ?? 0));
  const aliquotaIss = Math.max(0, Number(params.aliquotaIss ?? 2));
  const baseCalculo = Math.max(0, valorServicos - valorDesconto);
  const valorIss = Number(((baseCalculo * aliquotaIss) / 100).toFixed(2));
  const valorLiquido = Number(Math.max(0, baseCalculo - valorIss).toFixed(2));

  const dpsInput: DpsInput = {
    tpAmb: ambiente === 'PRODUCAO_SEFIN' ? '1' : '2',
    dhEmi: formatDhEmi(),
    verAplic: NFSE_RUNTIME_POLICY.verAplic,
    serie,
    nDPS: nextNDps,
    dCompet: params.competencia,
    cLocEmi: NFSE_RUNTIME_POLICY.operatorIbge,
    prestador: {
      cpfCnpj: NFSE_RUNTIME_POLICY.operatorCnpj,
      xNome: NFSE_RUNTIME_POLICY.operatorName,
      opSimpNac: '3',
    },
    tomador: {
      cpfCnpj: params.tomadorCpfCnpj,
      xNome: params.tomadorNome,
      email: params.tomadorEmail,
    },
    servico: {
      cLocPrestacao: NFSE_RUNTIME_POLICY.operatorIbge,
      cTribNac: NFSE_RUNTIME_POLICY.defaultCtribNacSystem,
      xDescServ: params.descricaoServico,
    },
    valores: {
      vServ: valorServicos,
      vDescIncond: valorDesconto,
    },
  };

  const validation = validateDpsInput(dpsInput);
  if (!validation.valid) {
    return { ok: false, message: validation.errors.join(' | ') };
  }

  const provider = params.provider ?? defaultFiscalProvider;
  const emission = await provider.emitirDps(dpsInput, ambiente);
  if (!emission.ok) {
    return { ok: false, message: emission.message };
  }

  const now = new Date().toISOString();
  const record: SystemNfseRecord = {
    id: newUuid(),
    targetOrganizationId: params.targetOrganizationId,
    targetUserId: params.targetUserId,
    issuedByUserId: params.actor.userId,
    planoOuModulo: params.planoOuModulo,
    referenciaCobranca: params.referenciaCobranca,
    origemEmissao: emission.origem,
    ambiente: emission.ambiente,
    status: emission.status,
    idDps: validation.idDps,
    serieDps: serie,
    numeroDps: nextNDps,
    numeroNfse: emission.numeroNfse,
    chaveAcesso: emission.chaveAcesso,
    codigoVerificacao: emission.codigoVerificacao,
    dataEmissao: now,
    competencia: params.competencia,
    municipioIbge: NFSE_RUNTIME_POLICY.operatorIbge,
    municipioNome: NFSE_RUNTIME_POLICY.operatorMunicipio,
    uf: NFSE_RUNTIME_POLICY.operatorUf,
    prestadorCnpj: NFSE_RUNTIME_POLICY.operatorCnpj,
    prestadorNome: NFSE_RUNTIME_POLICY.operatorName,
    tomadorCpfCnpj: onlyDigits(params.tomadorCpfCnpj),
    tomadorNome: params.tomadorNome,
    tomadorEmail: params.tomadorEmail,
    ctribNac: NFSE_RUNTIME_POLICY.defaultCtribNacSystem,
    descricaoServico: params.descricaoServico,
    valorServicos,
    valorDesconto,
    valorIss,
    valorLiquido,
    aliquotaIss,
    xmlDpsPreview: validation.xml,
    xmlNfseAutorizada: emission.xmlNfseAutorizada,
    hashSha256: emission.hashSha256,
    createdAt: now,
    updatedAt: now,
  };

  writeStore(STORAGE_KEYS.systemNotes, [record, ...existing]);
  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase.from('emissao_nf_sistema').insert({
        id: record.id,
        target_organization_id: record.targetOrganizationId,
        target_user_id: record.targetUserId ?? null,
        issued_by_user_id: record.issuedByUserId,
        plano_ou_modulo: record.planoOuModulo,
        referencia_cobranca: record.referenciaCobranca ?? null,
        origem_emissao: record.origemEmissao,
        ambiente: record.ambiente,
        status: record.status,
        id_dps: record.idDps,
        serie_dps: record.serieDps,
        numero_dps: record.numeroDps,
        numero_nfse: record.numeroNfse ?? null,
        chave_acesso: record.chaveAcesso ?? null,
        codigo_verificacao: record.codigoVerificacao ?? null,
        data_emissao: record.dataEmissao,
        competencia: record.competencia,
        municipio_ibge: record.municipioIbge,
        municipio_nome: record.municipioNome,
        uf: record.uf,
        prestador_cnpj: record.prestadorCnpj,
        prestador_nome: record.prestadorNome,
        tomador_cpf_cnpj: record.tomadorCpfCnpj,
        tomador_nome: record.tomadorNome,
        tomador_email: record.tomadorEmail ?? null,
        ctrib_nac: record.ctribNac,
        descricao_servico: record.descricaoServico,
        valor_servicos: record.valorServicos,
        valor_desconto: record.valorDesconto,
        valor_iss: record.valorIss,
        valor_liquido: record.valorLiquido,
        aliquota_iss: record.aliquotaIss,
        xml_dps_preview: record.xmlDpsPreview ?? null,
        xml_nfse_autorizada: record.xmlNfseAutorizada ?? null,
        hash_sha256: record.hashSha256 ?? null,
      })
    ).catch(() => {});
  }
  appendAuditLog({
    organizationId: params.targetOrganizationId,
    actorUserId: params.actor.userId,
    actorRole: params.actor.role,
    tabelaOrigem: 'emissao_nf_sistema',
    registroId: record.id,
    acao: 'EMISSAO_SISTEMA',
    detalhesResumo: `NFS-e Sistema ${record.numeroNfse} para ${record.tomadorNome} (${record.planoOuModulo}) R$ ${record.valorServicos.toFixed(2)}`,
  });

  return { ok: true, record, message: emission.message };
}

export async function cancelSystemNfse(
  actor: AccountingActor,
  noteId: string,
  motivo: string,
  provider: FiscalProvider = defaultFiscalProvider
): Promise<{ ok: boolean; message: string }> {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new Error('Somente SUPER_ADMIN pode cancelar NFS-e do sistema.');
  }
  const all = readStore<SystemNfseRecord[]>(STORAGE_KEYS.systemNotes, []);
  const idx = all.findIndex((n) => n.id === noteId);
  if (idx < 0) return { ok: false, message: 'NFS-e do sistema não encontrada.' };

  const note = all[idx];
  const res = await provider.cancelarNfse(note.chaveAcesso || note.idDps, motivo, note.ambiente);
  if (!res.ok) return { ok: false, message: res.message };

  const updatedAt = new Date().toISOString();
  all[idx] = {
    ...note,
    status: 'CANCELADA',
    motivoRejeicaoOuCancelamento: motivo.trim(),
    updatedAt,
  };
  writeStore(STORAGE_KEYS.systemNotes, all);

  if (hasRemoteSupabase()) {
    void Promise.resolve(
      supabase
        .from('emissao_nf_sistema')
        .update({
          status: 'CANCELADA',
          motivo_rejeicao_ou_cancelamento: motivo.trim(),
          updated_at: updatedAt,
        })
        .eq('id', note.id)
    ).catch(() => {});
  }

  appendAuditLog({
    organizationId: note.targetOrganizationId,
    actorUserId: actor.userId,
    actorRole: actor.role,
    tabelaOrigem: 'emissao_nf_sistema',
    registroId: note.id,
    acao: 'CANCELAMENTO_SISTEMA',
    detalhesResumo: `Cancelada NFS-e Sistema ${note.numeroNfse || note.idDps}: ${motivo.trim()}`,
  });

  return { ok: true, message: res.message };
}

function mergeById<T extends { id: string }>(remoteItems: T[], localItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  for (const item of remoteItems) map.set(item.id, item);
  return Array.from(map.values());
}

export async function syncAccountingFromSupabase(actor: AccountingActor): Promise<boolean> {
  if (!hasRemoteSupabase()) return false;
  try {
    const profQuery =
      actor.role === 'SUPER_ADMIN'
        ? supabase.from('fiscal_perfis_instrutor').select('*').limit(500)
        : supabase
            .from('fiscal_perfis_instrutor')
            .select('*')
            .eq('organization_id', actor.organizationId)
            .limit(10);

    const instQuery =
      actor.role === 'SUPER_ADMIN'
        ? supabase.from('emissao_nf_instrutor').select('*').order('created_at', { ascending: false }).limit(500)
        : supabase
            .from('emissao_nf_instrutor')
            .select('*')
            .eq('organization_id', actor.organizationId)
            .order('created_at', { ascending: false })
            .limit(500);

    const sysQuery =
      actor.role === 'SUPER_ADMIN'
        ? supabase.from('emissao_nf_sistema').select('*').order('created_at', { ascending: false }).limit(500)
        : actor.role === 'STUDENT'
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from('emissao_nf_sistema')
            .select('*')
            .eq('target_organization_id', actor.organizationId)
            .order('created_at', { ascending: false })
            .limit(200);

    const auditQuery =
      actor.role === 'SUPER_ADMIN'
        ? supabase.from('fiscal_auditoria_log').select('*').order('created_at', { ascending: false }).limit(200)
        : actor.role === 'STUDENT'
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from('fiscal_auditoria_log')
            .select('*')
            .eq('organization_id', actor.organizationId)
            .order('created_at', { ascending: false })
            .limit(200);

    const [profRes, instRes, sysRes, auditRes] = await Promise.all([
      profQuery,
      instQuery,
      sysQuery,
      auditQuery,
    ]);

    if (profRes.error && instRes.error && sysRes.error) {
      return false;
    }

    if (!profRes.error && Array.isArray(profRes.data) && profRes.data.length > 0) {
      const mapped: FiscalProfile[] = profRes.data.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        userId: String(r.user_id),
        tipoPessoa: r.tipo_pessoa as FiscalProfile['tipoPessoa'],
        cpfCnpj: String(r.cpf_cnpj),
        razaoSocial: String(r.razao_social),
        inscricaoMunicipal: r.inscricao_municipal ? String(r.inscricao_municipal) : undefined,
        regimeTributario: r.regime_tributario as FiscalProfile['regimeTributario'],
        cnaePrincipal: String(r.cnae_principal ?? '8599601'),
        ctribNacPadrao: String(r.ctrib_nac_padrao ?? '080201'),
        municipioIbge: String(r.municipio_ibge),
        municipioNome: String(r.municipio_nome),
        uf: String(r.uf),
        municipioEmissorNacional: Boolean(r.municipio_emissor_nacional),
        habilitacaoIndividualPf: r.habilitacao_individual_pf as FiscalProfile['habilitacaoIndividualPf'],
        procuracaoEcacStatus: r.procuracao_ecac_status as FiscalProfile['procuracaoEcacStatus'],
        serieDps: String(r.serie_dps ?? '00001'),
        ultimoNDps: Number(r.ultimo_n_dps ?? 0),
        ambienteEmissao: (r.ambiente_emissao as FiscalProfile['ambienteEmissao']) ?? 'MOCK_LOCAL',
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
      writeStore(
        STORAGE_KEYS.profiles,
        mergeById(mapped, readStore<FiscalProfile[]>(STORAGE_KEYS.profiles, []))
      );
    }

    if (!instRes.error && Array.isArray(instRes.data) && instRes.data.length > 0) {
      const mapped: InstructorNfseRecord[] = instRes.data.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        instructorUserId: String(r.instructor_user_id),
        studentId: r.student_id ? String(r.student_id) : undefined,
        paymentRecordId: r.payment_record_id ? String(r.payment_record_id) : undefined,
        origemEmissao: r.origem_emissao as InstructorNfseRecord['origemEmissao'],
        ambiente: r.ambiente as InstructorNfseRecord['ambiente'],
        status: r.status as InstructorNfseRecord['status'],
        idDps: String(r.id_dps),
        serieDps: String(r.serie_dps),
        numeroDps: Number(r.numero_dps),
        numeroNfse: r.numero_nfse ? String(r.numero_nfse) : undefined,
        chaveAcesso: r.chave_acesso ? String(r.chave_acesso) : undefined,
        codigoVerificacao: r.codigo_verificacao ? String(r.codigo_verificacao) : undefined,
        dataEmissao: String(r.data_emissao),
        competencia: String(r.competencia),
        municipioIbge: String(r.municipio_ibge),
        municipioNome: String(r.municipio_nome),
        uf: String(r.uf),
        prestadorCpfCnpj: String(r.prestador_cpf_cnpj),
        prestadorNome: String(r.prestador_nome),
        tomadorCpfCnpj: r.tomador_cpf_cnpj ? String(r.tomador_cpf_cnpj) : undefined,
        tomadorNome: String(r.tomador_nome),
        tomadorEmail: r.tomador_email ? String(r.tomador_email) : undefined,
        ctribNac: String(r.ctrib_nac),
        descricaoServico: String(r.descricao_servico),
        valorServicos: Number(r.valor_servicos),
        valorDesconto: Number(r.valor_desconto ?? 0),
        valorIss: Number(r.valor_iss ?? 0),
        valorLiquido: Number(r.valor_liquido),
        aliquotaIss: Number(r.aliquota_iss ?? 0),
        liberarParaAluno: Boolean(r.liberar_para_aluno),
        motivoRejeicaoOuCancelamento: r.motivo_rejeicao_ou_cancelamento
          ? String(r.motivo_rejeicao_ou_cancelamento)
          : undefined,
        xmlDpsPreview: r.xml_dps_preview ? String(r.xml_dps_preview) : undefined,
        xmlNfseAutorizada: r.xml_nfse_autorizada ? String(r.xml_nfse_autorizada) : undefined,
        hashSha256: r.hash_sha256 ? String(r.hash_sha256) : undefined,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
      writeStore(
        STORAGE_KEYS.instructorNotes,
        mergeById(mapped, readStore<InstructorNfseRecord[]>(STORAGE_KEYS.instructorNotes, []))
      );
    }

    if (!sysRes.error && Array.isArray(sysRes.data) && sysRes.data.length > 0) {
      const mapped: SystemNfseRecord[] = sysRes.data.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        targetOrganizationId: String(r.target_organization_id),
        targetUserId: r.target_user_id ? String(r.target_user_id) : undefined,
        issuedByUserId: String(r.issued_by_user_id),
        planoOuModulo: String(r.plano_ou_modulo),
        referenciaCobranca: r.referencia_cobranca ? String(r.referencia_cobranca) : undefined,
        origemEmissao: r.origem_emissao as SystemNfseRecord['origemEmissao'],
        ambiente: r.ambiente as SystemNfseRecord['ambiente'],
        status: r.status as SystemNfseRecord['status'],
        idDps: String(r.id_dps),
        serieDps: String(r.serie_dps),
        numeroDps: Number(r.numero_dps),
        numeroNfse: r.numero_nfse ? String(r.numero_nfse) : undefined,
        chaveAcesso: r.chave_acesso ? String(r.chave_acesso) : undefined,
        codigoVerificacao: r.codigo_verificacao ? String(r.codigo_verificacao) : undefined,
        dataEmissao: String(r.data_emissao),
        competencia: String(r.competencia),
        municipioIbge: String(r.municipio_ibge),
        municipioNome: String(r.municipio_nome),
        uf: String(r.uf),
        prestadorCnpj: String(r.prestador_cnpj),
        prestadorNome: String(r.prestador_nome),
        tomadorCpfCnpj: String(r.tomador_cpf_cnpj),
        tomadorNome: String(r.tomador_nome),
        tomadorEmail: r.tomador_email ? String(r.tomador_email) : undefined,
        ctribNac: String(r.ctrib_nac),
        descricaoServico: String(r.descricao_servico),
        valorServicos: Number(r.valor_servicos),
        valorDesconto: Number(r.valor_desconto ?? 0),
        valorIss: Number(r.valor_iss ?? 0),
        valorLiquido: Number(r.valor_liquido),
        aliquotaIss: Number(r.aliquota_iss ?? 0),
        motivoRejeicaoOuCancelamento: r.motivo_rejeicao_ou_cancelamento
          ? String(r.motivo_rejeicao_ou_cancelamento)
          : undefined,
        xmlDpsPreview: r.xml_dps_preview ? String(r.xml_dps_preview) : undefined,
        xmlNfseAutorizada: r.xml_nfse_autorizada ? String(r.xml_nfse_autorizada) : undefined,
        hashSha256: r.hash_sha256 ? String(r.hash_sha256) : undefined,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
      writeStore(
        STORAGE_KEYS.systemNotes,
        mergeById(mapped, readStore<SystemNfseRecord[]>(STORAGE_KEYS.systemNotes, []))
      );
    }

    if (!auditRes.error && Array.isArray(auditRes.data) && auditRes.data.length > 0) {
      const mapped: FiscalAuditEntry[] = auditRes.data.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        actorUserId: String(r.actor_user_id),
        actorRole: String(r.actor_role),
        tabelaOrigem: r.tabela_origem as FiscalAuditEntry['tabelaOrigem'],
        registroId: String(r.registro_id),
        acao: String(r.acao),
        detalhesResumo: String(r.detalhes_resumo),
        createdAt: String(r.created_at),
      }));
      writeStore(
        STORAGE_KEYS.audit,
        mergeById(mapped, readStore<FiscalAuditEntry[]>(STORAGE_KEYS.audit, []))
      );
    }

    return true;
  } catch {
    return false;
  }
}
