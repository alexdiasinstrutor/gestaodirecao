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

test('Todos os 3 PDFs existem em public/manuais e manuais/, possuem cabeçalho PDF válido, tamanho idêntico e contagem exata v9.5', () => {
  const rootDir = path.resolve(process.cwd());
  for (const manual of Object.values(SYSTEM_MANUALS)) {
    const publicPath = path.join(rootDir, 'public', 'manuais', manual.fileName);
    const docsPath = path.join(rootDir, 'manuais', manual.fileName);
    assert.equal(fs.existsSync(publicPath), true, `Arquivo ausente: ${publicPath}`);
    assert.equal(fs.existsSync(docsPath), true, `Arquivo ausente: ${docsPath}`);
    assert.equal(
      fs.statSync(publicPath).size,
      fs.statSync(docsPath).size,
      `Tamanho divergente entre public/manuais e manuais para ${manual.fileName}`
    );
    const buf = fs.readFileSync(publicPath);
    const header = buf.subarray(0, 5).toString('ascii');
    assert.equal(header, '%PDF-', `Cabeçalho PDF inválido em ${publicPath}`);
    const pageMatches = buf.toString('latin1').match(/\/Type\s*\/Page\b/g) || [];
    assert.equal(
      pageMatches.length,
      manual.pages,
      `Contagem de páginas divergente em ${manual.fileName}: PDF=${pageMatches.length}, SYSTEM_MANUALS=${manual.pages}`
    );
    assert.match(manual.subtitle, /v9\.5/, `Subtítulo deve referenciar v9.5 em ${manual.id}`);
  }
});

test('Manual dedicado do Módulo Contábil & NFS-e existe em manuais/ e public/manuais/ com 14 páginas e cabeçalho PDF válido', () => {
  const rootDir = path.resolve(process.cwd());
  const fileName = 'Manual_Modulo_Contabil_NFSe_GestaoAD.pdf';
  const publicPath = path.join(rootDir, 'public', 'manuais', fileName);
  const docsPath = path.join(rootDir, 'manuais', fileName);
  assert.equal(fs.existsSync(publicPath), true, `Arquivo ausente: ${publicPath}`);
  assert.equal(fs.existsSync(docsPath), true, `Arquivo ausente: ${docsPath}`);
  assert.equal(fs.statSync(publicPath).size, fs.statSync(docsPath).size, 'Tamanhos divergentes no manual contábil');
  const buf = fs.readFileSync(publicPath);
  assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-', 'Cabeçalho PDF inválido no manual contábil');
  const pageMatches = buf.toString('latin1').match(/\/Type\s*\/Page\b/g) || [];
  assert.equal(pageMatches.length, 14, `Contagem esperada: 14 páginas, obtida: ${pageMatches.length}`);
});

console.log(`\nTotal: ${passed} teste(s) aprovado(s).`);
