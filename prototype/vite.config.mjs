/* Vite 配置：开发服务器与构建都直接使用仓库内的现有目录，不搬家、不改资源路径。
   - 入口是项目根目录的 index.html，它只加载 src/main.js 一个模块入口；
   - js\ 与 assets\ 仍是唯一事实来源：开发服务器按根路径直接提供，
     构建时 dist\ 会按同样的 URL 结构复制这些目录（见下方 copyRuntimeDirs 插件）；
   - 逻辑代码保持“经典脚本 + 全局变量”的写法，由 src/main.js 按加载顺序逐个 import（?raw），
     这样 tools\sim.cjs 与 tests\*.test.cjs 的 vm 加载方式不受影响；
   - dev 与 build 命令带 --configLoader runner：本工程路径含中文，默认配置加载器会在项目根目录
     生成 .vite.config.mjs.*.tmpdir 临时文件，Windows 的文件监听随后会锁住它并终止整个进程。 */
import { defineConfig } from 'vite';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

/* 这些目录只以运行时 URL 的形式被访问（脚本、音频等），
   Vite 不会把它们当成模块处理，所以开发服务器按根路径直接读取、构建结束时按原样复制到 dist。 */
const COPY_DIRS = ['js', 'assets'];

/* 开发服务器只需要盯住会被热更新的文件：index.html、src\ 与 js\。
   其余目录要么是构建产物，要么是体积庞大的素材工作区（tools\audio 下有成百上千个音频样本），
   全量监听在 Windows 上会持续抛 EBUSY 并拖慢文件系统，所以一律排除。 */
const WATCH_IGNORED = [
  '**/node_modules/**',
  '**/dist/**',
  'tools/audio/**',
  'tools/shots/**',
  '**/.*.tmpdir/**',
];

/* 开发服务器的文件监听在 Windows 上仍有可能因为瞬时文件（编辑器临时文件、杀毒软件锁定）
   抛出 EBUSY/EPERM。chokidar 没有监听 error 事件时 Node 会直接结束进程，
   这里把它降级成一条警告：监听失败最多是这次热更新丢了，不该让整个开发服务器退出。 */
function tolerateWatcherErrors() {
  const attach = watcher => {
    if (watcher && typeof watcher.on === 'function') {
      watcher.on('error', error => console.warn('[vite] 文件监听出错（已忽略，请手动刷新页面）：' + error.message));
    }
  };
  return {
    name: 'mosquito-tolerate-watcher-errors',
    configureServer: server => attach(server.watcher),
    configurePreviewServer: server => attach(server.watcher),
  };
}

function copyRuntimeDirs(outDir) {
  const copy = () => {
    for (const name of COPY_DIRS) {
      const from = join(root, name);
      if (!existsSync(from)) continue;
      const to = join(outDir, name);
      mkdirSync(to, { recursive: true });
      cpSync(from, to, { recursive: true });
    }
  };
  return {
    name: 'mosquito-copy-runtime-dirs',
    apply: 'build',
    closeBundle: copy,
  };
}

export default defineConfig({
  root,
  // 相对基址：dev 与 preview 都在站点根目录，构建产物也能直接挂到任意子目录下。
  base: './',
  plugins: [copyRuntimeDirs(join(root, 'dist')), tolerateWatcherErrors()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    open: false,
    fs: { allow: [root] },
    watch: { ignored: WATCH_IGNORED },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    watch: { ignored: WATCH_IGNORED },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      output: {
        // 单文件主包：不要产物分片，构建出来就是 index.html + 一个 JS 主包 + 静态资源目录。
        inlineDynamicImports: true,
      },
    },
  },
  /* src/main.js 顶层用了 await 等音频数据仓库，Vite 7 的默认构建目标本身就支持顶层 await；
     这里再显式声明一次，避免以后有人调低 target 时构建产物在浏览器里直接报错。 */
  esbuild: {
    legalComments: 'eof',
    supported: { 'top-level-await': true },
  },
});
