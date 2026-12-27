// Every pattern, drawn in code (no image files). They're the same on every device, so a color picked on one phone
// matches what the others see. Shapes are big and flat on purpose: you should be able to copy them with a brush.
// Here are the ones of the house and the museum. Newer places bring their own: see addPatterns.
export const N = 256; // pixels across

// Meters per repeat (patterns marked "fit" in the map stretch over the whole side instead).
export const SCALE = { plain: 1, gingham: 0.8, checker: 1.2, stripes: 0.8, wide: 1.2, dots: 0.9, leaves: 1.5, brick: 1, tiles: 0.7, smalltiles: 0.7, boards: 1.6, wood: 1.2, zigzag: 1.1, hills: 2.8, foam: 1.6, wicker: 0.4, bush: 0.5, curtain: 0.6, runner: 1, marble: 1.6, terrazzo: 1.6, parquet: 1.2, damask: 1.2, waves: 1.6, sandstone: 1.4, sand: 1.4, stars: 2.4, splatter: 2.4, grid: 1.2 };

// The same random numbers every time: dice(7) makes a function like Math.random().
export function dice(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fill = (g, c, x = 0, y = 0, w = N, h = N) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
export const disc = (g, c, x, y, r, ry = r, rot = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, ry, rot, 0, 7);
  g.fill();
};
export const poly = (g, c, pts) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};
// Draw it again on the far sides, so the pattern repeats without a seam.
export const wrap = (g, draw) => {
  [-N, 0, N].forEach((dx) =>
    [-N, 0, N].forEach((dy) => {
      g.save();
      g.translate(dx, dy);
      draw();
      g.restore();
    })
  );
};
// The same, but only to the left and the right: for a landscape that goes from the floor to the ceiling once.
export const across = (g, draw) => {
  [-N, 0, N].forEach((dx) => {
    g.save();
    g.translate(dx, 0);
    draw();
    g.restore();
  });
};
// A wall of bricks or blocks, four rows of two. joint: the color in between. colors: they take turns, more or less.
export const bricks = (joint, colors, seed = 1, gap = 3) => (g) => {
  const r = dice(seed);
  fill(g, joint);
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 2; k++) {
      const c = colors[Math.floor(r() * colors.length)];
      [0, -N].forEach((dx) => fill(g, c, dx + k * 128 + (row % 2) * 64 + gap, row * 64 + gap, 128 - gap * 2, 64 - gap * 2));
    }
};
// Two colors taking turns, like a chessboard. each(x, y, dark): draws something extra in the middle of a square.
export const checks = (light, dark, n = 2, each = null) => (g) => {
  const s = N / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      fill(g, (x + y) % 2 ? light : dark, x * s, y * s, s, s);
      each?.(g, (x + 0.5) * s, (y + 0.5) * s, !((x + y) % 2));
    }
};
// Slanted stripes. bands: [[how wide, color]…], together 256 wide.
export const slanted = (bands) => (g) => {
  for (let turn = -1; turn < 2; turn++) {
    let at = turn * N;
    bands.forEach(([w, c]) => {
      poly(g, c, [[at, 0], [at + w + 0.7, 0], [at + w + 0.7 - N, N], [at - N, N]]);
      at += w;
    });
  }
};
// Letters out of little squares, so a sign looks the same on every device too. Every letter is five rows of three squares
// from top to bottom, or of five squares when a row is written with letters: 7 is ###, 5 is #.#, h is #...#.
const FONT = { A: '25755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', J: '11157', K: '55655', L: '44447', M: 'hrlhh', N: 'hpljh', O: '75557', P: '75744', Q: '75571', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: 'hhlrh', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '!': '22202', '-': '00700', '.': '00002' };
// Writes text (capitals and numbers) so that it just fits into this box.
export const word = (g, text, c, x, y, w, h) => {
  const letters = [...text].map((l) => ({ rows: [...(FONT[l] ?? '00000')].map((v) => parseInt(v, 32)), wide: /[a-z]/.test(FONT[l]) ? 5 : 3 }));
  const [sx, sy] = [w / (letters.reduce((n, l) => n + l.wide + 1, 0) - 1), h / 5];
  let at = x;
  letters.forEach(({ rows, wide }) => {
    rows.forEach((row, j) => {
      for (let i = 0; i < wide; i++) if ((row >> (wide - 1 - i)) & 1) fill(g, c, at + i * sx, y + j * sy, sx + 0.5, sy + 0.5);
    });
    at += (wide + 1) * sx;
  });
};
const books = (g, seed) => {
  const r = dice(seed);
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
export const cloud = (g, x, y, s) => {
  disc(g, '#ffffff', x, y, 24 * s, 17 * s);
  disc(g, '#ffffff', x + 20 * s, y + 6 * s, 20 * s, 12 * s);
  disc(g, '#ffffff', x - 20 * s, y + 7 * s, 18 * s, 11 * s);
};

const DRAW = {
  plain: (g) => fill(g, '#ffffff'),
  // The end of a log
  treerings: (g) => {
    fill(g, '#7a5230');
    ['#e6bd84', '#c99355', '#e6bd84', '#c99355', '#e6bd84', '#b07a42'].forEach((c, i) => disc(g, c, 128, 128, 112 - i * 20));
  },
  tire: (g) => {
    fill(g, '#33363f');
    disc(g, '#444854', 128, 128, 104);
    disc(g, '#33363f', 128, 128, 88);
    disc(g, '#1f2127', 128, 128, 62);
  },
  fan: (g) => {
    fill(g, '#dfe7ec');
    for (let k = 0; k < 3; k++) disc(g, '#7fa8bf', 128 + Math.cos(k * 2.094 - 0.6) * 62, 128 + Math.sin(k * 2.094 - 0.6) * 62, 58, 30, k * 2.094 - 0.3);
    disc(g, '#3f5468', 128, 128, 22);
  },
  straw: (g) => {
    const r = dice(5);
    fill(g, '#e8bf5a');
    for (let i = 0; i < 90; i++) {
      g.save();
      g.translate(r() * N, r() * N);
      g.rotate((r() - 0.5) * 0.9);
      fill(g, ['#f6d983', '#d29f3c', '#fbe7a8', '#c08c30'][i % 4], -22, -2.5, 44, 5);
      g.restore();
    }
  },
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
    const r = dice(11);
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
    const r = dice(5);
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
    const r = dice(3);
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
    const r = dice(21);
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
// ---- the museum: floors, walls and a collection of our own
export const star = (g, c, x, y, r, points = 5) =>
  poly(g, c, Array.from({ length: points * 2 }, (_, i) => [x + Math.sin((i * Math.PI) / points) * (i % 2 ? r * 0.45 : r), y - Math.cos((i * Math.PI) / points) * (i % 2 ? r * 0.45 : r)]));
// A pointed leaf that starts at x, y. a: which way it grows.
export const leaf = (g, c, x, y, long, wide, a) => {
  const at = (t, k) => [x + t * long * Math.cos(a) - k * Math.sin(t * Math.PI) * wide * Math.sin(a), y + t * long * Math.sin(a) + k * Math.sin(t * Math.PI) * wide * Math.cos(a)];
  const steps = Array.from({ length: 13 }, (_, k) => k / 12);
  poly(g, c, [...steps.map((t) => at(t, 1)), ...steps.reverse().map((t) => at(t, -1))]);
};
// A sun with twelve rays
export const sun = (g, c, x, y, r) => {
  for (let k = 0; k < 12; k++) poly(g, c, [[x + Math.cos(k * 0.5236 - 0.13) * r * 1.1, y + Math.sin(k * 0.5236 - 0.13) * r * 1.1], [x + Math.cos(k * 0.5236) * r * 1.55, y + Math.sin(k * 0.5236) * r * 1.55], [x + Math.cos(k * 0.5236 + 0.13) * r * 1.1, y + Math.sin(k * 0.5236 + 0.13) * r * 1.1]]);
  disc(g, c, x, y, r);
};
// Two eyes that look at you, and a mouth
export const stare = (g, x, y, s, apart, r = 6) => [-1, 1].forEach((a) => (disc(g, '#ffffff', x + a * apart * s, y, r * 1.5 * s), disc(g, '#2b2b2f', x + a * apart * s, y + s, r * s)));
export const smile = (g, c, x, y, r, thick = 0.62) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0.35, Math.PI - 0.35);
  g.arc(x, y - r * (1 - thick) * 0.9, r * 0.98, Math.PI - 0.42, 0.42, true);
  g.fill();
};
// The points of a shape somewhere else: moved to x, y, and s times as big
export const spot = (pts, x, y, s = 1) => pts.map(([a, c]) => [x + a * s, y + c * s]);
// The inside of a cupboard of w by h. rows: how far down each of its boards is
export const shelves = (g, w, h, back, wood, rows) => {
  fill(g, back, 0, 0, w, h);
  rows.forEach((y) => fill(g, wood, 0, y, w, 7));
  fill(g, wood, 0, 0, w, 6);
  [0, w - 6].forEach((x) => fill(g, wood, x, 0, 6, h));
};
// For a picture that isn't square: draws in units of w by h, so what's round in there is round on the wall too.
export const sized = (w, h, draw) => (g) => {
  g.save();
  g.scale(N / w, N / h);
  draw(g);
  g.restore();
};
// A thick line through some points
export const path = (g, c, pts, w) =>
  pts.forEach(([x, y], i) => {
    disc(g, c, x, y, w / 2);
    if (!i) return;
    const [a, b] = pts[i - 1];
    const long = Math.hypot(x - a, y - b) || 1;
    const [nx, ny] = [((b - y) / long) * (w / 2), ((x - a) / long) * (w / 2)];
    poly(g, c, [[a + nx, b + ny], [x + nx, y + ny], [x - nx, y - ny], [a - nx, b - ny]]);
  });
export const rounded = (g, c, x, y, w, h, r) => {
  fill(g, c, x + r, y, w - 2 * r, h);
  fill(g, c, x, y + r, w, h - 2 * r);
  [[x + r, y + r], [x + w - r, y + r], [x + r, y + h - r], [x + w - r, y + h - r]].forEach(([a, b]) => disc(g, c, a, b, r));
};
// Words around the middle x, with square dots. h: how tall they are. most: how wide they can get
export const say = (g, text, c, x, y, h, most = 9999) => {
  const w = Math.min(most, ([...text].reduce((n, l) => n + ('MNW'.includes(l) ? 6 : 4), 0) - 1) * (h / 5));
  word(g, text, c, x - w / 2, y, w, h);
};
// Around something round, a picture begins at the front. This way its middle is there
export const frontal = (draw) => (g) =>
  [-N / 2, N / 2].forEach((x) => {
    g.save();
    g.translate(x, 0);
    draw(g);
    g.restore();
  });
export const arrow = (g, c, x, y, s, turn = 0) => {
  const at = ([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * s, y + (a * Math.sin(turn) + b * Math.cos(turn)) * s];
  poly(g, c, [[-26, -8], [2, -8], [2, -22], [28, 0], [2, 22], [2, 8], [-26, 8]].map(at));
};
export const note = (g, c, x, y, s) => {
  disc(g, c, x, y, 11 * s, 8 * s, -0.4);
  fill(g, c, x + 7 * s, y - 42 * s, 4.5 * s, 42 * s);
  poly(g, c, [[x + 7 * s, y - 42 * s], [x + 28 * s, y - 28 * s], [x + 28 * s, y - 16 * s], [x + 7 * s, y - 28 * s]]);
};
// A piece of cheese, w by h, with its lower left corner at x, y
export const wedge = (g, x, y, w, h, c = '#ffc93c', dark = '#e89f1f') => {
  poly(g, c, [[x, y], [x + w, y], [x + w, y - h * 0.55], [x, y - h * 0.4]]);
  poly(g, '#ffe28a', [[x, y - h * 0.4], [x + w, y - h * 0.55], [x + w * 0.55, y - h]]);
  [[0.2, 0.18, 0.09], [0.5, 0.3, 0.07], [0.78, 0.2, 0.1], [0.42, 0.1, 0.05]].forEach(([a, b, r]) => disc(g, dark, x + w * a, y - h * b, w * r));
};
export const sock = (g, c, light, x, y, s, flip = 1) => {
  const at = (pts) => pts.map(([a, b]) => [x + a * s * flip, y + b * s]);
  poly(g, c, at([[-15, -44], [15, -44], [15, 8], [34, 18], [40, 32], [30, 44], [6, 44], [-15, 28]]));
  poly(g, light, at([[-15, -44], [15, -44], [15, -34], [-15, -34]]));
  poly(g, light, at([[-15, -20], [15, -20], [15, -10], [-15, -10]]));
  poly(g, light, at([[34, 18], [40, 32], [30, 44], [22, 44], [22, 12]]));
};
export const donut = (g, x, y, r, icing, hole) => {
  disc(g, '#dc9c4c', x, y, r);
  disc(g, icing, x, y, r * 0.88);
  const candy = icing === '#ffffff' ? ['#e0433a', '#2f6fd0', '#2fa35f'] : ['#ffffff', '#ffc62e', '#3fb3e0'];
  for (let i = 0; i < 9; i++) path(g, candy[i % 3], [[x + Math.cos(i * 0.7) * r * 0.62, y + Math.sin(i * 0.7) * r * 0.62], [x + Math.cos(i * 0.7 + 0.16) * r * 0.7, y + Math.sin(i * 0.7 + 0.16) * r * 0.7]], r * 0.08);
  disc(g, '#dc9c4c', x, y, r * 0.38);
  disc(g, hole, x, y, r * 0.3);
};
export const mug = (g, c, x, y, s) => {
  disc(g, c, x + 24 * s, y + 4 * s, 13 * s);
  disc(g, '#ffffff', x + 24 * s, y + 4 * s, 6 * s);
  poly(g, c, [[x - 24 * s, y - 16 * s], [x + 24 * s, y - 16 * s], [x + 17 * s, y + 24 * s], [x - 17 * s, y + 24 * s]]);
  disc(g, '#6b3a22', x, y - 16 * s, 24 * s, 6 * s);
  [-9, 7].forEach((a) => path(g, '#ffffff', [[x + a * s, y - 28 * s], [x + (a + 4) * s, y - 35 * s], [x + a * s, y - 42 * s]], 4 * s));
};
export const bud = (g, x, y, s, skin, dark) => {
  disc(g, skin, x, y, 44 * s, 60 * s);
  disc(g, skin, x - 16 * s, y - 70 * s, 11 * s, 24 * s, -0.6);
  disc(g, skin, x + 16 * s, y - 70 * s, 11 * s, 24 * s, 0.6);
  disc(g, dark, x - 14 * s, y - 14 * s, 4 * s, 6 * s);
  disc(g, dark, x + 14 * s, y - 14 * s, 4 * s, 6 * s);
};
const blob = (g, c, x, y, r, seed) => {
  const rnd = dice(seed);
  for (let i = 0; i < 7; i++) disc(g, c, x + Math.cos(i * 0.9) * r * 0.5, y + Math.sin(i * 0.9) * r * 0.5, r * (0.45 + rnd() * 0.35));
};
Object.assign(DRAW, {
  marble: (g) => {
    fill(g, '#f1eee8');
    fill(g, '#5d6b7a', 0, 0, 128, 128);
    fill(g, '#5d6b7a', 128, 128, 128, 128);
    [[128, 0, '#dcd6cc'], [0, 128, '#dcd6cc'], [0, 0, '#728193'], [128, 128, '#728193']].forEach(([x, y, c]) => poly(g, c, [[x + 18, y], [x + 40, y], [x + 104, y + 128], [x + 88, y + 128]]));
  },
  terrazzo: (g) => {
    fill(g, '#efe6d8');
    const r = dice(31);
    const c = ['#d9694a', '#2fa39c', '#f2b134', '#5d6b7a', '#e9a5b0'];
    for (let i = 0; i < 34; i++) {
      const [x, y, a, k] = [r() * N, r() * N, r() * 6, 9 + r() * 9];
      wrap(g, () => poly(g, c[i % 5], [0, 2, 4].map((t) => [x + Math.cos(a + t) * k, y + Math.sin(a + t) * k])));
    }
  },
  parquet: (g) => {
    fill(g, '#ffffff');
    [[0, 0, 0], [128, 0, 1], [0, 128, 1], [128, 128, 0]].forEach(([x, y, t]) => {
      for (let i = 0; i < 4; i++) {
        const v = ['#ffffff', '#dedede', '#efefef', '#cfcfcf'][i];
        if (t) fill(g, v, x + i * 32, y, 31, 127);
        else fill(g, v, x, y + i * 32, 127, 31);
      }
    });
  },
  damask: (g) => {
    fill(g, '#8c2434');
    [[64, 64], [192, 192]].forEach(([x, y]) => {
      disc(g, '#a93a48', x, y, 26, 50);
      disc(g, '#a93a48', x - 34, y + 22, 13, 30, 0.9);
      disc(g, '#a93a48', x + 34, y + 22, 13, 30, -0.9);
      disc(g, '#8c2434', x, y, 11, 26);
    });
  },
  waves: (g) => {
    fill(g, '#fdf6e8');
    for (let k = -1; k < 5; k++) {
      const pts = [];
      for (let x = 0; x <= N; x += 8) pts.push([x, k * 64 + Math.sin((x / N) * Math.PI * 2) * 26]);
      poly(g, k % 2 ? '#23395b' : '#e4573d', [...pts, ...pts.slice().reverse().map(([x, y]) => [x, y + 32])]);
    }
  },
  grid: (g) => {
    ['#2f8f8b', '#ffd23f', '#ff8c6b', '#fff6e0'].forEach((c, i) => fill(g, c, (i % 2) * 128, Math.floor(i / 2) * 128, 128, 128));
    [[64, 64, '#fff6e0'], [192, 64, '#e4573d'], [64, 192, '#23395b'], [192, 192, '#2f8f8b']].forEach(([x, y, c]) => disc(g, c, x, y, 40));
  },
  sandstone: (g) => {
    fill(g, '#b98f56');
    const c = ['#e3bf83', '#d9b274', '#e8c78f'];
    for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) fill(g, c[(row * 2 + k) % 3], ((k * 128 + (row % 2) * 64) % 384) - 128 * (row % 2 && k === 2 ? 2 : 0) + 3, row * 64 + 3, 122, 58);
    fill(g, c[1], 0, 67, 61, 58);
    fill(g, c[1], 195, 67, 61, 58);
    fill(g, c[2], 0, 195, 61, 58);
    fill(g, c[2], 195, 195, 61, 58);
  },
  sand: (g) => {
    fill(g, '#ecd3a0');
    for (let i = 0; i < 4; i++) {
      const pts = [];
      for (let x = 0; x <= N; x += 8) pts.push([x, i * 64 + 20 + Math.sin((x / N) * Math.PI * 4) * 7]);
      poly(g, '#dcbd83', [...pts, ...pts.slice().reverse().map(([x, y]) => [x, y + 16])]);
    }
  },
  stars: (g) => {
    fill(g, '#1f2a55');
    const r = dice(77);
    [[60, 190, '#33458a', 50], [196, 70, '#33458a', 40]].forEach(([x, y, c, s]) => disc(g, c, x, y, s, s * 0.6, 0.5));
    for (let i = 0; i < 20; i++) {
      const [x, y, s] = [12 + r() * 232, 12 + r() * 232, 3 + r() * 5];
      poly(g, i % 4 ? '#fff6e0' : '#ffd23f', [[x, y - s * 1.7], [x + s * 0.6, y], [x, y + s * 1.7], [x - s * 0.6, y]]);
      poly(g, i % 4 ? '#fff6e0' : '#ffd23f', [[x - s * 1.7, y], [x, y - s * 0.6], [x + s * 1.7, y], [x, y + s * 0.6]]);
    }
  },
  splatter: (g) => {
    fill(g, '#fdfaf2');
    const r = dice(52);
    const c = ['#e4573d', '#3f8fd2', '#ffd23f', '#5bb450', '#8e5bc2', '#ff8fa3'];
    for (let i = 0; i < 11; i++) {
      const [x, y, s] = [r() * N, r() * N, 13 + r() * 15];
      const dots = [0, 1, 2, 3, 4].map(() => [r() * 6.3, 1.3 + r() * 0.9, 3 + r() * 5]);
      wrap(g, () => {
        disc(g, c[i % 6], x, y, s, s * 0.85, i);
        dots.forEach(([a, d, q]) => disc(g, c[i % 6], x + Math.cos(a) * s * d, y + Math.sin(a) * s * d, q));
      });
    }
  },
  // Carved signs we made up: a sprout, an eye, waves, a sun, a ladder
  glyphs: (g) => {
    fill(g, '#e3bf83');
    [0, 128].forEach((y) => fill(g, '#b98f56', 0, y, N, 6));
    const k = '#7a4f2a';
    disc(g, k, 44, 44, 12, 26, -0.6);
    disc(g, k, 72, 44, 12, 26, 0.6);
    fill(g, k, 54, 58, 9, 50);
    disc(g, '#2f8f8b', 192, 66, 46, 24);
    disc(g, '#e3bf83', 192, 66, 24, 18);
    disc(g, k, 192, 66, 11);
    [160, 190, 220].forEach((y) => poly(g, '#2f6b8f', [[14, y], [36, y - 14], [58, y], [80, y - 14], [104, y], [104, y + 10], [80, y - 4], [58, y + 10], [36, y - 4], [14, y + 10]]));
    disc(g, '#c4573f', 176, 192, 24);
    fill(g, k, 216, 146, 7, 96);
    fill(g, k, 240, 146, 7, 96);
    [158, 182, 206, 230].forEach((y) => fill(g, k, 216, y, 30, 7));
  },
  pot: (g) => {
    fill(g, '#c4623f');
    fill(g, '#2b2622', 0, 40, N, 14);
    fill(g, '#2b2622', 0, 196, N, 14);
    fill(g, '#ecd3a0', 0, 62, N, 126);
    for (let i = 0; i < 8; i++) poly(g, i % 2 ? '#2b2622' : '#c4623f', [[i * 32, 188], [i * 32 + 16, 66], [i * 32 + 32, 188]]);
  },
  // Big paintings that hang down to the floor
  big1: (g) => {
    fill(g, '#ffe9d6');
    blob(g, '#e4573d', 84, 84, 74, 3);
    blob(g, '#23395b', 186, 172, 78, 8);
    blob(g, '#ffd23f', 66, 206, 44, 5);
    blob(g, '#2fa39c', 204, 50, 40, 12);
  },
  big2: (g) => {
    fill(g, '#23395b');
    ['#e4573d', '#f2b134', '#fff6e0', '#2fa39c', '#ff8fa3', '#23395b'].forEach((c, i) => disc(g, c, 128, 256, 216 - i * 33));
  },
  big3: (g) => {
    fill(g, '#2fa39c');
    [['#ffd23f', 20], ['#fff6e0', 84], ['#e4573d', 148], ['#23395b', 212]].forEach(([c, x]) => poly(g, c, [[x, 0], [x + 34, 0], [x - 40, 256], [x - 74, 256]]));
    poly(g, '#23395b', [[238, 0], [256, 0], [256, 60]]);
  },
  big4: (g) => {
    fill(g, '#ff8fa3');
    fill(g, '#fff6e0', 28, 28, 200, 200);
    fill(g, '#8e5bc2', 56, 56, 144, 144);
    disc(g, '#ffd23f', 128, 128, 58);
    disc(g, '#e4573d', 128, 128, 30);
  },
  big5: (g) => {
    fill(g, '#f7efe0');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const c = ['#3f8fd2', '#e4573d', '#ffd23f', '#5bb450'][(x + y * 3) % 4];
      if ((x + y) % 2) disc(g, c, 32 + x * 64, 32 + y * 64, 26);
      else fill(g, c, 8 + x * 64, 8 + y * 64, 48, 48);
    }
  },
  // The Buds' family portraits and landscapes
  portrait1: (g) => {
    fill(g, '#3c4a3a');
    disc(g, '#56684f', 128, 120, 104, 112);
    poly(g, '#8c2f39', [[30, 256], [90, 176], [166, 176], [226, 256]]);
    bud(g, 128, 142, 1, '#f2e2c4', '#2b2622');
    fill(g, '#c9a227', 104, 186, 48, 9);
  },
  portrait2: (g) => {
    fill(g, '#4a3042');
    disc(g, '#6d4760', 128, 120, 104, 112);
    poly(g, '#2f6b8f', [[40, 256], [94, 178], [162, 178], [216, 256]]);
    bud(g, 128, 148, 0.95, '#e7b48f', '#2b2622');
    disc(g, '#e9c46a', 128, 84, 62, 13);
    disc(g, '#e9c46a', 128, 74, 30, 20);
  },
  portrait3: (g) => {
    fill(g, '#2f4560');
    bud(g, 82, 146, 0.8, '#a9cf9a', '#22301f');
    bud(g, 174, 146, 0.8, '#f0b7c3', '#3a2228');
    bud(g, 128, 194, 0.6, '#ffe9a8', '#3a3222');
  },
  land1: (g) => {
    fill(g, '#ffb37a');
    fill(g, '#ffd59a', 0, 90, N, 60);
    disc(g, '#fff0c2', 176, 112, 30);
    poly(g, '#8a5a78', [[0, 160], [70, 96], [140, 160]]);
    poly(g, '#a56f86', [[90, 166], [190, 118], [256, 160], [256, 170]]);
    fill(g, '#5c7a4a', 0, 156, N, 100);
    poly(g, '#ecd3a0', [[110, 256], [132, 158], [142, 158], [190, 256]]);
  },
  land2: (g) => {
    fill(g, '#bfe3ea');
    cloud(g, 70, 56, 1.1);
    [120, 150, 182, 216].forEach((y, i) => fill(g, ['#5aa9d6', '#3f8fbc', '#2f7aa6', '#24668f'][i], 0, y, N, 44));
    poly(g, '#c4573f', [[128, 86], [214, 86], [196, 124], [146, 124]]);
    fill(g, '#fff6e0', 160, 34, 6, 54);
    poly(g, '#ffd23f', [[170, 36], [170, 80], [206, 80]]);
  },
  cards: (g) => {
    fill(g, '#f7efe0');
    const c = ['#e4573d', '#2fa39c', '#f2b134', '#8e5bc2', '#3f8fd2', '#ff8fa3'];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
      fill(g, c[(x * 2 + y * 5) % 6], 8 + x * 62, 10 + y * 82, 54, 66);
      disc(g, '#fff6e0', 35 + x * 62, 43 + y * 82, 15);
    }
  },
  planet1: (g) => {
    ['#f2b134', '#e08a35', '#ffd98a', '#d9694a', '#f2b134', '#ffd98a', '#e08a35', '#f2b134'].forEach((c, i) => fill(g, c, 0, i * 32, N, 32));
  },
  planet2: (g) => {
    fill(g, '#8e5bc2');
    [[50, 90, 24], [130, 150, 34], [210, 80, 20], [190, 190, 16], [90, 200, 14]].forEach(([x, y, r]) => disc(g, '#6b3f9c', x, y, r));
  },
  banner: (g) => {
    fill(g, '#e4573d');
    fill(g, '#ffd23f', 0, 0, N, 26);
    fill(g, '#ffd23f', 0, 230, N, 26);
    bud(g, 128, 146, 1, '#fff6e0', '#2b2622');
  },
});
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

// A place's own patterns: { name: [meters per repeat, or 0 when it's only used with "fit", (g) => draws it] }
export function addPatterns(list) {
  Object.entries(list).forEach(([name, [scale, draw]]) => {
    if (DRAW[name]) throw new Error(`There are two patterns called ${name}`);
    DRAW[name] = draw;
    if (scale) SCALE[name] = scale;
  });
}

const done = new Map();
// The pixels of a drawing.
export function pattern(name) {
  if (!done.has(name)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    (DRAW[name] ?? DRAW.plain)(g);
    done.set(name, g.getImageData(0, 0, N, N));
  }
  return done.get(name);
}

// Paints all the patterns of a map (or a place of Prop Hunt, with its kinds of things) ahead of time, a few at a time so the
// screen keeps up. They're most of the work when a phone puts up a big map. Returns a function that stops it.
export function paintAhead({ parts, far = [], kinds = [] }) {
  const looks = [...parts, ...far, ...kinds.flatMap((k) => k?.parts ?? [])].flatMap((p) => [...(p.looks ?? []), p.look, p.cap]);
  const names = [...new Set(looks.map((l) => l?.tex))].filter((name) => name && !done.has(name));
  let timer = 0;
  const some = () => {
    try {
      for (const end = performance.now() + 12; names.length && performance.now() < end; ) pattern(names.pop());
    } catch {
      return; // It's only a head start. Whatever is wrong shows when the map goes up.
    }
    if (names.length) timer = setTimeout(some, 10);
  };
  timer = setTimeout(some, 300);
  return () => clearTimeout(timer);
}

// The color at a spot in a pattern (u, v in repeats, v going up): [r, g, b] 0–255.
export function colorAt(name, u, v) {
  const { data } = pattern(name);
  const x = Math.min(N - 1, Math.floor((u - Math.floor(u)) * N));
  const y = Math.min(N - 1, Math.floor((1 - (v - Math.floor(v))) * N));
  const i = (y * N + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
}
