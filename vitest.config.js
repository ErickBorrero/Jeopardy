// The checks: `npm test` (see "Checks before every deploy" in README.md).
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import Verdict from './tests/verdict.js';

export default defineConfig({
  plugins: [react()],
  define: { __LAN_HOSTS__: '[]' },
  test: { reporters: ['default', new Verdict('ALL CHECKS PASSED')],
    include: ['tests/*.test.{js,jsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
