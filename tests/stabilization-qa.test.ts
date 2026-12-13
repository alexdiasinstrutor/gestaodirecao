import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Mock browser globals for Node test execution
const memStorage = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => memStorage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memStorage.set(k, String(v));
  },
  removeItem: (k: string) => {
    memStorage.delete(k);
  },
  clear: () => {
    memStorage.clear();
  },
  key: (i: number) => Array.from(memStorage.keys())[i] ?? null,
  get length() {
    return memStorage.size;
  },
};

(globalThis as any).window = {
  localStorage: mockLocalStorage,
  location: { origin: 'http://localhost:3000', search: '', hash: '', href: 'http://localhost:3000/' },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  history: { replaceState: () => {} },
};
(globalThis as any).localStorage = mockLocalStorage;
(globalThis as any).CustomEvent = class CustomEvent {
  type: string;
  detail: any;
  constructor(type: string, init?: any) {
    this.type = type;
    this.detail = init?.detail;
  }
};

import { db, initDatabase } from '../src/lib/storage';
import { supabaseAdapter } from '../src/lib/supabaseAdapter';

async function run() {
  initDatabase();

  const org = db.getOrganizations()[0];
  assert.ok(org, 'Organização padrão deve existir');

  const suffix = String(Date.now());
  const instructor = {
    id: `usr_qa_inst_${suffix}`,
    organizacaoId: org.id,
    nome: 'Instrutor QA Estabilização',
    email: `inst.qa.${suffix}@gestaoad.local`,
    papel: 'INSTRUTOR' as const,
    telefone: '(31) 99999-1111',
    cpfUltimos4: '1234',
    cpfFingerprint: `fp_inst_${suffix}`,
    twoFactorAtivo: false,
  };
  db.createUser(instructor);

  const studentA = {
    id: `stu_qa_a_${suffix}`,
    organizacaoId: org.id,
    instrutorId: instructor.id,
    nome: 'Ana QA Teste',
    email: `ana.qa.${suffix}@gestaoad.local`,
    telefone: '(31) 98888-2222',
    cpfMascarado: '***.***.***-11',
    cpfFingerprint: `fp_stu_a_${suffix}`,
    dataNascimento: '1999-01-10',
    idade: 27,
    categoriaCnh: 'B' as const,
    status: 'EM_ANDAMENTO' as const,
    aulasCumpridas: 3,
    totalAulasContratadas: 20,
    habilidades: {
      baliza: 5,
      controleEmbreagem: 5,
      transitoPesado: 5,
      conversoesCruzamentos: 5,
      rodoviaVelocidade: 5,
      sinalizacaoPreferencia: 5,
      posturaDefensiva: 5,
      simuladoExame: 5,
    },
    observacoesInstrutor: '',
    dataCadastro: new Date().toISOString().slice(0, 10),
  };
  db.saveStudent(studentA, instructor.id);

  // 1. Aluno inicia Check-in sem agendamento em Modo Teste -> NÃO pode abater ou criar aula
  const lessonsBeforeTest = db.getLessons(org.id).length;
  const testStart = db.startUnscheduledLessonCheckin({
    orgId: org.id,
    student: studentA,
    instructor,
    actor: {
      id: `usr_stu_a_${suffix}`,
      organizacaoId: org.id,
      nome: studentA.nome,
      email: studentA.email,
      papel: 'ALUNO',
      telefone: studentA.telefone,
      cpfUltimos4: '0011',
      cpfFingerprint: studentA.cpfFingerprint,
      twoFactorAtivo: false,
    },
    horaInicio: '10:00',
    modoTeste: true,
    modoHardware: 'LIVE_MAP',
  });
  assert.equal(testStart.checkin.modoTeste, true, 'Check-in de teste deve marcar modoTeste=true');
  assert.equal(db.getLessons(org.id).length, lessonsBeforeTest, 'Modo Teste não deve gravar aula na tabela de aulas');

  const testFinish = db.finishLessonCheckin({
    checkinId: testStart.checkin.id,
    actor: {
      id: `usr_stu_a_${suffix}`,
      organizacaoId: org.id,
      nome: studentA.nome,
      email: studentA.email,
      papel: 'ALUNO',
      telefone: studentA.telefone,
      cpfUltimos4: '0011',
      cpfFingerprint: studentA.cpfFingerprint,
      twoFactorAtivo: false,
    },
    tempoTotalSegundos: 45,
    distanciaKm: 0.3,
  });
  assert.equal(testFinish.lessonCompleted, false, 'Modo Teste não deve concluir/computar aula');
  assert.equal(db.getStudentById(studentA.id)?.aulasCumpridas, 3, 'Saldo de aulas do aluno deve permanecer 3 após Modo Teste');

  // 2. Instrutor seleciona aluno e horário válido e inicia Check-in real sem agendamento -> computa 1 aula no check-out
  const realStart = db.startUnscheduledLessonCheckin({
    orgId: org.id,
    student: studentA,
    instructor,
    actor: instructor,
    horaInicio: '14:00',
    topico: 'Baliza Avulsa',
    modoTeste: false,
    modoHardware: 'LIVE_MAP',
  });
  assert.equal(realStart.lesson.horaInicio, '14:00');
  assert.equal(realStart.lesson.horaFim, '14:50');

  // Tentativa de outro aluno no mesmo horário conflitante (14:00) deve ser bloqueada
  const studentB = {
    ...studentA,
    id: `stu_qa_b_${suffix}`,
    nome: 'Bruno QA Conflito',
    cpfFingerprint: `fp_stu_b_${suffix}`,
    email: `bruno.qa.${suffix}@gestaoad.local`,
  };
  db.saveStudent(studentB, instructor.id);
  assert.throws(
    () =>
      db.startUnscheduledLessonCheckin({
        orgId: org.id,
        student: studentB,
        instructor,
        actor: instructor,
        horaInicio: '14:00',
        modoTeste: false,
        modoHardware: 'LIVE_MAP',
      }),
    /Já existe uma aula/,
    'Conflito de horário sem agendamento deve ser bloqueado'
  );

  const realFinish = db.finishLessonCheckin({
    checkinId: realStart.checkin.id,
    actor: instructor,
    tempoTotalSegundos: 3000,
    distanciaKm: 12.4,
    notaAula: 9,
  });
  assert.equal(realFinish.lessonCompleted, true, 'Check-out real deve concluir a aula');
  assert.equal(db.getStudentById(studentA.id)?.aulasCumpridas, 4, 'Check-out real deve computar exatamente 1 aula');

  const integrity = db.verifyCadastrosIntegrity(org.id);
  assert.equal(integrity.isAllConsistent, true, 'Integridade de cadastros deve permanecer 100% consistente');

  // 3. Verificações estruturais nos arquivos modificados
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const recoverySrc = fs.readFileSync(path.join(root, 'src/components/auth/PasswordRecoveryModal.tsx'), 'utf8');
  assert.ok(!recoverySrc.includes('111.222.333-00'), 'PasswordRecoveryModal não deve expor CPF de teste');
  assert.ok(!recoverySrc.includes("useState<string>('cassiordcosta@gmail.com')"), 'PasswordRecoveryModal não deve pré-preencher e-mail Master');
  assert.ok(fs.existsSync(path.join(root, 'supabase/migrations/202612130001_verify_cpf_email_recovery_rpc.sql')), 'Migração RPC de recuperação deve existir');
  assert.ok(fs.existsSync(path.join(root, 'src/components/auth/ResetPasswordFromLinkModal.tsx')), 'Modal de redefinição via link deve existir');
  assert.ok(fs.existsSync(path.join(root, 'src/components/common/ChangeMyPasswordModal.tsx')), 'Modal de troca de senha logado deve existir');

  const scheduleSrc = fs.readFileSync(path.join(root, 'src/components/instructor/ScheduleView.tsx'), 'utf8');
  assert.ok(scheduleSrc.includes('bg-emerald-50') && scheduleSrc.includes('bg-red-100') && scheduleSrc.includes('bg-rose-50'), 'ScheduleView deve aplicar as 3 cores (verde, vermelho, vermelho claro)');

  const portalSrc = fs.readFileSync(path.join(root, 'src/components/student/StudentPortal.tsx'), 'utf8');
  assert.ok(portalSrc.includes('bg-emerald-50') && portalSrc.includes('bg-red-100') && portalSrc.includes('bg-rose-50'), 'StudentPortal deve aplicar as 3 cores (verde, vermelho, vermelho claro)');

  const adapterSrc = fs.readFileSync(path.join(root, 'src/lib/supabaseAdapter.ts'), 'utf8');
  assert.ok(adapterSrc.includes('delete fallbackRow.condicoes_contratuais'), 'supabaseAdapter deve remover condicoes_contratuais no fallback');
  assert.ok(typeof supabaseAdapter.validateSingleTable === 'function', 'supabaseAdapter.validateSingleTable deve estar disponível');

  const flowTesterSrc = fs.readFileSync(path.join(root, 'src/components/admin/SupabaseFlowTester.tsx'), 'utf8');
  assert.ok(flowTesterSrc.includes("label: 'Instrutores'"), 'SupabaseFlowTester deve usar rótulo Instrutores');
  assert.ok(flowTesterSrc.includes('Validar Tabela'), 'SupabaseFlowTester deve permitir validação individual por tabela');

  const adminSrc = fs.readFileSync(path.join(root, 'src/components/admin/AdminMasterPanel.tsx'), 'utf8');
  assert.ok(adminSrc.includes('Instrutores ({organizations.length})'), 'AdminMasterPanel deve usar rótulo Instrutores');

  // 4. Edição/Exclusão de Plano Contratado do Aluno e Edição/Exclusão de Cobrança (mock offline de supabaseAdapter)
  (supabaseAdapter as any).saveAccountReceivable = async () => {};
  (supabaseAdapter as any).deleteAccountReceivable = async () => {};
  (supabaseAdapter as any).saveStudent = async () => {};
  (supabaseAdapter as any).addAuditLog = async () => {};

  const addedContractRes = await db.addStudentContractAsync({
    alunoId: studentA.id,
    contract: {
      tipo: 'PACOTE_PERSONALIZADO',
      nome: 'Pacote Reforço Inicial',
      categoriaCnh: 'B',
      quantidadeAulas: 5,
      valorCentavos: 45000,
      valorAulasCentavos: 45000,
      locacaoExameContratada: false,
      valorLocacaoExameCentavos: 0,
      formaPagamento: 'PIX',
    },
    actorId: instructor.id,
    actorNome: instructor.nome,
    createAccountReceivable: true,
    dataVencimento: '2026-12-28',
  });
  assert.equal(addedContractRes.student.totalAulasContratadas, 25, 'Adição de pacote deve somar 5 aulas (20 -> 25)');
  assert.ok(addedContractRes.account, 'Deve gerar cobrança vinculada ao pacote');

  const editedContractRes = await db.updateStudentContractAsync({
    alunoId: studentA.id,
    contractId: addedContractRes.contract.id,
    updates: {
      nome: 'Pacote Reforço Ajustado',
      categoriaCnh: 'B',
      quantidadeAulas: 8,
      valorAulasCentavos: 64000,
      locacaoExameContratada: true,
      valorLocacaoExameCentavos: 16000,
      formaPagamento: 'CARTAO_CREDITO',
      observacoes: 'Ajustado pelo instrutor',
    },
    syncLinkedAccount: true,
    dataVencimento: '2026-12-30',
    actorId: instructor.id,
    actorNome: instructor.nome,
  });
  assert.equal(editedContractRes.student.totalAulasContratadas, 28, 'Edição do contrato deve recalcular totalAulasContratadas (25 -> 28)');
  assert.equal(editedContractRes.contract.valorCentavos, 80000, 'Valor total deve somar aulas + locação (R$ 800,00)');
  assert.equal(editedContractRes.updatedAccount?.valorTotalCentavos, 80000, 'Cobrança vinculada deve sincronizar novo valor');
  assert.equal(editedContractRes.updatedAccount?.descricao, 'Pacote Reforço Ajustado', 'Cobrança vinculada deve sincronizar descrição');

  db.saveStudent({ ...editedContractRes.student, aulasCumpridas: 22 }, instructor.id);
  await assert.rejects(
    () =>
      db.updateStudentContractAsync({
        alunoId: studentA.id,
        contractId: editedContractRes.contract.id,
        updates: {
          nome: 'Inválido abaixo cumpridas',
          categoriaCnh: 'B',
          quantidadeAulas: 1,
          valorAulasCentavos: 10000,
        },
        actorId: instructor.id,
      }),
    /não pode ficar menor/,
    'Edição não pode reduzir total de aulas abaixo de aulasCumpridas'
  );
  db.saveStudent({ ...editedContractRes.student, aulasCumpridas: 4 }, instructor.id);

  // Edição e exclusão direta de cobrança avulsa
  const standaloneAcc = {
    id: `rec_qa_${suffix}`,
    organizacaoId: org.id,
    alunoId: studentA.id,
    descricao: 'Taxa Simulado Extra',
    valorTotalCentavos: 12000,
    valorPagoCentavos: 0,
    saldoDevedorCentavos: 12000,
    dataVencimento: '2026-12-25',
    status: 'PENDENTE' as const,
    criadoEm: new Date().toISOString(),
  };
  db.createAccountReceivable(standaloneAcc, instructor.id);
  const editedStandalone = await db.editAccountReceivableAsync({
    accountId: standaloneAcc.id,
    organizacaoId: org.id,
    descricao: 'Taxa Simulado Revisada',
    valorTotalCentavos: 15000,
    dataVencimento: '2026-12-29',
    parcelasTotal: 2,
    actorId: instructor.id,
  });
  assert.equal(editedStandalone.valorTotalCentavos, 15000);
  assert.equal(editedStandalone.saldoDevedorCentavos, 15000);
  assert.equal(editedStandalone.parcelasTotal, 2);

  await db.deleteAccountReceivableAsync(standaloneAcc.id, org.id, instructor.id);
  assert.equal(
    db.getAccountsReceivable(org.id).some((a) => a.id === standaloneAcc.id),
    false,
    'Cobrança sem pagamentos deve ser removida após exclusão'
  );

  // Exclusão de plano adicional do aluno deve remover também a cobrança não paga vinculada
  const afterDeleteContract = await db.deleteStudentContractAsync({
    alunoId: studentA.id,
    contractId: editedContractRes.contract.id,
    deleteLinkedAccount: true,
    actorId: instructor.id,
  });
  assert.equal(afterDeleteContract.student.totalAulasContratadas, 20, 'Exclusão do pacote adicional deve restaurar totalAulasContratadas para 20');
  assert.equal(
    db.getAccountsReceivable(org.id).some((a) => a.id === addedContractRes.account!.id),
    false,
    'Exclusão do pacote adicional deve excluir cobrança não paga vinculada'
  );

  // Cobrança com pagamento registrado não pode ser excluída nem reduzida abaixo do pago
  const paidAcc = {
    id: `rec_qa_paid_${suffix}`,
    organizacaoId: org.id,
    alunoId: studentA.id,
    descricao: 'Pacote Parcialmente Pago',
    valorTotalCentavos: 50000,
    valorPagoCentavos: 20000,
    saldoDevedorCentavos: 30000,
    dataVencimento: '2026-12-29',
    status: 'PENDENTE' as const,
    criadoEm: new Date().toISOString(),
  };
  db.createAccountReceivable(paidAcc, instructor.id);
  await assert.rejects(
    () => db.deleteAccountReceivableAsync(paidAcc.id, org.id, instructor.id),
    /possui pagamento registrado/,
    'Cobrança com pagamento registrado não pode ser excluída'
  );
  await assert.rejects(
    () =>
      db.editAccountReceivableAsync({
        accountId: paidAcc.id,
        organizacaoId: org.id,
        descricao: 'Redução inválida',
        valorTotalCentavos: 10000,
        dataVencimento: '2026-12-29',
        actorId: instructor.id,
      }),
    /menor que o valor já pago/,
    'Valor total não pode ser reduzido abaixo do valor já pago'
  );

  console.log('ALL_STABILIZATION_QA_PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
