// A player's phone: hide your ships, aim, fire, and watch what comes back, all in 3D (or on a flat
// board, when the phone won't do 3D).
// The TV only sends a phone its own side's ships (game.secret), and what exactly a radar found only if its kids' help is on.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { POWERS, SHIPS, SPECIALS, area, canRefill, cellName, covered, goodGuesses, isKids, lastChance, leadMs, randomFleet, repeats, same, shipCells, shipNames, startPowers, validFleet } from './game.js';
import useStage from './useStage.js';
import { Clock, FlatNote, FleetIcons, News, accuracy, atStake, nameList, outcome, sidesSoFar, useLanded, waitingLine } from './parts.jsx';
import { HERE } from '../../shared/play.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './battleship.css';

const buzzPhone = (ms) => navigator.vibrate?.(ms);

// Kids' help for one phone, while everybody plays the regular game: the squares to try next to a hit glow, and the radar shows
// exactly where. The phone remembers it for the next game. It tells the TV, and again whenever the TV doesn't know (it was
// refreshed, or the phone came back), because only a phone with its help on gets the squares a radar found (secretFor in game.js).
const HELP_KEY = 'battleship-kids-phone';
function useKidsHelp(game, send) {
  const [on, setOn] = useState(() => localStorage.getItem(HELP_KEY) === '1');
  useEffect(() => {
    if (Boolean(game.kids) !== on) send({ type: 'kids', on });
  }, [on, game.kids, game.got]); // eslint-disable-line react-hooks/exhaustive-deps
  const flip = () => {
    localStorage.setItem(HELP_KEY, on ? '0' : '1');
    setOn(!on);
  };
  // On the kids' ocean everybody has it already.
  return !game.extra || isKids(game.extra) ? null : { on, flip };
}
const HelpButton = ({ help }) => (
  <button className={`btn small bs-help ${help.on ? 'on' : ''}`} aria-pressed={help.on} onClick={help.flip}>
    🐙 Kids help: {help.on ? 'on' : 'off'}
  </button>
);

export default function BattleshipPhone({ game, send, onChangePlayer, onAgain, onNew }) {
  const x = game.extra;
  const mine = game.secret;
  const me = game.you;
  const help = useKidsHelp(game, send);
  if (!x?.phase || x.phase === 'howto' || !x.sides?.[me] || !mine)
    return (
      <div className="phone bs-phone">
        <div className="phone-head">
          <span>{game.teams[me]?.name}</span>
          <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
            👤
          </button>
        </div>
        <h1 className="phone-title">Get ready, captain!</h1>
        <p className="phone-msg">{x?.sides?.[me]?.bot ? 'The computer is playing this fleet. Tap 👤 to pick another one.' : 'The rules are on the TV.'}</p>
        {help && !x.sides?.[me]?.bot && (
          <>
            <HelpButton help={help} />
            <p className="muted">For a young captain: only this phone lights up the squares to try next to a hit{x.settings.powers && ', and shows exactly what the radar found'}.</p>
          </>
        )}
      </div>
    );
  return <Captain key={`${x.id}-${me}`} x={x} mine={mine} me={me} name={game.me} help={help} skew={(game.got ?? Date.now()) - (game.now ?? Date.now())} send={send} onChangePlayer={onChangePlayer} onAgain={onAgain} onNew={onNew} />;
}

function Captain({ x, mine, me, name, help, skew, send, onChangePlayer, onAgain, onNew }) {
  const tell = (action, arg) => send({ type: 'player', action, arg: { ...arg, by: name } });
  const side = x.sides[me];
  const { phase, n } = x;
  const kids = isKids(x) || Boolean(help?.on);
  const foes = x.sides.map((_, i) => i).filter((i) => i !== me);
  const standing = foes.filter((i) => x.sides[i].out == null);

  // ---- hiding the ships
  const [ships, setShips] = useState(mine.ships);
  const [held, setHeld] = useState(null); // { i, dx, dy, moved, from }
  const [picked, setPicked] = useState(null);
  const heldRef = useRef(null);
  heldRef.current = held;
  const mineKey = JSON.stringify(mine.ships);
  // A teammate moved something, or the TV has the last word.
  useEffect(() => {
    if (!heldRef.current) setShips(JSON.parse(mineKey));
  }, [mineKey]);
  const placing = phase === 'place' && !side.ready;
  const clash = placing && !validFleet(ships, x.fleet, n);

  // ---- aiming
  const [target, setTarget] = useState(standing[0] ?? foes[0]);
  const [aim, setAim] = useState(null); // { cell }
  const [weapon, setWeapon] = useState('shot');
  // Whole teams at once: how many shots this player still has in this round, and what the team is firing already.
  const all = x.salvo > 0 && !x.parting.length;
  const shots = all ? (Object.entries(side.left ?? {}).find(([m]) => same(m, name))?.[1] ?? 0) : 0;
  const ours = (all && mine.orders) || [];
  const left = (k) => (side.powers[k] ?? 0) - ours.filter((o) => o.kind === k).length;
  // Scorched Earth goes first, and until then there's nothing else to fire. On a team everybody can, and whoever is first does.
  const must = side.due;
  const scorcher = ours.find((o) => o.kind === 'scorched' && !same(o.by, name)); // a teammate just did
  const kind = must ? 'scorched' : weapon !== 'shot' && left(weapon) < 1 ? 'shot' : weapon;
  const [dir, setDir] = useState('col');
  const shot = `${x.round}:${ours.filter((o) => same(o.by, name)).length}`; // which shot is next
  const [fired, setFired] = useState(null); // { shot, kind }: the one we fired, until the TV says so too
  const sent = fired?.shot === shot;
  // A free special for somebody who was ganged up on (gangUp in game.js). With Scorched Earth to fire first, it's for the shot after it.
  // A partner who has just fired it has used it up.
  const gift = side.out == null && !must && !ours.some((o) => o.kind === mine.gift) ? mine.gift : null;
  const inTeam = x.teams && side.members.length > 1;
  const together = inTeam && (all || must); // more than one of them can fire now: they see where the others are aiming
  const upNext = x.firing.includes(me) && x.waiting.includes(me) && !sent;
  const shooter = side.shooter;
  const isShooter = must || (all ? shots > 0 : !x.teams || !shooter || same(shooter, name));
  const myTurn = phase === 'aim' && upNext && isShooter && (side.out == null || x.parting.includes(me));
  const refilling = phase === 'aim' && side.out == null && side.picks > 0 && isShooter;
  const pointing = phase === 'aim' && inTeam && !all && !isShooter && upNext;
  useEffect(() => {
    if (x.sides[target]?.out != null && standing.length) setTarget(standing[0]);
  }, [x.round]); // eslint-disable-line react-hooks/exhaustive-deps
  // (A square that was picked for Scorched Earth isn't one for a missile, once a teammate has fired it. It's gone before the new
  // buttons are on the screen: whoever was about to press FIRE too would still send a missile there.)
  useLayoutEffect(() => {
    setAim(null);
    setWeapon('shot');
  }, [shot, must, phase === 'aim']); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (myTurn) buzzPhone(gift ? [60, 50, 60, 50, 60, 50, 200] : [60, 50, 60]);
  }, [myTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- which ocean is on the screen: the one that matters right now, unless another one is tapped
  const [tab, setTab] = useState(null);
  useEffect(() => setTab(null), [phase, x.round]);
  const volley = x.volley;
  const atMe = volley?.shots.find((s) => s.to === me && s.kind !== 'radar');
  const byMe = volley?.shots.find((s) => s.from === me && (!volley.salvo || same(s.by, name)));
  // Two whole teams: one ocean gets it first, and then the other one. The phone looks where it's happening. (With pairs it looks
  // at its own player's shot, like in a free-for-all.)
  const twoOceans = volley?.salvo && !volley.pairs;
  const turnOver = twoOceans ? volley.shots.findIndex((s) => s.to !== volley.shots[0].to) : -1;
  const [over, setOver] = useState(false);
  useEffect(() => {
    setOver(false);
    if (phase !== 'land' || turnOver < 0) return undefined;
    const id = setTimeout(() => setOver(true), leadMs(volley, turnOver) - 650);
    return () => clearTimeout(id);
  }, [phase, volley?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const watching = twoOceans ? volley.shots[over && phase === 'land' && turnOver > 0 ? turnOver : 0].to : byMe && !(atMe && phase === 'land' && !byMe) ? byMe.to : atMe ? me : volley?.shots[0]?.to;
  const shown = tab ?? (phase === 'place' ? me : phase === 'over' ? (x.winners.find((i) => i !== me) ?? target) : volley && ['fly', 'land'].includes(phase) ? watching ?? me : lastChance(x) === me ? me : myTurn || pointing || (x.settings.turns === 'all' && side.out == null) ? target : side.out != null ? target : me);
  useEffect(() => {
    if (phase === 'land' && atMe?.cells?.some(([, h]) => h)) buzzPhone([120, 60, 220]);
  }, [phase, volley?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (i) => {
    setTab(i);
    if (i !== me && x.sides[i].out == null) {
      setTarget(i);
      if (i !== target) setAim(null);
    }
  };

  // What the kids' help does, for a moment after somebody turned it on.
  const [explain, setExplain] = useState(false);
  useEffect(() => {
    if (!explain) return undefined;
    const id = setTimeout(() => setExplain(false), 7000);
    return () => clearTimeout(id);
  }, [explain]);
  const helper = help && { on: help.on, flip: () => { setExplain(!help.on); help.flip(); } };

  // ---- the 3D view
  const canvasRef = useRef(null);
  const topRef = useRef(null);
  const panelRef = useRef(null);
  const drawn = useRef(null);
  const canAim = (myTurn || pointing) && shown === target && shown !== me;
  const canGet = (k) => canRefill(side, k, startPowers(x.settings));
  const foe = x.sides[target];
  const busy = covered(ours, target, foe.shots, n); // a teammate's shot is going there
  const twice = (c) => repeats(ours, { kind, to: target, cell: c, dir }, n);
  const open = (c) => !twice(c) && (kind === 'radar' || area(n, kind, c, dir).some((k) => foe.shots[k] === '.' && !busy.has(k)));
  const good = kids && canAim ? goodGuesses(foe, n).filter((c) => !busy.has(c)) : [];
  // Where teammates are aiming. With whole teams at once only the ones who can still fire.
  const points = Object.entries(mine.points ?? {}).filter(([who]) => !same(who, name) && (!all || must || Object.keys(side.left ?? {}).some((m) => same(m, who))));
  // Pairs: a partner who's aiming at another ocean can't be seen in this one.
  const elsewhere = points.filter(([, p]) => p.to !== target && x.sides[p.to]?.out == null);
  const now = { x, me, ships, held, picked, placing, clash, shown, aim, kind, dir, canAim, target, good, points, mine, ours, name, tilt: phase === 'place' || canAim || phase === 'over' ? 66 : 52 };
  const latest = useRef(now);
  latest.current = now;

  const { stageRef, no3d, broken, canvasKey } = useStage(canvasRef, {
    phone: true,
    each: (stage) => {
      const c = latest.current;
      const prev = drawn.current;
      if (!prev || stage.id !== c.x.id || prev.x !== c.x || prev.ships !== c.ships || prev.held !== c.held) {
        stage.lifted = c.held ? shipNames(c.ships)[c.held.i] : null;
        stage.sync(c.x, { me: c.me, own: c.placing ? c.ships : c.mine.ships });
      }
      if (prev !== c) {
        const spots = c.placing && c.picked != null ? shipCells(c.ships[c.picked], c.x.n) : [];
        stage.mark({
          aim: c.canAim && c.aim ? { to: c.target, cell: c.aim.cell, kind: c.kind, dir: c.dir, color: c.kind === 'radar' ? '#7dffa8' : '#ffe14d' } : c.mine.order ? { ...c.mine.order, color: '#ff6a4d' } : null,
          locked: c.ours.map((o) => ({ ...o, color: same(o.by, c.name) ? '#ff6a4d' : '#7fd8ff' })),
          points: [...c.points.map(([, p]) => p), ...spots.map((cell) => ({ to: c.me, cell, color: c.clash ? '#ff4d3d' : '#7dffa8' }))],
          hints: c.good.length ? { to: c.target, cells: c.good } : null,
          scans: c.mine.scans,
        });
        drawn.current = c;
      }
      // Keep clear of the buttons: under the ocean when the phone is upright, beside it when it's on its side.
      const box = canvasRef.current?.getBoundingClientRect();
      const p = panelRef.current?.getBoundingClientRect();
      const t = topRef.current?.getBoundingClientRect();
      if (!box?.width || !p) return;
      const beside = p.width < box.width * 0.6;
      const round = (v) => Math.round(Math.max(0, v) * 50) / 50;
      stage.look({ kind: 'board', board: c.shown, tilt: c.tilt, speed: 4, pad: { top: round((t.bottom - box.top) / box.height) + 0.01, bottom: beside ? 0.02 : round((box.bottom - p.top) / box.height) + 0.01, left: 0.01, right: beside ? round((box.right - p.left) / box.width) + 0.01 : 0.01 } });
    },
  });

  // ---- fingers
  const at = (e, slack) => stageRef.current?.pick(e.clientX, e.clientY, latest.current.shown, slack);
  const aimAt = (e) => {
    const p = at(e);
    if (!p) return;
    if (aim?.cell !== p.cell) buzzPhone(8);
    setAim({ cell: p.cell });
  };
  const down = (e) => {
    if (e.button) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (canAim) return aimAt(e);
    if (!placing || shown !== me) return;
    const p = at(e, 1);
    if (!p) return;
    // The ship under the finger, or the closest one a square away.
    let best = null;
    ships.forEach((s, i) =>
      shipCells(s, n).forEach((c, k) => {
        const d = Math.hypot((c % n) - p.x, Math.floor(c / n) - p.y);
        if (d < 1.5 && (!best || d < best.d)) best = { i, k, d };
      })
    );
    if (!best) return setPicked(null);
    const s = ships[best.i];
    setPicked(best.i);
    setHeld({ i: best.i, k: best.k, dx: p.x - s.x, dy: p.y - s.y, moved: false, from: ships });
    buzzPhone(15);
  };
  const move = (e) => {
    if (canAim && e.buttons) return aimAt(e);
    if (!held) return;
    const p = at(e, 3);
    if (!p) return;
    const s = ships[held.i];
    const { len } = SHIPS[s.type];
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    const to = { ...s, x: clamp(p.x - held.dx, s.v ? n - 1 : n - len), y: clamp(p.y - held.dy, s.v ? n - len : n - 1) };
    if (to.x === s.x && to.y === s.y) return;
    setHeld({ ...held, moved: true });
    setShips(ships.map((o, i) => (i === held.i ? to : o)));
    buzzPhone(8);
  };
  const turned = (list, i, k = 0) => {
    // Turn it where it was touched; if that doesn't fit, the closest place where it does.
    const s = list[i];
    const { len } = SHIPS[s.type];
    const px = s.v ? s.x : s.x + k;
    const py = s.v ? s.y + k : s.y;
    const v = !s.v;
    const spots = [];
    for (let y = 0; y < n; y++) for (let a = 0; a < n; a++) spots.push({ ...s, v, x: a, y });
    const want = { x: v ? px : px - k, y: v ? py - k : py };
    return spots
      .filter((o) => o.x + (v ? 1 : len) <= n && o.y + (v ? len : 1) <= n)
      .sort((a, b) => Math.hypot(a.x - want.x, a.y - want.y) - Math.hypot(b.x - want.x, b.y - want.y))
      .map((o) => list.map((q, j) => (j === i ? o : q)))
      .find((l) => validFleet(l, x.fleet, n));
  };
  const commit = (list) => {
    setShips(list);
    tell('place', { ships: list });
  };
  // The arrows under a big ocean: one square over, for when a finger is too wide.
  const nudge = (dx, dy) => {
    const c = aim?.cell ?? Math.floor(n / 2) * n + Math.floor(n / 2);
    const inside = (v) => Math.max(0, Math.min(n - 1, v));
    const cell = aim ? inside(Math.floor(c / n) + dy) * n + inside((c % n) + dx) : c;
    setAim({ cell });
    buzzPhone(8);
    if (together) tell('point', { to: target, cell });
  };
  const up = () => {
    // The rest of the team sees where this one is aiming.
    if (canAim && together && aim) tell('point', { to: target, cell: aim.cell });
    if (!held) return;
    setHeld(null);
    if (!held.moved) {
      const next = turned(ships, held.i, held.k);
      if (next) commit(next);
      else buzzPhone([40, 40, 40]);
    } else if (validFleet(ships, x.fleet, n)) commit(ships);
    else {
      setShips(held.from); // on top of another ship: back where it was
      buzzPhone([40, 40, 40]);
    }
  };

  const fire = () => {
    if (!myTurn || !aim || !open(aim.cell)) return;
    tell('order', { to: target, kind, cell: aim.cell, dir });
    setFired({ shot, kind });
    buzzPhone([30, 30, 90]);
  };
  // The TV didn't take it: let them try again. Right away when a teammate was just ahead, with the same square, the last special
  // of a kind, or the team's Scorched Earth.
  const beaten = sent && (fired.kind !== kind || Boolean(aim && !open(aim.cell)));
  useEffect(() => {
    if (!sent || mine.order || phase !== 'aim') return undefined;
    const id = setTimeout(() => setFired(null), beaten ? 0 : 2500);
    return () => clearTimeout(id);
  }, [sent, beaten, mine.order, phase]);
  const point = () => aim && tell('point', { to: target, cell: aim.cell });
  // The teammate who's firing can see it.
  const pointed = Object.entries(mine.points ?? {}).some(([who, p]) => same(who, name) && p.to === target && p.cell === aim?.cell);

  // ---- words
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const waitNames = all ? waitingLine(x, name) : x.waiting.filter((i) => i !== me).map((i) => x.sides[i].name).join(', ');
  const won = phase === 'over' && x.winners.includes(me);

  const powers = Object.keys(side.powers).map((k) => [k, left(k)]).filter(([k, count]) => count > 0 && (k !== 'scorched' || must || !all));
  const panel = () => {
    if (phase === 'over')
      return (
        <>
          {won && <Celebration duration={7000} fireworks={false} />}
          <div className="bs-say big">{outcome(x, me)}</div>
          <p className="bs-note">{accuracy(side)}. Every ship is showing now: tap an ocean to look around.</p>
          {onAgain && (
            <div className="bs-row">
              <button className="btn primary bs-fire" onClick={onAgain}>
                Play again
              </button>
              <button className="btn" onClick={onNew}>
                New game
              </button>
            </div>
          )}
        </>
      );
    if (phase === 'place')
      return side.ready ? (
        <>
          <div className="bs-say">Your fleet is hidden ✅</div>
          <p className="bs-note">Waiting for {waitNames || 'the others'}…</p>
          <button className="btn" onClick={() => tell('ready', { on: false })}>
            Wait, let me change it
          </button>
        </>
      ) : (
        <>
          <p className="bs-note">
            <b>Drag</b> a ship to move it. <b>Tap</b> it to turn it.{inTeam && (x.pairs ? ' Your partner can move them too.' : ' Your teammates can move them too.')}
          </p>
          <div className="bs-row">
            <button className="btn" onClick={() => { setPicked(null); commit(randomFleet(x.fleet, n)); }}>
              🔀 Shuffle
            </button>
            <button className="btn primary bs-fire" disabled={clash || Boolean(held)} onClick={() => tell('ready', { on: true, ships })}>
              Ready!
            </button>
          </div>
        </>
      );
    if (['fly', 'land'].includes(phase))
      return (
        <>
          {phase === 'fly' && <div className="bs-say">{byMe ? { shot: 'Missile away!', bomb: 'Big bomb away!', torpedo: 'Torpedo running…', scorched: 'Scorched Earth! ☄️', radar: 'Scanning…' }[byMe.kind] : volley.salvo ? 'Everybody’s shots are away!' : atMe ? '⚠️ Incoming!' : 'Shots fired!'}</div>}
          <News view={x} me={me} by={x.teams ? name : null} className="on-phone" />
          {phase === 'land' && byMe?.kind === 'radar' && <RadarResult team={inTeam} alone={Boolean(help?.on)} scan={volley.salvo ? mine.scans.findLast((s) => s.to === byMe.to && s.cell === byMe.cell) : mine.scans[mine.scans.length - 1]} />}
        </>
      );
    if (refilling)
      return (
        <>
          <div className="bs-say">⚡ A fleet went down!</div>
          <p className="bs-note">{side.picks > 1 ? `Pick ${side.picks} specials to get back.` : 'Pick a special to get back.'}{inTeam && ' They’re for both of you, and either one can pick.'}</p>
          <div className="bs-powers" role="group" aria-label="Specials to get back">
            {SPECIALS.map((k) => (
              <button key={k} className="btn" disabled={!canGet(k)} onClick={() => { tell('refill', { kind: k }); buzzPhone(20); }}>
                <i>{POWERS[k].icon}</i>
                {POWERS[k].name}
                <small>{canGet(k) ? `have ${side.powers[k] ?? 0}` : 'full'}</small>
              </button>
            ))}
          </div>
        </>
      );
    // A sunk fleet whose last shot is still to come: on a team it can be a teammate who fires it.
    const parting = x.parting.includes(me);
    if (side.out != null && !parting)
      return (
        <>
          <div className="bs-say">Your fleet is gone ☠️</div>
          <p className="bs-note">Keep watching: tap an ocean to see how it’s going.</p>
        </>
      );
    if (myTurn || pointing) {
      // Nothing to aim at in here. Taps on a sunk fleet's ocean did nothing, while the buttons still said to tap a square.
      if (shown !== target)
        return (
          <>
            <div className="bs-say">{shown === me ? 'This is your own fleet' : 'This fleet is sunk ☠️'}</div>
            <div className="bs-row">
              <button className="btn primary bs-fire" onClick={() => choose(target)}>
                🎯 Back to aiming
              </button>
            </div>
          </>
        );
      const ok = aim && open(aim.cell);
      const here = points.filter(([, p]) => p.to === target);
      const first = must && inTeam ? 'Whoever presses FIRE first fires it.' : '';
      return (
        <>
          {parting && <div className="bs-say">☄️ One last shot!</div>}
          {scorcher && <div className="bs-say">☄️ {scorcher.by ?? 'Your team'} fired Scorched Earth!</div>}
          {all && shots > 1 && !must && <div className="bs-say">You’ve got {shots} shots</div>}
          {must && !parting && <div className="bs-say">☄️ You’ve got Scorched Earth!</div>}
          {gift && <div className="bs-say">🎁 Free {POWERS[gift].name.toLowerCase()}!</div>}
          {myTurn && side.out == null && powers.length > 0 && (
            <div className={`bs-powers ${must ? 'locked' : ''}`} role="group" aria-label="What to fire">
              <button className={`btn ${kind === 'shot' ? 'on' : ''}`} aria-pressed={kind === 'shot'} disabled={must} onClick={() => setWeapon('shot')}>
                <i>{must ? '🔒' : '🚀'}</i>Missile
              </button>
              {powers.map(([k, count]) => (
                <button key={k} className={`btn ${kind === k ? 'on' : ''} ${gift === k ? 'gift' : ''}`} aria-pressed={kind === k} disabled={must && k !== 'scorched'} onClick={() => setWeapon(k)}>
                  <i>{must && k !== 'scorched' ? '🔒' : POWERS[k].icon}</i>
                  {POWERS[k].name}
                  {count > 1 && ` ×${count}`}
                </button>
              ))}
            </div>
          )}
          <p className="bs-note">
            {gift && kind === 'shot' && !aim && 'They ganged up on you! '}
            {pointing ? `${shooter} is aiming. Tap a square to show them where!` : aim && twice(aim.cell) ? 'A teammate is doing that already.' : must && !parting ? (first ? `${first} ${POWERS.scorched.text}` : `It has to be your next shot. ${POWERS.scorched.text} You pick where.`) : kind !== 'shot' ? [first, POWERS[kind].text, parting && atStake(x)].filter(Boolean).join(' ') : aim ? (ok ? '' : busy.has(aim.cell) ? 'A teammate is firing there already.' : 'Somebody already fired there.') : `${all ? 'Take aim!' : 'Your turn!'} Tap a square in ${foe.name}’s ocean.`}
            {!pointing && !all && here.length > 0 && ` Your team says: ${here.map(([who, p]) => `${who} ${cellName(x, p.cell)}`).join(', ')}`}
          </p>
          {all && ours.length > 0 && <p className="bs-note bs-ours">🎯 {ours.map((o) => `${same(o.by, name) ? 'You' : (o.by ?? 'Somebody')} ${o.kind === 'shot' ? '' : `${POWERS[o.kind].icon} `}${cellName(x, o.cell)}${x.pairs ? ` at ${x.sides[o.to].name}` : ''}`).join(' · ')}</p>}
          {x.pairs && together && elsewhere.map(([who, p]) => <p key={who} className="bs-note bs-ours">👀 {who} is aiming at {x.sides[p.to].name}</p>)}
          {n > 13 && (
            <div className="bs-arrows" role="group" aria-label="Move the aim one square">
              {[['◀', 'left', -1, 0], ['▲', 'up', 0, -1], ['▼', 'down', 0, 1], ['▶', 'right', 1, 0]].map(([icon, where, dx, dy]) => (
                <button key={where} className="btn" aria-label={`One square ${where}`} onClick={() => nudge(dx, dy)}>
                  {icon}
                </button>
              ))}
            </div>
          )}
          <div className="bs-row">
            {myTurn && ['torpedo', 'scorched'].includes(kind) && (
              <button className="btn" onClick={() => setDir(dir === 'col' ? 'row' : 'col')}>
                {dir === 'col' ? '↕ Column' : '↔ Row'}
                {kind === 'scorched' && 's'}
              </button>
            )}
            {pointing ? (
              <button className="btn primary bs-fire" disabled={!aim || pointed} onClick={point}>
                {pointed ? `✅ ${shooter} sees ${cellName(x, aim.cell)}` : `👉 Point at ${aim ? cellName(x, aim.cell) : '…'}`}
              </button>
            ) : (
              <button className="btn bs-fire go" disabled={!ok} onClick={fire}>
                {kind === 'radar' ? 'SCAN' : 'FIRE'} {aim && <b>{cellName(x, aim.cell)}</b>}
              </button>
            )}
          </div>
        </>
      );
    }
    const locked = mine.order || sent || (all && !shots);
    if (x.parting.length && !parting)
      return (
        <>
          <div className="bs-say">☄️ {nameList(x.parting.map((i) => x.sides[i].name))}: one last shot!</div>
          <p className="bs-note">{atStake(x, me) ?? 'Hold your breath.'}</p>
        </>
      );
    return (
      <>
        <div className="bs-say">{locked ? 'Locked on! 🎯' : x.settings.turns === 'all' ? 'Take aim' : `${x.teams ? x.sides[x.turn].shooter ?? x.sides[x.turn].name : x.sides[x.turn].name} is taking aim…`}</div>
        <p className="bs-note">{locked ? (waitNames ? `Waiting for ${waitNames}` : '') : shown === me ? 'Hold your breath.' : ''}</p>
      </>
    );
  };

  const soFar = sidesSoFar(x, useLanded(x)); // for the tabs
  if (broken)
    return (
      <div className="phone bs-phone">
        <p className="phone-msg">This browser can’t draw the board. Close other tabs or try another browser, then reload this page.</p>
      </div>
    );
  return (
    <div className="bs-play" data-phase={phase} data-turn={myTurn ? '1' : '0'} data-shown={shown} style={{ '--me': side.color }}>
      <canvas key={canvasKey} ref={canvasRef} className="bs-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} />
      <div className="bs-top" ref={topRef}>
        {(!HERE || helper) && (
          <div className="bs-line">
            {!HERE && (
              <span className="bs-chip">
                <i className="bs-dot" /> {inTeam && !x.pairs ? `${name} · ` : ''}
                {side.name}
              </span>
            )}
            {helper && <HelpButton help={helper} />}
            {!HERE && (
              <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
                👤
              </button>
            )}
          </div>
        )}
        {explain && helper?.on && (
          <p className="bs-explain" role="status">
            Squares to try next to a hit light up{x.settings.powers && ', and the radar shows exactly what it found'}.{!HERE && ' Only on this phone.'}
          </p>
        )}
        {phase !== 'place' && (
          <div className={`bs-tabs ${foes.length > 2 ? 'many' : ''}`} role="tablist">
            {foes.map((i) => (
              <button key={i} role="tab" aria-selected={shown === i} className={shown === i ? 'on' : ''} style={{ '--me': x.sides[i].color }} onClick={() => choose(i)}>
                {x.pairs && x.sides[i].members.length > 1 ? (
                  <b className="pair">
                    {x.sides[i].members.map((m, k) => (
                      <span key={m}>
                        {m}
                        {!k && soFar[i].out != null && ' ☠️'}
                      </span>
                    ))}
                  </b>
                ) : (
                  <b>
                    {foes.length > 2 ? x.sides[i].name.replace(/^🤖 /, '') : x.sides[i].name}
                    {soFar[i].out != null && ' ☠️'}
                  </b>
                )}
                {foes.length < 3 && <FleetIcons ships={soFar[i].ships} />}
              </button>
            ))}
            <button role="tab" aria-selected={shown === me} className={shown === me ? 'on' : ''} style={{ '--me': side.color }} onClick={() => choose(me)}>
              <b>My fleet</b>
              {foes.length < 3 && <FleetIcons ships={soFar[me].ships} />}
            </button>
          </div>
        )}
        {foes.length > 2 && phase !== 'place' && (
          <div className="bs-left">
            <FleetIcons ships={soFar[shown].ships} />
          </div>
        )}
        {x.endsAt && phase === 'aim' && upNext && <Clock endsAt={x.endsAt} clock={clock} icon="⏱ " />}
        {no3d != null && <FlatNote why={no3d} />}
      </div>
      <div className="bs-panel" ref={panelRef}>
        {panel()}
      </div>
    </div>
  );
}

// alone: on a team, this phone has its kids' help on, and shows more than the others.
function RadarResult({ scan, team, alone }) {
  if (!scan) return null;
  return (
    <p className="bs-radar">
      {scan.cells ? (scan.count ? 'Ships are hiding in the pink squares!' : 'Nothing here but fish.') : scan.count ? `${scan.count} ship square${scan.count === 1 ? '' : 's'} in there!` : 'Nothing but water in there.'}
      {!HERE && <small>{team && alone && scan.cells ? 'Only this phone shows where' : `Only ${team ? 'your team' : 'you'} can see this`}</small>}
    </p>
  );
}
