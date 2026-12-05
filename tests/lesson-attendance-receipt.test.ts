import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Polyfill mínimo de localStorage e window para testes em Node.js
const memStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
  setItem: (k: string, v: string) => memStore.set(k, String(v)),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
  key: (i: number) => Array.from(memStore.keys())[i] ?? null,
  get length() {
    return memStore.size;
  }
};
(globalThis as any).window = globalThis;
if (typeof (globalThis as any).dispatchEvent !== 'function') {
  (globalThis as any).dispatchEvent = () => true;
}

import {
  generateValidationCode,
  formatLongDatePTBR,
  generateLessonAttendancePdf,
  buildLessonAttendanceWhatsAppMessage,
  type LessonAttendanceReceiptData
} from '../src/lib/lessonAttendanceReceiptGenerator';
import { db } from '../src/lib/storage';
import type { SavedLessonAttendanceReceipt, Vehicle } from '../src/types';

let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Executando suíte: lesson-attendance-receipt.test.ts');

await runTest('1. Código de validação segue padrão AUT-AULA-XXXXXX-YYYY', () => {
  const code = generateValidationCode('org1_usr1_stu1_1700000000');
  assert.match(code, /^AUT-AULA-[0-9A-F]{6}-\d{4}$/);
});

await runTest('2. Formatação de data por extenso em PT-BR', () => {
  assert.equal(formatLongDatePTBR('2026-12-05'), '5 de dezembro de 2026');
  assert.equal(formatLongDatePTBR('2026-01-10'), '10 de janeiro de 2026');
});

await runTest('3. Geração de PDF A4 com múltiplas aulas produz cabeçalho %PDF válido', () => {
  const sample: LessonAttendanceReceiptData = {
    numeroComprovante: 'AULA-2026-123456',
    codigoValidacao: 'AUT-AULA-ABCDEF-1234',
    dataEmissao: '2026-12-05',
    aluno: {
      id: 'stu_1',
      nome: 'Cassio Rodrigues Diniz Costa',
      cpfMascarado: '***.***.356-70',
      telefone: '(31) 99999-0000',
      categoriaCnh: 'B'
    },
    instrutor: {
      nome: 'Alexsandro Dias da Silva',
      registroDetran: '506',
      documento: '***.***.111-22',
      organizacaoNome: 'Alexsandro Dias da Silva (Instrutor Autônomo)',
      cidade: 'Betim',
      estado: 'MG'
    },
    aulas: [
      {
        id: 'a1',
        data: '2026-12-05',
        horaInicio: '08:00',
        horaFim: '09:40',
        quantidadeAulas: 2,
        veiculoDescricao: 'Fiat Mobi (TDE-OE75)',
        topico: 'Baliza e percurso urbano'
      },
      {
        id: 'a2',
        data: '2026-12-06',
        horaInicio: '14:00',
        horaFim: '14:50',
        quantidadeAulas: 1,
        veiculoDescricao: 'Hyundai HB20 Automático (ABC-1D23)',
        topico: 'Rodovia e simulado'
      }
    ],
    observacoes: 'Comprovante para apresentação no trabalho.'
  };

  const doc = generateLessonAttendancePdf(sample);
  const raw = doc.output('datauristring');
  assert.ok(raw.startsWith('data:application/pdf'), 'Saída deve ser application/pdf');
  const bytes = doc.output('arraybuffer');
  const header = Buffer.from(bytes.slice(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');
  assert.ok(bytes.byteLength > 1500, 'PDF gerado deve ter conteúdo completo');

  const msg = buildLessonAttendanceWhatsAppMessage(sample);
  assert.ok(msg.includes('Cassio Rodrigues Diniz Costa'));
  assert.ok(msg.includes('Fiat Mobi (TDE-OE75)'));
  assert.ok(msg.includes('Hyundai HB20 Automático (ABC-1D23)'));
  assert.ok(msg.includes('AUT-AULA-ABCDEF-1234'));
  assert.ok(msg.includes('3 aula(s)'));
});

await runTest('4. Persistência por aluno isola recibos e permite exclusão limpa', async () => {
  const recA: SavedLessonAttendanceReceipt = {
    id: 'rcb_test_a',
    organizacaoId: 'org_test',
    alunoId: 'stu_A',
    instrutorId: 'inst_1',
    codigoValidacao: 'AUT-AULA-111111-2222',
    dataEmissao: '2026-12-05',
    aluno: { nome: 'Aluno A', cpfMascarado: '***.***.000-01', categoriaCnh: 'B' },
    instrutor: { nome: 'Instrutor Teste', registroDetran: '506' },
    aulas: [
      {
        data: '2026-12-05',
        horaInicio: '11:00',
        horaFim: '12:00',
        veiculoDescricao: 'Fiat Mobi (TDE-OE75)',
        quantidadeAulas: 1
      }
    ],
    disponivelParaAluno: true,
    criadoEm: '2026-12-05T12:00:00.000Z'
  };

  await db.saveLessonAttendanceReceiptAsync(recA);

  const listA = db.getLessonAttendanceReceiptsByStudent('stu_A');
  const listB = db.getLessonAttendanceReceiptsByStudent('stu_B');
  assert.equal(listA.length, 1);
  assert.equal(listA[0].codigoValidacao, 'AUT-AULA-111111-2222');
  assert.equal(listB.length, 0);

  await db.deleteLessonAttendanceReceiptAsync('rcb_test_a', 'org_test', 'inst_1', 'Instrutor Teste');
  assert.equal(db.getLessonAttendanceReceiptsByStudent('stu_A').length, 0);
});

await runTest('5. Todos os veículos cadastrados do instrutor são retornados por db.getVehicles', () => {
  const v1: Vehicle = {
    id: 'veh_test_1',
    organizacaoId: 'org_veh',
    instrutorId: 'inst_veh',
    modelo: 'Fiat Mobi',
    placa: 'TDE-0E75',
    ano: 2024,
    tipo: 'CARRO',
    cambio: 'MANUAL',
    categoriaCnh: 'B',
    status: 'DISPONIVEL',
    kmAtual: 10000,
    proximaRevisaoKm: 20000
  };
  const v2: Vehicle = {
    id: 'veh_test_2',
    organizacaoId: 'org_veh',
    instrutorId: 'inst_veh',
    modelo: 'Hyundai HB20 Automático',
    placa: 'ABC-1D23',
    ano: 2025,
    tipo: 'CARRO',
    cambio: 'AUTOMATICO',
    categoriaCnh: 'B',
    status: 'DISPONIVEL',
    kmAtual: 5000,
    proximaRevisaoKm: 15000
  };
  const v3: Vehicle = {
    id: 'veh_test_3',
    organizacaoId: 'org_veh',
    instrutorId: 'inst_veh',
    modelo: 'Honda CG 160',
    placa: 'XYZ-9F88',
    ano: 2024,
    tipo: 'MOTO',
    cambio: 'MANUAL',
    categoriaCnh: 'A',
    status: 'DISPONIVEL',
    kmAtual: 3000,
    proximaRevisaoKm: 8000
  };
  db.saveVehicle(v1);
  db.saveVehicle(v2);
  db.saveVehicle(v3);

  const loaded = db.getVehicles('org_veh', 'inst_veh');
  assert.equal(loaded.length, 3, 'Deve retornar todos os 3 veículos cadastrados pelo instrutor');
});

await runTest('6. Conformidade UX/UI obrigatória no modal LessonAttendanceReceiptModal.tsx', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const modalPath = path.resolve(__dirname, '../src/components/common/LessonAttendanceReceiptModal.tsx');
  const src = fs.readFileSync(modalPath, 'utf8');

  assert.ok(src.includes('useEscapeKey('), 'Modal deve suportar fechamento via tecla Esc');
  assert.ok(src.includes('max-h-[92dvh]'), 'Modal deve respeitar limite vertical 92dvh');
  assert.ok(src.includes('overflow-y-auto'), 'Modal deve ter scroll interno');
  assert.ok(!src.includes('<datalist'), 'Não deve usar <datalist> que filtra e oculta veículos');
  assert.ok(src.includes('CUSTOM_VEHICLE_VALUE'), 'Deve oferecer opção de outro veículo manual no <select>');
  assert.ok(src.includes('lg:grid-cols-12'), 'Deve usar layout 2 colunas responsivo no desktop');
  assert.ok(src.includes('lg:hidden'), 'Deve oferecer navegação por abas no mobile');
});

console.log(`\n✓ Suíte concluída: ${passed}/6 testes aprovados.`);
process.exit(0);
