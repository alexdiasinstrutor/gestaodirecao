import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  filterInstructorsForStudentMap,
  normalizeAutonomousCategories,
  normalizeAutonomousVehicleTypes,
  resolveCoordinatesForLocation,
} from '../src/lib/geoService.ts';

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

test('Landing Page foca exclusivamente em Instrutores Autônomos e Alunos (sem CFC) e deixa claro que Aluno não paga nada', () => {
  assert.ok(landingSrc.includes('id="sobre"'), 'Seção Sobre a Plataforma ausente');
  assert.ok(landingSrc.includes('Para Instrutores Autônomos'), 'Benefícios para Instrutores ausentes');
  assert.ok(landingSrc.includes('100% Gratuito para Alunos'), 'Destaque de gratuidade para alunos ausente');
  assert.ok(landingSrc.includes('você não paga nada'), 'Aviso explícito de gratuidade para alunos ausente');
  const visibleLanding = landingSrc.replace(/filter\(\(f\) => !\/cfc\|autoescola\/i\.test\(f\)\)/g, '');
  assert.equal(/\bCFCs?\b/i.test(visibleLanding), false, 'Landing Page não deve mencionar CFC');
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

test('App.tsx mantém / direto no Login e separa o Site em /site (ou domínio com VITE_DEFAULT_PUBLIC_VIEW=LANDING)', () => {
  assert.ok(appSrc.includes('<PublicLandingPage'), 'App.tsx deve renderizar PublicLandingPage');
  assert.ok(appSrc.includes("path.startsWith('/site')"), 'Rota dedicada /site ausente');
  assert.ok(appSrc.includes("VITE_DEFAULT_PUBLIC_VIEW === 'LANDING'"), 'Suporte a domínio dedicado na Vercel ausente');
  assert.ok(appSrc.includes('<InstructorLocatorMapModal'), 'Ache um Instrutor deve abrir o mapa real do app');
  assert.ok(appSrc.includes("setPostLoginTargetTab('GEO_DEMAND')"), 'Localize um Aluno deve redirecionar para GEO_DEMAND pós-login');
  assert.ok(appSrc.includes('initialPlanId={selectedRegisterPlanId}'), 'Escolha de plano deve pré-selecionar o plano no InstructorRegisterModal');
  assert.ok(instModalSrc.includes('initialPlanId?: SaaSPlanType'), 'InstructorRegisterModal deve aceitar initialPlanId');
});

test('Preços padrão dos planos SaaS configurados para 19,90 (Básico), 39,90 (Avançado) e 59,90 (Master) com alunos ilimitados e WhatsApp de atendimento', () => {
  const saasSrc = fs.readFileSync(path.join(root, 'src/lib/saasPlans.ts'), 'utf8');
  assert.ok(saasSrc.includes('precoSugeridoMensalCentavos: 1990'), 'Preço Básico deve ser 19,90');
  assert.ok(saasSrc.includes('precoSugeridoMensalCentavos: 3990'), 'Preço Avançado deve ser 39,90');
  assert.ok(saasSrc.includes('precoSugeridoMensalCentavos: 5990'), 'Preço Master deve ser 59,90');
  assert.ok(landingSrc.includes('wa.me/5531993963275'), 'Link WhatsApp do atendimento +5531993963275 ausente');
});

test('Busca de instrutores autônomos no site restringe categorias a A e B (Resolução CONTRAN nº 1.020/2025)', () => {
  const locatorSrc = fs.readFileSync(
    path.join(root, 'src/components/auth/InstructorLocatorMapModal.tsx'),
    'utf8'
  );
  assert.ok(landingSrc.includes('(A e B)'), 'Landing Page deve informar categorias (A e B) para autônomos');
  assert.equal(
    landingSrc.includes('(A, B, AB, C, D, E)'),
    false,
    'Landing Page não deve listar categorias C, D e E para instrutores autônomos'
  );
  assert.ok(
    locatorSrc.includes("c.value === 'A' || c.value === 'B'"),
    'InstructorLocatorMapModal deve filtrar CNH_CATEGORIES exclusivamente para A e B'
  );
  assert.equal(
    locatorSrc.includes('value="CAMINHAO"') || locatorSrc.includes('value="ONIBUS"'),
    false,
    'InstructorLocatorMapModal não deve exibir opções de Caminhão ou Ônibus'
  );

  assert.deepEqual(normalizeAutonomousCategories(['B', 'AB', 'D', 'C']), ['A', 'B']);
  assert.deepEqual(normalizeAutonomousVehicleTypes(['CARRO', 'ONIBUS'], ['B', 'D']), ['CARRO']);

  const refCoords = resolveCoordinatesForLocation({ cidade: 'Betim', estado: 'MG' });
  const makeCandidate = (id: string, cats: any[]) => ({
    instructor: {
      id,
      organizacaoId: `org_${id}`,
      nome: `Instrutor ${id}`,
      email: `${id}@direcao.com.br`,
      papel: 'INSTRUTOR' as const,
      telefone: '(31) 99999-0000',
      cpfUltimos4: '0000',
      cpfFingerprint: `fp_${id}`,
      twoFactorAtivo: false,
    },
    coverage: {
      instrutorId: id,
      organizacaoId: `org_${id}`,
      raioAtendimentoKm: 20,
      cidadeBase: 'Betim',
      estadoBase: 'MG',
      cidadesAtendidas: ['Betim'],
      bairrosAtendidos: ['Centro'],
      categoriasAtendidas: cats,
      tiposVeiculo: normalizeAutonomousVehicleTypes([], cats),
      tipoCambio: 'AMBOS' as const,
      latitude: refCoords.latitude,
      longitude: refCoords.longitude,
      atualizadoEm: new Date().toISOString(),
    },
    packages: [],
  });

  const candidates = [
    makeCandidate('inst_a', ['A']),
    makeCandidate('inst_b', ['B']),
    makeCandidate('inst_ab', ['AB']),
  ];

  const onlyA = filterInstructorsForStudentMap(candidates, {
    referenceCoords: refCoords,
    maxDistanceKm: 20,
    categoriaFiltro: 'A',
  }).map((r) => r.instructor.id);
  assert.deepEqual(onlyA, ['inst_a', 'inst_ab']);

  const onlyB = filterInstructorsForStudentMap(candidates, {
    referenceCoords: refCoords,
    maxDistanceKm: 20,
    categoriaFiltro: 'B',
  }).map((r) => r.instructor.id);
  assert.deepEqual(onlyB, ['inst_b', 'inst_ab']);
});

console.log(`\nTotal QA Landing Page: ${passed} teste(s) aprovado(s).`);
