/* 检查移动入口的共享关系，防止复制或漏装玩法脚本后产生两套规则。 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const desktop = resolve(root, '../prototype');

export function readEntry(entry) {
  const source = readFileSync(entry, 'utf8');
  const imports = new Map([...source.matchAll(/import\s+(\w+)\s+from\s+['"]([^'"]+\?raw)['"]/g)]
    .map(([, name, target]) => [name, resolve(dirname(entry), target.replace(/\?raw$/, ''))]));
  const list = /const\s+LEGACY_SOURCES\s*=\s*\[([\s\S]*?)\n\s*\];/.exec(source);
  assert.ok(list, `${entry} 缺少 LEGACY_SOURCES 加载契约`);
  const entries = [...list[1].matchAll(/\[\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\]/g)]
    .map(([, name, binding]) => ({ name, binding, path: imports.get(binding) }));
  assert.equal(entries.length, imports.size, '每个经典脚本必须且只能注入一次');
  assert.equal(new Set(entries.map(item => item.binding)).size, entries.length, '入口不能重复注入脚本');
  for (const item of entries) {
    assert.ok(item.path, `${item.name} 没有对应的原文 import`);
    assert.ok(existsSync(item.path), `${item.name} 引用的脚本不存在`);
    new vm.Script(readFileSync(item.path, 'utf8'), { filename: item.path });
  }
  return entries;
}

export function checkSharedCore() {
  const desktopEntry = readEntry(join(desktop, 'src/main.js'));
  const mobileEntry = readEntry(join(root, 'src/main.js'));
  const replacements = new Map([
    ['inputSrc', join(root, 'src/input.js')],
    ['uiSrc', join(root, 'src/ui.js')],
  ]);
  const desktopBindings = new Set(desktopEntry.map(item => item.binding));
  const mobileCore = mobileEntry.filter(item => desktopBindings.has(item.binding));
  assert.deepEqual(mobileCore.map(item => item.binding), desktopEntry.map(item => item.binding),
    '移动版必须按桌面依赖顺序装载所有核心脚本');
  for (let i = 0; i < desktopEntry.length; i++) {
    const expected = replacements.get(desktopEntry[i].binding) || desktopEntry[i].path;
    assert.equal(mobileCore[i].path, expected, `${desktopEntry[i].binding} 必须使用约定的唯一源码`);
  }
  const sharedFiles = desktopEntry.filter(item => !replacements.has(item.binding)).map(item => item.path);
  assert.equal(new Set(sharedFiles).size, sharedFiles.length, '共享脚本路径不能重复');
  const extras = mobileEntry.filter(item => !desktopBindings.has(item.binding));
  assert.deepEqual(extras.map(item => item.binding), ['viewportSrc', 'runtimeSrc'],
    '移动入口只额外装载视口与运行期适配，不应另建玩法分支');
  assert.ok(extras.every(item => dirname(item.path) === join(root, 'src')),
    '移动适配脚本必须位于自身 src 目录');
  const indexOf = binding => mobileEntry.findIndex(item => item.binding === binding);
  const viewport = extras.find(item => /viewport/i.test(item.binding));
  if (viewport) {
    assert.ok(indexOf(viewport.binding) > indexOf('configSrc') && indexOf(viewport.binding) < indexOf('stateSrc'),
      '视口适配必须在配置加载后、全局状态首次 resize 之前执行');
  }
  const runtime = extras.find(item => /runtime/i.test(item.binding));
  if (runtime) assert.ok(indexOf(runtime.binding) > indexOf('gameSrc'), '移动运行期适配必须在主循环声明之后执行');
  const diskFiles = readdirSync(join(desktop, 'js')).filter(name => name.endsWith('.js')).sort();
  assert.deepEqual(desktopEntry.map(item => item.path.split(/[\\/]/).pop()).sort(), diskFiles,
    '新增桌面核心脚本时必须同步两个入口');
  return { desktopEntry, mobileEntry, sharedCount: sharedFiles.length, extras: extras.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = checkSharedCore();
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const entries = [...html.matchAll(/<script[^>]*type=['"]module['"][^>]*src=['"]([^'"]+)['"]/g)];
  assert.equal(entries.length, 1, '移动页面只能保留一个模块入口');
  assert.match(entries[0][1], /(?:^|\/)src\/main\.js$/, '移动页面必须使用自身 main.js');
  assert.match(html, /viewport-fit=cover/, '移动页面必须启用安全区视口');
  assert.match(html, /__COMBAT_AUDIO_READY__/, '音频仓库必须在核心启动前准备完毕');
  console.log(`移动入口检查通过：${result.sharedCount} 个共享脚本，独立输入与界面，${result.extras} 个移动适配脚本。`);
}
