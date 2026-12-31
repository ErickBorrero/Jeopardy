// What the figures wear, and how their pieces become one mesh that bends at its joints.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { soften } from './shapes.js';

export const load = (url, repeat = false) => {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
// [how rough, how much like metal, how deep the picture's cracks are, a color of its own: 1 bronze, 2 cord]
const FEEL = {
  fur: [0.85, 0, 0.2, 0], skin: [0.72, 0, 1, 0], bark: [0.95, 0, 1.6, 0], cloth: [0.96, 0, 1, 0], mask: [0.5, 0, 1.2, 0], horn: [0.7, 0, 1, 0],
  wet: [0.3, 0, 0.8, 0], rock: [0.88, 0, 1.6, 0], bone: [0.55, 0, 1, 0], metal: [0.42, 0.85, 0, 1], cord: [0.9, 0, 0, 2],
};
const ICE = `
  if (ice > 0.5) {
    float pale = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
    diffuseColor.rgb = mix(vec3(0.10, 0.22, 0.34), vec3(0.72, 0.9, 1.0), smoothstep(0.0, 0.42, pale));
  }`;
// glow: 1 what's teal shines (the fox's eyes), 2 what's like embers (the stone child)
function body(map, glow, ice) {
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.4, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (q) => {
    q.uniforms.ice = ice;
    q.vertexShader = `attribute vec4 feel; varying vec4 vFeel;\n${q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeel = feel;')}`;
    q.fragmentShader = `uniform float ice; varying vec4 vFeel;\n${q.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 seen = diffuseColor.rgb;
        if (vFeel.w > 1.5) diffuseColor = vec4(0.15, 0.07, 0.033, 1.0);
        else if (vFeel.w > 0.5) diffuseColor = vec4(0.4, 0.19, 0.075, 1.0);
        ${ICE}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFeel.x, 0.22, ice);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFeel.y * (1.0 - ice);')
      .replace('#include <normal_fragment_maps>', '#ifdef USE_BUMPMAP\n normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd() * vFeel.z, faceDirection);\n#endif')
      .replace('#include <emissivemap_fragment>', `
        ${glow === 1 ? 'float shine = smoothstep(0.10, 0.28, min(seen.g, seen.b) - seen.r); totalEmissiveRadiance += seen * shine * 1.6 * (1.0 - ice);' : ''}
        ${glow === 2 ? 'float shine = smoothstep(0.55, 0.9, seen.r) * smoothstep(0.35, 0.12, seen.b / max(seen.r, 0.01)) * step(0.17, seen.g); totalEmissiveRadiance += seen * shine * 2.6 * (1.0 - ice);' : ''}
        totalEmissiveRadiance += vec3(0.02, 0.055, 0.1) * ice;`)}`;
  };
  m.customProgramCacheKey = () => `body${glow}`;
  return m;
}
function hairs(map, ice, layers) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, alphaToCoverage: true });
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, { ice, layers });
    q.vertexShader = `uniform float layers; attribute float fur; attribute vec3 lie; attribute vec2 strand; varying vec2 vS; varying float vH;\n${q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = (float(gl_InstanceID) + 1.0) / layers;
      vS = strand;
      transformed += normal * fur * vH * (1.0 - 0.35 * vH) + (lie * 0.75 + vec3(0.0, -0.25, 0.0)) * fur * vH * vH;`)}`;
    q.fragmentShader = `uniform float ice; varying vec2 vS; varying float vH;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      ${q.fragmentShader.replace('#include <map_fragment>', `
        diffuseColor.rgb *= texture2D(map, vMapUv, 1.6).rgb;
        float lock = soft(vS * vec2(34.0, 13.0));
        vec2 s = vS * vec2(170.0, 100.0);
        vec2 id = floor(s);
        float one = h2(id);
        float tall = (0.6 + 0.4 * one) * (0.5 + 0.7 * lock);
        vec2 off = fract(s) - 0.5 - (vec2(h2(id + 7.1), h2(id + 3.7)) - 0.5) * 0.45;
        float room = 0.78 * sqrt(max(0.0, 1.0 - vH / max(tall, 0.01)));
        float a = smoothstep(room + 0.12, room - 0.12, length(off)) * step(vH, tall);
        // Too far away for single hairs: a soft edge instead
        a = mix(a, smoothstep(1.15, 0.2, vH / (0.55 + 0.6 * lock)), smoothstep(0.35, 0.9, max(length(dFdx(s)), length(dFdy(s)))));
        if (a < 0.1) discard;
        diffuseColor.a = a;
        diffuseColor.rgb *= mix(0.55, 1.45, vH) * (0.82 + 0.36 * one) * (0.82 + 0.36 * lock);
        ${ICE}`)}`;
  };
  m.customProgramCacheKey = () => 'hairs';
  return m;
}
const maps = {};
// Every joint of the figure has its pieces in joint.geos[kind]. They all become one mesh, and the hair another one.
export function dress(figure, who, { glow = 0 } = {}) {
  const { group } = figure;
  const map = (maps[who] ??= load(`/night/${who}-sheet.webp`));
  const ice = (figure.ice = { value: 0 });
  group.updateMatrixWorld(true);
  const joints = [];
  group.traverse((j) => j.geos && joints.push(j));
  const [all, hair] = [[], []];
  joints.forEach((j, at) => {
    for (const [kind, geos] of Object.entries(j.geos)) {
      const g = soften(mergeGeometries(geos));
      const n = g.attributes.position.count;
      const [bone, much, feel] = [new Uint16Array(n * 4), new Float32Array(n * 4), new Float32Array(n * 4)];
      for (let i = 0; i < n; i++) {
        bone[i * 4] = at;
        much[i * 4] = 1;
        feel.set(FEEL[kind], i * 4);
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(much, 4));
      // Only where it's long enough to see
      const long = g.attributes.fur;
      const ix = Array.from(g.index.array);
      const kept = [];
      for (let i = 0; i < ix.length; i += 3) if (Math.max(long.getX(ix[i]), long.getX(ix[i + 1]), long.getX(ix[i + 2])) > 0.01) kept.push(ix[i], ix[i + 1], ix[i + 2]);
      if (kept.length) {
        const h = g.clone();
        h.setIndex(kept);
        hair.push(h);
      }
      g.setAttribute('feel', new THREE.BufferAttribute(feel, 4));
      ['fur', 'lie', 'strand'].forEach((k) => g.deleteAttribute(k));
      all.push(g);
    }
  });
  const skeleton = new THREE.Skeleton(joints);
  const put = (geo, mat) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.bind(skeleton, new THREE.Matrix4());
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    group.add(m);
    figure.meshes.push(m);
    return m;
  };
  put(mergeGeometries(all), body(map, glow, ice)).receiveShadow = true;
  if (hair.length) {
    const one = mergeGeometries(hair);
    const many = new THREE.InstancedBufferGeometry();
    many.setIndex(one.index);
    Object.entries(one.attributes).forEach(([k, a]) => many.setAttribute(k, a));
    const layers = { value: 12 };
    many.instanceCount = 12;
    figure.hair = put(many, hairs(map, ice, layers));
    // How many layers: fewer from far away
    figure.setHair = (n) => {
      if (n === layers.value) return;
      figure.hair.visible = n > 0;
      layers.value = many.instanceCount = Math.max(1, n);
    };
  }
}
