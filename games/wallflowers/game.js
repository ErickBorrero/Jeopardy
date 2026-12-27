// The rules of Wallflowers, with no screens in it: the hide and seek ones from shared/hideseek/rules.js with the numbers
// from config.json, plus spraying. Setup says how many sprays it takes to get somebody out.
import config from './config.json';
import { takeoff } from '../../shared/hideseek/map.js';
import { byTheNumbers, hit } from '../../shared/hideseek/rules.js';

export * from '../../shared/hideseek/rules.js';
export const { gains, endRound, withBonus, whistleGap } = byTheNumbers(config);
export const spraysToWin = (g) => Number(g.settings.sprays) || 1;
// Hider i got sprayed. Returns the game with that in it, or null if it doesn't count.
export const spray = (g, i, by, now) => hit(g, i, by, spraysToWin(g), now);
// Does a seeker's bottle never run out? Up to setup, and it's off unless somebody turns it on.
export const endless = (g) => Boolean(g.settings.endless);
// Are all the small things there? Up to setup, and they're put away unless somebody wants them. (A game from before there was a
// choice keeps them.)
export const clutter = (g) => g.settings.clutter !== false;
// Hiders climb walls and hop onto shelves and cupboards from there, so seekers jump twice as high as they do. That gets them up on
// everything they fit on. (Hiders jump like everybody else: about a meter.)
export const BOOST = takeoff(config.jump.seeker);
// In the order they're sent (actor.js), so new ones go at the end.
export const POSE_IDS = ['stand', 'tuck', 'wall', 'rug', 'tall', 'star', 'sit', 'beach'];
