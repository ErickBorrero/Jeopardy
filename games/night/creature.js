// How the children and the Seeker walk, breathe, fly and freeze. They stand on 0, look toward +z, and are about 2 high.
import * as THREE from 'three';

// What every figure can do, however it's built: its necklace, and walking, breathing, flying and freezing.
export class Figure {
  constructor(who, glow) {
    Object.assign(this, { who, glow, walk: Math.random() * 6, pace: 1, speed: 0, aloft: 0, glide: 0, t: Math.random() * 9, frozen: false, meshes: [] });
    this.group = new THREE.Group();
  }
  // In the player's color, on this joint
  necklace(color, gem) {
    this.gem = gem;
    this.stone = new THREE.MeshBasicMaterial({ color });
    this.gem.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1).scale(0.85, 1.2, 0.7), this.stone));
    this.halo = new THREE.SpriteMaterial({ map: this.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false });
    const halo = new THREE.Sprite(this.halo);
    halo.scale.setScalar(0.62);
    halo.position.z = 0.08;
    this.gem.add(halo);
    // And a bit of that glow around them, so they can be told apart from behind too
    this.aura = new THREE.SpriteMaterial({ map: this.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.12, fog: false });
    const aura = new THREE.Sprite(this.aura);
    aura.scale.setScalar(2.6);
    aura.position.y = 0.85;
    this.group.add(aura);
  }
  setFrozen(on) {
    this.frozen = on;
    this.ice.value = on ? 1 : 0; // skin.js
  }
  // moving: how fast they go, 0 to 1. air: flying
  tick(dt, moving, air = false) {
    this.t += dt;
    // In the air nobody walks: the legs hang still, trailing a little, and while it goes somewhere it bobs up and down.
    const soft = 1 - Math.exp(-9 * dt);
    this.aloft += ((air ? 1 : 0) - this.aloft) * soft;
    this.glide += ((air ? moving : 0) - this.glide) * soft;
    // (pace: how fast its legs go. The Seeker's are 0: world.js moves them, one stride from stone to stone.)
    if (!this.frozen) this.speed += ((air ? 0 : moving) - this.speed) * soft;
    else this.speed = 0;
    if (this.frozen) return;
    this.walk += dt * this.speed * 9.5 * this.pace;
    const [k, s, t] = [this.speed, Math.sin(this.walk), this.t];
    this.hip.position.y = Math.abs(Math.cos(this.walk)) * 0.045 * k - 0.02 * k + Math.sin(t * 6.5) * 0.1 * this.glide;
    this.hip.rotation.set(0, s * 0.1 * k, s * 0.055 * k);
    this.torso.rotation.x = air ? 0.5 : 0.09 * k;
    this.torso.scale.y = 1 + Math.sin(t * 2) * 0.008;
    this.head.rotation.set(-0.05 * k + Math.sin(this.walk * 2) * 0.025 * k, (1 - k) * Math.sin(t * 0.6) * 0.14 - s * 0.08 * k, -s * 0.05 * k);
    for (const b of this.limbs) {
      const w = s * b.s;
      b.leg.rotation.x = -w * 0.62 * k + 0.3 * this.aloft;
      b.shin.rotation.x = Math.max(0, -Math.cos(this.walk) * b.s) * 0.75 * k + 0.05 * k + 0.3 * this.aloft;
      b.foot.rotation.x = -(b.leg.rotation.x + b.shin.rotation.x) * 0.6;
      b.arm.rotation.x = w * 0.5 * k + Math.sin(t * 1.7) * 0.02;
      b.arm.rotation.z = air ? (1.35 + Math.sin(t * 26) * 0.3) * b.s : 0.2 * b.s;
      b.fore.rotation.x = -0.18 - 0.3 * k - Math.max(0, -w) * 0.25 * k;
    }
    if (this.gem) this.gem.rotation.set(Math.sin(this.walk * 2) * 0.14 * k, 0, s * 0.1 * k);
    if (this.halo) this.halo.opacity = 0.75 + Math.sin(t * 2.3) * 0.12;
    this.wing.rotation.set(0.05 + 0.2 * k + Math.sin(this.walk * 2 - 1) * 0.04 * k + Math.sin(t * 1.6) * 0.015 + (air ? 0.7 : 0), 0, Math.sin(this.walk - 1) * 0.05 * k);
    if (this.tail) this.tail.rotation.set(0, Math.sin(t * 1.3) * 0.25 + s * 0.2 * k, 0);
  }
  dispose() {
    this.group.removeFromParent();
    this.meshes.forEach((m) => (m.geometry.dispose(), m.material.dispose()));
    [this.stone, this.halo, this.aura].forEach((m) => m?.dispose());
  }
}
