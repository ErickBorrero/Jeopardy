// The rules of Prop Hunt, with no screens in it: the hide and seek ones from shared/hideseek/rules.js with the numbers
// from config.json, plus zapping. It takes a few zaps to knock somebody out, so they get to run.
import config from './config.json';
import * as rules from '../../shared/hideseek/rules.js';

export * from '../../shared/hideseek/rules.js';
export const { gains, endRound, withBonus, whistleGap } = rules.byTheNumbers(config);

// hits: { hider: how many times they've been zapped }
export const nextRound = (g, now) => ({ ...rules.nextRound(g, now), hits: {} });

export const zapsToWin = (g) => Number(g.settings.zaps) || 2;
// How many seconds the blaster loads after a hit, and after a miss.
export const reloadTimes = ({ settings: s }) => ({ hit: Number(s.reloadHit) || config.laser.hit, miss: Number(s.reloadMiss) || config.laser.miss });

// A laser got hider i. Returns the game with that hit in it, or null if it doesn't count. The last zap is the one that
// finds them.
export function zap(g, i, by, now = Date.now()) {
  const found = rules.find(g, i, by, now);
  if (!found) return null;
  const hits = { ...g.hits, [i]: (g.hits?.[i] ?? 0) + 1 };
  return { ...(hits[i] >= zapsToWin(g) ? found : g), hits };
}

// How long a hider has to wait before changing again, in seconds.
export const changeWait = (g) => (g.phase === 'seek' ? config.change.hunt : config.change.hide);
