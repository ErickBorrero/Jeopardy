// The sounds of Children of the Night. Every slot in config.json has a built-in sound too, so an empty one still works.
// The README lists every slot and when it plays.
import { tone } from '../../shared/sounds.js';
import { soundbox } from '../../shared/soundbox.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 2.4, type: 'sine', gain: 0.13, ...opts }));
const synth = {
  start: () => run([57, 60, 64], 0.25, { gain: 0.16 }),
  seekerTurn: () => run([52, 57], 0.2, { type: 'triangle' }),
  childrenTurn: () => run([76, 72, 79], 0.14, { gain: 0.09 }),
  roll: () => [0, 0.09, 0.2, 0.34].forEach((start) => tone({ freq: 240, start, dur: 0.05, type: 'square', gain: 0.07 })),
  step: () => tone({ freq: 150, dur: 0.12, type: 'sine', gain: 0.2, slideTo: 90 }),
  branch: () => [0, 0.05, 0.11].forEach((start) => tone({ freq: 700, start, dur: 0.04, type: 'square', gain: 0.08, slideTo: 180 })),
  rustle: () => tone({ freq: 2400, dur: 0.07, type: 'triangle', gain: 0.02, slideTo: 1500 }),
  fork: () => run([72, 76], 0.12),
  freeze: () => run([88, 83, 79, 76], 0.1, { gain: 0.12 }),
  wake: () => run([72, 76, 79, 84], 0.1),
  thaw: () => run([60, 67, 72, 79], 0.13, { type: 'triangle', gain: 0.12 }),
  ping: () => [0, 0.32].forEach((start) => tone({ freq: 330, start, dur: 0.5, type: 'sine', gain: 0.16, slideTo: 262 })), // an owl
  catch: () => run([84, 88, 91], 0.08, { gain: 0.12 }),
  allCaught: () => run([72, 76, 79, 84, 88, 91], 0.11, { gain: 0.14 }),
  fly: () => tone({ freq: 260, dur: 0.6, type: 'triangle', gain: 0.12, slideTo: 720 }),
  dive: () => tone({ freq: 620, dur: 0.35, type: 'sine', gain: 0.16, slideTo: 130 }),
  leap: () => [0, 0.07, 0.16].forEach((start, i) => tone({ freq: 300 + i * 160, start, dur: 0.3, type: 'sine', gain: 0.13, slideTo: 900 - i * 200 })),
  meet: () => run([79, 79], 0.15, { gain: 0.09 }),
  pick: () => tone({ midi: 84, dur: 0.08, type: 'sine', gain: 0.1 }),
  hurry: () => tone({ freq: 900, dur: 0.06, type: 'triangle', gain: 0.12 }),
  childrenWin: () => run([60, 64, 67, 72, 76, 79], 0.14, { gain: 0.15 }),
  seekerWins: () => run([64, 60, 57, 52], 0.24, { type: 'triangle' }),
};
// An iPhone on silent only lets an <audio> be heard, so the music but not the small sounds. Unless the page says that it
// plays sound on purpose (iOS 17).
if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'playback';
// While the Seeker walks, the music stays back, so every step can be heard.
const STAY = config.lantern.step + 300;
const box = soundbox(config, synth, { over: { childrenWin: 800, seekerWins: 800, step: STAY, branch: STAY } });
export const { loop, volumeOf, wakeSound } = box;

// The Seeker's steps are thuds. After a few of them, never the same number for long, a branch breaks under its foot.
export function footsteps([least, most], random = Math.random) {
  const some = () => least + Math.floor(random() * (most - least + 1));
  let thuds = some();
  return () => {
    if (thuds > 0) {
      thuds -= 1;
      return 'step';
    }
    thuds = some();
    return 'branch';
  };
}
const nextStep = footsteps(config.lantern.branch);
export const play = (name, opt) => box.play(name === 'step' ? nextStep() : name, opt);
