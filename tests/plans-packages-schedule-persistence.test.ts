import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Polyfill de localStorage e window em memória para simular navegador e recarregamentos reais
const memoryStore = new Map<string, string>();
const dispatchedEvents: string[] = [];

const mockLocalStorage = {
  getItem: (key: string) => (memoryStore.has(key) ? memoryStore.get(key)! : null),
  setItem: (key: string, value: string) => {
    memoryStore.set(key, String(value));
  },
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
  clear: () => {
    memoryStore.clear();
  },
  key: (index: number) => Array.from(memoryStore.keys())[index] ?? null,
  get length() {
    return memoryStore.size;
  },
};

(globalThis as any).localStorage = mockLocalStorage;
(globalThis as any).window = {
  localStorage: mockLocalStorage,
  dispatchEvent: (ev: { type?: string }) => {
    if (ev?.type) dispatchedEvents.push(ev.type);
    return true;
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};
if (typeof (globalThis as any).CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = class CustomEvent {
    type: string;
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

import { db } from '../src/lib/storage';
import {
  getSaaSPlans,
  saveSaaSPlan,
  syncSaaSPlans,
  SAAS_PLANS_UPDATED_EVENT,
} from '../src/lib/saasPlans';
import { supabaseAdapter } from '../src/lib/supabaseAdapter';
import type { AvailableSlot, Lesson, PackageOffer, User } from '../src/types';

interface TestResult {
  id: number;
  suite: string;
  name: string;
  status: 'PASS' | 'FAIL';
  details: string;
}

const results: TestResult[] = [];
let nextId = 1;

async function runTest(suite: string, name: string, fn: () => Promise<string> | string) {
  const id = nextId++;
  try {
    const details = await fn();
    results.push({ id, suite, name, status: 'PASS', details });
    console.log(`✅ [PASS #${id}] (${suite}) ${name} — ${details}`);
  } catch (err: any) {
    const msg = err?.message || String(err);
    results.push({ id, suite, name, status: 'FAIL', details: msg });
    console.error(`❌ [FAIL #${id}] (${suite}) ${name} — ${msg}`);
    process.exitCode = 1;
  }
}

async function main() {
  console.log('=== Suíte Automatizada: Planos SaaS, Pacotes do Instrutor e Agenda de Aulas ===\n');

  const orgId = 'org_test_e2e';
  const instrutorId = 'usr_inst_test_e2e';
  const studentId = 'stu_test_e2e';

  // Configura mock de nuvem em memória para simular Supabase online/offline sem rede real
  const cloudSaaSLogs = new Map<string, any>();
  const origEnabledDesc = Object.getOwnPropertyDescriptor(supabaseAdapter, 'enabled');
  const origAddAuditLog = supabaseAdapter.addAuditLog.bind(supabaseAdapter);
  const origGetSaaSLogs = supabaseAdapter.getSaaSPlanAuditLogs.bind(supabaseAdapter);
  const origSavePkg = supabaseAdapter.savePackage.bind(supabaseAdapter);
  const origSaveSlot = supabaseAdapter.saveSlot.bind(supabaseAdapter);
  const origSaveSlotsBatch = supabaseAdapter.saveSlotsBatch.bind(supabaseAdapter);

  Object.defineProperty(supabaseAdapter, 'enabled', { get: () => true, configurable: true });
  (supabaseAdapter as any).addAuditLog = async (log: any) => {
    if (log?.entidade === 'SaaSPlanDefinition') {
      cloudSaaSLogs.set(log.id, log);
    }
  };
  (supabaseAdapter as any).getSaaSPlanAuditLogs = async () => Array.from(cloudSaaSLogs.values());
  (supabaseAdapter as any).savePackage = async () => {};
  (supabaseAdapter as any).saveSlot = async () => {};
  (supabaseAdapter as any).saveSlotsBatch = async () => {};

  // =========================================================================
  // 1. PACOTES / PLANOS DE AULAS DO INSTRUTOR -> PERSISTÊNCIA -> ALUNO
  // =========================================================================
  await runTest(
    'Pacotes do Instrutor',
    'Cadastro de pacote pelo instrutor persiste após recarregamento e aparece para o aluno',
    async () => {
      const pkg: PackageOffer = {
        id: 'pkg_vip_auto_15',
        organizacaoId: orgId,
        instrutorId,
        instrutorNome: 'Instrutor Teste',
        nome: 'Pacote 15 Aulas Automático VIP',
        totalAulas: 15,
        categoriaCnh: 'B',
        valorCentavos: 185000,
        formaPagamento: 'TODAS',
        maxParcelas: 3,
        descontoAvistaPercentual: 5,
        descricao: 'Treinamento completo com baliza e percurso urbano.',
        ativo: true,
        criadoEm: new Date().toISOString(),
      };

      await db.createPackageAsync(pkg, instrutorId);

      // Simula "atualizar página": nova leitura direta do storage
      const afterReload = db.getPackages(orgId, instrutorId);
      const found = afterReload.find((p) => p.id === pkg.id);
      assert.ok(found, 'Pacote cadastrado desapareceu após recarregamento');
      assert.equal(found.nome, 'Pacote 15 Aulas Automático VIP');
      assert.equal(found.valorCentavos, 185000);
      assert.equal(found.totalAulas, 15);

      // Visão do aluno (filtra pacotes ativos do instrutor)
      const visibleToStudent = db.getPackages(orgId, instrutorId).filter((p) => p.ativo);
      assert.ok(
        visibleToStudent.some((p) => p.id === pkg.id),
        'Pacote ativo do instrutor não apareceu para o aluno'
      );

      return 'Pacote salvo, mantido após reload e visível ao aluno (R$ 1.850,00 / 15 aulas).';
    }
  );

  await runTest(
    'Pacotes do Instrutor',
    'Edição e desativação de pacote persistem após recarregamento e ocultam inativos do aluno',
    async () => {
      const current = db.getPackages(orgId, instrutorId).find((p) => p.id === 'pkg_vip_auto_15');
      assert.ok(current);

      db.savePackage({
        ...current,
        valorCentavos: 199000,
        ativo: false,
      });

      const reloaded = db.getPackages(orgId, instrutorId).find((p) => p.id === 'pkg_vip_auto_15');
      assert.ok(reloaded);
      assert.equal(reloaded.valorCentavos, 199000, 'Novo valor não persistiu após edição');
      assert.equal(reloaded.ativo, false, 'Status inativo não persistiu');

      const visibleToStudent = db.getPackages(orgId, instrutorId).filter((p) => p.ativo);
      assert.equal(
        visibleToStudent.some((p) => p.id === 'pkg_vip_auto_15'),
        false,
        'Pacote inativo não deveria aparecer para o aluno'
      );
      return 'Edição de valor (R$ 1.990,00) e ocultação de pacote inativo validadas.';
    }
  );

  // =========================================================================
  // 2. LIBERAÇÃO DE AGENDA PELO INSTRUTOR -> ALUNO MARCA AULA
  // =========================================================================
  const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

  await runTest(
    'Agenda & Horários',
    'Liberação de horários em lote persiste e aparece para o aluno agendar',
    async () => {
      const slots: AvailableSlot[] = [
        {
          id: 'slot_e2e_0800',
          organizacaoId: orgId,
          instrutorId,
          data: futureDate,
          horaInicio: '08:00',
          horaFim: '08:50',
          bloqueado: false,
        },
        {
          id: 'slot_e2e_0900',
          organizacaoId: orgId,
          instrutorId,
          data: futureDate,
          horaInicio: '09:00',
          horaFim: '09:50',
          bloqueado: false,
        },
        {
          id: 'slot_e2e_1000_bloq',
          organizacaoId: orgId,
          instrutorId,
          data: futureDate,
          horaInicio: '10:00',
          horaFim: '10:50',
          bloqueado: true,
          motivoBloqueio: 'Manutenção',
        },
      ];

      await db.saveSlotsBatchAsync(slots, instrutorId);

      const studentVisibleSlots = db
        .getSlots(orgId, instrutorId)
        .filter((s) => s.data === futureDate && !s.bloqueado);

      assert.equal(studentVisibleSlots.length, 2, 'Aluno deveria ver exatamente 2 horários livres');
      assert.deepEqual(
        studentVisibleSlots.map((s) => s.horaInicio).sort(),
        ['08:00', '09:00']
      );
      return `2 horários livres em ${futureDate} (08:00 e 09:00) visíveis ao aluno; bloqueado oculto.`;
    }
  );

  await runTest(
    'Agenda & Horários',
    'Falha temporária na nuvem preserva slot em PENDING_NEW_SLOTS (não some ao atualizar)',
    async () => {
      (supabaseAdapter as any).saveSlot = async () => {
        throw new Error('Simulação de queda momentânea de rede');
      };

      const offlineSlot: AvailableSlot = {
        id: 'slot_e2e_offline_1400',
        organizacaoId: orgId,
        instrutorId,
        data: futureDate,
        horaInicio: '14:00',
        horaFim: '14:50',
        bloqueado: false,
      };
      await db.saveSlotAsync(offlineSlot);

      const pendingRaw = JSON.parse(localStorage.getItem('agd_pending_new_slots') || '[]') as string[];
      assert.ok(
        pendingRaw.includes(offlineSlot.id),
        'Slot que falhou no envio à nuvem deveria permanecer protegido em agd_pending_new_slots'
      );

      // Restaura mock online
      (supabaseAdapter as any).saveSlot = async () => {};
      return 'Slot offline mantido em agd_pending_new_slots para reenvio seguro.';
    }
  );

  await runTest(
    'Agenda & Horários',
    'Aluno agenda aula em horário liberado e aula persiste para aluno e instrutor',
    async () => {
      const lesson: Lesson = {
        id: 'les_e2e_booked_0800',
        organizacaoId: orgId,
        alunoId: studentId,
        instrutorId,
        data: futureDate,
        horaInicio: '08:00',
        horaFim: '08:50',
        veiculoId: 'veh_e2e_01',
        topico: 'Treino de baliza e rampa',
        status: 'AGENDADA',
        criadoEm: new Date().toISOString(),
      };

      const origSaveLesson = supabaseAdapter.saveLesson.bind(supabaseAdapter);
      (supabaseAdapter as any).saveLesson = async () => {};

      const created = db.createLesson(lesson, studentId);
      assert.equal(created.success, true, `Falha ao agendar aula: ${created.error}`);

      // Garante proteção contra agendamento duplicado no mesmo horário
      const duplicate = db.createLesson({ ...lesson, id: 'les_e2e_dup_0800' }, studentId);
      assert.equal(duplicate.success, false, 'Sistema deveria bloquear agendamento duplicado no mesmo horário');

      (supabaseAdapter as any).saveLesson = origSaveLesson;

      const studentLessons = db.getLessons(orgId).filter((l) => l.alunoId === studentId);
      const instructorLessons = db.getLessons(orgId).filter((l) => l.instrutorId === instrutorId);
      assert.ok(studentLessons.some((l) => l.id === lesson.id), 'Aula não apareceu para o aluno');
      assert.ok(instructorLessons.some((l) => l.id === lesson.id), 'Aula não apareceu para o instrutor');

      return `Aula ${futureDate} 08:00–08:50 gravada, visível em ambos os perfis e conflito duplicado bloqueado.`;
    }
  );

  // =========================================================================
  // 3. PLANOS SAAS (MASTER -> PERSISTÊNCIA -> CADASTRO DO INSTRUTOR)
  // =========================================================================
  const masterUser: User = {
    id: 'usr_master_e2e',
    organizacaoId: 'org_master',
    nome: 'Master Teste',
    email: 'cassiordcosta@gmail.com',
    papel: 'SUPER_ADMIN',
    telefone: '31999999999',
    cpfUltimos4: '0000',
    cpfFingerprint: 'fp_master',
    twoFactorAtivo: false,
  };

  await runTest(
    'Planos SaaS (Master -> Instrutor)',
    'Edição de plano SaaS pelo Master persiste após recarregamento e dispara evento de atualização',
    async () => {
      localStorage.setItem('agd_current_user', JSON.stringify(masterUser));
      dispatchedEvents.length = 0;

      const before = getSaaSPlans();
      const updatedAvancado = {
        ...before.AVANCADO,
        nome: 'Plano Avançado Homologado',
        precoSugeridoMensalCentavos: 14990,
        limiteAlunos: 85,
      };

      await saveSaaSPlan('AVANCADO', updatedAvancado);

      // Verifica persistência local e evento
      const after = getSaaSPlans();
      assert.equal(after.AVANCADO.nome, 'Plano Avançado Homologado');
      assert.equal(after.AVANCADO.precoSugeridoMensalCentavos, 14990);
      assert.equal(after.AVANCADO.limiteAlunos, 85);
      assert.ok(
        dispatchedEvents.includes(SAAS_PLANS_UPDATED_EVENT),
        'Evento agd:saas-plans-updated não foi disparado'
      );
      assert.ok(cloudSaaSLogs.has('saasplan_AVANCADO'), 'Plano atualizado não foi gravado na nuvem');

      return 'Plano AVANCADO salvo (R$ 149,90 / 85 alunos), sincronizado e evento disparado.';
    }
  );

  await runTest(
    'Planos SaaS (Master -> Instrutor)',
    'Novo instrutor em navegador limpo recebe os planos atualizados pelo Master ao sincronizar',
    async () => {
      // Simula um novo instrutor entrando em outro navegador/celular (localStorage vazio)
      localStorage.removeItem('agd_current_user');
      localStorage.removeItem('agd_saas_custom_plans_v1');

      await syncSaaSPlans();
      const plansForSignup = getSaaSPlans();
      const signupList = ['BASICO', 'AVANCADO', 'MASTER']
        .map((id) => plansForSignup[id])
        .filter(Boolean);

      assert.equal(signupList.length, 3, 'Tela de cadastro de instrutor deve exibir 3 planos');
      const avancado = signupList.find((p) => p.id === 'AVANCADO');
      assert.ok(avancado);
      assert.equal(avancado.nome, 'Plano Avançado Homologado');
      assert.equal(avancado.precoSugeridoMensalCentavos, 14990);
      assert.equal(avancado.limiteAlunos, 85);

      return 'Navegador limpo sincronizou e exibiu os 3 planos com as alterações do Master.';
    }
  );

  await runTest(
    'Planos SaaS (Master -> Instrutor)',
    'Usuário não-Master é bloqueado ao tentar alterar planos SaaS',
    async () => {
      localStorage.setItem(
        'agd_current_user',
        JSON.stringify({ ...masterUser, id: instrutorId, papel: 'INSTRUTOR' })
      );
      const plans = getSaaSPlans();
      let blocked = false;
      try {
        await saveSaaSPlan('BASICO', { ...plans.BASICO, precoSugeridoMensalCentavos: 100 });
      } catch {
        blocked = true;
      }
      assert.equal(blocked, true, 'Instrutor não pode ter permissão para alterar planos SaaS');
      return 'Bloqueio RBAC confirmado para perfis não-SUPER_ADMIN.';
    }
  );

  // =========================================================================
  // 4. AUDITORIA ESTÁTICA DE COMPONENTES E POLÍTICAS RLS
  // =========================================================================
  await runTest(
    'Integridade de UI & RLS',
    'InstructorRegisterModal, SaaSPlansTableView e migrações RLS estão sincronizados',
    () => {
      const root = process.cwd();
      const instModal = fs.readFileSync(
        path.join(root, 'src/components/auth/InstructorRegisterModal.tsx'),
        'utf8'
      );
      const saasTable = fs.readFileSync(
        path.join(root, 'src/components/admin/SaaSPlansTableView.tsx'),
        'utf8'
      );
      const rlsPublicPkg = fs.readFileSync(
        path.join(root, 'supabase/migrations/202612030002_public_catalog_rls.sql'),
        'utf8'
      );
      const rlsPublicPlans = fs.readFileSync(
        path.join(root, 'supabase/migrations/202612060003_public_saas_plans_rls.sql'),
        'utf8'
      );

      assert.ok(instModal.includes('syncSaaSPlans'), 'InstructorRegisterModal deve chamar syncSaaSPlans()');
      assert.ok(
        instModal.includes('SAAS_PLANS_UPDATED_EVENT'),
        'InstructorRegisterModal deve ouvir SAAS_PLANS_UPDATED_EVENT'
      );
      assert.ok(saasTable.includes('syncSaaSPlans'), 'SaaSPlansTableView deve chamar syncSaaSPlans()');
      assert.ok(
        rlsPublicPkg.includes('public_read_active_packages'),
        'Migração RLS de leitura pública de pacotes ativos ausente'
      );
      assert.ok(
        rlsPublicPlans.includes('public_read_saas_plan_definitions'),
        'Migração RLS de leitura pública de planos SaaS ausente'
      );

      return 'Componentes reativos e políticas RLS públicas validados.';
    }
  );

  // Restaura adapter original
  if (origEnabledDesc) Object.defineProperty(supabaseAdapter, 'enabled', origEnabledDesc);
  (supabaseAdapter as any).addAuditLog = origAddAuditLog;
  (supabaseAdapter as any).getSaaSPlanAuditLogs = origGetSaaSLogs;
  (supabaseAdapter as any).savePackage = origSavePkg;
  (supabaseAdapter as any).saveSlot = origSaveSlot;
  (supabaseAdapter as any).saveSlotsBatch = origSaveSlotsBatch;

  // Grava relatório estruturado de validação
  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const report = {
    executedAt: new Date().toISOString(),
    total: results.length,
    passed: passedCount,
    failed: failedCount,
    allPassed: failedCount === 0,
    results,
  };
  const reportDir = path.join(process.cwd(), 'tests', 'reports');
  fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, 'plans-packages-schedule-validation.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n=== Resumo: ${passedCount}/${results.length} testes aprovados | Relatório salvo em ${reportPath} ===`);
}

main().catch((err) => {
  console.error('Erro fatal na suíte:', err);
  process.exit(1);
});
