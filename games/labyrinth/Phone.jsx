// A player's phone: the labyrinth through their own eyes, with big walking buttons.
// The phone moves right away and tells the TV; the TV checks the move and tells everyone else.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage } from './world.js';
import { Walker } from './walker.js';
import { COLORS, DX, DY, distances, finishView, goalCells, isOpen, nextStep } from './game.js';
import { EVENTS, MapView, ordinal } from './parts.jsx';
import { HERE } from '../../shared/play.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import { secs, useNow } from '../../shared/time.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './labyrinth.css';

export default function LabyrinthPhone({ game, send, live, onChangePlayer }) {
  const x = game.extra ?? {};
  const me = game.you;
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const players = x.players ?? [];
  const mine = players[me];
  const color = COLORS[me % COLORS.length];
  const scores = x.scores ?? [];
  const head = (
    <div className="phone-head lab-phone-head" style={{ '--me': color }}>
      <span>
        <i className="lab-dot" /> {mine?.name} · <b>{scores[me] ?? 0} pts</b>
      </span>
      <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
        👤
      </button>
    </div>
  );
  const wrap = (body) => (
    <div className="phone lab-phone">
      {head}
      {body}
    </div>
  );

  if (!x.phase || x.phase === 'intro' || !x.maze) {
    return wrap(
      <>
        <div className="lab-phone-title" style={{ color }}>
          Get ready, {mine?.name}!
        </div>
        <p className="phone-msg">The rules are on the TV.</p>
        <div className="lab-phone-how">
          <p>
            <b>▲ Hold</b> to walk
          </p>
          <p>
            <b>↰ ↱ Tap</b> to turn
          </p>
          <p>
            <b>↶ Tap</b> to turn around
          </p>
          <p className="muted">A turn button lights up when there's a way through on that side.</p>
        </div>
      </>
    );
  }

  if (x.phase === 'round' || x.phase === 'over') {
    const place = x.finish.indexOf(me);
    const champs = x.winners ?? [];
    const won = x.phase === 'over' && champs.includes(me);
    return wrap(
      <>
        {won && <Celebration duration={7000} fireworks={false} />}
        <div className="lab-phone-title big" style={{ color }}>
          {x.phase === 'over' ? (won ? 'You win! 🏆' : `${champs.map((i) => players[i]?.name).join(' & ')} wins!`) : place < 0 ? 'Still lost in there…' : `${ordinal(place + 1)} place!`}
        </div>
        <p className="phone-msg">{x.phase === 'over' ? `You finished with ${scores[me] ?? 0} points` : `+${x.gained?.[me] ?? 0} points`}</p>
        <p className="muted">Look at the TV to see the way everyone went 📺</p>
      </>
    );
  }
  return <Explorer key={me} x={x} me={me} color={color} players={players} send={send} live={live} clock={clock} hintUntil={game.secret?.hint ?? 0} head={head} />;
}

function Explorer({ x, me, color, players, send, live, clock, hintUntil, head }) {
  const canvasRef = useRef(null);
  const ctl = useRef(null);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const [ways, setWays] = useState({ f: false, l: false, r: false, x: 0, y: 0, d: 0 });
  const now = useNow(100, true, clock);
  const latest = useRef({});
  latest.current = { x, send, clock, racing: x.phase === 'race' || (x.phase === 'ready' && clock() >= x.startAt), done: x.finish.includes(me) };

  // The 3D view and the walking.
  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Stage(canvas, { phone: true }));
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, (gone) => gone && setNo3d(gone)); // the message takes the canvas away, so it stays
    const c = { stage, walkers: [], held: false, queue: [], rid: null, fix: null, lastWays: '' };
    ctl.current = c;
    const look = () => {
      const { maze } = latest.current.x;
      const w = c.walkers[me];
      const s = { f: isOpen(maze, w.x, w.y, w.d), l: isOpen(maze, w.x, w.y, (w.d + 3) % 4), r: isOpen(maze, w.x, w.y, (w.d + 1) % 4), x: w.x, y: w.y, d: w.d };
      const key = JSON.stringify(s);
      if (key === c.lastWays) return;
      c.lastWays = key;
      setWays(s);
    };
    c.hear = (msg) => {
      const { x: now } = latest.current;
      if (!msg || msg.r !== now.rid || c.rid !== now.rid) return;
      msg.p.forEach(([px, py, d, fix], i) => {
        const w = c.walkers[i];
        if (!w) {
          c.walkers[i] = new Walker({ x: px, y: py, d });
          if (i === me) c.fix = fix;
          return;
        }
        if (i === me) {
          // Our own phone leads, unless the TV says a move didn't count.
          if (fix !== c.fix) {
            c.fix = fix;
            w.jump({ x: px, y: py, d });
            c.queue = [];
          }
          return;
        }
        const end = w.queue[w.queue.length - 1] ?? w.act?.to ?? w;
        if (end.x !== px || end.y !== py || end.d !== d) w.go({ x: px, y: py, d });
      });
    };
    live.hear = c.hear;
    const act = (kind) => {
      const { x: now, racing, done } = latest.current;
      const w = c.walkers[me];
      if (!racing || done || !w) return false;
      let to;
      if (kind === 'f') {
        if (!isOpen(now.maze, w.x, w.y, w.d)) {
          if (!c.bumped) {
            w.knock();
            navigator.vibrate?.(25);
          }
          c.bumped = true;
          return false;
        }
        to = { x: w.x + DX[w.d], y: w.y + DY[w.d], d: w.d };
      } else to = { x: w.x, y: w.y, d: (w.d + { l: 3, r: 1, b: 2 }[kind]) % 4 };
      c.bumped = false;
      w.go(to);
      latest.current.send({ type: 'player', action: 'move', arg: { ...to, r: now.rid } });
      return true;
    };
    let raf = 0;
    let last = performance.now();
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const { x: now } = latest.current;
      if (c.rid !== now.rid) {
        c.rid = now.rid;
        c.walkers = [];
        c.queue = [];
        c.held = false;
        c.maze = now.maze.open;
        stage.dark = stage.darkTo = 0;
        stage.load({ maze: now.maze, style: now.style, mode: now.mode, beacon: now.beacon, players: now.players });
        c.hear(live.last);
      }
      if (c.maze !== now.maze.open) {
        c.maze = now.maze.open;
        stage.setMaze(now.maze);
        c.lastWays = '';
        c.bumped = false;
      }
      stage.darkTo = now.event?.type === 'blackout' ? 1 : 0;
      const w = c.walkers[me];
      if (!w) return;
      // Ready for the next move? Turns tapped along the way come first, then keep walking if ▲ is held.
      if (!w.busy) {
        if (c.queue.length) act(c.queue.shift());
        else if (c.held) act('f');
      }
      now.finish.forEach((i) => {
        const o = c.walkers[i];
        if (o && !o.busy) o.face(...finishView(now.maze, now.mode, o.x, o.y));
      });
      c.walkers.forEach((o) => o.update(dt));
      if (!w.act) look();
      if (now.crumbs) stage.addCrumb(me, w.x, w.y);
      stage.tick(dt, c.walkers);
      stage.draw([{ walker: w, me }]);
    };
    raf = requestAnimationFrame(frame);

    c.press = (kind) => {
      if (kind === 'f') {
        c.held = true;
        c.bumped = false;
        // A quick tap still counts as one step.
        const w = c.walkers[me];
        if (w && !w.busy) act('f');
      } else if (c.queue.length < 2) c.queue.push(kind);
    };
    c.release = () => (c.held = false);
    const keys = { ArrowUp: 'f', w: 'f', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowDown: 'b', s: 'b' };
    const down = (e) => {
      const k = keys[e.key];
      if (!k || e.repeat) return;
      e.preventDefault();
      c.press(k);
    };
    const up = (e) => keys[e.key] === 'f' && c.release();
    const drop = () => c.release();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    document.addEventListener('visibilitychange', drop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
      document.removeEventListener('visibilitychange', drop);
      if (live.hear === c.hear) live.hear = null;
      unwatch();
      stage.dispose();
      ctl.current = null;
    };
  }, [me, live]);

  // Buttons: hold ▲ to keep walking. Swiping the view sideways turns too.
  const btn = (kind, label, icon, cls) => (
    <button
      type="button"
      className={`lab-btn ${cls}`}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        ctl.current?.press(kind);
      }}
      onPointerUp={() => kind === 'f' && ctl.current?.release()}
      onPointerCancel={() => kind === 'f' && ctl.current?.release()}
      onLostPointerCapture={() => kind === 'f' && ctl.current?.release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {icon}
    </button>
  );
  const swipe = useRef(null);

  const hintOn = hintUntil > now;
  const dist = useMemo(() => (hintOn ? distances(x.maze, goalCells(x.maze, x.mode)) : null), [hintOn, x.maze.open, x.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const way = hintOn ? nextStep(x.maze, dist, ways.x, ways.y) : null;
  const toStart = x.startAt - now;
  const place = x.finish.indexOf(me);
  const left = x.endsAt ? Math.max(0, x.endsAt - now) : null;
  const event = x.event && EVENTS[x.event.type];

  if (no3d != null) {
    return (
      <div className="phone lab-phone">
        {head}
        <p className="phone-msg">This browser isn’t drawing 3D right now. {bringBack3D(no3d)}</p>
      </div>
    );
  }
  return (
    <div className="lab-play" data-at={`${ways.x},${ways.y},${ways.d}`} style={{ '--me': color }}>
      <canvas
        ref={canvasRef}
        className="lab-canvas"
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s || Math.abs(e.clientX - s.x) < 40 || Math.abs(e.clientX - s.x) < Math.abs(e.clientY - s.y)) return;
          // Drag the world to the right to look left, like turning a photo.
          ctl.current?.press(e.clientX > s.x ? 'l' : 'r');
        }}
      />
      <div className="lab-hud">
        <span className="lab-chip">
          <i className="lab-dot" /> {players[me]?.name}
        </span>
        {left != null && toStart <= 0 && <span className={`lab-chip ${left < 15000 ? 'low' : ''}`}>⏱ {secs(left)}</span>}
      </div>
      {HERE && x.event?.type === 'peek' && (
        <div className="lab-here-map">
          <MapView maze={x.maze} style={x.style} mode={x.mode} players={players} getLive={() => ctl.current?.walkers ?? []} />
        </div>
      )}
      {event && place < 0 && <div className={`lab-flash ${x.event.type}`}>{HERE && x.event.type === 'peek' ? '🗺️ Look quick!' : event.phone}</div>}
      {!event && x.finish.length > 0 && place < 0 && <div className="lab-flash small">{players[x.finish[x.finish.length - 1]]?.name} made it! Hurry!</div>}
      {way != null && place < 0 && (
        <div className="lab-hint" style={{ transform: `translateX(-50%) rotate(${((way - ways.d + 4) % 4) * 90 - 90}deg)` }} aria-label="This way">
          ➤
        </div>
      )}
      {toStart > 0 && (
        <div className="lab-count">
          <b key={Math.ceil(toStart / 1000)}>{toStart > 3000 ? '👀' : Math.ceil(toStart / 1000)}</b>
          <span>{x.mode === 'escape' ? 'Find any way out!' : x.beacon ? 'Find the cup under the golden light!' : 'Find the golden cup in the center!'}</span>
        </div>
      )}
      {place >= 0 ? (
        <div className="lab-done">
          <b>{place === 0 ? '🥇 You made it first!' : `You made it! ${ordinal(place + 1)} place`}</b>
          {!HERE && <span>Watch the others on the TV 📺</span>}
        </div>
      ) : (
        <div className="lab-pad">
          {btn('l', 'Turn left', '↰', `turn ${ways.l ? 'open' : ''}`)}
          <div className="lab-pad-mid">
            {btn('f', 'Walk', '▲', `go ${ways.f ? 'open' : 'shut'}`)}
            {btn('b', 'Turn around', '↶', 'back')}
          </div>
          {btn('r', 'Turn right', '↱', `turn ${ways.r ? 'open' : ''}`)}
        </div>
      )}
    </div>
  );
}
