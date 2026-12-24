// Fire, smoke and spray: a few thousand soft puffs drawn in one go.
import * as THREE from 'three';
import painted from '../../shared/painted.js';

let puff = null;
export function puffTexture() {
  if (puff) return puff;
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const blob = (x, y, r, a) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(255,255,255,${a})`);
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, N, N);
  };
  blob(64, 64, 58, 0.5);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 6.283;
    const d = Math.random() * 26;
    blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + Math.random() * 18, 0.22);
  }
  return (puff = painted(cv));
}

export class Puffs {
  constructor(max) {
    this.max = max;
    this.n = 0;
    // position, speed, [life, age, size, growth], [r, g, b, alpha], [glow, drag, gravity, turn]
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.l = new Float32Array(max * 4);
    this.c = new Float32Array(max * 4);
    this.k = new Float32Array(max * 4);
    this.in = new Float32Array(max);
    this.show = new Float32Array(max * 4); // size, alpha, glow, turn: what the graphics chip gets
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aShow', new THREE.BufferAttribute(this.show, 4).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: puffTexture() }, uScale: { value: 400 }, uLight: { value: new THREE.Vector3(1, 1, 1) } },
      vertexShader: /* glsl */ `
        attribute vec4 aColor, aShow;
        uniform float uScale;
        uniform vec3 uLight;
        varying vec4 vColor;
        varying vec2 vShow;
        void main() {
          // Smoke and spray take the light of the sky; fire has its own.
          vColor = vec4(aColor.rgb * mix(uLight, vec3(1.0), aShow.z), aShow.y);
          vShow = aShow.zw;
          vec4 m = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * m;
          gl_PointSize = min(aShow.x * uScale / -m.z, 420.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec4 vColor;
        varying vec2 vShow;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float s = sin(vShow.y), c = cos(vShow.y);
          float a = texture2D(uMap, mat2(c, -s, s, c) * q * 0.96 + 0.5).a * vColor.a;
          gl_FragColor = vec4(vColor.rgb * a, a * (1.0 - vShow.x));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Points(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  add(x, y, z, vx, vy, vz, { life = 1, size = 1, grow = 0, color = [1, 1, 1], alpha = 1, glow = 0, drag = 0, gravity = 0, slow = 0 }) {
    // Full: replace the oldest-looking one.
    const i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.l.set([life, 0, size, grow], i * 4);
    this.c.set([color[0], color[1], color[2], alpha], i * 4);
    this.k.set([glow, drag, gravity, Math.random() * 6.28], i * 4);
    this.in[i] = slow ? 3.2 : 9; // how quickly it fades in (smoke comes after the fire)
  }

  update(dt) {
    const { p, v, l, c, k, show } = this;
    let i = 0;
    while (i < this.n) {
      const a = i * 3;
      const b = i * 4;
      l[b + 1] += dt;
      const t = l[b + 1] / l[b];
      if (t >= 1 || (k[b + 2] < 0 && p[a + 1] < -0.1)) {
        // Gone: the last one takes its place.
        const e = --this.n;
        p.copyWithin(a, e * 3, e * 3 + 3);
        v.copyWithin(a, e * 3, e * 3 + 3);
        l.copyWithin(b, e * 4, e * 4 + 4);
        c.copyWithin(b, e * 4, e * 4 + 4);
        k.copyWithin(b, e * 4, e * 4 + 4);
        this.in[i] = this.in[e];
        continue;
      }
      const slow = Math.exp(-k[b + 1] * dt);
      v[a] *= slow;
      v[a + 1] = v[a + 1] * slow + k[b + 2] * dt;
      v[a + 2] *= slow;
      p[a] += v[a] * dt;
      p[a + 1] += v[a + 1] * dt;
      p[a + 2] += v[a + 2] * dt;
      show[b] = l[b + 2] + l[b + 3] * Math.sqrt(t);
      show[b + 1] = c[b + 3] * Math.min(1, t * this.in[i]) * (1 - t) ** 1.2;
      show[b + 2] = k[b];
      show[b + 3] = k[b + 3] + t * 0.9;
      i++;
    }
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.n);
    if (this.n) for (const name of ['position', 'aColor', 'aShow']) g.attributes[name].needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
