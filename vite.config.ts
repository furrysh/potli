import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {execSync} from 'node:child_process';

const buildId = (() => {
  try {
    return execSync('git rev-parse --short=12 HEAD').toString().trim();
  } catch {
    return 'dev';
  }
})();

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {__BUILD_ID__: JSON.stringify(buildId)},
  build: {sourcemap: false, assetsInlineLimit: 0, rollupOptions: {input: {main: 'index.html', google: 'google.html'}}},
});
