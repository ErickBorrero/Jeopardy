// The page each player opens on their phone (via the QR code on the TV).
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Peer, keepAlive, loadRelay, peerIdFor } from './peer.js';
import { fmt } from '../format.js';
import { FeudEs, JeopardyEs, LangButton, PHONE_TEXT, SPANISH_KINDS } from './spanish.jsx';
import { useAwake } from '../awake.js';
import { samePlayer } from '../match.js';
import { feudPhone, mayRead } from '../../games/feud/phone.js';
import { GAMES, picture } from '../home/games.js';
import { wide } from '../home/letters.js';
import { DOT, PAWNS } from './pawns.js';
import Pawn from './Pawn.jsx';
import TeamPhone, { size } from './TeamPhone.jsx';
import './join-phone.css';
import CantReach from '../components/CantReach.jsx';
import Celebration from '../components/Celebration.jsx';
import MillionairePhone from '../../games/millionaire/Phone.jsx';
import ChainPhone from '../../games/chain/Phone.jsx';
import WavelengthPhone from '../../games/wavelength/Phone.jsx';
import CodenamesPhone from '../../games/codenames/Phone.jsx';
import BingoPhone from '../../games/bingo/Phone.jsx';
import LadderPhone from '../../games/ladder/Phone.jsx';
import PyramidPhone from '../../games/pyramid/Phone.jsx';

// Loaded only when it's played, because it brings the 3D engine along.
const LabyrinthPhone = lazy(() => import('../../games/labyrinth/Phone.jsx'));
const WallflowersPhone = lazy(() => import('../../games/wallflowers/Phone.jsx'));
const BattleshipPhone = lazy(() => import('../../games/battleship/Phone.jsx'));
const NightPhone = lazy(() => import('../../games/night/Phone.jsx'));
const PropHuntPhone = lazy(() => import('../../games/prophunt/Phone.jsx'));

// Phases where phones can buzz in (Jeopardy board, Family Feud face-off).
const BUZZ_PHASES = ['board', 'faceoff'];

// Games where every phone is one player (not a member of a team). extra.teams: this time they are on
// teams after all (Battleship's Two teams).
const SOLO_KINDS = ['wavelength', 'codenames', 'labyrinth', 'bingo', 'ladder', 'wallflowers', 'battleship', 'pyramid', 'prophunt', 'night'];
const isSolo = (game) => SOLO_KINDS.includes(game.kind) && !game.extra?.teams;

const TEAM_KEY = 'jeopardy-phone-team';
const NAME_KEY = 'jeopardy-phone-name';
const LANG_KEY = 'phone-lang'; // this phone's own choice, for the next TV it joins
const COLOR_KEY = 'phone-color'; // and the color of its game piece
const FOR_TEAM_KEY = 'phone-for-team'; // one phone per team: whose it is. Only in this tab, so a new scan asks again
const PENALTY_MS = 750;

function readForTeam() {
  try {
    return JSON.parse(sessionStorage.getItem(FOR_TEAM_KEY));
  } catch {
    return null;
  }
}

// Opened without a code (e.g. from the "join from a phone" link): ask for it.
// Line: how it gets to the TV, when that's not over the network (the join screen's demo in main.jsx).
export default function PhoneEntry({ code: initial, Line = Peer }) {
  const [code, setCode] = useState(initial);
  const [typed, setTyped] = useState('');
  if (code) return <BuzzerPhone code={code} Line={Line} />;
  const go = (e) => {
    e.preventDefault();
    const c = typed.trim().toUpperCase();
    if (c.length !== 4) return;
    window.history.replaceState(null, '', `/?room=${c}`);
    setCode(c);
  };
  return (
    <form className="phone" onSubmit={go}>
      <h1 className="phone-title">Join the game</h1>
      <p className="phone-msg">Type the 4-letter code shown on the TV</p>
      <input
        className="code-input"
        value={typed}
        maxLength={4}
        autoCapitalize="characters"
        autoComplete="off"
        onChange={(e) => setTyped(e.target.value.toUpperCase())}
        autoFocus
      />
      <button className="btn primary" type="submit" disabled={typed.trim().length !== 4}>
        Join
      </button>
    </form>
  );
}

function BuzzerPhone({ code, Line }) {
  const [status, setStatus] = useState('connecting'); // connecting | connected | missing | offline
  const [game, setGame] = useState(null); // latest state from the TV
  // Early-buzz penalty: tapping before buzzing opens locks this phone briefly,
  // and every extra early tap restarts the lock, so mashing doesn't pay.
  const [penalty, setPenalty] = useState(false);
  const penaltyTimer = useRef(null);
  useEffect(() => () => clearTimeout(penaltyTimer.current), []);
  const [attempts, setAttempts] = useState(0);
  const [player, setPlayer] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const [wagerInput, setWagerInput] = useState('');
  const [wagerSent, setWagerSent] = useState(false);
  const [finalWager, setFinalWager] = useState('');
  const [finalAnswer, setFinalAnswer] = useState('');
  const [editingAnswer, setEditingAnswer] = useState(false);
  // Has this phone told the TV its name? (Remembered, so refreshes rejoin on their own.)
  const [registered, setRegistered] = useState(() => Boolean(localStorage.getItem(NAME_KEY)));
  const registeredRef = useRef(registered);
  registeredRef.current = registered;
  const connRef = useRef(null);
  // True after opening the page or typing a name, until the TV has been told. It brings a player
  // the host removed back onto the setup screen; reconnecting on its own doesn't.
  const backRef = useRef(true);
  // Quick updates from the TV (Labyrinth: where everyone is) go straight to the game's screen.
  const liveRef = useRef({ last: null, hear: null });
  // Team to (re)join by name. null = the team named after this player; '' = let me pick.
  const wantTeam = useRef(localStorage.getItem(TEAM_KEY));
  const playerRef = useRef(player);
  playerRef.current = player.trim();

  // at: so the TV can tell which messages came in late (smooth.js).
  const send = (msg) => connRef.current?.open && connRef.current.send({ ...msg, at: Date.now() });
  const sendJoin = (conn, msg) => {
    if (!conn?.open) return;
    conn.send({ type: 'join', ...msg, back: backRef.current, lang: localStorage.getItem(LANG_KEY), color: localStorage.getItem(COLOR_KEY) });
    backRef.current = false;
  };

  // One phone per team: this phone is that team's from now on, { i, name }. null: it asks which team it's for.
  const forTeam = useRef(readForTeam());
  const keepFor = (team) => {
    forTeam.current = team;
    if (team) sessionStorage.setItem(FOR_TEAM_KEY, JSON.stringify(team));
    else sessionStorage.removeItem(FOR_TEAM_KEY);
  };
  const takeTeam = (i) => {
    keepFor(i == null ? null : { i, name: game.teams[i].name });
    sendJoin(connRef.current, { team: i, name: '' });
  };

  const joinTeam = (index, teamName) => {
    wantTeam.current = teamName;
    if (teamName == null) localStorage.removeItem(TEAM_KEY);
    else localStorage.setItem(TEAM_KEY, teamName);
    localStorage.setItem(NAME_KEY, playerRef.current);
    sendJoin(connRef.current, { team: index, name: playerRef.current });
  };

  // Before the game starts: send our name so the TV lists us as a team.
  const register = (e) => {
    e.preventDefault();
    if (!playerRef.current) return;
    localStorage.setItem(NAME_KEY, playerRef.current);
    localStorage.removeItem(TEAM_KEY);
    wantTeam.current = null;
    setRegistered(true);
    backRef.current = true;
    sendJoin(connRef.current, { team: null, name: playerRef.current });
  };

  // A new Daily Double wager request clears the last one's "sent" state.
  const wagerKey = game?.wager ? `${game.wager.team}-${game.wager.max}` : null;
  useEffect(() => {
    setWagerSent(false);
    if (game?.wager) setWagerInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wagerKey]);

  // Start each Final Jeopardy with empty boxes.
  useEffect(() => {
    setFinalWager('');
    setFinalAnswer('');
    setEditingAnswer(false);
  }, [game?.phase]);

  const sendWager = (amount) => {
    const w = game.wager;
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n < w.min || n > w.max) return;
    send({ type: 'wager', amount: n });
    setWagerSent(true);
  };

  // In Spanish? The TV keeps each player's language; before it has our name, this phone's last choice counts.
  const [ownLang, setOwnLang] = useState(() => localStorage.getItem(LANG_KEY) || 'en');
  const lang = game?.me ? game.lang : ownLang;
  // Millionaire: whoever plays the Spanish questions gets the whole phone in Spanish.
  const spanishSet = Boolean(game?.extra?.spanish?.includes(game.you));
  const es = spanishSet || (lang === 'es' && (!game || SPANISH_KINDS.includes(game.kind)));
  const t = PHONE_TEXT[es ? 'es' : 'en'];
  const saveLang = (l) => {
    localStorage.setItem(LANG_KEY, l);
    setOwnLang(l);
  };
  // The TV changed it for us.
  useEffect(() => {
    if (game?.me && game.lang && game.lang !== ownLang) saveLang(game.lang);
  }, [game?.me, game?.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // The color of our piece, for next time. (Only while it's ours to pick: in a game with teams it's the team's.)
  const picked = game?.arrows ? game.color : null;
  useEffect(() => {
    if (picked) localStorage.setItem(COLOR_KEY, picked);
  }, [picked]);

  // This browser opened the game in another tab (or reconnected there): this tab stands aside
  // until "Use this tab" is pressed. reclaim (re)starts the connection.
  const [replaced, setReplaced] = useState(false);
  const reclaimRef = useRef(() => {});

  useEffect(() => {
    let dead = false;
    let retry = null;
    let giveUp = null;
    let peer = null;
    let stopAlive = () => {};
    let standAside = false;
    let shook = false;

    const schedule = (ms = 2000) => {
      if (dead || standAside) return;
      clearTimeout(retry);
      retry = setTimeout(connectToHost, ms);
    };

    function connectToHost() {
      if (dead || standAside || !peer || peer.destroyed) return;
      if (peer.disconnected) {
        peer.reconnect();
        return schedule();
      }
      stopAlive();
      connRef.current?.close();
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      connRef.current = conn;
      setAttempts((n) => n + 1);
      // Some phones/networks never finish connecting and never report an error,
      // so give each attempt a time limit and try again.
      clearTimeout(giveUp);
      giveUp = setTimeout(() => {
        if (connRef.current === conn && !conn.open) {
          conn.close();
          schedule(500);
        }
      }, 10000);
      conn.on('open', () => {
        clearTimeout(giveUp);
        setStatus('connected');
        setAttempts(0);
        stopAlive = keepAlive(conn, 'player', () => {
          // The TV went quiet: start over.
          if (connRef.current !== conn) return;
          conn.close();
          setStatus('connecting');
          schedule(500);
        });
      });
      conn.on('data', (msg) => {
        if (msg?.type === 'replaced') {
          standAside = true;
          stopAlive();
          setReplaced(true);
          return;
        }
        if (msg?.type === 'live') {
          liveRef.current.last = msg.data;
          liveRef.current.hear?.(msg.data);
          return;
        }
        if (msg?.type !== 'state') return;
        // got: when it arrived, to line the phone's clock up with the TV's (msg.now).
        setGame({ ...msg, got: Date.now() });
        const name = playerRef.current;
        if (msg.extra?.onePhone) {
          const mine = forTeam.current;
          // The team can get another name on the setup screen. After a refresh or a nap, this phone goes back to its team by itself.
          if (mine && msg.you != null) {
            const { name: now } = msg.teams[msg.you];
            if (mine.i !== msg.you || mine.name !== now) keepFor({ i: msg.you, name: now });
          } else if (mine) {
            const i = msg.teams[mine.i]?.name === mine.name ? mine.i : msg.teams.findIndex((t) => t.name === mine.name);
            if (i >= 0) sendJoin(conn, { team: i, name: '' });
          }
        } else if (msg.you == null && registeredRef.current && name) {
          if (!msg.teams.length) {
            // Game not started yet: make sure the TV has our name.
            if (msg.me !== name) sendJoin(conn, { team: null, name });
          } else if (wantTeam.current !== '') {
            // Join our own team (named after us) or the team we picked before,
            // after the game starts, a refresh or a dropped connection.
            // When each phone is one player, our own name comes first: a name picked in an earlier
            // game would put two phones on one player (and one's Bingo taps on the other's card).
            const at = (n) => msg.teams.findIndex((t) => t.name.trim().toLowerCase() === n.toLowerCase());
            const own = isSolo(msg) ? at(name) : -1;
            const i = own >= 0 ? own : at(wantTeam.current ?? name);
            if (i >= 0) sendJoin(conn, { team: i, name });
            // No team by that name: the TV may have put us on a team itself (Millionaire's Teams).
            else if (msg.me !== name) sendJoin(conn, { team: null, name, auto: true });
          }
        }
        if (msg.buzz.winner != null && msg.buzz.winner === msg.you && !shook) navigator.vibrate?.(250);
        shook = msg.buzz.winner != null; // once per buzz, however many updates follow
      });
      conn.on('close', () => {
        if (connRef.current !== conn) return;
        setStatus('connecting');
        schedule();
      });
    }

    loadRelay().then(() => {
      if (dead) return;
      peer = new Line();
      peer.on('open', connectToHost);
      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') setStatus('missing');
        else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) setStatus('offline');
        schedule(3000);
      });
    });

    // Phones drop the connection when the screen locks; reconnect when it comes back.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !connRef.current?.open) connectToHost();
    };
    document.addEventListener('visibilitychange', onVisible);

    reclaimRef.current = () => {
      standAside = false;
      setReplaced(false);
      setStatus('connecting');
      connectToHost();
    };

    return () => {
      dead = true;
      clearTimeout(retry);
      clearTimeout(giveUp);
      stopAlive();
      document.removeEventListener('visibilitychange', onVisible);
      peer?.destroy();
    };
  }, [code, Line]);

  // Family Feud says whose turn it is on every phone, and shakes the one that's up.
  const feud = game?.kind === 'feud';
  const turn = feud && game.you != null && game.teams.length ? feudPhone(game, t) : null;
  useAwake(feud || Boolean(game?.extra?.onePhone)); // a team's only buzzer can't go dark
  const moment = turn?.mine ? turn.label + turn.sub : null;
  useEffect(() => {
    if (moment) navigator.vibrate?.(250);
  }, [moment]);

  // On unless the TV turned it off. Turning it off mid-lock frees the phone at once.
  const earlyLock = game?.extra?.earlyLock !== false;
  const locked = penalty && earlyLock;
  const buzz = (e) => {
    e.preventDefault();
    if (turn?.here) send({ type: 'player', action: 'here' });
    const b = game?.buzz;
    if (!b || !BUZZ_PHASES.includes(game.phase) || game.wager || b.winner != null || b.lockedOut.includes(game.you)) return;
    // Feud face-off: only the player who's up for the team can buzz.
    const up = game.buzzers?.[game.you];
    if (up != null && up.trim().toLowerCase() !== (game.me || '').trim().toLowerCase()) return;
    if (b.open && !locked) {
      send({ type: 'buzz' });
      return;
    }
    // The host can turn the early-buzz lock off (Jeopardy): an early tap then just does nothing.
    if (!earlyLock) return;
    setPenalty(true);
    clearTimeout(penaltyTimer.current);
    penaltyTimer.current = setTimeout(() => setPenalty(false), PENALTY_MS);
  };

  if (replaced) {
    return (
      <div className="phone">
        <div className="phone-code">Game {code}</div>
        <p className="phone-msg">This game is open in another tab or window on this phone, so this one stepped aside.</p>
        <button className="btn primary phone-team" onClick={() => reclaimRef.current()}>
          Use this tab instead
        </button>
      </div>
    );
  }

  const langButton = game && !spanishSet && SPANISH_KINDS.includes(game.kind) ? <LangButton es={es} send={send} onChange={saveLang} /> : null;

  if (status !== 'connected' || !game) {
    return (
      <div className="phone">
        <div className="phone-code">{t.game} {code}</div>
        <p className="phone-msg">
          {status === 'missing'
            ? t.missing
            : status === 'offline'
              ? t.offline
              : attempts > 1
                ? t.trying(attempts)
                : t.connecting}
        </p>
        {status === 'connecting' && <CantReach es={es} />}
      </div>
    );
  }

  // One phone per team: no names, only which team this phone is for.
  const onePhone = Boolean(game.extra?.onePhone && game.teams.length);
  if (onePhone && (game.you == null || game.phase === 'setup')) return <TeamPhone game={game} t={t} langButton={langButton} onPick={takeTeam} />;

  if (!game.teams.length) {
    const g = GAMES.find((x) => x.id === game.kind) ?? GAMES[0];
    if (!registered) {
      return (
        <div className="phone join-phone">
          <form className="join-pstage" onSubmit={register}>
            <h1 style={{ color: g.ink, fontSize: size(Math.min(60, 344 / wide(g.name))) }}>{g.name}</h1>
            <p className="join-sr">{t.who}</p>
            <img className="join-ptoy" src={picture(g)} alt="" />
            <div className="join-pplate" />
            <input
              className="name-input"
              value={player}
              maxLength={20}
              placeholder={t.typeName}
              aria-label={t.name}
              autoComplete="off"
              onChange={(e) => setPlayer(e.target.value)}
              autoFocus
            />
            <button className="join-go" type="submit" disabled={!player.trim()}>
              {t.join}
            </button>
            {langButton}
          </form>
        </div>
      );
    }
    const name = player.trim();
    // "You're in, Sam!": the name is read out with the heading, and seen on the plate.
    const [before, after] = t.youreIn('\u0000').split('\u0000');
    return (
      <div className="phone join-phone">
        <div className="join-pstage">
          <h1 style={{ color: '#ffcc33', fontSize: size(Math.min(66, 344 / wide(before.replace(/,\s*$/, '') + after))) }}>
            <span className="join-sr">{t.youreIn(name)}</span>
            <span aria-hidden="true">{before.replace(/,\s*$/, '')}{after}</span>
          </h1>
          {game.color && <Pawn className="join-ppiece" color={game.color} front alt={t.colors[game.color]} />}
          {game.arrows?.map((c, i) => (
            <Arrow key={i} color={c} left={!i} label={i ? t.nextColor : t.lastColor} onClick={() => send({ type: 'color', step: i ? 1 : -1 })} />
          ))}
          <div className="join-pplate" />
          <div className="join-pname" style={{ fontSize: size(Math.min(30, 270 / Math.max(1, wide(name.toUpperCase())))) }}>{name}</div>
          <p>{t.waitStart}</p>
          {game.shared && <p className="notice">{t.sameName(name)}</p>}
          <button className="join-change" onClick={() => setRegistered(false)}>
            {t.changeName}
          </button>
          {langButton}
        </div>
      </div>
    );
  }

  if (game.you == null) {
    const named = player.trim().length > 0;
    return (
      <div className="phone">
        <h1 className="phone-title">{isSolo(game) ? t.whichPlayer : t.pickTeam}</h1>
        <input
          className="name-input"
          value={player}
          maxLength={20}
          placeholder={t.name}
          aria-label={t.name}
          autoComplete="off"
          onChange={(e) => setPlayer(e.target.value)}
        />
        <p className="phone-msg">
          {isSolo(game) ? (named ? t.tapName : t.typeTapName) : named ? t.nowTeam : t.typeTeam}
        </p>
        <div className="phone-teams">
          {game.teams.map((team, i) => (
            <button
              key={i}
              className="btn phone-team"
              disabled={!named}
              onClick={() => {
                setRegistered(true);
                joinTeam(i, team.name);
              }}
            >
              {team.name}
            </button>
          ))}
        </div>
        {langButton}
      </div>
    );
  }

  const me = game.teams[game.you];
  const money = feud || ['chain', 'ladder'].includes(game.kind) ? (n) => `${n} pts` : game.kind === 'millionaire' ? (n) => `$${n.toLocaleString('en-US')}` : fmt;
  const b = game.buzz;
  const w = game.wager;

  const head = (
    <div className="phone-head">
      <span>
        {!onePhone && player.trim() && player.trim().toLowerCase() !== me.name.trim().toLowerCase() && <>{player.trim()} · </>}
        {me.name} · <strong>{money(me.score)}</strong>
      </span>
      <span className="phone-head-buttons">
        {langButton}
        <button className="btn small" onClick={() => (onePhone ? takeTeam(null) : joinTeam(null, ''))}>
          {isSolo(game) ? 'Change player' : es ? t.changeTeam : 'Change team'}
        </button>
      </span>
    </div>
  );
  // Two phones on one player: they'd share a card, a spymaster's key, a pair of legs…
  const solo = (screen) =>
    game.shared ? (
      <>
        <div className="phone-shared" role="status">
          Another phone is also playing as {me.name}.
          <button className="btn small" onClick={() => joinTeam(null, '')}>
            That's not me
          </button>
        </div>
        {screen}
      </>
    ) : (
      screen
    );

  // Who Wants to Be a Millionaire has its own phone screens (the winner screen below is shared).
  if (game.kind === 'millionaire' && game.phase !== 'over') return <MillionairePhone game={game} send={send} head={head} es={es} />;
  // Chain Reaction too.
  if (game.kind === 'chain' && game.phase !== 'over') return <ChainPhone game={game} send={send} head={head} />;
  // And Word Ladder, where each phone is one player.
  if (game.kind === 'ladder' && game.phase !== 'over') return solo(<LadderPhone game={game} send={send} head={head} />);
  // Wavelength: everyone is on one family team, and each phone is one player (game over included).
  if (game.kind === 'wavelength') return solo(<WavelengthPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />);
  // Codenames: each phone is one player too (Red / Blue is part of the game, not the phone's team).
  if (game.kind === 'codenames') return solo(<CodenamesPhone game={game} send={send} es={es} langButton={langButton} onChangePlayer={() => joinTeam(null, '')} />);

  // Pyramid: each phone is one player; the pairs are part of the game, not the phone's team.
  if (game.kind === 'pyramid') return solo(<PyramidPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />);

  // Bingo: each phone is one player's card.
  if (game.kind === 'bingo') return solo(<BingoPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />);

  // Labyrinth: each phone is one explorer's eyes.
  if (game.kind === 'labyrinth')
    return solo(
      <Suspense fallback={<div className="phone"><p className="phone-msg">Building the labyrinth…</p></div>}>
        <LabyrinthPhone game={game} send={send} live={liveRef.current} onChangePlayer={() => joinTeam(null, '')} />
      </Suspense>
    );

  // Wallflowers: each phone is one hider or seeker.
  if (game.kind === 'wallflowers')
    return solo(
      <Suspense fallback={<div className="phone"><p className="phone-msg">Opening the doors…</p></div>}>
        <WallflowersPhone game={game} send={send} live={liveRef.current} onChangePlayer={() => joinTeam(null, '')} />
      </Suspense>
    );

  // Prop Hunt: each phone is one hider or seeker.
  if (game.kind === 'prophunt')
    return solo(
      <Suspense fallback={<div className="phone"><p className="phone-msg">Moving the furniture…</p></div>}>
        <PropHuntPhone game={game} send={send} live={liveRef.current} onChangePlayer={() => joinTeam(null, '')} />
      </Suspense>
    );

  // Children of the Night: each phone is one child, or the Seeker.
  if (game.kind === 'night')
    return solo(
      <Suspense fallback={<div className="phone"><p className="phone-msg">Into the forest…</p></div>}>
        <NightPhone game={game} send={send} live={liveRef.current} onChangePlayer={() => joinTeam(null, '')} />
      </Suspense>
    );

  // Battleship: each phone is one captain, or one of a team's.
  if (game.kind === 'battleship')
    return solo(
      <Suspense fallback={<div className="phone"><p className="phone-msg">Setting sail…</p></div>}>
        <BattleshipPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />
      </Suspense>
    );

  // Daily Double for this team: enter the wager here.
  if (w && w.team === game.you) {
    const n = Number(wagerInput);
    const valid = wagerInput !== '' && Number.isFinite(n) && n >= w.min && n <= w.max;
    return (
      <form
        className="phone"
        onSubmit={(e) => {
          e.preventDefault();
          sendWager(wagerInput);
        }}
      >
        {head}
        <div className="daily-double phone-dd">DAILY DOUBLE!</div>
        {es && game.extra?.clue && <JeopardyEs clue={game.extra.clue} />}
        {wagerSent ? (
          <p className="phone-msg">{t.wagerSent}</p>
        ) : (
          <>
            <p className="phone-msg">
              {t.howMuch}
              <br />
              <span className="muted">
                {fmt(w.min)} – {fmt(w.max)}
              </span>
            </p>
            <input
              className="wager-input"
              type="number"
              inputMode="numeric"
              min={w.min}
              max={w.max}
              value={wagerInput}
              placeholder="$"
              onChange={(e) => setWagerInput(e.target.value)}
              autoFocus
            />
            <div className="row">
              <button className="btn primary" type="submit" disabled={!valid}>
                {t.lockWager}
              </button>
              <button className="btn" type="button" onClick={() => sendWager(w.max)}>
                {t.trueDD} ({fmt(w.max)})
              </button>
            </div>
          </>
        )}
      </form>
    );
  }

  // Final Jeopardy: wager, then answer, all on the phone.
  const f = game.phase === 'final' ? game.final : null;
  if (f) {
    let body;
    if (f.stage === 'wager') {
      const n = Number(finalWager);
      const valid = finalWager !== '' && Number.isInteger(n) && n >= 0 && n <= f.max;
      body =
        f.max === 0 ? (
          <p className="phone-msg">{t.cantWager(fmt(me.score))}</p>
        ) : f.wager != null ? (
          <>
            <p className="phone-msg">{t.lockedWager(fmt(f.wager))}</p>
            <p className="muted">{t.waitClue}</p>
          </>
        ) : (
          <form
            className="phone-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) send({ type: 'finalWager', amount: n });
            }}
          >
            <p className="phone-msg">
              {t.howMuch}
              <br />
              <span className="muted">$0 – {fmt(f.max)} {t.secret}</span>
            </p>
            <input
              className="wager-input"
              type="number"
              inputMode="numeric"
              min={0}
              max={f.max}
              value={finalWager}
              placeholder="$"
              onChange={(e) => setFinalWager(e.target.value)}
            />
            <div className="row">
              <button className="btn primary" type="submit" disabled={!valid}>
                {t.lockWager}
              </button>
              <button className="btn" type="button" onClick={() => send({ type: 'finalWager', amount: f.max })}>
                {t.allIn} ({fmt(f.max)})
              </button>
            </div>
          </form>
        );
    } else if (f.stage === 'answer' && (f.answer == null || editingAnswer)) {
      body = (
        <form
          className="phone-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!finalAnswer.trim()) return;
            send({ type: 'finalAnswer', text: finalAnswer });
            setEditingAnswer(false);
          }}
        >
          <p className="phone-msg">{t.typeAnswer}</p>
          <textarea
            className="answer-input"
            value={finalAnswer}
            maxLength={120}
            rows={3}
            placeholder={t.whatIs}
            onChange={(e) => setFinalAnswer(e.target.value)}
            autoFocus
          />
          <button className="btn primary" type="submit" disabled={!finalAnswer.trim()}>
            {t.submit}
          </button>
        </form>
      );
    } else if (f.stage === 'answer') {
      body = (
        <>
          <p className="phone-msg">{t.answerSent}</p>
          <div className="phone-answer">{f.answer}</div>
          <button className="btn small" onClick={() => setEditingAnswer(true)}>
            {t.changeAnswer}
          </button>
        </>
      );
    } else {
      body = (
        <>
          <p className="phone-msg">{t.answersIn}</p>
          {f.answer && <div className="phone-answer">{f.answer}</div>}
        </>
      );
    }
    return (
      <div className="phone">
        {head}
        <div className="daily-double phone-dd">FINAL JEOPARDY!</div>
        <div className="phone-code">{es ? f.es?.category ?? f.category : f.category}</div>
        {es && f.es?.clue && (
          <div className="phone-es">
            <p className="phone-es-q">{f.es.clue}</p>
            {f.es.solution && <p className="phone-es-a">{f.es.solution}</p>}
          </div>
        )}
        {body}
      </div>
    );
  }

  // Game over: celebrate on the winners' phones.
  if (game.phase === 'over') {
    const top = Math.max(...game.teams.map((x) => x.score));
    const wonBy = game.extra?.wonBy; // the team that won, when it isn't only the score that says so (Family Feud)
    const won = wonBy == null ? me.score === top : wonBy === game.you;
    const place = Math.max(2, game.teams.filter((x) => x.score > me.score).length + 1);
    return (
      <div className="phone">
        {won && <Celebration duration={10000} />}
        {head}
        <div className={`buzzer ${won ? 'won' : 'lost'} static`}>{won ? t.youWon : t.gameOver}</div>
        <p className="phone-msg">
          {won ? t.champion(money(me.score)) : t.place(place, money(me.score))}
        </p>
      </div>
    );
  }

  let look = 'wait';
  let label = t.getReady;
  let sub = earlyLock ? t.waitLock : t.wait;
  if (w) {
    label = t.dd;
    sub = t.isWagering(game.teams[w.team]?.name);
  } else if (game.phase === 'final') {
    sub = t.finalNoBuzz;
  } else if (turn) {
    ({ look, label, sub } = turn);
  } else if (game.phase === 'over') {
    label = t.gameOver;
    sub = '';
  } else if (b.winner === game.you) {
    look = 'won';
    label = t.in;
    sub = t.answerNow;
  } else if (b.winner != null) {
    look = 'lost';
    label = t.tooSlow;
    const team = game.teams[b.winner]?.name;
    sub = t.buzzedIn(b.winnerName && !samePlayer(b.winnerName, team) ? `${b.winnerName} (${team})` : team);
  } else if (b.lockedOut.includes(game.you)) {
    look = 'out';
    label = t.lockedOut;
    sub = t.alreadyAnswered;
  } else if (b.open) {
    look = 'open';
    label = t.buzz;
    sub = '';
  }

  // In Spanish: the question goes along with the buzzer.
  const x = game.extra ?? {};
  const spanish = !es ? null : feud ? x.fast ? <FastEs key={x.fast.player} fast={x.fast} may={mayRead(game)} /> : <FeudEs question={x.question} answers={x.answers} /> : <JeopardyEs board={x.board} clue={x.clue} />;
  return (
    <div className={`phone ${spanish ? 'with-es' : ''}`}>
      {head}
      {spanish}
      <button
        className={`buzzer ${locked ? 'penalty' : look}`}
        onPointerDown={buzz}
        onContextMenu={(e) => e.preventDefault()}
      >
        {locked ? t.tooEarly : label}
      </button>
      <p className="phone-msg">{locked ? t.lockedMoment : sub}</p>
    </div>
  );
}

// Next to your piece: a big arrow in the color it's going to be. No words, so that somebody who can't read yet can use it too.
function Arrow({ color, left, label, onClick }) {
  // All the pieces are loaded ahead of the first tap, so every color is there right away.
  useEffect(() => {
    if (left) PAWNS.forEach((c) => (new Image().src = `/join/${c}-front.webp`));
  }, [left]);
  return (
    <button type="button" className={`join-arrow ${left ? 'left' : 'right'}`} style={{ background: DOT[color] }} aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={left ? 'M16 4 6.5 12 16 20Z' : 'M8 4 17.5 12 8 20Z'} />
      </svg>
    </button>
  );
}

// Fast Money: Player 2 waits in another room with their phone, so it doesn't show the questions. When the TV doesn't
// know who's playing, the player who's answering has to ask for them.
function FastEs({ fast, may }) {
  const [open, setOpen] = useState(false);
  if (!fast.question || may === 'no') return null;
  if (!open && may === 'ask')
    return (
      <div className="phone-es">
        <p>¿Estás respondiendo tú? Puedes ver las preguntas en español.</p>
        <p className="muted">Si eres el otro jugador, ¡no mires!</p>
        <button className="btn primary" onClick={() => setOpen(true)}>
          Soy yo: ver las preguntas
        </button>
      </div>
    );
  return (
    <div className="phone-es">
      <div className="phone-es-cat">
        Pregunta {fast.idx + 1} de {fast.count}
      </div>
      <p className="phone-es-q">{fast.question}</p>
    </div>
  );
}
