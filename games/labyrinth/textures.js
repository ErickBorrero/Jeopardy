// Every picture in the labyrinth (stone, moss, leaves, sky…) is drawn here in code, so there are
// no image files to download.
import * as THREE from 'three';
import painted from '../../shared/painted.js';

export function rngFrom(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function finish(c, { repeat = true, color = true } = {}) {
  const t = painted(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// Draw something so it wraps around the left/right (and top/bottom) edges of a tile.
function wrapped(w, h, x, y, r, draw) {
  for (const ox of x < r ? [0, w] : x > w - r ? [0, -w] : [0])
    for (const oy of y < r ? [0, h] : y > h - r ? [0, -h] : [0]) draw(x + ox, y + oy);
}

function speckle(g, w, h, rng, count, light, dark) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = rng() < 0.5 ? `rgba(255,255,255,${rng() * light})` : `rgba(0,0,0,${rng() * dark})`;
    const s = 1 + rng() * 2.4;
    g.fillRect(rng() * w, rng() * h, s, s);
  }
}

function leaf(g, x, y, len, angle, fill, vein) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(-len / 2, 0);
  g.quadraticCurveTo(0, -len * 0.42, len / 2, 0);
  g.quadraticCurveTo(0, len * 0.42, -len / 2, 0);
  g.fill();
  if (vein) {
    g.strokeStyle = vein;
    g.lineWidth = Math.max(0.8, len * 0.05);
    g.beginPath();
    g.moveTo(-len / 2, 0);
    g.lineTo(len * 0.4, 0);
    g.stroke();
  }
  g.restore();
}

function mossPatch(g, w, h, x, y, r, rng) {
  wrapped(w, h * 99, x, y + h * 40, r, (px, py) => {
    for (let i = 0; i < r * 3.4; i++) {
      const a = rng() * 6.283;
      const d = Math.sqrt(rng()) * r * (0.7 + 0.3 * Math.sin(a * 3 + x));
      const s = 1.5 + rng() * 4;
      g.fillStyle = hsl(76 + rng() * 30, 34 + rng() * 18, 18 + rng() * 20, 0.8);
      g.beginPath();
      g.arc(px + Math.cos(a) * d, py - h * 40 + Math.sin(a) * d * 0.7, s, 0, 6.283);
      g.fill();
    }
  });
}

// Old stone blocks with moss creeping up from the ground and down from the top.
export function stoneWall(seed = 3) {
  const rng = rngFrom(seed);
  const W = 1024;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const [b, bg] = canvas(W, H);
  g.fillStyle = '#23251f';
  g.fillRect(0, 0, W, H);
  bg.fillStyle = '#000';
  bg.fillRect(0, 0, W, H);
  const rows = 6;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const cuts = [];
    let x = (r % 2) * 90 + rng() * 50;
    const x0 = x;
    while (x < W + x0 - 110) {
      cuts.push(x);
      x += 170 + rng() * 130;
    }
    cuts.forEach((from, i) => {
      const to = i + 1 < cuts.length ? cuts[i + 1] : x0 + W;
      const tone = 34 + rng() * 15;
      const hue = 45 + rng() * 45;
      const pad = 5 + rng() * 3;
      for (const o of [0, -W]) {
        const bx = from + o + pad;
        const by = r * rh + pad;
        const bw = to - from - pad * 2;
        const bh = rh - pad * 2;
        if (bx > W || bx + bw < 0) continue;
        const grad = g.createLinearGradient(0, by, 0, by + bh);
        grad.addColorStop(0, hsl(hue, 8, tone + 9));
        grad.addColorStop(0.2, hsl(hue, 8, tone));
        grad.addColorStop(1, hsl(hue, 10, tone - 10));
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 16);
        g.fill();
        g.strokeStyle = 'rgba(255,255,240,0.13)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(bx + 14, by + 3);
        g.lineTo(bx + bw - 14, by + 3);
        g.stroke();
        const v = 150 + rng() * 80;
        for (let k = 0; k < 14; k++) {
          const deep = v * Math.sin(((k + 1) / 14) * (Math.PI / 2));
          bg.fillStyle = `rgb(${deep},${deep},${deep})`;
          bg.beginPath();
          bg.roundRect(bx + k, by + k, bw - k * 2, bh - k * 2, 16);
          bg.fill();
        }
      }
    });
  }
  speckle(g, W, H, rng, 15000, 0.1, 0.2);
  speckle(bg, W, H, rng, 9000, 0.12, 0.3);
  // Cracks
  for (let i = 0; i < 12; i++) {
    let x = rng() * W;
    let y = rng() * H;
    g.strokeStyle = 'rgba(12,12,8,0.55)';
    g.lineWidth = 1.5 + rng() * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.lineTo((x += (rng() - 0.5) * 44), (y += rng() * 30));
    g.stroke();
  }
  // Moss: along the ground, along the top, and in the joints.
  for (let i = 0; i < 120; i++) mossPatch(g, W, H, rng() * W, H - Math.abs(rng() + rng() - 1) * 330, 26 + rng() * 56, rng);
  for (let i = 0; i < 70; i++) mossPatch(g, W, H, rng() * W, Math.abs(rng() + rng() - 1) * 190, 22 + rng() * 44, rng);
  for (let i = 0; i < 70; i++) mossPatch(g, W, H, rng() * W, Math.round(rng() * rows) * rh, 14 + rng() * 30, rng);
  // Hanging vines
  for (let i = 0; i < 5; i++) {
    let x = rng() * W;
    const end = 240 + rng() * 420;
    for (let y = 0; y < end; y += 9) {
      x += Math.sin(y / 37 + i) * 2.4;
      wrapped(W, H * 9, x, y + 99, 20, (px) => leaf(g, px + (rng() - 0.5) * 22, y, 15 + rng() * 11, rng() * 6.283, hsl(88 + rng() * 25, 42, 18 + rng() * 17)));
    }
  }
  shadeDown(g, W, H, 0.5);
  return { map: finish(c), bump: finish(b, { color: false }) };
}

// Darker toward the ground, as if the light came from above.
function shadeDown(g, W, H, amount) {
  const ao = g.createLinearGradient(0, 0, 0, H);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(0.55, `rgba(0,0,0,${amount * 0.25})`);
  ao.addColorStop(1, `rgba(0,0,0,${amount})`);
  g.fillStyle = ao;
  g.fillRect(0, 0, W, H);
}

// A clipped hedge: layers of small leaves, dark inside and light outside.
export function hedgeWall(seed = 5) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#1b2a14';
  g.fillRect(0, 0, S, S);
  for (let layer = 0; layer < 5; layer++) {
    for (let i = 0; i < 2300; i++) {
      const l = 17 + layer * 5.5 + rng() * 9;
      const fill = hsl(82 + rng() * 26, 27 + rng() * 15, l);
      const len = 26 + rng() * 16;
      const ang = rng() * 6.283;
      wrapped(S, S, rng() * S, rng() * S, 24, (x, y) => leaf(g, x, y, len, ang, fill, layer > 2 ? 'rgba(220,255,170,0.16)' : null));
    }
    g.fillStyle = 'rgba(10,22,6,0.13)';
    if (layer < 4) g.fillRect(0, 0, S, S);
  }
  shadeDown(g, S, S, 0.42);
  return { map: finish(c) };
}

// A see-through cluster of leaves, stuck onto the hedge so its edges look bushy.
export function leafCard(seed = 8) {
  const rng = rngFrom(seed);
  const S = 256;
  const [c, g] = canvas(S);
  for (let i = 0; i < 120; i++) {
    const a = rng() * 6.283;
    const d = Math.sqrt(rng()) * 96;
    leaf(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 30 + rng() * 18, rng() * 6.283, hsl(82 + rng() * 24, 34, 22 + (i / 120) * 20 + rng() * 6), 'rgba(220,255,170,0.18)');
  }
  return finish(c, { repeat: false });
}

export function flowerCard() {
  const S = 128;
  const [c, g] = canvas(S);
  for (let p = 0; p < 6; p++) {
    g.save();
    g.translate(64, 64);
    g.rotate((p * Math.PI) / 3);
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(0, -32, 18, 28, 0, 0, 6.283);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#d9a520';
  g.beginPath();
  g.arc(64, 64, 15, 0, 6.283);
  g.fill();
  return finish(c, { repeat: false });
}

// A cloth banner with a labyrinth emblem; each corner of the maze tints it its own color.
export function bannerCloth() {
  const W = 256;
  const H = 464;
  const [c, g] = canvas(W, H);
  g.beginPath();
  g.moveTo(8, 0);
  g.lineTo(W - 8, 0);
  g.lineTo(W - 8, H - 4);
  g.lineTo(W / 2, H - 78);
  g.lineTo(8, H - 4);
  g.closePath();
  g.save();
  g.clip();
  for (let x = 0; x < W; x++) {
    const l = 200 + Math.sin(x / 19) * 28;
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.fillRect(x, 0, 1, H);
  }
  g.fillStyle = 'rgba(40,30,20,0.9)';
  g.fillRect(0, 0, W, 22);
  g.strokeStyle = 'rgba(255,244,205,0.95)';
  g.lineWidth = 9;
  g.strokeRect(24, 40, W - 48, H);
  g.lineWidth = 10;
  for (const [r, from] of [[70, 0.5], [47, 3.6], [24, 1.2]]) {
    g.beginPath();
    g.arc(W / 2, 190, r, from, from + 5.3);
    g.stroke();
  }
  g.restore();
  return finish(c, { repeat: false });
}

export function grassFloor(seed = 11) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#8f7f5c';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const r = 2 + rng() * 5;
    const l = 36 + rng() * 32;
    wrapped(S, S, rng() * S, rng() * S, 8, (x, y) => {
      g.fillStyle = hsl(36 + rng() * 10, 20 + rng() * 12, l, 0.85);
      g.beginPath();
      g.ellipse(x, y, r, r * 0.75, l, 0, 6.283);
      g.fill();
    });
  }
  // Grass creeping in from the hedges (the tile's edges are where the walls stand).
  for (let i = 0; i < 9000; i++) {
    const e = Math.pow(rng(), 2.2) * 250;
    const along = rng() * S;
    const [x, y] = [[e, along], [S - e, along], [along, e], [along, S - e]][Math.floor(rng() * 4)];
    g.strokeStyle = hsl(86 + rng() * 26, 40, 17 + rng() * 22, 0.9);
    g.lineWidth = 2 + rng() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rng() - 0.5) * 18, y - 8 - rng() * 15);
    g.stroke();
  }
  return { map: finish(c) };
}

export function stoneFloor(seed = 12) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#1b1d17';
  g.fillRect(0, 0, S, S);
  const n = 3;
  const s = S / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const t = 25 + rng() * 11;
      const cut = y % 2 === x % 2 && rng() < 0.6 ? 0.5 : 1;
      for (let k = 0; k < 1 / cut; k++) {
        const px = x * s + 6 + k * cut * s;
        const grad = g.createLinearGradient(px, y * s, px + s * cut, y * s + s);
        grad.addColorStop(0, hsl(60, 7, t + 7));
        grad.addColorStop(1, hsl(60, 8, t - 3));
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(px, y * s + 6, s * cut - 12, s - 12, 18);
        g.fill();
      }
    }
  speckle(g, S, S, rng, 16000, 0.09, 0.22);
  for (let i = 0; i < 60; i++) {
    const e = Math.pow(rng(), 2) * 190;
    const along = rng() * S;
    const [x, y] = [[e, along], [S - e, along], [along, e], [along, S - e]][Math.floor(rng() * 4)];
    mossPatch(g, S, S, x, y, 16 + rng() * 34, rng);
  }
  return { map: finish(c) };
}

// Rows of blocks for the newer worlds. look: { rows, base, hue, sat, light: [from, range], round }
// Returns the picture, its bumps, and where each joint runs (for glowing cracks).
function blocks(rng, { rows, base, hue, sat, light, round = 12 }) {
  const S = 1024;
  const [c, g] = canvas(S);
  const [b, bg] = canvas(S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  bg.fillStyle = '#000';
  bg.fillRect(0, 0, S, S);
  const rh = S / rows;
  const joints = [];
  for (let r = 0; r < rows; r++) {
    const per = 4;
    const bw = S / per;
    const shift = (r % 2) * (bw / 2);
    for (let k = 0; k < per; k++) {
      const l = light[0] + rng() * light[1];
      const h = hue + (rng() - 0.5) * 12;
      joints.push([k * bw + shift, r * rh, (r + 1) * rh]);
      for (const o of [0, -S]) {
        const x = k * bw + shift + o + 5;
        const y = r * rh + 5;
        const grad = g.createLinearGradient(0, y, 0, y + rh);
        grad.addColorStop(0, hsl(h, sat, l + 7));
        grad.addColorStop(0.25, hsl(h, sat, l));
        grad.addColorStop(1, hsl(h, sat, l - 8));
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x, y, bw - 10, rh - 10, round);
        g.fill();
        for (let d = 0; d < 10; d++) {
          const v = 200 * Math.sin(((d + 1) / 10) * (Math.PI / 2));
          bg.fillStyle = `rgb(${v},${v},${v})`;
          bg.beginPath();
          bg.roundRect(x + d, y + d, bw - 10 - d * 2, rh - 10 - d * 2, round);
          bg.fill();
        }
      }
    }
  }
  return { c, g, b, bg, S, rh, joints };
}

// Snow or sand blown up against the foot of a wall.
function drift(g, S, rng, colors, high) {
  colors.forEach((color, k) => {
    const a = rng() * 6;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, S);
    // Whole waves only, so the tile's left and right edges meet.
    for (let x = 0; x <= S; x += 8) {
      const t = (x / S) * Math.PI * 2;
      g.lineTo(x, S - high * (1 - k * 0.28) * (0.6 + 0.25 * Math.sin(t * 2 + a) + 0.15 * Math.sin(t * 5 + a * 2)));
    }
    g.lineTo(S, S);
    g.fill();
  });
}

// Blocks of ice, with frost inside, icicles on top and snow at the foot.
export function iceWall(seed = 31) {
  const rng = rngFrom(seed);
  const { c, g, b, S } = blocks(rng, { rows: 4, base: '#4f86ad', hue: 202, sat: 48, light: [62, 13], round: 20 });
  for (let i = 0; i < 60; i++) {
    let x = rng() * S;
    let y = rng() * S;
    g.strokeStyle = `rgba(240,252,255,${0.12 + rng() * 0.35})`;
    g.lineWidth = 1 + rng() * 2.5;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) g.lineTo((x += (rng() - 0.4) * 70), (y += (rng() - 0.5) * 80));
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const r = 30 + rng() * 80;
    wrapped(S, S, rng() * S, rng() * S, r, (x, y) => {
      const p = g.createRadialGradient(x, y, 0, x, y, r);
      p.addColorStop(0, 'rgba(255,255,255,0.28)');
      p.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = p;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  speckle(g, S, S, rng, 5000, 0.35, 0.04);
  shadeDown(g, S, S, 0.22);
  for (let x = 14; x < S; x += 22 + rng() * 34) {
    const len = 40 + rng() * 150;
    const w = 7 + rng() * 9;
    const p = g.createLinearGradient(0, 0, 0, len);
    p.addColorStop(0, '#ffffff');
    p.addColorStop(1, 'rgba(190,230,250,0.75)');
    g.fillStyle = p;
    g.beginPath();
    g.moveTo(x - w, 0);
    g.quadraticCurveTo(x - 2, len * 0.5, x, len);
    g.quadraticCurveTo(x + 2, len * 0.5, x + w, 0);
    g.fill();
  }
  g.fillStyle = '#f7fcff';
  g.fillRect(0, 0, S, 26);
  drift(g, S, rng, ['#c9e0ef', '#e4f1f9', '#f8fcff'], 190);
  return { map: finish(c), bump: finish(b, { color: false }) };
}

// Sandstone with a band of carved signs (made-up ones: suns, waves, pyramids, spirals).
export function desertWall(seed = 37) {
  const rng = rngFrom(seed);
  const { c, g, b, bg, S, rh } = blocks(rng, { rows: 5, base: '#6d4c28', hue: 34, sat: 46, light: [50, 10], round: 8 });
  speckle(g, S, S, rng, 17000, 0.12, 0.16);
  for (let i = 0; i < 14; i++) {
    let x = rng() * S;
    let y = rng() * S;
    g.strokeStyle = 'rgba(70,42,18,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) g.lineTo((x += (rng() - 0.5) * 40), (y += rng() * 30));
    g.stroke();
  }
  const top = rh;
  g.fillStyle = hsl(37, 50, 63);
  g.fillRect(0, top + 4, S, rh - 8);
  g.fillStyle = '#2f7f8c';
  g.fillRect(0, top + 4, S, 12);
  g.fillRect(0, top + rh - 16, S, 12);
  bg.fillStyle = '#e6e6e6';
  bg.fillRect(0, top + 4, S, rh - 8);
  const signs = [
    (p) => {
      p.arc(0, 0, 24, 0, 7);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        p.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
        p.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
      }
    },
    (p) => [-26, 0, 26].forEach((y) => {
      p.moveTo(-50, y);
      for (let k = 1; k <= 8; k++) p.lineTo(-50 + k * 12.5, y + (k % 2 ? -14 : 0));
    }),
    (p) => {
      p.moveTo(-50, 40);
      p.lineTo(0, -46);
      p.lineTo(50, 40);
      p.closePath();
      p.moveTo(-25, 40);
      p.lineTo(0, -4);
      p.lineTo(25, 40);
    },
    (p) => {
      for (let t = 0; t < 14; t += 0.3) p[t ? 'lineTo' : 'moveTo'](Math.cos(t) * (4 + t * 3.1), Math.sin(t) * (4 + t * 3.1));
    },
  ];
  for (let k = 0; k < 7; k++) {
    for (const [q, color, off] of [[g, 'rgba(255,236,190,0.75)', 3], [g, '#74451c', 0], [bg, '#222', 0]]) {
      q.save();
      q.translate(((k + 0.5) * S) / 7 + off, top + rh / 2 + off);
      q.strokeStyle = color;
      q.lineWidth = 9;
      q.lineCap = q.lineJoin = 'round';
      q.beginPath();
      signs[k % signs.length](q);
      q.stroke();
      q.restore();
    }
  }
  shadeDown(g, S, S, 0.3);
  drift(g, S, rng, ['#b98a4e', '#cfa062', '#deb475'], 150);
  return { map: finish(c), bump: finish(b, { color: false }) };
}

const SPRINKLES = ['#ff5a8a', '#ffd23f', '#5ad1ff', '#8be36b', '#b98bff', '#ffffff'];
function sprinkles(g, S, rng, count, from, to) {
  for (let i = 0; i < count; i++) {
    const color = SPRINKLES[Math.floor(rng() * SPRINKLES.length)];
    const a = rng() * 6.283;
    wrapped(S, S * 9, rng() * S, S + from + rng() * (to - from), 16, (x, y) => {
      g.save();
      g.translate(x, y - S);
      g.rotate(a);
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(-13, -4.5, 26, 9, 4.5);
      g.fill();
      g.restore();
    });
  }
}

// A layer cake: sponge, cream, and pink frosting dripping down from the top.
export function candyWall(seed = 41) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  const layers = [['#f7b6cf', 0, 400], ['#fff3dc', 400, 470], ['#a8dfd0', 470, 720], ['#fff3dc', 720, 790], ['#d9a066', 790, 1024]];
  layers.forEach(([color, y, to]) => {
    g.fillStyle = color;
    g.fillRect(0, y, S, to - y);
  });
  // Crumbs and air bubbles in the sponge
  for (let i = 0; i < 2600; i++) {
    const r = 1.5 + rng() * 4;
    g.fillStyle = rng() < 0.5 ? 'rgba(120,60,50,0.13)' : 'rgba(255,255,255,0.28)';
    g.beginPath();
    g.ellipse(rng() * S, rng() * S, r * 1.3, r, 0, 0, 6.283);
    g.fill();
  }
  // Wavy cream between the layers
  [435, 755].forEach((y) => {
    g.fillStyle = '#fffaf0';
    for (let x = 0; x < S; x += 64) {
      g.beginPath();
      g.ellipse(x + 32, y, 37, 43, 0, 0, 6.283);
      g.fill();
    }
    g.strokeStyle = 'rgba(190,140,110,0.3)';
    g.lineWidth = 4;
    for (let x = 0; x < S; x += 64) {
      g.beginPath();
      g.arc(x + 32, y - 6, 34, 0.35, Math.PI - 0.35);
      g.stroke();
    }
  });
  sprinkles(g, S, rng, 60, 490, 700);
  shadeDown(g, S, S, 0.2);
  const drips = Array.from({ length: 12 }, () => 110 + rng() * 190);
  for (const [color, dy] of [['rgba(150,30,80,0.25)', 12], ['#ff6fa5', 0]]) {
    g.fillStyle = color;
    g.fillRect(0, 0, S, 80 + dy);
    const w = S / drips.length;
    drips.forEach((len, k) => {
      g.beginPath();
      g.roundRect(k * w + 3, -60, w - 6, len + 60 + dy, w / 2);
      g.fill();
    });
  }
  g.fillStyle = 'rgba(255,255,255,0.5)';
  drips.forEach((len, k) => {
    g.beginPath();
    g.roundRect((k * S) / drips.length + 18, 40, 10, Math.max(20, len - 90), 5);
    g.fill();
  });
  sprinkles(g, S, rng, 46, 14, 100);
  return { map: finish(c) };
}

// A lollipop, white so each corner of the maze can tint it its own color.
export function lollipop() {
  const W = 256;
  const H = 464;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(W / 2 - 9, 200, 18, 256, 9);
  g.fill();
  g.beginPath();
  g.arc(W / 2, 124, 114, 0, 7);
  g.fill();
  g.strokeStyle = 'rgba(90,40,70,0.42)';
  g.lineWidth = 17;
  g.lineCap = 'round';
  g.beginPath();
  for (let t = 0; t < 19; t += 0.12) g[t ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(t) * t * 5.3, 124 + Math.sin(t) * t * 5.3);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath();
  g.ellipse(W / 2 - 46, 70, 26, 13, -0.7, 0, 7);
  g.fill();
  return finish(c, { repeat: false });
}

// A glowing crack, drawn on the picture and on the map of what gives off light.
function crack(g, l, points, wide) {
  for (const [q, color, w] of [[g, '#5a1406', wide * 2.6], [g, '#ff7a1c', wide], [l, 'rgba(255,70,0,0.28)', wide * 4], [l, '#ff6a10', wide * 1.3], [l, '#ffd070', wide * 0.5]]) {
    q.strokeStyle = color;
    q.lineWidth = w;
    q.lineCap = q.lineJoin = 'round';
    q.beginPath();
    points.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
    q.stroke();
  }
}

// Black rock with lava shining through the cracks.
export function lavaWall(seed = 43) {
  const rng = rngFrom(seed);
  const { c, g, b, S, rh, joints } = blocks(rng, { rows: 5, base: '#0d0807', hue: 12, sat: 11, light: [17, 8], round: 26 });
  const [lc, l] = canvas(S);
  l.fillStyle = '#000';
  l.fillRect(0, 0, S, S);
  speckle(g, S, S, rng, 16000, 0.1, 0.3);
  shadeDown(g, S, S, 0.25);
  joints.forEach(([x, y, to]) => {
    if (rng() < 0.45 && x > 20) crack(g, l, [[x, y + 8], [x + (rng() - 0.5) * 8, (y + to) / 2], [x, to - 8]], 5 + rng() * 4);
  });
  for (let r = 1; r < 5; r++) {
    for (let k = 0; k < 3; k++) {
      let x = 40 + rng() * (S - 400);
      const pts = [];
      for (let n = 0; n < 6; n++) pts.push([(x += 20 + rng() * 34), r * rh + (rng() - 0.5) * 9]);
      crack(g, l, pts, 4 + rng() * 5 + r * 0.9);
    }
  }
  // A glow from below
  const up = l.createLinearGradient(0, S * 0.72, 0, S);
  up.addColorStop(0, 'rgba(255,60,0,0)');
  up.addColorStop(1, 'rgba(255,70,0,0.3)');
  l.fillStyle = up;
  l.fillRect(0, 0, S, S);
  return { map: finish(c), bump: finish(b, { color: false }), glow: finish(lc) };
}

export function snowFloor(seed = 51) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#dbe9f3';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const r = 40 + rng() * 110;
    const col = rng() < 0.55 ? '255,255,255' : '160,192,218';
    wrapped(S, S, rng() * S, rng() * S, r, (x, y) => {
      const p = g.createRadialGradient(x, y, 0, x, y, r);
      p.addColorStop(0, `rgba(${col},0.3)`);
      p.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = p;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  speckle(g, S, S, rng, 9000, 0.8, 0.07);
  return { map: finish(c) };
}

export function sandFloor(seed = 52) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#cda566';
  g.fillRect(0, 0, S, S);
  // Ripples left by the wind (whole waves, so the tiles join up)
  for (let y = 0; y < S; y += 32) {
    for (const [off, color] of [[0, 'rgba(120,78,34,0.28)'], [9, 'rgba(255,232,178,0.4)']]) {
      g.strokeStyle = color;
      g.lineWidth = 8;
      g.beginPath();
      for (let x = -10; x <= S + 10; x += 10) {
        const t = (x / S) * Math.PI * 2;
        g.lineTo(x, y + off + Math.sin(t * 2 + y) * 7 + Math.sin(t * 3 + y * 2) * 5);
      }
      g.stroke();
    }
  }
  speckle(g, S, S, rng, 20000, 0.2, 0.2);
  return { map: finish(c) };
}

// Biscuit tiles with icing between them.
export function candyFloor(seed = 53) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  g.fillStyle = '#fff6ea';
  g.fillRect(0, 0, S, S);
  const s = S / 2;
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#e9bd83' : '#c8dff0';
      g.beginPath();
      g.roundRect(x * s + 14, y * s + 14, s - 28, s - 28, 56);
      g.fill();
      g.fillStyle = 'rgba(120,70,40,0.2)';
      for (let k = 0; k < 9; k++) {
        g.beginPath();
        g.arc(x * s + s * (0.25 + (k % 3) * 0.25), y * s + s * (0.25 + Math.floor(k / 3) * 0.25), 11, 0, 7);
        g.fill();
      }
    }
  speckle(g, S, S, rng, 5000, 0.2, 0.07);
  sprinkles(g, S, rng, 40, 0, S);
  return { map: finish(c) };
}

export function lavaFloor(seed = 54) {
  const rng = rngFrom(seed);
  const S = 1024;
  const [c, g] = canvas(S);
  const [lc, l] = canvas(S);
  l.fillStyle = '#000';
  l.fillRect(0, 0, S, S);
  g.fillStyle = '#2a211f';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const r = 14 + rng() * 60;
    const t = hsl(12, 9, 10 + rng() * 12, 0.5);
    wrapped(S, S, rng() * S, rng() * S, r, (x, y) => {
      g.fillStyle = t;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.7, r, 0, 7);
      g.fill();
    });
  }
  speckle(g, S, S, rng, 15000, 0.12, 0.3);
  for (let k = 0; k < 7; k++) {
    let x = 130 + rng() * 700;
    let y = 130 + rng() * 700;
    const a = rng() * 6.283;
    const pts = [[x, y]];
    for (let n = 0; n < 6; n++) pts.push([(x += Math.cos(a + (rng() - 0.5) * 2) * 46), (y += Math.sin(a + (rng() - 0.5) * 2) * 46)]);
    crack(g, l, pts, 4 + rng() * 5);
  }
  return { map: finish(c), glow: finish(lc) };
}

// The sky, as a wide picture wrapped around a dome.
const SKIES = {
  hedge: { stops: ['#2a68b4', '#3f86cc', '#79b4e2', '#f4e3bd'], puffs: 20, puff: ['255,250,240', 0.13] },
  stone: { stops: ['#050914', '#0e1a33', '#22365a', '#3d5268'], stars: 1500, moon: true, puffs: 7, puff: ['130,150,190', 0.05] },
  ice: { stops: ['#0b1c48', '#1d4684', '#4d8fc0', '#cfe9f2'], stars: 900, aurora: true, puffs: 5, puff: ['220,240,255', 0.06] },
  desert: { stops: ['#3d3470', '#a2527a', '#f08a50', '#ffd58a'], sun: true, puffs: 9, puff: ['255,190,150', 0.09] },
  candy: { stops: ['#7fc4f5', '#b5b8f7', '#f9bfe2', '#fff0d8'], puffs: 24, puff: ['255,225,242', 0.17] },
  lava: { stops: ['#140609', '#35090b', '#7d1c0c', '#e0571a'], embers: 420, puffs: 18, puff: ['30,10,10', 0.16] },
};
export function sky(style) {
  const look = SKIES[style] ?? SKIES.hedge;
  const rng = rngFrom(21);
  const W = 2048;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, 0, H * 0.56);
  look.stops.forEach((s, i) => grad.addColorStop(i / 3, s));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < (look.stars ?? 0); i++) {
    const y = rng() * H * 0.52;
    g.fillStyle = `rgba(255,255,${220 + rng() * 35},${(0.25 + rng() * 0.75) * (1 - y / (H * 0.56))})`;
    g.beginPath();
    g.arc(rng() * W, y, 0.6 + rng() * 1.3, 0, 6.283);
    g.fill();
  }
  if (look.moon) {
    const mx = W * 0.62;
    const my = H * 0.26;
    const halo = g.createRadialGradient(mx, my, 20, mx, my, 210);
    halo.addColorStop(0, 'rgba(225,235,255,0.6)');
    halo.addColorStop(1, 'rgba(225,235,255,0)');
    g.fillStyle = halo;
    g.fillRect(mx - 220, my - 220, 440, 440);
    g.fillStyle = '#f3f2e2';
    g.beginPath();
    g.arc(mx, my, 38, 0, 6.283);
    g.fill();
    g.fillStyle = 'rgba(170,175,180,0.35)';
    for (const [a, b, r] of [[-12, -8, 9], [10, 6, 12], [-4, 18, 6], [16, -16, 5]]) {
      g.beginPath();
      g.arc(mx + a, my + b, r, 0, 6.283);
      g.fill();
    }
  }
  if (look.sun) {
    const [x, y] = [W * 0.62, H * 0.39];
    const halo = g.createRadialGradient(x, y, 30, x, y, 330);
    halo.addColorStop(0, 'rgba(255,240,190,0.95)');
    halo.addColorStop(0.2, 'rgba(255,205,120,0.5)');
    halo.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = halo;
    g.fillRect(x - 330, y - 330, 660, 660);
    g.fillStyle = '#fff3c8';
    g.beginPath();
    g.arc(x, y, 52, 0, 7);
    g.fill();
  }
  if (look.aurora) {
    // Curtains of light (whole waves, so the sky joins up behind you)
    for (const [hue, base, a] of [[150, 0.3, 1], [172, 0.23, 2.4], [285, 0.17, 4]]) {
      for (let x = 0; x < W; x += 3) {
        const t = (x / W) * Math.PI * 2;
        const y = H * (base + 0.05 * Math.sin(t * 3 + a) + 0.025 * Math.sin(t * 7 + a * 3));
        const high = 120 + 60 * Math.sin(t * 11 + a) + 30 * Math.sin(t * 31 + a);
        const p = g.createLinearGradient(0, y - high, 0, y + 22);
        p.addColorStop(0, hsl(hue, 90, 65, 0));
        p.addColorStop(0.8, hsl(hue, 90, 65, 0.3));
        p.addColorStop(1, hsl(hue, 90, 65, 0));
        g.fillStyle = p;
        g.fillRect(x, y - high, 3, high + 22);
      }
    }
  }
  for (let i = 0; i < look.puffs; i++) {
    const cx = rng() * W;
    const cy = H * (0.2 + rng() * 0.27);
    const size = 40 + rng() * 80;
    const [col, a] = look.puff;
    for (let k = 0; k < 26; k++) {
      const x = cx + (rng() - 0.5) * size * 4.5;
      const y = cy + (rng() - 0.5) * size * 0.55;
      const r = size * (0.3 + rng() * 0.5);
      wrapped(W, H * 9, x, y + 999, r, (px) => {
        const p = g.createRadialGradient(px, y, 0, px, y, r);
        p.addColorStop(0, `rgba(${col},${a})`);
        p.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = p;
        g.fillRect(px - r, y - r, r * 2, r * 2);
      });
    }
  }
  for (let i = 0; i < (look.embers ?? 0); i++) {
    g.fillStyle = `rgba(255,${120 + rng() * 110},50,${0.3 + rng() * 0.7})`;
    g.beginPath();
    g.arc(rng() * W, H * (0.08 + rng() * 0.46), 0.8 + rng() * 1.8, 0, 7);
    g.fill();
  }
  return finish(c, { repeat: false });
}

// A soft round glow (torches, the treasure, breadcrumbs).
export function glow() {
  const [c, g] = canvas(128);
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return finish(c, { repeat: false });
}

// Fades out toward the top (the beacon over the goal).
export function beam() {
  const [c, g] = canvas(4, 256);
  const r = g.createLinearGradient(0, 0, 0, 256);
  r.addColorStop(0, 'rgba(0,0,0,1)');
  r.addColorStop(0.5, 'rgba(120,120,120,1)');
  r.addColorStop(0.94, 'rgba(235,235,235,1)');
  r.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = r;
  g.fillRect(0, 0, 4, 256);
  return finish(c, { repeat: false, color: false });
}

export function nameTag(text, color) {
  const [c, g] = canvas(512, 128);
  g.font = '800 64px system-ui, sans-serif';
  const w = Math.min(490, g.measureText(text).width + 56);
  g.fillStyle = 'rgba(10,14,10,0.78)';
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.beginPath();
  g.roundRect(256 - w / 2, 14, w, 100, 46);
  g.fill();
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 67, 440);
  return finish(c, { repeat: false });
}
