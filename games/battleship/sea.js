// The ocean and the sky: both drawn by the graphics chip, with the same light, so the water
// reflects the sky it's under. The grid is painted right on the water.
import * as THREE from 'three';

export const MAX_BOARDS = 6;

// Colors are linear light, so they can be brighter than white near the sun.
export const SEAS = [
  { name: 'Clear day', zenith: [0.09, 0.25, 0.58], horizon: [0.62, 0.78, 0.9], sun: [0.55, 0.62, -0.75], sunColor: [1, 0.93, 0.8], glow: 0.7, deep: [0.003, 0.03, 0.065], shallow: [0.01, 0.1, 0.14], clouds: 0.75, cloud: [1.05, 1.07, 1.1], light: 3.4, hemi: [0xcfe4ff, 0x2a4a58, 1.5], grid: [0.5, 0.95, 1], exposure: 0.95, smoke: [1, 1, 1], sparkle: 1 },
  { name: 'Sunset', zenith: [0.06, 0.09, 0.27], horizon: [1, 0.42, 0.18], sun: [-0.42, 0.2, -0.9], sunColor: [1, 0.5, 0.2], glow: 1.4, deep: [0.008, 0.022, 0.055], shallow: [0.05, 0.075, 0.12], clouds: 0.9, cloud: [0.95, 0.42, 0.34], light: 3.6, hemi: [0xffc7a0, 0x2b3050, 1.35], grid: [1, 0.8, 0.5], exposure: 1, smoke: [0.85, 0.62, 0.55], sparkle: 0.9 },
  { name: 'Moonlight', zenith: [0.008, 0.015, 0.045], horizon: [0.05, 0.085, 0.16], sun: [0.35, 0.42, -0.85], sunColor: [0.62, 0.76, 1], glow: 0.35, deep: [0.002, 0.009, 0.022], shallow: [0.006, 0.03, 0.055], clouds: 0.65, cloud: [0.11, 0.15, 0.24], light: 2.2, hemi: [0xa4c0f0, 0x1b2942, 2.3], grid: [0.35, 0.9, 1], exposure: 1.6, night: true, smoke: [0.2, 0.25, 0.36], sparkle: 0.3 },
];

const SKY = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uSun, uSunColor;
  uniform float uGlow;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 4.2));
    float s = max(dot(d, uSun), 0.0);
    return c + uSunColor * uGlow * (pow(s, 6.0) * 0.16 + pow(s, 48.0) * 0.4);
  }`;

const skyUniforms = (s) => ({
  uZenith: { value: new THREE.Vector3(...s.zenith) },
  uHorizon: { value: new THREE.Vector3(...s.horizon) },
  uSun: { value: new THREE.Vector3(...s.sun).normalize() },
  uSunColor: { value: new THREE.Vector3(...s.sunColor) },
  uGlow: { value: s.glow },
});

export function makeSky(s) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { ...skyUniforms(s), uTime: { value: 0 }, uClouds: { value: s.clouds }, uCloud: { value: new THREE.Vector3(...s.cloud) }, uStars: { value: s.night ? 1 : 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime, uClouds, uStars;
      uniform vec3 uCloud;
      ${SKY}
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = max(dot(d, uSun), 0.0);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.16) * 1.1 + uTime * 0.004;
          float n = fbm(p + fbm(p * 1.7) * 0.6);
          float cover = smoothstep(0.62 - uClouds * 0.22, 0.86, n) * smoothstep(0.0, 0.1, d.y);
          vec3 lit = uCloud * (0.62 + 0.5 * smoothstep(0.85, 0.5, n)) + uSunColor * uGlow * pow(s, 10.0) * 0.5;
          vec2 q = floor(d.xz / (d.y + 0.4) * 190.0);
          c += uStars * step(0.9965, hash(q)) * hash(q + 3.0) * 0.8 * smoothstep(0.05, 0.4, d.y);
          c += uSunColor * smoothstep(0.99925, 0.9996, s) * (uStars > 0.5 ? 1.6 : 9.0) * (1.0 - cover * 0.7);
          c = mix(c, lit, cover * 0.85);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// A picture of ripples that repeats without a seam: the slope of many small waves added up.
let ripples = null;
export function rippleTexture() {
  if (ripples) return ripples;
  const N = 256;
  const waves = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const k = 1 + Math.floor(rnd() ** 1.6 * 15);
    const a = rnd() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * k);
    const ky = Math.round(Math.sin(a) * k);
    if (!kx && !ky) continue;
    waves.push([kx, ky, rnd() * 6.283, 1 / (kx * kx + ky * ky) ** 0.62]);
  }
  const data = new Uint8Array(N * N * 4);
  const f = (Math.PI * 2) / N;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let dx = 0;
      let dy = 0;
      let h = 0;
      for (const [kx, ky, ph, amp] of waves) {
        const t = (kx * x + ky * y) * f + ph;
        const c = Math.cos(t) * amp;
        dx += c * kx;
        dy += c * ky;
        h += Math.sin(t) * amp;
      }
      const o = (y * N + x) * 4;
      data[o] = Math.max(0, Math.min(255, 128 + dx * 26));
      data[o + 1] = Math.max(0, Math.min(255, 128 + dy * 26));
      data[o + 2] = Math.max(0, Math.min(255, 128 + h * 32));
      data[o + 3] = 255;
    }
  ripples = new THREE.DataTexture(data, N, N);
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.magFilter = THREE.LinearFilter;
  ripples.minFilter = THREE.LinearMipmapLinearFilter;
  ripples.generateMipmaps = true;
  ripples.anisotropy = 4;
  ripples.needsUpdate = true;
  return ripples;
}

// The long, slow swell. The same numbers move the ships, so they ride it.
export const swell = (x, z, t) => Math.sin(x * 0.21 + t * 0.9) * 0.05 + Math.sin(z * 0.27 - t * 0.7 + x * 0.09) * 0.05;

// boards: [{ x, z, half, n, color }]
export function makeWater(s, boards) {
  const pad = (list, fill) => Array.from({ length: MAX_BOARDS }, (_, i) => list[i] ?? fill());
  const uniforms = {
    ...skyUniforms(s),
    uTime: { value: 0 },
    uSparkle: { value: s.sparkle },
    uRipples: { value: rippleTexture() },
    uDeep: { value: new THREE.Vector3(...s.deep) },
    uShallow: { value: new THREE.Vector3(...s.shallow) },
    uGrid: { value: new THREE.Vector3(...s.grid) },
    uBoards: { value: pad(boards.map((b) => new THREE.Vector4(b.x, b.z, b.half, b.n)), () => new THREE.Vector4(0, 0, 0, 1)) },
    uColors: { value: pad(boards.map((b) => new THREE.Vector3(...new THREE.Color(b.color).toArray())), () => new THREE.Vector3()) },
    uBright: { value: pad(boards.map(() => 1), () => 0) },
    uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, // where an explosion lights up the water, and how much
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vPos;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        p.y += sin(p.x * 0.21 + uTime * 0.9) * 0.05 + sin(p.z * 0.27 - uTime * 0.7 + p.x * 0.09) * 0.05;
        vPos = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      uniform float uTime, uSparkle;
      uniform sampler2D uRipples;
      uniform vec3 uDeep, uShallow, uGrid;
      uniform vec4 uBoards[${MAX_BOARDS}];
      uniform vec3 uColors[${MAX_BOARDS}];
      uniform float uBright[${MAX_BOARDS}];
      uniform vec4 uFlash;
      ${SKY}
      void main() {
        vec3 view = cameraPosition - vPos;
        float dist = length(view);
        vec3 V = view / dist;
        vec2 p = vPos.xz;
        vec3 a = texture2D(uRipples, p * 0.021 + uTime * vec2(0.006, 0.004)).xyz - 0.5;
        vec3 b = texture2D(uRipples, p * 0.057 + uTime * vec2(-0.011, 0.009)).xyz - 0.5;
        vec3 c = texture2D(uRipples, p.yx * 0.16 + uTime * vec2(0.019, -0.015)).xyz - 0.5;
        vec3 f = texture2D(uRipples, p * 0.47 + uTime * vec2(-0.03, 0.037)).xyz - 0.5;
        float far = exp(-dist * 0.006);
        float near = exp(-dist * 0.018);
        vec2 slope = a.xy * 0.42 + b.xy * 0.46 + c.xy * 0.5 * far + f.xy * 0.42 * near;
        vec3 N = normalize(vec3(slope.x * 0.66, 1.0, slope.y * 0.66));
        float height = a.z * 0.45 + b.z * 0.6 + c.z * 0.55 + f.z * 0.4 * near;

        float facing = max(dot(N, V), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y) + 0.02;
        vec3 sky = skyColor(normalize(R));
        float sunUp = max(uSun.y, 0.15);
        vec3 body = mix(uDeep, uShallow, clamp(0.36 + height * 0.85, 0.0, 1.0)) * (0.75 + sunUp * 0.5);
        body += uShallow * pow(max(dot(-V, uSun) * 0.5 + 0.5, 0.0), 3.0) * 0.25;
        vec3 col = mix(body, sky, min(fresnel, 0.85));
        vec3 H = normalize(uSun + V);
        float glint = pow(max(dot(N, H), 0.0), 340.0) * 9.0 + pow(max(dot(N, H), 0.0), 40.0) * 0.16;

        float inside = 0.0;
        for (int i = 0; i < ${MAX_BOARDS}; i++) {
          vec4 bd = uBoards[i];
          if (bd.z <= 0.0) continue;
          vec2 q = p - bd.xy + slope * 0.1;
          vec2 e = abs(q) - bd.z;
          float edge = max(e.x, e.y);
          if (edge > 0.6) continue;
          float w = max(fwidth(q.x) + fwidth(q.y), 0.0001);
          float cell = 2.0 * bd.z / bd.w;
          vec2 g = abs(fract((q + bd.z) / cell - 0.5) - 0.5) * cell;
          float line = 1.0 - smoothstep(0.018, 0.018 + w * 0.9, min(g.x, g.y));
          float box = step(edge, 0.0);
          float rim = 1.0 - smoothstep(0.05, 0.05 + w * 1.2, abs(edge - 0.06));
          inside = max(inside, box);
          float bright = uBright[i];
          vec2 id = floor((q + bd.z) / cell);
          float check = mod(id.x + id.y, 2.0);
          col = mix(col, uDeep * 1.6 + uGrid * 0.012, box * 0.42);
          col += uGrid * box * check * 0.012 * bright;
          col = mix(col, uGrid * (0.45 + 0.25 * bright), line * box * (0.2 + 0.32 * bright));
          col = mix(col, uColors[i] * 1.15, rim * (0.35 + 0.65 * bright));
          float halo = exp(-max(edge, 0.0) * 5.0) * step(0.0, edge);
          col += uColors[i] * halo * 0.16 * bright;
        }
        // The sun's sparkle: strong near the horizon, faint looking down and over the grids, so marks stay clear.
        col += uSunColor * min(glint, 5.0) * uSparkle * (0.35 + uGlow * 0.4) * mix(0.9, 0.1, smoothstep(0.35, 0.8, V.y)) * (1.0 - inside * 0.65);
        if (uFlash.w > 0.001) {
          float d = length(p - uFlash.xy);
          col += vec3(1.0, 0.5, 0.18) * uFlash.w * exp(-d * 0.34) * (0.35 + max(height, 0.0));
        }
        // Melt into the sky at the horizon.
        col = mix(skyColor(normalize(vec3(-V.x, 0.015, -V.z))), col, exp(-pow(dist * 0.0036, 2.0)));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // Fine near the middle, coarse toward the horizon.
  const geo = new THREE.PlaneGeometry(2, 2, 110, 110);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const bend = (v) => Math.sign(v) * (Math.abs(v) * 70 + Math.abs(v) ** 5 * 800);
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, bend(pos.getX(i)), 0, bend(pos.getZ(i)));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}
