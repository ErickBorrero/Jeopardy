// The TV was very laggy on the game night of 2026-12-24: 8 phones, somebody else's Wi-Fi. Everybody walks evenly on the
// TV now, also when their messages come in unevenly, and the 📱 panel tells whose phone is slow, or that it's the
// computer. (sharpness.test.js and no-3d.test.jsx check that a 3D picture isn't too much work for it.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeAll, phone, phonesOn, show, startRound, until } from './play.jsx';
import { lines } from './fake-peer.js';
import LabyrinthApp from '../games/labyrinth/LabyrinthApp.jsx';
import MillionaireApp from '../games/millionaire/MillionaireApp.jsx';
import WallflowersApp from '../games/wallflowers/WallflowersApp.jsx';
import PropHuntApp from '../games/prophunt/PropHuntApp.jsx';
import { Walker } from '../games/labyrinth/walker.js';
import * as Wallflowers from '../games/wallflowers/actor.js';
import * as PropHunt from '../games/prophunt/actor.js';
import { Trail, glide } from '../shared/hideseek/moves.js';
import { Cushion, Trips } from '../shared/phones/smooth.js';
import Connections from '../shared/components/Connections.jsx';

const FRAME = 1000 / 60;

describe('walking on the TV, with messages that come in unevenly', () => {
  // How late every message is, in ms: mostly quick, and now and then stuck for a moment, like on a busy Wi-Fi.
  // They can't pass each other.
  const LATE = [4, 9, 6, 190, 90, 12, 5, 30, 8, 14, 160, 60, 7, 11, 45, 6, 210, 110, 10, 9];
  const send = (count, every) => {
    let last = 0;
    return Array.from({ length: count }, (_, i) => {
      const sent = 1000 + i * every;
      last = Math.max(last, sent + 5 + LATE[i % LATE.length]);
      return { i, sent, came: last };
    });
  };

  it('Labyrinth: nobody stops halfway', () => {
    const trips = new Trips();
    const cushion = new Cushion();
    const walker = new Walker({ x: 0, y: 0, d: 2 });
    const steps = send(60, 380); // a step takes 360 ms
    let still = 0;
    let stops = 0;
    let before = 0;
    for (let now = 1000; now < 1000 + 60 * 380; now += FRAME) {
      while (steps[0]?.came <= now) {
        const { i, sent, came } = steps.shift();
        walker.go({ x: 0, y: i + 1, d: 2 }, cushion.hold(trips.late(sent + 7000000, came), came) / 1000);
      }
      walker.update(FRAME / 1000);
      // Slower than a third of a normal walk for more than 3 pictures. (The first time that messages get stuck, it can't know.)
      still = walker.cz - before < 0.0155 ? still + 1 : 0;
      if (still === 4 && now > 6000) stops += 1;
      before = walker.cz;
    }
    expect(walker.cz).toBeGreaterThan(50);
    expect(stops).toBe(0);
  });

  it('Wallflowers and Prop Hunt: everybody goes at the pace they really went', () => {
    const trips = new Trips();
    const trail = new Trail();
    const spots = send(300, 100);
    let drawn = null;
    const pace = [];
    for (let now = 1000; now < 1000 + 300 * 100; now += FRAME) {
      while (spots[0]?.came <= now) {
        const { sent, came } = spots.shift();
        trail.add({ x: sent * 0.003, y: 0, z: 0, yaw: sent * 0.001, pitch: 0, pose: 'stand', roll: 0, mv: 1, fix: 3 }, trips.late(sent - 90000, came), came);
      }
      const at = trail.show(3, now);
      if (!at) continue;
      const was = drawn && { ...drawn };
      drawn = glide(drawn, at, FRAME / 1000, 30);
      if (was && now > 4000) pace.push((drawn.x - was.x) / (FRAME * 0.003));
    }
    pace.sort((a, b) => a - b);
    expect(pace.length).toBeGreaterThan(1000);
    expect(pace[0]).toBeGreaterThan(0.6);
    expect(pace.at(-1)).toBeLessThan(1.6);
  });

  it('Wallflowers and Prop Hunt: standing still, starting again, and being moved by the TV', () => {
    const trail = new Trail();
    const spot = (x, fix = 0) => ({ x, y: 0, z: 0, yaw: 0, pitch: 0, pose: 'stand', roll: 0, mv: 1, fix });
    trail.add(spot(1), 0, 1000);
    expect(trail.show(0, 1100).x).toBe(1);
    // Nothing came in for 3 seconds, because they stood still. They don't slide there in the meantime.
    trail.add(spot(1.3), 0, 4000);
    expect(trail.show(0, 4001).x).toBe(1);
    const halfway = trail.show(0, 4090).x;
    expect(halfway).toBeGreaterThan(1.1);
    expect(halfway).toBeLessThan(1.3);
    expect(trail.show(0, 4300).x).toBe(1.3);
    // A new round: the old way doesn't count, and there's no sliding from there to the new place.
    expect(trail.show(1, 4400)).toBe(null);
    trail.add(spot(9, 1), 0, 4500);
    expect(trail.show(1, 4501).x).toBe(9);
  });

  it('a phone’s clock doesn’t have to be right, or stay the same', () => {
    const trips = new Trips();
    const FAST = 3600000;
    expect(trips.late(1000 + FAST, 1010)).toBe(0);
    expect(trips.late(2000 + FAST, 2150)).toBe(140);
    expect(trips.late(3000 + FAST, 3010)).toBe(0);
    // It's set back by 5 seconds. For a while everything looks late, and then it's fine again.
    const late = Array.from({ length: 40 }, (_, i) => trips.late(4000 + i * 1000 + FAST - 5000, 4010 + i * 1000));
    expect(late[0]).toBe(5000);
    expect(late.at(-1)).toBe(0);
    expect(new Cushion().hold(5000, 1)).toBe(0); // shown at once
    expect(trips.late(undefined)).toBe(0); // a phone that still has the old page open
  });
});

describe('on the TV', () => {
  let now;
  beforeEach(async () => {
    const real = Date.now;
    now = { ahead: 0 };
    vi.spyOn(Date, 'now').mockImplementation(() => real() + now.ahead);
    await phonesOn();
  });
  afterEach(async () => {
    await closeAll();
    vi.restoreAllMocks();
  });
  const heard = (line, type) => line.log.findLast((m) => m.type === type);

  it('Labyrinth holds a quick message back, and shows a late one at once', async () => {
    const go = vi.spyOn(Walker.prototype, 'go');
    const tv = show(<LabyrinthApp />);
    await phone('Riley');
    await tv.tap('Next: how to play');
    await tv.tap('Start round 1');
    const line = lines[0];
    const { extra } = await until('the maze on the phone', () => (heard(line, 'state')?.extra?.maze ? heard(line, 'state') : null));
    const at = await until('where everybody is', () => heard(line, 'live')?.data.p[0]);
    now.ahead = 6500; // the countdown is over
    await until('the race', () => heard(line, 'state').extra.phase === 'race');
    const turn = async (k, late) => {
      go.mockClear();
      line.send({ type: 'player', action: 'move', arg: { x: at[0], y: at[1], d: (at[2] + k) % 4, r: extra.rid }, at: Date.now() - late });
      await until('the turn on the TV', () => go.mock.calls.length);
      return go.mock.lastCall[1];
    };
    await turn(1, 0);
    expect(await turn(2, 0)).toBeGreaterThan(0.01);
    expect(await turn(3, 250)).toBeLessThan(0.05);
    expect(await turn(4, 0), 'after a late one it waits longer').toBeGreaterThan(0.2);
  });

  it.each([
    ['Wallflowers', WallflowersApp, Wallflowers],
    ['Prop Hunt', PropHuntApp, PropHunt],
  ])('%s follows everybody’s trail', async (_, App, { pack, unpack }) => {
    const add = vi.spyOn(Trail.prototype, 'add');
    const tv = show(<App />);
    await phone('Riley');
    await phone('Ana');
    await tv.tap('Next: how to play');
    await startRound(tv, 'Start round 1');
    const line = lines[0];
    const { extra, you } = await until('the round on the phone', () => (heard(line, 'state')?.extra?.phase === 'hide' && heard(line, 'state').you != null ? heard(line, 'state') : null));
    const me = await until('my place', () => {
      const p = line.log.findLast((m) => m.type === 'live' && m.data.k === 'at')?.data.p[you];
      return p && unpack(p);
    });
    const say = (late) => line.send({ type: 'player', action: 'at', arg: { r: extra.rid, p: pack({ ...me, x: me.x + 0.1, mv: 1 }) }, at: Date.now() - late });
    say(0);
    say(120);
    await until('both on the TV', () => add.mock.calls.length >= 2);
    expect(add.mock.calls[0][0].x).toBeCloseTo(me.x + 0.1);
    expect(add.mock.lastCall[1]).toBeGreaterThan(100);
  });

  it('the 📱 panel tells whose phone is slow', async () => {
    const tv = show(<LabyrinthApp />);
    await phone('Riley');
    await phone('Ana');
    // What a browser tells about a connection.
    const stats = (seconds, mine, theirs) => ({
      getStats: async () =>
        new Map([
          ['T', { id: 'T', type: 'transport', selectedCandidatePairId: 'P' }],
          ['O', { id: 'O', type: 'candidate-pair', state: 'succeeded', nominated: false, currentRoundTripTime: 9, localCandidateId: 'M', remoteCandidateId: 'Y' }],
          ['P', { id: 'P', type: 'candidate-pair', state: 'succeeded', nominated: true, currentRoundTripTime: seconds, localCandidateId: 'M', remoteCandidateId: 'Y' }],
          ['M', { id: 'M', type: 'local-candidate', candidateType: mine }],
          ['Y', { id: 'Y', type: 'remote-candidate', candidateType: theirs }],
        ]),
    });
    lines[0].other.peerConnection = stats(0.009, 'host', 'prflx');
    lines[1].other.peerConnection = stats(0.34, 'relay', 'host');
    await tv.tap('📱 Phones');
    const box = await until('the connections', () => tv.box.querySelector('.connections'));
    expect(box.textContent).not.toContain('Riley');
    box.open = true;
    box.dispatchEvent(new Event('toggle'));
    await until('the speeds', () => box.textContent.includes('340 ms'));
    const row = (name) => [...box.querySelectorAll('.phone-count')].find((r) => r.textContent.startsWith(name)).textContent;
    expect(row('Riley')).toMatch(/🟢 9 ms$/);
    expect(row('Ana')).toMatch(/🔴 340 ms.*through the relay/);
    await until('the computer’s own speed', () => /\d+ pictures a second/.test(row('This computer')));
  });

  it('every phone says when it sent something', async () => {
    show(<MillionaireApp />);
    const p = await phone('Riley');
    await p.tap('Español');
    document.dispatchEvent(new Event('visibilitychange')); // picked up again: it checks in right away
    for (const type of ['lang', 'ping']) {
      const msg = await until(`the ${type} on the TV`, () => lines[0].other.log.find((m) => m.type === type));
      expect(Math.abs(msg.at - Date.now()), type).toBeLessThan(2000);
    }
  });
});

// After its graphics crash a few times, Chrome does without the graphics chip until it's restarted (that happened on the
// laptop on 2026-12-24). Every game is slow then.
describe('the 📱 panel tells what draws this computer’s pictures', () => {
  const panel = async (name) => {
    const gl = name && { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1, loseContext() {} }), getParameter: () => name };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl);
    const tv = show(<Connections />);
    const box = await until('the panel', () => tv.box.querySelector('details'));
    box.open = true;
    box.dispatchEvent(new Event('toggle'));
    return until('the computer’s own speed', () => /This computer .* a second .*/.exec(tv.text())?.[0]);
  };
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeAll();
  });
  it('the graphics chip', async () => {
    const text = await panel('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x0000A7A0) Direct3D11 vs_5_0 ps_5_0, D3D11)');
    expect(text).toMatch(/a second Intel\(R\) Iris\(R\) Xe Graphics /);
    expect(text).not.toContain('chrome://restart');
  });
  it.each([['no 3D at all', null], ['drawing by itself', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)']])('none: %s', async (_, name) => {
    const text = await panel(name);
    expect(text).toMatch(/🔴 \d+ pictures a second no graphics chip/);
    expect(text).toContain('chrome://restart');
  });
});
