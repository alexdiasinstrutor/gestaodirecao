import assert from 'node:assert/strict';
import fs from 'node:fs';

const values = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, String(value)),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size; }
  }
});

globalThis.fetch = async () => { throw new Error('Rede indisponível no QA da dashboard'); };

const { db, initDatabase } = await import('../src/lib/storage.ts');
const { supabaseAdapter } = await import('../src/lib/supabaseAdapter.ts');

initDatabase();
supabaseAdapter.saveUser = async () => {};
supabaseAdapter.getOrganizations = async () => [];

const instructor = {
  id: 'qa_instructor_dashboard',
  organizacaoId: 'org_direcao_certa_01',
  nome: 'Instrutor QA',
  email: 'instrutor.qa@example.com',
  papel: 'INSTRUTOR' as const,
  telefone: '(31) 99999-0000',
  cpfUltimos4: '0000',
  cpfFingerprint: 'qa-dashboard-fingerprint',
  twoFactorAtivo: false
};
db.createUser(instructor);

async function run() {
  const dashboardSource = fs.readFileSync('src/components/instructor/InstructorDashboard.tsx', 'utf8');

  assert.match(
    dashboardSource,
    /const students = db\.getStudents\(orgId, currentUser\.id\)/,
    'A dashboard deve carregar somente os alunos do instrutor logado'
  );
  assert.match(
    dashboardSource,
    /const financeStudents = isInstructor \? students : db\.getStudents\(orgId\)/,
    'O resumo financeiro deve usar a carteira do instrutor e a organização para ADMIN_ORG'
  );
  assert.match(
    dashboardSource,
    /new Map\(payments\.map\(\(item\) => \[item\.id, item\]\)\)/,
    'Pagamentos repetidos não podem duplicar o recebido no resumo'
  );
  assert.match(
    dashboardSource,
    /if \(isInstructor && !financeStudentIds\.has\(payment\.alunoId\)\) continue/,
    'O instrutor não pode visualizar recebimentos de alunos de outra carteira'
  );
  assert.match(
    dashboardSource,
    /receivedMonth|Recebido no mês/,
    'A dashboard deve manter o resumo financeiro mensal'
  );

  // Regressão do bug de hidratação: o RPC público traz email/telefone vazios,
  // mas isso não pode apagar os dados privados já conhecidos localmente.
  supabaseAdapter.getUsers = async () => [{
    ...instructor,
    email: '',
    telefone: '',
    cpfUltimos4: '',
    cpfFingerprint: '',
  }];
  const originalSaveUser = supabaseAdapter.saveUser;
  supabaseAdapter.saveUser = async () => {};
  try {
    await db.syncRemoteInstructors();
  } finally {
    supabaseAdapter.saveUser = originalSaveUser;
  }

  const hydrated = db.getUserById(instructor.id);
  assert.equal(hydrated?.email, instructor.email, 'A sincronização pública deve preservar o e-mail local');
  assert.equal(hydrated?.telefone, instructor.telefone, 'A sincronização pública deve preservar o telefone local');
  assert.equal(hydrated?.cpfFingerprint, instructor.cpfFingerprint, 'A sincronização pública deve preservar o fingerprint local');

  console.log('✓ QA de regressão da Dashboard do Instrutor: 7 verificações aprovadas');
}

await run();
