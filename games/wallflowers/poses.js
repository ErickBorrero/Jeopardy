// Where somebody goes in a pose that needs more room than standing: sitting with the legs out, or lying on one side. None of it
// may stick into a wall or a cupboard, or hang in the air. The poses themselves are in shared/hideseek/bud.js.
import { POSES } from '../../shared/hideseek/bud.js';
import { LOW, SLIM, SMALL, ahead, fits, groundAt, wallNear } from '../../shared/hideseek/map.js';

const THICK = 0.06; // how far around its spots there has to be room, in meters
const LEAN = 0.6; // how close a wall has to be to go up against it

// How high up the middle of somebody is.
export const middleOf = (a) => (POSES[a.pose]?.mid ?? 0.5) * SMALL;

// Is there room for all of it here, and is it all on the same floor (or bed, or table)?
export const roomFor = (map, { x, y, z, yaw }, pose) => {
  const [c, s] = [Math.cos(yaw) * SMALL, Math.sin(yaw) * SMALL];
  return pose.room.every(([right, back]) => {
    const [px, pz] = [x + right * c + back * s, z - right * s + back * c];
    // The highest floor around it, and the one right under it. (groundAt only looks at 0.6 of how far it's told to.)
    return fits(map, px, y, pz, pose.tall, THICK) && [THICK / 0.6, 0.01].every((r) => groundAt(map, px, y, pz, r) === y);
  });
};
// Can you get from p to there in a straight line? (There may be another room behind a thin wall.)
const reaches = (map, p, y, x, z) => {
  const far = Math.hypot(x - p.x, z - p.z);
  for (let d = 0.05; d < far; d += 0.05) if (!fits(map, p.x + ((x - p.x) * d) / far, y, p.z + ((z - p.z) * d) / far, LOW, THICK)) return false;
  return true;
};
// Every direction, the smallest turns first
const TURNS = Array.from({ length: 16 }, (_, k) => ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8);
// Up to 30 cm away, the nearest first
const AROUND = [0.08, 0.15, 0.22, 0.3].flatMap((d) => Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * d, Math.sin((k * Math.PI) / 4) * d]));

// Somebody at p strikes that pose. Up against a wall that's close by, with their back to it. Or else as they are, turned or moved as
// little as it takes. Returns { x, y, z, yaw, leans }, or null when there's no room for it. leans: is it against a wall?
export function settle(map, p, pose) {
  const y = groundAt(map, p.x, p.y, p.z, SLIM);
  const ok = (to) => roomFor(map, to, pose) && reaches(map, p, y, to.x, to.z) && to;
  const wall = wallNear(map, { ...p, y }, LEAN, [0.12, 0.5, 0.9].map((h) => (h * pose.tall) / SMALL));
  if (wall) {
    const [ax, az] = ahead(wall.yaw);
    const off = (pose.off ?? 0) * SMALL;
    for (let k = 0; k < 13; k++) {
      // Along the wall, out of the corner
      const by = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.07;
      const to = ok({ x: wall.x + ax * off - az * by, y, z: wall.z + az * off + ax * by, yaw: wall.yaw, leans: true });
      if (to) return to;
    }
  }
  for (const [dx, dz] of [[0, 0], ...AROUND])
    for (const turn of TURNS) {
      const to = ok({ x: p.x + dx, y, z: p.z + dz, yaw: p.yaw + turn, leans: false });
      if (to) return to;
    }
  return null;
}
// The same pose turned on the spot, a bit further from the wall if it has to be. Returns { x, z, yaw, leans } or null.
export function turned(map, p, pose, turn) {
  const yaw = p.yaw + turn;
  if (roomFor(map, { ...p, yaw }, pose)) return { x: p.x, z: p.z, yaw, leans: p.leans };
  const near = AROUND.map(([dx, dz]) => ({ x: p.x + dx, z: p.z + dz, yaw, leans: false }));
  return near.find((to) => roomFor(map, { ...to, y: p.y }, pose) && reaches(map, p, p.y, to.x, to.z)) ?? null;
}
