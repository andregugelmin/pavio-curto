// A página de verdade no Edge ou no Chrome sem janela, com cliques e teclas de verdade, para os testes. NAVEGADOR=caminho usa outro.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const browserPath = [process.env.NAVEGADOR, ...['Program Files (x86)', 'Program Files'].flatMap(d => [`C:/${d}/Microsoft/Edge/Application/msedge.exe`, `C:/${d}/Google/Chrome/Application/chrome.exe`]),
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
export const options = { skip: browserPath ? false : 'nenhum navegador encontrado', timeout: 60000 };
const TYPES = { html: 'text/html; charset=utf-8', mjs: 'text/javascript', css: 'text/css; charset=utf-8', wasm: 'application/wasm', png: 'image/png', json: 'application/json' };
export const wait = ms => new Promise(r => setTimeout(r, ms));

let server, browser, profile, socket, serial = 0;
const pending = new Map();
/// Os erros que a página soltou.
export const broken = [];
export const send = (method, params = {}) => new Promise((ok, fail) => { pending.set(++serial, { ok, fail }); socket.send(JSON.stringify({ id: serial, method, params })); });
export async function run(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
export async function until(expression, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(30)) if (await run(expression)) return;
  throw new Error(`não aconteceu: ${expression}`);
}
export const mouse = (type, [x, y], { button = 'left' } = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button, buttons: type === 'mousePressed' ? (button === 'left' ? 1 : 2) : 0, clickCount: 1 }) });
export const click = async at => { await mouse('mousePressed', at); await mouse('mouseReleased', at); };
export const key = (type, code, name = code, extra = {}) => send('Input.dispatchKeyEvent', { type, code, key: name, windowsVirtualKeyCode: { Enter: 13, Space: 32, Digit1: 49, KeyT: 84 }[code], ...(type === 'keyDown' && { text: { Enter: '\r', Space: ' ' }[code] ?? name }), ...extra });
export const spot = id => run(`(() => { const r = document.querySelector('${id}').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()`);

/// Abre a página numa partida que ninguém guarda.
export async function open() {
  if (!browserPath) return;
  server = createServer((req, res) => {
    try {
      const path = new URL(req.url, 'http://x').pathname;
      const body = readFileSync(join(root, path === '/' ? 'index.html' : path));
      res.writeHead(200, { 'content-type': TYPES[path === '/' ? 'html' : path.split('.').at(-1)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  // perfis que testes antigos não puderam apagar, com o navegador ainda segurando os arquivos
  for (const name of readdirSync(tmpdir()).filter(n => /^pavio-\w{6}$/.test(n))) try {
    const old = join(tmpdir(), name);
    if (Date.now() - statSync(old).mtimeMs > 600000) rmSync(old, { recursive: true, force: true });
  } catch { /* fica para a próxima */ }
  profile = mkdtempSync(join(tmpdir(), 'pavio-'));
  browser = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1366,768', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 300 && !existsSync(file); i++) await wait(50);
  await wait(100);
  const port = readFileSync(file, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = fail; });
  socket.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.exceptionThrown') broken.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (!m.id) return;
    const { ok, fail } = pending.get(m.id); pending.delete(m.id);
    if (m.error) fail(new Error(m.error.message)); else ok(m.result);
  };
  await send('Runtime.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
  await until(`(typeof jogo === 'object' && !!jogo.sim) || !!document.getElementById('erro')?.textContent`);
  const error = await run(`document.getElementById('erro').textContent`);
  if (error) throw new Error(`a página não abriu: ${error}`);
  await run(`jogo.store.setPrefs({ autoPause: false, tips: false }); 0`);
}
export async function close() {
  server?.close(); server?.closeAllConnections();
  if (socket) { await Promise.race([send('Browser.close').catch(() => {}), wait(2000)]); socket.close(); }
  if (browser && browser.exitCode === null) { await Promise.race([new Promise(r => browser.once('exit', r)), wait(1500)]); browser.kill(); }
  // o sistema às vezes segura por muito tempo o processo já encerrado: o teste não espera por ele
  browser?.unref();
  if (profile) try { rmSync(profile, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 }); } catch { /* o navegador ainda segura um arquivo: fica na pasta temporária */ }
}
