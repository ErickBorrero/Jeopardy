// How sharp to draw a 3D game. It starts as sharp as the screen, on the TV at most Full HD: a 4K TV would be four times
// the work, and from the couch it looks the same. When the computer or phone can't keep up, the picture gets a little
// softer within a second or two instead of stuttering.
const TV_MOST = 1920 * 1080; // pixels
const TV_LEAST = 960 * 540;
const LEAST = 0.75; // pixels for each point of the screen, on a phone or a small window
const GOOD = 1 / 45; // seconds. A picture that takes longer is too slow,
const AIM = 1 / 50; // and then it goes for this.

// What this page has found out so far. The Labyrinth makes a new stage for every round, which carries on from here.
const known = {
  part: 1, // how much of the full sharpness the last stage could handle
  pace: GOOD, // it doesn't get quicker than this, however soft: a TV cable or a battery saver can stop at 30 a second
  picture: null, // for the 📱 panel
};
// { rate (pictures a second), width, height, card, at }, or null when nothing was drawn in the last few seconds.
export const lastPicture = () => (known.picture && Date.now() - known.picture.at < 5000 ? known.picture : null);

export class Sharpness {
  // renderer: three.js's, or something with the same setPixelRatio() and setSize().
  // most: pixels for each point of the screen, at most.
  constructor(renderer, { phone = false, most }) {
    Object.assign(this, { renderer, phone, most });
    // A step sharper than last time, in case the computer was only busy for a moment.
    this.part = Math.min(1, known.part * 1.2);
    this.card = phone ? null : cardName(renderer);
  }

  // Call this first, and again when the canvas gets another size (in points).
  fit(w, h) {
    const full = Math.min(window.devicePixelRatio || 1, this.most, this.phone ? Infinity : Math.sqrt(TV_MOST / (w * h)));
    const least = this.phone ? LEAST : Math.min(LEAST, Math.sqrt(TV_LEAST / (w * h)));
    Object.assign(this, { w, h, full, floor: least / full });
    this.best = null; // the sharpest picture that was as quick as it gets
    this.spent = false; // as soft as it may get, and still too slow
    this.use(this.part);
  }

  use(part) {
    this.part = known.part = Math.max(this.floor, part);
    this.renderer.setPixelRatio(this.full * this.part);
    this.renderer.setSize(this.w, this.h, false);
    this.warmUp();
  }

  // The first pictures at a new size, or of a new place, take longer. They don't count.
  warmUp() {
    this.skip = { pictures: 3, time: 0.3 };
    this.times = [];
  }

  // Call this for every picture, with the seconds since the one before.
  keepUp(dt) {
    // A whole second or more: the page was in the background, which says nothing about this computer.
    if (!this.w || !(dt > 0 && dt < 1)) return;
    if (this.skip.pictures > 0 || this.skip.time > 0) {
      this.skip.pictures -= 1;
      this.skip.time -= dt;
      return;
    }
    this.times.push(dt);
    const n = this.times.length;
    const time = this.times.reduce((a, b) => a + b);
    if (time < 0.6 || n < 8) return;
    const ratio = this.full * this.part;
    known.picture = { rate: Math.round(n / time), width: Math.round(this.w * ratio), height: Math.round(this.h * ratio), card: this.card, at: Date.now() };
    // A hiccup now and then has nothing to do with sharpness, so the slowest few don't count.
    const usual = this.times.sort((a, b) => a - b).slice(0, Math.ceil((n * 5) / 6));
    this.times = [];
    this.judge(usual.reduce((a, b) => a + b) / usual.length);
  }

  // took: how long a picture takes now, in seconds.
  judge(took) {
    if (took <= known.pace) this.best = null;
    if (took <= known.pace || this.spent) return;
    if (!this.best || took < this.best.took * 0.85) this.best = { part: this.part, took, tries: 0 };
    else this.best.tries += 1;
    if (this.part > this.floor && this.best.tries < 2) {
      this.use(this.part * Math.min(0.9, Math.max(0.5, Math.sqrt(AIM / took))));
    } else if (this.best.part > this.part) {
      // Softer isn't quicker, so it's something else. Make it sharp again, and live with this pace.
      known.pace = took * 1.25;
      this.use(this.best.part);
    } else this.spent = true;
  }
}

// The graphics chip that does the drawing, like "Intel(R) Iris(R) Xe Graphics". Laptops often have two.
function cardName(renderer) {
  try {
    const gl = renderer.getContext();
    const all = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
    return (all.match(/^ANGLE \([^,]*, (.+?)(?: \(0x| Direct3D| Vulkan| OpenGL|,|\)$)/)?.[1] ?? all).slice(0, 60);
  } catch {
    return null; // the browser doesn't tell
  }
}
