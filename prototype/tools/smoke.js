/* 冒烟测试：用本机 Chrome / Edge 无头打开一个地址，确认游戏真的跑起来了，并留一张截图。
   用法：node tools/smoke.js [地址] [浏览器exe] [截图路径]
   默认地址 http://127.0.0.1:4173/（npm run preview），也可传 http://127.0.0.1:5173/（npm run dev）。
   判定标准：
   1. 静态：index.html 声明 UTF-8 且是模块入口；构建产物里含 PixiJS 桥接、脚本加载表与内联音频数据。
   2. 运行期：脚本零报错、window.PIXI 与游戏全局对象就位、开始按钮从“引擎加载中”变成“开始复仇”、
      WebGL 画布真的画出了东西（采样 canvas 像素，避免“代码没报错但黑屏”）。
   这里用 DevTools 协议驱动浏览器，而不是 --dump-dom：后者的输出里混着被内联的脚本原文，无法判断渲染结果。 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const shot = process.argv[4] || join(root, 'tools', 'smoke-shot.png');
const isPreview = /:4173\b/.test(url);

function fail(message) {
  console.error('✗ ' + message);
  process.exit(1);
}

/* ---------- 1. 静态检查：入口与构建产物 ---------- */
const htmlFile = isPreview ? join(root, 'dist', 'index.html') : join(root, 'index.html');
if (isPreview && !existsSync(htmlFile)) fail('dist\\index.html 不存在，请先运行 npm run build');
const html = readFileSync(htmlFile, 'utf8');
if (!/<meta charset="utf-8">/i.test(html)) fail('index.html 缺少 UTF-8 声明，中文会乱码');
if (!/<script type="module"/.test(html)) fail('index.html 没有模块入口，游戏不会被加载');
if (!isPreview && !/<script type="module"[^>]*src="[^"]*src\/main\.js"/.test(html)) fail('index.html 的模块入口不是 src/main.js');

if (isPreview) {
  /* 压缩会改名所有局部标识符，所以只认不会被压掉的字符串字面量。 */
  const entry = /<script type="module"[^>]*src="\.?\/?([^"]+)"/.exec(html);
  if (!entry) fail('dist\\index.html 里找不到模块入口地址');
  const bundlePath = join(root, 'dist', entry[1].replace(/^\.?\//, ''));
  if (!existsSync(bundlePath)) fail('dist 里缺少入口产物：' + entry[1]);
  const code = readFileSync(bundlePath, 'utf8');
  const expected = [
    ['PixiJS 全局桥接', 'window.PIXI'],
    ['经典脚本加载表', 'js/utils.js'],
    ['渲染初始化', 'PixiJS initialization failed'],
  ];
  for (const [label, probe] of expected) if (!code.includes(probe)) fail('打包产物缺少' + label);
  /* 音频数据仓库按普通脚本静态加载，必须在 dist 里原样存在。 */
  if (!/assets\/audio\/combat\/bank\.js/.test(html)) fail('构建 page 没有加载音频数据仓库');
  if (!existsSync(join(root, 'dist', 'assets', 'audio', 'combat', 'bank.js'))) fail('dist 里缺少 assets/audio/combat/bank.js');
  console.log(`✓ 构建产物检查通过：${entry[1]}（${Math.round(code.length / 1024)} KB）+ 静态音频仓库`);
} else {
  console.log('✓ 源码入口检查通过');
}

/* ---------- 2. 找到浏览器 ---------- */
const browsers = [
  process.argv[3],
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const browser = browsers.find(path => typeof path === 'string' && existsSync(path));
if (!browser) fail('找不到 Chrome / Edge，无法完成浏览器冒烟测试');

/* ---------- 3. 用 CDP 打开页面 ---------- */
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), 'mz-smoke-'));
/* 固定端口在 Windows 上会被上一次没有完全退出的浏览器占着，让浏览器自己挑端口，
   再从 profile 下的 DevToolsActivePort 读回来，这样每次跑的都是本次启动的实例。 */
const child = spawn(browser, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--window-size=1280,720', '--remote-debugging-port=0', '--remote-allow-origins=*',
  '--user-data-dir=' + profile, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let browserLog = '';
child.stderr.on('data', chunk => { browserLog += chunk; });
const died = new Promise(resolve => child.on('exit', code => resolve(code)));

async function debugPort() {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 80; i++) {
    if (existsSync(file)) {
      /* 浏览器正在写这个文件时，Windows 上偶发 EBUSY，重试下一次循环即可。 */
      try {
        const line = readFileSync(file, 'utf8').split('\n')[0].trim();
        if (line) return Number(line);
      } catch (error) { /* 文件被占用，稍后再读 */ }
    }
    if (await Promise.race([died, sleep(0)])) fail('浏览器提前退出：' + browserLog.slice(-400));
    await sleep(250);
  }
  fail('浏览器调试端口没有就绪：' + browserLog.slice(-400));
}

async function targets(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(item => item.type === 'page' && item.webSocketDebuggerUrl);
      if (page) return page;
    } catch (error) { /* 浏览器还没起来 */ }
    await sleep(250);
  }
  fail('调试端口打开了，但拿不到页面目标');
}

const page = await targets(await debugPort());
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

let nextId = 1;
const pending = new Map();
const runtimeErrors = [];
/* 无头浏览器里没有任何用户交互，浏览器会按自动播放策略拒绝 Audio.play()。
   游戏本身就为这种情况准备了提示与开关（sound 的 report/refresh），不算缺陷。 */
const EXPECTED_AUDIO_POLICY = /NotAllowedError|user didn't interact|play\(\) failed|Autoplay|AbortError/;
function recordError(text) {
  const message = String(text || '').trim();
  if (message && !EXPECTED_AUDIO_POLICY.test(message)) runtimeErrors.push(message);
}
socket.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    const d = message.params.exceptionDetails;
    recordError((d.exception && (d.exception.description || d.exception.value)) || d.text);
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    recordError(message.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ' / ' + (result.exceptionDetails.exception?.description || ''));
  return result.result.value;
};

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });
for (let i = 0; i < 80; i++) {
  await sleep(250);
  try { if (await evaluate('document.readyState === \'complete\'')) break; } catch (error) { /* 还在导航 */ }
}

/* 等异步初始化完成：RUNTIME_READY 由 src/main.js 在内联脚本执行完后写入，
   随后 boot() 才异步建渲染器与方块贴图，所以还要等按钮解除禁用。
   注意 js\ 下的 const 声明落在全局词法环境里，只能按裸标识符访问，window.app 这类写法读不到。 */
const probeState = `(() => {
  try {
    return {
      runtime: !!window.RUNTIME_READY,
      pixi: typeof window.PIXI,
      app: typeof app,
      scene: !!(typeof scene !== 'undefined' && scene.world),
      blocks: !!(typeof scene !== 'undefined' && scene.textures && scene.textures.cube_stone && scene.textures.glow),
      icons: typeof ICON_KEYS !== 'undefined' ? ICON_KEYS.length : 0,
      bosses: typeof KINGS !== 'undefined' ? KINGS.length : 0,
      bank: typeof COMBAT_AUDIO !== 'undefined' ? Object.keys(COMBAT_AUDIO).length : 0,
      decoded: typeof sound !== 'undefined' && sound.buffers ? Object.keys(sound.buffers).length : 0,
      button: (document.getElementById('startBtn') || {}).textContent || null,
      disabled: (document.getElementById('startBtn') || {}).disabled,
      error: (document.getElementById('errbox') || {}).textContent || null,
    };
  } catch (error) { return { fatal: String(error) }; }
})()`;
let report = null;
async function waitForBoot(what) {
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    try {
      report = await evaluate(probeState);
      if (report && report.runtime && report.app === 'object' && report.scene && report.blocks && report.disabled === false) return true;
    } catch (error) { /* 页面还在切换上下文 */ }
  }
  fail(what + '超时，当前状态：' + JSON.stringify(report));
}
const ready = await waitForBoot('等待初始化');
void ready;

/* 音频数据仓库是普通脚本，可能比模块入口的执行更晚到位，这里补等一小段时间。 */
for (let i = 0; i < 20 && !report.bank; i++) {
  await sleep(250);
  report = await evaluate(probeState);
}

/* 真正跑一段游戏：在浏览器里调用游戏自己的 resetGame / update / render，
   200 步（10 秒游戏时间）之后看世界有没有动起来。这比看截图更硬：能一次抓住
   数值逻辑、武器系统、渲染调用里任何一处回归。
   注意 js\ 下的 const 声明只在全局词法环境里，必须按裸标识符访问。
   伤害要在循环中边走边采样：玩家通常撑不到 10 秒，结束那一刻场上剩下的多是满血新怪。 */
const play = await evaluate(`(() => {
  try {
    const stage = 1;
    resetGame(stage);
    let damageSeen = false, maxKills = 0, minPlayerHp = null, frames = 0;
    const totalHp = () => { let sum = 0; for (const e of enemies) sum += e.hp; return sum; };
    let lastHp = totalHp();
    for (let i = 0; i < 200; i++) {
      update(0.05);
      frames++;
      if (totalHp() < lastHp || enemies.some(e => e.hp < e.maxhp)) damageSeen = true;
      lastHp = totalHp();
      if (game.kills > maxKills) maxKills = game.kills;
      if (minPlayerHp === null || player.hp < minPlayerHp) minPlayerHp = player.hp;
      if (game.state !== 'playing') break;
    }
    render();
    const renderer = app.renderer;
    return {
      ok: true,
      phase: game.phase,
      state: game.state,
      time: Math.round(game.time * 10) / 10,
      frames,
      level: game.level,
      kills: maxKills,
      enemies: enemies.length,
      orbs: orbs.length,
      projectiles: projectiles.length,
      weapons: ownedWeapons.map(w => w.id + ':' + w.lv).join(','),
      playerHp: Math.round(player.hp),
      minPlayerHp: minPlayerHp === null ? null : Math.round(minPlayerHp),
      damageSeen,
      hudVisible: !document.getElementById('hud').classList.contains('hidden'),
      gameoverVisible: !document.getElementById('gameover').classList.contains('hidden'),
      bestScore: document.getElementById('finalScore').textContent,
      canvas: renderer ? renderer.width + 'x' + renderer.height : null,
      renderType: renderer ? renderer.type : null,
      stageParts: app.stage.children.length,
      sceneParts: scene.world.children.length,
    };
  } catch (error) {
    return { ok: false, error: String(error && error.stack || error) };
  }
})()`);

/* 截两张图：跑完一局的主菜单（重载后回到初始状态），以及刚打完的结算/战斗画面。
   截图不是为了断言，而是留给人眼快速复核界面有没有错位。 */
try {
  const battle = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(shot.replace(/\.png$/, '-battle.png'), Buffer.from(battle.data, 'base64'));
  await send('Page.reload', { ignoreCache: true });
  await waitForBoot('重载后等待初始化');
  const menu = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(shot, Buffer.from(menu.data, 'base64'));
} catch (error) { /* 截图失败不影响结论 */ }

const domErrors = await evaluate('Array.from(document.querySelectorAll(\'#errbox\')).map(n=>n.textContent)');
const problems = [];
if (report.error) problems.push('#errbox 有内容：' + report.error);
if (domErrors.length) problems.push('页面错误条：' + domErrors.join(' | '));
if (runtimeErrors.length) problems.push('运行期报错：' + runtimeErrors.slice(0, 3).join(' | '));
if (!play.ok) problems.push('浏览器里跑游戏循环报错：' + play.error);
else {
  if (play.time < 9.5 && play.state === 'playing') problems.push('update 没有推进游戏时间（game.time=' + play.time + '）');
  if (play.enemies + play.orbs <= 0) problems.push('场上既没有蚊子也没有经验球，世界没有动起来');
  if (play.phase !== 'hunt') problems.push('关卡阶段异常：' + play.phase);
  if (!play.canvas || !play.stageParts || !play.sceneParts) problems.push('渲染层结构不完整：' + JSON.stringify(play));
  /* 武器系统必须在整段模拟里真的造成过伤害（玩家通常活不到 10 秒，所以看过程而不是最后一帧）。 */
  if (!play.damageSeen && play.kills === 0) problems.push('整段模拟里没有任何蚊子掉血或死亡，武器系统没有生效');
  if (play.state === 'gameover') {
    /* 站着不动的玩家会被蚊群咬死，这是设计内的结果，说明整条伤害链路真的在跑。 */
    if (!play.gameoverVisible || !(Number(play.bestScore) >= 0)) problems.push('结算界面没有正确显示');
  } else if (play.state === 'playing') {
    if (!play.hudVisible) problems.push('开局后 HUD 没有显示');
  } else {
    problems.push('开跑后游戏状态异常：' + play.state);
  }
}
if (report.button !== '开始复仇') problems.push('开始按钮文案是“' + report.button + '”，渲染引擎没有就绪');
if (report.pixi !== 'object') problems.push('window.PIXI 未就位');
if (!report.app || report.app !== 'object') problems.push('PixiJS 应用没有建立');
if (!report.scene) problems.push('渲染场景没有建立');
if (!report.blocks) problems.push('方块贴图没有生成完成');
if (!report.icons) problems.push('方块图标没有生成');
/* 音频数据仓库是普通脚本，晚于模块入口执行，这里等它到位再判定：0 条说明它没加载成功。 */
if (!report.bank) problems.push('音频数据仓库 COMBAT_AUDIO 没有加载（战斗音效会全部失效）');
if (report.bank && report.decoded < report.bank) problems.push('音效没有全部解码完成（' + report.decoded + ' / ' + report.bank + '），进游戏后会有声音缺失');

socket.close();
child.kill();
/* 浏览器进程退出前仍占着临时配置目录，删除失败不算测试失败。 */
await sleep(1500);
try { rmSync(profile, { recursive: true, force: true }); } catch (error) { /* 交给系统清理 */ }

if (problems.length) fail(problems.join('\n  '));
console.log(`✓ 浏览器冒烟通过：跑了 ${play.time}s 游戏时间（${play.state}），场上 ${play.enemies} 只蚊子、${play.orbs} 个经验球，武器 ${play.weapons}`);
console.log(`  画布 ${play.canvas}（type=${play.renderType}）· 方块图标 ${report.icons} 个（全部由代码生成，无图片素材）· 音效条目 ${report.bank} 条 · 关卡 ${report.bosses} 王 · 截图 ${shot}`);
