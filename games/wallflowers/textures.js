// Every pattern in the house, drawn in code (no image files). They're the same on every device, so
// a color picked on one phone matches what the others see. Shapes are big and flat on purpose:
// you should be able to copy them with a brush.
const N = 256;

// Meters per repeat (patterns marked "fit" in the map stretch over the whole side instead).
export const SCALE = { plain: 1, gingham: 0.8, checker: 1.2, stripes: 0.8, wide: 1.2, dots: 0.9, leaves: 1.5, brick: 1, tiles: 0.7, smalltiles: 0.7, boards: 1.6, wood: 1.2, zigzag: 1.1, hills: 2.8, foam: 1.6, wicker: 0.4, bush: 0.5, curtain: 0.6, runner: 1 };

function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fill = (g, c, x = 0, y = 0, w = N, h = N) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const disc = (g, c, x, y, r, ry = r, rot = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, ry, rot, 0, 7);
  g.fill();
};
const poly = (g, c, pts) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};
// Draw it again on the far sides, so the pattern repeats without a seam.
const wrap = (g, draw) => {
  [-N, 0, N].forEach((dx) =>
    [-N, 0, N].forEach((dy) => {
      g.save();
      g.translate(dx, dy);
      draw();
      g.restore();
    })
  );
};
const books = (g, seed) => {
  const r = mulberry(seed);
  fill(g, '#3b2417');
  const colors = ['#8c2f39', '#2f4b7c', '#2f6b45', '#c9a227', '#d9694a', '#5b4b8a', '#efe3cc', '#2f8f8b'];
  let x = 4;
  let last = -1;
  while (x < N - 14) {
    const w = 14 + Math.floor(r() * 16);
    let c = Math.floor(r() * colors.length);
    if (c === last) c = (c + 1) % colors.length;
    last = c;
    const h = 170 + r() * 75;
    fill(g, colors[c], x, N - h, Math.min(w, N - 4 - x), h);
    fill(g, c === 6 ? '#8c2f39' : '#f6e7bd', x, N - h + 26, Math.min(w, N - 4 - x), 9);
    x += w + 1;
  }
};
const cloud = (g, x, y, s) => {
  disc(g, '#ffffff', x, y, 24 * s, 17 * s);
  disc(g, '#ffffff', x + 20 * s, y + 6 * s, 20 * s, 12 * s);
  disc(g, '#ffffff', x - 20 * s, y + 7 * s, 18 * s, 11 * s);
};

const DRAW = {
  plain: (g) => fill(g, '#ffffff'),
  gingham: (g) => {
    fill(g, '#fff3c9');
    fill(g, '#ffdf86', 0, 0, 128, 256);
    fill(g, '#ffdf86', 0, 0, 256, 128);
    fill(g, '#f9c74f', 0, 0, 128, 128);
  },
  checker: (g) => {
    fill(g, '#f4eedd');
    fill(g, '#54a8a2', 0, 0, 128, 128);
    fill(g, '#54a8a2', 128, 128, 128, 128);
  },
  stripes: (g) => {
    fill(g, '#2f6b45');
    fill(g, '#3f8557', 0, 0, 104, 256);
    fill(g, '#e7d9a8', 104, 0, 12, 256);
    fill(g, '#e7d9a8', 244, 0, 12, 256);
  },
  wide: (g) => {
    fill(g, '#ffe9d6');
    fill(g, '#ff9d83', 0, 0, 128, 256);
  },
  dots: (g) => {
    fill(g, '#cdb7ea');
    [[64, 64], [192, 192]].forEach(([x, y]) => disc(g, '#fff6e0', x, y, 34));
    [[192, 64], [64, 192]].forEach(([x, y]) => disc(g, '#8e7cc3', x, y, 20));
  },
  leaves: (g) => {
    fill(g, '#cfe8d5');
    const r = mulberry(11);
    const c = ['#3b8c6e', '#7bbf8e', '#2c6b5a', '#f2b5a0'];
    [[50, 60], [178, 40], [110, 150], [220, 170], [36, 214], [150, 236]].forEach(([x, y], i) => {
      const rot = r() * 6;
      wrap(g, () => {
        disc(g, c[i % 4], x, y, 52, 21, rot);
        g.strokeStyle = '#cfe8d5';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x - Math.cos(rot) * 46, y - Math.sin(rot) * 46);
        g.lineTo(x + Math.cos(rot) * 46, y + Math.sin(rot) * 46);
        g.stroke();
      });
    });
  },
  brick: (g) => {
    fill(g, '#e9d8c4');
    const r = mulberry(5);
    const c = ['#b9573f', '#c9684c', '#a94c37', '#c25f45'];
    for (let row = 0; row < 8; row++)
      for (let k = -1; k < 3; k++) {
        const x = k * 128 + (row % 2) * 64;
        const col = c[Math.floor(r() * 4)];
        if (k === -1 && !(row % 2)) continue;
        fill(g, k === 1 && row % 2 ? '#b9573f' : k === -1 ? '#b9573f' : col, x + 3, row * 32 + 3, 122, 26);
      }
  },
  tiles: (g) => {
    fill(g, '#eef8fa');
    [['#7cc6d6', 0, 0], ['#a9dbe6', 128, 0], ['#a9dbe6', 0, 128], ['#7cc6d6', 128, 128]].forEach(([c, x, y]) => fill(g, c, x + 4, y + 4, 120, 120));
  },
  smalltiles: (g) => {
    fill(g, '#cfd8dc');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) fill(g, (x + y) % 4 === 0 ? '#3b8ea5' : '#fbfbf7', x * 64 + 3, y * 64 + 3, 58, 58);
  },
  boards: (g) => {
    fill(g, '#ffffff');
    const r = mulberry(3);
    for (let i = 0; i < 6; i++) {
      const y = (i * N) / 6;
      const s = Math.floor(225 + r() * 30);
      fill(g, `rgb(${s},${s},${s})`, 0, y, N, N / 6);
      fill(g, '#9d9d9d', 0, y, N, 2.5);
      fill(g, '#9d9d9d', (i * 97 + 30) % N, y, 2.5, N / 6);
    }
  },
  wood: (g) => {
    fill(g, '#ffffff');
    for (let i = 0; i < 8; i++) fill(g, i % 2 ? '#ececec' : '#dcdcdc', 0, i * 32 + 6, N, 9 + (i % 3) * 4);
  },
  zigzag: (g) => {
    fill(g, '#f3ead7');
    [0, 128].forEach((o, i) => {
      const pts = [];
      for (let k = -1; k <= 4; k++) pts.push([k * 64, o + (k % 2 ? 64 : 0)]);
      poly(g, i ? '#6aa6c9' : '#2f4b7c', [...pts, ...pts.slice().reverse().map(([x, y]) => [x, y + 64])]);
      if (o === 128) poly(g, '#6aa6c9', [...pts.map(([x, y]) => [x, y - N]), ...pts.slice().reverse().map(([x, y]) => [x, y + 64 - N])]);
    });
  },
  hills: (g) => {
    fill(g, '#8fd3f4');
    cloud(g, 60, 52, 1.1);
    cloud(g, 186, 88, 0.9);
    disc(g, '#ffd23f', 128, 34, 19);
    disc(g, '#a5d86e', 40, 262, 110, 96);
    disc(g, '#a5d86e', 296, 262, 110, 96);
    disc(g, '#5bb450', 168, 272, 108, 84);
  },
  foam: (g) => {
    ['#ff8fa3', '#ffd23f', '#7bc8a4', '#6db3e8'].forEach((c, i) => fill(g, c, (i % 2) * 128, Math.floor(i / 2) * 128, 128, 128));
  },
  wicker: (g) => {
    fill(g, '#c89a5b');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) fill(g, '#a87a40', x * 64, y * 64, 64, 64);
  },
  bush: (g) => {
    fill(g, '#3c8d4a');
    const r = mulberry(21);
    for (let i = 0; i < 26; i++) {
      const [x, y, rot, c] = [r() * N, r() * N, r() * 6, r() < 0.5 ? '#2c6e3a' : '#62b25f'];
      wrap(g, () => disc(g, c, x, y, 26, 11, rot));
    }
  },
  curtain: (g) => {
    fill(g, '#ffffff');
    fill(g, '#cfcfcf', 0, 0, 64, N);
    fill(g, '#e6e6e6', 128, 0, 64, N);
  },
  runner: (g) => {
    fill(g, '#2f6b8f');
    fill(g, '#ffd873', 0, 14, N, 12);
    fill(g, '#ffd873', 0, 230, N, 12);
    [64, 192].forEach((x, i) => poly(g, i ? '#ff9d83' : '#ffe9d6', [[x, 62], [x + 40, 128], [x, 194], [x - 40, 128]]));
  },
  zebra: (g) => {
    fill(g, '#ffffff');
    for (let i = 0; i < 4; i++) fill(g, '#5f7f8c', 0, i * 64 + 16, N, 32);
  },
  rings: (g) => {
    ['#fff6e0', '#e4573d', '#ffd23f', '#2f8f8b', '#fff6e0', '#e4573d'].forEach((c, i) => (i ? disc(g, c, 128, 128, 124 - (i - 1) * 25) : fill(g, c)));
  },
  diamonds: (g) => {
    fill(g, '#8c2f39');
    fill(g, '#e7d9a8', 12, 12, 232, 232);
    fill(g, '#2f4b7c', 24, 24, 208, 208);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const [a, b] = [58 + x * 70, 58 + y * 70];
      poly(g, (x + y) % 2 ? '#e7d9a8' : '#d9694a', [[a, b - 30], [a + 30, b], [a, b + 30], [a - 30, b]]);
    }
  },
  quilt: (g) => {
    const c = ['#f7a6b7', '#fff6e0', '#8e7cc3', '#7bc8a4', '#ffd23f'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) fill(g, c[(x * 2 + y * 3) % 5], x * 64, y * 64, 64, 64);
  },
  crate: (g) => {
    fill(g, '#5e3d22');
    for (let i = 0; i < 4; i++) fill(g, i % 2 ? '#c99a62' : '#d8ab72', 0, i * 64 + 4, N, 56);
    fill(g, '#a87a45', 0, 0, 30, N);
    fill(g, '#a87a45', 226, 0, 30, N);
  },
  books: (g) => books(g, 7),
  books2: (g) => books(g, 19),
  towel: (g) => {
    fill(g, '#ff8fa3');
    [40, 190].forEach((y) => fill(g, '#ffffff', 0, y, N, 24));
  },
  tent: (g) => {
    for (let i = 0; i < 6; i++) fill(g, i % 2 ? '#fff6e0' : '#ff7a59', (i * N) / 6, 0, N / 6 + 1, N);
  },
  beach: (g) => {
    ['#e4573d', '#ffffff', '#3f8fd2', '#ffffff', '#ffd23f', '#ffffff'].forEach((c, i) => fill(g, c, (i * N) / 6, 0, N / 6 + 1, N));
  },
  balls: (g) => {
    fill(g, '#e4573d');
    ['#3f8fd2', '#ffd23f', '#5bb450', '#8e5bc2'].forEach((c, i) => disc(g, c, 64 + (i % 2) * 128, 64 + Math.floor(i / 2) * 128, 56));
  },
  globe: (g) => {
    fill(g, '#5aa9d6');
    [[60, 90, 34, 24], [90, 160, 18, 34], [180, 80, 46, 26], [200, 170, 24, 18]].forEach(([x, y, a, b]) => disc(g, '#7fae3b', x, y, a, b));
  },
  map: (g) => {
    fill(g, '#bcdff0');
    poly(g, '#e6cf8b', [[20, 60], [90, 30], [120, 90], [80, 150], [60, 220], [36, 140]]);
    poly(g, '#a9c77a', [[140, 60], [230, 40], [240, 120], [190, 150], [160, 210], [140, 130]]);
    disc(g, '#e08a6a', 205, 210, 26, 18);
  },
  clock: (g) => {
    fill(g, '#7b4a2d');
    disc(g, '#fff6e0', 128, 128, 112);
    fill(g, '#333', 124, 50, 8, 82);
    fill(g, '#333', 124, 124, 60, 8);
  },
  sky: (g) => {
    fill(g, '#a9def7');
    cloud(g, 80, 80, 1.3);
    cloud(g, 190, 150, 1);
    disc(g, '#8fcf7a', 90, 285, 190, 80);
  },
  // Pictures for the walls: simple shapes of our own
  art1: (g) => {
    fill(g, '#fbe3c0');
    disc(g, '#e4573d', 90, 90, 52);
    poly(g, '#2f6b8f', [[0, 256], [110, 130], [210, 256]]);
    poly(g, '#f2b134', [[120, 256], [200, 160], [256, 220], [256, 256]]);
  },
  art2: (g) => {
    fill(g, '#2f4b7c');
    [['#ffd23f', 30], ['#ff8c6b', 90], ['#fff6e0', 150], ['#7bc8a4', 210]].forEach(([c, x], i) => fill(g, c, x - 16, 40 + i * 22, 36, 216 - i * 22));
  },
  art3: (g) => {
    fill(g, '#7bc8a4');
    fill(g, '#fff6e0', 0, 128, 128, 128);
    fill(g, '#ff8fa3', 128, 0, 128, 128);
    disc(g, '#8e5bc2', 128, 128, 60);
  },
  art4: (g) => {
    fill(g, '#fff6e0');
    fill(g, '#8c5a3a', 0, 190, N, 66);
    poly(g, '#d9694a', [[80, 120], [176, 120], [160, 206], [96, 206]]);
    [[128, 50, '#ffd23f'], [84, 82, '#ff8fa3'], [172, 82, '#8e7cc3']].forEach(([x, y, c]) => disc(g, c, x, y, 30));
  },
  art5: (g) => {
    fill(g, '#5aa9d6');
    [170, 200, 230].forEach((y, i) => fill(g, ['#3f8fbc', '#2f7aa6', '#24668f'][i], 0, y, N, 40));
    poly(g, '#ffffff', [[120, 40], [120, 150], [50, 150]]);
    poly(g, '#ff8c6b', [[132, 60], [132, 150], [190, 150]]);
    poly(g, '#7b4a2d', [[50, 160], [206, 160], [176, 196], [80, 196]]);
  },
  art6: (g) => {
    fill(g, '#5b4b8a');
    disc(g, '#ffe9a8', 170, 80, 40);
    [[40, 40], [90, 90], [60, 150], [220, 160]].forEach(([x, y]) => disc(g, '#fff6e0', x, y, 6));
    poly(g, '#2c2450', [[0, 256], [0, 200], [80, 150], [150, 210], [256, 170], [256, 256]]);
  },
};
// Six-sided blocks with one simple shape each.
[
  (g) => disc(g, '#fff6e0', 128, 128, 66),
  (g) => poly(g, '#fff6e0', [[128, 54], [202, 190], [54, 190]]),
  (g) => fill(g, '#fff6e0', 66, 66, 124, 124),
  (g) => poly(g, '#fff6e0', [[128, 48], [208, 128], [128, 208], [48, 128]]),
].forEach((shape, i) => {
  DRAW[`block${i + 1}`] = (g) => {
    fill(g, '#ffffff');
    fill(g, '#d5d5d5', 0, 0, N, 18);
    fill(g, '#d5d5d5', 0, 238, N, 18);
    fill(g, '#d5d5d5', 0, 0, 18, N);
    fill(g, '#d5d5d5', 238, 0, 18, N);
    shape(g);
  };
});

export const names = Object.keys(DRAW);

const done = new Map();
// { canvas, data }: the drawing and its pixels.
export function pattern(name) {
  if (!done.has(name)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    (DRAW[name] ?? DRAW.plain)(g);
    done.set(name, { canvas, data: g.getImageData(0, 0, N, N).data });
  }
  return done.get(name);
}

// The color at a spot in a pattern (u, v in repeats, v going up): [r, g, b] 0–255.
export function colorAt(name, u, v) {
  const { data } = pattern(name);
  const x = Math.min(N - 1, Math.floor((u - Math.floor(u)) * N));
  const y = Math.min(N - 1, Math.floor((1 - (v - Math.floor(v))) * N));
  const i = (y * N + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
}
