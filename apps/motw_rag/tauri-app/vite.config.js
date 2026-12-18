import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim();

export default defineConfig({
  clearScreen: false,
  server: { port: 1430, strictPort: true },
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'safari15' },
  test: {
    environment: 'jsdom',
    restoreMocks: true,
    coverage: { include: ['src/**'], reporter: ['json'] },
  },
});
