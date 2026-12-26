// The checks: `npm test` (see "Checks before every deploy" in README.md).
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import Verdict from './tests/verdict.js';

export default defineConfig({
  plugins: [react()],
  define: { __LAN_HOSTS__: '[]' },
  test: { reporters: ['default', new Verdict('ALL CHECKS PASSED')],
    include: ['tests/*.test.{js,jsx}', 'tests/places/*.test.js'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.js'],
    // Like in Netlify, where a relay is set up. tests/setup.js clears it away, and this shows that it does: what passes
    // here has to pass there too, or the site doesn't go out.
    env: { VITE_TURN_SERVER: 'relay.example.com', VITE_TURN_USERNAME: 'netlify', VITE_TURN_PASSWORD: 'netlify' },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
