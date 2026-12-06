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
    assert.ok(buf.length > 10_000 && buf.length < 250_000, `${name} fora do tamanho esperado: ${buf.length} bytes`);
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

await runTest('8. Mascote responde sobre denúncias/isenção e serviço protocola denúncia exigindo ciência legal', async () => {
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
      denunciadoNome: 'Instrutor Exemplo',
      descricao: 'Relato detalhado de teste para validação do aceite obrigatório.',
      aceitouIsencaoLegal: false,
      origem: 'MASCOTE_TURBO_AD',
    });
  } catch {
    rejectedWithoutAccept = true;
  }
  assert.equal(rejectedWithoutAccept, true, 'Denúncia sem ciência da isenção legal deve ser recusada');
});

console.log(`\nALL SITE CHATBOT SECURITY & QA TESTS PASSED (${passed}/8)`);
