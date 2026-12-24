// A sound listed in a config.json whose file isn't there: the game would quietly use the built-in one.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const configs = [
  'shared/config.json',
  ...readdirSync('games').map((g) => `games/${g}/config.json`),
].filter((p) => existsSync(p));

describe('Sound files', () => {
  it.each(configs)('%s: every sound it lists is in public/', (path) => {
    const { sounds = {} } = JSON.parse(readFileSync(path, 'utf8'));
    const urls = Object.values(sounds).flat().filter((s) => typeof s === 'string' && s.startsWith('/'));
    expect(urls.map((s) => s.split('#')[0]).filter((s) => !existsSync(`public${decodeURI(s)}`))).toEqual([]);
  });
});
