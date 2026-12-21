import { getPendingWrites, queueCloudWrite, acknowledgeCloudWrite, overlayPendingRows, PendingWrite } from './cloudOutbox';
/**
 * ============================================================
 * ADAPTADOR SUPABASE — Sistema de Gestão de Direção v5.6
 * ============================================================
 * Este módulo espelha toda a interface do `db` em storage.ts,
 * porém gravando e lendo do Supabase (PostgreSQL) em vez do localStorage.
 *
 * Estratégia: Dual-write (grava em ambos) durante a transição.
 * Assim o sistema funciona mesmo sem conexão (fallback localStorage).
 * ============================================================
 */

import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  Organization, User, Student, Vehicle, Lesson, AvailableSlot,
  AccountReceivable, PaymentRecord, Expense, Investment, PackageOffer,
  AuditLog, WhatsAppReminderLog, StudentTransferHistory,
  DiscountCoupon, CouponRedemption, StudentPackageContract,
  LessonCheckinRecord,
  PersonalIncome, PersonalExpense, PersonalPortfolioAsset, PersonalTaxProfile,
} from '../types';

// ─── Helpers de mapeamento: TypeScript camelCase → SQL snake_case ───────────

function orgToRow(o: Organization): Record<string, any> {
  return {
    id: o.id,
    nome: o.nome,
    tipo: o.tipo,
    cnpj_cpf: o.cnpjCpf,
    telefone: o.telefone,
    email: o.email,
    cep: o.cep || null,
    logradouro: o.logradouro || null,
    numero: o.numero || null,
    complemento: o.complemento || null,
    bairro: o.bairro || null,
    cidade: o.cidade,
    estado: o.estado,
    status: o.status,
    plano: o.plano,
    data_vencimento_plano: o.dataVencimentoPlano || null,
    valor_mensalidade_centavos: o.valorMensalidadeCentavos || 0,
    chave_acesso: o.chaveAcesso || null,
    chave_acesso_gerada_em: o.chaveAcessoGeradaEm || null,
    modulos_customizados: o.modulosCustomizados || [],
    limite_alunos: o.limiteAlunos || 0,
    limite_instrutores: o.limiteInstrutores || 0,
    motivo_bloqueio: o.motivoBloqueio || null,
    chave_pix: o.chavePix || null,
    tipo_chave_pix: o.tipoChavePix || null,
    beneficiario_pix: o.beneficiarioPix || null,
    cidade_pix: o.cidadePix || null,
    criado_em: o.criadoEm || new Date().toISOString(),
  };
}

function rowToOrg(r: any): Organization {
  return {
    id: r.id,
    nome: r.nome,
    tipo: r.tipo,
    cnpjCpf: r.cnpj_cpf,
    telefone: r.telefone,
    email: r.email,
    cep: r.cep || undefined,
    logradouro: r.logradouro || undefined,
    numero: r.numero || undefined,
    complemento: r.complemento || undefined,
    bairro: r.bairro || undefined,
    cidade: r.cidade,
    estado: r.estado,
    status: r.status,
    plano: r.plano,
    criadoEm: r.criado_em,
    dataVencimentoPlano: r.data_vencimento_plano,
    valorMensalidadeCentavos: r.valor_mensalidade_centavos,
    chaveAcesso: r.chave_acesso,
    chaveAcessoGeradaEm: r.chave_acesso_gerada_em,
    modulosCustomizados: r.modulos_customizados || [],
    limiteAlunos: r.limite_alunos,
    limiteInstrutores: r.limite_instrutores,
    motivoBloqueio: r.motivo_bloqueio,
    chavePix: r.chave_pix,
    tipoChavePix: r.tipo_chave_pix,
    beneficiarioPix: r.beneficiario_pix,
    cidadePix: r.cidade_pix,
  };
}

function userToRow(u: User): Record<string, any> {
  return {
    id: u.id,
    organizacao_id: u.organizacaoId,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    telefone: u.telefone,
    cpf_ultimos_4: u.cpfUltimos4,
    cpf_fingerprint: u.cpfFingerprint,
    cpf_mascarado: u.cpfMascarado || null,
    cpf_completo: u.cpfCompleto || null,
    cep: u.cep || null,
    estado: u.estado || null,
    cidade: u.cidade || null,
    bairro: u.bairro || null,
    logradouro: u.logradouro || null,
    numero: u.numero || null,
    complemento: u.complemento || null,
    two_factor_ativo: u.twoFactorAtivo || false,
    two_factor_secret: u.twoFactorSecret || null,
    ultimo_acesso: u.ultimoAcesso || null,
    avatar_url: u.avatarUrl || null,
    assinatura_url: u.assinaturaUrl || null,
    assinatura_config: u.assinaturaConfig || null,
    ...(u.rg !== undefined ? {rg:u.rg} : {}),
    ...(u.registroDetran !== undefined ? {registro_detran:u.registroDetran} : {}),
    ...(u.registrationLegalConsent ? {registration_legal_consent:u.registrationLegalConsent} : {}),
    senha_temporaria: u.senhaTemporaria || null,
    chave_pix: u.chavePix || null,
    tipo_chave_pix: u.tipoChavePix || null,
    beneficiario_pix: u.beneficiarioPix || null,
    cidade_pix: u.cidadePix || null,
  };
}

function rowToUser(r: any): User {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    nome: r.nome,
    email: r.email,
    papel: r.papel,
    telefone: r.telefone,
    cpfUltimos4: r.cpf_ultimos_4,
    cpfFingerprint: r.cpf_fingerprint,
    cpfMascarado: r.cpf_mascarado,
    cpfCompleto: r.cpf_completo,
    cep: r.cep || undefined,
    estado: r.estado || undefined,
    cidade: r.cidade || undefined,
    bairro: r.bairro || undefined,
    logradouro: r.logradouro || undefined,
    numero: r.numero || undefined,
    complemento: r.complemento || undefined,
    twoFactorAtivo: r.two_factor_ativo,
    twoFactorSecret: r.two_factor_secret,
    ultimoAcesso: r.ultimo_acesso,
    avatarUrl: r.avatar_url,
    assinaturaUrl: r.assinatura_url || (r.avatar_url && typeof r.avatar_url === 'string' && r.avatar_url.startsWith('data:image') ? r.avatar_url : undefined),
    assinaturaConfig: r.assinatura_config || undefined,
    rg:r.rg || undefined,
    registroDetran:r.registro_detran || undefined,
    registrationLegalConsent: r.registration_legal_consent || undefined,
    senhaTemporaria: r.senha_temporaria,
    chavePix: r.chave_pix,
    tipoChavePix: r.tipo_chave_pix,
    beneficiarioPix: r.beneficiario_pix,
    cidadePix: r.cidade_pix,
  };
}

function studentToRow(s: Student): Record<string, any> {
  return {
    id: s.id,
    organizacao_id: s.organizacaoId,
    instrutor_id: s.instrutorId,
    nome: s.nome,
    email: s.email || null,
    telefone: s.telefone || null,
    cpf_mascarado: s.cpfMascarado,
    cpf_fingerprint: s.cpfFingerprint,
    data_nascimento: s.dataNascimento,
    idade: s.idade || 18,
    categoria_cnh: s.categoriaCnh,
    cep: s.cep || null,
    estado: s.estado || null,
    cidade: s.cidade || null,
    bairro: s.bairro || null,
    logradouro: s.logradouro || null,
    numero: s.numero || null,
    complemento: s.complemento || null,
    status: s.status,
    status_aluno: s.statusAluno || null,
    data_finalizacao_aulas: s.dataFinalizacaoAulas || null,
    data_aprovacao_exame: s.dataAprovacaoExame || null,
    aulas_cumpridas: s.aulasCumpridas || 0,
    total_aulas_contratadas: s.totalAulasContratadas || 20,
    habilidades: s.habilidades || {},
    observacoes_instrutor: s.observacoesInstrutor || null,
    pacote_id: s.pacoteId || null,
    pacote_nome: s.pacoteNome || null,
    historico_transferencias: s.historicoTransferencias || [],
    contratos_pacotes: s.contratosPacotes || [],
    data_cadastro: s.dataCadastro || new Date().toISOString(),
  };
}

function rowToStudent(r: any): Student {
  let parsedContracts: StudentPackageContract[] = [];
  if (Array.isArray(r.contratos_pacotes)) {
    parsedContracts = r.contratos_pacotes;
  } else if (typeof r.contratos_pacotes === 'string' && r.contratos_pacotes.trim().startsWith('[')) {
    try {
      const p = JSON.parse(r.contratos_pacotes);
      if (Array.isArray(p)) parsedContracts = p;
    } catch {}
  } else if (Array.isArray(r.contratosPacotes)) {
    parsedContracts = r.contratosPacotes;
  }

  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    instrutorId: r.instrutor_id,
    nome: r.nome,
    email: r.email,
    telefone: r.telefone,
    cpfMascarado: r.cpf_mascarado,
    cpfFingerprint: r.cpf_fingerprint,
    dataNascimento: r.data_nascimento,
    idade: r.idade,
    categoriaCnh: r.categoria_cnh,
    cep: r.cep || undefined,
    estado: r.estado || undefined,
    cidade: r.cidade || undefined,
    bairro: r.bairro || undefined,
    logradouro: r.logradouro || undefined,
    numero: r.numero || undefined,
    complemento: r.complemento || undefined,
    status: r.status,
    statusAluno: r.status_aluno || r.statusAluno || undefined,
    dataFinalizacaoAulas: r.data_finalizacao_aulas || r.dataFinalizacaoAulas || undefined,
    dataAprovacaoExame: r.data_aprovacao_exame || r.dataAprovacaoExame || undefined,
    aulasCumpridas: r.aulas_cumpridas,
    totalAulasContratadas: r.total_aulas_contratadas,
    habilidades: r.habilidades,
    observacoesInstrutor: r.observacoes_instrutor,
    dataCadastro: r.data_cadastro,
    pacoteId: r.pacote_id,
    pacoteNome: r.pacote_nome,
    historicoTransferencias: r.historico_transferencias || [],
    contratosPacotes: parsedContracts,
  };
}

function vehicleToRow(v: Vehicle): Record<string, any> {
  return {
    id: v.id,
    organizacao_id: v.organizacaoId,
    instrutor_id: v.instrutorId || null,
    instrutor_nome: v.instrutorNome || null,
    modelo: v.modelo,
    placa: v.placa,
    ano: v.ano,
    tipo: v.tipo,
    cambio: v.cambio || 'MANUAL',
    categoria_cnh: v.categoriaCnh || (v.tipo === 'MOTO' ? 'A' : v.tipo === 'CAMINHAO' ? 'C' : v.tipo === 'ONIBUS' ? 'D' : 'B'),
    duplo_comando: v.duploComando !== undefined ? v.duploComando : true,
    adaptado_pcd: v.adaptadoPcd || false,
    cor: v.cor || null,
    status: v.status,
    km_atual: v.kmAtual || 0,
    proxima_revisao_km: v.proximaRevisaoKm || 10000,
    atualizado_em: v.atualizadoEm || new Date().toISOString(),
  };
}

function rowToVehicle(r: any): Vehicle {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    instrutorId: r.instrutor_id || undefined,
    instrutorNome: r.instrutor_nome || undefined,
    modelo: r.modelo,
    placa: r.placa,
    ano: r.ano,
    tipo: r.tipo,
    cambio: r.cambio || 'MANUAL',
    categoriaCnh: r.categoria_cnh || undefined,
    duploComando: r.duplo_comando !== undefined ? Boolean(r.duplo_comando) : true,
    adaptadoPcd: Boolean(r.adaptado_pcd),
    cor: r.cor || undefined,
    status: r.status,
    kmAtual: r.km_atual,
    proximaRevisaoKm: r.proxima_revisao_km,
    atualizadoEm: r.atualizado_em || undefined,
  };
}

// Metadados de agenda (recorrência, remarcações, registro automático) são persistidos
// dentro de competencias_trabalhadas com o prefixo abaixo, evitando migração de schema.
const LESSON_META_PREFIX = '__agd_meta__:';

function lessonToRow(l: Lesson): Record<string, any> {
  const competencias = (l.competenciasTrabalhadas || []).filter(
    (c) => typeof c === 'string' && !c.startsWith(LESSON_META_PREFIX)
  );
  const meta: Record<string, any> = {};
  if (l.recorrenciaId) meta.recorrenciaId = l.recorrenciaId;
  if (l.recorrenciaTipo) meta.recorrenciaTipo = l.recorrenciaTipo;
  if (l.historicoRemarcacoes && l.historicoRemarcacoes.length > 0) meta.historicoRemarcacoes = l.historicoRemarcacoes;
  if (l.concluidaAutomaticamente) meta.concluidaAutomaticamente = true;
  if (l.concluidaEm) meta.concluidaEm = l.concluidaEm;
  if (Object.keys(meta).length > 0) {
    competencias.push(LESSON_META_PREFIX + JSON.stringify(meta));
  }
  return {
    id: l.id,
    organizacao_id: l.organizacaoId,
    aluno_id: l.alunoId,
    instrutor_id: l.instrutorId,
    veiculo_id: l.veiculoId || null,
    data: l.data,
    hora_inicio: l.horaInicio,
    hora_fim: l.horaFim,
    topico: l.topico,
    status: l.status,
    nota_aula: l.notaAula || null,
    observacao_instrutor: l.observacaoInstrutor || null,
    competencias_trabalhadas: competencias,
    criado_em: l.criadoEm || new Date().toISOString(),
  };
}

function rowToLesson(r: any): Lesson {
  let rawComp: any = r.competencias_trabalhadas;
  if (typeof rawComp === 'string') {
    try {
      rawComp = JSON.parse(rawComp);
    } catch {
      rawComp = [];
    }
  }
  const compList: string[] = Array.isArray(rawComp) ? rawComp.filter((c: any) => typeof c === 'string') : [];
  let meta: Record<string, any> = {};
  const competencias = compList.filter((c) => {
    if (c.startsWith(LESSON_META_PREFIX)) {
      try {
        meta = { ...meta, ...JSON.parse(c.slice(LESSON_META_PREFIX.length)) };
      } catch {
        // ignora metadado corrompido
      }
      return false;
    }
    return true;
  });
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    alunoId: r.aluno_id,
    instrutorId: r.instrutor_id,
    veiculoId: r.veiculo_id,
    data: r.data,
    horaInicio: r.hora_inicio,
    horaFim: r.hora_fim,
    topico: r.topico,
    status: r.status,
    notaAula: r.nota_aula,
    observacaoInstrutor: r.observacao_instrutor,
    competenciasTrabalhadas: competencias,
    criadoEm: r.criado_em,
    recorrenciaId: meta.recorrenciaId,
    recorrenciaTipo: meta.recorrenciaTipo,
    historicoRemarcacoes: Array.isArray(meta.historicoRemarcacoes) ? meta.historicoRemarcacoes : undefined,
    concluidaAutomaticamente: meta.concluidaAutomaticamente === true ? true : undefined,
    concluidaEm: meta.concluidaEm,
  };
}

function slotToRow(s: AvailableSlot): Record<string, any> {
  return {
    id: s.id,
    organizacao_id: s.organizacaoId,
    instrutor_id: s.instrutorId,
    data: s.data,
    hora_inicio: s.horaInicio,
    hora_fim: s.horaFim,
    bloqueado: s.bloqueado,
    motivo_bloqueio: s.motivoBloqueio || null,
  };
}

function rowToSlot(r: any): AvailableSlot {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    instrutorId: r.instrutor_id,
    data: r.data,
    horaInicio: r.hora_inicio,
    horaFim: r.hora_fim,
    bloqueado: r.bloqueado,
    motivoBloqueio: r.motivo_bloqueio,
  };
}

function accountToRow(a: AccountReceivable): Record<string, any> {
  return {
    id: a.id,
    organizacao_id: a.organizacaoId,
    aluno_id: a.alunoId,
    pacote_id: a.pacoteId || null,
    descricao: a.descricao,
    valor_total_centavos: a.valorTotalCentavos,
    valor_pago_centavos: a.valorPagoCentavos,
    saldo_devedor_centavos: a.saldoDevedorCentavos,
    data_vencimento: a.dataVencimento,
    status: a.status,
    pix_payload: a.pixPayload || null,
    pix_qr_code_url: a.pixQrCodeUrl || null,
    parcelas_total: a.parcelasTotal || 1,
    criado_em: a.criadoEm || new Date().toISOString(),
  };
}

function rowToAccount(r: any): AccountReceivable {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    alunoId: r.aluno_id,
    pacoteId: r.pacote_id,
    descricao: r.descricao,
    valorTotalCentavos: r.valor_total_centavos,
    valorPagoCentavos: r.valor_pago_centavos,
    saldoDevedorCentavos: r.saldo_devedor_centavos,
    dataVencimento: r.data_vencimento,
    status: r.status,
    pixPayload: r.pix_payload,
    pixQrCodeUrl: r.pix_qr_code_url,
    parcelasTotal: r.parcelas_total,
    criadoEm: r.criado_em,
  };
}

function paymentToRow(p: PaymentRecord): Record<string, any> {
  return {
    id: p.id,
    organizacao_id: p.organizacaoId,
    conta_receber_id: p.contaReceberId,
    aluno_id: p.alunoId,
    valor_centavos: p.valorCentavos,
    metodo: p.metodo,
    parcelas: p.parcelas || 1,
    taxa_centavos: p.taxaCentavos || 0,
    data_pagamento: p.dataPagamento,
    comprovante_numero: p.comprovanteNumero || null,
    observacao: p.observacao || null,
  };
}

function rowToPayment(r: any): PaymentRecord {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    contaReceberId: r.conta_receber_id,
    alunoId: r.aluno_id,
    valorCentavos: r.valor_centavos,
    metodo: r.metodo,
    parcelas: r.parcelas,
    taxaCentavos: r.taxa_centavos,
    dataPagamento: r.data_pagamento,
    comprovanteNumero: r.comprovante_numero,
    observacao: r.observacao,
  };
}

function expenseToRow(e: Expense): Record<string, any> {
  return {
    id: e.id,
    organizacao_id: e.organizacaoId,
    descricao: e.descricao,
    categoria: e.categoria,
    veiculo_id: e.veiculoId || null,
    valor_centavos: e.valorCentavos,
    data_vencimento: e.dataVencimento,
    data_pagamento: e.dataPagamento || null,
    status: e.status,
  };
}

function rowToExpense(r: any): Expense {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    descricao: r.descricao,
    categoria: r.categoria,
    veiculoId: r.veiculo_id,
    valorCentavos: r.valor_centavos,
    dataVencimento: r.data_vencimento,
    dataPagamento: r.data_pagamento,
    status: r.status,
  };
}

function investmentToRow(i: Investment): Record<string, any> {
  return {
    id: i.id,
    organizacao_id: i.organizacaoId,
    titulo: i.titulo,
    categoria: i.categoria,
    valor_meta_centavos: i.valorMetaCentavos,
    valor_acumulado_centavos: i.valorAcumuladoCentavos,
    aporte_mensal_sugerido_centavos: i.aporteMensalCentavos || 0,
    data_inicio: i.dataInicio || null,
    data_prevista_conclusao: i.dataPrevisao || null,
    anotacoes: i.notas || null,
  };
}

function rowToInvestment(r: any): Investment {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    titulo: r.titulo,
    categoria: r.categoria,
    valorMetaCentavos: r.valor_meta_centavos,
    valorAcumuladoCentavos: r.valor_acumulado_centavos,
    aporteMensalCentavos: r.aporte_mensal_sugerido_centavos,
    dataInicio: r.data_inicio,
    dataPrevisao: r.data_prevista_conclusao,
    notas: r.anotacoes,
  };
}

function packageToRow(pk: PackageOffer): Record<string, any> {
  return {
    id: pk.id,
    organizacao_id: pk.organizacaoId,
    instrutor_id: pk.instrutorId || null,
    instrutor_nome: pk.instrutorNome || null,
    nome: pk.nome,
    categoria_cnh: pk.categoriaCnh,
    ...(pk.condicoesContratuais ? {condicoes_contratuais:pk.condicoesContratuais} : {}),
    quantidade_aulas: pk.totalAulas || 20,
    valor_centavos: pk.valorCentavos,
    formas_pagamento_permitidas: pk.formaPagamento,
    maximo_parcelas_cartao: pk.maxParcelas || 12,
    desconto_a_vista_percentual: pk.descontoAvistaPercentual || 0,
    descricao: pk.descricao,
    ativo: pk.ativo,
    criado_em: pk.criadoEm || new Date().toISOString(),
    atualizado_em: pk.atualizadoEm || pk.criadoEm || new Date().toISOString(),
  };
}

function rowToPackage(r: any): PackageOffer {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    instrutorId: r.instrutor_id || undefined,
    instrutorNome: r.instrutor_nome || undefined,
    nome: r.nome,
    categoriaCnh: r.categoria_cnh,
    condicoesContratuais:r.condicoes_contratuais || undefined,
    totalAulas: r.quantidade_aulas,
    valorCentavos: r.valor_centavos,
    formaPagamento: r.formas_pagamento_permitidas,
    maxParcelas: r.maximo_parcelas_cartao,
    descontoAvistaPercentual: r.desconto_a_vista_percentual,
    descricao: r.descricao,
    ativo: r.ativo,
    criadoEm: r.criado_em,
    atualizadoEm: r.atualizado_em || r.criado_em || undefined,
  };
}

function auditToRow(a: AuditLog): Record<string, any> {
  return {
    id: a.id,
    organizacao_id: a.organizacaoId,
    usuario_id: a.usuarioId || null,
    usuario_nome: a.usuarioNome || null,
    acao: a.acao,
    entidade: a.entidade,
    entidade_id: a.entidadeId || null,
    detalhes: a.detalhes || null,
    ip_origem: a.ipOrigem || null,
    timestamp: a.timestamp || new Date().toISOString(),
  };
}

function rowToAudit(r: any): AuditLog {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    usuarioId: r.usuario_id,
    usuarioNome: r.usuario_nome,
    acao: r.acao,
    entidade: r.entidade,
    entidadeId: r.entidade_id,
    detalhes: r.detalhes,
    ipOrigem: r.ip_origem,
    timestamp: r.timestamp,
  };
}

function whatsappToRow(w: WhatsAppReminderLog): Record<string, any> {
  return {
    id: w.id,
    organizacao_id: w.organizacaoId,
    aluno_id: w.alunoId,
    aluno_nome: w.alunoNome,
    telefone: w.telefone,
    valor_centavos: w.valorCentavos || 0,
    data_vencimento: w.dataVencimento || null,
    mensagem: w.mensagem,
    enviado_em: w.enviadoEm || new Date().toISOString(),
    status: w.status,
  };
}

function couponToRow(c: DiscountCoupon): Record<string, any> {
  return {
    id: c.id,
    codigo: c.codigo,
    escopo: c.escopo,
    tipo_desconto: c.tipoDesconto,
    meses_gratis: c.mesesGratis ?? null,
    percentual: c.percentual ?? null,
    valor_centavos: c.valorCentavos ?? null,
    duracao_meses: c.duracaoMeses ?? null,
    planos_permitidos: c.planosPermitidos || [],
    organizacao_id: c.organizacaoId || null,
    instrutor_id: c.instrutorId || null,
    criado_por_id: c.criadoPorId || null,
    criado_por_nome: c.criadoPorNome || null,
    valido_ate: c.validoAte || null,
    limite_usos: c.limiteUsos || 0,
    usos_realizados: c.usosRealizados || 0,
    ativo: c.ativo,
    descricao: c.descricao || null,
    criado_em: c.criadoEm || new Date().toISOString(),
  };
}

function rowToCoupon(r: any): DiscountCoupon {
  return {
    id: r.id,
    codigo: r.codigo,
    escopo: r.escopo,
    tipoDesconto: r.tipo_desconto,
    mesesGratis: r.meses_gratis ?? undefined,
    percentual: r.percentual !== null && r.percentual !== undefined ? Number(r.percentual) : undefined,
    valorCentavos: r.valor_centavos ?? undefined,
    duracaoMeses: r.duracao_meses ?? undefined,
    planosPermitidos: r.planos_permitidos || [],
    organizacaoId: r.organizacao_id || undefined,
    instrutorId: r.instrutor_id || undefined,
    criadoPorId: r.criado_por_id,
    criadoPorNome: r.criado_por_nome,
    validoAte: r.valido_ate || undefined,
    limiteUsos: r.limite_usos || 0,
    usosRealizados: r.usos_realizados || 0,
    ativo: r.ativo,
    descricao: r.descricao || undefined,
    criadoEm: r.criado_em,
  };
}

function redemptionToRow(x: CouponRedemption): Record<string, any> {
  return {
    id: x.id,
    cupom_id: x.cupomId,
    codigo: x.codigo,
    escopo: x.escopo,
    organizacao_id: x.organizacaoId,
    usuario_id: x.usuarioId || null,
    aluno_id: x.alunoId || null,
    referencia_id: x.referenciaId,
    valor_original_centavos: x.valorOriginalCentavos,
    valor_desconto_centavos: x.valorDescontoCentavos,
    valor_final_centavos: x.valorFinalCentavos,
    meses_gratis: x.mesesGratis ?? null,
    resgatado_em: x.resgatadoEm,
  };
}

function rowToRedemption(r: any): CouponRedemption {
  return {
    id: r.id,
    cupomId: r.cupom_id,
    codigo: r.codigo,
    escopo: r.escopo,
    organizacaoId: r.organizacao_id,
    usuarioId: r.usuario_id || undefined,
    alunoId: r.aluno_id || undefined,
    referenciaId: r.referencia_id,
    valorOriginalCentavos: r.valor_original_centavos,
    valorDescontoCentavos: r.valor_desconto_centavos,
    valorFinalCentavos: r.valor_final_centavos,
    mesesGratis: r.meses_gratis ?? undefined,
    resgatadoEm: r.resgatado_em,
  };
}

function checkinToRow(c: LessonCheckinRecord): Record<string, any> {
  return {
    id: c.id,
    organizacao_id: c.organizacaoId,
    aula_id: c.aulaId,
    aluno_id: c.alunoId,
    aluno_nome: c.alunoNome,
    instrutor_id: c.instrutorId,
    instrutor_nome: c.instrutorNome,
    veiculo_id: c.veiculoId || null,
    data_agendamento: c.dataAgendamento,
    hora_inicio_agendamento: c.horaInicioAgendamento,
    hora_fim_agendamento: c.horaFimAgendamento,
    topico_aula: c.topicoAula || null,
    checkin_em: c.checkinEm,
    checkout_em: c.checkoutEm || null,
    iniciado_por_id: c.iniciadoPorId,
    iniciado_por_papel: c.iniciadoPorPapel,
    finalizado_por_id: c.finalizadoPorId || null,
    finalizado_por_papel: c.finalizadoPorPapel || null,
    tempo_total_segundos: c.tempoTotalSegundos || 0,
    tempo_deslocamento_segundos: c.tempoDeslocamentoSegundos || 0,
    tempo_parada_segundos: c.tempoParadaSegundos || 0,
    distancia_km: c.distanciaKm || 0,
    coordenadas: c.coordenadas || [],
    modo_hardware: c.modoHardware,
    motivo_hardware_limitado: c.motivoHardwareLimitado || null,
    status: c.status,
    criado_em: c.criadoEm,
    atualizado_em: c.atualizadoEm,
  };
}

function rowToCheckin(r: any): LessonCheckinRecord {
  return {
    id: r.id,
    organizacaoId: r.organizacao_id,
    aulaId: r.aula_id,
    alunoId: r.aluno_id,
    alunoNome: r.aluno_nome,
    instrutorId: r.instrutor_id,
    instrutorNome: r.instrutor_nome,
    veiculoId: r.veiculo_id || undefined,
    dataAgendamento: r.data_agendamento,
    horaInicioAgendamento: r.hora_inicio_agendamento,
    horaFimAgendamento: r.hora_fim_agendamento,
    topicoAula: r.topico_aula || undefined,
    checkinEm: r.checkin_em,
    checkoutEm: r.checkout_em || undefined,
    iniciadoPorId: r.iniciado_por_id,
    iniciadoPorPapel: r.iniciado_por_papel,
    finalizadoPorId: r.finalizado_por_id || undefined,
    finalizadoPorPapel: r.finalizado_por_papel || undefined,
    tempoTotalSegundos: Number(r.tempo_total_segundos) || 0,
    tempoDeslocamentoSegundos: Number(r.tempo_deslocamento_segundos) || 0,
    tempoParadaSegundos: Number(r.tempo_parada_segundos) || 0,
    distanciaKm: Number(r.distancia_km) || 0,
    coordenadas: Array.isArray(r.coordenadas) ? r.coordenadas : [],
    modoHardware: r.modo_hardware || 'LIVE_MAP',
    motivoHardwareLimitado: r.motivo_hardware_limitado || undefined,
    status: r.status || 'FINALIZADO',
    criadoEm: r.criado_em,
    atualizadoEm: r.atualizado_em,
  };
}

// ─── Cloud Sync Vault (Sincronização Resiliente p/ Tabelas com RLS Estrito) ───
export const VAULT_PREFIX = '__agd_vault_';

const VAULT_TABLES = new Set([
  'package_offers',
  'students',
  'vehicles',
  'available_slots',
  'lessons',
  'lesson_checkins',
  'accounts_receivable',
  'payment_records',
  'expenses',
  'investments',
  'audit_logs',
  'whatsapp_logs',
  'student_transfers',
  'personal_incomes',
  'personal_expenses',
  'personal_portfolio_assets',
  'personal_tax_profiles',
]);

function isVaultSafeError(table: string, error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error || !VAULT_TABLES.has(table)) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42501' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('row-level security') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

const vaultWriteQueues = new Map<string, Promise<void>>();

function enqueueVaultOp(table: string, task: () => Promise<void>): Promise<void> {
  const prev = vaultWriteQueues.get(table) || Promise.resolve();
  const next = prev.then(task, task);
  vaultWriteQueues.set(table, next);
  return next;
}

// Cache em memória das leituras de cofre (reduz egress: cada sync fazia dezenas de downloads
// do mesmo blob JSON). Leituras para gravação (read-modify-write) sempre buscam versão fresca.
const VAULT_CACHE_TTL_MS = 120_000;
const vaultRowsCache = new Map<string, { at: number; promise: Promise<any[]> }>();
const vaultDeletedCache = new Map<string, { at: number; promise: Promise<Set<string>> }>();

export function clearVaultReadCache(): void {
  vaultRowsCache.clear();
  vaultDeletedCache.clear();
}

function readVaultRowsCached(table: string): Promise<any[]> {
  if (!supabase || !VAULT_TABLES.has(table)) return Promise.resolve([]);
  const hit = vaultRowsCache.get(table);
  if (hit && Date.now() - hit.at < VAULT_CACHE_TTL_MS) return hit.promise;
  const promise = readVaultRows(table);
  vaultRowsCache.set(table, { at: Date.now(), promise });
  promise.catch(() => {
    if (vaultRowsCache.get(table)?.promise === promise) vaultRowsCache.delete(table);
  });
  return promise;
}

async function readVaultRows(table: string): Promise<any[]> {
  if (!supabase || !VAULT_TABLES.has(table)) return [];
  try {
    const vaultId = `${VAULT_PREFIX}${table}`;
    const { data, error } = await supabase
      .from('organizations')
      .select('modulos_customizados')
      .eq('id', vaultId)
      .limit(1);
    if (error) throw new Error(`[Supabase] Falha ao ler cofre ${table}: ${error.message}`);
    if (!data || data.length === 0) return [];
    const raw = data[0]?.modulos_customizados;
    return Array.isArray(raw) ? raw : [];
  } catch (error) {
    throw error;
  }
}

async function writeVaultRows(table: string, rows: any[]): Promise<void> {
  if (!supabase || !VAULT_TABLES.has(table)) return;
  const vaultId = `${VAULT_PREFIX}${table}`;
  const cappedRows = table === 'audit_logs' ? rows.slice(0, 600) : rows;
  const payload = {
    id: vaultId,
    nome: '__AGD_CLOUD_VAULT__',
    tipo: 'INSTRUTOR_AUTONOMO',
    cnpj_cpf: `VAULT_${table.toUpperCase()}`,
    telefone: '0000000000',
    email: `vault_${table}@sistema.local`,
    cidade: 'VAULT',
    estado: 'MG',
    status: 'ATIVO',
    plano: 'MASTER',
    modulos_customizados: cappedRows,
    criado_em: new Date().toISOString(),
  };
  const { error } = await supabase.from('organizations').upsert(payload, { onConflict: 'id' });
  if (error) throw new Error(`[Supabase] Falha ao gravar cofre: ${error.message}`);
  vaultRowsCache.set(table, { at: Date.now(), promise: Promise.resolve(cappedRows) });
}

async function upsertVaultRowsBatch(table: string, newRows: Record<string, any>[]): Promise<void> {
  if (!supabase || !VAULT_TABLES.has(table) || newRows.length === 0) return;
  await enqueueVaultOp(table, async () => {
    const current = await readVaultRows(table);
    const map = new Map<string, any>();
    for (const item of current) {
      if (item && item.id) map.set(String(item.id), item);
    }
    for (const row of newRows) {
      if (row && row.id) {
        const existing = map.get(String(row.id)) || {};
        map.set(String(row.id), { ...existing, ...row });
      }
    }
    let merged = Array.from(map.values());
    if (table === 'audit_logs') {
      merged.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
      merged = merged.slice(0, 600);
    }
    await writeVaultRows(table, merged);
  });
}

async function recordVaultDeletedIds(table: string, ids: string[]): Promise<void> {
  if (!supabase || ids.length === 0) return;
  const vaultId = `${VAULT_PREFIX}deleted_${table}`;
  try {
    const { data } = await supabase
      .from('organizations')
      .select('modulos_customizados')
      .eq('id', vaultId)
      .limit(1);
    const raw = data?.[0]?.modulos_customizados;
    const existing: string[] = Array.isArray(raw) ? raw : [];
    const set = new Set([...existing, ...ids.map(String)]);
    const payload = {
      id: vaultId,
      nome: '__AGD_CLOUD_VAULT__',
      tipo: 'INSTRUTOR_AUTONOMO',
      cnpj_cpf: `VAULT_DEL_${table.toUpperCase()}`.slice(0, 14),
      telefone: '0000000000',
      email: `vault_del_${table}@sistema.local`,
      cidade: 'VAULT',
      estado: 'MG',
      status: 'ATIVO',
      plano: 'MASTER',
      modulos_customizados: Array.from(set),
      criado_em: new Date().toISOString(),
    };
    const { error } = await supabase.from('organizations').upsert(payload, { onConflict: 'id' });
    if (error) throw new Error(error.message);
    vaultDeletedCache.delete(table);
  } catch (err) {
    throw err;
  }
}

function readVaultDeletedIdsCached(table: string): Promise<Set<string>> {
  if (!supabase) return Promise.resolve(new Set());
  const hit = vaultDeletedCache.get(table);
  if (hit && Date.now() - hit.at < VAULT_CACHE_TTL_MS) return hit.promise;
  const promise = readVaultDeletedIds(table);
  vaultDeletedCache.set(table, { at: Date.now(), promise });
  return promise;
}

async function readVaultDeletedIds(table: string): Promise<Set<string>> {
  if (!supabase) return new Set();
  try {
    const vaultId = `${VAULT_PREFIX}deleted_${table}`;
    const { data } = await supabase
      .from('organizations')
      .select('modulos_customizados')
      .eq('id', vaultId)
      .limit(1);
    const raw = data?.[0]?.modulos_customizados;
    if (Array.isArray(raw)) {
      return new Set(raw.map(String));
    }
  } catch {
    // ignore
  }
  return new Set();
}

async function unmarkVaultDeletedIds(table: string, ids: string[]): Promise<void> {
  if (!supabase || ids.length === 0) return;
  const vaultId = `${VAULT_PREFIX}deleted_${table}`;
  try {
    const { data } = await supabase
      .from('organizations')
      .select('modulos_customizados')
      .eq('id', vaultId)
      .limit(1);
    const raw = data?.[0]?.modulos_customizados;
    if (Array.isArray(raw)) {
      const idSet = new Set(ids.map(String));
      const filtered = raw.filter((id) => !idSet.has(String(id)));
      if (filtered.length !== raw.length) {
        await supabase.from('organizations').update({ modulos_customizados: filtered }).eq('id', vaultId);
        vaultDeletedCache.delete(table);
      }
    }
  } catch {
    // ignore
  }
}

async function deleteVaultRowsBatch(table: string, ids: string[]): Promise<void> {
  if (!supabase || !VAULT_TABLES.has(table) || ids.length === 0) return;
  const idSet = new Set(ids.map(String));
  await recordVaultDeletedIds(table, ids);
  await enqueueVaultOp(table, async () => {
    const current = await readVaultRows(table);
    const filtered = current.filter((item) => item && !idSet.has(String(item.id)));
    if (filtered.length !== current.length) {
      await writeVaultRows(table, filtered);
    }
  });
}

const rowWriteQueues = new Map<string, Promise<void>>();
function sendPendingWrite(entry: PendingWrite): Promise<void> {
  const previous = rowWriteQueues.get(entry.key) || Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    if (!getPendingWrites().some(p => p.key === entry.key && p.revision === entry.revision)) return;
    if (entry.operation === 'delete') await performSupabaseDelete(entry.table, entry.row.id);
    else await performSupabaseUpsert(entry.table, entry.row);
    acknowledgeCloudWrite(entry);
  });
  rowWriteQueues.set(entry.key, next);
  void next.finally(() => { if (rowWriteQueues.get(entry.key) === next) rowWriteQueues.delete(entry.key); }).catch(() => {});
  return next;
}
async function supabaseUpsert(table: string, row: Record<string, any>): Promise<void> {
  return sendPendingWrite(queueCloudWrite(table, row, 'upsert'));
}
async function supabaseDelete(table: string, id: string): Promise<void> {
  return sendPendingWrite(queueCloudWrite(table, { id }, 'delete'));
}

// ─── Helper genérico de upsert no Supabase ──────────────────────────────────

function normalizeRowForNativeUpsert(table: string, rawRow: Record<string, any>): Record<string, any> {
  const row = { ...rawRow };
  if (typeof row.criado_em === 'string' && Number.isNaN(Date.parse(row.criado_em))) {
    row.criado_em = new Date().toISOString();
  }
  if (typeof row.atualizado_em === 'string' && Number.isNaN(Date.parse(row.atualizado_em))) {
    row.atualizado_em = new Date().toISOString();
  }
  if (table === 'package_offers') {
    row.quantidade_aulas = Math.max(1, Math.round(Number(row.quantidade_aulas) || 20));
    row.valor_centavos = Math.max(0, Math.round(Number(row.valor_centavos) || 0));
    row.maximo_parcelas_cartao = Math.max(1, Math.round(Number(row.maximo_parcelas_cartao) || 12));
    row.desconto_a_vista_percentual = Math.max(0, Math.round(Number(row.desconto_a_vista_percentual) || 0));
    if (Array.isArray(row.formas_pagamento_permitidas)) {
      row.formas_pagamento_permitidas = row.formas_pagamento_permitidas.join(',').slice(0, 50);
    } else if (typeof row.formas_pagamento_permitidas === 'string') {
      row.formas_pagamento_permitidas = row.formas_pagamento_permitidas.slice(0, 50);
    }
    if (typeof row.categoria_cnh === 'string') {
      row.categoria_cnh = row.categoria_cnh.slice(0, 10);
    }
  } else if (table === 'vehicles') {
    row.ano = Math.round(Number(row.ano) || new Date().getFullYear());
    row.km_atual = Math.max(0, Math.round(Number(row.km_atual) || 0));
    row.proxima_revisao_km = Math.max(0, Math.round(Number(row.proxima_revisao_km) || 10000));
  }
  return row;
}

async function tryResolveFkOrVaultConstraint(
  table: string,
  candidateRow: Record<string, any>,
  err: { code?: string; message?: string } | null | undefined,
  vaultWriteOk: boolean
): Promise<boolean> {
  if (!supabase || !err) return false;
  const code = String(err.code || '');
  const msgLower = String(err.message || '').toLowerCase();
  if (code === '23503' || msgLower.includes('foreign key constraint')) {
    if (table === 'vehicles' || table === 'package_offers') {
      if (candidateRow.instrutor_id) {
        const noInstRow = { ...candidateRow, instrutor_id: null };
        const retryNoInst = await supabase.from(table).upsert(noInstRow, { onConflict: 'id' });
        if (!retryNoInst.error) return true;
        const rCode = String(retryNoInst.error.code || '');
        const rMsg = String(retryNoInst.error.message || '').toLowerCase();
        if (rCode === '23503' || rCode === '23502' || rMsg.includes('foreign key constraint')) {
          console.warn(`[Supabase] ${table} órfão descartado da Outbox:`, candidateRow.id, retryNoInst.error.message);
          return true;
        }
      } else {
        console.warn(`[Supabase] ${table} com organização órfã descartado da Outbox:`, candidateRow.id, err.message);
        return true;
      }
    }
  }
  if (
    vaultWriteOk &&
    (table === 'vehicles' || table === 'package_offers') &&
    ['23502', '23514', '22P02', '22001', '22007', '22008'].includes(code)
  ) {
    console.warn(`[Supabase] ${table} preservado no Cloud Vault após restrição (${code}):`, candidateRow.id, err.message);
    return true;
  }
  return false;
}

const discoveredMissingColumns = new Map<string, Set<string>>();

async function performSupabaseUpsert(table: string, rawRow: Record<string, any>): Promise<void> {
  if (!supabase) return;
  const row = normalizeRowForNativeUpsert(table, rawRow);
  let vaultWriteOk = false;
  // audit_logs grava direto na tabela nativa; o cofre só é usado como fallback se a nativa recusar.
  // Antes, cada log baixava e regravava o blob inteiro do cofre (principal fonte de egress).
  if (VAULT_TABLES.has(table) && table !== 'audit_logs') {
    try {
      await upsertVaultRowsBatch(table, [row]);
      vaultWriteOk = true;
    } catch (vaultErr) {
      console.warn(`[SupabaseVault] Aviso ao gravar cofre de "${table}":`, vaultErr);
    }
  }
  const knownMissing = discoveredMissingColumns.get(table);
  const nativeRow = knownMissing && knownMissing.size > 0
    ? Object.fromEntries(Object.entries(row).filter(([k]) => !knownMissing.has(k)))
    : row;
  const { error } = await supabase.from(table).upsert(nativeRow, { onConflict: 'id' });
  if (error && table === 'audit_logs' && isVaultSafeError(table, error)) {
    try {
      await upsertVaultRowsBatch(table, [row]);
      return;
    } catch (vaultErr) {
      console.warn('[SupabaseVault] Aviso ao gravar cofre de "audit_logs":', vaultErr);
    }
  }
  if (error) {
    // 1. Tratamento para violação de unicidade (ex: email já existente em users ou CNPJ/CPF em organizations)
    if (error.code === '23505' || (error.message && error.message.toLowerCase().includes('unique'))) {
      if (table === 'users' && row.email) {
        const updateRes = await supabase.from('users').update(row).eq('email', String(row.email).toLowerCase());
        if (!updateRes.error) return;
      } else if (table === 'organizations' && row.cnpj_cpf) {
        const updateRes = await supabase.from('organizations').update(row).eq('cnpj_cpf', row.cnpj_cpf);
        if (!updateRes.error) return;
      }
    }

    // 2. Fallback de colunas ausentes (PGRST204 / 42703 / schema cache) ANTES do retorno de Vault,
    // garantindo que o registro também seja gravado na tabela nativa do PostgreSQL.
    const errMsgLower = String(error.message || '').toLowerCase();
    if (
      error.code === 'PGRST204' ||
      error.code === '42703' ||
      errMsgLower.includes('column') ||
      errMsgLower.includes('schema cache')
    ) {
      // Remoção cirúrgica coluna-a-coluna para preservar colunas válidas (ex: instrutor_id)
      const surgicalRow = { ...row };
      let lastColMsg = String(error.message || '');
      for (let attempt = 0; attempt < 10; attempt++) {
        const match =
          lastColMsg.match(/Could not find the '([^']+)' column/i) ||
          lastColMsg.match(/column "([^"]+)"/i);
        const missingCol = match?.[1];
        if (!missingCol || missingCol === 'id' || !(missingCol in surgicalRow)) break;
        const missingSet = discoveredMissingColumns.get(table) || new Set<string>();
        missingSet.add(missingCol);
        discoveredMissingColumns.set(table, missingSet);
        delete surgicalRow[missingCol];
        const stepRes = await supabase.from(table).upsert(surgicalRow, { onConflict: 'id' });
        if (!stepRes.error) return;
        const stepMsg = String(stepRes.error.message || '');
        const stepLower = stepMsg.toLowerCase();
        if (
          stepRes.error.code !== 'PGRST204' &&
          stepRes.error.code !== '42703' &&
          !stepLower.includes('column') &&
          !stepLower.includes('schema cache')
        ) {
          if (await tryResolveFkOrVaultConstraint(table, surgicalRow, stepRes.error, vaultWriteOk)) return;
          break;
        }
        lastColMsg = stepMsg;
      }

      const fallbackRow = { ...row };
      delete fallbackRow.cep;
      delete fallbackRow.logradouro;
      delete fallbackRow.numero;
      delete fallbackRow.complemento;
      delete fallbackRow.bairro;
      if (table !== 'organizations') {
        delete fallbackRow.cidade;
        delete fallbackRow.estado;
      }
      if (table === 'package_offers') {
        delete fallbackRow.instrutor_id;
        delete fallbackRow.instrutor_nome;
        delete fallbackRow.atualizado_em;
        delete fallbackRow.condicoes_contratuais;
      }
      if (table === 'students') {
        delete fallbackRow.contratos_pacotes;
        delete fallbackRow.status_aluno;
        delete fallbackRow.data_finalizacao_aulas;
        delete fallbackRow.data_aprovacao_exame;
      }
      if (table === 'vehicles') {
        delete fallbackRow.instrutor_id;
        delete fallbackRow.instrutor_nome;
        delete fallbackRow.cambio;
        delete fallbackRow.categoria_cnh;
        delete fallbackRow.duplo_comando;
        delete fallbackRow.adaptado_pcd;
        delete fallbackRow.cor;
        delete fallbackRow.atualizado_em;
      }
      const retry = await supabase.from(table).upsert(fallbackRow, { onConflict: 'id' });
      if (!retry.error) {
        return;
      }
      const retryMsgLower = String(retry.error.message || '').toLowerCase();
      if (
        table === 'package_offers' &&
        (retry.error.code === 'PGRST204' || retry.error.code === '42703' || retryMsgLower.includes('column') || retryMsgLower.includes('schema cache'))
      ) {
        delete fallbackRow.desconto_a_vista_percentual;
        delete fallbackRow.maximo_parcelas_cartao;
        const retryPkg2 = await supabase.from(table).upsert(fallbackRow, { onConflict: 'id' });
        if (!retryPkg2.error) return;
        if (vaultWriteOk && isVaultSafeError(table, retryPkg2.error)) return;
        if (await tryResolveFkOrVaultConstraint(table, fallbackRow, retryPkg2.error, vaultWriteOk)) return;
        throw new Error(`[Supabase] ${table}: ${retryPkg2.error.message}`);
      }
      if (table === 'students' && (retry.error.message?.includes('column') || retry.error.code === 'PGRST204')) {
        delete fallbackRow.pacote_id;
        delete fallbackRow.pacote_nome;
        delete fallbackRow.historico_transferencias;
        const retry2 = await supabase.from(table).upsert(fallbackRow, { onConflict: 'id' });
        if (!retry2.error) return;
        if (vaultWriteOk && isVaultSafeError(table, retry2.error)) return;
        throw new Error(`[Supabase] ${table}: ${retry2.error.message}`);
      }
      if (vaultWriteOk && isVaultSafeError(table, retry.error)) {
        return;
      }
      if (await tryResolveFkOrVaultConstraint(table, fallbackRow, retry.error, vaultWriteOk)) {
        return;
      }
      if (
        table === 'package_offers' &&
        (retry.error.code === '23503' || String(retry.error.message || '').toLowerCase().includes('foreign key constraint'))
      ) {
        console.warn('[Supabase] Pacote órfão de organização na fila Outbox ignorado:', row.id, retry.error.message);
        return;
      }
      throw new Error(`[Supabase] ${table}: ${retry.error.message}`);
    }

    // Se a tabela possui RLS restritivo ou ainda não foi migrada no PostgreSQL e o Cloud Vault gravou com sucesso:
    if (vaultWriteOk && isVaultSafeError(table, error)) {
      return;
    }

    if (await tryResolveFkOrVaultConstraint(table, row, error, vaultWriteOk)) {
      return;
    }

    // Se aula falhar por FK de veiculo_id ausente no banco, tenta salvar com veiculo_id = null
    if (
      table === 'lessons' &&
      row.veiculo_id &&
      (error.code === '23503' || error.message?.toLowerCase().includes('foreign key constraint'))
    ) {
      const lessonFallback = { ...row, veiculo_id: null };
      const retryLesson = await supabase.from('lessons').upsert(lessonFallback, { onConflict: 'id' });
      if (!retryLesson.error) {
        return;
      }
      throw new Error(`[Supabase] ${table}: ${retryLesson.error.message}`);
    }

    // Pacotes antigos podem manter instrutor ou organização removidos.
    // O vínculo de instrutor é opcional; e se a organização não existir mais na nuvem, destrava a Outbox.
    if (
      table === 'package_offers' &&
      (error.code === '23503' || error.message?.toLowerCase().includes('foreign key constraint'))
    ) {
      if (row.instrutor_id) {
        const packageFallback = { ...row, instrutor_id: null };
        const retryPackage = await supabase.from(table).upsert(packageFallback, { onConflict: 'id' });
        if (!retryPackage.error) return;
        if (
          retryPackage.error.code === '23503' ||
          String(retryPackage.error.message || '').toLowerCase().includes('foreign key constraint')
        ) {
          console.warn('[Supabase] Pacote com organização órfã na Outbox descartado:', row.id, retryPackage.error.message);
          return;
        }
        throw new Error(`[Supabase] ${table}: ${retryPackage.error.message}`);
      }
      console.warn('[Supabase] Pacote com organização órfã na Outbox descartado:', row.id, error.message);
      return;
    }
    throw new Error(`[Supabase] ${table}: ${error.message}`);
  }
}

async function performSupabaseDelete(table: string, id: string): Promise<void> {
  if (!supabase) return;
  let vaultDeleteOk = false;
  if (VAULT_TABLES.has(table)) {
    try {
      await deleteVaultRowsBatch(table, [id]);
      vaultDeleteOk = true;
    } catch (vaultErr) {
      console.warn(`[SupabaseVault] Aviso ao remover do cofre de "${table}":`, vaultErr);
    }
  }
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) {
    if (vaultDeleteOk && isVaultSafeError(table, error)) return;
    if (error.code === '23503' || String(error.message || '').toLowerCase().includes('foreign key constraint')) {
      console.warn(`[Supabase] Remoção de "${table}" bloqueada por FK; mantida apenas no cofre:`, id, error.message);
      return;
    }
    throw new Error(`[Supabase] ${table}: ${error.message}`);
  }
}

async function supabaseSelect<T>(
  table: string,
  mapper: (r: any) => T,
  filters?: Record<string, string>
): Promise<T[]> {
  if (!supabase) return [];
  let q = supabase.from(table).select('*');
  // Não baixa os blobs dos cofres junto com as organizações reais (eram descartados no cliente).
  if (table === 'organizations' && !filters && typeof (q as any).not === 'function') {
    q = (q as any).not('id', 'like', `${VAULT_PREFIX}%`);
  }
  if (filters) {
    for (const [col, val] of Object.entries(filters)) {
      q = q.eq(col, val);
    }
  }
  const [{ data, error }, vaultRows, vaultDeletedIds] = await Promise.all([
    q,
    VAULT_TABLES.has(table) ? readVaultRowsCached(table) : Promise.resolve([]),
    VAULT_TABLES.has(table) ? readVaultDeletedIdsCached(table) : Promise.resolve(new Set<string>()),
  ]);

  if (error && !VAULT_TABLES.has(table)) {
    console.error(`[Supabase] Erro ao ler "${table}":`, error.message);
    throw new Error(`[Supabase] ${table}: ${error.message}`);
  }

  const nativeRows = (data || []).filter((r: any) => {
    if (table === 'organizations') {
      return !String(r.id || '').startsWith(VAULT_PREFIX) && r.nome !== '__AGD_CLOUD_VAULT__';
    }
    // Descarta registros cujo ID foi marcado como deletado no cofre definitivo
    if (vaultDeletedIds.has(String(r.id))) {
      return false;
    }
    return true;
  });

  if (!VAULT_TABLES.has(table)) {
    return overlayPendingRows(table, nativeRows, filters).map(mapper);
  }

  const mergedMap = new Map<string, any>();
  for (const r of nativeRows) {
    if (r && r.id && !vaultDeletedIds.has(String(r.id))) mergedMap.set(String(r.id), r);
  }
  for (const vr of vaultRows) {
    if (vr && vr.id && !vaultDeletedIds.has(String(vr.id))) {
      if (filters) {
        let match = true;
        for (const [col, val] of Object.entries(filters)) {
          if (String(vr[col] ?? '') !== String(val)) {
            match = false;
            break;
          }
        }
        if (!match) continue;
      }
      const existing = mergedMap.get(String(vr.id)) || {};
      const nativeTime = existing.atualizado_em || existing.timestamp || '';
      const vaultTime = vr.atualizado_em || vr.timestamp || '';
      mergedMap.set(String(vr.id), nativeTime > vaultTime ? { ...vr, ...existing } : { ...existing, ...vr });
    }
  }

  return overlayPendingRows(table, Array.from(mergedMap.values()), filters).map(mapper);
}

// ─── API pública do adaptador ────────────────────────────────────────────────

/**
 * Adaptador Supabase — mesma interface do `db` em storage.ts.
 * Use junto com a camada localStorage como dual-write durante a transição.
 */
export const supabaseAdapter = {
  async flushPendingWrites(): Promise<{ flushed: number; failed: number; errors: string[] }> {
    const priority = (table: string) =>
      table === 'organizations'
        ? 0
        : table === 'users'
          ? 1
          : table === 'vehicles' || table === 'students' || table === 'package_offers'
            ? 2
            : table === 'lessons' || table === 'accounts_receivable'
              ? 4
              : table === 'payment_records'
                ? 5
                : 3;
    const snapshot = getPendingWrites().sort((a, b) => priority(a.table) - priority(b.table));
    let flushed = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const entry of snapshot) {
      try {
        await sendPendingWrite(entry);
        flushed++;
      } catch (err: any) {
        const msg = err instanceof Error ? err.message : String(err);
        // Logs de auditoria e itens órfãos de veículos/pacotes (FK 23503) não devem travar a fila
        if (
          (entry.table === 'audit_logs' || entry.table === 'vehicles' || entry.table === 'package_offers') &&
          (msg.includes('23503') || msg.toLowerCase().includes('foreign key constraint'))
        ) {
          console.warn('[CloudOutbox] Descartando registro órfão:', entry.key, msg);
          acknowledgeCloudWrite(entry);
          continue;
        }
        failed++;
        errors.push(`${entry.table}: ${msg}`);
      }
    }

    return { flushed, failed, errors };
  },
  getOutboxDiagnostics(): {
    total: number;
    byTable: Record<string, number>;
    items: PendingWrite[];
  } {
    const items = getPendingWrites();
    const byTable: Record<string, number> = {};
    for (const item of items) {
      byTable[item.table] = (byTable[item.table] || 0) + 1;
    }
    return { total: items.length, byTable, items };
  },
  discardOutboxEntriesForTable(table: string): number {
    const items = getPendingWrites();
    const toDiscard = items.filter((item) => item.table === table);
    for (const item of toDiscard) {
      acknowledgeCloudWrite(item);
    }
    return toDiscard.length;
  },
  async validateSingleTable(
    tableName: string,
    expectedColumns: string[] = []
  ): Promise<{
    ok: boolean;
    rlsProtected: boolean;
    missingTable: boolean;
    latencyMs: number;
    remoteCount: number | null;
    missingColumns: string[];
    outboxPendingCount: number;
    message: string;
  }> {
    const outboxPendingCount = getPendingWrites().filter((p) => p.table === tableName).length;
    if (!supabase) {
      return {
        ok: false,
        rlsProtected: false,
        missingTable: false,
        latencyMs: 0,
        remoteCount: null,
        missingColumns: [],
        outboxPendingCount,
        message: 'Supabase não configurado nas variáveis de ambiente.'
      };
    }

    const start = performance.now();
    try {
      const { count, error, status } = await supabase
        .from(tableName)
        .select('*', { count: 'exact' })
        .limit(0);
      const latencyMs = Math.round(performance.now() - start);

      if (error) {
        const rawMsg = error.message || error.details || error.hint || error.code || `HTTP ${status || 'erro'}`;
        const lower = rawMsg.toLowerCase();
        const missingTable =
          status === 404 ||
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          lower.includes('could not find the table') ||
          lower.includes('does not exist');
        const rlsProtected =
          !missingTable &&
          (status === 401 ||
            status === 403 ||
            error.code === '42501' ||
            lower.includes('row-level security') ||
            lower.includes('permission denied') ||
            lower.includes('jwt'));
        return {
          ok: false,
          rlsProtected,
          missingTable,
          latencyMs,
          remoteCount: null,
          missingColumns: [],
          outboxPendingCount,
          message: rlsProtected
            ? `Política RLS ativa: ${rawMsg}`
            : missingTable
            ? `Tabela ausente no Supabase (${error.code || status}).`
            : `[${error.code || status || 'ERR'}] ${rawMsg}`
        };
      }

      const missingColumns: string[] = [];
      if (expectedColumns.length > 0) {
        const colProbe = await supabase.from(tableName).select(expectedColumns.join(',')).limit(1);
        if (colProbe.error) {
          for (const col of expectedColumns) {
            const singleProbe = await supabase.from(tableName).select(col).limit(1);
            if (singleProbe.error) {
              missingColumns.push(col);
            }
          }
        }
      }

      return {
        ok: true,
        rlsProtected: false,
        missingTable: false,
        latencyMs,
        remoteCount: typeof count === 'number' ? count : 0,
        missingColumns,
        outboxPendingCount,
        message:
          missingColumns.length > 0
            ? `Tabela conectada com fallback ativo. Coluna(s) opcional(is) ausente(s) no PostgreSQL: ${missingColumns.join(', ')}`
            : outboxPendingCount > 0
            ? `Tabela conectada, porém há ${outboxPendingCount} pendência(s) na fila Outbox local.`
            : 'Tabela e colunas validadas com sucesso'
      };
    } catch (err: any) {
      return {
        ok: false,
        rlsProtected: false,
        missingTable: false,
        latencyMs: Math.round(performance.now() - start),
        remoteCount: null,
        missingColumns: [],
        outboxPendingCount,
        message: err?.message || 'Erro de rede ao consultar tabela'
      };
    }
  },
  get enabled(): boolean {
    return isSupabaseEnabled();
  },

  // Organizações
  async getOrganizations(): Promise<Organization[]> {
    return supabaseSelect('organizations', rowToOrg);
  },
  async getOrganization(orgId: string): Promise<Organization | undefined> {
    if (orgId.startsWith(VAULT_PREFIX)) return undefined;
    const list = await supabaseSelect('organizations', rowToOrg, { id: orgId });
    return list[0];
  },
  async saveOrganization(org: Organization): Promise<void> {
    const row = orgToRow(org);
    try {
      await supabaseUpsert('organizations', row);
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (supabase && (msg.includes('row-level security') || msg.includes('42501') || msg.includes('permission denied'))) {
        const { error: insertErr } = await supabase.from('organizations').insert(row);
        if (!insertErr) return;
      }
      throw err;
    }
  },
  async deleteOrganization(orgId: string): Promise<void> {
    await supabaseDelete('organizations', orgId);
  },

  // Usuários
  async getUsers(orgId?: string): Promise<User[]> {
    if (supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        const { data, error } = await supabase.rpc('get_public_instructors');
        if (!error && Array.isArray(data)) {
          const rows = orgId ? data.filter((r: any) => r.organizacao_id === orgId) : data;
          return rows.map((r: any) =>
            rowToUser({
              ...r,
              email: '',
              telefone: '',
              cpf_ultimos4: '',
              cpf_fingerprint: '',
              two_factor_ativo: false,
            })
          );
        }
      }
    }
    return supabaseSelect('users', rowToUser, orgId ? { organizacao_id: orgId } : undefined);
  },
  async getUserByEmail(email: string): Promise<User | undefined> {
    if (!supabase) return undefined;
    const { data } = await supabase.from('users').select('*').eq('email', email.toLowerCase()).limit(1);
    return data?.[0] ? rowToUser(data[0]) : undefined;
  },
  async saveUser(user: User): Promise<void> {
    const row = userToRow(user);
    try {
      await supabaseUpsert('users', row);
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      // Em auto-cadastro sob RLS, INSERT puro atende users_self_onboarding_policy quando UPSERT exige UPDATE
      if (supabase && (msg.includes('row-level security') || msg.includes('42501') || msg.includes('permission denied'))) {
        const { error: insertErr } = await supabase.from('users').insert(row);
        if (!insertErr) return;
      }
      throw err;
    }
  },

  // Alunos
  async getStudents(orgId?: string): Promise<Student[]> {
    return supabaseSelect('students', rowToStudent, orgId ? { organizacao_id: orgId } : undefined);
  },
  async getStudentById(studentId: string): Promise<Student | undefined> {
    const list = await supabaseSelect('students', rowToStudent, { id: studentId });
    return list[0];
  },
  async getStudentByCPFFingerprint(cpfFingerprint: string): Promise<Student | undefined> {
    const list = await supabaseSelect('students', rowToStudent, { cpf_fingerprint: cpfFingerprint });
    return list[0];
  },
  async saveStudent(student: Student): Promise<void> {
    await supabaseUpsert('students', studentToRow(student));
  },

  // Veículos
  async getVehicles(orgId?: string): Promise<Vehicle[]> {
    return supabaseSelect('vehicles', rowToVehicle, orgId ? { organizacao_id: orgId } : undefined);
  },
  async saveVehicle(vehicle: Vehicle): Promise<void> {
    await supabaseUpsert('vehicles', vehicleToRow(vehicle));
  },
  async saveVehiclesBatch(vehicles: Vehicle[]): Promise<void> {
    if (!supabase || vehicles.length === 0) return;
    let lastErr: unknown = null;
    for (const vehicle of vehicles) {
      try {
        await supabaseUpsert('vehicles', vehicleToRow(vehicle));
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr) throw lastErr;
  },
  async deleteVehicle(id: string): Promise<void> {
    await supabaseDelete('vehicles', id);
  },
  async deleteVehiclesBatch(ids: string[]): Promise<void> {
    if (!supabase || ids.length === 0) return;
    for (const id of ids) await supabaseDelete('vehicles', id);
  },
  async getDeletedVehicleIds(): Promise<string[]> {
    const set = await readVaultDeletedIdsCached('vehicles');
    return Array.from(set);
  },

  // Slots de Agenda
  async getSlots(orgId?: string): Promise<AvailableSlot[]> {
    if (!supabase) return [];
    const pageSize = 1000;
    let allRows: any[] = [];
    let from = 0;
    while (true) {
      let q = supabase
        .from('available_slots')
        .select('*')
        .range(from, from + pageSize - 1);
      if (orgId) {
        q = q.eq('organizacao_id', orgId);
      }
      const { data, error } = await q;
      if (error) {
        break;
      }
      if (!data || data.length === 0) break;
      allRows = allRows.concat(data);
      if (data.length < pageSize) break;
      from += pageSize;
      if (from >= 15000) break; // safety cap
    }
    const vaultRows = await readVaultRowsCached('available_slots');
    const mergedMap = new Map<string, any>();
    for (const r of allRows) {
      if (r && r.id) mergedMap.set(String(r.id), r);
    }
    for (const vr of vaultRows) {
      if (vr && vr.id) {
        if (orgId && String(vr.organizacao_id || '') !== orgId) continue;
        mergedMap.set(String(vr.id), { ...(mergedMap.get(String(vr.id)) || {}), ...vr });
      }
    }
    return Array.from(mergedMap.values()).map(rowToSlot);
  },
  async saveSlot(slot: AvailableSlot): Promise<void> {
    await supabaseUpsert('available_slots', slotToRow(slot));
  },
  async saveSlotsBatch(slots: AvailableSlot[]): Promise<void> {
    if (!supabase || slots.length === 0) return;
    const rows = slots.map(slotToRow);
    try {
      await upsertVaultRowsBatch('available_slots', rows);
    } catch (vaultErr) {
      console.warn('[SupabaseVault] Aviso em saveSlotsBatch:', vaultErr);
    }
    const chunkSize = 400;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await supabase.from('available_slots').upsert(chunk, { onConflict: 'id' });
      if (error && error.code !== '42501') {
        console.error('[Supabase] Erro em saveSlotsBatch:', error.message);
      }
    }
  },
  async deleteSlot(id: string): Promise<void> {
    await supabaseDelete('available_slots', id);
  },
  async deleteSlotsBatch(ids: string[]): Promise<void> {
    if (!supabase || ids.length === 0) return;
    try {
      await deleteVaultRowsBatch('available_slots', ids);
    } catch (vaultErr) {
      console.warn('[SupabaseVault] Aviso em deleteSlotsBatch:', vaultErr);
    }
    const chunkSize = 200;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const { error } = await supabase.from('available_slots').delete().in('id', chunk);
      if (error && error.code !== '42501') {
        console.error('[Supabase] Erro em deleteSlotsBatch:', error.message);
      }
    }
  },

  // Aulas
  async getLessons(orgId?: string): Promise<Lesson[]> {
    return supabaseSelect('lessons', rowToLesson, orgId ? { organizacao_id: orgId } : undefined);
  },
  async getLessonsByStudent(studentId: string): Promise<Lesson[]> {
    return supabaseSelect('lessons', rowToLesson, { aluno_id: studentId });
  },
  async saveLesson(lesson: Lesson): Promise<void> {
    await supabaseUpsert('lessons', lessonToRow(lesson));
  },

  // Contas a Receber
  async getAccountsReceivable(orgId?: string): Promise<AccountReceivable[]> {
    return supabaseSelect('accounts_receivable', rowToAccount, orgId ? { organizacao_id: orgId } : undefined);
  },
  async saveAccountReceivable(account: AccountReceivable): Promise<void> {
    await supabaseUpsert('accounts_receivable', accountToRow(account));
  },
  async deleteAccountReceivable(id: string): Promise<void> {
    await supabaseDelete('accounts_receivable', id);
  },

  // Pagamentos
  async getPayments(orgId?: string): Promise<PaymentRecord[]> {
    return supabaseSelect('payment_records', rowToPayment, orgId ? { organizacao_id: orgId } : undefined);
  },
  async confirmPayment(payment: PaymentRecord): Promise<AccountReceivable | null> {
    if (!isSupabaseEnabled()) return null;
    const { data, error } = await supabase.rpc('record_agd_payment', { p_payment: paymentToRow(payment) });
    if (error) throw new Error(error.message || 'Não foi possível confirmar o recebimento no servidor.');
    if (!data) throw new Error('O servidor não retornou a cobrança atualizada.');
    return rowToAccount(data);
  },

  async savePayment(payment: PaymentRecord): Promise<void> {
    await supabaseUpsert('payment_records', paymentToRow(payment));
  },

  // Despesas
  async getExpenses(orgId?: string): Promise<Expense[]> {
    return supabaseSelect('expenses', rowToExpense, orgId ? { organizacao_id: orgId } : undefined);
  },
  async saveExpense(expense: Expense): Promise<void> {
    await supabaseUpsert('expenses', expenseToRow(expense));
  },
  async deleteExpense(id: string): Promise<void> {
    await supabaseDelete('expenses', id);
  },

  // Investimentos
  async getInvestments(orgId?: string): Promise<Investment[]> {
    return supabaseSelect('investments', rowToInvestment, orgId ? { organizacao_id: orgId } : undefined);
  },
  async saveInvestment(investment: Investment): Promise<void> {
    await supabaseUpsert('investments', investmentToRow(investment));
  },
  async deleteInvestment(id: string): Promise<void> {
    await supabaseDelete('investments', id);
  },

  // Pacotes
  async getPackages(orgId?: string): Promise<PackageOffer[]> {
    return supabaseSelect('package_offers', rowToPackage, orgId ? { organizacao_id: orgId } : undefined);
  },
  async savePackage(pkg: PackageOffer): Promise<void> {
    await supabaseUpsert('package_offers', packageToRow(pkg));
  },
  async savePackagesBatch(pkgs: PackageOffer[]): Promise<void> {
    if (!supabase || pkgs.length === 0) return;
    let lastErr: unknown = null;
    for (const pkg of pkgs) {
      try {
        await supabaseUpsert('package_offers', packageToRow(pkg));
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr) throw lastErr;
  },
  async deletePackage(id: string): Promise<void> {
    await supabaseDelete('package_offers', id);
  },
  async deletePackagesBatch(ids: string[]): Promise<void> {
    if (!supabase || ids.length === 0) return;
    for (const id of ids) await supabaseDelete('package_offers', id);
  },

  // Audit Logs
  async getAuditLogs(orgId: string): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { organizacao_id: orgId });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getNotificationAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'StudentNotification' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getLessonAttendanceReceiptAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'LessonAttendanceReceipt' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getCoverageAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'InstructorCoverage' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getStudentLeadAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'StudentLeadRequest' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getPackageMetaAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'PackageOfferMeta' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getStudentMetaAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'StudentFichaMeta' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getDataCheckpointAuditLogs(): Promise<AuditLog[]> {
    return supabaseSelect('audit_logs', rowToAudit, { entidade: 'DataCheckpoint' });
  },
  async getSaaSPlanAuditLogs(): Promise<AuditLog[]> {
    return supabaseSelect('audit_logs', rowToAudit, { entidade: 'SaaSPlanDefinition' });
  },
  async getPlatformReportAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'PlatformReport' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getInstructorReviewAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'InstructorReview' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 1000);
  },
  async getSiteTestimonialAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'SiteTestimonial' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async getSignatureMetaAuditLogs(): Promise<AuditLog[]> {
    const list = await supabaseSelect('audit_logs', rowToAudit, { entidade: 'InstructorSignatureMeta' });
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')).slice(0, 500);
  },
  async addAuditLog(log: AuditLog): Promise<void> {
    await supabaseUpsert('audit_logs', auditToRow(log));
  },

  // WhatsApp Logs
  async getWhatsAppLogs(orgId: string): Promise<WhatsAppReminderLog[]> {
    const list = await supabaseSelect(
      'whatsapp_logs',
      (r: any): WhatsAppReminderLog => ({
        id: r.id,
        organizacaoId: r.organizacao_id,
        alunoId: r.aluno_id,
        alunoNome: r.aluno_nome,
        telefone: r.telefone,
        valorCentavos: r.valor_centavos,
        dataVencimento: r.data_vencimento,
        mensagem: r.mensagem,
        enviadoEm: r.enviado_em,
        status: r.status,
      }),
      { organizacao_id: orgId }
    );
    return list.sort((a, b) => (b.enviadoEm || '').localeCompare(a.enviadoEm || ''));
  },
  async logWhatsApp(log: WhatsAppReminderLog): Promise<void> {
    await supabaseUpsert('whatsapp_logs', whatsappToRow(log));
  },

  // Student Transfers
  async saveTransfer(transfer: StudentTransferHistory): Promise<void> {
    await supabaseUpsert('student_transfers', {
      id: transfer.id,
      organizacao_id: transfer.organizacaoId,
      aluno_id: transfer.alunoId,
      aluno_nome: transfer.alunoNome,
      aluno_cpf_mascarado: transfer.alunoCpfMascarado,
      instrutor_anterior_id: transfer.instrutorAnteriorId,
      instrutor_anterior_nome: transfer.instrutorAnteriorNome,
      instrutor_novo_id: transfer.instrutorNovoId,
      instrutor_novo_nome: transfer.instrutorNovoNome,
      motivo: transfer.motivo,
      aulas_cumpridas_ate_transferencia: transfer.aulasCumpridasAteTransferencia,
      data_transferencia: transfer.dataTransferencia,
      autor_id: transfer.autorId,
      autor_nome: transfer.autorNome,
    });
  },

  // Cupons de Desconto (PLATAFORMA e ALUNO)
  async getCoupons(): Promise<DiscountCoupon[]> {
    return supabaseSelect('discount_coupons', rowToCoupon);
  },
  async saveCoupon(coupon: DiscountCoupon): Promise<void> {
    await supabaseUpsert('discount_coupons', couponToRow(coupon));
  },
  async deleteCoupon(id: string): Promise<void> {
    await supabaseDelete('discount_coupons', id);
  },
  async getCouponRedemptions(): Promise<CouponRedemption[]> {
    return supabaseSelect('coupon_redemptions', rowToRedemption);
  },
  async saveCouponRedemption(redemption: CouponRedemption): Promise<void> {
    await supabaseUpsert('coupon_redemptions', redemptionToRow(redemption));
  },

  // Check-in de Aulas & Telemetria GPS
  async getLessonCheckins(orgId?: string): Promise<LessonCheckinRecord[]> {
    return supabaseSelect('lesson_checkins', rowToCheckin, orgId ? { organizacao_id: orgId } : undefined);
  },
  async saveLessonCheckin(checkin: LessonCheckinRecord): Promise<void> {
    await supabaseUpsert('lesson_checkins', checkinToRow(checkin));
  },

  // Limpeza total de dados para ambiente de produção
  async wipeAllData(options?: { keepMasterAdmin?: boolean }): Promise<void> {
    if (!supabase) return;
    try {
      // Remove todos os vaults de sincronização
      const vaultIds = Array.from(VAULT_TABLES).map((t) => `${VAULT_PREFIX}${t}`);
      await supabase.from('organizations').delete().in('id', vaultIds);

      // Ordem reversa de integridade referencial:
      await supabase.from('coupon_redemptions').delete().neq('id', '___none___');
      await supabase.from('discount_coupons').delete().neq('id', '___none___');
      await supabase.from('whatsapp_logs').delete().neq('id', '___none___');
      await supabase.from('student_transfers').delete().neq('id', '___none___');
      await supabase.from('audit_logs').delete().neq('id', '___none___');
      await supabase.from('payment_records').delete().neq('id', '___none___');
      await supabase.from('accounts_receivable').delete().neq('id', '___none___');
      await supabase.from('lessons').delete().neq('id', '___none___');
      await supabase.from('available_slots').delete().neq('id', '___none___');
      await supabase.from('package_offers').delete().neq('id', '___none___');
      await supabase.from('investments').delete().neq('id', '___none___');
      await supabase.from('expenses').delete().neq('id', '___none___');
      await supabase.from('vehicles').delete().neq('id', '___none___');
      await supabase.from('students').delete().neq('id', '___none___');

      if (!options?.keepMasterAdmin) {
        await supabase.from('users').delete().neq('id', '___none___');
        await supabase.from('organizations').delete().neq('id', '___none___');
      } else {
        await supabase.from('users').delete().neq('email', 'cassiordcosta@gmail.com');
      }
    } catch (e) {
      console.error('[Supabase] Erro ao limpar tabelas no Supabase:', e);
    }
  },

  // Administração Pessoal, Patrimonial & IRPF 2026
  async getPersonalIncomes(userId?: string): Promise<PersonalIncome[]> {
    return supabaseSelect(
      'personal_incomes',
      (r: any): PersonalIncome => ({
        id: r.id,
        organizacaoId: r.organizacao_id,
        usuarioId: r.usuario_id,
        titulo: r.titulo,
        categoria: r.categoria,
        classificacaoIrpf: r.classificacao_irpf || 'TRIBUTAVEL',
        origemNome: r.origem_nome || undefined,
        origemCpfCnpj: r.origem_cpf_cnpj || undefined,
        valorCentavos: Number(r.valor_centavos || 0),
        dataRecebimento: r.data_recebimento,
        recorrente: Boolean(r.recorrente),
        observacoes: r.observacoes || undefined,
        criadoEm: r.criado_em,
        atualizadoEm: r.atualizado_em,
      }),
      userId ? { usuario_id: userId } : undefined
    );
  },
  async savePersonalIncome(inc: PersonalIncome): Promise<void> {
    await supabaseUpsert('personal_incomes', {
      id: inc.id,
      organizacao_id: inc.organizacaoId,
      usuario_id: inc.usuarioId,
      titulo: inc.titulo,
      categoria: inc.categoria,
      classificacao_irpf: inc.classificacaoIrpf,
      origem_nome: inc.origemNome || null,
      origem_cpf_cnpj: inc.origemCpfCnpj || null,
      valor_centavos: Math.round(Number(inc.valorCentavos) || 0),
      data_recebimento: inc.dataRecebimento,
      recorrente: Boolean(inc.recorrente),
      observacoes: inc.observacoes || null,
      criado_em: inc.criadoEm || new Date().toISOString(),
      atualizado_em: inc.atualizadoEm || new Date().toISOString(),
    });
  },
  async deletePersonalIncome(id: string): Promise<void> {
    await supabaseDelete('personal_incomes', id);
  },

  async getPersonalExpenses(userId?: string): Promise<PersonalExpense[]> {
    return supabaseSelect(
      'personal_expenses',
      (r: any): PersonalExpense => ({
        id: r.id,
        organizacaoId: r.organizacao_id,
        usuarioId: r.usuario_id,
        descricao: r.descricao,
        categoria: r.categoria,
        natureza: r.natureza || 'VARIAVEL',
        dedutivelIrpf: r.dedutivel_irpf || 'NAO_DEDUTIVEL',
        beneficiarioNome: r.beneficiario_nome || undefined,
        beneficiarioCpfCnpj: r.beneficiario_cpf_cnpj || undefined,
        dependenteCpf: r.dependente_cpf || undefined,
        valorCentavos: Number(r.valor_centavos || 0),
        dataVencimento: r.data_vencimento,
        dataPagamento: r.data_pagamento || undefined,
        status: r.status || 'PAGA',
        formaPagamento: r.forma_pagamento || 'PIX',
        recorrente: Boolean(r.recorrente),
        observacoes: r.observacoes || undefined,
        criadoEm: r.criado_em,
        atualizadoEm: r.atualizado_em,
      }),
      userId ? { usuario_id: userId } : undefined
    );
  },
  async savePersonalExpense(exp: PersonalExpense): Promise<void> {
    await supabaseUpsert('personal_expenses', {
      id: exp.id,
      organizacao_id: exp.organizacaoId,
      usuario_id: exp.usuarioId,
      descricao: exp.descricao,
      categoria: exp.categoria,
      natureza: exp.natureza,
      dedutivel_irpf: exp.dedutivelIrpf,
      beneficiario_nome: exp.beneficiarioNome || null,
      beneficiario_cpf_cnpj: exp.beneficiarioCpfCnpj || null,
      dependente_cpf: exp.dependenteCpf || null,
      valor_centavos: Math.round(Number(exp.valorCentavos) || 0),
      data_vencimento: exp.dataVencimento,
      data_pagamento: exp.dataPagamento || null,
      status: exp.status,
      forma_pagamento: exp.formaPagamento || 'PIX',
      recorrente: Boolean(exp.recorrente),
      observacoes: exp.observacoes || null,
      criado_em: exp.criadoEm || new Date().toISOString(),
      atualizado_em: exp.atualizadoEm || new Date().toISOString(),
    });
  },
  async deletePersonalExpense(id: string): Promise<void> {
    await supabaseDelete('personal_expenses', id);
  },

  async getPersonalAssets(userId?: string): Promise<PersonalPortfolioAsset[]> {
    return supabaseSelect(
      'personal_portfolio_assets',
      (r: any): PersonalPortfolioAsset => ({
        id: r.id,
        organizacaoId: r.organizacao_id,
        usuarioId: r.usuario_id,
        nome: r.nome,
        classe: r.classe || 'RESERVA_LIQUIDEZ',
        horizonte: r.horizonte || 'LONGO_PRAZO',
        instituicaoNome: r.instituicao_nome || undefined,
        instituicaoCnpj: r.instituicao_cnpj || undefined,
        codigoAtivo: r.codigo_ativo || undefined,
        grupoRfb: r.grupo_rfb || '04',
        codigoRfb: r.codigo_rfb || '02',
        custoAquisicaoCentavos: Number(r.custo_aquisicao_centavos || 0),
        saldo3112AnteriorCentavos: Number(r.saldo_31_12_anterior_centavos || 0),
        valorAtualCentavos: Number(r.valor_atual_centavos || 0),
        aporteMensalPlanejadoCentavos: Number(r.aporte_mensal_planejado_centavos || 0),
        taxaAnualEstimada: r.taxa_anual_estimada !== undefined ? Number(r.taxa_anual_estimada) : 11,
        proventosAnoCentavos: Number(r.proventos_ano_centavos || 0),
        vendasAnoCentavos: Number(r.vendas_ano_centavos || 0),
        vendasMesAcima20k: Boolean(r.vendas_mes_acima_20k),
        observacoes: r.observacoes || undefined,
        criadoEm: r.criado_em,
        atualizadoEm: r.atualizado_em,
      }),
      userId ? { usuario_id: userId } : undefined
    );
  },
  async savePersonalAsset(asset: PersonalPortfolioAsset): Promise<void> {
    await supabaseUpsert('personal_portfolio_assets', {
      id: asset.id,
      organizacao_id: asset.organizacaoId,
      usuario_id: asset.usuarioId,
      nome: asset.nome,
      classe: asset.classe,
      horizonte: asset.horizonte,
      instituicao_nome: asset.instituicaoNome || null,
      instituicao_cnpj: asset.instituicaoCnpj || null,
      codigo_ativo: asset.codigoAtivo || null,
      grupo_rfb: asset.grupoRfb || '04',
      codigo_rfb: asset.codigoRfb || '02',
      custo_aquisicao_centavos: Math.round(Number(asset.custoAquisicaoCentavos) || 0),
      saldo_31_12_anterior_centavos: Math.round(Number(asset.saldo3112AnteriorCentavos) || 0),
      valor_atual_centavos: Math.round(Number(asset.valorAtualCentavos) || 0),
      aporte_mensal_planejado_centavos: Math.round(Number(asset.aporteMensalPlanejadoCentavos) || 0),
      taxa_anual_estimada: Number(asset.taxaAnualEstimada ?? 11),
      proventos_ano_centavos: Math.round(Number(asset.proventosAnoCentavos) || 0),
      vendas_ano_centavos: Math.round(Number(asset.vendasAnoCentavos) || 0),
      vendas_mes_acima_20k: Boolean(asset.vendasMesAcima20k),
      observacoes: asset.observacoes || null,
      criado_em: asset.criadoEm || new Date().toISOString(),
      atualizado_em: asset.atualizadoEm || new Date().toISOString(),
    });
  },
  async deletePersonalAsset(id: string): Promise<void> {
    await supabaseDelete('personal_portfolio_assets', id);
  },

  async getPersonalTaxProfiles(userId?: string): Promise<PersonalTaxProfile[]> {
    return supabaseSelect(
      'personal_tax_profiles',
      (r: any): PersonalTaxProfile => ({
        id: r.id,
        organizacaoId: r.organizacao_id,
        usuarioId: r.usuario_id,
        anoCalendario: Number(r.ano_calendario || 2026),
        dependentes: Array.isArray(r.dependentes) ? r.dependentes : [],
        inssAutonomoPagoAnoCentavos: Number(r.inss_autonomo_pago_ano_centavos || 0),
        aliquotaInssSugerida: Number(r.aliquota_inss_sugerida ?? 11),
        percentualMetaInvestimento: Number(r.percentual_meta_investimento ?? 20),
        possuiGanhoCapitalBens: Boolean(r.possui_ganho_capital_bens),
        possuiAtividadeRural: Boolean(r.possui_atividade_rural),
        registroDetran: r.registro_detran || undefined,
        categoriasCnhHabilitadas: r.categorias_cnh_habilitadas || 'B',
        observacoesContador: r.observacoes_contador || undefined,
        atualizadoEm: r.atualizado_em,
      }),
      userId ? { usuario_id: userId } : undefined
    );
  },
  async savePersonalTaxProfile(profile: PersonalTaxProfile): Promise<void> {
    await supabaseUpsert('personal_tax_profiles', {
      id: profile.id,
      organizacao_id: profile.organizacaoId,
      usuario_id: profile.usuarioId,
      ano_calendario: profile.anoCalendario || 2026,
      dependentes: Array.isArray(profile.dependentes) ? profile.dependentes : [],
      inss_autonomo_pago_ano_centavos: Math.round(Number(profile.inssAutonomoPagoAnoCentavos) || 0),
      aliquota_inss_sugerida: Number(profile.aliquotaInssSugerida ?? 11),
      percentual_meta_investimento: Number(profile.percentualMetaInvestimento ?? 20),
      possui_ganho_capital_bens: Boolean(profile.possuiGanhoCapitalBens),
      possui_atividade_rural: Boolean(profile.possuiAtividadeRural),
      registro_detran: profile.registroDetran || null,
      categorias_cnh_habilitadas: profile.categoriasCnhHabilitadas || 'B',
      observacoes_contador: profile.observacoesContador || null,
      atualizado_em: profile.atualizadoEm || new Date().toISOString(),
    });
  },
};

export default supabaseAdapter;

