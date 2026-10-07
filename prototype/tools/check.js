/* 静态校验：不做打包（打包交给 Vite）。
   1. js\ 下的经典脚本逐个做语法检查；
   2. src\main.js 必须按固定顺序、不重不漏地引入 js\ 下所有脚本，
      否则会漏加载文件（脚本互相依赖全局名字，漏一个就会直接报错）；
   3. index.html 必须先用普通脚本加载音频数据仓库 bank.js，并留好唯一的模块入口。
   用法：node tools/check.js（等价于 npm run check） */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = join(root, 'js');

/* ---------- 1. 语法检查 ---------- */
const files = readdirSync(jsDir).filter(file => file.endsWith('.js')).sort();
for (const file of files) {
  new vm.Script(readFileSync(join(jsDir, file), 'utf8'), { filename: file });
}

/* ---------- 2. 入口覆盖检查 ---------- */
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const imports = [...main.matchAll(/from\s+'\.\.\/js\/([\w.-]+\.js)\?raw'/g)].map(match => match[1]);
const imported = new Set(imports);
const missing = files.filter(file => !imported.has(file));
const unknown = imports.filter(file => !files.includes(file));
if (missing.length || unknown.length) {
  const detail = [
    missing.length ? 'src/main.js 未引入：' + missing.join('、') : '',
    unknown.length ? 'src/main.js 引用了不存在的文件：' + unknown.join('、') : '',
  ].filter(Boolean).join('；');
  throw new Error(detail);
}

/* ---------- 3. 加载顺序检查 ---------- */
/* 数组每一项都长这样：['js/utils.js', utilsSrc] —— 按行取第一个引号里的文件名即可。 */
const listStart = main.indexOf('const LEGACY_SOURCES = [');
const listEnd = main.indexOf('];', listStart);
if (listStart < 0 || listEnd < 0) throw new Error('src/main.js 里找不到 LEGACY_SOURCES 数组');
const listed = main.slice(listStart, listEnd).split('\n')
  .map(line => /'([^']+\.js)'/.exec(line))
  .filter(Boolean)
  .map(match => match[1].replace(/^js\//, ''));
if (imports.length !== listed.length || imports.some((file, i) => file !== listed[i])) {
  throw new Error('src/main.js 的 import 顺序与 LEGACY_SOURCES 数组不一致：\n  import: ' + imports.join('、') + '\n  数组:   ' + listed.join('、'));
}

/* ---------- 4. 页面入口检查 ---------- */
const html = readFileSync(join(root, 'index.html'), 'utf8');
if (!/assets\/audio\/combat\/bank\.js/.test(html)) {
  throw new Error('index.html 没有加载音频数据仓库 assets/audio/combat/bank.js');
}
const modules = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map(match => match[1]);
if (modules.length !== 1 || !/\/src\/main\.js$/.test(modules[0])) {
  throw new Error('index.html 必须只有一个模块入口，且指向 /src/main.js，当前：' + JSON.stringify(modules));
}

console.log(`语法检查通过：js\\ 下 ${files.length} 个脚本；入口顺序、音频仓库与模块入口一致。`);
