// The camera behind somebody, over their shoulder. Walls and trees push it closer, so nothing's ever in between.
import { ahead, rayBoxes } from './map.js';

// from: [x, y, z] what it looks past, dist: how far back it may go, was: how far back it was a moment ago (it moves back out
// slowly, but gets closer at once). Returns { x, y, z, yaw, pitch, dist }.
export function behind(solid, from, yaw, pitch, dist, was = null, dt = 0) {
  const [fx, fz] = ahead(yaw);
  const back = [-fx * Math.cos(pitch), -Math.sin(pitch), -fz * Math.cos(pitch)];
  const hit = rayBoxes(solid, from, back, dist + 0.2);
  let d = Math.max(0.35, Math.min(dist, (hit?.t ?? Infinity) - 0.15));
  if (was != null && d > was) d = was + (d - was) * Math.min(1, dt * 5);
  return { x: from[0] + back[0] * d, y: Math.max(0.08, from[1] + back[1] * d), z: from[2] + back[2] * d, yaw, pitch, dist: d };
}
