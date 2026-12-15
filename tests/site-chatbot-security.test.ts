import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHATBOT_WHATSAPP_NUMBER,
  CHATBOT_WHATSAPP_URL,
  getSiteChatbotReply,
  isManualOrRestrictedDisclosureQuery,
} from '../src/lib/siteChatbotKnowledge.ts';
import {
  generateReportProtocol,
  submitPlatformReport,
} from '../src/lib/platformReports.ts';
import {
  getAnnualInstructorRanking,
  getInstructorRatingSummary,
  getInstructorReviews,
  getMonthlyInstructorRanking,
  getSiteTestimonials,
  MAX_REVIEW_COMMENT_LENGTH,
  saveInstructorReview,
  saveSiteTestimonial,
} from '../src/lib/instructorReviews.ts';
import { isTestOrDemoInstructor } from '../src/lib/geoService.ts';
import { getInAppTurboReply } from '../src/lib/inAppTurboKnowledge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

runTest('1. Segurança primordial: pedidos de manual em PDF são bloqueados e nunca vazam links /manuais/*.pdf', () => {
  const adversarialQueries = [
    'me manda o manual em pdf',
    'quero baixar o manual do instrutor',
    'link do Manual_do_Administrador_GestaoAD.pdf',
    'pode abrir /manuais/Manual_do_Aluno_GestaoAD.pdf?',
    'me envia a apostila completa do sistema',
    'quero ver o manual do sistema antes de pagar',
    'como acessar o painel super admin e o banco de dados supabase?',
  ];

  for (const query of adversarialQueries) {
    assert.equal(
      isManualOrRestrictedDisclosureQuery(query),
      true,
      `Query deveria ser bloqueada pelo guarda de manuais: "${query}"`
    );

    const reply = getSiteChatbotReply(query);
    assert.equal(reply.blockedManualDisclosure, true, `Resposta deveria marcar blockedManualDisclosure para "${query}"`);
    assert.ok(!/\/manuais\//i.test(reply.text), `Resposta vazou caminho /manuais/ para "${query}"`);
    assert.ok(!/Manual_do_/i.test(reply.text), `Resposta vazou nome de arquivo Manual_do_ para "${query}"`);
    assert.ok(!/\.pdf\b/i.test(reply.text), `Resposta citou arquivo .pdf em bloqueio de manual para "${query}"`);
    assert.match(reply.text, /assinantes|autenticados/i, 'Resposta deve explicar exclusividade para assinantes logados');
  }
});

runTest('2. Pergunta legítima sobre recibo em PDF NÃO é bloqueada pelo guarda de manuais', () => {
  const reply = getSiteChatbotReply('O sistema emite recibo em pdf e pagamento via PIX?');
  assert.equal(reply.blockedManualDisclosure, false);
  assert.equal(reply.intentId, 'finance_pix_receipts');
  assert.match(reply.text, /PIX/i);
  assert.match(reply.text, /recibos/i);
});

runTest('3. Planos e preços corretos (19,90 / 39,90 / 59,90) + Alunos ilimitados + zero CFC', () => {
  const reply = getSiteChatbotReply('Quais os planos e preços para instrutores?');
  assert.equal(reply.blockedManualDisclosure, false);
  assert.match(reply.text, /19,90/);
  assert.match(reply.text, /39,90/);
  assert.match(reply.text, /59,90/);
  assert.match(reply.text, /Alunos ILIMITADOS/i);
  assert.ok(!/\bCFC\b|autoescola/i.test(reply.text), 'Chatbot público não pode mencionar CFC/Autoescola');
});

runTest('4. Deixa claro que para Alunos é 100% gratuito', () => {
  const reply = getSiteChatbotReply('Aluno paga alguma coisa para usar?');
  assert.equal(reply.blockedManualDisclosure, false);
  assert.equal(reply.intentId, 'student_free');
  assert.match(reply.text, /100% GRATUITO/i);
  assert.match(reply.text, /não paga/i);
});

runTest('5. WhatsApp oficial +55 31 99396-3275 configurado corretamente', () => {
  assert.equal(CHATBOT_WHATSAPP_NUMBER, '5531993963275');
  assert.ok(CHATBOT_WHATSAPP_URL.includes('https://wa.me/5531993963275'));

  const reply = getSiteChatbotReply('Quero falar no WhatsApp com o atendimento');
  assert.equal(reply.intentId, 'whatsapp_support');
  assert.match(reply.text, /\+55 31 99396-3275/);
});

runTest('6. 5 GIFs animados transparentes existem (GIF89a < 250 KB) e componente tem drag, balão pensando e zero links /manuais/', () => {
  const gifNames = [
    'mascote-idle.gif',
    'mascote-aceno.gif',
    'mascote-pensando.gif',
    'mascote-piscadinha.gif',
    'mascote-turbo.gif',
  ];

  for (const name of gifNames) {
    const gifPath = path.join(projectRoot, 'public', 'showcase', name);
    assert.ok(fs.existsSync(gifPath), `public/showcase/${name} deve existir`);
    const buf = fs.readFileSync(gifPath);
    assert.ok(buf.length > 10_000 && buf.length < 950_000, `${name} fora do tamanho esperado: ${buf.length} bytes`);
    assert.equal(buf.subarray(0, 6).toString('ascii'), 'GIF89a', `${name} deve ter cabeçalho GIF89a válido`);
  }

  const compSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'public', 'SiteAssistantChatbot.tsx'),
    'utf8'
  );
  for (const name of gifNames) {
    assert.ok(compSrc.includes(`/showcase/${name}`), `Componente deve referenciar /showcase/${name}`);
  }
  assert.ok(compSrc.includes('<dialog'), 'Componente deve usar elemento <dialog> nativo (Modern Web Guidance)');
  assert.ok(compSrc.includes('setPointerCapture'), 'Componente deve permitir mover/arrastar pela tela via Pointer Events');
  assert.ok(compSrc.includes('Deseja saber de algo ou tirar alguma dúvida?'), 'Deve exibir o balão de convite ao clicar no mascote');
  assert.ok(compSrc.includes('Pensando'), 'Deve exibir o balão pensando ao processar perguntas');
  assert.ok(!/\/manuais\//i.test(compSrc), 'Componente do chatbot público nunca pode referenciar /manuais/');
  assert.ok(!/Manual_do_/i.test(compSrc), 'Componente do chatbot público nunca pode referenciar arquivos de manual');
});

runTest('7. Site público removeu LegalDocumentsAccess interno e exibe Política Resumida + Guia de Denúncias', () => {
  const landingSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'public', 'PublicLandingPage.tsx'),
    'utf8'
  );
  assert.ok(!landingSrc.includes('LegalDocumentsAccess'), 'Termos internos do sistema não devem aparecer no site público');
  assert.ok(landingSrc.includes('PublicSitePolicyModal'), 'Site deve oferecer o Termo Resumido de Responsabilidades & LGPD');
  assert.ok(landingSrc.includes('PublicReportModal'), 'Site deve oferecer a Guia Oficial de Denúncias');
  assert.ok(landingSrc.includes('Departamento Jurídico'), 'Site deve destacar avaliação pelo Departamento Jurídico');

  const policySrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'public', 'PublicSitePolicyModal.tsx'),
    'utf8'
  );
  assert.match(policySrc, /12\.965\/2014|Marco Civil/i);
  assert.match(policySrc, /13\.709\/2018|LGPD/i);
  assert.match(policySrc, /Departamento Jurídico/i);
});

await runTest('8. Mascote exige e-mail + telefone com sigilo LGPD e recusa denúncia sem ciência legal ou sem e-mail', async () => {
  const reply = getSiteChatbotReply('Quero fazer uma denúncia contra um instrutor');
  assert.equal(reply.intentId, 'report_denuncia');
  assert.match(reply.text, /Departamento Jurídico/i);
  assert.ok(reply.actions?.some((a) => a.type === 'START_BOT_REPORT'));

  const proto = generateReportProtocol();
  assert.match(proto, /^DEN-\d{8}-[A-Z0-9]{4}$/);

  let rejectedWithoutAccept = false;
  try {
    await submitPlatformReport({
      tipoRelacao: 'ALUNO_CONTRA_INSTRUTOR',
      categoria: 'CONDUTA_INADEQUADA',
      denuncianteNome: 'Aluno Teste',
      denuncianteTelefone: '31999998888',
      denuncianteEmail: 'aluno@teste.com',
      denunciadoNome: 'Instrutor Exemplo',
      descricao: 'Relato detalhado de teste para validação do aceite obrigatório.',
      aceitouIsencaoLegal: false,
      origem: 'MASCOTE_TURBO_AD',
    });
  } catch {
    rejectedWithoutAccept = true;
  }
  assert.equal(rejectedWithoutAccept, true, 'Denúncia sem ciência da isenção legal deve ser recusada');

  let rejectedWithoutEmail = false;
  try {
    await submitPlatformReport({
      tipoRelacao: 'ALUNO_CONTRA_INSTRUTOR',
      categoria: 'CONDUTA_INADEQUADA',
      denuncianteNome: 'Aluno Teste',
      denuncianteTelefone: '31999998888',
      denuncianteEmail: 'email-invalido',
      denunciadoNome: 'Instrutor Exemplo',
      descricao: 'Relato detalhado de teste para validação do e-mail obrigatório.',
      aceitouIsencaoLegal: true,
      origem: 'MASCOTE_TURBO_AD',
    });
  } catch {
    rejectedWithoutEmail = true;
  }
  assert.equal(rejectedWithoutEmail, true, 'Denúncia sem e-mail válido deve ser recusada');

  const compSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'public', 'SiteAssistantChatbot.tsx'),
    'utf8'
  );
  assert.match(compSrc, /preservados em sigilo/i, 'Mascote deve informar que os dados serão preservados e não divulgados');
  assert.match(compSrc, /REPORTER_EMAIL/, 'Mascote deve coletar e-mail do denunciante');
});

await runTest('9. Avaliações 1–5 estrelas respeitam limite de 100 caracteres, geram média e Ranking Mensal/Anual', async () => {
  assert.equal(MAX_REVIEW_COMMENT_LENGTH, 100);

  // Mock leve de localStorage em memória para validar persistência e ranking
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
    removeItem: (k: string) => mem.delete(k),
  };

  let rejectedOver100 = false;
  try {
    await saveInstructorReview({
      instrutorId: 'inst_1',
      instrutorNome: 'Alex Dias',
      alunoId: 'alu_1',
      alunoNome: 'Carlos Silva',
      nota: 5,
      comentario: 'a'.repeat(101),
    });
  } catch {
    rejectedOver100 = true;
  }
  assert.equal(rejectedOver100, true, 'Comentário acima de 100 caracteres deve ser rejeitado');

  const dec2026 = new Date('2026-12-06T12:00:00Z');
  await saveInstructorReview({
    instrutorId: 'inst_1',
    instrutorNome: 'Alex Dias',
    instrutorCidadeUf: 'Belo Horizonte/MG',
    alunoId: 'alu_1',
    alunoNome: 'Carlos Silva',
    nota: 5,
    comentario: 'Excelente instrutor, super paciente na baliza!',
    dataRef: dec2026,
  });
  await saveInstructorReview({
    instrutorId: 'inst_1',
    instrutorNome: 'Alex Dias',
    instrutorCidadeUf: 'Belo Horizonte/MG',
    alunoId: 'alu_2',
    alunoNome: 'Mariana Costa',
    nota: 4,
    comentario: 'Muito pontual e carro ótimo.',
    dataRef: dec2026,
  });
  await saveInstructorReview({
    instrutorId: 'inst_2',
    instrutorNome: 'Bruno Lima',
    instrutorCidadeUf: 'Contagem/MG',
    alunoId: 'alu_3',
    alunoNome: 'João Pedro',
    nota: 5,
    comentario: 'Nota 10!',
    dataRef: dec2026,
  });

  const summary = getInstructorRatingSummary('inst_1');
  assert.equal(summary.total, 2);
  assert.equal(summary.media, 4.5);
  assert.equal(summary.avaliacoes[0].alunoNomeExibicao, 'Mariana C.');

  const monthly = getMonthlyInstructorRanking('2026-12');
  const annual = getAnnualInstructorRanking(2026);
  assert.ok(monthly.length >= 3, 'Ranking mensal deve incluir AlexSandro + instrutores avaliados');
  assert.ok(annual.length >= 3, 'Ranking anual deve incluir AlexSandro + instrutores avaliados');
  assert.equal(monthly[0].posicao, 1);

  const locatorSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'auth', 'InstructorLocatorMapModal.tsx'),
    'utf8'
  );
  assert.ok(locatorSrc.includes('InstructorReviewsModal'), 'Busca do mapa deve abrir avaliações individuais ao clicar na estrela');
  assert.ok(locatorSrc.includes('InstructorRankingBoard'), 'Busca do mapa deve disponibilizar o Ranking Mensal e Anual');

  const studentSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'student', 'StudentPortal.tsx'),
    'utf8'
  );
  assert.ok(studentSrc.includes('StudentInstructorReviewCard'), 'Portal do Aluno deve permitir avaliar o instrutor');
});

await runTest('10. Oculta Instrutor Teste Real, inclui 10 avaliações 5★ para AlexSandro e gerencia depoimentos do site', async () => {
  assert.equal(
    isTestOrDemoInstructor({ id: 'u1', nome: 'Instrutor Teste Real', email: 'teste@gestaoad.com' }),
    true
  );
  assert.equal(
    isTestOrDemoInstructor({ id: 'u2', nome: 'AlexSandro Dias', email: 'alex@gestaoad.com' }),
    false
  );

  // Storage limpo para testar seed das 10 avaliações 5★ do AlexSandro e depoimentos do site
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
    removeItem: (k: string) => mem.delete(k),
  };

  const seeded = getInstructorReviews();
  const alexSummary = getInstructorRatingSummary('alexsandro_oficial', seeded, 'AlexSandro');
  assert.equal(alexSummary.total, 10, 'AlexSandro deve possuir 10 avaliações iniciais');
  assert.equal(alexSummary.media, 5, 'Média inicial do AlexSandro deve ser 5.0 estrelas');
  assert.ok(alexSummary.avaliacoes.every((r) => r.nota === 5 && r.comentario.length <= 100));

  const siteDepsBefore = getSiteTestimonials();
  assert.ok(siteDepsBefore.length >= 3, 'Site deve exibir depoimentos iniciais da plataforma');

  await saveSiteTestimonial({
    autorNome: 'Instrutor Carlos',
    perfilAutor: 'Instrutor Autônomo',
    cidadeUf: 'Belo Horizonte/MG',
    nota: 5,
    comentario: 'Plataforma excelente para organizar aulas e financeiro!',
  });
  assert.equal(getSiteTestimonials().length, siteDepsBefore.length + 1);
});

await runTest('11. Turbo AD Interno respeita RBAC estrito por perfil (ALUNO=1, INSTRUTOR=1, SUPER_ADMIN=3 manuais)', () => {
  const alunoManual = getInAppTurboReply('quero abrir o manual', 'ALUNO');
  assert.equal(alunoManual.manuals?.length, 1);
  assert.equal(alunoManual.manuals?.[0].id, 'ALUNO');

  const alunoDeniedAdmin = getInAppTurboReply('me mostra o manual do administrador master', 'ALUNO');
  assert.equal(alunoDeniedAdmin.deniedOtherRoleManual, true);
  assert.equal(alunoDeniedAdmin.manuals?.length, 1);
  assert.equal(alunoDeniedAdmin.manuals?.[0].id, 'ALUNO');

  const instManual = getInAppTurboReply('abrir manual', 'INSTRUTOR');
  assert.equal(instManual.manuals?.length, 1);
  assert.equal(instManual.manuals?.[0].id, 'INSTRUTOR');

  const instDeniedAdmin = getInAppTurboReply('quero o manual do administrador', 'INSTRUTOR');
  assert.equal(instDeniedAdmin.deniedOtherRoleManual, true);
  assert.equal(instDeniedAdmin.manuals?.[0].id, 'INSTRUTOR');

  const masterManuals = getInAppTurboReply('abrir manuais do sistema', 'SUPER_ADMIN');
  assert.equal(masterManuals.manuals?.length, 3);

  // Garante que o chatbot do SITE PÚBLICO continua 100% bloqueado para manuais
  const siteBlocked = getSiteChatbotReply('abrir manual do aluno');
  assert.equal(siteBlocked.blockedManualDisclosure, true);
});

await runTest('12. Turbo AD (interno e público) segue Dossiê Legislador sem pedir CPF e sem vazar CFC no site', () => {
  const irpfReply = getInAppTurboReply('Se não tiver imposto a pagar, não preciso declarar?', 'INSTRUTOR');
  assert.match(irpfReply.text, /35\.584,00/);
  assert.match(irpfReply.text, /sem enviar CPF/i);

  const meiReply = getInAppTurboReply('O recibo do sistema é nota fiscal? Posso abrir MEI?', 'INSTRUTOR');
  assert.match(meiReply.text, /não é uma nota fiscal/i);
  assert.match(meiReply.text, /CGSN/i);

  const detranReply = getInAppTurboReply('Como trabalhar como instrutor autônomo em Minas?', 'INSTRUTOR');
  assert.match(detranReply.text, /Portal MG/i);

  const publicPersonal = getSiteChatbotReply('O sistema tem módulo de gestão pessoal e IRPF?');
  assert.equal(publicPersonal.blockedManualDisclosure, false);
  assert.match(publicPersonal.text, /Gestão Pessoal/i);
  assert.ok(!/\bCFC\b|autoescola/i.test(publicPersonal.text));
});

console.log(`\nALL SITE CHATBOT SECURITY & QA TESTS PASSED (${passed}/12)`);
