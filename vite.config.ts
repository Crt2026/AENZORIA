import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const isCloudEnv =
    process.env.DISABLE_HMR === 'true' ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.CLOUD_RUN_JOB) ||
    /\.run\.app/i.test(process.env.APP_URL || '');

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'disable-vite-hmr-client-ws',
        apply: 'serve',
        transform(code: string, id: string): { code: string; map: null } | null {
          if (!isCloudEnv) return null;
          if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
            return {
              code: code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled in cloud proxy environment */'
              ),
              map: null,
            };
          }
          return null;
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // Disable HMR in AI Studio / Cloud Run HTTPS proxy environments to avoid failed WebSocket rejections.
      hmr: isCloudEnv ? false : undefined,
      ws: isCloudEnv ? (false as const) : undefined,
      watch: isCloudEnv ? null : {},
    },
  };
});
