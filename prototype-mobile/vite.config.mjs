import { defineConfig } from 'vite';
import { cpSync, mkdirSync, createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const source = join(root, '../prototype');
/* 只暴露运行所需的音频仓库。生产包内包含音频，可独立托管在任意子目录。 */
function sharedAudio() {
  return {
    name: 'mobile-shared-audio',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        if (path !== '/assets/audio/combat/bank.js') return next();
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        const stream = createReadStream(join(source, 'assets/audio/combat/bank.js'));
        stream.on('error', () => { res.statusCode = 500; res.end('音频仓库不可用'); });
        stream.pipe(res);
      });
      server.watcher.on('error', error => console.warn('文件监听失败，请刷新页面：', error.message));
    },
    closeBundle() {
      mkdirSync(join(root, 'dist/assets/audio'), { recursive: true });
      cpSync(join(source, 'assets/audio'), join(root, 'dist/assets/audio'), { recursive: true });
    },
  };
}
export default defineConfig({
  root, base: './', plugins: [sharedAudio()],
  server: {
    host: '0.0.0.0', port: 5174, strictPort: true,
    fs: { allow: [root, source] },
    watch: { ignored: ['**/node_modules/**', '**/dist/**', '**/tools/**', '**/.*.tmpdir/**'] },
  },
  preview: { host: '0.0.0.0', port: 4174, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 4096, rollupOptions: { output: { inlineDynamicImports: true } } },
});
