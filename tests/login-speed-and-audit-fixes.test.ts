// Testes automatizados das melhorias de velocidade de login e das correções da auditoria.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Ambiente mínimo de browser para importar storage.ts em Node
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

const { syncFromSupabase, syncPublicBootstrapFromSupabase, syncAuthUserAndOrgForLogin } = await import('../src/lib/storage');
const { getInAppTurboReply } = await import('../src/lib/inAppTurboKnowledge');
const { isValidCityName, sanitizeCityDisplayName, resolveCoordinatesForLocation } = await import('../src/lib/geoService');

// 1) Contrato de singleflight & skipIfRecentMs de syncFromSupabase
const [r1, r2] = await Promise.all([
  syncFromSupabase(),
  syncFromSupabase({ skipIfRecentMs: 5000 }),
]);
assert.equal(r1.source, 'clean');
assert.equal(r2.source, 'clean');
assert.equal(typeof syncPublicBootstrapFromSupabase, 'function');
assert.equal(typeof syncAuthUserAndOrgForLogin, 'function');
console.log('✓ Singleflight e helpers de bootstrap/login de storage.ts validados');

// 2) TurboAD interno responde exatamente com regras IRPF 2026 (Lei 15.270/2025 + IN RFB 2.312/2026)
for (const role of ['SUPER_ADMIN', 'INSTRUTOR'] as const) {
  const reply = getInAppTurboReply('Quais as regras do IRPF 2026?', role);
  assert.equal(reply.intentId, 'instrutor_gestao_pessoal_irpf');
  assert.ok(reply.text.includes('15.270/2025'), 'Deve citar Lei nº 15.270/2025');
  assert.ok(reply.text.includes('35.584,00'), 'Deve citar IN RFB 2.312/2026 (35.584,00)');
  assert.ok(reply.text.includes('Regra de entrega ainda não validada'), 'Deve manter texto obrigatório do Dossiê Legislador');
}
console.log('✓ TurboAD interno (SUPER_ADMIN e INSTRUTOR) responde com Lei 15.270/2025 e IN RFB 2.312/2026');

// 3) Sanitização de nomes de cidade numéricos ("1486 / MG")
assert.equal(isValidCityName('1486'), false);
assert.equal(isValidCityName('   '), false);
assert.equal(isValidCityName('Betim'), true);
assert.equal(isValidCityName('São Paulo'), true);
assert.equal(sanitizeCityDisplayName('1486', 'MG'), 'Belo Horizonte');
assert.equal(resolveCoordinatesForLocation({ cidade: '1486', estado: 'MG' }).cidade, 'Belo Horizonte');
console.log('✓ Sanitização e validação de cidade em geoService.ts aprovadas');

// 4) Verificação de regressão estrutural nos componentes alterados
const liveViewSrc = fs.readFileSync(path.resolve('src/components/admin/SupabaseLiveView.tsx'), 'utf8');
assert.ok(!liveViewSrc.includes('{u.senhaTemporaria'), 'SupabaseLiveView não pode exibir senha em texto claro');
assert.ok(liveViewSrc.includes('Credencial no Banco'), 'Cabeçalho de credencial mascarada presente');

const studentsSrc = fs.readFileSync(path.resolve('src/components/instructor/StudentsView.tsx'), 'utf8');
assert.ok(
  studentsSrc.includes('useEscapeKey(() => setShowGeneralPaymentModal(false)'),
  'Relatório Geral de Pagamentos deve fechar com Escape'
);

const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
assert.ok(appSrc.includes('Voltar ao Painel Master'), 'Banner de retorno ao Painel Master deve existir em App.tsx');
assert.ok(appSrc.includes('syncPublicBootstrapFromSupabase'), 'App.tsx não deve rodar sync completo sem sessão');

const loginSrc = fs.readFileSync(path.resolve('src/components/auth/LoginScreen.tsx'), 'utf8');
assert.ok(loginSrc.includes('await syncAuthUserAndOrgForLogin()'), 'LoginScreen deve usar hidratação mínima no clique');
assert.ok(!loginSrc.includes('await syncFromSupabase()'), 'LoginScreen não pode bloquear login com syncFromSupabase() completo');
console.log('✓ Regressões estruturais (privacidade, Escape, Master return e login rápido) aprovadas');
console.log('=== Login speed & audit fixes: todos os testes passaram ===');
