// Where a player is, packed small for sending many times a second. (Showing them smoothly: shared/hideseek/moves.js.)
import { POSE_IDS } from './game.js';
import { r3 } from '../../shared/hideseek/moves.js';

export { Trail, eyes, glide, lasted } from '../../shared/hideseek/moves.js';

export const pack = (a) => [r3(a.x), r3(a.y), r3(a.z), r3(a.yaw), r3(a.pitch ?? 0), Math.max(0, POSE_IDS.indexOf(a.pose)), r3(a.roll ?? 0), a.mv ? 1 : 0, a.fix ?? 0];
export function unpack(p) {
  if (!Array.isArray(p) || p.length < 9 || !p.every(Number.isFinite)) return null;
  const [x, y, z, yaw, pitch, pose, roll, mv, fix] = p;
  return { x, y, z, yaw, pitch, pose: POSE_IDS[pose] ?? 'stand', roll, mv: mv ? 1 : 0, fix };
}
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
