// Teste automatizado de responsividade do menu do Portal do Aluno (modo aluno).
// Sobe o Vite programaticamente, abre o Chrome headless do sistema via DevTools Protocol (sem dependências novas)
// e mede a geometria real das abas em larguras de celular, tablet e desktop.
//
// Uso: npm run test:student-nav   (CHROME_PATH=... para apontar outro Chrome/Edge)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/new_chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);

const VIEWPORTS = [
  { width: 320, height: 640, label: 'celular pequeno' },
  { width: 360, height: 780, label: 'celular Android' },
  { width: 390, height: 844, label: 'iPhone' },
  { width: 768, height: 1024, label: 'tablet retrato' },
  { width: 1024, height: 768, label: 'tablet paisagem / notebook' },
  { width: 1280, height: 800, label: 'desktop' },
  { width: 1440, height: 900, label: 'desktop largo' }
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const availableBrowsers = CHROME_CANDIDATES.filter((candidate) => fs.existsSync(candidate));
assert.ok(availableBrowsers.length > 0, 'Chrome/Edge não encontrado. Defina CHROME_PATH.');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

// ---------- Navegador headless (Chrome / new_chrome / Edge) ----------
let chrome = null;
let chromeExit = null;
let userDataDir = null;
let server = null;

async function cleanupBrowser() {
  if (chrome && chromeExit === null) chrome.kill();
  await sleep(400);
  if (userDataDir) {
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* temp local */ }
  }
  chrome = null;
  chromeExit = null;
  userDataDir = null;
}

async function cleanup() {
  await cleanupBrowser();
  if (server) await server.close().catch(() => {});
  server = null;
}

let devtools = null;
const launchErrors = [];
for (const candidate of availableBrowsers) {
  const debugPort = await getFreePort();
  userDataDir = path.resolve('build', `nav-chrome-${debugPort}`);
  fs.mkdirSync(userDataDir, { recursive: true });
  chromeExit = null;
  chrome = spawn(candidate, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-background-networking',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: 'ignore', windowsHide: true });
  chrome.on('exit', (code) => { chromeExit = code ?? 'sinal'; });

  let ready = false;
  for (let waited = 0; waited < 12000; waited += 200) {
    if (chromeExit !== null) break;
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/version`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) {
        devtools = `http://127.0.0.1:${debugPort}`;
        ready = true;
        break;
      }
    } catch { /* ainda subindo */ }
    await sleep(200);
  }

  if (ready) break;
  launchErrors.push(`${candidate} (exit=${chromeExit ?? 'timeout'})`);
  await cleanupBrowser();
}

if (!devtools) {
  await cleanup();
  throw new Error(`Nenhum navegador headless abriu a porta de depuração: ${launchErrors.join('; ')}`);
}

// ---------- Servidor Vite isolado ----------
try {
  server = await createServer({
    configLoader: 'runner',
    logLevel: 'error',
    cacheDir: path.resolve('build', 'student-nav-vite-cache'),
    server: { host: '127.0.0.1', port: 3197, strictPort: false, hmr: false, watch: null }
  });
  await server.listen();
} catch (error) {
  await cleanup();
  throw error;
}
const baseUrl = (server.resolvedUrls?.local?.[0] || 'http://127.0.0.1:3197/').replace(/\/$/, '');


async function openTab() {
  const target = await fetch(devtools + '/json/new?about:blank', { method: 'PUT' }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const packet = JSON.parse(data);
    if (pending.has(packet.id)) { pending.get(packet.id)(packet); pending.delete(packet.id); }
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, (packet) => (packet.error ? reject(new Error(method + ': ' + packet.error.message)) : resolve(packet.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const close = async () => { ws.close(); await fetch(devtools + '/json/close/' + target.id).catch(() => {}); };
  return { call, evaluate, close };
}

// Função executada dentro da página: mede o menu e devolve a geometria.
const MEASURE = `(() => {
  const nav = document.querySelector('nav[aria-label="Seções do Portal do Aluno"]');
  if (!nav) return { missing: true, error: window.__NAV_QA_ERROR__ || document.querySelector('[data-qa-error]')?.textContent || null };
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
  const visible = (el) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length > 0; };
  const buttons = [...nav.querySelectorAll(':scope > button')];
  return {
    innerWidth, scrollWidth: document.documentElement.scrollWidth,
    nav: rect(nav),
    buttons: buttons.map((btn) => {
      const labels = [...btn.querySelectorAll(':scope > span')].filter((s) => !/font-mono/.test(s.className));
      const label = labels.find(visible) || null;
      return {
        title: btn.getAttribute('title'),
        ariaCurrent: btn.getAttribute('aria-current'),
        minWidth: getComputedStyle(btn).minWidth,
        rect: rect(btn),
        text: label ? label.textContent.trim() : null,
        visibleLabels: labels.filter(visible).length,
        labelTruncated: label ? label.scrollWidth > label.clientWidth + 1 : null,
        children: [...btn.children].filter(visible).map((child) => rect(child))
      };
    })
  };
})()`;

const SHORT = ['Visão Geral', 'Agenda', 'Financeiro', 'Notas & Recibos'];
const FULL = ['Visão Geral', 'Agenda & Aulas', 'Financeiro & PIX', 'Notas, Recibos & Avaliação'];
const EPS = 0.75;
const overlaps = (a, b) => a.left < b.right - EPS && b.left < a.right - EPS && a.top < b.bottom - EPS && b.top < a.bottom - EPS;
const inside = (inner, outer) => inner.left >= outer.left - EPS && inner.right <= outer.right + EPS && inner.top >= outer.top - EPS && inner.bottom <= outer.bottom + EPS;

const failures = [];
let checks = 0;
const check = (condition, message) => { checks++; if (!condition) failures.push(message); };

try {
  for (const simplified of [false, true]) {
    for (const vp of VIEWPORTS) {
      const tag = `[${vp.width}px ${vp.label}${simplified ? ' · simplificado' : ''}]`;
      const tab = await openTab();
      try {
        await tab.call('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width < 768 });
        await tab.call('Network.enable');
        await tab.call('Network.setBlockedURLs', { urls: ['https://*', 'wss://*'] });
        await tab.call('Page.navigate', { url: `${baseUrl}/tests/ui/student-portal-nav.html?simplified=${simplified ? 1 : 0}` });

        let m;
        for (let attempt = 0; attempt < 120; attempt++) {
          await sleep(250);
          m = await tab.evaluate(MEASURE).catch(() => null);
          if (m && !m.missing && m.buttons.length >= 4) break;
          if (m?.error) break;
        }
        assert.ok(m && !m.missing, `${tag} menu não renderizou: ${m?.error || 'timeout'}`);
        await sleep(300); // fontes/estilos assentados
        m = await tab.evaluate(MEASURE);

        const tabs = m.buttons.filter((b) => FULL.includes(b.title));
        const extra = m.buttons.filter((b) => !FULL.includes(b.title));
        const expectedLabels = vp.width >= 1024 ? FULL : SHORT;

        check(tabs.length === 4, `${tag} esperado 4 abas, encontrado ${tabs.length}`);
        check(m.scrollWidth <= m.innerWidth + 1, `${tag} rolagem horizontal na página (${m.scrollWidth} > ${m.innerWidth})`);
        check(m.nav.right <= m.innerWidth + EPS && m.nav.left >= -EPS, `${tag} menu ultrapassa a tela`);

        tabs.forEach((b, i) => {
          check(b.text === expectedLabels[i], `${tag} aba ${i + 1} mostra "${b.text}", esperado "${expectedLabels[i]}"`);
          check(b.visibleLabels === 1, `${tag} aba "${b.title}" com ${b.visibleLabels} rótulos visíveis (esperado 1)`);
          check(b.minWidth === '0px', `${tag} aba "${b.title}" min-width=${b.minWidth}: .touch-target voltou a sobrescrever o Tailwind`);
          check(b.rect.height >= 44 - EPS, `${tag} aba "${b.title}" com altura ${b.rect.height}px (< 44px de toque)`);
          check(inside(b.rect, m.nav), `${tag} aba "${b.title}" fora do contêiner do menu`);
          if (vp.width >= 360) check(!b.labelTruncated, `${tag} rótulo "${b.text}" cortado`);
          b.children.forEach((c) => check(inside(c, b.rect), `${tag} conteúdo vazando da aba "${b.title}"`));
        });

        const all = [...tabs, ...extra];
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++)
            check(!overlaps(all[i].rect, all[j].rect), `${tag} "${all[i].title}" sobrepõe "${all[j].title}"`);

        if (tabs.length === 4) {
          const rows = new Set(tabs.map((b) => Math.round(b.rect.top)));
          if (vp.width < 768) {
            check(rows.size === 2, `${tag} esperado grade 2x2 no celular, ${rows.size} linha(s)`);
            check(Math.round(tabs[0].rect.top) === Math.round(tabs[1].rect.top), `${tag} 1ª linha da grade desalinhada`);
          } else {
            check(rows.size === 1, `${tag} esperado linha única no tablet/desktop, ${rows.size} linhas`);
          }
        }

        if (simplified) {
          const modoNormal = extra.find((b) => b.title === 'Alternar para Modo Normal');
          check(!!modoNormal, `${tag} botão "Modo Normal" ausente`);
          if (modoNormal && vp.width < 768) check(Math.abs(modoNormal.rect.width - (m.nav.width - 12)) < 4, `${tag} "Modo Normal" deveria ocupar a largura toda no celular`);
        }

        // Navegação funcional: cada aba fica ativa ao clicar
        for (const [i, title] of FULL.entries()) {
          await tab.evaluate(`document.querySelector('nav[aria-label="Seções do Portal do Aluno"] button[title="${title}"]').click()`);
          await sleep(120);
          const current = await tab.evaluate(`[...document.querySelectorAll('nav[aria-label="Seções do Portal do Aluno"] button[aria-current="page"]')].map((b) => b.title)`);
          check(current.length === 1 && current[0] === title, `${tag} clique na aba ${i + 1} não ativou "${title}" (ativas: ${current.join(', ') || 'nenhuma'})`);
        }

        console.log(`${failures.length ? '•' : '✓'} ${tag} ${tabs.map((b) => `${b.text} ${Math.round(b.rect.width)}x${Math.round(b.rect.height)}`).join(' | ')}`);
      } finally {
        await tab.close();
      }
    }
  }
} finally {
  await cleanup();
}

if (failures.length) {
  console.error(`\n✗ ${failures.length} falha(s) em ${checks} verificações:`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`\n=== Menu do Portal do Aluno responsivo: ${checks} verificações aprovadas em ${VIEWPORTS.length * 2} cenários ===`);
process.exit(0);
