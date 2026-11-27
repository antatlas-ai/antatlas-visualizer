import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/show-code-map/web-page',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // `npm run dev` runs the server on 4747 next to Vite.
    proxy: { '/api': 'http://127.0.0.1:4747' },
  },
  build: {
    outDir: '../../../dist/web',
    emptyOutDir: true,
  },
});
