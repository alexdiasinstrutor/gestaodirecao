import assert from 'node:assert/strict';

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

import {
  applyStudentStageTransition,
  formatEnrollmentStatusLabel,
  formatStudentStageBadge,
  matchesStudentStatusFilter,
  resolveStudentStage,
} from '../src/lib/studentStatus';
import { db, seedDemoData } from '../src/lib/storage';
import { supabaseAdapter } from '../src/lib/supabaseAdapter';
import { getInAppTurboReply } from '../src/lib/inAppTurboKnowledge';

supabaseAdapter.saveStudent = async () => {};
supabaseAdapter.saveAccountReceivable = async () => {};
supabaseAdapter.addAuditLog = async () => {};

// 1) Fluxo completo de transições: Matriculado -> Em Aula -> Aulas Finalizadas -> Aprovado no Exame (18/12/2026)
let enrollmentStatus: 'EM_ANDAMENTO' | 'CONCLUIDO' | 'CANCELADO' = 'EM_ANDAMENTO';
let stage = resolveStudentStage({ status: enrollmentStatus, aulasCumpridas: 0 });
assert.equal(stage, 'MATRICULADO');

// Em Aula
const tEmAula = applyStudentStageTransition({
  currentEnrollmentStatus: enrollmentStatus,
  nextStage: 'EM_AULA',
  todayISO: '2026-12-10',
});
assert.equal(tEmAula.statusAluno, 'EM_AULA');
assert.equal(tEmAula.enrollmentStatus, 'EM_ANDAMENTO');
assert.equal(
  formatStudentStageBadge({ status: tEmAula.enrollmentStatus, statusAluno: tEmAula.statusAluno, aulasCumpridas: 1 }).label,
  'Em Aula'
);

// Finalizar Aulas
const tFinalizar = applyStudentStageTransition({
  currentEnrollmentStatus: tEmAula.enrollmentStatus,
  nextStage: 'AULAS_FINALIZADAS',
  todayISO: '2026-12-16',
});
assert.equal(tFinalizar.statusAluno, 'AULAS_FINALIZADAS');
assert.equal(tFinalizar.enrollmentStatus, 'EM_ANDAMENTO');
assert.equal(tFinalizar.dataFinalizacaoAulas, '2026-12-16');
assert.equal(
  formatStudentStageBadge({
    status: tFinalizar.enrollmentStatus,
    statusAluno: tFinalizar.statusAluno,
    aulasCumpridas: 20,
    dataFinalizacaoAulas: tFinalizar.dataFinalizacaoAulas,
  }).label,
  'Aulas Finalizadas'
);

// Aprovado no Exame no dia 18/12/2026 -> Matrícula passa automaticamente para Finalizada (CONCLUIDO)
const tAprovado = applyStudentStageTransition({
  currentEnrollmentStatus: tFinalizar.enrollmentStatus,
  currentFinishedDate: tFinalizar.dataFinalizacaoAulas,
  nextStage: 'APROVADO_EXAME',
  examDate: '2026-12-18',
  todayISO: '2026-12-20',
});
assert.equal(tAprovado.statusAluno, 'APROVADO_EXAME');
assert.equal(tAprovado.enrollmentStatus, 'CONCLUIDO');
assert.equal(tAprovado.dataAprovacaoExame, '2026-12-18');
assert.equal(formatEnrollmentStatusLabel(tAprovado.enrollmentStatus), 'Finalizada');

const badgeAprovado = formatStudentStageBadge({
  status: tAprovado.enrollmentStatus,
  statusAluno: tAprovado.statusAluno,
  aulasCumpridas: 20,
  dataAprovacaoExame: tAprovado.dataAprovacaoExame,
  dataFinalizacaoAulas: tAprovado.dataFinalizacaoAulas,
});
assert.equal(badgeAprovado.label, 'Aprovado no exame no dia 18/12/2026');
assert.equal(badgeAprovado.enrollmentLabel, 'Finalizada');
console.log('✓ Transições Em Aula -> Finalizar Aulas -> Aprovado no exame no dia X (Matrícula Finalizada) validadas');

// 2) Persistência local e filtros + reabertura ao contratar novas aulas
seedDemoData();
const org = db.getOrganizations()[0];
const student = db.getStudents(org.id)[0];
const updatedStudent = {
  ...student,
  status: tAprovado.enrollmentStatus,
  statusAluno: tAprovado.statusAluno,
  dataFinalizacaoAulas: tAprovado.dataFinalizacaoAulas,
  dataAprovacaoExame: tAprovado.dataAprovacaoExame,
};
db.saveStudent(updatedStudent, 'usr_instrutor_carlos');
const loaded = db.getStudentById(student.id)!;
assert.equal(loaded.status, 'CONCLUIDO');
assert.equal(loaded.statusAluno, 'APROVADO_EXAME');
assert.equal(loaded.dataAprovacaoExame, '2026-12-18');
assert.equal(matchesStudentStatusFilter(loaded, 'APROVADO_EXAME'), true);
assert.equal(matchesStudentStatusFilter(loaded, 'CONCLUIDO'), true);
assert.equal(matchesStudentStatusFilter(loaded, 'EM_AULA'), false);

await db.addStudentContractAsync({
  alunoId: loaded.id,
  actorId: 'usr_instrutor_carlos',
  actorNome: 'Carlos',
  contract: {
    tipo: 'AULA_AVULSA',
    nome: '2 Aula(s) Avulsa(s)',
    categoriaCnh: loaded.categoriaCnh,
    quantidadeAulas: 2,
    valorCentavos: 20000,
  },
});
const reopened = db.getStudentById(student.id)!;
assert.equal(reopened.status, 'EM_ANDAMENTO');
assert.equal(reopened.statusAluno, 'EM_AULA');
assert.equal(reopened.dataAprovacaoExame, undefined);
console.log('✓ Persistência, filtros e reabertura automática ao contratar aulas extras validados');

// 3) TurboAD interno atualizado
const reply = getInAppTurboReply('Como marcar aluno aprovado no exame?', 'INSTRUTOR');
assert.equal(reply.intentId, 'instrutor_alunos_ficha');
assert.ok(reply.text.includes('Aprovado no Exame'));
assert.ok(reply.text.toLowerCase().includes('finaliza'));
console.log('✓ Base do TurboAD interno atualizada para status do aluno e aprovação no exame');
console.log('=== Status do aluno e aprovação no exame: todos os testes passaram ===');
