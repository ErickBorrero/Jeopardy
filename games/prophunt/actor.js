// Where a player is and what they look like, packed small for sending many times a second. kind: the thing they've turned
// into, by its number in the place's list (see place.js), or 0. (Showing them smoothly: shared/hideseek/moves.js.)
import { r3 } from '../../shared/hideseek/moves.js';

export const pack = (a) => [r3(a.x), r3(a.y), r3(a.z), r3(a.yaw), r3(a.pitch ?? 0), a.kind ?? 0, a.mv ? 1 : 0, a.fix ?? 0];
export function unpack(p) {
  if (!Array.isArray(p) || p.length < 8 || !p.every(Number.isFinite)) return null;
  const [x, y, z, yaw, pitch, kind, mv, fix] = p;
  return { x, y, z, yaw, pitch, kind, mv: mv ? 1 : 0, fix };
}
