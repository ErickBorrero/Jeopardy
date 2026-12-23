// The page each player opens on their phone (via the QR code on the TV).
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Peer, hasRelay, keepAlive, loadRelay, peerIdFor } from './peer.js';
import { fmt } from '../format.js';
import Celebration from '../components/Celebration.jsx';
import MillionairePhone from '../../games/millionaire/Phone.jsx';
import ChainPhone from '../../games/chain/Phone.jsx';
import WavelengthPhone from '../../games/wavelength/Phone.jsx';
import CodenamesPhone from '../../games/codenames/Phone.jsx';
import BingoPhone from '../../games/bingo/Phone.jsx';
import LadderPhone from '../../games/ladder/Phone.jsx';

// Loaded only when it's played, because it brings the 3D engine along.
const LabyrinthPhone = lazy(() => import('../../games/labyrinth/Phone.jsx'));
const WallflowersPhone = lazy(() => import('../../games/wallflowers/Phone.jsx'));
const BattleshipPhone = lazy(() => import('../../games/battleship/Phone.jsx'));

// Phases where phones can buzz in (Jeopardy board, Family Feud face-off).
const BUZZ_PHASES = ['board', 'faceoff'];

// Games where every phone is one player (not a member of a team). extra.teams: this time they are on
// teams after all (Battleship's Two teams).
const SOLO_KINDS = ['wavelength', 'codenames', 'labyrinth', 'bingo', 'wallflowers', 'battleship'];
const isSolo = (game) => SOLO_KINDS.includes(game.kind) && !game.extra?.teams;

const TEAM_KEY = 'jeopardy-phone-team';
const NAME_KEY = 'jeopardy-phone-name';
const PENALTY_MS = 750;

// Opened without a code (e.g. from the "join from a phone" link): ask for it.
export default function PhoneEntry({ code: initial }) {
  const [code, setCode] = useState(initial);
  const [typed, setTyped] = useState('');
  if (code) return <BuzzerPhone code={code} />;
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

function BuzzerPhone({ code }) {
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

  const send = (msg) => connRef.current?.open && connRef.current.send(msg);
  const sendJoin = (conn, msg) => {
    if (!conn?.open) return;
    conn.send({ type: 'join', ...msg, back: backRef.current });
    backRef.current = false;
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
        if (msg.you == null && registeredRef.current && name) {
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
        if (msg.buzz.winner != null && msg.buzz.winner === msg.you) navigator.vibrate?.(250);
      });
      conn.on('close', () => {
        if (connRef.current !== conn) return;
        setStatus('connecting');
        schedule();
      });
    }

    loadRelay().then(() => {
      if (dead) return;
      peer = new Peer();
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
  }, [code]);

  // On unless the TV turned it off. Turning it off mid-lock frees the phone at once.
  const earlyLock = game?.extra?.earlyLock !== false;
  const locked = penalty && earlyLock;
  const buzz = (e) => {
    e.preventDefault();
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

  if (status !== 'connected' || !game) {
    return (
      <div className="phone">
        <div className="phone-code">Game {code}</div>
        <p className="phone-msg">
          {status === 'missing'
            ? "Can't find this game yet. Make sure buzzers are turned on on the TV."
            : status === 'offline'
              ? "Can't connect. Check this phone's Wi-Fi or internet."
              : attempts > 1
                ? `Still trying to reach the TV (try ${attempts})…`
                : 'Connecting…'}
        </p>
        {status === 'connecting' && attempts > 3 && !hasRelay() && (
          <p className="muted">
            This phone can't reach the TV directly. A relay server needs to be set up for it.
          </p>
        )}
      </div>
    );
  }

  if (!game.teams.length) {
    if (!registered) {
      return (
        <form className="phone" onSubmit={register}>
          <h1 className="phone-title">Who's playing?</h1>
          <input
            className="name-input"
            value={player}
            maxLength={20}
            placeholder="Your name"
            aria-label="Your name"
            autoComplete="off"
            onChange={(e) => setPlayer(e.target.value)}
            autoFocus
          />
          <button className="btn primary phone-team" type="submit" disabled={!player.trim()}>
            Join the game
          </button>
        </form>
      );
    }
    return (
      <div className="phone">
        <h1 className="phone-title">You're in, {player.trim()}!</h1>
        <p className="phone-msg">Look for your name on the TV. Waiting for the game to start…</p>
        {game.shared && <p className="notice">Another phone is also called {player.trim()}. One of you should pick a different name.</p>}
        <button className="btn small" onClick={() => setRegistered(false)}>
          Change name
        </button>
      </div>
    );
  }

  if (game.you == null) {
    const named = player.trim().length > 0;
    return (
      <div className="phone">
        <h1 className="phone-title">{isSolo(game) ? 'Which player are you?' : 'Pick your team'}</h1>
        <input
          className="name-input"
          value={player}
          maxLength={20}
          placeholder="Your name"
          aria-label="Your name"
          autoComplete="off"
          onChange={(e) => setPlayer(e.target.value)}
        />
        <p className="phone-msg">
          {isSolo(game) ? (named ? 'Now tap your name' : 'Type your name, then tap your name below') : named ? 'Now pick your team' : 'Type your name, then pick your team'}
        </p>
        <div className="phone-teams">
          {game.teams.map((t, i) => (
            <button
              key={i}
              className="btn phone-team"
              disabled={!named}
              onClick={() => {
                setRegistered(true);
                joinTeam(i, t.name);
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const me = game.teams[game.you];
  const feud = game.kind === 'feud';
  const money = feud || ['chain', 'ladder'].includes(game.kind) ? (n) => `${n} pts` : game.kind === 'millionaire' ? (n) => `$${n.toLocaleString('en-US')}` : fmt;
  const b = game.buzz;
  const w = game.wager;

  const head = (
    <div className="phone-head">
      <span>
        {player.trim() && player.trim().toLowerCase() !== me.name.trim().toLowerCase() && <>{player.trim()} · </>}
        {me.name} · <strong>{money(me.score)}</strong>
      </span>
      <button className="btn small" onClick={() => joinTeam(null, '')}>
        Change team
      </button>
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
  if (game.kind === 'millionaire' && game.phase !== 'over') return <MillionairePhone game={game} send={send} head={head} />;
  // Chain Reaction too.
  if (game.kind === 'chain' && game.phase !== 'over') return <ChainPhone game={game} send={send} head={head} />;
  // And Word Ladder.
  if (game.kind === 'ladder' && game.phase !== 'over') return <LadderPhone game={game} send={send} head={head} />;
  // Wavelength: everyone is on one family team, and each phone is one player (game over included).
  if (game.kind === 'wavelength') return solo(<WavelengthPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />);
  // Codenames: each phone is one player too (Red / Blue is part of the game, not the phone's team).
  if (game.kind === 'codenames') return solo(<CodenamesPhone game={game} send={send} onChangePlayer={() => joinTeam(null, '')} />);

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
      <Suspense fallback={<div className="phone"><p className="phone-msg">Opening up the house…</p></div>}>
        <WallflowersPhone game={game} send={send} live={liveRef.current} onChangePlayer={() => joinTeam(null, '')} />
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
        {wagerSent ? (
          <p className="phone-msg">Wager sent! Look at the TV.</p>
        ) : (
          <>
            <p className="phone-msg">
              How much will you wager?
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
                Lock in wager
              </button>
              <button className="btn" type="button" onClick={() => sendWager(w.max)}>
                True Daily Double ({fmt(w.max)})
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
          <p className="phone-msg">You have {fmt(me.score)}, so you can't wager. You can still answer the clue!</p>
        ) : f.wager != null ? (
          <>
            <p className="phone-msg">Wager locked in: {fmt(f.wager)}</p>
            <p className="muted">Wait for the clue on the TV</p>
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
              How much will you wager?
              <br />
              <span className="muted">$0 – {fmt(f.max)} (kept secret until everyone's in)</span>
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
                Lock in wager
              </button>
              <button className="btn" type="button" onClick={() => send({ type: 'finalWager', amount: f.max })}>
                All in ({fmt(f.max)})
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
          <p className="phone-msg">Type your answer</p>
          <textarea
            className="answer-input"
            value={finalAnswer}
            maxLength={120}
            rows={3}
            placeholder="What is…"
            onChange={(e) => setFinalAnswer(e.target.value)}
            autoFocus
          />
          <button className="btn primary" type="submit" disabled={!finalAnswer.trim()}>
            Submit answer
          </button>
        </form>
      );
    } else if (f.stage === 'answer') {
      body = (
        <>
          <p className="phone-msg">Answer sent ✓</p>
          <div className="phone-answer">{f.answer}</div>
          <button className="btn small" onClick={() => setEditingAnswer(true)}>
            Change answer
          </button>
        </>
      );
    } else {
      body = (
        <>
          <p className="phone-msg">Answers are in! Look at the TV 📺</p>
          {f.answer && <div className="phone-answer">{f.answer}</div>}
        </>
      );
    }
    return (
      <div className="phone">
        {head}
        <div className="daily-double phone-dd">FINAL JEOPARDY!</div>
        <div className="phone-code">{f.category}</div>
        {body}
      </div>
    );
  }

  // Game over: celebrate on the winners' phones.
  if (game.phase === 'over') {
    const top = Math.max(...game.teams.map((t) => t.score));
    const won = me.score === top;
    const place = game.teams.filter((t) => t.score > me.score).length + 1;
    const suffix = ['th', 'st', 'nd', 'rd'][place % 100 > 10 && place % 100 < 14 ? 0 : place % 10 < 4 ? place % 10 : 0];
    return (
      <div className="phone">
        {won && <Celebration duration={10000} />}
        {head}
        <div className={`buzzer ${won ? 'won' : 'lost'} static`}>{won ? 'YOU WON!' : 'Game over'}</div>
        <p className="phone-msg">
          {won ? `🎉 Champion with ${money(me.score)}!` : `${place}${suffix} place with ${money(me.score)}`}
        </p>
      </div>
    );
  }

  // Family Feud's face-off: is this phone's player the one up for the team?
  const upName = game.buzzers?.[game.you];
  const amUp = upName != null && upName.trim().toLowerCase() === (game.me || '').trim().toLowerCase();
  const notUp = upName != null && !amUp;

  let look = 'wait';
  let label = 'Get ready';
  let sub = earlyLock ? 'Wait for BUZZ! Tapping early locks you out for a moment.' : 'Wait for BUZZ!';
  if (w) {
    label = 'Daily Double';
    sub = `${game.teams[w.team]?.name} is wagering`;
  } else if (game.phase === 'final') {
    sub = 'Final Jeopardy: no buzzing';
  } else if (feud && game.phase === 'faceoffReady') {
    // Face-off coming up: the two players go to the front; the question is still hidden.
    const ups = game.teams.map((t, i) => game.buzzers?.[i] ?? t.name);
    label = 'Face-off!';
    sub = amUp ? "You're up! Get to the front. Buzz the moment the question appears." : `${ups[0]} vs ${ups[1]}`;
    if (amUp) look = 'up';
  } else if (feud && game.phase === 'faceoff' && notUp) {
    label = 'Watch the TV';
    sub = `${game.buzzers[game.you]} is facing off for your team`;
  } else if (feud && game.phase !== 'faceoff') {
    label = 'Watch the TV';
    sub = game.phase === 'fast' ? 'Fast Money: no buzzing' : 'Buzzing opens for the face-off';
  } else if (game.phase === 'over') {
    label = 'Game over';
    sub = '';
  } else if (b.winner === game.you) {
    look = 'won';
    label = "YOU'RE IN!";
    sub = 'Answer now!';
  } else if (b.winner != null) {
    look = 'lost';
    label = 'Too slow';
    const team = game.teams[b.winner]?.name;
    sub = `${b.winnerName ? `${b.winnerName} (${team})` : team} buzzed in`;
  } else if (b.lockedOut.includes(game.you)) {
    look = 'out';
    label = 'Locked out';
    sub = 'Your team already answered';
  } else if (b.open) {
    look = 'open';
    label = 'BUZZ!';
    sub = '';
  }

  return (
    <div className="phone">
      {head}
      <button
        className={`buzzer ${locked ? 'penalty' : look}`}
        onPointerDown={buzz}
        onContextMenu={(e) => e.preventDefault()}
      >
        {locked ? 'Too early! 🔒' : label}
      </button>
      <p className="phone-msg">{locked ? 'Locked for a moment. Wait for BUZZ!' : sub}</p>
    </div>
  );
}
