import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/show-code-map/web-page',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // `npm run dev` runs the server on 4747 next to Vite. The proxy keeps the Host of the page: the
    // server accepts a POST only from the page of its Host (`origin-guard.ts`).
    proxy: { '/api': { target: 'http://127.0.0.1:4747', changeOrigin: false } },
  },
  build: {
    outDir: '../../../dist/web',
    emptyOutDir: true,
  },
});
