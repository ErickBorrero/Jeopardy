// Moves a pair of eyes smoothly from square to square. The player's own phone and the TV both use
// it, so the TV shows just what the player sees.
import { DX, DY } from './game.js';

export const STEP_S = 0.36; // seconds to walk one square
export const TURN_S = 0.26; // seconds to turn a quarter

export class Walker {
  constructor(spot) {
    this.jump(spot);
  }
  jump({ x, y, d }) {
    Object.assign(this, { x, y, d, px: x, pz: y, yaw: (-d * Math.PI) / 2, cx: x, cz: y, cyaw: (-d * Math.PI) / 2, queue: [], act: null, look: null, bob: 0, bump: 0 });
  }
  get busy() {
    return this.act != null || this.queue.length > 0;
  }
  // wait: seconds until this step may start (for the TV, see shared/phones/smooth.js)
  go(spot, wait = 0) {
    this.queue.push({ ...spot, wait });
  }
  // Made it: stand there and look at something (the cup in the middle).
  face(x, y) {
    this.look = [x, y];
  }
  // Walked into a wall: a little nudge forward and back.
  knock() {
    if (!this.bump) this.bump = 1;
  }
  // Somebody else's walk, arriving over Wi-Fi: hurry if we fall behind.
  update(dt) {
    this.queue.forEach((q) => (q.wait -= dt));
    const due = this.queue.filter((q) => q.wait <= 0).length;
    let left = dt * (due > 5 ? 4 : due > 2 ? 1.7 : 1);
    while (left > 0) {
      if (!this.act) {
        if (!(this.queue[0]?.wait <= 0)) break; // nowhere to go, or not yet
        const to = this.queue.shift();
        const far = Math.abs(to.x - this.x) + Math.abs(to.y - this.y);
        if (far > 1) {
          const rest = this.queue;
          this.jump(to);
          this.queue = rest;
          continue;
        }
        let turn = (((to.d - this.d) % 4) + 4) % 4;
        if (turn === 3) turn = -1;
        this.act = { fx: this.x, fz: this.y, fy: this.yaw, to, turn, t: 0, len: far ? STEP_S : turn ? TURN_S * (turn === 2 ? 1.6 : 1) : 0.001, far };
        this.d = to.d;
      }
      const a = this.act;
      const use = Math.min(left, a.len - a.t);
      a.t += use;
      left -= use;
      const k = Math.min(1, a.t / a.len);
      const ease = a.far ? k : k * k * (3 - 2 * k);
      this.px = a.fx + (a.to.x - a.fx) * k;
      this.pz = a.fz + (a.to.y - a.fz) * k;
      this.yaw = a.fy - (a.turn * Math.PI * ease) / 2;
      if (a.far) this.bob += use / STEP_S;
      if (k >= 1) {
        this.x = a.to.x;
        this.y = a.to.y;
        this.act = null;
      }
    }
    if (this.look && !this.act) {
      const want = Math.atan2(this.px - this.look[0], this.pz - this.look[1]);
      const off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += off * (1 - Math.exp(-dt * 4));
    }
    if (this.bump) this.bump = Math.max(0, this.bump - dt * 5);
    const s = 1 - Math.exp(-dt * 20);
    this.cx += (this.px - this.cx) * s;
    this.cz += (this.pz - this.cz) * s;
    this.cyaw += (this.yaw - this.cyaw) * s;
  }
  view() {
    const nudge = Math.sin(this.bump * Math.PI) * 0.06;
    return { x: this.cx + DX[this.d] * nudge, z: this.cz + DY[this.d] * nudge, yaw: this.cyaw, bob: Math.sin(this.bob * Math.PI * 2) * 0.022 };
  }
}
