import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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

const root = process.cwd();
const landingSrc = fs.readFileSync(path.join(root, 'src/components/public/PublicLandingPage.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
const instModalSrc = fs.readFileSync(path.join(root, 'src/components/auth/InstructorRegisterModal.tsx'), 'utf8');

test('GoogleChrome/modern-web-guidance instalado em .agents/skills/modern-web-guidance', () => {
  const skillFile = path.join(
    root,
    '.agents/skills/modern-web-guidance/skills/modern-web-guidance/SKILL.md'
  );
  assert.equal(fs.existsSync(skillFile), true, 'SKILL.md do modern-web-guidance não encontrado');
});

test('Todas as 4 imagens otimizadas do showcase existem em public/showcase (< 250 KB cada)', () => {
  for (const img of ['hero-painel.jpg', 'mapa-instrutores.jpg', 'portal-aluno.jpg', 'recibo-aula.jpg']) {
    const full = path.join(root, 'public/showcase', img);
    assert.equal(fs.existsSync(full), true, `Imagem ausente: ${full}`);
    const buf = fs.readFileSync(full);
    assert.equal(buf[0], 0xff, `Cabeçalho JPEG inválido em ${img}`);
    assert.equal(buf[1], 0xd8, `Cabeçalho JPEG inválido em ${img}`);
    assert.ok(buf.length < 250 * 1024, `Imagem muito pesada para web (${buf.length} bytes): ${img}`);
  }
});

test('Landing Page contempla Sobre (Instrutor/Aluno/CFC), Ache um Instrutor, Localize um Aluno e Planos ao vivo', () => {
  assert.ok(landingSrc.includes('id="sobre"'), 'Seção Sobre a Plataforma ausente');
  assert.ok(landingSrc.includes('Para Instrutores Autônomos'), 'Benefícios para Instrutores ausentes');
  assert.ok(landingSrc.includes('Para Alunos e Candidatos à CNH'), 'Benefícios para Alunos ausentes');
  assert.ok(landingSrc.includes('Para Autoescolas e CFCs'), 'Benefícios para CFCs ausentes');
  assert.ok(landingSrc.includes('id="ache-instrutor"'), 'Seção Ache um Instrutor ausente');
  assert.ok(landingSrc.includes('id="localize-aluno"'), 'Seção Localize um Aluno ausente');
  assert.ok(landingSrc.includes('id="planos"'), 'Seção Planos & Cadastro ausente');
  assert.ok(landingSrc.includes('syncSaaSPlans'), 'Planos na Landing Page devem sincronizar com a nuvem');
  assert.ok(landingSrc.includes('SAAS_PLANS_UPDATED_EVENT'), 'Landing Page deve reagir a atualizações de planos');
});

test('Conformidade Modern Web Guidance (LCP fetchPriority, lazy loading, clamp, dvh e details acessível)', () => {
  assert.ok(landingSrc.includes('fetchPriority="high"'), 'Hero LCP deve usar fetchPriority="high"');
  assert.ok(landingSrc.includes('loading="lazy"'), 'Imagens abaixo da dobra devem usar loading="lazy"');
  assert.ok(landingSrc.includes('clamp('), 'Tipografia responsiva deve usar clamp()');
  assert.ok(landingSrc.includes('min-h-dvh'), 'Viewport responsivo deve usar dvh');
  assert.ok(landingSrc.includes('<details'), 'FAQ deve usar accordion nativo <details>');
  const jsxNoComments = landingSrc.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  assert.equal(/<summary[^>]*>(?:(?!<\/summary>)[\s\S])*<h[1-6]/i.test(jsxNoComments), false, 'Não colocar headings dentro de <summary>');
});

test('App.tsx integra Landing Page aos fluxos reais do app sem duplicação', () => {
  assert.ok(appSrc.includes('<PublicLandingPage'), 'App.tsx deve renderizar PublicLandingPage');
  assert.ok(appSrc.includes('<InstructorLocatorMapModal'), 'Ache um Instrutor deve abrir o mapa real do app');
  assert.ok(appSrc.includes("setPostLoginTargetTab('GEO_DEMAND')"), 'Localize um Aluno deve redirecionar para GEO_DEMAND pós-login');
  assert.ok(appSrc.includes('initialPlanId={selectedRegisterPlanId}'), 'Escolha de plano deve pré-selecionar o plano no InstructorRegisterModal');
  assert.ok(instModalSrc.includes('initialPlanId?: SaaSPlanType'), 'InstructorRegisterModal deve aceitar initialPlanId');
});

console.log(`\nTotal QA Landing Page: ${passed} teste(s) aprovado(s).`);
