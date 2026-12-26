// What stands outdoors in more than one place. outdoors(b) has them for the place that b, from building(), is making.
const unseen = { solid: false };
const sides = [-1, 1];
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const LIGHTS = ['#d8402f', '#f2b134', '#3d9d6a', '#3f8fd2', '#ff8fa3'].map((color) => ({ tex: 'plain', color, glow: true }));

export function outdoors(b) {
  const { box, cyl, ball, facing, line } = b;
  const around = (look) => Object.fromEntries([0, 1, 4, 5].map((i) => [i, look]));
  return {
    // top: what's on its hat, like snow
    lamppost(x, z, { color = '#2f3650', light = '#ffe39a', top = null } = {}) {
      cyl(x, 0, z, 0.13, 0.12, color, unseen);
      cyl(x, 0, z, 0.045, 2.1, color, { sides: 10 });
      box(x, 2.1, z, 0.24, 0.3, 0.24, { tex: 'plain', color: light, glow: true }, unseen);
      cyl(x, 2.4, z, 0.2, 0.16, color, { r2: 0.03, sides: 4, solid: false });
      if (top) ball(x, 2.56, z, 0.13, top, { squash: 0.5, solid: false, sides: 12 });
    },
    // A painted wall in the open, like in a theater. edge: the strip along its top. back: another picture for behind.
    flat(x, z, dir, w, h, tex, { wood = { tex: 'wood', color: '#7b4a2d' }, edge = '#f8fbff', back = tex } = {}) {
      const f = facing(x, z, dir);
      f.box(0, 0, 0, w, h, 0.12, wood, { sides: { [f.front]: picture(tex), [f.back]: picture(back) } });
      f.box(0, h - 0.04, 0, w + 0.08, 0.1, 0.2, edge, unseen);
    },
    // A string of colored lights
    lights(along, pos, from, to, y, n, colors = LIGHTS) {
      line(from, to, n).forEach((v, i) => ball(along === 'x' ? v : pos, y - Math.sin(((i % 6) / 6) * Math.PI) * 0.16, along === 'x' ? pos : v, 0.05, colors[i % colors.length], { ...unseen, sides: 6 }));
    },
    // A market stall with a striped awning, dir: the way it's open. front: what the counter looks like. goods: draws what's on
    // it. Nobody gets behind the counter.
    stall(x, z, dir, w, { awning, sign, front, goods, wood = { tex: 'wood', color: '#b9814f' }, dark = { tex: 'wood', color: '#7b4a2d' }, top = { tex: 'wood', color: '#e2c08f' }, back = dark }) {
      const f = facing(x, z, dir);
      f.box(0, 0, 0.1, w, 0.85, 0.55, wood, { sides: { [f.front]: front } });
      f.box(0, 0.85, 0.1, w + 0.1, 0.06, 0.7, top);
      f.box(0, 0, -0.38, w, 0.91, 0.42, wood);
      f.box(0, 0, -0.62, w, 2.1, 0.08, dark, { sides: { [f.front]: back } });
      sides.forEach((a) => {
        f.box(a * (w / 2 - 0.04), 0, 0.36, 0.08, 2.1, 0.08, dark, unseen);
        f.box(a * (w / 2 - 0.04), 0, -0.4, 0.06, 2.1, 0.44, dark);
      });
      f.roof(0, 2.05, -0.1, w + 0.36, 0.42, 1.36, 'x', { tex: awning, color: '#ffffff', fit: [Math.round(w * 1.5), 1] }, unseen);
      f.box(0, 1.72, 0.42, w * 0.72, 0.36, 0.05, picture(sign), unseen);
      goods?.(f);
    },
    // A ticket booth. front: its lower half, glass: the window, sign: what's over it, band: the color around that sign
    booth(x, z, dir, { front, glass, sign, roof, trim, band = trim }) {
      const f = facing(x, z, dir);
      f.box(0, 0, 0, 1.1, 0.95, 1.0, trim, { sides: around(front) });
      f.box(0, 0.95, 0.04, 1.2, 0.06, 1.12, trim);
      f.box(0, 1.01, 0, 1.0, 0.84, 0.9, trim, { sides: around(picture(glass)) });
      f.box(0, 1.85, 0, 1.2, 0.24, 1.1, band, { sides: { [f.front]: picture(sign) } });
      f.cyl(0, 2.09, 0, 0.72, 0.62, roof, { sides: 4, r2: 0.04 });
      f.ball(0, 2.76, 0, 0.09, trim, unseen);
    },
  };
}
