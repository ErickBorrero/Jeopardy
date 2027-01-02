// Children of the Night on the TV. The rules are in game.js, what happens in the forest in match.js, the 3D forest in world.js.
// This file runs the clock, talks to the phones, and draws the TV's screens.
//
// Host keys:  Enter: next step (roll for the Seeker, end the children's turn) · 1–4: pick a way · − +: how bright the TV is
//             ?: how to play
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import * as G from './game.js';
import { ways } from './board.js';
import { packGrid, unpackGrid } from './grid.js';
import { getReady } from './light.js';
import { Match, unpack } from './match.js';
import { AWAY, Forest } from './world.js';
import FlatMap from './FlatMap.jsx';
import { loop, play } from './sounds.js';
import { pickFirst } from '../../shared/hideseek/rules.js';
import FirstSeekers from '../../shared/hideseek/FirstSeekers.jsx';
import { glide } from '../../shared/hideseek/moves.js';
import { isMuted, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, pieceOf, removePhone, sendLiveTo, setHostInfo, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import { playerColors } from '../../shared/phones/pawns.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Ending from './Ending.jsx';
import MusicCredit from '../../shared/components/MusicCredit.jsx';
import { RemovedPhones, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { secs, useNow } from '../../shared/time.js';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import Face from './Face.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey, useAway } from '../../shared/play.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import NightPhone from './Phone.jsx';
import './night.css';

const SAVE_KEY = saveKey('night-save-v1');
const SETTINGS_KEY = 'night-settings-v2'; // v1 was from when light 4 was the usual
const BRIGHT_KEY = 'night-bright-v1';
const BOTS = ['🤖 Fern', '🤖 Moss', '🤖 Clover', '🤖 Basil', '🤖 Juniper', '🤖 Sage'];
const SKILLS = { easy: 'Easy', normal: 'Normal', hard: 'Sharp' };
const PLAYING = ['hide', 'seek', 'sneak'];
const kept = (key, or) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? or;
  } catch {
    return or;
  }
};
const keep = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

// The sound a side's ending opens with. A file is played along with the song (see lead in soundbox.js).
const OPENS = { winnerChildren: 'childrenWin', winnerSeeker: 'seekerWins' };
const opens = (name) => Object.values(OPENS).includes(name) && config.sounds[name];

// Test screens: /?game=night&demo=hide | seek | sneak | over | lost (computer players only, never saved)
const DEMO = new URLSearchParams(window.location.search).get('demo');

export default function NightApp() {
  const [game, setGame] = useState(null);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const [bright, setBrightState] = useState(() => kept(BRIGHT_KEY, 1));
  const buzz = useBuzzHost();
  const matchRef = useRef(null);
  if (!matchRef.current) matchRef.current = new Match({ random: () => Math.random(), changed: setGame, event: (name) => !opens(name) && play(name) });
  const match = matchRef.current;
  window.__nightTv = match; // for tests
  const setBright = (v) => {
    const n = Math.round(Math.max(0.6, Math.min(2.4, v)) * 10) / 10;
    keep(BRIGHT_KEY, n);
    setBrightState(n);
  };

  const save = useCallback(() => !DEMO && keep(SAVE_KEY, match.g && { g: match.g, kids: match.kids }), [match]);
  // A saved game goes on where it was.
  useEffect(() => {
    if (DEMO) {
      match.use(G.newGame([...BOTS.slice(0, 5)].map((name) => ({ name, bot: true }))));
      match.start(Date.now());
      if (DEMO === 'seek') match.seek(Date.now());
      if (DEMO === 'sneak') {
        match.g = { ...match.g, turn: 1, frozen: { [G.kidsOf(match.g)[0]]: 1 } };
        match.sneak(Date.now());
      }
      if (DEMO === 'over') match.finish('children', 'Everybody met at the oak on the left.', Date.now());
      if (DEMO === 'lost') match.finish('seeker', 'All the children are frozen.', Date.now());
      return;
    }
    const saved = kept(SAVE_KEY, null);
    if (saved?.g?.v !== 1 || !saved.g.players?.length) return;
    if (PLAYING.includes(saved.g.phase)) match.resume(saved, Date.now());
    else match.use(saved.g, saved.kids);
  }, [match]);
  useEffect(() => {
    if (game) save();
  }, [game, save]);

  const people = useCallback(() => match.g.players.map((p, i) => (p.bot ? -1 : i)).filter((i) => i >= 0), [match]);

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const { g } = match;
      if (!g) return;
      const now = Date.now();
      if (action === 'next') {
        // Alone on a phone you stay what you picked at the start.
        if (HERE && ['intro', 'over'].includes(g.phase)) match.set({ picked: [g.settings.solo === 'seeker' ? 0 : 1] });
        if (['intro', 'over'].includes(g.phase) || now - (g.startAt ?? 0) > 600) match.next(now);
      } else if (action === 'first') match.set(pickFirst(g, arg));
      else if (action === 'way') {
        match.now = now;
        match.pickWay(arg);
      } else if (action === 'more' && PLAYING.includes(g.phase)) match.set({ closing: false, endsAt: g.endsAt + 30000 });
      else if (action === 'bright') setBright(bright + (arg > 0 ? 0.2 : -0.2));
    },
    [match, bright]
  );
  useEffect(
    () =>
      onPlayer((i, action, arg) => {
        const was = match.g;
        match.ask(i, action, arg, Date.now());
        if (match.g !== was && (action === 'creature' || action === 'way')) play('pick');
      }),
    [match]
  );
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);

  // The heartbeat: the clock, the lantern, the computer players, and telling the phones where everybody is.
  useEffect(() => {
    let lastSent = 0;
    let lastSave = 0;
    let lastTick = null;
    const id = setInterval(() => {
      const now = Date.now();
      const { g } = match;
      if (!g) return;
      getReady(g.settings.light); // the light on every stone, a bit at a time, before anybody needs it
      if (!PLAYING.includes(g.phase)) return;
      if (!DEMO) match.tick(now);
      const cur = match.g;
      const s = Math.ceil((cur.endsAt - now) / 1000);
      if (s !== lastTick && s > 0 && s <= (cur.phase === 'seek' ? 5 : 10) && !cur.closing && !cur.roll) play('hurry');
      lastTick = s;
      if ((match.moved && now - lastSent >= 85) || now - lastSent > 700) {
        match.moved = false;
        lastSent = now;
        people().forEach((j) => sendLiveTo(j, { k: 'at', r: cur.rid, t: cur.turn, p: match.seenBy(j), w: match.kids[j]?.walked ?? null }));
      }
      if (now - lastSave > 2500) {
        lastSave = now;
        save();
      }
    }, 50);
    return () => clearInterval(id);
  }, [match, people, save]);

  // Phones: every player is a "team" of one on the phones.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = useMemo(() => G.publicView(game), [game]);
  const teams = game ? game.players.map((p) => ({ name: p.name, score: 0 })) : [];
  useEffect(() => {
    syncGame(game?.phase ?? null, teams, 'night', view, G.secretsFor(game));
    match.moved = true;
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Without the light's cells: the host's phone doesn't draw them.
    setHostInfo(game ? { kind: 'night', phase: game.phase, view: { ...view, light: null } } : { kind: 'night', phase: 'setup' });
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const playing = PLAYING.includes(game?.phase);
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey) return;
      const { g } = match;
      if (!g || howTo || showPhones) return;
      const k = e.key.toLowerCase();
      if (k === 'enter') {
        if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
        if (!e.repeat) act('next');
      } else if (k === '?' || k === 'h') setHowTo(true);
      else if (k === '+' || k === '=') act('bright', 1);
      else if (k === '-') act('bright', -1);
      else if (/^[1-9]$/.test(k) && G.choices(g)) {
        const w = ways(g.at, G.choices(g))[k - 1];
        if (!w) return;
        act('way', w.id);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, howTo, match, showPhones]);

  // The music
  const music = playing ? 'forest' : game?.phase === 'over' ? { children: 'winnerChildren', seeker: 'winnerSeeker' }[game.winner] : 'intro';
  const away = useAway();
  const round = game && music !== 'intro' ? game.rid : '';
  useEffect(() => (away ? undefined : loop(music, round, { wait: music === 'intro' ? 0 : 1500, lead: OPENS[music], once: music.startsWith('winner') })), [music, round, muted, away]);

  const leave = () => {
    if (game && game.phase !== 'over' && !window.confirm('End this game and start over?')) return;
    match.use(null);
    setGame(null);
    keep(SAVE_KEY, null);
  };
  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const rules = game && howToSteps(game);
  const before = game && !HERE && (
    <>
      <FirstSeekers view={view} onPick={(i) => act('first', i)} />
      <Wishes game={game} />
    </>
  );
  const start = (players, settings, more = {}) => {
    match.use({ ...G.newGame(players, settings), ...more });
    // On a phone the rules only come up the first time.
    if (HERE && !firstTime('night')) act('next');
  };

  return (
    <div className={`app nt-app ${playing || game?.phase === 'over' ? 'full' : ''} ${HERE ? 'here' : ''} ${game ? '' : 'nt-title-page'}`}>
      {HERE && <HereBar title={config.title} playing={Boolean(game)} muted={muted} onMute={toggleMute} onRules={game && game.phase !== 'intro' ? () => setHowTo(true) : null} onNew={leave} />}
      {!HERE && (
        <header className="topbar">
          <span className="topbar-title">{config.title}</span>
          <div className="row">
            <a className="btn small" href="/">
              🎮 Games
            </a>
            <button className="btn small" onClick={() => setShowPhones(true)}>
              📱 Phones{buzz.status === 'off' ? '' : ` (${buzz.phones.filter((p) => p.name).length})`}
            </button>
            <button className="btn small" onClick={toggleMute} aria-pressed={muted}>
              {muted ? '🔇 Sound off' : '🔊 Sound on'}
            </button>
            {(playing || game?.phase === 'over') && (
              <label className="btn small nt-bright">
                🌙 <input type="range" min="0.6" max="2.4" step="0.1" value={bright} onChange={(e) => setBright(Number(e.target.value))} aria-label="How bright the forest is on this TV" />
              </label>
            )}
            {game && game.phase !== 'intro' && (
              <button className="btn small" onClick={() => setHowTo(true)}>
                ❓ How to play
              </button>
            )}
            {['hide', 'sneak'].includes(game?.phase) && (
              <button className="btn small" onClick={() => act('next')}>
                🏮 Seeker’s turn now
              </button>
            )}
            {game && (
              <button className="btn small" onClick={leave}>
                New game
              </button>
            )}
          </div>
        </header>
      )}

      {!game && HERE && <NightPhoneStart onStart={start} />}
      {!game && !HERE && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && (
        <HowToPlay className="nt-howto" title="How to play Children of the Night" {...rules} startLabel="Into the forest" onStart={() => act('next')}>
          {before}
        </HowToPlay>
      )}
      {playing && HERE && <HerePhone screen={NightPhone} onLeave={leave} />}
      {game && ((playing && !HERE) || game.phase === 'over') && (
        <TheForest game={game} view={view} match={match} bright={bright}>
          {game.phase === 'over' && <Over game={game} act={act}>{before}</Over>}
        </TheForest>
      )}

      {howTo && rules && <HowToPlay className="nt-howto" title="How to play Children of the Night" {...rules} overlay onClose={() => setHowTo(false)} />}
      {showPhones && <PhonesPanel game="night" teams={teams} onClose={() => setShowPhones(false)} />}
    </div>
  );
}

// Who wants to be which child: picked on the phones, before a game.
function Wishes({ game }) {
  const some = game.players.map((p, i) => ({ ...p, w: G.CREATURES[game.wish[i]] })).filter((p) => p.w);
  return (
    <p className="nt-wishes">
      {some.length ? some.map((p) => <span key={p.name} style={{ '--me': p.color }}>{p.w.icon} {p.name}</span>) : '📱 Pick who you want to be on your phone. Whoever doesn’t gets a surprise.'}
    </p>
  );
}

const LIGHTS = { 2: 'very dim', 4: 'dim', 6: 'the usual', 10: 'very bright' };

function NightPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="night"
      title="CHILDREN OF THE NIGHT"
      blurb="Sneak through a dark forest, catch the fireflies and stay out of the lantern’s light. Or carry the lantern yourself."
      defaults={{ role: 'child', who: 'bat', bots: 4, skill: 'normal', light: G.settings.light, flies: config.flies }}
      options={(c) => [
        { key: 'role', label: 'You', choices: [['child', '🌙 A child'], ['seeker', '🏮 The Seeker']] },
        ...(c.role === 'child' ? [{ key: 'who', label: 'Which child', choices: G.IDS.map((id) => [id, `${G.CREATURES[id].icon} ${G.fullName(id)}`]), note: G.CREATURES[c.who]?.can }] : []),
        { key: 'bots', label: c.role === 'child' ? 'Computer players (one is the Seeker)' : 'Computer children', choices: [3, 4, 5].map((n) => [n, n]) },
        ...(c.role === 'child' ? [{ key: 'skill', label: 'How good the Seeker is', choices: Object.entries(SKILLS) }] : []),
        { key: 'light', label: 'How bright the lantern is', choices: config.lightOptions.map((n) => [n, n]), note: `The brighter it is, the harder it is to hide. ${G.settings.light} is the usual.` },
        { key: 'flies', label: 'Fireflies for each child', choices: config.flyOptions.map((n) => [n, n]) },
      ]}
      onStart={(c) => {
        const child = c.role === 'child';
        const players = [{ name: 'You' }, ...BOTS.slice(0, c.bots).map((name) => ({ name, bot: true }))];
        onStart(players, { skill: c.skill, light: c.light, flies: c.flies, solo: c.role }, { wish: players.map((_, i) => (child && !i ? c.who : null)) });
      }}
    >
      <MusicCredit lines={config.musicCredit} />
    </PhoneStart>
  );
}

function howToSteps({ settings: s, players }) {
  const kids = players.length - 1;
  return {
    tagline: 'One lantern, one Seeker, and a forest full of children who only move in the dark.',
    steps: [
      { icon: '🌑', title: 'Hide', text: `The children have ${config.hideSeconds} seconds to find a dark spot behind a tree, a rock or a stump.` },
      { icon: '🏮', title: 'The Seeker moves', text: 'The Seeker rolls two dice and picks the way at every crossing. Whoever the light touches is frozen.' },
      { icon: '👂', title: 'The Seeker listens', text: `Every ${config.ping.every} rounds, before rolling, the Seeker hears the children. The parts of the forest they’re in glow red, but not where exactly. And some of them may be ${G.CREATURES.raven.name}’s decoys…` },
      { icon: '👣', title: 'The children sneak', text: `Then every child walks up to ${s.steps} meters, all at the same time. (${G.CREATURES.fox.name} gets ${G.stepsOf('fox', s.steps)}, ${G.CREATURES.bat.name} ${G.stepsOf('bat', s.steps)}.) Light is a wall: you can’t walk into it.` },
      { icon: '✨', title: 'Catch the fireflies', text: `There are ${s.flies * kids}. Walk into one to put it out. But a ring shows everybody, the Seeker too, where that was!` },
      { icon: '❄️', title: 'Wake your friends', text: 'Get to a frozen child while it’s dark there, and they’re back in the game.' },
      { icon: '🌳', title: 'Meet at one hiding place', text: `When all fireflies are out and nobody is frozen, get together around one tree, rock or stump. That’s how the children win!` },
    ],
    tips: [
      'Every child can do something special. Your phone says what.',
      'Tap 📍 on your phone to show the other children where to meet. The Seeker doesn’t see it.',
      ...(HERE ? [] : ['The TV only shows frozen children, so watch your mouth! 🤫']),
      `The Seeker wins when everybody is frozen, or after ${config.dawn} rounds, when the sun comes up.`,
    ],
  };
}

// ---------------------------------------------------------------- the forest on the TV

function TheForest({ game, view, match, bright, children }) {
  const canvasRef = useRef(null);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const now = useNow(200);
  const grid = useMemo(() => (view.light ? unpackGrid(view.light) : null), [view.light]);
  const latest = useRef({});
  latest.current = { game, grid, bright };
  const drawn = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Forest(canvas, { phone: false }));
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, setNo3d);
    let raf = 0;
    let last = performance.now();
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.2, (t - last) / 1000);
      last = t;
      const { game: g, grid: light, bright: b } = latest.current;
      if (light) stage.setLantern(g.at, g.settings.light, light);
      stage.setFlies(g.flies, g.turn);
      const open = G.choices(g);
      stage.setHeard(G.heard(g));
      stage.setWays(g.at, open ? ways(g.at, open) : [], g.pick);
      const seen = match.seenBy(null);
      drawn.current = g.players.map((_, i) => (seen[i] ? glide(drawn.current[i], unpack(seen[i]), dt) : null));
      stage.setKids(drawn.current.map((a, i) => g.is[i] && { ...(a ?? AWAY), who: g.is[i], color: g.players[i].color, name: g.players[i].name, frozen: Boolean(g.frozen[i]), tag: true }), dt);
      stage.brightness = b;
      stage.tick(dt);
      stage.draw(null, dt);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      stage.dispose();
    };
  }, [match]);

  const flies = G.fliesLeft(game).length;
  const left = Math.max(0, (game.endsAt ?? 0) - now);
  const over = game.phase === 'over';
  const open = G.choices(game);
  const map = () => {
    const seen = match.seenBy(null).map((p) => p && unpack(p));
    return { at: game.at, grid, flies: game.flies, turn: game.turn, kids: seen.map((a, i) => a && { ...a, color: game.players[i].color, frozen: game.frozen[i] }).filter(Boolean), ways: open ? ways(game.at, open) : [], pick: game.pick, heard: G.heard(game) };
  };
  return (
    <div className="nt-stage">
      <canvas ref={canvasRef} className="nt-canvas" />
      {no3d != null && (
        <div className="nt-broken">
          <FlatMap get={map} label="The forest from above" />
          <p>This browser isn’t drawing 3D right now, so here’s the flat map. {bringBack3D(no3d)}</p>
        </div>
      )}
      {!over && (
        <>
          <ul className="nt-side">
            <li className="seeker" style={{ '--me': game.players[game.seeker].color }}>
              🏮 {game.players[game.seeker].name}
            </li>
            {G.kidsOf(game).map((i) => (
              <li key={i} className={game.frozen[i] ? 'out' : ''} style={{ '--me': game.players[i].color }}>
                {game.frozen[i] ? '❄️' : G.CREATURES[game.is[i]].icon} {game.players[i].name}
                {!game.frozen[i] && game.done[i] && ' ✓'}
              </li>
            ))}
          </ul>
          <div className={`nt-clock ${left < 10000 && !game.roll ? 'low' : ''}`}>
            <small>{game.turn ? `Round ${game.turn} · dawn after ${config.dawn}` : 'Hide!'}</small>
            {secs(left)}
            <span>{flies ? `✨ ${flies} ${flies === 1 ? 'firefly' : 'fireflies'} left` : '🌳 Time to meet!'}</span>
          </div>
          <div className={`nt-banner ${game.news?.kind ?? ''}`} key={game.news?.id}>
            {game.news?.text}
          </div>
          {game.roll && (
            <div className="nt-dice tv">
              {game.roll.dice.map((n, i) => (
                <i key={i} className={`nt-die d${n}`} aria-label={n} />
              ))}
              <b>{game.roll.left ? `${game.roll.left} to go` : 'Stop'}</b>
            </div>
          )}
        </>
      )}
      {children}
    </div>
  );
}

function Over({ game, act, children }) {
  const won = game.winner === 'children' ? G.kidsOf(game) : [game.seeker];
  return (
    <div className="nt-over">
      <Ending winner={game.winner} />
      <div className="nt-say">
        <h1>{game.winner === 'children' ? 'The children win! 🌙' : `${game.players[game.seeker].name} wins with the lantern! 🏮`}</h1>
        <p>{game.why}</p>
        <img src={`/night/win-${game.winner}.webp`} alt="" />
      </div>
      <div className="nt-after">
        {game.winner === 'children' && (
          <div className="nt-faces">
            {won.map((i) => (
              <Face key={i} who={game.is[i]} color={game.players[i].color} name={game.players[i].name} />
            ))}
          </div>
        )}
        <ul className="nt-side">
          {game.players.map((p, i) => (
            <li key={i} className={won.includes(i) ? '' : 'lost'} style={{ '--me': p.color }}>
              {i === game.seeker ? '🏮' : G.CREATURES[game.is[i]].icon} {p.name} {won.includes(i) && '🏆'} <em>{game.wins[i]} won</em>
            </li>
          ))}
        </ul>
        {children}
        <button className="btn primary nt-next" onClick={() => act('next')}>
          Play again{!HERE && ' (Enter)'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- setup

function Setup({ onStart, onPhones }) {
  const [s, setS] = useState(() => ({ ...G.settings, ...kept(SETTINGS_KEY, {}) }));
  const set = (patch) => {
    const next = { ...s, ...patch };
    keep(SETTINGS_KEY, next);
    setS(next);
  };
  const [bots, setBots] = useState([]);
  const host = useBuzzHost();
  const phones = phoneNames(host).slice(0, G.MAX_PLAYERS);
  const computer = bots.slice(0, G.MAX_PLAYERS - phones.length);
  const total = phones.length + computer.length;
  const everybody = [...phones.map((name) => ({ name, piece: pieceOf(name) })), ...computer.map((name) => ({ name, bot: true }))];
  const colors = playerColors(everybody, G.COLORS);
  const options = {
    light: config.lightOptions.map((n) => [n, `${n}${LIGHTS[n] ? ` (${LIGHTS[n]})` : ''}`]),
    steps: config.stepOptions.map((n) => [n, `${n} meters`]),
    flies: config.flyOptions.map((n) => [n, `${n}`]),
    turn: config.turnOptions.map((n) => [n, `${secs(n * 1000)}${n < 60 ? ' seconds' : ' minutes'}`]),
    skill: Object.entries(SKILLS),
  };
  const pick = (label, key) => (
    <label className="nt-option">
      <span>{label}</span>
      <select value={String(s[key])} onChange={(e) => set({ [key]: options[key].find(([v]) => String(v) === e.target.value)[0] })}>
        {options[key].map(([v, text]) => (
          <option key={v} value={String(v)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const row = (n, color, onRemove) => (
    <div className="team-row" key={n}>
      <span className="phone-player" style={{ '--me': color }}>
        <i className="nt-dot" /> {n}
      </span>
      <button type="button" className="btn small" onClick={onRemove} aria-label={`Remove ${n}`}>
        ✕
      </button>
    </div>
  );
  const ok = phones.length >= 1 && total >= G.MIN_PLAYERS;
  return (
    <form
      className="setup nt-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onStart(everybody, s);
      }}
    >
      <h1 className="logo nt-logo">Children of the Night</h1>
      <p className="nt-tagline">Stay out of the light.</p>

      <h2>Who’s playing?</h2>
      {host.status === 'off' ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            startHost();
            onPhones();
          }}
        >
          📱 Let players join from their phones
        </button>
      ) : (
        <p className="muted">
          📱 Players join by scanning the QR code{host.code && host.status === 'ready' && <> (game code {host.code})</>}.{' '}
          <button type="button" className="link-btn" onClick={onPhones}>
            Show QR code
          </button>
        </p>
      )}
      <RemovedPhones />
      {phones.map((n, i) => row(n, colors[i], () => removePhone(n)))}
      {computer.map((n, i) => row(n, colors[phones.length + i], () => setBots(bots.filter((b) => b !== n))))}
      {bots.length < BOTS.length && total < G.MAX_PLAYERS && (
        <button type="button" className="btn small" onClick={() => setBots([...bots, BOTS.find((b) => !bots.includes(b))])}>
          + Add a computer player
        </button>
      )}
      <div className="nt-options">
        {pick('How bright the lantern is', 'light')}
        {pick('How far a child walks each turn', 'steps')}
        {pick('Fireflies for each child', 'flies')}
        {pick('Time for the children’s turn', 'turn')}
        {pick('A computer Seeker plays', 'skill')}
      </div>
      <button type="submit" className="btn primary" disabled={!ok}>
        Next: how to play ▶
      </button>
      {!ok && <p className="muted">{phones.length ? `You need at least ${G.MIN_PLAYERS} players: a Seeker and two children. Add a computer player if somebody’s missing.` : 'At least one phone needs to join, because everyone plays on their own phone.'}</p>}
      <MusicCredit lines={config.musicCredit} />
    </form>
  );
}
