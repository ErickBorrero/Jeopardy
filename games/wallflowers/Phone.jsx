// A player's phone. Hiders see themselves from behind, paint their own skin and pose; seekers look
// through their own eyes and spray. The phone moves right away and tells the TV where it is; the TV
// decides what counts (who was found, whose whistle, when it's over).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import { hasClutter, placeOf } from './place.js';
import { LOW, RADIUS, SHORT, SLIM, SMALL, TALL, ahead, fits, groundAt, openSide, rayBoxes, roomAt, walk, wallBehind, wallNear } from '../../shared/hideseek/map.js';
import { Stage, lookFrom } from './world.js';
import { BLANK, POSES } from '../../shared/hideseek/bud.js';
import Stick from '../../shared/hideseek/Stick.jsx';
import { VoteOnPhone } from '../../shared/hideseek/MapVote.jsx';
import { eyes, glide, hexRgb, lasted, pack, unpack } from './actor.js';
import { BOOST } from './game.js';
import { settle, turned } from './poses.js';
import { play, wakeSound } from './sounds.js';
import { useAwake } from '../../shared/awake.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import { secs, useNow } from '../../shared/time.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './wallflowers.css';

const css = ([r, g, b]) => `rgb(${r},${g},${b})`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The brushes and the painting camera go by the hiders' size, so there's always as much of you on the screen.
const BRUSHES = { S: 0.025 * SMALL, M: 0.06 * SMALL, L: 0.12 * SMALL };
const ZOOM = { near: 0.75 * SMALL, start: 1.95 * SMALL, far: 4 };
const shade = (c, k) => c.map((v) => Math.round(clamp(k > 0 ? v + (255 - v) * k : v * (1 + k), 0, 255)));

// stageRef: only when it's played right on the phone. The computer players are painted with its house.
export default function WallflowersPhone({ game, send, live, onChangePlayer, stageRef }) {
  const x = game.extra ?? {};
  const me = game.you;
  const players = x.players ?? [];
  const mine = players[me];
  useAwake(); // hiders hold still for minutes without touching the screen
  const clutter = x.clutter !== false;
  const mapOf = useCallback((id) => placeOf(id, clutter), [clutter]);
  if (x.phase === 'hide' || x.phase === 'seek') return <Play key={me} game={game} x={x} me={me} send={send} live={live} stageRef={stageRef} map={mapOf(x.map)} />;

  const wrap = (body) => (
    <div className="phone wf-phone" style={{ '--me': mine?.color }}>
      <div className="phone-head">
        <span>
          <i className="wf-dot" /> {mine?.name} · <b>{x.scores?.[me] ?? 0} pts</b>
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
        <div className="wf-title">Get ready, {mine?.name}!</div>
        <p className="phone-msg">The rules are on the TV.</p>
        <div className="wf-how">
          <p>
            <b>Left thumb</b> walks
          </p>
          <p>
            <b>Drag</b> anywhere else to look
          </p>
          <p>
            <b>🎨</b> opens your paints: pick a color off the wall, then rub it on yourself
          </p>
          <p>
            <b>💦</b> is for seekers: point and spray
          </p>
        </div>
        <button className="btn" onClick={wakeSound}>
          🔊 Tap here so your phone can whistle
        </button>
      </>
    );
  }
  if (x.phase === 'vote') return wrap(<VoteOnPhone game={game} send={send} getMap={mapOf} isTidy={(id) => !clutter && hasClutter(id)} />);
  if (x.phase === 'over') {
    const won = x.winners?.includes(me);
    return wrap(
      <>
        {won && <Celebration duration={7000} fireworks={false} />}
        <div className="wf-title big">{won ? 'You win! 🏆' : `${(x.winners ?? []).map((i) => players[i]?.name).join(' & ')} wins!`}</div>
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
      <div className="wf-title big">{hid ? (found ? `Found after ${lasted(found.at)}` : 'Never found! 🌿') : `You found ${Object.values(x.found).filter((f) => f.by === me).length}`}</div>
      <p className="phone-msg">+{x.gained?.[me] ?? 0} points</p>
      <p className="muted">Look at the TV to see where everybody was 📺</p>
      {others.length > 0 && (
        <div className="wf-vote">
          <b>Best disguise?</b>
          <span className="muted">The winner gets {config.points.disguise} points</span>
          {others.map((i) => (
            <button key={i} className={`btn ${picked === i ? 'primary' : ''}`} style={{ '--me': players[i].color }} onClick={() => send({ type: 'player', action: 'vote', arg: i })}>
              <i className="wf-dot" /> {players[i].name} {picked === i && '✓'}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- in the house

function Play({ game, x, me, send, live, stageRef, map }) {
  const canvasRef = useRef(null);
  const loupeRef = useRef(null);
  const paintRef = useRef(null);
  const ctl = useRef(null);
  const role = x.roles[me];
  const seeker = role === 's';
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [paint, setPaint] = useState(false);
  const [poses, setPoses] = useState(false);
  const [tool, setTool] = useState('pick'); // move | pick | brush | part
  const [size, setSize] = useState('M');
  const [color, setColor] = useState(BLANK);
  const [recent, setRecent] = useState([]);
  const [pose, setPose] = useState('stand');
  const [note, setNote] = useState(null);
  const [heard, setHeard] = useState(null); // the last whistle: { at, from, near }
  const [cam, setCam] = useState(0); // found: which camera to watch
  const [tank, setTank] = useState(config.spray.tank);
  const [danger, setDanger] = useState(false);
  const [ouch, setOuch] = useState(0); // when I got sprayed, but I'm not out yet
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(200, true, clock);
  const latest = useRef({});
  latest.current = { x, role, paint, tool, size, color, cam, send, map };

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
      s.loadMap(map);
      return s;
    });
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, (gone) => gone && setNo3d(gone)); // the message takes the canvas away, so it stays
    const c = {
      stage,
      p: null, // where I am: { x, y, z, vy, yaw, pose, roll, mv, fix }. In a pose that moved me also
      // from: where I stood before, and leans: is there a wall behind me?
      yaw: 0, // where I'm looking
      pitch: 0,
      joy: { x: 0, y: 0 },
      jump: false,
      far: [], // everyone else, as the TV last said
      drawn: [],
      skins: [],
      undo: [],
      orbit: { yaw: 0, pitch: -0.15, dist: ZOOM.start, x: 0, y: 0 },
      duck: 0, // is the camera down under a table with me? 0 to 1, so it gets there smoothly
      sentAt: 0,
      sentAs: '',
      rid: null,
      tank: config.spray.tank, // sprays left in my bottle
      unheard: [], // when I sprayed, until the TV says that it heard
    };
    ctl.current = c;
    if (stageRef) stageRef.current = stage;
    window.__wf = c; // for tests
    const tell = (action, arg) => latest.current.send({ type: 'player', action, arg });
    const name = (i) => latest.current.x.players[i]?.name;
    const fill = (n) => {
      c.tank = n;
      setTank(n);
    };

    c.sendSkin = () => {
      clearTimeout(c.skinTimer);
      c.skinTimer = null;
      if (stage.buds[me]) tell('skin', { r: c.rid, s: stage.buds[me].save() });
    };
    c.skinSoon = () => {
      clearTimeout(c.skinTimer);
      c.skinTimer = setTimeout(c.sendSkin, 700);
    };

    const hear = (msg) => {
      if (!msg || msg.r !== latest.current.x.rid || c.rid !== msg.r) return;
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
            c.yaw = a.yaw;
            c.pitch = 0;
            setPose(a.pose);
          }
        });
        if (msg.w !== undefined) c.whistleIn = msg.w == null ? null : performance.now() + msg.w;
        if (msg.t !== undefined) {
          // The TV's count leaves out the sprays it hasn't heard of yet. After 3 seconds it never will.
          c.unheard = c.unheard.filter((at) => performance.now() - at < 3000);
          fill(latest.current.x.endless ? msg.t : msg.t - c.unheard.length);
        }
      } else if (msg.k === 'skin') {
        c.skins[msg.i] = msg.s;
        stage.buds[msg.i]?.load(msg.s);
      } else if (msg.k === 'ev') {
        if (msg.e === 'whistle' && msg.i !== me) {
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
        } else if (msg.e === 'splash') {
          if (msg.by === me) c.unheard.shift();
          stage.splash(msg.x, msg.y, msg.z, msg.out ? '#ffd23f' : '#7fd3ff', msg.hit != null ? 60 : 24);
          if (msg.hit == null) return;
          if (msg.again) {
            if (msg.by === me) say(`${name(msg.hit)} just got sprayed. Wait a second!`);
          } else if (msg.hit === me) {
            navigator.vibrate?.(msg.out ? [120, 60, 240] : [90, 50, 90]);
            play(msg.out ? 'found' : 'hit');
            if (!msg.out) {
              // Run! Nobody can walk with the paints open.
              setPaint(false);
              setPoses(false);
              setOuch(Date.now());
            }
          } else if (msg.by === me) {
            navigator.vibrate?.(80);
            play(msg.out ? 'found' : 'hit');
            if (latest.current.x.sprays > 1) say(msg.out ? `You got ${name(msg.hit)}!` : `You sprayed ${name(msg.hit)}! ${msg.left} more to go`);
          }
        }
      }
    };
    live.hear = hear;

    c.setPose = (id) => {
      const { p } = c;
      if (!p) return;
      // Where I'd stand if I got up: where I was before I sat or lay down, or a step away from the wall.
      const [ax, az] = ahead(p.yaw);
      const stuck = p.pose === 'wall' || POSES[p.pose].room;
      const up = p.from ?? (stuck ? { x: p.x + ax * 0.25, z: p.z + az * 0.25 } : { x: p.x, z: p.z });
      const { tall, room } = POSES[id];
      let to = up;
      if (id === 'wall') {
        to = wallNear(map, p.pose === 'wall' ? p : { ...p, ...up });
        if (!to) {
          say('Get closer to a flat wall or cupboard');
          return;
        }
        to = { x: to.x, z: to.z, yaw: to.yaw, vy: 0 };
      } else if (room) {
        to = settle(map, { ...p, ...up }, POSES[id]);
        if (!to) {
          say('Not enough room for that here');
          return;
        }
        Object.assign(to, { from: up, vy: 0 });
      } else if (id !== 'rug' && !fits(map, up.x, p.y, up.z, Math.min(tall, SHORT), SLIM * 0.77)) {
        say('Not enough room for that here');
        if (!stuck) return;
        id = 'tuck';
      }
      Object.assign(p, { from: null, leans: false }, to);
      p.pose = id;
      p.roll = 0;
      p.mv = 0;
      setPose(id);
      // Look at my front, not at the inside of the wall.
      if (id === 'wall' || id === 'rug' || room) {
        c.yaw = p.yaw + Math.PI;
        c.pitch = id === 'rug' ? -0.6 : room ? -0.15 : 0;
      }
      if (latest.current.paint) c.frame();
    };
    // Slide a pose along: up and down the wall, or turn it.
    c.nudge = (dy, turn) => {
      const { p } = c;
      if (!p) return;
      if (dy && p.pose === 'wall') {
        const y = clamp(p.y + dy, groundAt(map, p.x, 0, p.z, SLIM), map.height - SHORT - 0.14);
        if (wallBehind(map, p, y)) p.y = y;
        else say('Nothing to hold on to there');
      }
      if (turn) {
        const pose = POSES[p.pose];
        if (p.pose === 'wall' || p.pose === 'rug') p.roll = Math.atan2(Math.sin(p.roll + turn), Math.cos(p.roll + turn));
        else if (pose.room) {
          const to = turned(map, p, pose, turn);
          if (to) Object.assign(p, to);
          else say('Not enough room to turn here');
        } else p.yaw += turn;
      }
    };
    // Point the painting camera at my front.
    c.frame = () => {
      const { p } = c;
      if (!p) return;
      const pitch = p.pose === 'rug' ? -1.1 : POSES[p.pose].room ? -0.35 : -0.12;
      c.orbit = { yaw: openSide(map, p, pitch, ZOOM.start).yaw, pitch, dist: ZOOM.start, x: 0, y: 0 };
      c.dist = null;
    };
    // Painting camera: turn around me, slide sideways, zoom. dx, dy: pixels.
    c.turn = (dx, dy) => {
      c.orbit.yaw -= dx * 0.009;
      c.orbit.pitch = clamp(c.orbit.pitch - dy * 0.007, -1.45, 0.9);
    };
    c.slide = (dx, dy) => {
      const k = (c.dist ?? c.orbit.dist) / (canvasRef.current?.clientHeight || 700);
      c.orbit.x = clamp(c.orbit.x - dx * k, -1.2, 1.2);
      c.orbit.y = clamp(c.orbit.y + dy * k, -0.6, 1.2);
    };
    c.zoom = (k) => (c.orbit.dist = clamp(c.orbit.dist * k, ZOOM.near, ZOOM.far));
    // A second finger landed: the first one was never meant to paint.
    c.dropStroke = () => {
      const was = c.undo.pop();
      if (!was) return;
      stage.buds[me].image.data.set(was);
      stage.buds[me].painted();
    };
    c.stroke = (nx, ny, first) => {
      const b = stage.buds[me];
      const { tool: t, size: s, color: col } = latest.current;
      const hit = b.touch(stage.aim(nx, ny));
      if (!hit) return false;
      if (first) {
        c.undo.push(b.image.data.slice());
        if (c.undo.length > 15) c.undo.shift();
      }
      if (t === 'part') {
        if (first) b.fill(col, hit.part);
      } else b.dab(hit.point, hit.normal, BRUSHES[s], col);
      c.skinSoon();
      return true;
    };
    c.keep = () => {
      c.undo.push(stage.buds[me].image.data.slice());
      if (c.undo.length > 15) c.undo.shift();
    };
    c.fillAll = (col) => {
      c.keep();
      stage.buds[me].fill(col);
      c.skinSoon();
    };
    c.undoLast = () => {
      const was = c.undo.pop();
      if (!was) return;
      stage.buds[me].image.data.set(was);
      stage.buds[me].painted();
      c.skinSoon();
    };
    c.help = () => {
      if (!c.p) return;
      c.keep();
      stage.blend(me, { ...c.p, moving: false });
      c.skinSoon();
    };
    c.spray = () => {
      const { x: g, role: r } = latest.current;
      // An empty bottle does nothing and makes no sound. (Its button is off, but a tap still gets through to here.)
      if (r !== 's' || c.tank < 1) return;
      if (!g.endless) {
        fill(c.tank - 1);
        c.unheard.push(performance.now());
      }
      const hiders = g.phase === 'seek' ? g.roles.map((q, i) => (q === 'h' ? i : -1)).filter((i) => i >= 0) : [];
      // A little forgiving: five spots close to the middle of the screen
      const spots = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.04], [0, -0.04]];
      let hit = null;
      for (const [a, b] of spots) if (!hit) hit = stage.budUnder(a, b, config.spray.reach, hiders);
      const ray = stage.aim(0, 0);
      const wall = ray.intersectObjects(stage.house, false)[0];
      const at = ray.ray.at(Math.min(hit?.distance ?? Infinity, wall?.distance ?? Infinity, config.spray.reach), ray.ray.origin.clone());
      tell('spray', { r: c.rid, hit: hit?.i ?? null, at: [at.x, at.y, at.z].map((v) => Math.round(v * 100) / 100) });
      play('spray');
      navigator.vibrate?.(20);
    };

    let raf = 0;
    let last = performance.now();
    let warned = false;
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.12, (t - last) / 1000);
      last = t;
      const { x: g, role: r, paint: painting, cam: watch } = latest.current;
      if (c.rid !== g.rid) {
        c.rid = g.rid;
        c.p = null;
        c.far = [];
        c.drawn = [];
        c.skins = [];
        c.undo = [];
        c.unheard = [];
        c.phase = null;
        stage.setPlayers(g.players);
        setPaint(false);
        setPoses(false);
        setPose('stand');
        fill(config.spray.tank);
      }
      if (c.phase !== g.phase) {
        // Also after a refresh: ask for everybody's paint (a seeker only gets the hiders' once the hunt is on).
        if (c.phase === 'hide' && r === 'h' && c.skinTimer) c.sendSkin();
        c.phase = g.phase;
        tell('sync', { r: c.rid });
        if (g.phase === 'seek' && r === 's') play('go');
      }
      stage.buds.forEach((b, i) => {
        const s = g.roles[i] === 's';
        if (b.seeker !== s || !b.dressed) {
          b.dressed = true;
          b.setSeeker(s);
          if (s) b.fill(hexRgb(g.players[i].color));
        }
      });

      const { p, joy } = c;
      if (p && r !== 'x') {
        const push = Math.min(1, Math.hypot(joy.x, joy.y));
        const moving = push > 0.12 && !painting;
        if (moving && p.pose !== 'stand' && p.pose !== 'tuck' && push > 0.35) c.setPose('stand');
        const free = p.pose === 'stand' || p.pose === 'tuck';
        const speed = p.pose === 'tuck' ? config.speed.tucked : r === 's' ? config.speed.seeker : config.speed.hider;
        const size = r === 's' ? { tall: TALL, r: RADIUS, up: BOOST } : { tall: p.pose === 'tuck' ? LOW : SHORT, r: SLIM };
        if (free) {
          let vx = 0;
          let vz = 0;
          if (moving) {
            const [fx, fz] = ahead(c.yaw);
            const side = r === 's' ? joy.x * 0.45 : joy.x;
            vx = (fx * -joy.y + -fz * side) * speed;
            vz = (fz * -joy.y + fx * side) * speed;
            // One thumb is enough: pushing sideways turns you too.
            c.yaw -= joy.x * dt * (r === 's' ? 1.9 : 1.1);
            if (r !== 's' && Math.hypot(vx, vz) > 0.1) {
              const want = Math.atan2(-vx, -vz);
              p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * (1 - Math.exp(-dt * 12));
            }
          }
          if (r === 's') p.yaw = c.yaw;
          walk(map, p, vx, vz, dt, { ...size, jump: c.jump && !painting });
          p.mv = moving ? 1 : 0;
        } else p.mv = 0;
        c.jump = false;
        p.pitch = r === 's' ? c.pitch : 0;
      }

      // Where the camera is
      let view;
      const hide = [];
      const tags = r === 's' ? [] : g.players.map((_, i) => i).filter((i) => i !== me);
      if (r === 'x') {
        const seekers = g.roles.map((q, i) => (q === 's' ? i : -1)).filter((i) => i >= 0 && c.drawn[i]);
        const n = watch % (seekers.length + map.cams.length);
        if (n < seekers.length) {
          const a = c.drawn[seekers[n]];
          view = eyes(a, map);
          hide.push(seekers[n]);
        } else view = lookFrom(map.cams[n - seekers.length].at, map.cams[n - seekers.length].to);
      } else if (!p) view = lookFrom(map.cams[0].at, map.cams[0].to);
      else if (r === 's') {
        view = eyes({ ...p, yaw: c.yaw, pitch: c.pitch, bob: p.mv ? Math.sin(t / 95) * 0.018 : 0 }, map);
        hide.push(me);
      } else {
        const o = painting ? c.orbit : { yaw: c.yaw, pitch: c.pitch - 0.22, dist: 1.3 + SMALL, x: 0, y: 0 };
        if (p.pose === 'wall' || p.leans) {
          // Nothing to see behind a wall: stay on this side of it.
          const front = p.yaw + Math.PI;
          const off = Math.atan2(Math.sin(o.yaw - front), Math.cos(o.yaw - front));
          if (Math.abs(off) > 1.25) {
            o.yaw = front + Math.sign(off) * 1.25;
            if (!painting) c.yaw = o.yaw;
          }
        }
        const low = (p.pose === 'rug' ? 0.12 : p.pose === 'tuck' ? 0.35 : (POSES[p.pose].mid ?? 0.5)) * SMALL;
        let lift = 0;
        if (!painting) {
          // Under a table: look from under it too, or the table top is all you'd see.
          const roof = rayBoxes(map.solid, [p.x, p.y + low, p.z], [0, 1, 0], 0.8);
          c.duck = roof ? c.duck + (1 - c.duck) * Math.min(1, dt * 10) : 0;
          lift = roof ? 0.3 + (Math.min(0.3, roof.t - 0.06) - 0.3) * c.duck : 0.3;
          o.pitch += (Math.max(o.pitch, 0) - o.pitch) * c.duck;
        }
        const eye = [p.x, p.y + low + lift, p.z];
        const [fx, fz] = ahead(o.yaw);
        const back = [-fx * Math.cos(o.pitch), -Math.sin(o.pitch), -fz * Math.cos(o.pitch)];
        // Flat against a wall, start from just in front of it.
        const [ax, az] = ahead(p.yaw);
        const off = p.pose === 'wall' ? 0.1 : 0;
        const from = [eye[0] + ax * off - fz * o.x, eye[1], eye[2] + az * off + fx * o.x];
        from[1] = clamp(eye[1] + o.y, 0.06, map.height - 0.2);
        const hit = rayBoxes(map.solid, from, back, o.dist + 0.2);
        let d = Math.max(0.35, Math.min(o.dist, (hit?.t ?? Infinity) - 0.15));
        const y = from[1] + back[1] * d;
        if (y > map.height - 0.1) d *= (map.height - 0.1 - from[1]) / (y - from[1]);
        c.dist = c.dist == null || d < c.dist ? d : c.dist + (d - c.dist) * Math.min(1, dt * 5);
        view = { x: from[0] + back[0] * c.dist, y: Math.max(0.08, from[1] + back[1] * c.dist), z: from[2] + back[2] * c.dist, yaw: o.yaw, pitch: o.pitch, fov: painting ? 48 : 60 };
        // Keep me in the part of the screen the paint box doesn't cover.
        if (painting) Object.assign(view, window.innerWidth > window.innerHeight ? { shift: 152 / window.innerWidth } : { lift: (paintRef.current?.offsetHeight ?? 0) / 2 / window.innerHeight });
        if (c.dist < 0.4 && !painting) hide.push(me);
      }
      c.view = view;

      for (let i = 0; i < g.players.length; i++) {
        if (i === me && r !== 'x') c.drawn[i] = p && { ...p, moving: Boolean(p.mv) };
        else c.drawn[i] = c.far[i] ? glide(c.drawn[i], c.far[i], dt) : null;
      }
      stage.tick(dt, c.drawn);
      stage.draw({ ...view, hide, tags });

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
      if (r === 'h' && g.phase === 'seek' && p) {
        const close = g.roles.some((q, i) => q === 's' && c.far[i] && Math.hypot(c.far[i].x - p.x, c.far[i].z - p.z) < 4 && roomAt(map, c.far[i].x, c.far[i].z)?.id === roomAt(map, p.x, p.z)?.id);
        if (close !== warned) {
          warned = close;
          setDanger(close);
          if (close) navigator.vibrate?.(40);
        }
      } else if (warned) {
        warned = false;
        setDanger(false);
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
      } else if (k === 'f' && !e.repeat) c.spray();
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
      if (c.skinTimer) c.sendSkin();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
      if (live.hear === hear) live.hear = null;
      if (stageRef?.current === stage) stageRef.current = null;
      unwatch();
      stage.dispose();
      ctl.current = null;
    };
  }, [me, live, map, stageRef]);

  // ---- fingers on the picture: look around, or paint
  const touches = useRef(new Map());
  const spot = (e) => {
    const b = canvasRef.current.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, e.clientX - b.left, e.clientY - b.top];
  };
  const pickAt = (e) => {
    const [nx, ny, px, py] = spot(e);
    const got = ctl.current?.stage.colorUnder(nx, ny);
    const l = loupeRef.current;
    if (!got || !l) return null;
    l.style.display = 'block';
    l.style.background = css(got);
    l.style.left = `${px}px`;
    l.style.top = `${py}px`;
    return got;
  };
  const useColor = (col) => {
    setColor(col);
    setRecent((old) => [col, ...old.filter((o) => css(o) !== css(col))].slice(0, 7));
  };
  const hold = useRef(null);
  const hideLoupe = () => loupeRef.current && (loupeRef.current.style.display = 'none');
  // Painting with one finger: on my body it paints, anywhere else it turns the view. With 💧, a tap
  // picks a color, holding still brings up the magnifier, and a drag turns the view.
  // Two fingers always zoom and slide the view, whatever the tool.
  const onDown = (e) => {
    wakeSound();
    const c = ctl.current;
    if (!c) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const t = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, mode: 'look' };
    if (paint && touches.current.size === 0) {
      if (tool === 'pick') {
        t.mode = 'tap';
        const at = { clientX: e.clientX, clientY: e.clientY };
        hold.current = setTimeout(() => {
          if (t.mode !== 'tap') return;
          t.mode = 'pick';
          t.color = pickAt(at);
          navigator.vibrate?.(10);
        }, 230);
      } else if (tool !== 'move') {
        const [nx, ny] = spot(e);
        if (c.stroke(nx, ny, true)) Object.assign(t, { mode: 'paint', at: Date.now() });
      }
    } else if (paint) {
      clearTimeout(hold.current);
      hideLoupe();
      touches.current.forEach((o) => {
        if (o.mode === 'paint' && Date.now() - o.at < 350) c.dropStroke();
        o.mode = 'two';
      });
      t.mode = 'two';
    }
    touches.current.set(e.pointerId, t);
  };
  const onMove = (e) => {
    const c = ctl.current;
    const t = touches.current.get(e.pointerId);
    if (!c || !t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (t.mode === 'two') {
      const [a, b] = [...touches.current.values()].filter((o) => o.mode === 'two');
      if (a && b) {
        const was = Math.hypot(a.x - b.x, a.y - b.y);
        t.x = e.clientX;
        t.y = e.clientY;
        const is = Math.hypot(a.x - b.x, a.y - b.y);
        if (was > 10 && is > 10) c.zoom(was / is);
        c.slide(dx / 2, dy / 2);
      } else {
        // One of the two fingers lifted: the other one turns the view.
        t.x = e.clientX;
        t.y = e.clientY;
        c.turn(dx, dy);
      }
      return;
    }
    if (t.mode === 'tap') {
      if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) < 9) return;
      clearTimeout(hold.current);
      t.mode = 'look';
    }
    if (t.mode === 'pick') t.color = pickAt(e) ?? t.color;
    else if (t.mode === 'paint') {
      const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(dx, dy) / { S: 4, M: 7, L: 13 }[size])));
      const [nx, ny] = spot(e);
      const b = canvasRef.current.getBoundingClientRect();
      if (tool === 'brush') for (let i = 1; i <= n; i++) c.stroke(nx - ((dx / b.width) * 2 * (n - i)) / n, ny + ((dy / b.height) * 2 * (n - i)) / n, false);
    } else if (paint) c.turn(dx, dy);
    else {
      c.yaw -= dx * 0.0065;
      c.pitch = clamp(c.pitch - dy * 0.0055, -1.2, 1.1);
    }
    t.x = e.clientX;
    t.y = e.clientY;
  };
  const onUp = (e) => {
    const t = touches.current.get(e.pointerId);
    touches.current.delete(e.pointerId);
    clearTimeout(hold.current);
    if (t?.mode === 'tap' && e.type === 'pointerup') t.color = pickAt(e);
    hideLoupe();
    if ((t?.mode === 'pick' || t?.mode === 'tap') && t.color) {
      useColor(t.color);
      setTool('brush');
      play('pick');
      navigator.vibrate?.(15);
    }
  };

  const openPaint = () => {
    ctl.current?.frame();
    setPoses(false);
    setPaint(true);
  };
  const toStart = Math.max(0, (x.endsAt ?? 0) - now);
  const hiding = x.phase === 'hide';
  const left = x.roles.filter((r) => r === 'h').length;
  const whistle = ctl.current?.whistleIn != null ? Math.max(0, Math.ceil((ctl.current.whistleIn - performance.now()) / 1000)) : null;
  const ready = Boolean(x.ready?.[me]);
  const here = ctl.current?.p ? roomAt(map, ctl.current.p.x, ctl.current.p.z)?.name : '';
  // How many sprays I can still take: hearts, or a number when there are too many for a small screen.
  const lives = x.sprays - (x.hits?.[me] ?? 0);
  const hearts = x.sprays > 3 ? `❤️ ${lives}` : `${'❤️'.repeat(Math.max(0, lives))}${'🖤'.repeat(x.sprays - Math.max(0, lives))}`;
  const running = role === 'h' && Date.now() - ouch < 2600;

  if (no3d != null) {
    return (
      <div className="phone wf-phone">
        <p className="phone-msg">This browser isn’t drawing 3D right now. {bringBack3D(no3d)}</p>
      </div>
    );
  }
  const seekersN = x.roles.filter((r) => r === 's').length;
  const nudge = (label, icon, dy, turn) => (
    <button key={label} type="button" className="wf-round small" aria-label={label} onClick={() => ctl.current?.nudge(dy, turn)}>
      {icon}
    </button>
  );
  const turns = (
    <>
      {pose === 'wall' && [nudge('Up the wall', '▲', 0.12), nudge('Down the wall', '▼', -0.12)]}
      {nudge('Turn left', '↺', 0, 0.2)}
      {nudge('Turn right', '↻', 0, -0.2)}
    </>
  );
  return (
    <div className={`wf-play ${danger ? 'danger' : ''}`} style={{ '--me': x.players[me].color }}>
      <canvas ref={canvasRef} className="wf-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      <div ref={loupeRef} className="wf-loupe" />
      <div className="wf-hud">
        <span className="wf-chip who">{role === 'x' ? '💦 Found' : seeker ? '🔎 Seeker' : `🌱 ${x.sprays > 1 ? hearts : 'Hider'}`}</span>
        <span className="wf-chip">{hiding ? (seeker ? 'Hunt in' : 'Hide!') : `${left} hidden`}</span>
        <span className={`wf-chip ${toStart < 15000 ? 'low' : ''}`}>⏱ {secs(toStart)}</span>
      </div>
      {!paint && role !== 'x' && <div className="wf-room">{here}</div>}
      {note && <div className="wf-note">{note.text}</div>}

      {role === 'x' && (
        <div className="wf-panel">
          <b>You were found{x.found[me] ? ` by ${x.players[x.found[me].by].name}` : ''}!</b>
          <span>Watch the rest of the hunt. No telling where anybody is! 🤫</span>
          <button className="btn primary" onClick={() => setCam(cam + 1)}>
            🎥 Next camera
          </button>
        </div>
      )}

      {seeker && (
        <>
          <i className="wf-cross" />
          {heard && Date.now() - heard.at < 2200 && (
            <div key={heard.at} className={`wf-heard n${heard.near}`} style={{ transform: `rotate(${heard.from}rad)` }}>
              <i style={{ transform: `rotate(${-heard.from}rad)` }}>🎵</i>
            </div>
          )}
          {hiding && <div className="wf-note still">Learn your way around! You won't see the hiders until the hunt starts.</div>}
          <Stick ctl={ctl} className="wf-stick" onTouch={wakeSound} />
          <div className="wf-right">
            <button type="button" className="wf-round" aria-label="Jump" onPointerDown={() => ctl.current && (ctl.current.jump = true)}>
              ⤴
            </button>
            <button type="button" className="wf-round big spray" aria-label="Spray" disabled={tank < 1} onPointerDown={() => ctl.current?.spray()}>
              💦
              <em>{x.endless ? '∞' : '●'.repeat(Math.max(0, Math.floor(tank))) + '○'.repeat(Math.max(0, config.spray.tank - Math.floor(tank)))}</em>
            </button>
          </div>
        </>
      )}

      {role === 'h' && !paint && (
        <>
          {!hiding && whistle != null && <div className={`wf-whistle ${whistle <= 4 ? 'soon' : ''}`}>🎵 You whistle in {whistle}</div>}
          <Stick ctl={ctl} className="wf-stick" onTouch={wakeSound} />
          {poses && (
            <div className="wf-poses">
              {Object.entries(POSES).map(([id, p]) => (
                <button key={id} type="button" className={pose === id ? 'on' : ''} onClick={() => ctl.current?.setPose(id)}>
                  <span>{p.icon}</span>
                  {p.name}
                </button>
              ))}
              {pose !== 'stand' && <div className="wf-nudge">{turns}</div>}
            </div>
          )}
          {pose !== 'stand' && !poses && (
            <div className="wf-nudge">
              {turns}
            </div>
          )}
          <div className="wf-right">
            {hiding ? (
              <button type="button" className={`wf-round ${ready ? 'on' : ''}`} aria-label="I'm hidden" onClick={() => send({ type: 'player', action: 'ready', arg: !ready })}>
                {ready ? '✓' : '👍'}
                <em>{ready ? 'Hidden' : 'Ready?'}</em>
              </button>
            ) : (
              <button type="button" className="wf-round" aria-label="Whistle now for a point" disabled={(x.dares?.[me] ?? 0) >= config.dare.most} onClick={() => send({ type: 'player', action: 'dare' })}>
                😗
                <em>+{config.points.dare}</em>
              </button>
            )}
            <button type="button" className="wf-round" aria-label="Jump" onPointerDown={() => ctl.current && (ctl.current.jump = true)}>
              ⤴
            </button>
            <button type="button" className={`wf-round ${poses ? 'on' : ''}`} aria-label="Poses" onClick={() => setPoses(!poses)}>
              🤸<em>Pose</em>
            </button>
            <button type="button" className="wf-round big paint" aria-label="Paint yourself" onClick={openPaint}>
              🎨<em>Paint</em>
            </button>
          </div>
        </>
      )}

      {role === 'h' && paint && (
        <div className="wf-zoom">
          <button type="button" className="wf-round small" aria-label="Zoom in" onClick={() => ctl.current?.zoom(0.75)}>
            ＋
          </button>
          <button type="button" className="wf-round small" aria-label="Zoom out" onClick={() => ctl.current?.zoom(1.33)}>
            －
          </button>
          <button type="button" className="wf-round small" aria-label="Back to the front" onClick={() => ctl.current?.frame()}>
            ⟲
          </button>
        </div>
      )}
      {role === 'h' && paint && (
        <div ref={paintRef} className="wf-paint">
          {!hiding && whistle != null && whistle <= 6 && <div className="wf-paint-warn">🎵 You whistle in {whistle}</div>}
          <div className="wf-tip">
            {{ move: 'Drag to turn around. Two fingers zoom and slide.', pick: 'Tap a color in the room. Drag to look around.', part: 'Tap a part of your body to color all of it', brush: 'Rub to paint. Two fingers zoom and slide.' }[tool]}
          </div>
          <div className="wf-colors">
            <span className="wf-now" style={{ background: css(color) }} aria-label="Your color" />
            <button type="button" aria-label="Darker" onClick={() => setColor(shade(color, -0.09))}>
              🌑
            </button>
            <button type="button" aria-label="Lighter" onClick={() => setColor(shade(color, 0.13))}>
              ☀️
            </button>
            {recent.map((r) => (
              <button
                key={css(r)}
                type="button"
                className="wf-swatch"
                style={{ background: css(r) }}
                aria-label="Use this color again"
                onClick={() => {
                  setColor(r);
                  if (tool === 'pick') setTool('brush');
                }}
              />
            ))}
          </div>
          <div className="wf-tools">
            <button type="button" className={tool === 'move' ? 'on' : ''} onClick={() => setTool('move')}>
              ✋<em>Move</em>
            </button>
            <button type="button" className={tool === 'pick' ? 'on' : ''} onClick={() => setTool('pick')}>
              💧<em>Pick</em>
            </button>
            {Object.keys(BRUSHES).map((k) => (
              <button
                key={k}
                type="button"
                className={tool === 'brush' && size === k ? 'on' : ''}
                onClick={() => {
                  setTool('brush');
                  setSize(k);
                }}
              >
                <i style={{ width: `${{ S: 8, M: 15, L: 24 }[k]}px`, height: `${{ S: 8, M: 15, L: 24 }[k]}px`, background: css(color) }} />
                <em>{{ S: 'Thin', M: 'Brush', L: 'Wide' }[k]}</em>
              </button>
            ))}
            <button type="button" className={tool === 'part' ? 'on' : ''} onClick={() => setTool('part')}>
              🦾<em>Part</em>
            </button>
            <button type="button" onClick={() => ctl.current?.fillAll(color)}>
              🪣<em>All</em>
            </button>
            <button type="button" onClick={() => ctl.current?.undoLast()}>
              ↩️<em>Undo</em>
            </button>
          </div>
          <div className="wf-paint-end">
            {x.players[me].helper && (
              <button type="button" className="btn" onClick={() => ctl.current?.help()}>
                ✨ Paint me!
              </button>
            )}
            <button type="button" className="btn primary" onClick={() => setPaint(false)}>
              Done painting
            </button>
          </div>
        </div>
      )}
      {running && (
        <div className="wf-big" key={ouch}>
          <b>Sprayed!</b>
          <span>Run, and hide somewhere else! {lives === 1 ? 'One more and you’re out' : `${lives} more and you’re out`}</span>
        </div>
      )}
      {!hiding && !running && x.seekAt && now - x.seekAt < 2500 && role !== 'x' && (
        <div className="wf-big">
          <b>{seeker ? 'Go find them!' : 'Hold still!'}</b>
          <span>{seeker ? `${left} hiding in ${map.where}` : `${seekersN} ${seekersN === 1 ? 'seeker is' : 'seekers are'} coming`}</span>
        </div>
      )}
      {hiding && x.startAt && now - x.startAt < 2800 && (
        <div className="wf-big">
          <b>{seeker ? 'You’re a seeker' : 'Go hide!'}</b>
          <span>{seeker ? 'Look around while they paint' : 'Find a spot, strike a pose, paint yourself'}</span>
        </div>
      )}
    </div>
  );
}
