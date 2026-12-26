// "How to play" on a small phone. Its steps are in columns of at least 300 pixels, and a phone that's 320 wide has less room
// than that in the box around them: in almost every game they stuck out of it.
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the steps of How to play are never wider than the box they’re in', () => {
  const styles = ['shared/styles.css', ...readdirSync('games', { recursive: true }).filter((f) => f.endsWith('.css')).map((f) => `games/${f}`)];
  const columns = styles.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\.howto-steps\s*{[^}]*grid-template-columns:([^;}]*)/g)].map((m) => `${f}:${m[1]}`));
  expect(columns.some((c) => c.startsWith('shared/styles.css'))).toBe(true);
  expect(columns.filter((c) => /minmax\((?!0|min\(100%,)/.test(c))).toEqual([]);
});
