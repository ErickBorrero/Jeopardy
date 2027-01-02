// A player's phone. A child walks through the dark with the camera behind it; the Seeker walks along with the lantern, rolls
// and picks the way. The phone moves right away and tells the TV where it is; the TV (match.js) decides what counts.
import { useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import * as G from './game.js';
import { H, W, hides, stones, ways } from './board.js';
import { unpackGrid } from './grid.js';
import { SIZE, inPond, leap, leapTime, mapFor, nameOf, nearestTree, settle, sneak, soar, toWorld } from './place.js';
import { pack, unpack } from './match.js';
import { AWAY, Forest } from './world.js';
import FlatMap from './FlatMap.jsx';
import Stick from '../../shared/hideseek/Stick.jsx';
import Face from './Face.jsx';
import { behind } from '../../shared/hideseek/camera.js';
import { ahead } from '../../shared/hideseek/map.js';
import { glide, turn as turnTo } from '../../shared/hideseek/moves.js';
import { play, wakeSound } from './sounds.js';
import { useAwake } from '../../shared/awake.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import { secs, useNow } from '../../shared/time.js';
import Ending from './Ending.jsx';
import './night.css';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DARK = mapFor('frog').solid; // what the camera can't go through: trees, but not the pond

export default function NightPhone({ game, send, live, onChangePlayer }) {
  const x = game.extra ?? {};
  const me = game.you;
  const mine = x.players?.[me];
  useAwake(); // the children hold still while the lantern moves
  if (['hide', 'seek', 'sneak'].includes(x.phase)) return <Play key={me} game={game} x={x} me={me} send={send} live={live} />;

  const over = x.phase === 'over';
  const wasSeeker = over && x.seeker === me;
  return (
    <div className="phone nt-phone" style={{ '--me': mine?.color }}>
      <div className="phone-head">
        <span>
          <i className="nt-dot" /> {mine?.name}
        </span>
        <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
          👤
        </button>
      </div>
      {over && (
        <>
          <Ending winner={x.winner} />
          {!wasSeeker && x.winner === 'children' && x.is[me] ? <Face who={x.is[me]} color={mine?.color} /> : <img className="nt-ending" src={`/night/win-${x.winner}.webp`} alt="" />}
          <div className="nt-title big">{x.winner === 'children' ? 'The children win! 🌙' : 'The Seeker wins! 🏮'}</div>
          <p className="phone-msg">{x.why}</p>
        </>
      )}
      {mine && <Pick x={x} me={me} again={over} onPick={(id) => send({ type: 'player', action: 'creature', arg: id })} />}
    </div>
  );
}

// Which child do you want to be?
function Pick({ x, me, again, onPick }) {
  const wish = x.wish?.[me] ?? null;
  const next = x.picked?.[0] === me;
  return (
    <>
      <div className="nt-title">{next ? 'You’re the Seeker' : again ? 'Next game: who are you?' : 'Who are you tonight?'}</div>
      <p className="muted">{next ? 'You carry the lantern and look for the children.' : 'Everybody can do something else. If you’re the Seeker, you carry the lantern instead.'}</p>
      {!next && (
        <div className="nt-cast">
          {G.IDS.map((id) => {
            const c = G.CREATURES[id];
            const by = x.wish.findIndex((w) => w === id);
            const taken = by >= 0 && by !== me;
            return (
              <button key={id} type="button" className={wish === id ? 'on' : ''} disabled={taken} aria-pressed={wish === id} onClick={() => onPick(id)}>
                <img src={`/night/${id}.webp`} alt="" width="200" height="240" />
                <b>{G.fullName(id)}</b>
                <span>{taken ? `${x.players[by].name} took this one` : c.can}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- in the forest

const RUSTLE = 0.6; // meters from one step in the leaves to the next

function Play({ game, x, me, send, live }) {
  const canvasRef = useRef(null);
  const seeker = x.seeker === me;
  const who = x.is[me];
  const mySecret = game.secret ?? {};
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [big, setBig] = useState(false); // the map
  const [note, setNote] = useState(null);
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(150, true, clock);
  const grid = useMemo(() => (x.light ? unpackGrid(x.light) : null), [x.light]);
  const [calling, setCalling] = useState(false); // the raven, picking areas for its decoy call
  const latest = useRef({});
  latest.current = { x, grid, secret: mySecret, send, seeker, who, flat: no3d != null };
  const ctl = useRef(null);
  const tell = (action, arg) => send({ type: 'player', action, arg });
  const say = (text) => setNote({ text, at: Date.now() });
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 2400);
    return () => clearTimeout(t);
  }, [note]);

  // ---- where I am. It works without the 3D too.
  useEffect(() => {
    const c = {
      p: null, // { x, z, yaw, mv, fix, air }
      yaw: 0, // where I'm looking
      pitch: 0,
      joy: { x: 0, y: 0 },
      walked: 0, // meters this turn
      rustled: 0, // meters since the last rustle
      far: [], // everybody else, as the TV last said
      drawn: [],
      sentAt: 0,
      sentAs: '',
      rid: null,
      turn: null,
      looked: 0, // when I last looked around myself
    };
    ctl.current = c;
    window.__night = c; // for tests
    const tellTV = (action, arg) => latest.current.send({ type: 'player', action, arg });
    const mayWalk = () => {
      const { x: g, seeker: s, secret } = latest.current;
      return !s && ['hide', 'sneak'].includes(g.phase) && !g.frozen[me] && !g.done[me] && !(g.phase === 'sneak' && !(secret.budget > 0));
    };
    c.left = () => (latest.current.x.phase === 'sneak' ? Math.max(0, (latest.current.secret.budget ?? 0) - c.walked) : null);
    c.at = () => {
      const { p } = c;
      c.sentAt = performance.now();
      c.sentAs = pack(p).join();
      tellTV('at', { r: c.rid, t: latest.current.x.turn, p: pack(p) });
    };

    const hear = (msg) => {
      const { x: g } = latest.current;
      if (msg?.k !== 'at' || msg.r !== g.rid) return;
      msg.p.forEach((raw, i) => {
        const a = raw && unpack(raw);
        if (i !== me) {
          c.far[i] = a;
          return;
        }
        if (!a) return;
        // Placed by the TV: at the start, when a move didn't count, and while the lantern is out.
        const placed = !c.p || c.rid !== g.rid || a.fix !== c.p.fix;
        if (!placed && g.phase !== 'seek' && !g.frozen[me]) return;
        if (!c.p) c.yaw = a.yaw;
        c.p = { ...a, yaw: placed ? a.yaw : c.p.yaw, air: null };
        c.air = null;
        c.flying = a.air && latest.current.who === 'bat' && g.phase === 'sneak';
        c.p.air = c.flying;
        if (placed && msg.w != null && msg.t === g.turn) c.walked = msg.w;
      });
    };
    live.hear = hear;

    // The bat takes off, and then I steer it over anything until it lands.
    c.fly = () => {
      const { x: g, secret } = latest.current;
      if (c.flying) return void c.land();
      if (!c.p || !mayWalk() || c.air || secret.rest || g.phase !== 'sneak' || !(c.left() > 0.1)) return;
      c.at();
      tellTV('fly', { r: c.rid });
      c.flying = true;
      c.p.air = true;
    };
    // It comes down right here, or on the closest spot that's dark and has room.
    c.land = (then) => {
      const { p } = c;
      if (!c.flying || c.air) return;
      const to = settle(mapFor('bat'), latest.current.grid, p) ?? p;
      c.at();
      c.air = { from: { x: p.x, z: p.z }, to, t: 0, long: 0.2 + Math.hypot(to.x - p.x, to.z - p.z) * 0.2, landed: then ?? (() => {}) };
    };

    // The frog: out of the water, to where I'm looking. It takes no steps.
    c.canLeap = () => Boolean(latest.current.secret.canLeap && latest.current.x.phase === 'sneak' && c.p && !c.air && inPond(c.p));
    c.leap = () => {
      const { x: g, grid: light, secret, flat } = latest.current;
      if (!c.canLeap() || g.frozen[me] || !(secret.budget > 0)) return;
      c.at();
      const yaw = flat ? c.p.yaw : c.yaw; // on the flat map: the way I last walked
      const to = leap(light, c.p, yaw, config.frog);
      if (!to) {
        say('No dark spot to land on over there. Look another way!');
        return;
      }
      if (g.done[me]) tellTV('done', { r: c.rid, on: false });
      tellTV('leap', { r: c.rid, yaw });
      play('leap');
      c.air = { from: { x: c.p.x, z: c.p.z }, to, t: 0, long: leapTime(to.far), arc: true };
      c.p.yaw = yaw;
    };

    let raf = 0;
    let last = performance.now();
    let spent = null;
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.12, (t - last) / 1000);
      last = t;
      const { x: g, grid: light, who: is, secret, seeker: s, flat } = latest.current;
      if (c.rid !== g.rid) {
        Object.assign(c, { rid: g.rid, p: null, far: [], drawn: [], air: null, flying: false, walked: 0, turn: null, phase: null });
      }
      if (c.phase !== g.phase || c.turn !== g.turn) {
        if (g.phase === 'sneak') {
          c.walked = 0;
          spent = null;
        }
        Object.assign(c, { phase: g.phase, turn: g.turn, air: null, flying: false });
        if (c.p) c.p.air = null;
        tellTV('sync', { r: c.rid });
      }
      const { p, joy } = c;
      if (flat) c.yaw = 0; // on the flat map, up is up
      if (p) {
        p.mv = 0;
        const push = Math.min(1, Math.hypot(joy.x, joy.y));
        if (c.air) {
          const a = c.air;
          a.t += dt;
          const k = Math.min(1, a.t / a.long);
          Object.assign(p, { x: a.from.x + (a.to.x - a.from.x) * k, z: a.from.z + (a.to.z - a.from.z) * k, air: k < 1 && (a.arc ? 0.1 + Math.sin(Math.PI * k) * 0.9 : 1), mv: 1 });
          if (k === 1) {
            c.air = null;
            if (a.landed) {
              c.flying = false;
              p.air = null;
              tellTV('land', { r: c.rid, p: pack(p) });
              a.landed();
            } else c.at();
          }
        } else if (push > 0.12) {
          if (!flat) c.yaw -= joy.x * dt * 1.1; // one thumb is enough: pushing sideways turns you too
          const [fx, fz] = ahead(c.yaw);
          const pace = config.speed * (c.flying ? config.bat.speed : 1);
          const [vx, vz] = [(fx * -joy.y - fz * joy.x) * pace, (fz * -joy.y + fx * joy.x) * pace];
          p.yaw = turnTo(p.yaw, Math.atan2(-vx, -vz), 1 - Math.exp(-dt * 12));
          if (mayWalk() && light && (g.phase === 'hide' || c.left() > 0.02)) {
            const was = { x: p.x, z: p.z };
            // No further than the steps that are left
            const long = Math.hypot(vx, vz) * dt;
            const cost = c.flying ? config.bat.cost : 1;
            const k = g.phase === 'hide' ? 1 : Math.min(1, c.left() / (long * cost));
            if (c.flying) soar(p, vx, vz, dt * k);
            else if (sneak(mapFor(is), light, p, vx, vz, dt * k)) c.blocked = t;
            const d = Math.hypot(p.x - was.x, p.z - was.z);
            if (g.phase === 'sneak') c.walked += d * cost;
            p.mv = d > 0.001 ? 1 : 0;
            // Leaves rustle under my own feet. Only here: the TV would give away that somebody's walking.
            if (!c.flying) c.rustled += d;
            if (c.rustled > RUSTLE) {
              c.rustled = 0;
              play('rustle');
            }
          }
        }
        if (c.flying && !c.air && c.left() <= 0.03) c.land();
        // Out of steps: that's it for this turn.
        if (g.phase === 'sneak' && !c.air && !c.flying && mayWalk() && c.left() <= 0.03 && !c.canLeap() && spent !== secret.budget) {
          spent = secret.budget;
          c.at();
          tellTV('done', { r: c.rid, on: true });
        }
        // Tell the TV, about ten times a second and only when something changed.
        if (!s && !c.air && ['hide', 'sneak'].includes(g.phase) && !g.frozen[me] && t - c.sentAt > 95 && (pack(p).join() !== c.sentAs || t - c.sentAt > 1500)) c.at();
      }
      for (let i = 0; i < g.players.length; i++) {
        if (i === me) c.drawn[i] = p && { ...p, moving: Boolean(p.mv) };
        else c.drawn[i] = c.far[i] ? glide(c.drawn[i], c.far[i], dt) : null;
      }
      c.show?.(dt, t);
    };
    raf = requestAnimationFrame(frame);

    const keys = {};
    const steer = () => (c.joy = { x: (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y: (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) });
    const press = (on) => (e) => {
      const k = e.key.toLowerCase();
      if (!['w', 'a', 's', 'd'].includes(k) && !k.startsWith('arrow')) return;
      if (on === Boolean(keys[k])) return;
      keys[k] = on;
      steer();
    };
    const [down, up] = [press(true), press(false)];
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
      ctl.current = null;
    };
  }, [me, live]);

  // ---- and the 3D
  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Forest(canvas, { phone: true }));
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, (gone) => gone && setNo3d(gone));
    const c = ctl.current;
    c.stage = stage;
    let heading = null;
    c.show = (dt, t) => {
      const { x: g, grid: light, secret, seeker: s } = latest.current;
      if (light) stage.setLantern(g.at, g.level, light);
      stage.setFlies(g.flies, g.turn, g.is[me] === 'wood' ? c.p : null);
      stage.setMeet(secret.meet?.tree ?? null);
      const open = s && G.choices(g);
      stage.setHeard(G.heard(g));
      stage.setWays(g.at, open ? ways(g.at, open) : [], g.pick);
      stage.setKids(
        g.players.map((p, i) => {
          const a = c.drawn[i];
          return g.is[i] ? { ...(a ?? AWAY), who: g.is[i], color: p.color, name: p.name, frozen: Boolean(g.frozen[i]), wet: Boolean(a) && g.is[i] === 'frog' && inPond(a), tag: i !== me, hide: !a || (i === me && c.dist < 0.5) } : null;
        }),
        dt
      );
      stage.tick(dt);
      let from;
      let far = 1.94;
      if (s) {
        // Behind the lantern, turning along with the trail unless I'm looking around myself
        const l = stage.lantern.position;
        from = [l.x, 1.45, l.z];
        far = 3.6;
        const key = `${g.rid}|${g.prev}|${g.at}`;
        if (heading?.key !== key) {
          const [a, b] = [g.prev == null ? null : stones[g.prev], stones[g.at]];
          const [mx, mz] = [SIZE[0] / 2 - l.x, SIZE[1] / 2 - l.z];
          heading = { key, yaw: a ? Math.atan2(-(b.x - a.x), -(b.y - a.y)) : Math.atan2(-mx, -mz) };
          if (!a) c.yaw = heading.yaw;
        }
        if (g.phase === 'seek' && t - c.looked > 2500) c.yaw = turnTo(c.yaw, heading.yaw, 1 - Math.exp(-dt * 1.8));
      } else if (c.p) {
        c.high = (c.high ?? 0) + ((c.flying ? 1.05 : c.air ? 0.6 : 0) - (c.high ?? 0)) * (1 - Math.exp(-7 * dt));
        from = [c.p.x, 0.62 + c.high, c.p.z];
      }
      else {
        const [lx, lz] = toWorld(stones[g.at].x, stones[g.at].y);
        from = [lx, 0.62, lz];
      }
      const view = behind(DARK, from, c.yaw, clamp(c.pitch - 0.22, -1.2, 0.5), far, c.dist, dt);
      c.dist = view.dist;
      stage.draw(view, dt);
    };
    return () => {
      c.show = null;
      c.stage = null;
      unwatch();
      stage.dispose();
    };
  }, [me, live]);

  // ---- a finger on the picture looks around
  const touch = useRef(null);
  const onDown = (e) => {
    wakeSound();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onMove = (e) => {
    const [c, t] = [ctl.current, touch.current];
    if (!c || t?.id !== e.pointerId) return;
    c.yaw -= (e.clientX - t.x) * 0.0065;
    c.pitch = clamp(c.pitch - (e.clientY - t.y) * 0.0055, -0.9, 0.7);
    c.looked = performance.now();
    Object.assign(t, { x: e.clientX, y: e.clientY });
  };
  const onUp = () => (touch.current = null);

  const c = ctl.current;
  const frozen = Boolean(x.frozen[me]);
  const done = Boolean(x.done[me]);
  const walking = !seeker && !frozen && ['hide', 'sneak'].includes(x.phase);
  const flies = x.flies.filter((f) => f.gone == null).length;
  const time = Math.max(0, (x.endsAt ?? 0) - now);
  const left = c?.left();
  const total = Math.max(x.steps, mySecret.budget ?? 0);
  const inTheWay = c?.blocked && performance.now() - c.blocked < 500;
  const heard = G.heard(x);
  const calls = calling && who === 'raven' && walking && x.phase === 'sneak' && !G.pingIn(x);
  // The raven taps the part of the forest where the Seeker should hear somebody. The same one again takes it back.
  const call = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    tell('decoy', { r: x.rid, area: G.areaAt(((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H) });
  };
  const map = () => ({
    at: x.at,
    grid,
    flies: x.flies,
    turn: x.turn,
    meet: mySecret.meet?.tree,
    kids: (ctl.current?.drawn ?? []).map((a, i) => a && x.is[i] && { ...a, yaw: i === me ? ctl.current.yaw : a.yaw, color: x.players[i].color, frozen: x.frozen[i], me: i === me }).filter(Boolean),
    ways: open ? ways(x.at, open) : [],
    pick: x.pick,
    heard,
    areas: calls ? config.ping.cols * config.ping.rows : 0,
    decoy: mySecret.decoy,
  });
  const open = seeker ? G.choices(x) : null;
  const meet = mySecret.meet;
  const far = meet && c?.p ? Math.max(0, Math.hypot(toWorld(hides[meet.tree].x, 0)[0] - c.p.x, toWorld(0, hides[meet.tree].y)[1] - c.p.z) - toWorld(hides[meet.tree].r, 0)[0]) : 0;

  let status;
  if (seeker && heard && !x.roll) status = heard.length ? 'You hear children! They’re somewhere in the red parts.' : 'You listen… but it’s quiet.';
  else if (seeker) status = x.phase === 'hide' ? 'The children are hiding. Take a look around!' : x.phase === 'sneak' ? 'The children are sneaking around in the dark…' : x.fork ? 'Which way? Pick a number!' : x.roll ? (x.roll.left ? `${x.roll.left} steps to go` : 'The lantern stops here') : open ? 'Pick a way if you like, then roll' : 'Roll the dice!';
  else if (frozen && who === 'stone') status = G.thaw(x, me) ? `You’re frozen! You melt free in ${G.thaw(x, me)} ${G.thaw(x, me) === 1 ? 'round' : 'rounds'}, or a friend wakes you.` : 'You’re frozen! You melt free as soon as it’s dark here.';
  else if (frozen) status = 'You’re frozen! A friend has to come and wake you.';
  else if (x.phase === 'hide') status = done ? 'Hidden! Waiting for the others…' : 'Find a dark spot behind something!';
  else if (x.phase === 'seek') status = mySecret.under ? 'You’re under water. The light can’t get you!' : 'Hold still! The Seeker is moving…';
  else status = done ? 'Done! Waiting for the others…' : flies ? 'Catch the fireflies. Stay out of the light!' : 'Now meet at one hiding place, all of you!';

  const flying = Boolean(c?.flying) && x.phase === 'sneak';
  if (flying) status = 'You’re flying! It takes fewer steps. Land in the dark.';

  const act = () => {
    if (who === 'bat') c?.fly();
    if (who === 'frog') c?.leap();
    if (who === 'raven') setCalling(!calling);
  };
  const ability = G.CREATURES[who]?.button;
  const decoys = mySecret.decoy ?? [];
  const cant = who === 'bat' ? !flying && mySecret.rest > 0 : who === 'raven' ? G.pingIn(x) > 0 : !c?.canLeap();
  return (
    <div className={`nt-play ${frozen ? 'frozen' : ''} ${no3d != null ? 'flat' : ''}`} style={{ '--me': x.players[me].color }}>
      {no3d == null ? (
        <canvas ref={canvasRef} className="nt-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      ) : (
        <div className="nt-flat">
          <FlatMap get={map} onClick={calls ? call : undefined} label="The forest from above" />
          <p>This browser isn’t drawing 3D right now, so here’s the flat map. {bringBack3D(no3d)}</p>
        </div>
      )}
      <div className="nt-hud">
        <span className="nt-chip who">
          {seeker ? '🏮 Seeker' : `${G.CREATURES[who]?.icon} ${G.CREATURES[who]?.name}`}
        </span>
        <span className="nt-chip">✨ {flies}</span>
        <span className={`nt-chip ${time < 10000 && (walking || (open && !x.roll)) ? 'low' : ''}`}>⏱ {secs(time)}</span>
      </div>
      <div className="nt-status" key={status}>
        {status}
      </div>
      {!seeker && x.phase === 'sneak' && !frozen && (
        <div className="nt-steps" role="meter" aria-label="Steps left" aria-valuemin="0" aria-valuemax={total} aria-valuenow={Math.round(left ?? 0)}>
          <i style={{ width: `${clamp(((left ?? 0) / total) * 100, 0, 100)}%` }} />
          <b>👣 {(left ?? 0).toFixed(1)} m left</b>
        </div>
      )}
      {no3d == null && <FlatMap get={map} className={big || calls || (seeker && heard && !x.roll) ? 'big' : 'small'} onClick={calls ? call : () => setBig(!big)} label={calls ? 'Map. Tap where the Seeker should hear somebody' : 'Map. Tap to make it bigger or smaller'} />}
      {(note || inTheWay) && <div className="nt-note">{note?.text ?? 'The light is in the way'}</div>}
      {meet && walking && (
        <div className="nt-meet">
          📍 {x.players[meet.by].name}: meet at {nameOf(meet.tree)} <b>{far < 0.9 ? 'You’re there!' : `${far.toFixed(0)} m`}</b>
        </div>
      )}

      {!seeker && (
        <>
          {walking && !done && <Stick ctl={ctl} className="nt-stick" onTouch={wakeSound} />}
          <div className="nt-right">
            {ability && walking && x.phase === 'sneak' && (
              <button type="button" className={`nt-round ${calls || flying || decoys.length ? 'on' : ''}`} disabled={cant || (done && who === 'bat')} onClick={act} aria-label={G.CREATURES[who].can}>
                {G.CREATURES[who].icon}
                <em>{flying ? 'Land' : who === 'bat' && mySecret.rest > 0 ? `in ${mySecret.rest}` : who === 'raven' && G.pingIn(x) ? `in ${G.pingIn(x)}` : ability}</em>
              </button>
            )}
            {walking && c?.p && (
              <button type="button" className={`nt-round ${meet?.tree === nearestTree(c.p) ? 'on' : ''}`} onClick={() => tell('meet')} aria-label="Meet at the hiding place next to me">
                📍<em>Meet here</em>
              </button>
            )}
            {walking && (
              <button type="button" className={`nt-round big ${done ? 'on' : ''}`} onClick={() => (flying ? c.land(() => tell('done', { r: x.rid, on: true })) : tell('done', { r: x.rid, on: !done }))} disabled={done && x.phase === 'sneak' && !(left > 0.05)} aria-label={done ? 'I’m not done yet' : 'I’m done'}>
                {done ? '✓' : '👍'}
                <em>{done ? 'Done' : x.phase === 'hide' ? 'Hidden' : 'I’m done'}</em>
              </button>
            )}
          </div>
          {calls && (
            <div className="nt-call">
              <b>{decoys.length < config.raven.decoys ? `Tap ${decoys.length ? 'one more part' : `${config.raven.decoys} parts`} where the Seeker should hear somebody` : 'The Seeker will hear somebody there. Tap one again to take it back.'}</b>
              <button type="button" className="btn small" onClick={() => setCalling(false)}>
                {decoys.length ? 'OK' : 'Not now'}
              </button>
            </div>
          )}
        </>
      )}
      {seeker && x.phase === 'seek' && (
        <div className="nt-seek">
          {x.roll && (
            <div className="nt-dice">
              {x.roll.dice.map((n, i) => (
                <i key={i} className={`nt-die d${n}`} aria-label={n} />
              ))}
            </div>
          )}
          {open && (
            <div className="nt-ways">
              {ways(x.at, open).map((w) => (
                <button key={w.id} type="button" className={x.pick === w.id ? 'on' : ''} onClick={() => tell('way', w.id)} aria-label={`Way ${w.n}`} aria-pressed={x.pick === w.id}>
                  {w.n}
                </button>
              ))}
            </div>
          )}
          {!x.roll && (
            <button type="button" className="btn primary nt-roll" onClick={() => tell('roll')}>
              🎲 Roll
            </button>
          )}
        </div>
      )}
      {x.phase === 'hide' && now - x.startAt < 4500 && (
        <div className="nt-big">
          <b>{seeker ? 'You’re the Seeker' : `You’re ${G.fullName(who)}`}</b>
          <span>{seeker ? 'Freeze every child in the light of your lantern' : G.CREATURES[who].can}</span>
        </div>
      )}
      {x.phase === 'sneak' && !seeker && !frozen && now - x.startAt < 1600 && (
        <div className="nt-big">
          <b>Sneak!</b>
        </div>
      )}
    </div>
  );
}

