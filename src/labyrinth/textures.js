// Every picture in the labyrinth (stone, moss, leaves, sky…) is drawn here in code, so there are
// no image files to download.
import * as THREE from 'three';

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
  const t = new THREE.CanvasTexture(c);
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

// The sky, as a wide picture wrapped around a dome.
export function sky(style) {
  const rng = rngFrom(21);
  const W = 2048;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, 0, H * 0.56);
  const stops = style === 'stone' ? ['#050914', '#0e1a33', '#22365a', '#3d5268'] : ['#2a68b4', '#3f86cc', '#79b4e2', '#f4e3bd'];
  stops.forEach((s, i) => grad.addColorStop(i / 3, s));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  if (style === 'stone') {
    for (let i = 0; i < 1500; i++) {
      const y = rng() * H * 0.52;
      g.fillStyle = `rgba(255,255,${220 + rng() * 35},${(0.25 + rng() * 0.75) * (1 - y / (H * 0.56))})`;
      g.beginPath();
      g.arc(rng() * W, y, 0.6 + rng() * 1.3, 0, 6.283);
      g.fill();
    }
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
  const puffs = style === 'stone' ? 7 : 20;
  for (let i = 0; i < puffs; i++) {
    const cx = rng() * W;
    const cy = H * (0.2 + rng() * 0.27);
    const size = 40 + rng() * 80;
    for (let k = 0; k < 26; k++) {
      const x = cx + (rng() - 0.5) * size * 4.5;
      const y = cy + (rng() - 0.5) * size * 0.55;
      const r = size * (0.3 + rng() * 0.5);
      wrapped(W, H * 9, x, y + 999, r, (px) => {
        const p = g.createRadialGradient(px, y, 0, px, y, r);
        const a = style === 'stone' ? 0.05 : 0.13;
        const col = style === 'stone' ? '130,150,190' : '255,250,240';
        p.addColorStop(0, `rgba(${col},${a})`);
        p.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = p;
        g.fillRect(px - r, y - r, r * 2, r * 2);
      });
    }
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
