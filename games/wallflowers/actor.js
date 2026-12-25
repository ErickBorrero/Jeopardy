// Where a player is, packed small for sending many times a second, and smoothed out on arrival.
import { POSE_IDS } from './game.js';
import { Cushion } from '../../shared/phones/smooth.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
export const pack = (a) => [r3(a.x), r3(a.y), r3(a.z), r3(a.yaw), r3(a.pitch ?? 0), Math.max(0, POSE_IDS.indexOf(a.pose)), r3(a.roll ?? 0), a.mv ? 1 : 0, a.fix ?? 0];
export function unpack(p) {
  if (!Array.isArray(p) || p.length < 9 || !p.every(Number.isFinite)) return null;
  const [x, y, z, yaw, pitch, pose, roll, mv, fix] = p;
  return { x, y, z, yaw, pitch, pose: POSE_IDS[pose] ?? 'stand', roll, mv: mv ? 1 : 0, fix };
}
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

// Slide from where it's drawn toward where it is. s: the drawn one (or null), a: the real one.
export function glide(s, a, dt, speed = 13) {
  if (!s || Math.hypot(a.x - s.x, a.z - s.z) > 2.5) return { ...a, moving: Boolean(a.mv) };
  const k = 1 - Math.exp(-dt * speed);
  s.x += (a.x - s.x) * k;
  s.y += (a.y - s.y) * k;
  s.z += (a.z - s.z) * k;
  s.yaw = turn(s.yaw, a.yaw, k);
  s.pitch += ((a.pitch ?? 0) - s.pitch) * k;
  s.roll = a.roll;
  s.pose = a.pose;
  s.moving = Boolean(a.mv);
  return s;
}

// Somebody's way through the house, for the TV to show at the pace they really went. A phone only tells where it is
// about ten times a second, and only when that changes, so the TV fills in what's between two spots. For that it
// has to stay a moment behind, a bit more when the Wi-Fi is busy.
const STEP = 100; // ms between two spots from a phone
export class Trail {
  constructor() {
    this.cushion = new Cushion();
    this.spots = [];
  }
  // a: where they are now. late: from onPlayer().
  add(a, late, now = Date.now()) {
    this.cushion.hold(late, now);
    // Put somewhere else by the TV (a new round): the way there doesn't count.
    if (this.spots.at(-1)?.fix !== a.fix) this.spots = [];
    const last = this.spots.at(-1);
    const at = Math.max(now - late, last ? last.at + 1 : 0);
    // They only just started moving again.
    if (last && at - last.at > STEP * 1.5) this.spots.push({ ...last, at: at - STEP });
    this.spots.push({ ...a, at });
    if (this.spots.length > 60) this.spots.splice(0, 30); // while nobody's being shown them
  }
  // Where to show them now. fix: from the TV's own copy, because the trail may be from before it moved them.
  show(fix, now = Date.now()) {
    const { spots, cushion } = this;
    if (spots.at(-1)?.fix !== fix) return null;
    // The moment being shown waits for the next spot, and never goes back, also not when the cushion has to grow.
    this.moment = Math.min(spots.at(-1).at, Math.max(this.moment ?? 0, now - STEP - cushion.size));
    while (spots.length > 1 && spots[1].at <= this.moment) spots.shift();
    const [a, b] = spots;
    const k = b ? (this.moment - a.at) / (b.at - a.at) : 0;
    if (k <= 0) return a;
    const mix = (key) => a[key] + (b[key] - a[key]) * k;
    return { ...a, x: mix('x'), y: mix('y'), z: mix('z'), yaw: turn(a.yaw, b.yaw, k), pitch: mix('pitch'), mv: b.mv };
  }
}

export const lasted = (ms) => (ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} seconds` : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);

// Looking through somebody's eyes
export const eyes = (a) => ({ x: a.x, y: a.y + 0.74 + (a.bob ?? 0), z: a.z, yaw: a.yaw, pitch: a.pitch ?? 0, fov: 64 });
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
