import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canAccessManual,
  getAuthorizedManualsForRole,
  SYSTEM_MANUALS,
} from '../src/lib/systemManuals';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('ALUNO acessa exclusivamente o Manual do Aluno', () => {
  const manuals = getAuthorizedManualsForRole('ALUNO');
  assert.deepEqual(
    manuals.map((m) => m.id),
    ['ALUNO']
  );
  assert.equal(canAccessManual('ALUNO', 'ALUNO'), true);
  assert.equal(canAccessManual('ALUNO', 'INSTRUTOR'), false);
  assert.equal(canAccessManual('ALUNO', 'ADMIN'), false);
});

test('INSTRUTOR acessa exclusivamente o Manual do Instrutor', () => {
  const manuals = getAuthorizedManualsForRole('INSTRUTOR');
  assert.deepEqual(
    manuals.map((m) => m.id),
    ['INSTRUTOR']
  );
  assert.equal(canAccessManual('INSTRUTOR', 'INSTRUTOR'), true);
  assert.equal(canAccessManual('INSTRUTOR', 'ALUNO'), false);
  assert.equal(canAccessManual('INSTRUTOR', 'ADMIN'), false);
});

test('ADMIN_ORG acessa exclusivamente o Manual do Instrutor', () => {
  const manuals = getAuthorizedManualsForRole('ADMIN_ORG');
  assert.deepEqual(
    manuals.map((m) => m.id),
    ['INSTRUTOR']
  );
  assert.equal(canAccessManual('ADMIN_ORG', 'INSTRUTOR'), true);
  assert.equal(canAccessManual('ADMIN_ORG', 'ADMIN'), false);
});

test('SUPER_ADMIN (Administrador Master) acessa todos os 3 manuais', () => {
  const manuals = getAuthorizedManualsForRole('SUPER_ADMIN');
  assert.deepEqual(
    manuals.map((m) => m.id),
    ['ADMIN', 'INSTRUTOR', 'ALUNO']
  );
  assert.equal(canAccessManual('SUPER_ADMIN', 'ADMIN'), true);
  assert.equal(canAccessManual('SUPER_ADMIN', 'INSTRUTOR'), true);
  assert.equal(canAccessManual('SUPER_ADMIN', 'ALUNO'), true);
});

test('Usuário sem perfil autenticado não recebe manuais', () => {
  assert.deepEqual(getAuthorizedManualsForRole(null), []);
  assert.deepEqual(getAuthorizedManualsForRole(undefined), []);
});

test('Todos os 3 PDFs existem em public/manuais e manuais/ e possuem cabeçalho PDF válido', () => {
  const rootDir = path.resolve(process.cwd());
  for (const manual of Object.values(SYSTEM_MANUALS)) {
    const publicPath = path.join(rootDir, 'public', 'manuais', manual.fileName);
    const docsPath = path.join(rootDir, 'manuais', manual.fileName);
    assert.equal(fs.existsSync(publicPath), true, `Arquivo ausente: ${publicPath}`);
    assert.equal(fs.existsSync(docsPath), true, `Arquivo ausente: ${docsPath}`);
    const header = fs.readFileSync(publicPath).subarray(0, 5).toString('ascii');
    assert.equal(header, '%PDF-', `Cabeçalho PDF inválido em ${publicPath}`);
  }
});

console.log(`\nTotal: ${passed} teste(s) aprovado(s).`);
