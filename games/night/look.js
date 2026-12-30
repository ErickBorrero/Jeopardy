// The look of an old game console, and the surfaces of the forest. Everything is drawn small, in few colors, and blown up:
// big pixels, corners that wobble, and the lines of an old TV. That's also why it runs on any phone.
import * as THREE from 'three';
import painted from '../../shared/painted.js';

export const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function pixels(t) {
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t;
}
export function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return pixels(painted(c));
}
export const speckle = (colors, rnd) => (g, w, h) => {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      g.fillStyle = colors[(rnd() * colors.length) | 0];
      g.fillRect(x, y, 1, 1);
    }
};
// A soft round glow
export const glowTexture = () => {
  const t = paint(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let k = 0; k <= 10; k++) r.addColorStop(k / 10, `rgba(255,255,255,${((1 - k / 10) ** 3).toFixed(3)})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  t.magFilter = THREE.LinearFilter;
  return t;
};

// Corners jump from one big pixel to the next, and surfaces slide a little, like on the first PlayStation.
export function wobbly(material, grain) {
  material.onBeforeCompile = (q) => {
    q.uniforms.grain = grain;
    const uv = Boolean(material.map);
    q.vertexShader = `uniform vec2 grain;\nvarying float vAff;\n${q.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec2 snap = grain * 0.5;
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snap + 0.5) / snap * gl_Position.w;
      vAff = gl_Position.w;
      ${uv ? 'vMapUv *= vAff;' : ''}`
    )}`;
    q.fragmentShader = `varying float vAff;\n${q.fragmentShader.replace('#include <map_fragment>', uv ? 'vec4 seen = texture2D(map, vMapUv / vAff); diffuseColor *= seen;' : '')}`;
  };
  material.customProgramCacheKey = () => `wobbly${Boolean(material.map)}`;
  return material;
}

// Draws a scene small, and then blows it up over the whole canvas. lines: how many pixels high the small picture is.
export class OldTV {
  constructor(renderer) {
    this.renderer = renderer;
    this.grain = { value: new THREE.Vector2(1, 1) };
    this.small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.glass = new THREE.ShaderMaterial({
      uniforms: { t: { value: this.small.texture }, grain: this.grain },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D t; uniform vec2 grain; varying vec2 u;
        float b2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
        void main() {
          gl_FragColor = vec4(texture2D(t, u).rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec2 q = u * grain;
          float d = b2(q * 0.25) * 0.0625 + b2(q * 0.5) * 0.25 + b2(q) - 0.5;
          gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + d * 0.9 + 0.5) / 31.0;
          gl_FragColor.rgb *= 1.04 - 0.1 * (0.5 + 0.5 * cos(fract(q.y) * 6.2832));
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.glass);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
  }
  fit(w, h, lines) {
    this.small.setSize(Math.round((lines * w) / h), Math.round(lines));
    this.grain.value.set(this.small.width, this.small.height);
  }
  // signs: a scene that goes on top in full sharpness, for what has to be read
  draw(scene, camera, signs) {
    const { renderer } = this;
    renderer.setRenderTarget(this.small);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, camera);
    if (!signs) return;
    renderer.autoClear = false;
    renderer.render(signs, camera);
    renderer.autoClear = true;
  }
  dispose() {
    this.small.dispose();
    this.glass.dispose();
    this.quad.geometry.dispose();
  }
}
