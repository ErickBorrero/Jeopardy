// The rules of Wallflowers, with no screens in it. They're the hide and seek ones from shared/hideseek/rules.js, with
// the numbers from config.json.
import config from './config.json';
import { byTheNumbers } from '../../shared/hideseek/rules.js';

export * from '../../shared/hideseek/rules.js';
export const { gains, endRound, withBonus, whistleGap } = byTheNumbers(config);
export const POSE_IDS = ['stand', 'tuck', 'wall', 'rug', 'tall', 'star'];
