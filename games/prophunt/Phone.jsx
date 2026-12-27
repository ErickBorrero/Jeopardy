// A player's phone. Hiders see themselves from behind, walk up to things and turn into them; seekers look through their own
// eyes and fire the laser. The phone moves right away and tells the TV where it is; the TV decides what counts (who got
// zapped, whose whistle, when it's over).
import { useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import { changeWait, reloadTimes, zapsToWin } from './game.js';
import { RADIUS, SHORT, SLIM, TALL, ahead, rayBoxes, roomAt, walk } from '../../shared/hideseek/map.js';
import { aThing, bareOf, inReach, placeOf, reaches, settle, sizeOf, solidsOf } from './place.js';
import { Stage, lookFrom } from './world.js';
import Stick from '../../shared/hideseek/Stick.jsx';
import { VoteOnPhone } from '../../shared/hideseek/MapVote.jsx';
import { eyes, glide, lasted, turn } from '../../shared/hideseek/moves.js';
import { pack, unpack } from './actor.js';
import { play, wakeSound } from './sounds.js';
import { HERE } from '../../shared/play.js';
import { useAwake } from '../../shared/awake.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import { secs, useNow } from '../../shared/time.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './prophunt.css';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const EIGHTH = Math.PI / 4; // ↻ turns this much: the same corners as the real things

export default function PropHuntPhone({ game, send, live, onChangePlayer }) {
  const x = game.extra ?? {};
  const me = game.you;
  const players = x.players ?? [];
  const mine = players[me];
  useAwake(); // hiders hold still for minutes without touching the screen
  if (x.phase === 'hide' || x.phase === 'seek') return <Play key={me} game={game} x={x} me={me} send={send} live={live} />;

  const wrap = (body) => (
    <div className="phone ph-phone" style={{ '--me': mine?.color }}>
      <div className="phone-head">
        <span>
          <i className="ph-dot" /> {mine?.name} · <b>{x.scores?.[me] ?? 0} pts</b>
        </span>
        <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
          👤
        </button>
      </div>
      {body}
    </div>
  );
  if (!x.phase || x.phase === 'intro') {
    return wrap(
      <>
        <div className="ph-title">Get ready, {mine?.name}!</div>
        <p className="phone-msg">The rules are on the TV.</p>
        <div className="ph-how">
          <p>
            <b>Left thumb</b> walks
          </p>
          <p>
            <b>Drag</b> anywhere else to look
          </p>
          <p>
            <b>✨</b> turns you into the thing that glows. Walk up to it first
          </p>
          <p>
            <b>⚡</b> is for seekers: aim and zap
          </p>
        </div>
        <button className="btn" onClick={wakeSound}>
          🔊 Tap here so your phone can make sounds
        </button>
      </>
    );
  }
  if (x.phase === 'vote') return wrap(<VoteOnPhone game={game} send={send} getMap={bareOf} />);
  if (x.phase === 'over') {
    const won = x.winners?.includes(me);
    return wrap(
      <>
        {won && <Celebration duration={7000} fireworks={false} />}
        <div className="ph-title big">{won ? 'You win! 🏆' : `${(x.winners ?? []).map((i) => players[i]?.name).join(' & ')} wins!`}</div>
        <p className="phone-msg">You finished with {x.scores?.[me] ?? 0} points</p>
      </>
    );
  }
  // After a round: how it went, and the vote.
  const hid = x.first?.[me] === 'h';
  const found = x.found?.[me];
  const others = players.map((_, i) => i).filter((i) => i !== me && x.first[i] === 'h');
  const picked = x.votes?.[me];
  return wrap(
    <>
      <div className="ph-title big">{hid ? (found ? `Out after ${lasted(found.at)}` : 'Never found! 🎉') : `You got ${Object.values(x.found).filter((f) => f.by === me).length}`}</div>
      <p className="phone-msg">+{x.gained?.[me] ?? 0} points</p>
      <p className="muted">Look at the TV to see where everybody was 📺</p>
      {others.length > 0 && (
        <div className="ph-vote">
          <b>Best hiding spot?</b>
          <span className="muted">The winner gets {config.points.disguise} points</span>
          {others.map((i) => (
            <button key={i} className={`btn ${picked === i ? 'primary' : ''}`} style={{ '--me': players[i].color }} onClick={() => send({ type: 'player', action: 'vote', arg: i })}>
              <i className="ph-dot" /> {players[i].name} {picked === i && '✓'}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- in the place

function Play({ game, x, me, send, live }) {
  const canvasRef = useRef(null);
  const ctl = useRef(null);
  const role = x.roles[me];
  const seeker = role === 's';
  const map = bareOf(x.map);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [kind, setKind] = useState(0); // what I look like
  const [target, setTarget] = useState(0); // the kind of thing that glows: I could turn into it
  const [note, setNote] = useState(null);
  const [heard, setHeard] = useState(null); // the last whistle: { at, from, near }
  const [ouch, setOuch] = useState(0); // when I got zapped
  const [cam, setCam] = useState(0); // out: which camera to watch
  const [shot, setShot] = useState(null); // my last shot: { at, wait }
  const [danger, setDanger] = useState(false);
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(200, true, clock);
  const latest = useRef({});
  latest.current = { x, role, cam, send };

  const say = (text) => setNote({ text, at: Date.now() });
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => {
      const s = new Stage(canvas, { phone: true });
      s.loadMap(bareOf(latest.current.x.map));
      return s;
    });
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, (gone) => gone && setNo3d(gone)); // the message takes the canvas away, so it stays
    const c = {
      stage,
      place: null, // this round's place
      p: null, // where I am: { x, y, z, vy, yaw, pitch, kind, mv, fix }
      yaw: 0, // where I'm looking
      pitch: 0,
      turnTo: 0, // which way the thing that I am should face
      put: null, // where it stands once I hold still: { x, z }, 'tight' when there's no room, or null while I'm on the move
      joy: { x: 0, y: 0 },
      jump: false,
      far: [], // everyone else, as the TV last said
      drawn: [],
      duck: 0, // is the camera down under a table with me? 0 to 1, so it gets there smoothly
      target: -1, // the loose thing that glows, its number in place.loose
      changeAt: 0, // from when I may change again
      load: { from: 0, to: 0 }, // the blaster is loading from here to there
      loading: false,
      unheard: 0, // when I fired, until the TV says that it heard
      kick: 0,
      sentAt: 0,
      sentAs: '',
      rid: null,
    };
    ctl.current = c;
    window.__ph = c; // for tests
    const tell = (action, arg) => latest.current.send({ type: 'player', action, arg });
    const name = (i) => latest.current.x.players[i]?.name;

    // Everything to bump into: the place, and everybody else who looks like something. (If you could walk through a chair,
    // you'd know.)
    const around = () => ({ ...c.place, solid: c.place.solid.concat(...c.drawn.map((a, i) => (i !== me && a?.kind ? solidsOf(c.place.kinds[a.kind], a, a.yaw) : []))) });

    const hear = (msg) => {
      if (!msg || msg.r !== latest.current.x.rid || c.rid !== msg.r) return;
      const t = performance.now();
      if (msg.k === 'at') {
        msg.p.forEach((raw, i) => {
          const a = raw && unpack(raw);
          if (i !== me) {
            c.far[i] = a;
            return;
          }
          if (!a) return;
          if (!c.p || a.fix !== c.p.fix) {
            // Placed by the TV: at the start, or when a move didn't count.
            c.p = { ...a, vy: 0 };
            c.yaw = a.kind ? c.yaw : a.yaw;
            c.pitch = 0;
            c.turnTo = a.yaw;
            c.put = null;
            setKind(a.kind);
          }
          // Only once it knows what I am now, or its clock is still about the change before.
          if (msg.c !== undefined && a.kind === c.p.kind) c.changeAt = t + msg.c;
        });
        if (msg.w !== undefined) c.whistleIn = msg.w == null ? null : t + msg.w;
        // The same for a shot it hasn't heard of yet. After 3 seconds it never will.
        if (msg.l !== undefined && t - c.unheard > 3000 && Math.abs(Math.max(0, c.load.to - t) - msg.l) > 250) {
          c.load = { from: Math.min(c.load.from, t), to: t + msg.l };
          c.loading = msg.l > 0;
          setShot(msg.l > 0 ? { at: t, wait: msg.l / 1000 } : null);
        }
      } else if (msg.k === 'ev' && msg.e === 'whistle' && msg.i !== me) {
        const v = c.view ?? { x: 0, z: 0, yaw: 0 };
        const dx = msg.x - v.x;
        const dz = msg.z - v.z;
        const d = Math.hypot(dx, dz);
        // 0 straight ahead, positive to the right
        const from = Math.atan2(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw), -(dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw)));
        if (latest.current.role === 's') {
          play('whistle', { volume: clamp(1.15 - d / 15, 0.08, 1), pan: Math.sin(from), voice: msg.i });
          if (latest.current.x.arrows) setHeard({ at: Date.now(), from, near: d < 5 ? 2 : d < 11 ? 1 : 0 });
        }
      } else if (msg.k === 'ev' && msg.e === 'zap') {
        if (msg.by === me) c.unheard = 0;
        else {
          stage.beam(stage.muzzle(msg.by), msg.at, { hit: msg.hit != null, mark: msg.mark });
          // Without a TV this phone makes all the noise.
          if (HERE && c.view) play('zap', { volume: clamp(1.1 - Math.hypot(msg.at[0] - c.view.x, msg.at[2] - c.view.z) / 14, 0.1, 1) });
        }
        if (msg.hit == null) return;
        if (msg.again) {
          if (msg.by === me) say(`${name(msg.hit)} just got zapped. Wait a second!`);
          return;
        }
        stage.startle(msg.hit);
        if (msg.hit === me) {
          navigator.vibrate?.(msg.out ? [120, 60, 240] : [90, 50, 90]);
          play(msg.out ? 'found' : 'hit');
          if (!msg.out) setOuch(Date.now());
        } else if (msg.by === me) {
          navigator.vibrate?.(80);
          play(msg.out ? 'found' : 'hit');
          say(msg.out ? `You got ${name(msg.hit)}!` : `You zapped ${name(msg.hit)}! ${msg.left} more to go`);
        }
      }
    };
    live.hear = hear;

    // Turn into a loose thing. i: its number in place.loose.
    c.become = (i = c.target) => {
      const { x: g, role: r } = latest.current;
      const { p, place } = c;
      const t = place?.loose[i];
      if (r !== 'h' || !p || !t || performance.now() < c.changeAt) return;
      const thing = place.kinds[t.kind];
      if (t.kind === p.kind) say(`You’re ${aThing(thing.name)} already`);
      else if (!reaches(place, t, p, config.change.reach)) say(`Walk up to the ${thing.name} first`);
      else {
        const to = settle(around(), { ...p, turn: t.turn }, thing, { reach: 1 });
        if (!to) {
          say('Not enough room for that here');
          return;
        }
        Object.assign(p, to, { kind: t.kind, yaw: t.turn, vy: 0, mv: 0 });
        Object.assign(c, { turnTo: t.turn, put: null, changeAt: performance.now() + changeWait(g) * 1000 });
        setKind(t.kind);
        play('change');
        navigator.vibrate?.(30);
      }
    };
    c.turn = () => {
      if (!c.p?.kind) return;
      c.turnTo += EIGHTH;
      c.put = null;
    };
    c.zap = () => {
      const { x: g, role: r } = latest.current;
      const t = performance.now();
      // Still loading: nothing happens, and it makes no sound. (Its button is off, but a tap still gets through to here.)
      if (r !== 's' || !c.p || t < c.load.to) return;
      const hiders = g.phase === 'seek' ? g.roles.map((q, i) => (q === 'h' ? i : -1)).filter((i) => i >= 0) : [];
      const hit = stage.aimLaser(config.laser.reach, hiders);
      const wait = (g.reload ?? reloadTimes({ settings: {} }))[hit.who == null ? 'miss' : 'hit'];
      Object.assign(c, { load: { from: t, to: t + wait * 1000 }, loading: true, unheard: t, kick: 1 });
      setShot({ at: t, wait });
      tell('zap', { r: c.rid, hit: hit.who, at: hit.at.map((v) => Math.round(v * 100) / 100), mark: hit.mark });
      stage.beam(stage.muzzle(me, true), hit.at, { hit: hit.who != null, mark: hit.mark });
      play('zap');
      if (hit.who == null) play('miss');
      navigator.vibrate?.(25);
    };

    let raf = 0;
    let last = performance.now();
    let warned = false;
    let glows = 0;
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.12, (t - last) / 1000);
      last = t;
      const { x: g, role: r, cam: watch } = latest.current;
      if (c.rid !== g.rid) {
        Object.assign(c, { rid: g.rid, p: null, far: [], drawn: [], phase: null, put: null, changeAt: 0, load: { from: 0, to: 0 }, loading: false, unheard: 0 });
        c.place = placeOf(g.map, g.loose, g.rid);
        stage.loadMap(bareOf(g.map));
        stage.setPlace(c.place);
        stage.setPlayers(g.players);
        setKind(0);
        setShot(null);
      }
      const { place } = c;
      if (c.phase !== g.phase) {
        c.phase = g.phase;
        if (g.phase === 'seek' && r === 's') play('loaded'); // here we go
      }
      stage.buds.forEach((b, i) => {
        const s = g.roles[i] === 's';
        if (b.seeker !== s || !b.dressed) {
          b.dressed = true;
          b.setSeeker(s);
          b.fill(hexRgb(g.players[i].color));
        }
      });

      const { p, joy } = c;
      const thing = p && place.kinds[p.kind];
      if (p && r !== 'x') {
        const moving = Math.hypot(joy.x, joy.y) > 0.12;
        const speed = r === 's' ? config.speed.seeker : config.speed.hider;
        const size = r === 's' ? { tall: TALL, r: RADIUS } : thing ? sizeOf(thing) : { tall: SHORT, r: SLIM };
        const world = around();
        let vx = 0;
        let vz = 0;
        if (moving) {
          const [fx, fz] = ahead(c.yaw);
          const side = r === 's' ? joy.x * 0.45 : joy.x;
          vx = (fx * -joy.y + -fz * side) * speed;
          vz = (fz * -joy.y + fx * side) * speed;
          // One thumb is enough: pushing sideways turns you too.
          c.yaw -= joy.x * dt * (r === 's' ? 1.9 : 1.1);
          if (r !== 's' && !thing && Math.hypot(vx, vz) > 0.1) p.yaw = turn(p.yaw, Math.atan2(-vx, -vz), 1 - Math.exp(-dt * 12));
        }
        if (r === 's') p.yaw = c.yaw;
        else if (thing) p.yaw = turn(p.yaw, c.turnTo, 1 - Math.exp(-dt * 18));
        walk(world, p, vx, vz, dt, { ...size, jump: c.jump });
        p.mv = moving ? 1 : 0;
        c.jump = false;
        p.pitch = r === 's' ? c.pitch : 0;
        if (thing) {
          // Holding still: put down neatly, clear of the wall and the furniture.
          if (moving || p.vy) c.put = null;
          else if (!c.put) {
            c.put = settle(world, { ...p, turn: c.turnTo }, thing) ?? 'tight';
            if (c.put === 'tight') say('It doesn’t really fit here. Somebody might notice!');
          }
          if (c.put?.x != null) {
            const k = 1 - Math.exp(-dt * 16);
            p.x += (c.put.x - p.x) * k;
            p.z += (c.put.z - p.z) * k;
          }
        }
      }

      // What I could turn into
      c.target = p && r === 'h' ? inReach(place, p, c.yaw, config.change.reach) : -1;
      stage.point(c.target);
      const glowing = place.loose[c.target]?.kind ?? 0;
      if (glowing !== glows) {
        glows = glowing;
        setTarget(glowing);
      }

      // Where the camera is
      let view;
      let hand = null;
      const hide = [];
      const tags = r === 's' ? [] : g.players.map((_, i) => i).filter((i) => i !== me);
      if (r === 'x') {
        const seekers = g.roles.map((q, i) => (q === 's' ? i : -1)).filter((i) => i >= 0 && c.drawn[i]);
        const n = watch % (seekers.length + place.cams.length);
        if (n < seekers.length) {
          view = eyes(c.drawn[seekers[n]]);
          hide.push(seekers[n]);
        } else view = lookFrom(place.cams[n - seekers.length].at, place.cams[n - seekers.length].to);
      } else if (!p) view = lookFrom(place.cams[0].at, place.cams[0].to);
      else if (r === 's') {
        const bob = p.mv ? Math.sin(t / 95) * 0.018 : 0;
        view = eyes({ ...p, yaw: c.yaw, pitch: c.pitch, bob });
        hide.push(me);
        c.kick *= Math.exp(-dt * 9);
        hand = { color: g.players[me].color, full: clamp((t - c.load.from) / (c.load.to - c.load.from || 1), 0, 1), kick: c.kick, bob: bob * 0.6 };
        if (c.loading && t >= c.load.to) {
          c.loading = false;
          setShot(null);
          play('loaded');
          navigator.vibrate?.(15);
        }
      } else {
        const tall = thing ? thing.h : SHORT;
        const low = tall * 0.55;
        const far = 1.35 + Math.max(tall, thing?.w ?? 0, thing?.d ?? 0) * 0.85;
        let pitch = c.pitch - 0.22;
        // Under a table: look from under it too, or the table top is all you'd see.
        const roof = rayBoxes(place.solid, [p.x, p.y + low, p.z], [0, 1, 0], 0.8);
        c.duck = roof ? c.duck + (1 - c.duck) * Math.min(1, dt * 10) : 0;
        const lift = roof ? 0.3 + (Math.min(0.3, roof.t - 0.06) - 0.3) * c.duck : 0.3;
        pitch += (Math.max(pitch, 0) - pitch) * c.duck;
        const from = [p.x, clamp(p.y + low + lift, 0.06, place.height - 0.2), p.z];
        const [fx, fz] = ahead(c.yaw);
        const back = [-fx * Math.cos(pitch), -Math.sin(pitch), -fz * Math.cos(pitch)];
        const hit = rayBoxes(place.solid, from, back, far + 0.2);
        // With my back to a wall, a bit into it is fine: walls can't be seen from inside. But not out the other side.
        let d = hit ? Math.min(far, Math.max(hit.t - 0.15, Math.min(0.35, hit.t + 0.08))) : far;
        const y = from[1] + back[1] * d;
        if (y > place.height - 0.1) d *= (place.height - 0.1 - from[1]) / (y - from[1]);
        c.dist = c.dist == null || d < c.dist ? d : c.dist + (d - c.dist) * Math.min(1, dt * 5);
        view = { x: from[0] + back[0] * c.dist, y: Math.max(0.08, from[1] + back[1] * c.dist), z: from[2] + back[2] * c.dist, yaw: c.yaw, pitch, fov: 60 };
        // Too close to see past myself
        if (c.dist < 0.25 + Math.max(0.15, thing ? Math.min(thing.w, thing.d) / 2 : 0)) hide.push(me);
      }
      c.view = view;

      for (let i = 0; i < g.players.length; i++) {
        if (i === me && r !== 'x') c.drawn[i] = p && { ...p, moving: Boolean(p.mv) };
        else c.drawn[i] = c.far[i] ? glide(c.drawn[i], c.far[i], dt) : null;
      }
      stage.tick(dt, c.drawn);
      stage.draw({ ...view, hide, tags, hand });

      // Tell the TV, about ten times a second and only when something changed.
      if (p && r !== 'x' && t - c.sentAt > 95) {
        const msg = pack(p);
        const key = msg.join();
        if (key !== c.sentAs || t - c.sentAt > 1500) {
          c.sentAs = key;
          c.sentAt = t;
          tell('at', { r: c.rid, p: msg });
        }
      }
      // A seeker is close!
      const close = Boolean(r === 'h' && g.phase === 'seek' && p) && g.roles.some((q, i) => q === 's' && c.far[i] && Math.hypot(c.far[i].x - p.x, c.far[i].z - p.z) < 4 && roomAt(place, c.far[i].x, c.far[i].z)?.id === roomAt(place, p.x, p.z)?.id);
      if (close !== warned) {
        warned = close;
        setDanger(close);
        if (close) navigator.vibrate?.(40);
      }
    };
    raf = requestAnimationFrame(frame);

    const keys = {};
    const steer = () => {
      c.joy = { x: (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y: (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) };
    };
    const down = (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        c.jump = true;
      } else if (k === 'f' && !e.repeat) c.zap();
      else if (k === 'e' && !e.repeat) c.become();
      else if (k === 'r' && !e.repeat) c.turn();
      else if (['w', 'a', 's', 'd'].includes(k) || k.startsWith('arrow')) {
        keys[k] = true;
        steer();
      }
    };
    const up = (e) => {
      const k = e.key.toLowerCase();
      if (!keys[k]) return;
      keys[k] = false;
      steer();
    };
    const drop = () => {
      Object.keys(keys).forEach((k) => (keys[k] = false));
      c.joy = { x: 0, y: 0 };
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
      if (live.hear === hear) live.hear = null;
      unwatch();
      stage.dispose();
      ctl.current = null;
    };
  }, [me, live]);

  // ---- fingers on the picture: drag to look around, tap a thing to turn into it
  const touches = useRef(new Map());
  const onDown = (e) => {
    wakeSound();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: Date.now() });
  };
  const onMove = (e) => {
    const c = ctl.current;
    const t = touches.current.get(e.pointerId);
    if (!c || !t) return;
    c.yaw -= (e.clientX - t.x) * 0.0065;
    c.pitch = clamp(c.pitch - (e.clientY - t.y) * 0.0055, -1.2, 1.1);
    t.x = e.clientX;
    t.y = e.clientY;
  };
  const onUp = (e) => {
    const t = touches.current.get(e.pointerId);
    touches.current.delete(e.pointerId);
    const c = ctl.current;
    if (!c || !t || role !== 'h' || e.type !== 'pointerup' || Date.now() - t.at > 400 || Math.hypot(e.clientX - t.sx, e.clientY - t.sy) > 9) return;
    const b = canvasRef.current.getBoundingClientRect();
    const i = c.stage.looseAt(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    if (i >= 0) c.become(i);
  };

  const toStart = Math.max(0, (x.endsAt ?? 0) - now);
  const hiding = x.phase === 'hide';
  const left = x.roles.filter((r) => r === 'h').length;
  const wait = (at) => Math.max(0, Math.ceil((at - performance.now()) / 1000));
  const whistle = ctl.current?.whistleIn != null ? wait(ctl.current.whistleIn) : null;
  const again = ctl.current ? wait(ctl.current.changeAt) : 0; // seconds until I can change
  const ready = Boolean(x.ready?.[me]);
  const here = ctl.current?.p ? roomAt(map, ctl.current.p.x, ctl.current.p.z)?.name : '';
  const zaps = zapsToWin({ settings: { zaps: x.zaps } });
  const lives = zaps - (x.hits?.[me] ?? 0);

  if (no3d != null) {
    return (
      <div className="phone ph-phone">
        <p className="phone-msg">This browser isn’t drawing 3D right now. {bringBack3D(no3d)}</p>
      </div>
    );
  }
  const seekersN = x.roles.filter((r) => r === 's').length;
  const picture = (n) => ctl.current?.stage.picture?.(n);
  return (
    <div className={`ph-play ${danger ? 'danger' : ''}`} style={{ '--me': x.players[me].color }}>
      <canvas ref={canvasRef} className="ph-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      <div className="ph-hud">
        <span className="ph-chip">{role === 'x' ? '⚡ Out' : seeker ? '🔎 Seeker' : `Hider ${'❤️'.repeat(Math.max(0, lives))}${'🖤'.repeat(zaps - Math.max(0, lives))}`}</span>
        <span className="ph-chip">{hiding ? (seeker ? 'Hunt in' : 'Hide!') : `${left} hidden`}</span>
        <span className={`ph-chip ${toStart < 15000 ? 'low' : ''}`}>⏱ {secs(toStart)}</span>
      </div>
      {role !== 'x' && (
        <div className="ph-room">
          {here}
          {kind > 0 && role === 'h' && ` · you’re ${aThing(map.kinds[kind].name)}`}
        </div>
      )}
      {note && <div className="ph-note">{note.text}</div>}

      {role === 'x' && (
        <div className="ph-panel">
          <b>You got zapped{x.found[me] ? ` by ${x.players[x.found[me].by].name}` : ''}!</b>
          <span>Watch the rest of the hunt. No telling where anybody is! 🤫</span>
          <button className="btn primary" onClick={() => setCam(cam + 1)}>
            🎥 Next camera
          </button>
        </div>
      )}

      {seeker && (
        <>
          <i className={`ph-cross ${shot ? 'off' : ''}`} />
          {heard && Date.now() - heard.at < 2200 && (
            <div key={heard.at} className={`ph-heard n${heard.near}`} style={{ transform: `rotate(${heard.from}rad)` }}>
              <i style={{ transform: `rotate(${-heard.from}rad)` }}>🎵</i>
            </div>
          )}
          {hiding && !note && <div className="ph-note still">Look around and remember what’s where! You won’t see the hiders until the hunt starts.</div>}
          <Stick ctl={ctl} className="ph-stick" onTouch={wakeSound} />
          <div className="ph-right">
            <button type="button" className="ph-round" aria-label="Jump" onPointerDown={() => ctl.current && (ctl.current.jump = true)}>
              ⤴
            </button>
            <button type="button" className="ph-round big zap" aria-label="Zap" disabled={Boolean(shot)} onPointerDown={() => ctl.current?.zap()}>
              {shot && <Ring key={shot.at} {...shot} />}
              {shot ? <b>{wait(ctl.current?.load.to ?? 0) || '⚡'}</b> : '⚡'}
              <em>{shot ? 'Loading' : 'Zap!'}</em>
            </button>
          </div>
        </>
      )}

      {role === 'h' && (
        <>
          {!hiding && whistle != null && <div className={`ph-whistle ${whistle <= 4 ? 'soon' : ''}`}>🎵 You whistle in {whistle}</div>}
          <Stick ctl={ctl} className="ph-stick" onTouch={wakeSound} />
          <div className="ph-right">
            {hiding ? (
              <button type="button" className={`ph-round ${ready ? 'on' : ''}`} aria-label="I'm hidden" onClick={() => (kind || ready ? send({ type: 'player', action: 'ready', arg: !ready }) : say('Turn into something first'))}>
                {ready ? '✓' : '👍'}
                <em>{ready ? 'Hidden' : 'Ready?'}</em>
              </button>
            ) : (
              <button type="button" className="ph-round" aria-label="Whistle now for a point" disabled={(x.dares?.[me] ?? 0) >= config.dare.most} onClick={() => send({ type: 'player', action: 'dare' })}>
                😗
                <em>+{config.points.dare}</em>
              </button>
            )}
            <button type="button" className="ph-round" aria-label="Jump" onPointerDown={() => ctl.current && (ctl.current.jump = true)}>
              ⤴
            </button>
            <button type="button" className="ph-round" aria-label="Turn" disabled={!kind} onClick={() => ctl.current?.turn()}>
              ↻<em>Turn</em>
            </button>
            <button type="button" className="ph-round big become" aria-label={target ? `Turn into ${aThing(map.kinds[target].name)}` : 'Turn into something'} disabled={!target || again > 0} onClick={() => ctl.current?.become()}>
              {target > 0 ? <img src={picture(target)} alt="" /> : '✨'}
              {again > 0 && <b>{again}</b>}
              <em>{target ? map.kinds[target].name : 'Walk up to a thing'}</em>
            </button>
          </div>
        </>
      )}

      {ouch > 0 && Date.now() - ouch < 2200 && role === 'h' && (
        <div className="ph-big ouch" key={ouch}>
          <b>Zapped!</b>
          <span>Run! You can change right away</span>
        </div>
      )}
      {!hiding && x.seekAt && now - x.seekAt < 2500 && role !== 'x' && (
        <div className="ph-big">
          <b>{seeker ? 'Go get them!' : 'Hold still!'}</b>
          <span>{seeker ? `${left} hiding in ${map.where}` : `${seekersN} ${seekersN === 1 ? 'seeker is' : 'seekers are'} coming`}</span>
        </div>
      )}
      {hiding && x.startAt && now - x.startAt < 2800 && (
        <div className="ph-big">
          <b>{seeker ? 'You’re a seeker' : 'Go hide!'}</b>
          <span>{seeker ? 'Look around while they hide' : 'Walk up to something and turn into it'}</span>
        </div>
      )}
    </div>
  );
}

// Fills up around the ⚡ while the blaster loads.
function Ring({ at, wait }) {
  const [since] = useState(() => (performance.now() - at) / 1000);
  return (
    <svg className="ph-ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" pathLength="1" style={{ animationDuration: `${wait}s`, animationDelay: `${-since}s` }} />
    </svg>
  );
}
