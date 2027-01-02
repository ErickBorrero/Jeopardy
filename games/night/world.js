// The forest at night in 3D, for the TV and the phones. In meters (place.js). What stands in the light isn't decided here:
// the glow on the ground and the mist where it ends are drawn from the same cells that the rules go by (light.js).
import * as THREE from 'three';
import { LANTERN_HEIGHT, W, H, hides, lightFor, stones, trails } from './board.js';
import { CELL } from './grid.js';
import { areaBox } from './game.js';
import { hidingPlaces } from './light.js';
import { BIG, POND, RING, SIZE, UNITS, inPond, toWorld } from './place.js';
import { edgesOf } from './edge.js';
import { DEEPEST, NOISE, depthMap } from './glow.js';
import { drawn, glowTexture, seeded } from './look.js';
import config from './config.json';
import * as F from './scenery.js';
import { load } from './skin.js';
import { soften } from './shapes.js';
import { SheetChild } from './sheet-child.js';
import { PictureFigure } from './picture-figure.js';
import { RING as GRIP, glassShape, lanternShape } from './lantern.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import painted from '../../shared/painted.js';
import { graphicsChip, stop3D } from '../../shared/start3d.js';
import { Sharpness } from '../../shared/sharpness.js';

const NIGHT = '#101f36';
const [WIDE, DEEP] = SIZE;
const CELL_M = CELL / UNITS;
const FLY = '#cbff6a';
// For a child nobody may know about here: it isn't drawn, only made ahead of time.
export const AWAY = { x: 0, z: 0, yaw: 0, hide: true };
export const TALL = 0.66; // the Seeker's scale. It holds the lantern as high as the rules say the light is.
// What lies around: [which one in the picture, wide, deep, how many, how curled]
const LITTER = [[0, 0.18, 0.18, 170, 0.25], [1, 0.18, 0.18, 150, 0.25], [2, 0.17, 0.17, 130, 0.25], [5, 0.32, 0.32, 60, 0], [3, 0.12, 0.12, 60, 0], [4, 0.075, 0.075, 40, 0]];
const canvasOf = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
};
const sprite = (o) => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, ...o }));
const glowing = (map, color, opacity = 1) => sprite({ map, color, opacity, blending: THREE.AdditiveBlending });

// A round sign with a name or a number in it, always sharp and never behind anything
function sign(text, color, round = false) {
  const c = document.createElement('canvas');
  c.width = round ? 96 : 256;
  c.height = round ? 96 : 64;
  const g = c.getContext('2d');
  g.font = `800 ${round ? 60 : 34}px system-ui, sans-serif`;
  const w = round ? 84 : Math.min(248, g.measureText(text).width + 36);
  const h = round ? 84 : 52;
  g.fillStyle = 'rgba(8,13,24,0.86)';
  g.beginPath();
  g.roundRect((c.width - w) / 2, (c.height - h) / 2, w, h, h / 2);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = color;
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 32);
  const map = painted(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = sprite({ map, depthTest: false });
  s.scale.set(c.width / 256, c.height / 256, 1);
  return s;
}
const drop = (o) => {
  o.removeFromParent();
  o.traverse((m) => {
    m.geometry?.dispose();
    [].concat(m.material ?? []).forEach((x) => {
      x.map?.dispose();
      x.dispose();
    });
  });
};

export class Forest {
  constructor(canvas, { phone = false } = {}) {
    const chip = graphicsChip() !== null; // '' is one that doesn't give its name
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: chip, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    Object.assign(this, { canvas, renderer, phone, t: 0, brightness: 1, kids: [], signsOf: [], flies: new Map(), hair: 1 });
    this.sharpness = new Sharpness(renderer, { phone, most: phone ? 2 : 1.5, rate: 60, soft: chip ? 1 : 0.7 });
    this.small = []; // what's left out when nothing else helps, the least important first
    this.glow = glowTexture();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 90);
    this.signs = new THREE.Scene();
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(phone ? NIGHT : '#070d18');
    scene.fog = phone ? new THREE.Fog(NIGHT, 5, 25) : null;
    this.sky = new THREE.HemisphereLight('#8fb0e6', '#4c4530', phone ? 0.75 : 1.4);
    this.moon = new THREE.DirectionalLight('#b9ceff', phone ? 1.7 : 2);
    this.moon.position.set(...(phone ? [-14, 16, -12] : [-8, 14, 6]));
    scene.add(this.sky, this.moon);
    this.nightLight();
    if (phone) this.heaven();
    this.floor();
    this.plants();
    this.pond();
    this.lamp();
    this.ring = null;
    this.ways = new THREE.Group();
    this.signs.add(this.ways);
    renderer.shadowMap.needsUpdate = true;
    // A computer that draws by itself, without a graphics chip, can't do it any other way.
    if (!chip) {
      this.sharpness.part = 0;
      this.makePlain();
    }
  }
  figure(who, color) {
    const f = new (who === 'wood' ? SheetChild : PictureFigure)(who, color, this.glow);
    if (this.plain) this.simplify(f.group);
    return f;
  }
  // The last resort when it's still too slow in the softest picture: no fur, no small plants, and light that's easier to work out.
  makePlain() {
    if (this.plain) return;
    this.plain = new Map();
    this.hair = 0;
    this.small.forEach((m) => (m.visible = false));
    this.flatPictures.forEach((t) => Object.assign(t, { anisotropy: 1, needsUpdate: Boolean(t.image) }));
    this.simplify(this.scene);
  }
  simplify(root) {
    root.traverse((o) => {
      const m = o.material;
      if (!m?.isMeshStandardMaterial) return;
      if (!this.plain.has(m)) {
        const { map, color, alphaTest, side, onBeforeCompile, customProgramCacheKey } = m;
        if (map) Object.assign(map, { anisotropy: 1, needsUpdate: Boolean(map.image) });
        const l = new THREE.MeshLambertMaterial({ map: map ?? null, color, alphaTest, side });
        this.plain.set(m, Object.assign(l, { onBeforeCompile, customProgramCacheKey }));
      }
      o.material = this.plain.get(m);
    });
  }
  // What shiny things and shadows see around them
  nightLight() {
    const sky = new THREE.Scene();
    sky.add(new THREE.Mesh(new THREE.SphereGeometry(10), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 d; void main() { vec3 n = normalize(d); vec3 c = mix(vec3(0.03, 0.035, 0.03), vec3(0.13, 0.2, 0.36), smoothstep(-0.3, 0.8, n.y)); c += vec3(3.0, 3.6, 5.0) * pow(max(0.0, dot(n, normalize(vec3(-21.5, 18.0, -27.0)))), 60.0); gl_FragColor = vec4(c, 1.0); }' })));
    const maker = new THREE.PMREMGenerator(this.renderer);
    this.around?.dispose();
    this.around = maker.fromScene(sky, 0.02);
    maker.dispose();
    sky.children[0].geometry.dispose();
    sky.children[0].material.dispose();
    this.scene.environment = this.around.texture;
    this.scene.environmentIntensity = this.phone ? 1.15 : 1.5;
  }
  // Stars, and the moon over the trees
  heaven() {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(44, 24, 16).translate(WIDE / 2, 0, DEEP / 2),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: 'varying vec3 d; void main() { d = position - vec3(13.5, 0.0, 9.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 d; void main() { vec3 n = normalize(d);
          vec3 c = mix(vec3(0.022, 0.052, 0.11), vec3(0.004, 0.008, 0.025), smoothstep(0.0, 0.75, n.y));
          float m = max(0.0, dot(n, normalize(vec3(-21.5, 20.0, -27.0))));
          c += vec3(0.10, 0.17, 0.3) * pow(m, 14.0) + vec3(0.12, 0.17, 0.26) * pow(m, 160.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      })
    );
    dome.renderOrder = 3; // last, only where nothing's in front of it
    const rnd = seeded(91);
    const [p, c] = [[], []];
    for (let i = 0; i < 900; i++) {
      const [a, y] = [rnd() * 6.283, 0.12 + rnd() * 0.88];
      const f = Math.sqrt(1 - y * y);
      p.push(WIDE / 2 + Math.cos(a) * f * 42, y * 42, DEEP / 2 + Math.sin(a) * f * 42);
      const k = 0.25 + rnd() ** 4 * 1.6;
      c.push(k * (0.85 + rnd() * 0.3), k, k * 1.15);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const dots = new THREE.Points(g, new THREE.PointsMaterial({ map: this.glow, size: 0.34, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    dots.renderOrder = -2;
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(2, 48),
      new THREE.MeshBasicMaterial({
        fog: false,
        depthWrite: false,
        transparent: true,
        map: drawn(256, 256, (q) => {
          const f = q.createRadialGradient(150, 110, 20, 128, 128, 128);
          [[0, '#fbfdff'], [0.75, '#dde8fa'], [0.96, '#b4c6e2'], [1, 'rgba(160,180,215,0)']].forEach((s) => f.addColorStop(...s));
          q.fillStyle = f;
          q.fillRect(0, 0, 256, 256);
          [[92, 92, 34], [140, 74, 22], [84, 146, 26], [160, 150, 18], [122, 184, 14], [180, 104, 12], [118, 122, 16]].forEach(([x, y, r]) => {
            const s = q.createRadialGradient(x, y, 0, x, y, r);
            s.addColorStop(0, 'rgba(130,150,185,0.4)');
            s.addColorStop(0.7, 'rgba(130,150,185,0.26)');
            s.addColorStop(1, 'rgba(130,150,185,0)');
            q.fillStyle = s;
            q.fillRect(0, 0, 256, 256);
          });
        }),
      })
    );
    moon.position.set(-8, 20, -18);
    moon.lookAt(WIDE / 2, 2, DEEP / 2);
    moon.renderOrder = -1;
    this.scene.add(dome, dots, moon);
  }
  floor() {
    const K = 1024 / WIDE;
    const inMeters = (l) => l.map(([x, y]) => toWorld(x, y));
    const rnd = seeded(11);
    // Red: the trail. Green: moss. Blue: dark, under what stands there.
    const mask = canvasOf(1024, Math.round(DEEP * K), (g, w, h) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      const dab = (x, y, r, rgb, a) => {
        const f = g.createRadialGradient(x * K, y * K, 0, x * K, y * K, r * K);
        f.addColorStop(0, `rgba(${rgb},${a})`);
        f.addColorStop(0.5, `rgba(${rgb},${a * 0.65})`);
        f.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = f;
        g.fillRect((x - r) * K, (y - r) * K, r * 2 * K, r * 2 * K);
      };
      trails.map(inMeters).forEach(([a, c, b]) => {
        const n = Math.hypot(a[0] - b[0], a[1] - b[1]) * 7;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const at = (m) => (1 - t) ** 2 * a[m] + 2 * t * (1 - t) * c[m] + t * t * b[m] + (rnd() - 0.5) * 0.12;
          dab(at(0), at(1), 0.4 + rnd() * 0.14, '255,0,0', 0.34);
        }
      });
      [...hides.map((o) => [...toWorld(o.x, o.y), (o.r / UNITS) * 1.7]), [POND.x, POND.z, POND.r * 1.75]].forEach(([x, z, r]) => {
        for (let j = 0; j < 22; j++) {
          const [a, d] = [rnd() * 7, Math.sqrt(rnd()) * r];
          dab(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.2 + rnd() * 0.4, '0,255,0', 0.3);
        }
      });
      hides.forEach((o) => dab(...toWorld(o.x, o.y), (o.r / UNITS) * 1.35, '0,0,255', o.t === 'oak' ? 0.6 : 0.9));
      stones.forEach((s) => dab(...toWorld(s.x, s.y), 0.42, '0,0,255', 0.55));
    });
    const [floor, dirt, moss] = ['floor', 'dirt', 'moss'].map((k) => load(`/night/forest-${k}.webp`, true));
    this.flatPictures = [floor, dirt, moss]; // seen from the side, so they'd get blurry
    this.flatPictures.forEach((t) => (t.anisotropy = 8));
    const m = new THREE.MeshStandardMaterial({ map: floor, bumpMap: floor, bumpScale: 5, roughness: 0.95 });
    const maskMap = painted(mask);
    m.onBeforeCompile = (q) => {
      Object.assign(q.uniforms, { dirt: { value: dirt }, moss: { value: moss }, mask: { value: maskMap } });
      q.vertexShader = `varying vec2 at;\n${q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position.xz;')}`;
      q.fragmentShader = `uniform sampler2D dirt, moss, mask; varying vec2 at;\n${q.fragmentShader.replace('#include <map_fragment>', `
        vec2 b = at / 2.4;
        // The same picture again, turned, so nobody sees that it repeats
        vec2 c = mat2(-0.73, 0.68, -0.68, -0.73) * at / 3.1 + 0.37;
        vec2 inside = at / vec2(${WIDE.toFixed(3)}, ${DEEP.toFixed(3)});
        vec4 k = texture2D(mask, vec2(inside.x, 1.0 - inside.y));
        vec2 e = smoothstep(vec2(0.0), vec2(0.015), inside) * smoothstep(vec2(1.0), vec2(0.985), inside);
        k.rgb *= e.x * e.y;
        vec3 one = texture2D(map, b).rgb;
        vec3 two = texture2D(map, c).rgb;
        float swap = smoothstep(-0.25, 0.25, sin(at.x * 0.9 + sin(at.y * 1.3)) * sin(at.y * 1.1 + 1.0) + (one.g - two.g) * 0.8);
        vec3 leaf = mix(one, two, swap);
        vec3 d = texture2D(dirt, at / 1.6).rgb;
        vec3 g = texture2D(moss, at / 1.15).rgb;
        float tall = dot(leaf, vec3(0.6));
        vec3 all = mix(leaf * vec3(0.95, 0.92, 0.9), g * vec3(0.62, 0.72, 0.5), smoothstep(0.32, 0.62, k.g + (g.g - tall) * 0.9));
        all = mix(all, d * vec3(0.5, 0.41, 0.33), smoothstep(0.35, 0.65, k.r + (0.22 - tall) * 0.9));
        diffuseColor.rgb = all * (1.0 - 0.72 * k.b);`)}`;
    };
    const g = new THREE.PlaneGeometry(WIDE + 64, DEEP + 64, 72, 64).rotateX(-Math.PI / 2).translate(WIDE / 2, 0, DEEP / 2);
    const [p, u] = [g.attributes.position, g.attributes.uv];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const out = Math.max(0, -x, x - WIDE, -z, z - DEEP);
      p.setY(i, Math.min(1, out / 5) * (0.3 + 0.35 * Math.sin(x * 0.7) * Math.cos(z * 0.6 + 1)));
      u.setXY(i, x / 2.4, z / 2.4);
    }
    g.computeVertexNormals();
    const ground = (this.ground = new THREE.Mesh(g, m));
    ground.receiveShadow = true;
    ground.renderOrder = 2; // after what stands on it, so nothing's painted twice
    this.scene.add(ground);

    // The stones the lantern walks on
    const rock = load('/night/forest-stone.webp', true);
    const o = new THREE.Object3D();
    for (const [t, color, green] of [['stone', '#c4b8a2', 0], ['moss', '#b8b594', 1.1], ['start', '#d0604a', 0]]) {
      const all = stones.filter((s) => s.t === t);
      const im = new THREE.InstancedMesh(slab(seeded(5), green), F.covered(rock, { color, bump: 4, scale: 0.8 }), all.length);
      all.forEach((s, i) => {
        const [x, z] = toWorld(s.x, s.y);
        o.position.set(x, 0, z);
        o.rotation.set(0, s.id * 1.7, 0);
        o.scale.setScalar(t === 'stone' ? 0.9 + ((s.id * 7) % 5) * 0.05 : 1.25);
        o.scale.y = 1;
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      });
      im.receiveShadow = true;
      this.scene.add(im);
    }
  }


  plants() {
    const rnd = seeded(7);
    const { scene } = this;
    const solid = hidingPlaces(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    solid.scale.setScalar(BIG);
    solid.position.set(WIDE / 2, 0, DEEP / 2);
    solid.traverse((o) => (o.castShadow = o.isMesh));
    scene.add(solid);

    const [bark, needleBark, rock] = ['oak', 'pine', 'stone'].map((k) => load(`/night/forest-${k}.webp`, true));
    const light = this.phone ? 1 : 1.5;
    const mat = {
      oak: F.covered(bark, { color: new THREE.Color('#c4b4a6').multiplyScalar(light), bump: 7 }),
      pine: F.covered(needleBark, { color: '#b9a999', bump: 5 }),
      rock: F.covered(rock, { color: '#c6beae', bump: 7, scale: 1 }),
      leaf: F.leafy(F.oakTwig(seeded(4)), { color: new THREE.Color(light, light, light) }),
      needle: F.leafy(F.pineBough(seeded(6)), { sway: 0.02, color: new THREE.Color(1.35 * light, 1.2 * light, 0.95 * light) }),
      stem: new THREE.MeshStandardMaterial({ color: '#cdbfa5', roughness: 0.8 }),
      gills: new THREE.MeshStandardMaterial({ color: '#a8957a', roughness: 0.9, side: THREE.DoubleSide }),
      cap: new THREE.MeshStandardMaterial({ map: F.capMap(seeded(12)), roughness: 0.38 }),
      shelf: new THREE.MeshStandardMaterial({ color: '#b98a58', roughness: 0.75 }),
      rings: new THREE.MeshStandardMaterial({ map: load('/night/forest-rings.webp'), roughness: 0.9 }),
    };
    const put = (geos, m, x = 0, z = 0, shaded = false) => {
      const mesh = new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos), m);
      mesh.position.set(x, 0, z);
      mesh.receiveShadow = shaded;
      scene.add(mesh);
      return mesh;
    };
    const oakCard = F.oakCard();
    const bough = F.pineCard();
    hides.forEach((h) => {
      const [x, z] = toWorld(h.x, h.y);
      const [r, tall] = [h.r / UNITS, h.tall * BIG];
      if (h.t === 'oak' || h.t.startsWith('pine')) {
        const isOak = h.t === 'oak';
        const { wood, tufts } = isOak ? F.oak({ r, rnd, x, z }) : F.pine({ r: r * 1.08, tall, low: 0.3, rnd, x, z });
        put(wood.map(soften), isOak ? mat.oak : mat.pine, 0, 0, true);
        scene.add(F.many(isOak ? oakCard : bough, isOak ? mat.leaf : mat.needle, tufts));
      } else if (h.t === 'boulder') {
        const a = rnd() * 6;
        put([F.rock(r * 0.98, tall, rnd, { detail: 14 }), F.rock(r * 0.4, tall * 0.42, rnd, { detail: 8 }).translate(Math.cos(a) * r * 0.98, 0, Math.sin(a) * r * 0.98)], mat.rock, x, z);
      } else if (h.t === 'stump') {
        const s = F.stump({ r, tall, rnd });
        put(s.wood.map(soften), mat.oak, x, z);
        put([soften(s.rings)], mat.rings, x, z);
        put(s.shelves, mat.shelf, x, z);
      } else {
        const s = F.mushrooms([[0, 0, 0.22, h.tall], [0.22, 0.12, 0.15, h.tall * 0.7], [-0.16, 0.18, 0.12, h.tall * 0.55]].map((m) => m.map((v) => v * BIG)), rnd);
        put(s.stems, mat.stem, x, z);
        put(s.gills, mat.gills, x, z);
        put(s.caps, mat.cap, x, z);
      }
    });

    // ---- what grows and lies between them
    const free = (x, y, d) => !hides.some((h) => Math.hypot(h.x - x, h.y - y) < h.r * (h.t === 'oak' ? 0.7 : 1) + d) && !stones.some((s) => Math.hypot(s.x - x, s.y - y) < 17) && !inPond({ x: x / UNITS, z: y / UNITS }, 0.3);
    const o = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const [CX, CZ] = [3, 2];
    const scatter = (geo, m, n, put, { d = 6, near = null, ball = true } = {}) => {
      const cells = Array.from({ length: CX * CZ }, () => []);
      let k = 0;
      for (let t = 0; t < n * 8 && k < n; t++) {
        let [x, y] = [rnd() * W, rnd() * H];
        if (near && rnd() < near) {
          // Grass likes to stand around something.
          const h = hides[(rnd() * hides.length) | 0];
          const [a, q] = [rnd() * 6.28, h.r * (0.8 + rnd() * 0.9) + 4];
          [x, y] = [h.x + Math.cos(a) * q, h.y + Math.sin(a) * q];
        }
        if (x < 0 || y < 0 || x > W || y > H || !free(x, y, d)) continue;
        const [wx, wz] = toWorld(x, y);
        o.position.set(wx, 0, wz);
        o.rotation.set(0, rnd() * 7, 0);
        o.scale.setScalar(1);
        const color = put(o);
        o.updateMatrix();
        cells[Math.min(CX - 1, ((wx / WIDE) * CX) | 0) + CX * Math.min(CZ - 1, ((wz / DEEP) * CZ) | 0)].push([o.matrix.clone(), up, color]);
        k++;
      }
      cells.filter((l) => l.length).forEach((l) => {
        const im = F.many(geo, m, l, ball);
        im.receiveShadow = !ball;
        scene.add(im);
        this.small.push(im);
      });
    };
    const size = (from, to) => o.scale.setScalar(from + rnd() * (to - from));
    const green = (h, s, l) => new THREE.Color().setHSL(h[0] + rnd() * h[1], s, l[0] + rnd() * l[1]).multiplyScalar(light);
    const blade = F.leafy(null, { sway: 0.12 });
    const some = this.phone ? 1 : 0.8;
    for (let v = 0; v < 2; v++) scatter(F.grassTuft(rnd), blade, Math.round(520 * some), () => (size(0.6, 1.25), green([0.2, 0.07], 0.4, [0.05, 0.07])), { near: 0.35 });
    scatter(F.grassTuft(rnd, { blades: 7, wide: 0.01, tall: 0.32, spread: 0.05 }), blade, Math.round(260 * some), () => (size(0.7, 1.15), green([0.14, 0.05], 0.34, [0.07, 0.07])), { near: 0.3 });
    scatter(F.fern(rnd), F.leafy(F.fernFrond(seeded(8)), { sway: 0.06, color: new THREE.Color(light, light, light) }), Math.round(190 * some), () => size(0.65, 1.2), { d: 12, near: 0.55 });
    const litter = new THREE.MeshStandardMaterial({ map: load('/night/forest-litter.webp'), alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9 });
    const lie = (from, to) => {
      o.position.y = 0.012 + rnd() * 0.014;
      o.rotation.set((rnd() - 0.5) * 0.35, rnd() * 7, (rnd() - 0.5) * 0.35);
      size(from, to);
      return new THREE.Color().setScalar((0.55 + rnd() * 0.45) * light);
    };
    LITTER.forEach(([cell, w, h, n, curl]) => scatter(F.flat(cell, w, h, curl), litter, n, () => lie(0.8, 1.35), { d: 2, ball: false }));
    scatter(F.rock(0.09, 0.09, rnd, { detail: 3, cuts: 9 }), mat.rock, 110, () => void o.scale.set(0.7 + rnd(), 0.5 + rnd() * 0.5, 0.7 + rnd()), { ball: false });

    // ---- dark trees all around, so the forest doesn't end in nothing
    const n = this.phone ? 260 : 150;
    const shapes = [F.farPine(rnd), F.farPine(rnd)];
    const farTrunk = new THREE.MeshStandardMaterial({ map: needleBark, color: '#9a8f86', roughness: 1 });
    const spots = shapes.map(() => []);
    for (let k = 0; k < n; ) {
      const [x, z] = [-13 + rnd() * (WIDE + 26), -13 + rnd() * (DEEP + 26)];
      const out = Math.max(-x, x - WIDE, -z, z - DEEP);
      if (out < (this.phone ? 0.9 : 1.4) || (!this.phone && z > DEEP - 1)) continue;
      if (stones.some((s) => s.t === 'start' && Math.hypot(s.x / UNITS - x, s.y / UNITS - z) < 5)) continue;
      o.position.set(x, 0, z);
      o.rotation.set((rnd() - 0.5) * 0.08, rnd() * 7, (rnd() - 0.5) * 0.08);
      size(0.6, 1.3);
      o.updateMatrix();
      spots[k++ % 2].push([o.matrix.clone(), null, new THREE.Color().setScalar(0.75 + rnd() * 0.4), x, z]);
    }
    // In four parts, so what's behind you isn't drawn
    shapes.forEach(([crown, trunk], i) => {
      for (let side = 0; side < 4; side++) {
        const l = spots[i].filter(([, , , x, z]) => (x / WIDE > z / DEEP ? 1 : 0) + (x / WIDE + z / DEEP > 1 ? 2 : 0) === side);
        if (!l.length) continue;
        scene.add(F.many(crown, mat.needle, l, false), F.many(trunk, farTrunk, l, false));
      }
    });
    if (this.phone) this.horizon();
  }
  horizon() {
    const mat = new THREE.MeshBasicMaterial({ color: '#8795a8', side: THREE.BackSide, fog: false, depthWrite: false, transparent: true });
    const img = new Image();
    img.onload = () => {
      mat.map = drawn(1024, 576, (g, w, h) => {
        g.drawImage(img, 0, 0, w, h);
        const up = g.createLinearGradient(0, 0, 0, h * 0.4);
        up.addColorStop(0, 'rgba(0,0,0,1)');
        up.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = up;
        g.fillRect(0, 0, w, h);
      });
      mat.map.wrapS = THREE.MirroredRepeatWrapping;
      mat.map.repeat.x = 8;
      mat.needsUpdate = true;
    };
    img.src = '/night/forest-far.webp';
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 13.2, 48, 1, true).translate(WIDE / 2, 5, DEEP / 2), mat);
    ring.renderOrder = -1;
    this.scene.add(ring);
  }

  pond() {
    const rnd = seeded(61);
    const { scene } = this;
    this.ripples = { value: 0 };
    const map = load('/night/forest-water.webp', true);
    const water = new THREE.MeshStandardMaterial({ map, color: '#5d7f86', roughness: 0.08, metalness: 0.15, envMapIntensity: 2 });
    water.onBeforeCompile = (q) => {
      q.uniforms.time = this.ripples;
      q.vertexShader = `varying vec2 at;\n${q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nat = position.xz;')}`;
      q.fragmentShader = `uniform float time; varying vec2 at;\n${q.fragmentShader
        .replace('#include <map_fragment>', `
          float mid = length(at - vec2(${POND.x.toFixed(3)}, ${POND.z.toFixed(3)})) / ${POND.r.toFixed(3)};
          diffuseColor.rgb *= mix(vec3(0.05, 0.12, 0.15), texture2D(map, vMapUv).rgb, smoothstep(0.35, 1.05, mid) * 0.8);`)
        .replace('#include <normal_fragment_maps>', `
          vec2 w = vec2(0.0);
          for (int i = 0; i < 5; i++) { float f = float(i); vec2 d = vec2(cos(f * 2.4 + 0.3), sin(f * 2.4 + 0.3)); float s = 7.0 + f * 5.3; w += d * cos(dot(d, at) * s + time * (1.0 + f * 0.35)) * 0.022; }
          normal = normalize(normal + (viewMatrix * vec4(w.x, 0.0, w.y, 0.0)).xyz);`)}`;
    };
    this.water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.1, 48).rotateX(-Math.PI / 2).translate(POND.x, 0.05, POND.z), water);
    const u = this.water.geometry.attributes;
    for (let i = 0; i < u.uv.count; i++) u.uv.setXY(i, u.position.getX(i) / 1.5, u.position.getZ(i) / 1.5);
    const n = 19;
    const edge = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.1;
      const s = 0.2 + rnd() * 0.09;
      const d = POND.r + 0.12 + rnd() * 0.05;
      return F.rock(s, s * (0.9 + rnd() * 0.45), rnd, { detail: 6, cuts: 11 }).translate(POND.x + Math.cos(a) * d, 0, POND.z + Math.sin(a) * d);
    });
    const rocks = new THREE.Mesh(mergeGeometries(edge), F.covered(load('/night/forest-stone.webp', true), { color: '#b8b0a0', bump: 6, scale: 1, rough: 0.8 }));
    const pads = [[0.6, 0.4, 0.26], [-0.7, 0.25, 0.3], [0.15, -0.8, 0.22], [-0.35, 0.85, 0.2], [0.85, -0.3, 0.2]].map(([x, z, r], i) => {
      const g = new THREE.RingGeometry(0.001, r, 40, 6, 0.16, Math.PI * 2 - 0.32).rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, 0.022 * (Math.hypot(p.getX(k), p.getZ(k)) / r) ** 5);
      g.computeVertexNormals();
      return g.rotateY(i * 1.9).translate(POND.x + x, 0.062, POND.z + z);
    });
    const leaf = drawn(256, 256, (q) => {
      const f = q.createRadialGradient(128, 128, 0, 128, 128, 128);
      [[0, '#7f9a4a'], [0.35, '#4f7038'], [0.88, '#3c5a30'], [1, '#6a5a34']].forEach((s) => f.addColorStop(...s));
      q.fillStyle = f;
      q.fillRect(0, 0, 256, 256);
      q.lineWidth = 2;
      q.strokeStyle = 'rgba(165,185,110,0.55)';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283;
        q.beginPath();
        q.moveTo(128, 128);
        q.quadraticCurveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70, 128 + Math.cos(a + 0.07) * 122, 128 + Math.sin(a + 0.07) * 122);
        q.stroke();
      }
    });
    const lily = new THREE.Mesh(mergeGeometries(pads), new THREE.MeshStandardMaterial({ map: leaf, roughness: 0.35, side: THREE.DoubleSide }));
    const [stalk, heads] = F.reed(rnd);
    const o = new THREE.Object3D();
    const spots = [2.5, 2.75, 3, 5.3, 5.55].map((a, i) => {
      o.position.set(POND.x + Math.cos(a) * (POND.r - 0.12), 0.02, POND.z + Math.sin(a) * (POND.r - 0.12));
      o.rotation.y = i * 2;
      o.scale.setScalar(0.85 + rnd() * 0.3);
      o.updateMatrix();
      return [o.matrix.clone(), new THREE.Vector3(0, 1, 0), new THREE.Color('#4d5a2c')];
    });
    scene.add(this.water, rocks, lily, F.many(stalk, F.leafy(null, { sway: 0.07 }), spots), F.many(heads, new THREE.MeshStandardMaterial({ roughness: 0.95 }), spots.map(([m]) => [m, null, new THREE.Color('#4a2c18')]), false));
    this.splashes = [];
    this.pulled = []; // fireflies on their way to Bramble
    this.ringShape = new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2);
  }

  // ---- the lantern, and the Seeker who carries it
  lamp() {
    const g = (this.lantern = new THREE.Group());
    const y = LANTERN_HEIGHT * BIG;
    const add = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat);
      g.add(m);
      return m;
    };
    const map = load('/night/lantern-sheet.webp');
    add(lanternShape().translate(0, y, 0), new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.45, emissiveMap: map, emissive: '#5a2a08' }));
    add(glassShape().translate(0, y, 0), new THREE.MeshBasicMaterial({ color: '#ffcf80', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.seeker = this.figure('seeker', null);
    this.seeker.group.scale.setScalar(TALL);
    this.seeker.pace = 0;
    this.seeker.group.visible = false;
    this.scene.add(this.seeker.group);
    this.flame = add(new THREE.SphereGeometry(0.05, 14, 12).scale(1, 1.7, 1).translate(0, y, 0), new THREE.MeshBasicMaterial({ color: '#fff0c0' }));
    const halo = glowing(this.glow, '#ffb04a', 0.9);
    halo.position.y = y;
    halo.scale.setScalar(1.5);
    this.halo = halo;
    // Light that hangs in the air around it
    const air = (this.air = glowing(this.glow, '#ff9a3c', 0.3));
    air.position.y = y;
    air.scale.setScalar(this.phone ? 5 : 7);
    air.material.depthTest = this.phone;
    const light = (this.light = new THREE.PointLight('#ffb765', 1, 5, 1));
    light.position.y = y;
    light.castShadow = true;
    light.shadow.mapSize.setScalar(512);
    light.shadow.bias = -0.004;
    light.shadow.normalBias = 0.02;
    light.shadow.radius = 3;
    light.shadow.camera.near = 0.2;
    g.add(halo, air, light);
    g.visible = false;
    this.scene.add(g);
  }

  // The lantern is on this stone, with this light. known: the lit cells, worked out by the rules.
  setLantern(stone, level, grid) {
    const key = `${stone}|${level}`;
    if (this.lit === key) return;
    const jump = !this.lit;
    this.lit = key;
    const [x, z] = toWorld(stones[stone].x, stones[stone].y);
    const p = this.lantern.position;
    this.goal = { x, z, from: { x: p.x, z: p.z }, gone: 0, n: (this.goal?.n ?? 0) + 1 };
    if (jump) {
      this.goal.gone = 2;
      this.lantern.position.set(x, 0, z);
      this.seeker.yaw = Math.atan2(WIDE / 2 - x, DEEP / 2 - z);
    }
    this.lantern.visible = this.seeker.group.visible = true;
    const { radius } = lightFor(level);
    this.light.distance = (radius / UNITS) * 1.7;
    this.light.intensity = this.phone ? 9 : 11;
    this.carpet(grid);
    this.renderer.shadowMap.needsUpdate = true;
  }
  // The light on the ground and in the air. It's brightest around the lantern and fades out softly where the rules end it.
  // When the lantern takes a step, the old light flows over into the new one.
  carpet(grid) {
    const u = (this.glowing ??= { time: { value: 0 }, was: { value: null }, now: { value: null }, turn: { value: 1 }, lamp: { value: new THREE.Vector3() }, reach: { value: 1 } });
    if (u.was.value !== u.now.value) u.was.value?.dispose();
    u.was.value = u.now.value ?? depthMap(grid);
    u.now.value = depthMap(grid);
    u.turn.value = 0;
    u.reach.value = this.light.distance / 1.7;
    this.pool ??= this.shine(u);
    this.veils?.old && drop(this.veils.old);
    this.veils = { old: this.veils?.now, now: this.mist(grid, u) };
    this.scene.add(this.veils.now);
  }
  shine(uniforms) {
    // On the ground itself, which has little hills past the edge of the forest. Further away it's always dark.
    const all = this.ground.geometry;
    const at = all.attributes.position;
    const near = (k) => Math.max(-at.getX(k), at.getX(k) - WIDE, -at.getZ(k), at.getZ(k) - DEEP) < 2;
    const tris = [];
    for (let i = 0; i < all.index.count; i += 3) {
      const t = [0, 1, 2].map((n) => all.index.getX(i + n));
      if (t.some(near)) tris.push(...t);
    }
    const geo = new THREE.BufferGeometry().setIndex(tris).setAttribute('position', at.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.075, 0)));
    const pool = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending, // it brightens what's there, instead of lying on it like paint
        blendSrc: THREE.DstColorFactor,
        blendDst: THREE.OneFactor,
        vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D was, now; uniform float time, turn, reach; uniform vec3 lamp; varying vec2 at; ${NOISE}
          const vec2 size = vec2(${WIDE.toFixed(2)}, ${DEEP.toFixed(2)});
          void main() {
            // Past the edge of the forest the light goes on the way it left
            vec2 d = at - lamp.xy;
            vec2 room = (mix(vec2(0.12), size - 0.12, step(0.0, d)) - lamp.xy) / (d + sign(d) * 1e-4 + 1e-6);
            float k = clamp(min(room.x, room.y), 0.0, 1.0);
            vec2 p = (lamp.xy + d * k) / size;
            float deep = (mix(texture2D(was, p).r, texture2D(now, p).r, turn) * 255.0 - 128.0) / 127.0 * ${(DEEPEST * CELL_M).toFixed(3)}; // meters
            float far = length(d);
            float r = far / reach;
            vec2 off = max(vec2(0.0), max(-at, at - size));
            float beyond = 1.0 - smoothstep(0.0, 1.8, length(off));
            if (k < 1.0) beyond *= max(1.0 - smoothstep(0.75, 1.05, r), smoothstep(1.06, 1.16, r * k) * (1.0 - smoothstep(0.5, 2.5, far * (1.0 - k))));
            float haze = noise(at * 0.9 + vec2(time * 0.10, -time * 0.07)) * 0.6 + noise(at * 2.3 - time * 0.12) * 0.4;
            float inside = smoothstep(-0.10, ${this.phone ? '1.3' : '0.55'}, deep);
            float near = exp(-r * r * 2.6);
            float rays = 0.36 * inside + 0.62 * smoothstep(${this.phone ? '-0.16, 0.42' : '-0.05, 0.13'}, deep) + ${this.phone ? '0.10' : '0.22'} * exp(-abs(deep - 0.08) * 9.0); // a bit brighter along its edge, so everybody sees where it ends
            rays *= 1.0 + 0.6 * smoothstep(0.9, 1.4, r); // the thin rays far out
            float all = (rays * (0.62 + 0.3 * haze) + 1.0 * near * inside) * (0.97 + 0.03 * sin(time * 7.0) * sin(time * 4.3));
            float spill = 0.10 * exp(min(deep, 0.0) * 5.0);
            vec3 tint = mix(vec3(0.95, 0.42, 0.13), vec3(1.0, 0.74, 0.42), clamp(near * 1.3, 0.0, 1.0));
            gl_FragColor = vec4(tint * (all + spill) * 1.05 * beyond, 1.0);
          }`,
      })
    );
    pool.renderOrder = 1;
    this.scene.add(pool);
    return pool;
  }
  // Where the light ends, warm mist hangs in the air, so it can be seen from down on the ground.
  mist(grid, { time, turn, lamp }) {
    const high = this.phone ? 1.05 : 0.3;
    const p3 = [];
    const up = [];
    edgesOf(grid).forEach((line) => {
      const p = line.map(([x, y]) => toWorld(x, y));
      for (let i = 1; i < p.length; i++) {
        const [[ax, az], [bx, bz]] = [p[i - 1], p[i]];
        // Not where the forest itself ends
        if ([ax, bx].every((x) => x < 0.3 || x > WIDE - 0.3) || [az, bz].every((z) => z < 0.3 || z > DEEP - 0.3)) continue;
        p3.push(ax, 0.02, az, bx, 0.02, bz, bx, high, bz, ax, 0.02, az, bx, high, bz, ax, high, az);
        up.push(0, 0, 1, 0, 1, 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p3, 3));
    geo.setAttribute('up', new THREE.Float32BufferAttribute(up, 1));
    const mist = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { time, turn, lamp, leaving: { value: 0 } },
        vertexShader: 'attribute float up; varying float h; varying vec3 w; varying float far; void main() { h = up; w = position; vec4 p = modelViewMatrix * vec4(position, 1.0); far = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: `uniform float time, turn, leaving; uniform vec3 lamp; varying float h; varying vec3 w; varying float far; ${NOISE}
          void main() {
            float along = w.x * 0.8 + w.z * 0.7;
            float wisp = noise(vec2(along * 1.5 + time * 0.12, w.y * 1.6 - time * 0.22)) * 0.6 + noise(vec2(along * 3.7 - time * 0.16, w.y * 3.0 - time * 0.4)) * 0.4;
            float top = 0.35 + 0.65 * wisp; // it's higher in some places
            float k = pow(max(0.0, 1.0 - h / top), 1.7) * (0.45 + 0.75 * wisp) * smoothstep(0.0, 0.4, h); // no hard line on the ground
            float lampFar = length(w.xz - lamp.xy);
            float a = k * mix(turn, 1.0 - turn, leaving) * smoothstep(0.7, 3.2, far) * (0.55 + 0.45 * exp(-lampFar * lampFar * 0.05));
            gl_FragColor = vec4(vec3(1.0, 0.60, 0.25) * a * ${this.phone ? '1.3 * clamp(1.25 - far / 20.0, 0.15, 1.0)' : '0.30'}, 1.0);
          }`,
      })
    );
    mist.frustumCulled = false;
    mist.renderOrder = 2;
    return mist;
  }

  // ---- fireflies. gone: a ring where one just went out. to: Bramble, on its own phone only. They fly to it from far away.
  setFlies(flies, turn, to) {
    const seen = new Set();
    flies.forEach((f) => {
      const out = f.gone != null;
      if (out && f.gone < turn - 1) return;
      const key = `${f.id}${out}|${f.x}`;
      seen.add(key);
      if (this.flies.has(key)) return;
      const g = new THREE.Group();
      g.position.set(f.x, 0, f.z);
      if (out) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: FLY, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
        ring.position.y = 0.1;
        g.add(ring);
      } else {
        const halo = glowing(this.glow, FLY, 0.95);
        halo.scale.setScalar(this.phone ? 0.75 : 1.5);
        const bug = glowing(this.glow, '#ffffe0', 1);
        bug.scale.setScalar(this.phone ? 0.2 : 0.45);
        g.add(halo, bug);
      }
      g.userData = { out, id: f.id, seed: f.id * 1.9 };
      this.flies.set(key, g);
      this.scene.add(g);
    });
    this.flies.forEach((g, key) => {
      if (seen.has(key)) return;
      if (to && !g.userData.out && Math.hypot(g.position.x - to.x, g.position.z - to.z) < config.wood.catch + 0.5 && flies.some((f) => f.id === g.userData.id && f.gone != null)) {
        this.flies.delete(key);
        this.pulled.push({ g, to, t: 0, from: g.position.clone() });
        return;
      }
      // They share the glow, so only what's their own goes.
      g.removeFromParent();
      g.children.forEach((c) => c.material.dispose());
      this.flies.delete(key);
    });
  }
  pull(f, dt) {
    f.t += dt / 0.9;
    const k = Math.min(1, f.t) ** 2;
    f.g.position.set(f.from.x + (f.to.x - f.from.x) * k, Math.sin(k * Math.PI) * 0.5, f.from.z + (f.to.z - f.from.z) * k);
    f.g.scale.setScalar(1 - 0.6 * k);
    if (k < 1) return true;
    f.g.removeFromParent();
    f.g.children.forEach((c) => c.material.dispose());
    return false;
  }
  // The hiding place where everybody meets, or null
  setMeet(id) {
    if (this.met === id) return;
    this.met = id;
    if (this.ring) drop(this.ring);
    this.ring = null;
    if (id == null) return;
    const h = hides[id];
    const [x, z] = toWorld(h.x, h.y);
    const [r0, r1] = [h.r / UNITS, (h.r + RING) / UNITS];
    this.ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2).translate(x, 0.07, z), new THREE.MeshBasicMaterial({ color: '#4fb4d8', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.scene.add(this.ring);
  }
  // The areas where the Seeker hears somebody glow on the ground.
  setHeard(areas) {
    const key = areas?.join() ?? '';
    if (this.heardKey === key) return;
    this.heardKey = key;
    this.heard?.forEach(drop);
    this.heard = (areas ?? []).map((a) => {
      const o = areaBox(a);
      const [x, z] = toWorld(o.x + o.w / 2, o.y + o.h / 2);
      const [w, d] = [o.w / UNITS - 0.15, o.h / UNITS - 0.15];
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.08, z), new THREE.MeshBasicMaterial({ color: '#ff5c78', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      this.scene.add(mesh);
      return mesh;
    });
  }
  // The ways out of the lantern's stone, with their numbers. pick: the one that's picked.
  setWays(at, list, pick) {
    const key = list.length ? `${at}:${list.map((w) => w.id).join()}:${pick}` : '';
    if (this.wayKey === key) return;
    this.wayKey = key;
    [...this.ways.children].forEach(drop);
    list.forEach((w) => {
      // Two stones further on, so the numbers are apart
      const [a, b] = [stones[at], stones[w.id]];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const s = sign(String(w.n), w.id === pick ? '#7dff9a' : '#ffc46b', true);
      const [x, z] = toWorld(a.x + ((b.x - a.x) / d) * 52, a.y + ((b.y - a.y) / d) * 52);
      s.position.set(x, this.phone ? 0.55 : 0.4, z);
      s.scale.setScalar(this.phone ? 0.5 : w.id === pick ? 1.6 : 1.3);
      this.ways.add(s);
    });
  }

  // ---- the children. list[i]: { who, color, name, x, z, yaw, moving, frozen, air, wet } or null when not to be seen
  setKids(list, dt) {
    let made = 0;
    list.forEach((k, i) => {
      const was = this.kids[i];
      if (was && (!k || was.who !== k.who || was.color !== k.color)) {
        this.leave(was);
        this.kids[i] = null;
      }
      if (!k) {
        if (this.signsOf[i]) this.signsOf[i].visible = false;
        return;
      }
      if (!this.kids[i]) {
        // Whoever isn't to be seen yet is made ahead of time, one in every picture, so nothing stops when they show up.
        if (made++ && k.hide) return;
        const c = (this.kids[i] = this.figure(k.who, k.color));
        c.color = k.color;
        c.up = 0;
        this.scene.add(c.group);
      }
      const c = this.kids[i];
      const big = this.phone ? 0.33 : 0.62;
      c.setFrozen(Boolean(k.frozen));
      // In the water only its mask and its shoulders look out.
      if (c.wet && k.air && !k.hide) this.splash(c.group.position.x, c.group.position.z);
      c.wet = k.wet && !k.air;
      c.up += ((k.air ? Number(k.air) : k.wet ? (k.moving ? -0.62 : -0.78) * big : 0) - c.up) * (1 - Math.exp((k.air && k.air !== true ? -20 : -7) * dt));
      c.group.position.set(k.x, Math.max(k.wet ? -1 : 0, c.up), k.z);
      c.group.rotation.y = k.yaw + Math.PI;
      c.group.scale.setScalar(big);
      c.group.visible = !k.hide;
      c.tick(dt, k.moving ? 1 : 0, Boolean(k.air));
      this.ripple(c, k, big);
      const named = Boolean(k.tag && !k.hide);
      if (this.signsOf[i]) this.signsOf[i].visible = named;
      if (!named) return;
      const text = `${k.name}|${k.color}|${Boolean(k.frozen)}`;
      if (this.signsOf[i]?.text !== text) {
        if (this.signsOf[i]) drop(this.signsOf[i]);
        this.signsOf[i] = Object.assign(sign(`${k.frozen ? '❄️ ' : ''}${k.name}`, k.color), { text });
        this.signs.add(this.signsOf[i]);
      }
      const s = this.signsOf[i];
      s.visible = true;
      s.position.set(k.x, Math.max(0, c.up) + (this.phone ? 0.92 : 1.9), k.z);
      s.scale.set(this.phone ? 0.8 : 2.6, this.phone ? 0.2 : 0.65, 1);
    });
    for (let i = list.length; i < this.kids.length; i++) {
      if (this.kids[i]) this.leave(this.kids[i]);
      if (this.signsOf[i]) drop(this.signsOf[i]);
    }
    this.kids.length = this.signsOf.length = list.length;
    this.near();
  }
  // A soft shadow under everybody, and hair that gets thinner far away, where nobody sees it
  near() {
    this.shade ??= drawn(64, 64, (g) => {
      const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      [[0, 0.75], [0.45, 0.5], [1, 0]].forEach(([k, a]) => f.addColorStop(k, `rgba(0,0,0,${a})`));
      g.fillStyle = f;
      g.fillRect(0, 0, 64, 64);
    });
    [...this.kids, this.seeker].forEach((c) => {
      if (!c) return;
      if (!c.blob) {
        c.blob = new THREE.Mesh((this.flatShape ??= new THREE.PlaneGeometry(1.35, 1.35).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: this.shade, transparent: true, depthWrite: false, fog: false }));
        this.scene.add(c.blob);
      }
      const g = c.group;
      const high = Math.max(0, g.position.y);
      c.blob.visible = g.visible && g.position.y > -0.1;
      c.blob.position.set(g.position.x, 0.02, g.position.z);
      c.blob.scale.setScalar(g.scale.x * (1 + high * 0.4));
      c.blob.material.opacity = Math.max(0.15, 1 - high * 0.8);
      // Hair in fewer layers from far away
      const d = g.position.distanceTo(this.camera.position) / (g.scale.x / 0.33);
      c.setHair?.(Math.round((d < 1.6 ? 14 : d < 3.2 ? 10 : d < 7 ? 6 : 0) * this.hair));
    });
  }

  // Drops and a ring, where the frog leaps out of the water
  splash(x, z) {
    const g = new THREE.Group();
    const skin = new THREE.MeshBasicMaterial({ color: '#bfe6ea', transparent: true, depthWrite: false });
    const shape = new THREE.SphereGeometry(0.035, 6, 5);
    const drops = Array.from({ length: 16 }, (_, i) => {
      const m = new THREE.Mesh(shape, skin);
      const a = i * 2.4;
      const out = 0.35 + (i % 4) * 0.22;
      m.userData = { vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: 1.5 + (i % 5) * 0.32 };
      g.add(m);
      return m;
    });
    const ring = new THREE.Mesh(this.ringShape, skin);
    ring.position.y = 0.06;
    g.add(ring);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.splashes.push({ g, skin, shape, drops, ring, t: 0 });
  }
  drip(dt) {
    this.splashes = this.splashes.filter((s) => {
      s.t += dt;
      s.drops.forEach((m) => {
        const { vx, vy, vz } = m.userData;
        m.position.set(vx * s.t, Math.max(0.03, vy * s.t - 2.6 * s.t * s.t), vz * s.t);
      });
      s.ring.scale.setScalar(0.25 + s.t * 1.1);
      s.skin.opacity = 0.85 * (1 - s.t / 0.9);
      if (s.t < 0.9) return true;
      s.g.removeFromParent();
      s.skin.dispose();
      s.shape.dispose();
      return false;
    });
  }
  // Rings on the water around somebody who's in it
  ripple(c, k, big) {
    c.rings ??= k.wet && [0, 0.5].map((at) => {
      const m = new THREE.Mesh(this.ringShape, new THREE.MeshBasicMaterial({ color: '#8fc4c8', transparent: true, depthWrite: false }));
      m.userData.at = at;
      this.scene.add(m);
      return m;
    });
    if (!c.rings) return void (c.rings = undefined);
    c.rings.forEach((m) => {
      const t = (this.t * (k.moving ? 0.9 : 0.35) + m.userData.at) % 1;
      m.visible = Boolean(k.wet && !k.hide);
      m.position.set(k.x, 0.058, k.z);
      m.scale.setScalar(big * (0.75 + t * 0.7));
      m.material.opacity = 0.45 * (1 - t);
    });
  }
  // Takes a child out of the forest
  leave(c) {
    c.rings?.forEach((m) => (m.removeFromParent(), m.material.dispose()));
    c.blob?.removeFromParent();
    c.blob?.material.dispose();
    c.dispose();
  }

  // It walks behind the lantern, and turns to where that goes.
  carry(dt, moving, dx, dz) {
    const s = this.seeker;
    if (moving) {
      const to = Math.atan2(dx, dz);
      s.yaw += Math.atan2(Math.sin(to - s.yaw), Math.cos(to - s.yaw)) * (1 - Math.exp(-5 * dt));
    }
    s.tick(dt, moving ? s.shape.waves : 0);
    s.group.rotation.y = s.yaw;
    const at = s.hold((LANTERN_HEIGHT * BIG + GRIP) / TALL);
    const p = this.lantern.position;
    const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    s.group.position.set(p.x - (at.x * cos + at.z * sin) * TALL, 0, p.z - (at.z * cos - at.x * sin) * TALL);
  }

  tick(dt) {
    this.t += dt;
    const { t } = this;
    if (this.glowing) {
      const u = this.glowing;
      u.time.value = t;
      u.turn.value = Math.min(1, u.turn.value + dt / 0.45);
      u.lamp.value.set(this.lantern.position.x, this.lantern.position.z, 0);
      const { old } = this.veils;
      if (old) old.material.uniforms.leaving.value = 1;
      if (old && u.turn.value === 1) {
        drop(old);
        this.veils.old = null;
      }
    }
    this.ripples.value = t;
    this.drip(dt);
    this.pulled = this.pulled.filter((f) => this.pull(f, dt));
    F.wind(t);
    if (this.goal) {
      // From stone to stone in one long, heavy stride. It's slowest when a foot comes down, which is when its sound plays.
      const { goal } = this;
      const p = this.lantern.position;
      const was = goal.gone;
      goal.gone += (dt * 1000) / config.lantern.step;
      const k = Math.min(1, Math.hypot(goal.x - goal.from.x, goal.z - goal.from.z) > 3 ? 1 : goal.gone);
      const far = k - (Math.sin(k * Math.PI * 2) * 0.7) / (Math.PI * 2);
      p.x = goal.from.x + (goal.x - goal.from.x) * far;
      p.z = goal.from.z + (goal.z - goal.from.z) * far;
      this.seeker.walk = (goal.n + 0.5 + k) * Math.PI;
      // (The next stone may come a moment late: its legs don't close in between.)
      this.carry(dt, goal.gone < 1.2, goal.x - goal.from.x, goal.z - goal.from.z);
      if (k < 1) this.lantern.rotation.z = Math.sin((goal.n + far) * Math.PI) * 0.07;
      else this.lantern.rotation.z *= 0.9;
      // The shadows turn along, but not in every picture: that's a lot of work.
      const often = this.phone ? 4 : 10;
      if (was < 1 && Math.floor(was * often) !== Math.floor(k * often)) this.renderer.shadowMap.needsUpdate = true;
    }
    const flicker = 1 + Math.sin(t * 11) * 0.03 + Math.sin(t * 17.3) * 0.025;
    this.halo.material.opacity = 0.85 * flicker;
    this.air.material.opacity = (this.phone ? 0.3 : 0.22) * flicker;
    this.flame.scale.set(1, flicker, 1);
    this.water.material.map.offset.set(Math.sin(t * 0.25) * 0.1, t * 0.012);
    this.flies.forEach((g) => {
      const { out, seed } = g.userData;
      if (out) {
        const k = (t * 0.5 + seed) % 1;
        g.scale.setScalar(0.7 + k * 1.5);
        g.children[0].material.opacity = 0.85 * (1 - k);
        return;
      }
      g.children.forEach((c) => c.position.set(Math.sin(t * 1.1 + seed) * 0.12, 0.42 + Math.sin(t * 1.7 + seed * 2) * 0.09, Math.cos(t * 0.9 + seed) * 0.12));
      g.children[0].material.opacity = 0.7 + Math.sin(t * 3 + seed) * 0.25;
    });
    this.heard?.forEach((m) => (m.material.opacity = 0.1 + Math.sin(t * 2.4) * 0.03));
    if (this.ring) this.ring.material.opacity = 0.2 + Math.sin(t * 2.4) * 0.08;
  }

  // view: { x, y, z, yaw, pitch }, or nothing for the whole forest from above (TV). shift: moves the picture left by that part.
  draw(view, dt = 0) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    if (this.size !== `${w}x${h}`) {
      this.size = `${w}x${h}`;
      this.sharpness.fit(w, h);
    }
    this.sharpness.keepUp(dt);
    this.easier();
    const c = this.camera;
    c.aspect = w / h;
    if (view) {
      c.fov = c.aspect < 1 ? Math.min(88, 60 + (1 - c.aspect) * 30) : 60;
      c.position.set(view.x, view.y, view.z);
      c.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
    } else {
      // All of it has to fit, on a narrow screen too.
      c.fov = 40;
      const k = Math.max(1, 1.62 / c.aspect);
      c.position.set(WIDE / 2 + Math.sin(this.t * 0.12) * 0.5, 21.5 * k, DEEP / 2 + 17.5 * k);
      c.lookAt(WIDE / 2, 0, DEEP / 2 + 0.7);
    }
    c.updateProjectionMatrix();
    // Names can be read from far away too.
    if (view) this.signsOf.forEach((s) => s?.visible && s.scale.set(0.8, 0.2, 1).multiplyScalar(Math.max(1, s.position.distanceTo(c.position) / 3.2)));
    this.renderer.toneMappingExposure = this.brightness * (this.phone ? 1.1 : 1.3);
    const { renderer } = this;
    renderer.render(this.scene, c);
    renderer.autoClear = false;
    renderer.render(this.signs, c);
    renderer.autoClear = true;
  }
  // Thinner fur when the picture had to get softer
  easier() {
    const { part, spent } = this.sharpness;
    if (spent) this.makePlain();
    if (!this.plain) this.hair = part > 0.95 ? 1 : part > 0.7 ? 0.7 : 0.45;
  }
  // Where a spot is on the screen, 0 to 1 from the top left (for tests and labels)
  where(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2, (1 - v.y) / 2];
  }
  rebuild() {
    this.nightLight();
    this.renderer.shadowMap.needsUpdate = true;
  }
  dispose() {
    this.kids.forEach((k) => k && this.leave(k));
    this.ringShape.dispose();
    this.seeker.dispose();
    this.signsOf.forEach((s) => s && drop(s));
    [this.scene, this.signs].forEach((s) =>
      s.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
        if (o.isInstancedMesh) o.dispose();
        if (o.isLight) o.dispose?.();
      })
    );
    [this.glow, this.shade, this.around, this.flatShape].forEach((x) => x?.dispose());
    stop3D(this);
  }
}
// A flat stone with a round edge
function slab(rnd, moss) {
  const turn = rnd() * 6;
  const g = F.grid(28, 9, (u, v) => {
    const a = u * Math.PI * 2;
    const edge = 1 + 0.07 * Math.sin(a * 3 + turn) + 0.045 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 11);
    const [r, y] = v < 0.3 ? [0.3, v * 0.27] : v < 0.7 ? [0.3 - 0.045 * ((v - 0.3) / 0.4) ** 2, 0.081 + 0.03 * Math.sin(((v - 0.3) / 0.4) * 1.57)] : [0.255 * (1 - (v - 0.7) / 0.3), 0.111 + 0.004 * ((v - 0.7) / 0.3)];
    const [x, z] = [Math.cos(a) * r * edge, Math.sin(a) * r * edge];
    return [x, y + 0.006 * Math.sin(x * 21) * Math.cos(z * 17), z, x / 0.8 + 0.5, (z + y) / 0.8 + 0.5, moss * (0.45 + 0.4 * Math.sin(x * 14 + 1) * Math.sin(z * 12)), v < 0.3 ? 0.5 + v * 1.6 : 1];
  });
  return soften(g);
}
