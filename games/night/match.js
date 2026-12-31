// What happens in the forest: the lantern walks, the children sneak, fireflies go out, friends wake up. It holds the one true
// game. The TV (NightApp.jsx) gives it the phones' messages and lets the time go by; the checks do the same without a screen.
//
//   g      the game: what's in game.js, and never changed in place, only replaced
//   kids   where every child is: { x, y, z, yaw, mv, fix, walked }, or null for the Seeker. Changes many times a second.
//
// intro → hide → seek → sneak → seek → … → over
import config from './config.json';
import * as G from './game.js';
import { START_STONES, hides, stones } from './board.js';
import { lightAt } from './light.js';
import { ME, POND, RING, SIZE, UNITS, barred, inPond, landing, lit, mapFor, nameOf, nearestTree, roomFor, toBoard, toWorld, treeAt } from './place.js';
import * as Bots from './bots.js';
import { r3 } from '../../shared/hideseek/moves.js';

const SLACK = 0.35; // meters a phone may be ahead of the TV's own count of its steps
export const pack = (k) => [r3(k.x), r3(k.z), r3(k.yaw), k.mv ? 1 : 0, k.fix, k.air || k.over ? 1 : 0];
export function unpack(p) {
  if (!Array.isArray(p) || p.length < 5 || !p.every(Number.isFinite)) return null;
  return { x: p[0], y: 0, z: p[1], yaw: p[2], mv: p[3] ? 1 : 0, fix: p[4], air: Boolean(p[5]) };
}

export class Match {
  // changed(g): the game is another one now. event(name, data): something to hear or see. random: 0 to 1, like Math.random.
  constructor({ changed = () => {}, event = () => {}, random = Math.random } = {}) {
    Object.assign(this, { changed, event, random, g: null, kids: [], minds: [], moved: true });
  }
  set(patch) {
    this.g = patch && { ...this.g, ...patch };
    this.moved = true;
    this.changed(this.g);
  }
  use(g, kids = []) {
    Object.assign(this, { g, kids, minds: [], moved: true });
    this.changed(g);
  }
  // Going on after the TV was refreshed. Whatever was timed gets a little more time.
  resume(saved, now) {
    this.use({ ...saved.g, endsAt: Math.max(saved.g.endsAt ?? 0, now + 15000), nextAt: now + 1500 }, saved.kids);
  }
  news(text, more = {}) {
    return { news: { id: (this.g.news?.id ?? 0) + 1, text, ...more } };
  }
  name(i) {
    return this.g.players[i].name;
  }
  get grid() {
    return lightAt(this.g.at, this.g.settings.light);
  }

  // ---------------------------------------------------------------- a game begins
  start(now) {
    const { random } = this;
    const g = this.g;
    const seeker = G.nextSeeker(g);
    const is = G.cast(g, seeker, random);
    const at = START_STONES[Math.floor(random() * START_STONES.length)];
    const grid = lightAt(at, g.settings.light);
    // Everybody at a hiding place of their own, on its dark side
    const trees = hides.map((h) => h.id).sort(() => random() - 0.5);
    this.kids = g.players.map((_, i) => {
      if (i === seeker) return null;
      const map = mapFor(is[i]);
      let spot = null;
      while (!spot && trees.length) {
        const h = hides[trees.pop()];
        const away = Math.atan2(h.y - stones[at].y, h.x - stones[at].x);
        for (let k = 0; k < 24 && !spot; k++) {
          const a = away + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 12;
          const [x, z] = toWorld(h.x + Math.cos(a) * (h.r + 12), h.y + Math.sin(a) * (h.r + 12));
          if (roomFor(map, { x, z }) && !lit(grid, { x, z })) spot = { x, z };
        }
      }
      return { ...spot, y: 0, yaw: Math.atan2(spot.x - SIZE[0] / 2, spot.z - SIZE[1] / 2), mv: 0, fix: (this.kids[i]?.fix ?? 0) + 1, walked: 0, at: now };
    });
    this.minds = g.players.map(() => ({}));
    const kids = g.players.length - 1;
    this.set({
      ...G.newGame(g.players, g.settings, g),
      phase: 'hide',
      rid: now,
      picked: [],
      sought: g.sought.map((n, i) => n + (i === seeker ? 1 : 0)),
      seeker,
      is,
      at,
      prev: null,
      pick: null,
      fork: null,
      roll: null,
      turn: 0,
      flies: this.fireflies(g.settings.flies * kids),
      budget: {},
      fly: {},
      dive: {},
      ping: null, // what the Seeker heard last: { turn, areas }
      decoy: null, // the raven's fake one for the next time
      meet: null,
      startAt: now,
      endsAt: now + config.hideSeconds * 1000,
      ...this.news('The children are hiding in the dark…'),
    });
    this.event('start');
  }
  // Out in the open, spread over the forest, and never close to a hiding place.
  fireflies(n) {
    const out = [];
    for (let k = 0, apart = 100; out.length < n; k++) {
      if (k % 200 === 199) apart *= 0.8;
      const [bx, by] = [40 + this.random() * 820, 40 + this.random() * 520];
      const [x, z] = toWorld(bx, by);
      if (hides.some((h) => Math.hypot(h.x - bx, h.y - by) < h.r + 32) || inPond({ x, z }, 0.6)) continue;
      if (out.some((f) => Math.hypot(f.x - x, f.z - z) * UNITS < apart)) continue;
      out.push({ id: out.length, x: r3(x), z: r3(z) });
    }
    return out;
  }

  // ---------------------------------------------------------------- the Seeker
  seek(now) {
    const g = this.g;
    const dive = { ...g.dive };
    // A frog that ends its turn in the pond goes under, but not twice in a row.
    this.kids.forEach((k, i) => {
      if (k) Object.assign(k, { mv: 0, air: null, over: false });
      if (k && !g.frozen[i] && G.canDive(g, i) && inPond(k)) dive[i] = g.turn + 1;
    });
    const hints = g.hints ?? [];
    // Which areas, and nothing about who or how many. In the same order every time, so the raven's one doesn't stand out.
    const listens = !G.pingIn(g);
    const areas = G.freeKids(g).map((i) => G.areaAt(...toBoard(this.kids[i].x, this.kids[i].z)));
    if (g.decoy != null) areas.push(g.decoy);
    const ping = listens ? { turn: g.turn + 1, areas: [...new Set(areas)].sort((a, b) => a - b) } : g.ping;
    this.set({ phase: 'seek', turn: g.turn + 1, dive, ping, decoy: null, roll: null, fork: null, pick: null, hints: [], clues: hints, done: {}, startAt: now, endsAt: now + config.rollSeconds * 1000, nextAt: null, ...this.news(listens ? `${this.name(g.seeker)} hears the children!` : `${this.name(g.seeker)}, pick a way and roll!`, listens ? { kind: 'ping' } : undefined) });
    this.think = now + 1800;
    this.event('seekerTurn');
    if (listens) this.event('ping');
    if (Object.values(dive).includes(g.turn + 1)) this.event('dive');
  }
  pickWay(id) {
    const o = G.choices(this.g);
    if (!o?.includes(id)) return;
    if (this.g.fork) {
      this.set({ fork: null });
      this.go(id, this.now);
    } else this.set({ pick: this.g.pick === id ? null : id });
  }
  rollDice(now) {
    if (this.g.phase !== 'seek' || this.g.roll) return;
    const dice = [0, 0].map(() => 1 + Math.floor(this.random() * 6));
    this.set({ roll: { dice, left: dice[0] + dice[1], at: now }, nextAt: now + config.lantern.dice, ...this.news(`${this.name(this.g.seeker)} rolled ${dice[0] + dice[1]}`) });
    this.event('roll');
  }
  // One stone further
  step(now) {
    const g = this.g;
    if (!g.roll.left) return this.sneak(now);
    const first = g.roll.left === g.roll.dice[0] + g.roll.dice[1];
    const o = first && g.pick != null ? [g.pick] : G.waysFrom(g.at, g.prev, first);
    if (o.length > 1) {
      if (!g.players[g.seeker].bot) this.event('fork');
      return this.set({ fork: o, endsAt: now + config.forkSeconds * 1000, nextAt: now + 450 });
    }
    return this.go(o[0], now);
  }
  go(to, now) {
    const g = this.g;
    // Nobody has had a turn yet in the first round, so it can't be over already: the lantern stops before the last child.
    const there = g.turn === 1 && lightAt(to, g.settings.light);
    if (there && G.freeKids(g).every((i) => !G.under(g, i) && lit(there, this.kids[i]))) {
      return this.set({ pick: null, roll: { ...g.roll, left: 0 }, nextAt: now + config.lantern.rest, ...this.news('The lantern flickers and stops…') });
    }
    const left = g.roll.left - 1;
    this.set({ prev: g.at, at: to, pick: null, roll: { ...g.roll, left }, nextAt: now + (left ? config.lantern.step : config.lantern.rest) });
    this.event('step');
    const caught = G.freeKids(this.g).filter((i) => !G.under(this.g, i) && lit(this.grid, this.kids[i]));
    if (!caught.length) return;
    const frozen = { ...this.g.frozen };
    caught.forEach((i) => (frozen[i] = this.g.turn));
    this.set({ frozen, ...this.news(`${caught.map((i) => this.name(i)).join(' and ')} ${caught.length > 1 ? 'are' : 'is'} frozen!`, { kind: 'freeze' }) });
    // (The Seeker's win opens with the same sound, so the last one doesn't play it twice.)
    if (G.freeKids(this.g).length) this.event('freeze', { who: caught });
    else this.finish('seeker', 'Every child is frozen in the light.', now);
  }

  // ---------------------------------------------------------------- the children
  sneak(now) {
    const g = this.g;
    if (g.turn >= config.dawn) return this.finish('seeker', 'The sun is coming up, and the children are still out in the forest.', now);
    // The fire in the stone child has melted the ice.
    const melted = G.kidsOf(g).filter((i) => g.frozen[i] && g.is[i] === 'stone' && !G.thaw(g, i) && !lit(this.grid, this.kids[i]));
    const frozen = { ...g.frozen };
    melted.forEach((i) => delete frozen[i]);
    const budget = {};
    const done = {};
    this.kids.forEach((k, i) => {
      if (!k) return;
      Object.assign(k, { walked: 0, mv: 0, air: null, over: false });
      budget[i] = frozen[i] ? 0 : g.settings.steps * (g.is[i] === 'fox' ? config.fox.steps : 1);
      if (frozen[i]) done[i] = true;
    });
    this.minds = g.players.map(() => ({}));
    const left = G.fliesLeft(g).length;
    this.set({ phase: 'sneak', roll: null, fork: null, frozen, budget, done, startAt: now, endsAt: now + g.settings.turn * 1000, ...this.news(melted.length ? `${melted.map((i) => this.name(i)).join(' and ')} melted free!` : left ? 'The children are sneaking through the dark…' : 'The children are trying to meet at one hiding place!') });
    this.event('childrenTurn');
    if (melted.length) this.event('thaw', { who: melted });
  }
  // Child i is over here now. Returns false when that can't be.
  place(i, to, now, trusted = false) {
    const g = this.g;
    const k = this.kids[i];
    const d = Math.hypot(to.x - k.x, to.z - k.z);
    const flying = k.air && now < k.air.until;
    if (!trusted) {
      const out = !(to.x >= 0 && to.z >= 0 && to.x <= SIZE[0] && to.z <= SIZE[1]);
      const fast = d > (3.2 * (now - k.at)) / 1000 + 1.2;
      const spent = g.phase === 'sneak' && k.walked + d > g.budget[i] + SLACK;
      const map = mapFor(g.is[i]);
      const inLight = [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]].every(([a, b]) => barred(map, this.grid, { x: to.x + a, z: to.z + b }));
      if (out || (!flying && (fast || spent || inLight))) {
        k.fix += 1;
        this.moved = true;
        return false;
      }
    }
    if (g.phase === 'sneak' && !flying) k.walked += d;
    Object.assign(k, { x: to.x, z: to.z, yaw: to.yaw ?? k.yaw, mv: to.mv ?? 0, at: now });
    this.moved = true;
    if (g.phase === 'sneak') this.touch(i, now);
    return true;
  }
  // What's close to this child: fireflies, frozen friends, and the tree where everybody meets.
  touch(i, now) {
    const k = this.kids[i];
    let g = this.g;
    const near = (o, m) => Math.hypot(o.x - k.x, o.z - k.z) < m;
    const flies = G.fliesLeft(g).filter((f) => near(f, g.is[i] === 'wood' ? config.wood.catch : config.catch));
    if (flies.length) {
      const left = G.fliesLeft(g).length - flies.length;
      const f = flies[0];
      this.set({ flies: g.flies.map((o) => (flies.includes(o) ? { ...o, gone: g.turn } : o)), hints: [...(g.hints ?? []), ...flies.map(({ x, z }) => [x, z])], ...this.news(left ? `A firefly went out by ${nameOf(nearestTree(f))}!` : 'That was the last firefly. Now the children only have to meet!', { kind: 'fly', x: f.x, z: f.z }) });
      this.event(left ? 'catch' : 'allCaught', { by: i });
      g = this.g;
    }
    const woke = G.kidsOf(g).filter((j) => g.frozen[j] && near(this.kids[j], config.wake) && !lit(this.grid, this.kids[j]));
    if (woke.length) {
      const frozen = { ...g.frozen };
      woke.forEach((j) => delete frozen[j]);
      this.set({ frozen, ...this.news(`${woke.map((j) => this.name(j)).join(' and ')} woke up!`, { kind: 'wake' }) });
      this.event('wake', { who: woke });
    }
    this.meeting(now);
  }
  meeting(now) {
    const g = this.g;
    if (G.fliesLeft(g).length || Object.keys(g.frozen).length) return;
    const trees = G.kidsOf(g).map((i) => treeAt(this.kids[i]));
    const tree = trees[0].find((id) => trees.every((t) => t.includes(id)));
    if (tree != null) this.finish('children', `Everybody met at ${nameOf(tree)}.`, now);
  }
  finish(winner, why, now) {
    const g = this.g;
    const won = winner === 'seeker' ? [g.seeker] : G.kidsOf(g);
    this.kids.forEach((k) => k && Object.assign(k, { mv: 0, air: null, over: false }));
    this.set({ phase: 'over', winner, why, roll: null, fork: null, startAt: now, wins: g.wins.map((n, i) => n + (won.includes(i) ? 1 : 0)) });
    this.event(winner === 'seeker' ? 'seekerWins' : 'childrenWin');
  }
  done(i, on = true) {
    const g = this.g;
    if (!['hide', 'sneak'].includes(g.phase) || i === g.seeker || g.frozen[i] || Boolean(g.done[i]) === on) return;
    this.set({ done: { ...g.done, [i]: on } });
  }

  // ---- what they can do
  fly(i, yaw, now) {
    const g = this.g;
    const k = this.kids[i];
    if (g.phase !== 'sneak' || g.is[i] !== 'bat' || g.frozen[i] || G.rest(g, i)) return null;
    const to = landing(mapFor('bat'), this.grid, k, yaw, g.budget[i] - k.walked + 0.05);
    if (!to) return null;
    k.walked += to.far;
    k.air = { x: to.x, z: to.z, until: now + to.far * 260 + 900 };
    this.set({ fly: { ...g.fly, [i]: g.turn } });
    this.event('fly');
    return to;
  }
  // The raven's decoy call: one more area for the Seeker to hear, the next time it listens. Until then it can still change.
  decoy(i, area) {
    const g = this.g;
    if (g.phase !== 'sneak' || g.is[i] !== 'raven' || g.frozen[i] || G.pingIn(g) || !(Number.isInteger(area) && area >= 0 && area < config.ping.cols * config.ping.rows)) return;
    this.set({ decoy: g.decoy === area ? null : area });
  }
  meet(i) {
    const id = nearestTree(this.kids[i]);
    this.set({ meet: this.g.meet?.tree === id ? null : { tree: id, by: i } });
    this.event('meet');
  }

  // ---------------------------------------------------------------- what a phone asks for
  ask(i, action, arg, now) {
    const g = this.g;
    if (!g || g.players[i]?.bot) return;
    this.now = now;
    if (action === 'creature') {
      const next = G.choose(g, i, arg);
      if (next !== g) this.set(next);
      return;
    }
    if (!['hide', 'seek', 'sneak'].includes(g.phase)) return;
    if (i === g.seeker) {
      if (action === 'way') this.pickWay(arg);
      else if (action === 'roll') this.rollDice(now);
      return;
    }
    const k = this.kids[i];
    if (!k) return;
    if (action === 'sync') this.moved = true;
    else if (action === 'meet') this.meet(i);
    else if (g.phase === 'seek' || arg?.r !== g.rid) return;
    else if (action === 'done') this.done(i, arg.on !== false);
    else if (g.frozen[i]) return;
    else if (action === 'at') {
      const to = unpack(arg.p);
      // t: the turn it was sent in. A late one would be somebody walking in the light.
      if (to && to.fix === k.fix && arg.t === g.turn) this.place(i, to, now);
    } else if (action === 'decoy') this.decoy(i, arg.area);
    else if (action === 'fly' && Number.isFinite(arg.yaw)) {
      if (!this.fly(i, arg.yaw, now)) {
        k.fix += 1;
        this.moved = true;
      }
    }
  }

  // The host, or everybody's done
  next(now) {
    const g = this.g;
    this.now = now;
    if (g.phase === 'intro' || g.phase === 'over') this.start(now);
    else if (g.phase === 'hide') this.seek(now);
    else if (g.phase === 'sneak') this.land(now);
    else if (g.fork) this.pickWay(g.fork[Math.floor(this.random() * g.fork.length)]);
    else this.rollDice(now);
  }
  // The children's turn is over. A bat that's still in the air comes down where it was going.
  land(now) {
    this.kids.forEach((k, i) => k?.air && this.place(i, { ...k.air, yaw: k.yaw }, now, true));
    if (this.g.phase === 'sneak') this.seek(now);
  }

  // ---------------------------------------------------------------- time goes by
  tick(now) {
    let g = this.g;
    if (!g || !['hide', 'seek', 'sneak'].includes(g.phase)) return;
    const dt = Math.min(0.5, (now - (this.now ?? now)) / 1000);
    this.now = now;
    if (g.phase === 'seek') {
      const bot = g.players[g.seeker].bot;
      if (g.fork) {
        if (now >= (bot ? g.nextAt : g.endsAt)) this.pickWay(bot ? Bots.way(this) : g.fork[Math.floor(this.random() * g.fork.length)]);
      } else if (g.roll) {
        if (now >= g.nextAt) this.step(now);
      } else if (bot && now >= (this.think ?? 0)) {
        const o = G.choices(g);
        if (o) this.set({ pick: Bots.way(this) });
        this.rollDice(now);
      } else if (now >= g.endsAt) this.rollDice(now);
      return;
    }
    // Hiding, or sneaking
    this.kids.forEach((k, i) => {
      if (k?.air && now >= k.air.until) {
        const { x, z } = k.air;
        k.air = null;
        // Their phone may be there already, and further.
        if (Math.hypot(k.x - x, k.z - z) > 1.5) this.place(i, { x, z, yaw: k.yaw }, now, true);
      }
    });
    g.players.forEach((p, i) => {
      if (p.bot && i !== g.seeker && this.g.phase === g.phase && !this.g.frozen[i] && !this.g.done[i]) Bots.walkOn(this, i, now, dt);
    });
    g = this.g;
    if (!['hide', 'sneak'].includes(g.phase)) return;
    if (g.phase === 'sneak') {
      // No steps left: that's it for them.
      const tired = G.freeKids(g).filter((i) => !g.done[i] && !this.kids[i].air && this.kids[i].walked >= g.budget[i] - 0.06);
      if (tired.length) {
        this.set({ done: { ...g.done, ...Object.fromEntries(tired.map((i) => [i, true])) } });
        g = this.g;
      }
    }
    const everybody = G.freeKids(g).every((i) => g.done[i]) && this.kids.every((k) => !k?.air);
    // A moment to see how it ended
    if (everybody && !g.closing) this.set({ closing: true, endsAt: Math.min(g.endsAt, now + 1500) });
    else if (!everybody && g.closing) this.set({ closing: false, endsAt: Math.max(g.endsAt, now + 15000) });
    if (now >= this.g.endsAt) {
      this.g = { ...this.g, closing: false };
      if (g.phase === 'hide') this.seek(now);
      else this.land(now);
    }
  }

  // ---------------------------------------------------------------- who may know where the children are
  // The children know about each other. The Seeker (and the TV, which the Seeker looks at too) only see who's frozen.
  seenBy(i) {
    const g = this.g;
    const all = g.phase === 'over' || (i != null && i !== g.seeker);
    return this.kids.map((k, j) => (k && (all || g.frozen[j]) ? pack(k) : 0));
  }
}
export { ME, POND, RING, toBoard };
