/* 截图工具：无头 Chrome/Edge 打开开发服务器页面，等引擎就绪后执行一段脚本，再截图。
   用法：node tools/shot.mjs --out tools/shot.png [--url http://127.0.0.1:5173/] [--w 1280] [--h 720]
                             [--script "表达式或语句"] [--file 脚本文件.js] [--wait 300]
   脚本在页面全局词法环境里执行，可直接用 resetGame / update / render / enemies / player / scene 等裸标识符；
   脚本的返回值（可为 Promise）会打印到终端。截图前会再调用一次 render()。
   工具会先把 app.ticker 停掉，画面只在脚本里主动调用 render() 或截图前刷新，所以脚本可以任意摆放实体后再截图（截图前工具会自动 render() + app.render()）。 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
const url = args.get('url') || 'http://127.0.0.1:5173/';
const out = args.get('out') || 'tools/shot.png';
const width = Number(args.get('w') || 1280), height = Number(args.get('h') || 720);
const wait = Number(args.get('wait') || 300);
const script = args.get('file') ? readFileSync(args.get('file'), 'utf8') : (args.get('script') || '');

const browsers = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const browser = browsers.find(path => existsSync(path));
if (!browser) { console.error('找不到 Chrome / Edge'); process.exit(1); }

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = mkdtempSync(tmpdir() + '/mz-shot-');
const child = spawn(browser, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${width},${height}`,
  '--remote-debugging-port=0', '--remote-allow-origins=*', '--user-data-dir=' + profile, 'about:blank',
], { stdio: 'ignore' });
const cleanup = () => { try { child.kill(); } catch (e) { /* 已退出 */ } try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { /* 被占用时留给系统清理 */ } };
process.on('exit', cleanup);

let port = 0;
for (let i = 0; i < 80 && !port; i++) {
  const file = profile + '/DevToolsActivePort';
  if (existsSync(file)) port = Number(readFileSync(file, 'utf8').split('\n')[0].trim()) || 0;
  if (!port) await sleep(250);
}
if (!port) { console.error('浏览器调试端口没有就绪'); process.exit(1); }
let page = null;
for (let i = 0; i < 40 && !page; i++) {
  try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(item => item.type === 'page' && item.webSocketDebuggerUrl); } catch (e) { /* 等待 */ }
  if (!page) await sleep(250);
}
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let nextId = 1; const pending = new Map(); const errors = [];
socket.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) { const { resolve, reject } = pending.get(message.id); pending.delete(message.id); message.error ? reject(new Error(message.error.message)) : resolve(message.result); return; }
  if (message.method === 'Runtime.exceptionThrown') { const d = message.params.exceptionDetails; errors.push((d.exception && (d.exception.description || d.exception.value)) || d.text); }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') { const text = message.params.args.map(a => a.value ?? a.description ?? '').join(' '); if (!/NotAllowedError|play\(\)|Autoplay|AbortError|Media load failed|ERR_CONNECTION/.test(text)) errors.push(text); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = nextId++; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ' / ' + (result.exceptionDetails.exception?.description || ''));
  return result.result.value;
};

await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
let ready = false;
for (let i = 0; i < 120 && !ready; i++) {
  await sleep(250);
  try { ready = await evaluate(`!!(window.RUNTIME_READY && typeof app!=='undefined' && app && typeof scene!=='undefined' && scene.world && document.getElementById('startBtn') && !document.getElementById('startBtn').disabled)`); } catch (e) { /* 页面还在加载 */ }
}
if (!ready) { console.error('引擎没有就绪', errors.slice(0, 3).join(' | ')); process.exit(1); }
await evaluate('app.ticker.stop(), true');
await evaluate(readFileSync(new URL('./preview-helpers.js', import.meta.url), 'utf8') + '\n;true');
if (script) {
  try {
    const value = await evaluate(`(async()=>{ ${script}\n })()`);
    if (value !== undefined) console.log(typeof value === 'string' ? value : JSON.stringify(value));
  } catch (e) { console.error('脚本报错：' + e.message); }
}
await sleep(wait);
try { await evaluate('render(), app.render(), true'); } catch (e) { errors.push('render：' + e.message); }
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.data, 'base64'));
console.log('截图：' + out + (errors.length ? '\n运行期报错：\n  ' + errors.slice(0, 6).join('\n  ') : '\n无运行期报错'));
socket.close(); cleanup(); process.exit(errors.length ? 2 : 0);
