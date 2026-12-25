// Word Ladder on the TV. The rules are in game.js; this file is the screens.
//
// Keys:  Enter: start / next two words · Ctrl+Z: undo
//        When a word is played on this screen: a letter key and ← / → pick the change, Enter plays it
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { config, makePair, pickPair, pools, source } from './content.js';
import {
  COUNTDOWN_MS, LETTERS, LEVELS, MODES, SETS, current, freshClock, gameDone, levelFor, matches, playing, publicView, reduce, secretsFor, startGame, wayOn, wordsOf,
} from './game.js';
import { loadLadder, loopLadder, playLadder, rewindLadder, songFor, stopLadder, volumeOf } from './sounds.js';
import { Clock, Countdown, LetterPicker, Masked, Stars, Trail, Word, colorOf, points, resultNote, resultTitle, steps, whyNot } from './parts.jsx';
import { useNow } from '../../shared/time.js';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, removePhone, setHostInfo, setPhoneTeams, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import TeamPicker, { ModeSwitch, RemovedPhones, membersOf, normName, phoneNames, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey } from '../../shared/play.js';
import './ladder.css';

const SAVE_KEY = saveKey('ladder-save-v1');
const SETTINGS_KEY = 'ladder-settings-v1';
const TEAM_SIZE = 2;

// Test shortcuts: /?game=ladder&demo=howto | turns | overtime | race | solo | result | winner.
// A demo game is never saved.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const mode = ['race', 'solo'].includes(DEMO) ? DEMO : 'turns';
  const teams = mode === 'solo' ? [{ name: 'Mom' }] : [{ name: 'Mom & Sam', members: ['Mom', 'Sam'] }, { name: 'Dad & Ava', members: ['Dad', 'Ava'] }, { name: 'Zoe', members: ['Zoe'] }];
  let g = startGame({ mode, teams, cfg: config });
  if (DEMO === 'howto') return g;
  const now = Date.now();
  const did = now + COUNTDOWN_MS;
  g = { ...g, teams: g.teams.map((t, i) => ({ ...t, score: mode === 'solo' ? 0 : [300, 100, 200][i] })) };
  g = reduce(g, { type: 'startRound', pair: makePair('cold', 'warm', 'adults'), now });
  const words = { turns: ['cord', 'card'], solo: ['cord'], overtime: ['bold', 'bond', 'band', 'bard', 'hard', 'card'], result: ['cord', 'word', 'ward', 'warm'], winner: ['cord', 'word', 'ward', 'warm'] }[DEMO];
  (words ?? []).forEach((word, i) => (g = reduce(g, { type: 'play', team: i % g.teams.length, word, now: did })));
  if (mode === 'race') [[0, 'cord'], [0, 'word'], [1, 'bold'], [2, 'cord'], [2, 'card'], [2, 'ward']].forEach(([team, word]) => (g = reduce(g, { type: 'play', team, word, now: did })));
  if (DEMO === 'winner') g = reduce({ ...g, teams: g.teams.map((t, i) => ({ ...t, score: [1000, 700, 400][i] })) }, { type: 'finish' });
  return freshClock(g, now);
}

function loadSaved() {
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    return g?.v === 1 && g.teams?.length ? freshClock(g) : null;
  } catch {
    return null;
  }
}

// Is there just one letter to go?
const oneLeft = (g, words) => matches(current(words), g.pair.to).filter((right) => !right).length === 1;
const inOvertime = (g) => publicView(g).turns.overtime;
// The stars of a finished solo ladder pop up one by one, each with its own ding (ladder.css has the same times).
const STARS_AT = 1250;
const STAR_GAP = 300;

// Sounds for what just changed (from any button, key, phone or the host remote).
function soundsFor(prev, next, action) {
  if (action.type === 'startRound') {
    stopLadder(); // cut off the winning music from the last ladder
    rewindLadder();
    return playLadder('roundStart');
  }
  if (next.phase === 'over' && prev.phase !== 'over') return stopLadder();
  if (next.phase === 'roundOver' && playing(prev)) {
    const { reason, stars = 0 } = next.result;
    stopLadder();
    playLadder(reason === 'win' ? 'roundWin' : reason === 'time' ? 'timeUp' : 'noWinner');
    for (let n = 1; n <= stars; n++) playLadder('star', n, STARS_AT + (n - 1) * STAR_GAP);
    return;
  }
  if (prev.phase === 'turns' && next.phase === 'turns') {
    const last = next.turns.last;
    if (!last || last === prev.turns.last) return;
    if (!last.ok) return playLadder(last.pass ? 'pass' : last.time ? 'timeUp' : 'wrong');
    playLadder('step', next.turns.words.length - 1);
    if (inOvertime(next) && !inOvertime(prev)) playLadder('overtime', 1, 350);
    else if (oneLeft(next, wordsOf(next.turns)) && !oneLeft(prev, wordsOf(prev.turns))) playLadder('oneAway', 1, 250);
    return;
  }
  if (!prev.runs || !next.runs) return;
  const i = next.runs.findIndex((r, k) => r.last !== prev.runs[k]?.last);
  const run = next.runs[i];
  if (!run?.last) return;
  if (!run.last.ok) return playLadder(run.last.back ? 'back' : run.last.hint ? 'hint' : 'wrong');
  playLadder('step', run.words.length - 1);
  if (oneLeft(next, run.words) && !oneLeft(prev, prev.runs[i].words)) playLadder('oneAway', 1, 250);
}

export default function LadderApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const buzz = useBuzzHost();

  const dispatch = useCallback((action) => {
    const prev = gameRef.current;
    if (!prev) return;
    const next = reduce(prev, { now: Date.now(), ...action });
    if (next === prev) return;
    soundsFor(prev, next, action);
    gameRef.current = next;
    // Races and solo have their own "step back", and a word that didn't count changes nothing. The
    // rest can be undone.
    const small = ['pause', 'resume'].includes(action.type) || (next.runs && next.phase === prev.phase) || next.turns?.last?.why;
    if (!small) setHistory((h) => [...h.slice(-80), prev]);
    setGame(next);
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = freshClock(h[h.length - 1]);
      gameRef.current = prev;
      setGame(prev);
      return h.slice(0, -1);
    });
  }, []);

  // Every button, key and host-remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'undo') return undo();
      if (action === 'go') {
        if (g.phase === 'roundOver' && gameDone(g)) return dispatch({ type: 'finish' });
        if (g.phase !== 'intro' && g.phase !== 'roundOver') return;
        const round = g.phase === 'intro' ? g.round : g.round + 1;
        const pair = pickPair({ set: g.set, level: levelFor(g, round), letters: g.letters, minPar: g.mode === 'turns' ? 3 : 2, avoid: g.played });
        return dispatch({ type: 'startRound', pair });
      }
      if (action === 'pause') return dispatch({ type: g.pausedAt != null ? 'resume' : 'pause' });
      if (action === 'pass') return dispatch({ type: 'pass', team: g.turns?.turn });
      if (['back', 'hint', 'accept'].includes(action)) return dispatch({ type: action, team: Number(arg) });
      if (action === 'play') return dispatch({ type: 'play', team: Number(arg?.team), word: String(arg?.word ?? '').slice(0, 8) });
      if (['stopRound', 'end', 'keepPlaying'].includes(action)) return dispatch({ type: action });
    },
    [dispatch, undo]
  );

  const start = (opts) => {
    const g = startGame({ ...opts, cfg: config });
    gameRef.current = g;
    setHistory([]);
    setGame(g);
    // On a phone the rules only come up the first time.
    if (HERE && !firstTime('ladder')) act('go');
  };
  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('End this game and start over? Scores go back to 0.')) {
      stopLadder();
      gameRef.current = null;
      setHistory([]);
      setGame(null);
    }
  };

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (DEMO) return;
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // The clock: check for time running out, and tick in the last 10 seconds.
  const timed = playing(game) && game.endsAt != null;
  useEffect(() => {
    if (!timed) return undefined;
    let lastTick = null;
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!playing(g) || g.endsAt == null || g.pausedAt != null) return;
      const now = Date.now();
      const s = Math.ceil((g.endsAt - now) / 1000);
      if (s <= 10 && s > 0 && s !== lastTick) playLadder('tick');
      lastTick = s;
      dispatch({ type: 'tick', now });
    }, 200);
    return () => clearInterval(id);
  }, [timed, dispatch]);

  // Phones: everybody sees the ladder; in a race each team's own words only go to that team.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const secrets = secretsFor(game);
  const viewKey = JSON.stringify([view, secrets]);
  const teams = game?.teams.map((t) => ({ name: t.name, score: t.score })) ?? [];
  const teamsKey = JSON.stringify(teams);
  const phoneTeams = game ? phoneTeamsOf(game.teams) : {};
  const phoneTeamsKey = JSON.stringify(phoneTeams);
  useEffect(() => {
    setPhoneTeams(game ? phoneTeams : null);
    syncGame(game?.phase ?? null, teams, 'ladder', view, secrets);
  }, [game?.phase, teamsKey, viewKey, phoneTeamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setHostInfo(hostInfo(game));
  }, [game]);
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);
  // Players' phones: only for their own team, and only on their turn (game.js checks).
  useEffect(
    () =>
      onPlayer((team, action, arg) => {
        const g = gameRef.current;
        if (!g) return;
        if (action === 'play') act('play', { team, word: arg });
        else if (action === 'back' || action === 'hint') act(action, team);
        else if (action === 'pass') dispatch({ type: 'pass', team });
        else if (action === 'go' && arg === `${g.phase}:${g.round}`) act('go');
      }),
    [act, dispatch]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || document.querySelector('.overlay')) return;
      const g = gameRef.current;
      if (!g) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') undo();
      else if (e.key === 'Enter' && ['intro', 'roundOver'].includes(g.phase)) act('go');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo]);

  useEffect(() => {
    loadLadder();
  }, []);

  // 3, 2, 1, go! (Each turn after the first starts right away.)
  const [, onGo] = useReducer((n) => n + 1, 0);
  const live = playing(game) && game.pausedAt == null;
  const startsAt = game?.startsAt ?? 0;
  useEffect(() => {
    const left = startsAt - Date.now();
    if (!live || left <= 0) return undefined;
    const timers = [];
    for (let s = Math.ceil(left / 1000); s > 0; s--) {
      const wait = left - s * 1000;
      if (wait > -250) timers.push(setTimeout(() => playLadder('count'), wait)); // else that number is already up
    }
    timers.push(
      setTimeout(() => {
        playLadder('go');
        onGo();
      }, left + 5)
    );
    return () => timers.forEach(clearTimeout);
  }, [live, startsAt]);

  // A phone would go on playing the music in somebody's pocket.
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!HERE) return undefined;
    const onChange = () => {
      if (document.hidden) stopLadder();
      setAway(document.hidden);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  // Music: "intro" on the start screens, once. While a ladder is being played (from "go", and not while it's paused)
  // "think" on a loop, or the ones for a race and for overtime.
  const ladderMusic = () => (game.phase === 'race' ? songFor('raceMusic') : view.turns?.overtime ? songFor('overtimeMusic') : 'think');
  const music = !game || game.phase === 'intro' ? 'intro' : live && Date.now() >= startsAt ? ladderMusic() : null;
  useEffect(() => (music && !away ? loopLadder(music, { once: music === 'intro' }) : undefined), [music, muted, away]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className={`app ld-app ${HERE ? 'here' : ''}`}>
      <header className={`topbar ${game ? 'playing' : ''}`}>
        <span className="topbar-title">WORD LADDER</span>
        <div className="row">
          <a className="btn small" href="/" aria-label="All games">
            🎮{!HERE && ' Games'}
          </a>
          {!HERE && (
            <button className="btn small" onClick={() => setShowPhones(true)}>
              📱 Phones{buzz.status === 'off' ? '' : ` (${buzz.phones.filter((p) => p.name).length})`}
            </button>
          )}
          <button className="btn small" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Sound off' : 'Sound on'}>
            {muted ? '🔇' : '🔊'}
            {!HERE && (muted ? ' Sound off' : ' Sound on')}
          </button>
          {game && game.phase !== 'intro' && (
            <button className="btn small" onClick={() => setHowTo(true)} aria-label="How to play">
              ❓{!HERE && ' How to play'}
            </button>
          )}
          {game && game.phase !== 'over' && (
            <button className="btn small" onClick={undo} disabled={!history.length} title="Undo (Ctrl+Z)" aria-label="Undo">
              ↩{!HERE && ' Undo'}
            </button>
          )}
          {game && (
            <button className="btn small" onClick={newGame}>
              New game
            </button>
          )}
        </div>
      </header>

      {!game && HERE && <LadderPhoneStart onStart={start} />}
      {!game && !HERE && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && <HowToPlay className="ld-howto" {...howToFor(game)} startLabel="Show the first two words" onStart={() => act('go')} />}
      {game && (playing(game) || game.phase === 'roundOver') && <Scores game={game} />}
      {game?.phase === 'turns' && <TurnsBoard game={game} view={view} act={act} />}
      {game?.phase === 'race' && <RaceBoard game={game} view={view} act={act} />}
      {game?.phase === 'solo' && <SoloBoard game={game} act={act} />}
      {game?.phase === 'roundOver' && <RoundOver game={game} view={view} act={act} />}
      {game?.phase === 'over' && <Results game={game} act={act} onNewGame={newGame} />}

      {howTo && game && <HowToPlay className="ld-howto" {...howToFor(game)} overlay onClose={() => setHowTo(false)} />}
      {showPhones && (
        <PhonesPanel teams={teams} onClose={() => setShowPhones(false)}>
          <HostRemoteQr
            code={buzz.code}
            remotes={buzz.remotes ?? 0}
            game="ladder"
            label="see the way through on your phone"
            note="You don’t need a host for this game. The remote shows the shortest way on from here, and can let in a word that isn’t on the list, so players shouldn’t scan it."
          />
        </PhonesPanel>
      )}
    </div>
  );
}

// What the host remote shows, with a way through for whoever is playing.
function hostInfo(g) {
  if (!g) return { kind: 'ladder', phase: 'setup' };
  const side = (team, words, last) => ({ team, words, last, way: wayOn(g, words) });
  return {
    kind: 'ladder',
    phase: g.phase,
    teams: g.teams.map((t) => ({ name: t.name, score: t.score })),
    view: publicView(g),
    sides: !playing(g)
      ? null
      : g.turns
        ? [side(g.turns.turn, wordsOf(g.turns), g.turns.last?.team === g.turns.turn ? g.turns.last : null)]
        : g.runs.map((r, i) => side(i, r.words, r.last)),
  };
}

// ---------------------------------------------------------------- how to play

function howToFor(g) {
  const change = { icon: '🔤', title: 'Change one letter', text: 'Tap a letter, then tap the new one. Every step has to be a real word: COLD → CORD → CARD.' };
  const title = 'How to play Word Ladder';
  if (g.mode === 'race') {
    return {
      title,
      tagline: 'Same two words, separate ladders. Get there first!',
      steps: [
        { icon: '🎯', title: 'Two words', text: 'Every team gets the same first word and last word, on its own phones.' },
        change,
        { icon: '🏁', title: 'First one there scores', text: `${points(g.cfg.points[0])} points for an easy ladder, ${points(g.cfg.points[1])} for a medium one, ${points(g.cfg.points[2])} for a hard one.` },
        { icon: '🏆', title: `First to ${points(g.goal)} wins`, text: 'The TV shows how close everyone is, but not their words.' },
      ],
      tips: ['Went the wrong way? Take a step back.', `Stuck? A hint shows which letter to change, but you have to wait ${Math.round(g.cfg.hintLockMs / 1000)} seconds.`, 'Partners share one ladder, so either phone can play.'],
    };
  }
  if (g.mode === 'solo') {
    return {
      title,
      tagline: 'Find the shortest way from one word to the other',
      steps: [
        { icon: '🎯', title: 'Two words', text: 'Get from the first word to the last one.' },
        change,
        { icon: '⭐', title: 'Fewer steps, more stars', text: 'Three stars for the shortest way, two for up to two steps more, one for getting there.' },
        { icon: '🪜', title: `${g.rounds} ladder${g.rounds === 1 ? '' : 's'}`, text: 'There’s no clock. Take your time.' },
      ],
      tips: ['Steps you take back don’t count.', 'A hint shows which letter to change, and costs a star.'],
    };
  }
  return {
    title,
    tagline: 'One word, and everybody changes it',
    steps: [
      { icon: '🎯', title: 'Two words', text: 'The word in the middle starts as the first word. Turn it into the last one.' },
      change,
      { icon: '🔄', title: 'Take turns', text: `One letter, then the next team is up.${g.turnSecs ? ` You get ${g.turnSecs} seconds.` : ''} No word can be used twice.` },
      { icon: '🏆', title: 'Land on the last word', text: `Whoever makes the final change scores ${points(g.cfg.points[0])} to ${points(g.cfg.points[2])}. First to ${points(g.goal)} wins the game.` },
    ],
    tips: [
      'Don’t leave the word one step from the end, or the next team finishes it! Going the long way around can be the smart move.',
      'If you pass or run out of time, the next team gets an extra step.',
      ...(g.overtime ? ['When a ladder drags on it’s overtime: every turn is two steps, and later even more.'] : []),
      ...(g.teams.some((t) => t.members.length > 1) ? ['Partners take turns too, but you can help each other.'] : []),
    ],
  };
}

// ---------------------------------------------------------------- setup

const DEFAULTS = { mode: 'turns', set: 'adults', level: 'mixed', letters: 0, goal: 1000, turnSecs: 60, raceSecs: 180, rounds: 5, overtime: true, who: 'teams' };

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return DEFAULTS;
  }
}

// Playing right on a phone: solo, or two people passing it back and forth.
function LadderPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="ladder"
      title="WORD LADDER"
      blurb="Change one letter at a time to turn the first word into the last one."
      defaults={{ mode: 'solo', set: 'adults', level: 'mixed', rounds: 5, goal: 500, one: '', two: '' }}
      options={(c) => [
        { key: 'mode', label: 'Who’s playing?', choices: [['solo', 'Just me'], ['turns', 'Two players']], note: c.mode === 'turns' ? 'Pass the phone back and forth. Land on the last word to score.' : 'Find the shortest way for three stars.' },
        ...(c.mode === 'turns'
          ? [
              { key: 'one', label: 'First player', placeholder: 'Player 1' },
              { key: 'two', label: 'Second player', placeholder: 'Player 2' },
              { key: 'goal', label: 'First to', choices: [300, 500, 1000].map((n) => [n, points(n)]) },
            ]
          : [{ key: 'rounds', label: 'Ladders', choices: [3, 5, 10].map((n) => [n, n]) }]),
        { key: 'set', label: 'Words', choices: [['adults', 'Regular'], ['kids', 'Kid-friendly']] },
        { key: 'level', label: 'How hard', choices: [['mixed', 'Gets harder'], ['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']] },
      ]}
      onStart={(c) =>
        onStart({
          mode: c.mode, set: c.set, level: c.level, rounds: c.rounds, goal: c.goal, turnSecs: 0,
          teams: c.mode === 'turns' ? [{ name: c.one.trim() || 'Player 1' }, { name: c.two.trim() || 'Player 2' }] : [{ name: 'You' }],
        })
      }
    />
  );
}

function Pick({ label, value, options, onChange }) {
  return (
    <label className="ld-option">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Setup({ onStart, onPhones }) {
  const [s, setS] = useState(loadSettings);
  const set = (patch) =>
    setS((old) => {
      const next = { ...old, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const [touched, setTouched] = useState(false);
  const [soloName, setSoloName] = useState('');
  const [teamNames, setTeamNames] = useState(['Team 1', 'Team 2']);
  const [assign, setAssign] = useState({}); // null: taken off a team by hand
  const host = useBuzzHost();
  const solo = s.mode === 'solo';
  const teamsMode = !solo && s.who === 'teams';

  const typed = new Set(teamsMode || solo ? [] : names.map(normName).filter(Boolean));
  const phones = phoneNames(host).filter((n) => !typed.has(normName(n)));
  const phonesKey = phones.join('|');
  useEffect(() => {
    if (phones.length && !touched && !teamsMode) {
      setNames([]);
      setTouched(true);
    }
  }, [phones.length, touched, teamsMode]);
  const edit = (list) => {
    setTouched(true);
    setNames(list);
  };

  // Phones go on teams of two as they join, evenly (an odd one out plays alone). They can be moved.
  useEffect(() => {
    if (!teamsMode) return;
    const next = { ...assign };
    let count = teamNames.length;
    for (const n of phones) {
      if (next[normName(n)] !== undefined) continue;
      const sizes = Array.from({ length: count }, (_, i) => phones.filter((p) => next[normName(p)] === i).length);
      let t = sizes.indexOf(Math.min(...sizes));
      if (t < 0 || sizes[t] >= TEAM_SIZE) t = count++;
      next[normName(n)] = t;
    }
    if (count > teamNames.length) setTeamNames([...teamNames, ...Array.from({ length: count - teamNames.length }, (_, i) => `Team ${teamNames.length + i + 1}`)]);
    if (Object.keys(next).length !== Object.keys(assign).length) setAssign(next);
  }, [phonesKey, teamsMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // A team that kept its "Team 1" name is called after its players: "Mom & Sam".
  const members = membersOf(assign, phones, teamNames.length);
  const teamLabel = (n, i) => (/^(team \d+)?$/i.test(n.trim()) && members[i].length ? members[i].join(' & ') : n.trim() || `Team ${i + 1}`);
  const list = solo
    ? [{ name: soloName.trim() || phones[0] || 'Player', members: phones.slice(0, 1) }]
    : teamsMode
      ? teamNames.map((n, i) => ({ name: teamLabel(n, i), members: members[i] }))
      : [...phones, ...names.map((n, i) => n.trim() || `Player ${phones.length + i + 1}`)].map((name) => ({ name, members: [] }));
  const enough = solo || list.length > 1;
  const noPhone = s.mode === 'race' ? list.filter((t, i) => (teamsMode ? !t.members.length : i >= phones.length)) : [];

  const submit = (e) => {
    e.preventDefault();
    if (!enough || noPhone.length) return;
    onStart({
      mode: s.mode, set: s.set, level: s.level, letters: Number(s.letters), goal: Number(s.goal), turnSecs: Number(s.turnSecs), raceSecs: Number(s.raceSecs), rounds: Number(s.rounds),
      overtime: s.overtime, teams: list,
    });
  };

  const letters = LETTERS[s.set].includes(Number(s.letters)) ? Number(s.letters) : 0;
  return (
    <form className="setup ld-setup" onSubmit={submit}>
      <h1 className="logo ld-logo" aria-label="Word Ladder">
        <Word word="WORD" size="logo" />
        <Word word="LADDER" size="logo" />
      </h1>
      <p className="muted">
        {source.kind === 'sheet' ? `${pools[s.set].length} pairs of words, with your Google Sheet’s` : `${pools[s.set].length} built-in pairs of words. Add a “Word Ladder” tab to your Google Sheet to use your own.`}
      </p>
      {source.skipped.length > 0 && (
        <p className="notice">
          Left out {source.skipped.length} pair{source.skipped.length === 1 ? '' : 's'} from the sheet with no way through: {source.skipped.slice(0, 6).join(', ')}
          {source.skipped.length > 6 && '…'}
        </p>
      )}

      <h2>How do you want to play?</h2>
      <div className="ld-modes" role="group" aria-label="Game mode">
        {Object.entries(MODES).map(([k, m]) => (
          <button type="button" key={k} className={`btn ld-mode ${s.mode === k ? 'primary' : ''}`} aria-pressed={s.mode === k} onClick={() => set({ mode: k })}>
            <b>{m.label}</b>
            <small>{m.blurb}</small>
          </button>
        ))}
      </div>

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

      {solo ? (
        <div className="team-row">
          <input value={soloName} maxLength={24} placeholder={phones[0] || 'Your name'} aria-label="Player name" onChange={(e) => setSoloName(e.target.value)} />
        </div>
      ) : (
        <>
          <ModeSwitch teams={teamsMode} onChange={(t) => set({ who: t ? 'teams' : 'players' })} />
          {teamsMode ? (
            <>
              <p className="muted ld-note">Phones pair up into teams of two as they join. An odd one out plays solo.</p>
              <TeamPicker teamNames={teamNames} onTeamNames={setTeamNames} phones={phones} assign={assign} onAssign={setAssign} onRemovePhone={removePhone} />
            </>
          ) : (
            <>
              {phones.map((n) => (
                <div className="team-row phone-row" key={`phone-${n}`}>
                  <span className="phone-player">📱 {n}</span>
                  <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
                    ✕
                  </button>
                </div>
              ))}
              {names.map((n, i) => (
                <div className="team-row" key={i}>
                  <input value={n} maxLength={24} aria-label={`Player ${i + 1} name`} onChange={(e) => edit(names.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button type="button" className="btn small" onClick={() => edit(names.filter((_, j) => j !== i))} aria-label="Remove player">
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" className="btn small" onClick={() => edit([...names, `Player ${phones.length + names.length + 1}`])}>
                + Add a player
              </button>
            </>
          )}
        </>
      )}

      <div className="ld-options">
        <Pick label="Words" value={s.set} options={Object.entries(SETS)} onChange={(v) => set({ set: v, letters: 0 })} />
        <Pick label="Word length" value={letters} options={[[0, 'A mix'], ...LETTERS[s.set].map((n) => [n, `${n} letters`])]} onChange={(v) => set({ letters: Number(v) })} />
        <Pick label="How hard" value={s.level} options={Object.entries(LEVELS).sort(([a], [b]) => (a === 'mixed' ? -1 : b === 'mixed' ? 1 : a - b))} onChange={(v) => set({ level: v })} />
        {solo ? (
          <Pick label="Ladders" value={s.rounds} options={[3, 5, 10].map((n) => [n, n])} onChange={(v) => set({ rounds: Number(v) })} />
        ) : (
          <Pick label="First to" value={s.goal} options={config.goalOptions.map((n) => [n, `${points(n)} points`])} onChange={(v) => set({ goal: Number(v) })} />
        )}
        {s.mode === 'turns' && <Pick label="Time for each turn" value={s.turnSecs} options={config.turnOptions.map((n) => [n, n ? `${n} seconds` : 'No clock'])} onChange={(v) => set({ turnSecs: Number(v) })} />}
        {s.mode === 'race' && <Pick label="Time for each race" value={s.raceSecs} options={config.raceOptions.map((n) => [n, `${n / 60} minute${n === 60 ? '' : 's'}`])} onChange={(v) => set({ raceSecs: Number(v) })} />}
        {s.mode === 'turns' && (
          <label className="ld-option ld-check">
            <span>
              Overtime
              <small>When a ladder drags on, every turn gets an extra step, so nobody can dodge forever.</small>
            </span>
            <input type="checkbox" checked={s.overtime} onChange={(e) => set({ overtime: e.target.checked })} />
          </label>
        )}
      </div>

      {!enough && <p className="notice">You need at least two {teamsMode ? 'teams' : 'players'}. Or play Solo.</p>}
      {enough && noPhone.length > 0 && <p className="notice">A race needs a phone on every team, so nobody sees the others’ words. Still missing: {noPhone.map((t) => t.name).join(', ')}.</p>}
      <button type="submit" className="btn primary" disabled={!enough || noPhone.length > 0}>
        Start the game
      </button>
    </form>
  );
}

// ---------------------------------------------------------------- the game

function Scores({ game }) {
  if (game.mode === 'solo') {
    return (
      <div className="ld-scores">
        <div className="ld-score">
          <span>{game.teams[0].name}</span>
          <b>{game.teams[0].score / 100} ⭐</b>
        </div>
        <span className="ld-goal-note">
          Ladder {game.round} of {game.rounds}
        </span>
      </div>
    );
  }
  const turn = game.phase === 'turns' ? game.turns.turn : null;
  return (
    <div className="ld-scores">
      {game.teams.map((t, i) => {
        const names = t.members.length > 0 && t.members.join(' & ') !== t.name && t.members.join() !== t.name;
        return (
          <div key={i} className={`ld-score ${turn === i ? 'up' : ''}`} style={{ '--who': colorOf(i) }}>
            <span>
              {t.name}
              {names && <small> {t.members.join(', ')}</small>}
            </span>
            <b>{points(t.score)}</b>
          </div>
        );
      })}
      <span className="ld-goal-note">First to {points(game.goal)}</span>
    </div>
  );
}

const PauseButton = ({ game, act }) => (
  <button className="btn small" onClick={() => act('pause')}>
    {game.pausedAt != null ? '▶ Resume' : '⏸ Pause'}
  </button>
);
const SkipButton = ({ act }) => (
  <button className="btn small" onClick={() => act('stopRound')}>
    Skip this ladder
  </button>
);

// First word → the word being changed → last word.
function Between({ from, to, children }) {
  return (
    <div className="ld-between">
      <div className="ld-end">
        <small>From</small>
        <Word word={from} size="mid" />
      </div>
      <div className="ld-mid">{children}</div>
      <div className="ld-end goal">
        <small>To</small>
        <Word word={to} size="mid" />
      </div>
    </div>
  );
}

const useReady = (game) => {
  const now = useNow(150);
  return now >= game.startsAt && game.pausedAt == null;
};

function TurnsBoard({ game, view, act }) {
  const t = view.turns;
  const team = game.teams[t.turn];
  const hasPhone = useBuzzHost().phones.some((p) => p.team === t.turn);
  const [here, setHere] = useState(false); // play on this screen even though the team has a phone
  useEffect(() => setHere(false), [t.turn]);
  const ready = useReady(game);
  const word = t.words[t.words.length - 1].w;
  const before = t.words[t.words.length - 2]?.w;
  const last = t.last;
  const wrong = last?.why && last.team === t.turn;
  const said = !last
    ? null
    : last.ok
      ? { cls: 'ok', text: `${game.teams[last.team].name} played ${last.word}` }
      : last.pass
        ? { cls: '', text: `${game.teams[last.team].name} passed` }
        : last.time
          ? { cls: 'bad', text: `⏰ ${game.teams[last.team].name} ran out of time` }
          : { cls: 'bad', text: `✗ ${whyNot(last)}` };
  return (
    <main className="ld-stage">
      <Countdown startsAt={game.startsAt} pausedAt={game.pausedAt} />
      <div className="ld-turn" style={{ '--who': colorOf(t.turn) }}>
        <span>
          <b>{t.up && team.members.length > 1 ? t.up : team.name}</b> is up
          {t.up && team.members.length > 1 && <small> for {team.name}</small>}
        </span>
        <Clock endsAt={game.endsAt} startsAt={game.startsAt} pausedAt={game.pausedAt} />
      </div>
      <div className="ld-badges">
        {t.overtime && <span className="ld-badge hot">⚡ Overtime</span>}
        {t.steps > 1 && <span className="ld-badge">{steps(t.steps)} this turn</span>}
        <span className="ld-badge plain">Worth {points(game.value)}</span>
        {game.pausedAt != null && <span className="ld-badge">⏸ Paused</span>}
      </div>
      <Between from={view.from} to={view.to}>
        {hasPhone && !here ? (
          <>
            <Word word={word} to={view.to} was={before} size="huge" />
            <p className="ld-under">Playing on {t.up && team.members.length > 1 ? `${t.up}’s` : 'their'} phone</p>
          </>
        ) : (
          // key: the next team doesn't get the letter that this one picked but never played.
          <LetterPicker key={t.turn} word={word} to={view.to} keys disabled={!ready} nudge={wrong ? last.id : null} onPlay={(w) => act('play', { team: t.turn, word: w })} />
        )}
      </Between>
      <div className={`ld-said ${said?.cls ?? ''}`} role="status" key={last?.id ?? 'none'}>
        {said?.text}
      </div>
      <Trail words={t.words} to={view.to} name={(i) => game.teams[i]?.name} />
      <div className="row">
        <button className="btn small" onClick={() => act('pass')} disabled={!ready}>
          Pass
        </button>
        {hasPhone && (
          <button className="btn small" onClick={() => setHere(!here)}>
            {here ? '📱 Back to the phone' : '⌨ Play on this screen'}
          </button>
        )}
        <PauseButton game={game} act={act} />
        <SkipButton act={act} />
      </div>
    </main>
  );
}

function RaceBoard({ game, view, act }) {
  const phones = useBuzzHost().phones;
  return (
    <main className="ld-stage">
      <Countdown startsAt={game.startsAt} pausedAt={game.pausedAt} />
      <div className="ld-turn">
        <span>
          <b>Go, go, go!</b> <small>Worth {points(game.value)}</small>
        </span>
        <Clock endsAt={game.endsAt} startsAt={game.startsAt} pausedAt={game.pausedAt} />
      </div>
      {game.pausedAt != null && <span className="ld-badge">⏸ Paused</span>}
      <Between from={view.from} to={view.to}>
        <span className="ld-arrow" aria-hidden="true">
          🪜
        </span>
      </Between>
      <div className="ld-lanes">
        {view.runs.map((r, i) => (
          <section key={i} className="ld-lane" style={{ '--who': colorOf(i) }}>
            <header>
              <b>{game.teams[i].name}</b>
              <span>{steps(r.steps)}</span>
            </header>
            <Masked marks={r.marks[r.marks.length - 1]} size="mid" />
            <p className="muted">
              {phones.some((p) => p.team === i) ? `${r.marks[r.marks.length - 1].filter(Boolean).length} of ${view.to.length} letters in place` : '📱 Their phone isn’t connected'}
            </p>
          </section>
        ))}
      </div>
      <div className="row">
        <PauseButton game={game} act={act} />
        <SkipButton act={act} />
      </div>
    </main>
  );
}

function SoloBoard({ game, act }) {
  const run = game.runs[0];
  const { from, to, par } = game.pair;
  const ready = useReady(game);
  const taken = run.words.length - 1;
  return (
    <main className="ld-stage">
      <Countdown startsAt={game.startsAt} pausedAt={game.pausedAt} />
      <div className="ld-badges">
        <span className="ld-badge">It can be done in {par}</span>
        <span className="ld-badge plain">{steps(taken)} so far</span>
        {run.hints > 0 && <span className="ld-badge plain">💡 {run.hints}</span>}
      </div>
      <Between from={from} to={to}>
        <LetterPicker word={current(run.words)} to={to} keys disabled={!ready} hint={run.hint} nudge={run.last?.why ? run.last.id : null} onPlay={(w) => act('play', { team: 0, word: w })} />
      </Between>
      <div className={`ld-said ${run.last?.why ? 'bad' : ''}`} role="status" key={run.last?.id ?? 'none'}>
        {run.last?.why && `✗ ${whyNot(run.last)}`}
      </div>
      <Trail words={run.words.map((w) => ({ w }))} to={to} />
      <div className="row">
        <button className="btn small" onClick={() => act('back', 0)} disabled={taken < 1}>
          ↩ Step back
        </button>
        <button className="btn small" onClick={() => act('hint', 0)} disabled={!ready || run.hint != null}>
          💡 Which letter? (costs a star)
        </button>
        <SkipButton act={act} />
      </div>
    </main>
  );
}

function RoundOver({ game, view, act }) {
  const r = game.result;
  const name = (i) => game.teams[i]?.name;
  const done = gameDone(game);
  const mine = game.turns ? [{ words: game.turns.words }] : view.runs.map((x, i) => ({ team: i, words: x.words.map((w) => ({ w })) }));
  // The way they went was already the shortest: no need to show it twice.
  const best = r.reason === 'win' && r.steps <= game.pair.par;
  return (
    <main className="ld-stage ld-over">
      {r.reason === 'win' && <Celebration duration={4000} fireworks={false} />}
      <h1 className="ld-title">{resultTitle(r, game.mode, name)}</h1>
      {r.stars > 0 && <Stars n={r.stars} />}
      <p className="ld-sub">{resultNote(r, game.mode)}</p>
      <div className="ld-ladders">
        {mine.map((m, i) => (
          <section key={i} className={`ld-panel ${game.mode === 'race' && r.team === i ? 'won' : ''}`} style={m.team != null ? { '--who': colorOf(m.team) } : undefined}>
            <h2>{game.mode === 'race' ? `${r.team === i ? '🏁 ' : ''}${name(i)}` : game.mode === 'solo' ? 'Your ladder' : 'The ladder'}</h2>
            <Trail words={m.words} to={view.to} name={name} />
          </section>
        ))}
      </div>
      {best ? (
        <p className="ld-under">{r.steps < game.pair.par ? 'Even shorter than the way we knew!' : 'That’s as short as it gets with everyday words!'}</p>
      ) : (
        <section className="ld-panel way">
          <h2>It can be done in {steps(game.pair.par)}</h2>
          <Trail words={game.pair.path.map((w) => ({ w }))} to={view.to} />
        </section>
      )}
      <button className="btn primary ld-big" onClick={() => act('go')}>
        {done ? (game.mode === 'solo' ? 'See your stars' : 'See the winner') : 'Next two words'}
        {!HERE && ' (Enter)'}
      </button>
    </main>
  );
}

function Results({ game, act, onNewGame }) {
  const ranked = game.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  const winners = ranked.filter((t) => t.score === top).map((t) => t.name);
  // The crowd cheers for the winner, along with the "winner" song if there is one.
  useEffect(() => {
    if (top <= 0) return undefined;
    playSound('fanfare', volumeOf('cheer'));
    playLadder('winner');
    return stopLadder;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const solo = game.mode === 'solo';
  return (
    <main className="ld-stage ld-over">
      {top > 0 && <Celebration duration={12000} sound volume={volumeOf('fireworks')} />}
      <h1 className="ld-title">{solo ? `${top / 100} star${top === 100 ? '' : 's'}${HERE ? '' : `, ${ranked[0].name}`}!` : top > 0 ? `${winners.join(' and ')} win${winners.length > 1 || winners[0].includes('&') ? '' : 's'}!` : 'Game over'}</h1>
      {solo ? (
        <p className="ld-sub">Out of {game.round * 3} on {game.round} ladder{game.round === 1 ? '' : 's'}</p>
      ) : (
        <ol className="ld-board">
          {ranked.map((t) => (
            <li key={t.i} className={t.score === top && top > 0 ? 'top' : ''} style={{ '--who': colorOf(t.i) }}>
              <span>{t.name}</span>
              <b>{points(t.score)}</b>
            </li>
          ))}
        </ol>
      )}
      <div className="row">
        <button className="btn" onClick={() => act('keepPlaying')}>
          Keep playing
        </button>
        <button className="btn primary ld-big" onClick={onNewGame}>
          New game
        </button>
      </div>
    </main>
  );
}
