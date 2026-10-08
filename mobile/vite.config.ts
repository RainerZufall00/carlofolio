/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Browser development only: the native app talks to Yahoo directly through CapacitorHttp.
const yahooProxy = (host: string) => ({
  target: `https://${host}`,
  changeOrigin: true,
  rewrite: (path: string) => path.replace(/^\/yq\d/, ''),
  headers: { 'User-Agent': 'Mozilla/5.0' },
});

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      // @ionic/react declares no sideEffects, so every Ionic component would be bundled. Its
      // modules only define components when used, so unused ones can be dropped safely.
      treeshake: { moduleSideEffects: (id: string) => !/node_modules\/@ionic\/(react|core\/components)\//.test(id) },
    },
  },
  server: {
    proxy: {
      '/yq1': yahooProxy('query1.finance.yahoo.com'),
      '/yq2': yahooProxy('query2.finance.yahoo.com'),
      '/eod': { target: 'https://eodhd.com', changeOrigin: true, rewrite: (path: string) => path.replace(/^\/eod/, '') },
    },
  },
  test: { environment: 'node', setupFiles: ['tests/setup.ts'] },
});
