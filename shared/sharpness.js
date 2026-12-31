// How sharp to draw a 3D game. It starts as sharp as the screen, on the TV at most Full HD: a 4K TV would be four times
// the work, and from the couch it looks the same. When the computer or phone can't keep up, the picture gets a little
// softer within a second or two instead of stuttering.
const TV_MOST = 1920 * 1080; // pixels
const TV_LEAST = 960 * 540;
const LEAST = 0.75; // pixels for each point of the screen, on a phone or a small window
const RATE = 50; // pictures a second that it goes for. Under nine tenths of that is too slow.

// What this page has found out so far. The Labyrinth makes a new stage for every round, which carries on from here.
const known = {
  part: 1, // how much of the full sharpness the last stage could handle
  pace: 0, // seconds. It doesn't get quicker than this, however soft: a TV cable or a battery saver can stop at 30 a second
  picture: null, // for the 📱 panel
};
// { rate (pictures a second), width, height, at }, or null when nothing was drawn in the last few seconds.
export const lastPicture = () => (known.picture && Date.now() - known.picture.at < 5000 ? known.picture : null);

export class Sharpness {
  // renderer: three.js's, or something with the same setPixelRatio() and setSize().
  // most: pixels for each point of the screen, at most. soft: how much softer than usual it may get, 1 is as usual. rate: how many pictures a second this game goes for.
  constructor(renderer, { phone = false, most, rate = RATE, soft = 1 }) {
    Object.assign(this, { renderer, phone, most, rate, soft });
    // A step sharper than last time, in case the computer was only busy for a moment.
    this.part = Math.min(1, known.part * 1.2);
  }

  // Call this first, and again when the canvas gets another size (in points).
  fit(w, h) {
    const full = Math.min(window.devicePixelRatio || 1, this.most, this.phone ? Infinity : Math.sqrt(TV_MOST / (w * h)));
    const least = this.phone ? LEAST : Math.min(LEAST, Math.sqrt(TV_LEAST / (w * h)));
    Object.assign(this, { w, h, full, floor: (least * this.soft) / full });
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
    known.picture = { rate: Math.round(n / time), width: Math.round(this.w * ratio), height: Math.round(this.h * ratio), at: Date.now() };
    // A hiccup now and then has nothing to do with sharpness, so the slowest few don't count.
    const usual = this.times.sort((a, b) => a - b).slice(0, Math.ceil((n * 5) / 6));
    this.times = [];
    this.judge(usual.reduce((a, b) => a + b) / usual.length);
  }

  // took: how long a picture takes now, in seconds.
  judge(took) {
    const enough = took <= Math.max(known.pace, 1 / (this.rate * 0.9));
    if (enough) this.best = null;
    if (enough || this.spent) return;
    if (!this.best || took < this.best.took * 0.85) this.best = { part: this.part, took, tries: 0 };
    else this.best.tries += 1;
    if (this.part > this.floor && this.best.tries < 2) {
      this.use(this.part * Math.min(0.9, Math.max(0.5, Math.sqrt(1 / this.rate / took))));
    } else if (this.best.part > this.part) {
      // Softer isn't quicker, so it's something else. Make it sharp again, and live with this pace.
      known.pace = took * 1.25;
      this.use(this.best.part);
    } else this.spent = true;
  }
}
