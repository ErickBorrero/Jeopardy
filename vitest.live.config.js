// The check of the real Google Sheet: `npm run check:sheet`.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { TIME } from './tests/patient.js';
import Verdict from './tests/verdict.js';

export default defineConfig({
  plugins: [react()],
  define: { __LAN_HOSTS__: '[]' },
  test: { reporters: ['default', new Verdict('THE GOOGLE SHEET IS GOOD')], include: ['tests/live/*.test.js'], environment: 'node', testTimeout: TIME, hookTimeout: TIME },
});
