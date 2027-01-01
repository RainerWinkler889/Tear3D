import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const host = process.env.TAURI_DEV_HOST;

function devImageProxyPlugin(): Plugin {
  return {
    name: 'tear3d-dev-image-proxy',
    configureServer(server) {
      server.middlewares.use('/__tear3d_img_proxy', async (req, res) => {
        try {
          const parsed = new URL(req.url || '', 'http://127.0.0.1');
          const target = parsed.searchParams.get('url');
          if (!target || !/^https?:\/\//i.test(target)) {
            res.statusCode = 400;
            res.end('Invalid url');
            return;
          }
          const upstream = await fetch(target, {
            headers: { 'User-Agent': 'Tear3D/0.2 (Dev Image Proxy)' },
          });
          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.end(`Upstream HTTP ${upstream.status}`);
            return;
          }
          const buf = Buffer.from(await upstream.arrayBuffer());
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(buf);
        } catch (err) {
          res.statusCode = 502;
          res.end(String(err));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devImageProxyPlugin()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  build: {
    target: 'esnext',
  },
});
