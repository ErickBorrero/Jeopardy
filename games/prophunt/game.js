// The rules of Prop Hunt, with no screens in it: the hide and seek ones from shared/hideseek/rules.js with the numbers
// from config.json, plus zapping. It takes a few zaps to knock somebody out, so they get to run.
import config from './config.json';
import * as rules from '../../shared/hideseek/rules.js';

export * from '../../shared/hideseek/rules.js';
export const { gains, endRound, withBonus, whistleGap } = rules.byTheNumbers(config);

export const zapsToWin = (g) => Number(g.settings.zaps) || 2;
// How many seconds the blaster loads after a hit, and after a miss.
export const reloadTimes = ({ settings: s }) => ({ hit: Number(s.reloadHit) || config.laser.hit, miss: Number(s.reloadMiss) || config.laser.miss });

// A laser got hider i. Returns the game with that hit in it, or null if it doesn't count. The last zap is the one that
// finds them.
export const zap = (g, i, by, now) => rules.hit(g, i, by, zapsToWin(g), now);

// How long a hider has to wait before changing again, in seconds.
export const changeWait = (g) => (g.phase === 'seek' ? config.change.hunt : config.change.hide);
