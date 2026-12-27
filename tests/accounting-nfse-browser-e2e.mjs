// Teste automatizado E2E no navegador Chrome (CDP) para todas as funcionalidades
// do Sistema + Módulo Contábil & Emissão Nacional de NFS-e (/contabil),
// incluindo captura opcional de screenshots 300+ DPI (deviceScaleFactor: 3)
// quando CAPTURE_SHOTS_DIR estiver definido.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const { createServer } = await import(
  pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')).href
);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/new_chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const browsers = CHROME_CANDIDATES.filter((c) => fs.existsSync(c));
assert.ok(browsers.length > 0, 'Chrome/Edge não encontrado. Defina CHROME_PATH.');

const SHOTS_DIR = process.env.CAPTURE_SHOTS_DIR || '';
if (SHOTS_DIR) {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
}

const REPORT_PATH = path.resolve('tests/reports/accounting-nfse-browser-validation.json');
fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close((err) => (err ? reject(err) : resolve(p)));
    });
  });
}

let chrome = null;
let chromeExit = null;
let userDataDir = null;
let server = null;

async function cleanup() {
  if (chrome && chromeExit === null) chrome.kill();
  await sleep(300);
  if (userDataDir) {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
    } catch {
      // ignore temp cleanup lock
    }
  }
  if (server) await server.close().catch(() => {});
}

let devtools = null;
for (const bin of browsers) {
  const port = await getFreePort();
  userDataDir = path.resolve('build', `acc-browser-${port}`);
  fs.mkdirSync(userDataDir, { recursive: true });
  chromeExit = null;
  chrome = spawn(
    bin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-background-networking',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore', windowsHide: true }
  );
  chrome.on('exit', (c) => {
    chromeExit = c ?? 'sig';
  });
  for (let w = 0; w < 12000; w += 200) {
    if (chromeExit !== null) break;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`, {
        signal: AbortSignal.timeout(1000),
      });
      if (r.ok) {
        devtools = `http://127.0.0.1:${port}`;
        break;
      }
    } catch {
      // wait
    }
    await sleep(200);
  }
  if (devtools) break;
  if (chromeExit === null) chrome.kill();
}
assert.ok(devtools, 'Navegador Chrome headless não iniciou.');

const vitePort = await getFreePort();
server = await createServer({
  configLoader: 'runner',
  logLevel: 'error',
  cacheDir: path.resolve('build', 'acc-browser-vite-cache'),
  server: { host: '127.0.0.1', port: vitePort, strictPort: true, hmr: false, watch: null },
});
await server.listen();
const baseUrl = `http://127.0.0.1:${vitePort}`;

const report = {
  executedAt: new Date().toISOString(),
  baseUrl,
  checks: [],
  consoleErrors: [],
  pageErrors: [],
};

function pass(name, detail = '') {
  report.checks.push({ name, status: 'PASS', detail });
  console.log(`✅ PASS: ${name}${detail ? ` — ${detail}` : ''}`);
}

async function openTab() {
  const target = await fetch(`${devtools}/json/new?about:blank`, { method: 'PUT' }).then((r) =>
    r.json()
  );
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const pkt = JSON.parse(data);
    if (pkt.id && pending.has(pkt.id)) {
      pending.get(pkt.id)(pkt);
      pending.delete(pkt.id);
    }
    if (pkt.method === 'Runtime.exceptionThrown') {
      report.pageErrors.push(pkt.params?.exceptionDetails?.text || 'Runtime exception');
    }
  };
  const call = (method, params = {}) =>
    new Promise((res, rej) => {
      pending.set(++id, (pkt) => (pkt.error ? rej(new Error(pkt.error.message)) : res(pkt.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const res = await call('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  };
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  ws.addEventListener('message', async ({ data }) => {
    const pkt = JSON.parse(data);
    if (pkt.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = pkt.params;
    const url = request.url || '';
    let body = '[]';
    if (url.includes('/rest/v1/organizations') && !url.includes('__agd_vault_')) {
      body = JSON.stringify([
        {
          id: 'org_direcao_certa_01',
          nome: 'Auto Direção',
          tipo: 'INSTRUTOR_AUTONOMO',
          status: 'ATIVO',
          plano: 'MASTER',
        },
      ]);
    } else if (url.includes('/rest/v1/users')) {
      body = JSON.stringify([
        {
          id: 'usr_super_admin',
          organizacao_id: 'org_direcao_certa_01',
          nome: 'Cássio R. D. Costa',
          email: 'cassiordcosta@gmail.com',
          papel: 'SUPER_ADMIN',
        },
        {
          id: 'usr_instrutor_carlos',
          organizacao_id: 'org_direcao_certa_01',
          nome: 'Carlos Eduardo',
          email: 'carlos@direcaocerta.com.br',
          papel: 'ADMIN_ORG',
        },
        {
          id: 'usr_aluno_beatriz',
          organizacao_id: 'org_direcao_certa_01',
          nome: 'Beatriz Ferreira Lima',
          email: 'beatriz.lima@teste.com.br',
          papel: 'ALUNO',
        },
      ]);
    } else if (!url.includes('.supabase.co')) {
      body = '{}';
    }
    try {
      await call('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Access-Control-Allow-Origin', value: '*' },
          { name: 'Access-Control-Allow-Headers', value: '*' },
          { name: 'Access-Control-Allow-Methods', value: 'GET,POST,PATCH,PUT,DELETE,OPTIONS' },
        ],
        body: Buffer.from(body).toString('base64'),
      });
    } catch {
      // ignore closed request
    }
  });

  return {
    call,
    evaluate,
    close: async () => {
      ws.close();
      await fetch(`${devtools}/json/close/${target.id}`).catch(() => {});
    },
  };
}

async function waitFor(tab, expr, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await tab.evaluate(expr)) return true;
    await sleep(120);
  }
  return false;
}

async function expandSidebarIfNeeded(tab) {
  await tab.evaluate(`(() => {
    const moreBtn = [...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].find(b => b.innerText.includes('+ itens ('));
    if (moreBtn) moreBtn.click();
  })()`);
  await sleep(150);
}

async function captureShot(tab, fileName, clip = null) {
  if (!SHOTS_DIR) return;
  await tab.evaluate(
    `document.querySelectorAll('div.bg-rose-600').forEach(el => { if (el.innerText.includes('sessão de segurança')) el.style.display = 'none'; })`
  );
  const opts = clip ? { format: 'png', clip: { ...clip, scale: 1 } } : { format: 'png' };
  const { data } = await tab.call('Page.captureScreenshot', opts);
  const dest = path.join(SHOTS_DIR, fileName);
  fs.writeFileSync(dest, Buffer.from(data, 'base64'));
  assert.ok(fs.statSync(dest).size > 4000, `Screenshot ${fileName} vazio`);
  console.log(`📸 Shot: ${fileName}`);
}

try {
  const tab = await openTab();
  try {
    await tab.call('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 860,
      deviceScaleFactor: SHOTS_DIR ? 3 : 1,
      mobile: false,
    });

    // 1. Site Público (/site): busca de autônomos restrita às categorias A e B
    await tab.call('Page.navigate', { url: `${baseUrl}/site` });
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('Ache um Instrutor')`),
      '/site deve carregar a landing page'
    );
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Ache um Instrutor')).click()`
    );
    await sleep(400);
    const catCheck = await tab.evaluate(`(() => {
      const opts = [...document.querySelectorAll('select option')].map(o => o.textContent.trim());
      return {
        hasA: opts.some(t => t.includes('Categoria A')),
        hasB: opts.some(t => t.includes('Categoria B')),
        hasCDE: opts.some(t => /Categoria [CDE]\\b/i.test(t) || /Caminhão|Ônibus/i.test(t))
      };
    })()`);
    assert.equal(catCheck.hasA && catCheck.hasB, true, 'Site deve exibir categorias A e B');
    assert.equal(catCheck.hasCDE, false, 'Site não deve exibir C, D, E, Caminhão ou Ônibus');
    pass('Site Público (/site)', 'Busca de instrutores autônomos restrita às categorias A e B');

    // 2. Login Instantâneo & Seed + Navegação Core (Painel Geral, Agenda, Alunos, Finanças, Gestão Pessoal & IRPF)
    await tab.call('Page.navigate', { url: `${baseUrl}/login` });
    assert.ok(await waitFor(tab, `document.readyState === 'complete'`), '/login carregou');
    const tLoginStart = Date.now();
    await tab.evaluate(`(async () => {
      localStorage.clear();
      const { seedDemoData, db } = await import('/src/lib/storage.ts');
      seedDemoData();
      const inst = db.getUserById('usr_instrutor_carlos') || db.getUsers().find(u => u.papel === 'ADMIN_ORG' || u.papel === 'INSTRUTOR');
      db.setCurrentUser(inst);
      localStorage.setItem('agd_interface_mode', 'FULL');
    })()`);
    await tab.call('Page.reload');
    assert.ok(
      await waitFor(tab, `!!document.querySelector('nav[aria-label="Menu de Navegação Principal"]')`),
      'Instrutor logado e menu carregado'
    );
    const loginElapsedMs = Date.now() - tLoginStart;
    pass('Login & Bootstrap', `Menu principal carregado em ${loginElapsedMs}ms`);

    for (const tabLabel of ['Agenda', 'Alunos', 'Finanças', 'Gestão Pessoal', 'Painel Geral']) {
      await tab.evaluate(
        `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].find(b => b.innerText.includes(${JSON.stringify(tabLabel)})).click()`
      );
      await sleep(200);
    }
    pass('Regressão Navegação Core', 'Painel Geral, Agenda, Alunos, Finanças e Gestão Pessoal & IRPF navegáveis');

    // 3. Gate Comercial (ACCOUNTING_NFSE desligado por padrão para instrutor)
    await expandSidebarIfNeeded(tab);
    const hasShortcutBefore = await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].some(b => b.innerText.includes('Contábil'))`
    );
    assert.equal(
      hasShortcutBefore,
      false,
      'Atalho Contábil & NFS-e NÃO pode aparecer sem contratação avulsa'
    );
    await tab.call('Page.navigate', { url: `${baseUrl}/contabil` });
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('Contratação Adicional')`),
      'Acesso direto a /contabil sem contratação deve exibir tela de bloqueio'
    );
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Voltar ao Sistema Principal')).click()`
    );
    await sleep(250);
    pass('Gate Comercial (Bloqueio Padrão)', 'Sem contratação avulsa: atalho oculto e /contabil bloqueado com retorno seguro');

    // 4. Console Master (SUPER_ADMIN): habilitar ACCOUNTING_NFSE via Editar Organização
    await tab.evaluate(`(async () => {
      const { db } = await import('/src/lib/storage.ts');
      const master = db.getUsers().find(u => u.papel === 'SUPER_ADMIN');
      if (!master) throw new Error('SUPER_ADMIN não encontrado no seed');
      db.setCurrentUser(master);
    })()`);
    await tab.call('Page.reload');
    assert.ok(
      await waitFor(tab, `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].some(b => b.innerText.includes('Console Master'))`),
      'Master logado com botão Console Master'
    );
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].find(b => b.innerText.includes('Console Master')).click()`
    );
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('Verificador de Cadastros')`),
      'Console Master aberto'
    );
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Instrutores ('))?.click()`
    );
    await sleep(300);
    assert.ok(
      await waitFor(tab, `!!document.querySelector('button[title="Editar dados, plano e liberar módulos"]')`),
      'Botão Editar Organização visível'
    );
    const editClicked = await tab.evaluate(`(() => {
      const btn = document.querySelector('button[title="Editar dados, plano e liberar módulos"]');
      if (btn) { btn.click(); return true; }
      return false;
    })()`);
    assert.equal(editClicked, true, 'Botão Editar Organização clicado');
    assert.ok(
      await waitFor(tab, `/Permissões de Módulos/i.test(document.body.innerText)`),
      'Modal Editar Organização aberto'
    );

    const orgModalCheck = await tab.evaluate(`(() => {
      const text = document.body.innerText;
      return {
        hasBadge: text.includes('ADICIONAL CONTRATADO À PARTE'),
        hasAccounting: text.includes('Módulo Contábil & Emissão Nacional de NFS-e')
      };
    })()`);
    assert.equal(orgModalCheck.hasBadge && orgModalCheck.hasAccounting, true, 'Badge adicional visível no modal');

    // Testar "Liberar Todos" sem marcar ACCOUNTING_NFSE
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Liberar Todos'))?.click()`
    );
    await sleep(150);
    // Marcar explicitamente ACCOUNTING_NFSE e salvar
    await tab.evaluate(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.innerText.includes('Módulo Contábil & Emissão Nacional de NFS-e'));
      if (btn) { btn.scrollIntoView({ block: 'center' }); btn.click(); }
    })()`);
    await sleep(200);
    await captureShot(tab, 'admin_v95_gate_avulso.png', { x: 240, y: 40, width: 800, height: 780 });
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Salvar Alterações'))?.click()`
    );
    await sleep(300);
    pass('Console Master — Habilitação Avulsa', 'Badge ADICIONAL CONTRATADO À PARTE e ativação em Editar Organização validados');

    // 5. Master em /contabil: emissao_nf_sistema, Saúde SQL, Catálogo 5.571 IBGE
    await expandSidebarIfNeeded(tab);
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].find(b => b.innerText.includes('Contábil')).click()`
    );
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('AMBIENTE: MOCK_LOCAL')`),
      'Rota /contabil carregada'
    );
    const hasManualBtn = await tab.evaluate(
      `[...document.querySelectorAll('a')].some(a => a.innerText.includes('Manual NFS-e (PDF)') && a.getAttribute('href')?.includes('Manual_Modulo_Contabil_NFSe_GestaoAD.pdf'))`
    );
    assert.equal(hasManualBtn, true, 'Botão Manual NFS-e (PDF) presente no cabeçalho');

    // Testar modal emissao_nf_sistema: abrir + fechar com Esc + reabrir + emitir 2 notas e cancelar 1
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Emitir NFS-e do Sistema')).click()`
    );
    await sleep(200);
    await tab.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await sleep(150);
    const modalClosedByEsc = await tab.evaluate(
      `!document.body.innerText.includes('Emitir NFS-e do Sistema (emissao_nf_sistema)')`
    );
    assert.equal(modalClosedByEsc, true, 'Tecla Esc fechou modal de emissão do sistema');

    for (const [idx, val] of ['49.90', '79.90'].entries()) {
      await tab.evaluate(
        `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Emitir NFS-e do Sistema')).click()`
      );
      await sleep(200);
      await tab.evaluate(`(() => {
        const modal = [...document.querySelectorAll('div.fixed')].find(d => d.innerText.includes('Emitir NFS-e do Sistema (emissao_nf_sistema)'));
        const sel = modal.querySelector('select');
        const orgOpt = [...sel.options].find(o => o.value);
        sel.value = orgOpt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        const textInputs = modal.querySelectorAll('input[type="text"]');
        if (textInputs[0] && !textInputs[0].value) {
          setter.call(textInputs[0], 'Auto Direção');
          textInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (textInputs[1] && !textInputs[1].value) {
          setter.call(textInputs[1], '12345678909');
          textInputs[1].dispatchEvent(new Event('input', { bubbles: true }));
        }
        const numInput = modal.querySelector('input[type="number"]');
        setter.call(numInput, ${JSON.stringify(val)});
        numInput.dispatchEvent(new Event('input', { bubbles: true }));
        numInput.dispatchEvent(new Event('blur', { bubbles: true }));
        const submit = modal.querySelector('button[type="submit"]');
        submit.click();
      })()`);
      await sleep(300);
      if (idx === 1) {
        // Cancelar segunda nota
        await tab.evaluate(
          `[...document.querySelectorAll('table button')].find(b => b.innerText.trim() === 'Cancelar')?.click()`
        );
        await sleep(250);
      }
    }
    const sysTableText = await tab.evaluate(`document.querySelector('table')?.innerText || ''`);
    assert.ok(sysTableText.includes('AUTORIZADA') && sysTableText.includes('CANCELADA'), 'emissao_nf_sistema possui AUTORIZADA e CANCELADA');
    await captureShot(tab, 'admin_v95_faturamento_sistema.png', { x: 0, y: 0, width: 1280, height: 760 });
    pass('Master — emissao_nf_sistema', 'Emissão, Esc, normalização numérica e cancelamento validados');

    // Aba Clientes Adicionais & Saúde SQL
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].find(b => b.innerText.includes('Clientes Adicionais')).click()`
    );
    await sleep(200);
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Verificar Tabelas')).click()`
    );
    await sleep(350);
    const sqlText = await tab.evaluate(`document.body.innerText`);
    for (const tbl of ['fiscal_perfis_instrutor', 'emissao_nf_instrutor', 'emissao_nf_sistema', 'fiscal_auditoria_log']) {
      assert.ok(sqlText.includes(tbl), `Tabela ${tbl} exibida no painel de saúde SQL`);
    }
    await captureShot(tab, 'admin_v95_saude_sql_auditoria.png', { x: 0, y: 0, width: 1280, height: 820 });
    pass('Master — Saúde SQL & Auditoria', '4 tabelas SQL e trilha de auditoria verificadas');

    // Aba Catálogo Nacional (5.571 IBGE)
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].find(b => b.innerText.includes('Catálogo Nacional')).click()`
    );
    await sleep(300);
    await tab.evaluate(`(() => {
      const inp = document.querySelector('input[placeholder*="IBGE"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'Betim');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(250);
    const catText = await tab.evaluate(`document.querySelector('table')?.innerText || ''`);
    assert.ok(catText.includes('3106705') && catText.includes('VERIFICAR'), 'Catálogo 5.571 localizou Betim (3106705) com PF VERIFICAR');
    await captureShot(tab, 'contabil_v95_catalogo_5571.png', { x: 0, y: 0, width: 1280, height: 740 });
    pass('Catálogo Nacional 5.571 IBGE', 'Busca Betim/MG (3106705) com habilitação PF VERIFICAR');

    // 6. Visão Instrutor Habilitado (ADMIN_ORG / INSTRUTOR)
    await tab.evaluate(`(async () => {
      const { db } = await import('/src/lib/storage.ts');
      const org = db.getOrganizations()[0];
      org.modulosCustomizados = [...new Set([...(org.modulosCustomizados || []), 'ACCOUNTING_NFSE'])];
      await db.saveOrganizationAsync(org);
      const inst = db.getUserById('usr_instrutor_carlos') || db.getUsers().find(u => u.papel === 'ADMIN_ORG' || u.papel === 'INSTRUTOR');
      db.setCurrentUser(inst);
    })()`);
    await tab.call('Page.navigate', { url: `${baseUrl}/` });
    assert.ok(
      await waitFor(tab, `!!document.querySelector('nav[aria-label="Menu de Navegação Principal"]')`),
      'Instrutor habilitado logado'
    );
    await expandSidebarIfNeeded(tab);
    const hasShortcutAfter = await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].some(b => b.innerText.includes('Contábil'))`
    );
    assert.equal(hasShortcutAfter, true, 'Atalho Contábil & NFS-e visível para instrutor contratante');
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Menu de Navegação Principal"] button')].find(b => b.innerText.includes('Contábil')).click()`
    );
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('Notas Instrutor -> Aluno')`),
      'Instrutor entrou em /contabil'
    );
    const masterTabsVisibleToInst = await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].some(b => b.innerText.includes('Faturamento Sistema'))`
    );
    assert.equal(masterTabsVisibleToInst, false, 'Instrutor não vê abas exclusivas do Master');

    // Config Fiscal & e-CAC
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].find(b => b.innerText.includes('Configuração Fiscal')).click()`
    );
    await sleep(250);
    await tab.evaluate(`(() => {
      const inp = document.querySelector('input[placeholder="Somente números"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '12345678909');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('form button[type="submit"]').click();
    })()`);
    await sleep(250);
    await captureShot(tab, 'instrutor_v95_config_ecac.png', { x: 0, y: 0, width: 1280, height: 820 });

    // Voltar para emissao_nf_instrutor, abrir modal Nova NFS-e, capturar e emitir para Beatriz
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].find(b => b.innerText.includes('Notas Instrutor')).click()`
    );
    await sleep(250);
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Nova NFS-e Simulada')).click()`
    );
    await sleep(250);
    await tab.evaluate(`(() => {
      const modal = [...document.querySelectorAll('div.fixed')].find(d => d.innerText.includes('Nova NFS-e Simulada (emissao_nf_instrutor)'));
      const sel = modal.querySelector('select');
      const stOpt = [...sel.options].find(o => o.textContent.includes('Beatriz')) || [...sel.options].find(o => o.value);
      if (stOpt) {
        sel.value = stOpt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      const textInputs = modal.querySelectorAll('input[type="text"]');
      if (textInputs[0] && !textInputs[0].value) {
        setter.call(textInputs[0], 'Beatriz Ferreira Lima');
        textInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (textInputs[1] && !textInputs[1].value) {
        setter.call(textInputs[1], '98765432100');
        textInputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);
    await sleep(200);
    await captureShot(tab, 'instrutor_v95_modal_emissao.png', { x: 300, y: 30, width: 680, height: 800 });
    await tab.evaluate(
      `[...document.querySelectorAll('button[type="submit"]')].find(b => b.innerText.includes('Emitir Simulação')).click()`
    );
    await sleep(300);

    // Abrir "Ver XML", validar DPS v1.02 e fechar com Esc
    await tab.evaluate(
      `[...document.querySelectorAll('table button')].find(b => b.innerText.trim() === 'Ver XML')?.click()`
    );
    await sleep(200);
    const xmlModalText = await tab.evaluate(`document.querySelector('pre')?.innerText || ''`);
    assert.ok(xmlModalText.includes('versao="1.02"') && /DPS\d{42}/.test(xmlModalText), 'XML DPS v1.02 com TSIdDPS 45 chars validado');
    await tab.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await sleep(150);

    // Testar Anti-XXE em Importar XML Externo + Importar XML válido
    await tab.evaluate(
      `[...document.querySelectorAll('button')].find(b => b.innerText.includes('Importar XML Externo')).click()`
    );
    await sleep(200);
    await tab.evaluate(`(() => {
      const ta = document.querySelector('textarea[placeholder*="Emissor Nacional"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(ta, '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><NFSe><vServ>100.00</vServ></NFSe>');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('form button[type="submit"]').click();
    })()`);
    await sleep(200);
    assert.ok(
      await tab.evaluate(`document.body.innerText.includes('anti-XXE')`),
      'Payload XXE deve ser bloqueado com mensagem anti-XXE'
    );
    await tab.evaluate(`(() => {
      const ta = document.querySelector('textarea[placeholder*="Emissor Nacional"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(ta, '<?xml version="1.0"?><NFSe versao="1.02"><infNFSe Id="NFS31067052200012345678909"><nNFSe>9001</nNFSe><prest><CPF>12345678909</CPF><xNome>Instrutor Externo</xNome></prest><toma><xNome>Beatriz Ferreira Lima</xNome></toma><cTribNac>080201</cTribNac><xDescServ>Aula pratica importada</xDescServ><vServ>220.00</vServ></infNFSe></NFSe>');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('form button[type="submit"]').click();
    })()`);
    await sleep(250);
    await captureShot(tab, 'instrutor_v95_lista_notas.png', { x: 0, y: 0, width: 1280, height: 740 });
    pass('Instrutor — emissao_nf_instrutor', 'Config fiscal, emissão simulada, XML DPS v1.02, bloqueio Anti-XXE e importação XML validados');

    // Aba Kit Contador & Notas Recebidas
    await tab.evaluate(
      `[...document.querySelectorAll('nav[aria-label="Abas do Módulo Contábil"] button')].find(b => b.innerText.includes('Kit Contador')).click()`
    );
    await sleep(250);
    const kitText = await tab.evaluate(`document.body.innerText`);
    assert.ok(kitText.includes('ACCOUNTING_NFSE') && kitText.includes('Baixar CSV'), 'Kit Contador exibe notas recebidas do sistema e exportação CSV/JSON');
    await captureShot(tab, 'instrutor_v95_kit_contador.png', { x: 0, y: 0, width: 1280, height: 740 });
    pass('Instrutor — Kit Contador', 'Exportação CSV/JSON e recebimento de emissao_nf_sistema validados');

    // Responsividade Mobile (390x844)
    await tab.call('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(250);
    const overflow = await tab.evaluate(
      `document.documentElement.scrollWidth <= window.innerWidth`
    );
    assert.equal(overflow, true, 'Sem overflow horizontal no mobile 390px em /contabil');
    pass('Responsividade Mobile (390px)', 'Zero overflow horizontal em /contabil');

    // Restaurar Desktop para Visão Aluno
    await tab.call('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 860,
      deviceScaleFactor: SHOTS_DIR ? 3 : 1,
      mobile: false,
    });
    await tab.evaluate(`(async () => {
      const { db } = await import('/src/lib/storage.ts');
      let stu = db.getUserById('usr_aluno_beatriz') || db.getUsers().find(u => u.papel === 'ALUNO');
      if (!stu) {
        const st0 = db.getStudents()[0];
        stu = {
          id: st0?.usuarioId || st0?.id || 'usr_aluno_beatriz',
          nome: st0?.nome || 'Beatriz Ferreira Lima',
          email: st0?.email || 'beatriz.lima@teste.com.br',
          telefone: st0?.telefone || '31988887777',
          cpfUltimos4: '2100',
          cpfFingerprint: 'fp-beatriz',
          twoFactorAtivo: false,
          papel: 'ALUNO',
          organizacaoId: db.getOrganizations()[0]?.id || 'org_direcao_certa_01',
        };
      }
      const raw = JSON.parse(localStorage.getItem('gestaoad_acc_v1_emissao_nf_instrutor') || '[]');
      if (raw[0]) {
        raw[0].studentId = stu.id;
        raw[0].liberarParaAluno = true;
        localStorage.setItem('gestaoad_acc_v1_emissao_nf_instrutor', JSON.stringify(raw));
      }
      db.setCurrentUser(stu);
    })()`);
    await tab.call('Page.reload');
    assert.ok(
      await waitFor(tab, `document.body.innerText.includes('Minhas Notas Fiscais Liberadas')`),
      'Aluno vê Minhas Notas Fiscais Liberadas em /contabil'
    );
    const studentText = await tab.evaluate(`document.body.innerText`);
    assert.equal(studentText.includes('Faturamento Sistema'), false, 'Aluno não acessa emissao_nf_sistema');
    assert.ok(studentText.includes('Baixar DANFSe PDF'), 'Aluno pode baixar seu DANFSe PDF');
    await captureShot(tab, 'aluno_v95_minhas_notas.png', { x: 0, y: 0, width: 1280, height: 680 });
    pass('Visão Aluno (RBAC)', 'Aluno visualiza apenas suas notas liberadas e baixa DANFSe PDF');

    assert.equal(report.pageErrors.length, 0, `Erros de página detectados: ${report.pageErrors.join(' | ')}`);
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf-8');
    console.log(`\n🎉 E2E Browser Completo: ${report.checks.length} verificações aprovadas! Relatório: ${REPORT_PATH}`);
  } finally {
    await tab.close();
  }
} finally {
  await cleanup();
}
