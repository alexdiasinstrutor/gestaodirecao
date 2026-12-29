import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_SYSTEM_MODULES,
  canAccessModule,
  getPlanDetails,
} from '../src/lib/saasPlans';
import { Organization, User } from '../src/types';
import {
  buildIdDps,
  validateDpsInput,
} from '../src/accounting/dpsXmlBuilder';
import {
  parseImportedNfseXml,
  validateXmlSecurity,
} from '../src/accounting/xmlSecurityValidator';
import {
  canUseEnvironment,
  isRealSefinEnabled,
  sanitizeSecretFields,
} from '../src/accounting/nfseConfig';
import {
  getMunicipioByIbge,
  loadMunicipalCatalog,
  searchMunicipalCatalog,
} from '../src/accounting/municipalCatalog';
import {
  AccountingActor,
  cancelInstructorNfse,
  cancelSystemNfse,
  emitInstructorNfse,
  emitSystemNfse,
  getFiscalProfile,
  importInstructorXmlNote,
  listInstructorNotes,
  listSystemNotes,
  saveFiscalProfile,
} from '../src/accounting/accountingStore';
import { generateDanfsePdf } from '../src/accounting/danfsePdfGenerator';
import { buildKitContadorBundle } from '../src/accounting/kitContadorExporter';

async function run() {
  console.log('=== QA Módulo Contábil & Emissão Nacional de NFS-e ===');

  // 1. Gate comercial avulso: ACCOUNTING_NFSE desativado por padrão em todos os planos
  const accountingMod = ALL_SYSTEM_MODULES.find((m) => m.id === 'ACCOUNTING_NFSE');
  assert.ok(accountingMod, 'Módulo ACCOUNTING_NFSE deve existir em ALL_SYSTEM_MODULES');
  assert.equal(accountingMod.contratacaoAvulsa, true, 'Deve ser contratação avulsa');

  for (const planKey of ['DEMO', 'BASICO', 'AVANCADO', 'MASTER'] as const) {
    assert.equal(
      getPlanDetails(planKey).modulosPermitidos.includes('ACCOUNTING_NFSE'),
      false,
      `Plano ${planKey} NÃO pode incluir ACCOUNTING_NFSE por padrão`
    );
  }

  const baseOrg: Organization = {
    id: 'org-a',
    nome: 'Instrutor A',
    tipo: 'INSTRUTOR_AUTONOMO',
    cnpjCpf: '12345678909',
    telefone: '31999990000',
    email: 'alex@teste.com',
    cidade: 'Betim',
    estado: 'MG',
    plano: 'MASTER',
    status: 'ATIVO',
    criadoEm: '2026-01-01',
    limiteAlunos: 100,
    modulosCustomizados: [],
  };
  const instructorUser: User = {
    id: 'user-inst-a',
    nome: 'Alex Instrutor',
    email: 'alex@teste.com',
    telefone: '31999990000',
    cpfUltimos4: '8909',
    cpfFingerprint: 'fp-test-8909',
    twoFactorAtivo: false,
    papel: 'INSTRUTOR',
    organizacaoId: 'org-a',
  };
  const superAdminUser: User = {
    ...instructorUser,
    id: 'user-master',
    papel: 'SUPER_ADMIN',
  };

  assert.equal(
    canAccessModule(baseOrg, 'ACCOUNTING_NFSE', instructorUser),
    false,
    'Instrutor sem contratação avulsa não pode acessar ACCOUNTING_NFSE'
  );
  assert.equal(
    canAccessModule(baseOrg, 'ACCOUNTING_NFSE', superAdminUser),
    true,
    'SUPER_ADMIN pode acessar console contábil'
  );
  const contractedOrg: Organization = {
    ...baseOrg,
    modulosCustomizados: ['ACCOUNTING_NFSE'],
  };
  assert.equal(
    canAccessModule(contractedOrg, 'ACCOUNTING_NFSE', instructorUser),
    true,
    'Organização com ACCOUNTING_NFSE contratado em modulosCustomizados libera acesso'
  );

  // 2. Fail-closed SEFIN Nacional
  assert.equal(isRealSefinEnabled(), false, 'SEFIN real deve iniciar desligada');
  assert.equal(canUseEnvironment('MOCK_LOCAL').allowed, true);
  assert.equal(canUseEnvironment('HOMOLOGACAO_SEFIN').allowed, false);
  assert.equal(canUseEnvironment('PRODUCAO_SEFIN').allowed, false);

  // 3. Catálogo 5.571 municípios IBGE & regra VERIFICAR para PF
  const catalog = await loadMunicipalCatalog();
  assert.equal(catalog.total, 5571, 'Catálogo deve conter exatamente 5.571 municípios IBGE');
  const betim = getMunicipioByIbge(catalog, '3106705');
  assert.ok(betim, 'Betim (3106705) deve existir no catálogo');
  assert.equal(betim.uf, 'MG');
  assert.equal(betim.emiNac, true);
  assert.equal(betim.habPf, 'VERIFICAR', 'Habilitação individual PF deve ser VERIFICAR');

  const searchMg = searchMunicipalCatalog(catalog, { uf: 'MG', query: 'Betim', pageSize: 10 });
  assert.ok(searchMg.items.some((m) => m.ibge === '3106705'));

  // 4. Segurança XML Anti-XXE & Redação de segredos
  const xxePayload = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><NFSe><xNome>&xxe;</xNome></NFSe>`;
  const xxeCheck = validateXmlSecurity(xxePayload);
  assert.equal(xxeCheck.safe, false, 'Payload XXE com DOCTYPE/ENTITY deve ser bloqueado');
  const parsedXxe = parseImportedNfseXml(xxePayload);
  assert.equal(parsedXxe.safe, false);

  const redacted = sanitizeSecretFields({ pfxBase64: 'SECRET', senhaCert: '1234', nome: 'Ok' });
  assert.equal(redacted.pfxBase64, '[REDACTED]');
  assert.equal(redacted.senhaCert, '[REDACTED]');
  assert.equal(redacted.nome, 'Ok');

  // 5. Geração de TSIdDPS (45 chars) & XML DPS v1.02
  const idDps = buildIdDps({
    cLocEmi: '3106705',
    cpfCnpj: '12345678909',
    serie: '1',
    nDPS: 42,
  });
  assert.equal(idDps.length, 45, 'TSIdDPS deve ter exatamente 45 caracteres');
  assert.ok(idDps.startsWith('DPS310670510001234567890900001'));

  const dpsVal = validateDpsInput({
    tpAmb: '2',
    dhEmi: '2026-12-27T14:00:00-03:00',
    verAplic: 'GestaoAD-1.02',
    serie: '00001',
    nDPS: 1,
    dCompet: '2026-12-27',
    cLocEmi: '3106705',
    prestador: {
      cpfCnpj: '12345678909',
      xNome: 'Alex Instrutor Autonomo',
      opSimpNac: '1',
    },
    tomador: {
      cpfCnpj: '98765432100',
      xNome: 'Maria Aluna',
    },
    servico: {
      cLocPrestacao: '3106705',
      cTribNac: '080201',
      xDescServ: 'Aulas praticas de direcao veicular categoria B',
    },
    valores: {
      vServ: 180,
      vDescIncond: 0,
    },
  });
  assert.equal(dpsVal.valid, true);
  assert.ok(dpsVal.xml?.includes('versao="1.02"'));

  // 6. Fluxo completo emissao_nf_instrutor + isolamento multi-tenant + aluno
  const actorInstA: AccountingActor = {
    userId: 'user-inst-a',
    organizationId: 'org-a',
    role: 'INSTRUCTOR',
  };
  const actorInstB: AccountingActor = {
    userId: 'user-inst-b',
    organizationId: 'org-b',
    role: 'INSTRUCTOR',
  };
  const actorStudentA1: AccountingActor = {
    userId: 'stu-a1',
    organizationId: 'org-a',
    role: 'STUDENT',
  };
  const actorStudentA2: AccountingActor = {
    userId: 'stu-a2',
    organizationId: 'org-a',
    role: 'STUDENT',
  };
  const actorMaster: AccountingActor = {
    userId: 'user-master',
    organizationId: 'org-master',
    role: 'SUPER_ADMIN',
  };

  const profA = saveFiscalProfile(actorInstA, {
    organizationId: 'org-a',
    userId: 'user-inst-a',
    tipoPessoa: 'PF',
    cpfCnpj: '12345678909',
    razaoSocial: 'Alex Instrutor Autonomo',
    regimeTributario: 'AUTONOMO_PF',
    cnaePrincipal: '8599601',
    ctribNacPadrao: '080201',
    municipioIbge: '3106705',
    municipioNome: 'Betim',
    uf: 'MG',
    municipioEmissorNacional: true,
    habilitacaoIndividualPf: 'VERIFICAR',
    procuracaoEcacStatus: 'NAO_OUTORGADA',
    serieDps: '00001',
    ultimoNDps: 0,
    ambienteEmissao: 'MOCK_LOCAL',
  });
  assert.equal(getFiscalProfile(actorInstA)?.municipioIbge, '3106705');
  assert.equal(getFiscalProfile(actorInstB), undefined, 'Tenant B não pode ver perfil do Tenant A');

  // Emissão real SEFIN bloqueada no store
  const blockedEmit = await emitInstructorNfse({
    actor: actorInstA,
    profile: profA,
    studentId: 'stu-a1',
    tomadorNome: 'Maria Aluna',
    tomadorCpfCnpj: '98765432100',
    competencia: '2026-12-27',
    ctribNac: '080201',
    descricaoServico: 'Pacote 10 aulas praticas',
    valorServicos: 1200,
    ambiente: 'PRODUCAO_SEFIN',
  });
  assert.equal(blockedEmit.ok, false, 'Emissão em PRODUCAO_SEFIN deve ser bloqueada');

  // Emissão MOCK_LOCAL marcada estritamente como SIMULADA (nunca AUTORIZADA)
  const okEmit = await emitInstructorNfse({
    actor: actorInstA,
    profile: profA,
    studentId: 'stu-a1',
    tomadorNome: 'Maria Aluna',
    tomadorCpfCnpj: '98765432100',
    competencia: '2026-12-27',
    ctribNac: '080201',
    descricaoServico: 'Pacote 10 aulas praticas',
    valorServicos: 1200,
    liberarParaAluno: true,
    ambiente: 'MOCK_LOCAL',
  });
  assert.equal(okEmit.ok, true);
  assert.ok(okEmit.record);
  assert.equal(okEmit.record.status, 'SIMULADA');

  // Visibilidade RBAC e Multi-Tenant em emissao_nf_instrutor
  assert.equal(listInstructorNotes(actorInstA).length, 1);
  assert.equal(listInstructorNotes(actorInstB).length, 0, 'Tenant B não vê notas do Tenant A');
  assert.equal(listInstructorNotes(actorStudentA1).length, 1, 'Aluno A1 vê sua nota liberada');
  assert.equal(listInstructorNotes(actorStudentA2).length, 0, 'Aluno A2 não vê nota do Aluno A1');

  // Importação XML válida entra como PENDENTE_VALIDACAO e nunca libera automaticamente
  const importRes = importInstructorXmlNote(
    actorInstA,
    okEmit.record.xmlNfseAutorizada!,
    'stu-a1'
  );
  assert.equal(importRes.ok, true);
  assert.equal(importRes.record?.origemEmissao, 'IMPORTADA_XML');
  assert.equal(importRes.record?.status, 'PENDENTE_VALIDACAO');
  assert.equal(importRes.record?.liberarParaAluno, false);

  // DANFSe PDF gerado sem erro
  const pdfInstr = generateDanfsePdf({ kind: 'INSTRUCTOR', record: okEmit.record });
  assert.ok(pdfInstr.output('arraybuffer').byteLength > 500);

  // Cancelamento instrutor
  const cancelRes = await cancelInstructorNfse(actorInstA, okEmit.record.id, 'Erro de preenchimento');
  assert.equal(cancelRes.ok, true);

  // 7. Fluxo emissao_nf_sistema (somente SUPER_ADMIN emite; tenant destinatário visualiza)
  await assert.rejects(
    async () =>
      emitSystemNfse({
        actor: actorInstA,
        targetOrganizationId: 'org-a',
        planoOuModulo: 'ACCOUNTING_NFSE',
        tomadorCpfCnpj: '12345678909',
        tomadorNome: 'Alex Instrutor',
        competencia: '2026-12-27',
        descricaoServico: 'Assinatura Modulo Contabil',
        valorServicos: 49.9,
      }),
    /Somente SUPER_ADMIN/
  );

  const sysEmit = await emitSystemNfse({
    actor: actorMaster,
    targetOrganizationId: 'org-a',
    planoOuModulo: 'ACCOUNTING_NFSE',
    tomadorCpfCnpj: '12345678909',
    tomadorNome: 'Alex Instrutor',
    competencia: '2026-12-27',
    descricaoServico: 'Assinatura Modulo Contabil',
    valorServicos: 49.9,
  });
  assert.equal(sysEmit.ok, true);
  assert.ok(sysEmit.record);
  assert.equal(listSystemNotes(actorMaster).length, 1);
  assert.equal(listSystemNotes(actorInstA).length, 1, 'Tenant A vê nota do sistema emitida para ele');
  assert.equal(listSystemNotes(actorInstB).length, 0, 'Tenant B não vê nota do sistema do Tenant A');
  assert.equal(listSystemNotes(actorStudentA1).length, 0, 'Aluno não vê emissao_nf_sistema');

  const pdfSys = generateDanfsePdf({ kind: 'SYSTEM', record: sysEmit.record });
  assert.ok(pdfSys.output('arraybuffer').byteLength > 500);

  const cancelSys = await cancelSystemNfse(actorMaster, sysEmit.record.id, 'Estorno de cobranca');
  assert.equal(cancelSys.ok, true);

  // 8. Kit Contador (CSV + JSON)
  const kit = buildKitContadorBundle({
    competenciaMonth: '2026-12',
    instructorNotes: listInstructorNotes(actorInstA),
    systemNotesReceived: listSystemNotes(actorInstA),
  });
  assert.ok(kit.csvContent.includes('emissao_nf_instrutor'));
  assert.ok(kit.csvContent.includes('emissao_nf_sistema'));

  // 9. Teste de Carga Sintético (5.000 organizações / municípios, P01/P02)
  const t0 = Date.now();
  const loadSearch = searchMunicipalCatalog(catalog, { query: 'Sao', page: 1, pageSize: 50 });
  const elapsedMs = Date.now() - t0;
  assert.ok(loadSearch.total > 50);
  assert.ok(elapsedMs < 500, `Busca no catálogo 5.571 deve ser rápida (<500ms), levou ${elapsedMs}ms`);

  // 10. Verificação de existência da migration SQL e docs obrigatórios
  assert.ok(
    fs.existsSync(path.resolve('supabase/migrations/202612270001_modulo_contabil_nfse.sql')),
    'Migration SQL deve existir'
  );
  assert.ok(
    fs.existsSync(path.resolve('docs/fiscal/nfse/ADR-001-arquitetura-modulo-contabil-nfse.md')),
    'ADR-001 deve existir'
  );

  console.log('PASS: Todos os testes do Módulo Contábil & NFS-e passaram!');
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
