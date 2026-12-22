// Where a player is, packed small for sending many times a second, and smoothed out on arrival.
import { POSE_IDS } from './game.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
export const pack = (a) => [r3(a.x), r3(a.y), r3(a.z), r3(a.yaw), r3(a.pitch ?? 0), Math.max(0, POSE_IDS.indexOf(a.pose)), r3(a.roll ?? 0), a.mv ? 1 : 0, a.fix ?? 0];
export function unpack(p) {
  if (!Array.isArray(p) || p.length < 9 || !p.every(Number.isFinite)) return null;
  const [x, y, z, yaw, pitch, pose, roll, mv, fix] = p;
  return { x, y, z, yaw, pitch, pose: POSE_IDS[pose] ?? 'stand', roll, mv: mv ? 1 : 0, fix };
}
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

// Slide from where it's drawn toward where it is. s: the drawn one (or null), a: the real one.
export function glide(s, a, dt) {
  if (!s || Math.hypot(a.x - s.x, a.z - s.z) > 2.5) return { ...a, moving: Boolean(a.mv) };
  const k = 1 - Math.exp(-dt * 13);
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

export const lasted = (ms) => (ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} seconds` : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);

// Looking through somebody's eyes
export const eyes = (a) => ({ x: a.x, y: a.y + 0.74 + (a.bob ?? 0), z: a.z, yaw: a.yaw, pitch: a.pitch ?? 0, fov: 64 });
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
