// What each player's phone shows during Bingo: their own card, and the BINGO button.
// The TV only sends a phone its own card (game.secret).
import { useEffect, useRef, useState } from 'react';
import { config, itemOf } from './content.js';
import { PATTERNS, placeName, toGo, winningLine } from './game.js';
import { Card, medal, PatternIcon, callText } from './parts.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import './bingo.css';

export default function BingoPhone({ game, send, onChangePlayer }) {
  const x = game.extra ?? {};
  const mine = game.secret;
  const me = game.teams[game.you]?.name;
  const tell = (action, arg) => send({ type: 'player', action, arg });
  return (
    <div className="phone bg-phone" data-set={x.set}>
      <div className="phone-head bg-phone-head">
        <span>{me}</span>
        <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
          👤
        </button>
      </div>
      {!mine?.cells ? (
        <p className="phone-msg">{x.phase ? "You're playing with a printed card. Shout BINGO when you get it!" : 'Get ready! Your card shows up here.'}</p>
      ) : (
        <Play key={mine.number} x={x} mine={mine} you={game.you} tell={tell} />
      )}
    </div>
  );
}

function Play({ x, mine, you, tell }) {
  const called = x.called ?? [];
  const isCalled = new Set(called);
  // Taps show right away; the TV's answer takes over when it arrives.
  const [taps, setTaps] = useState([]);
  const marks = [...new Set([...mine.marks, ...taps])].filter((i) => isCalled.has(mine.cells[i]));
  // A call was taken back on the TV: forget our tap too.
  useEffect(() => setTaps((t) => t.filter((i) => isCalled.has(mine.cells[i]))), [called.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const [note, setNote] = useState(null);
  const [wrong, setWrong] = useState(null);
  const [frozen, setFrozen] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const freeze = (text) => {
    setNote(text);
    if (!mine.help) setFrozen(true);
    navigator.vibrate?.([60, 40, 60]);
    later(() => {
      setFrozen(false);
      setWrong(null);
      setNote(null);
    }, mine.help ? 1500 : config.wrongTapSeconds * 1000);
  };

  const won = x.winners?.find((w) => w.player === you);
  const live = ['play', 'win'].includes(x.phase) && !won && x.open;
  const left = toGo(x.pattern, marks);
  const line = winningLine(x.pattern, marks);

  const tap = (i) => {
    if (!live || frozen || !mine.cells[i] || marks.includes(i)) return;
    if (!isCalled.has(mine.cells[i])) {
      setWrong(i);
      return freeze(`${itemOf(x.set, mine.cells[i])?.name} hasn't been called yet!`);
    }
    setTaps([...taps, i]);
    tell('mark', i);
    navigator.vibrate?.(30);
  };
  const bingo = () => {
    if (!live || frozen) return;
    if (!line) return freeze(`Not yet! ${left} more to go.`);
    tell('claim');
    navigator.vibrate?.([80, 40, 200]);
  };

  const last = called[called.length - 1];
  const before = called.slice(-4, -1).reverse();
  const winner = x.winners?.[x.winners.length - 1];

  return (
    <>
      <div className="bg-phone-top">
        {won ? (
          <div className="bg-phone-won">
            {medal(won.place)} BINGO! You got {placeName(won.place)} place!
          </div>
        ) : x.phase === 'over' ? (
          <div className="bg-phone-won">
            {x.winners.length ? `${x.winners[0].name} won!` : 'Game over'} <small>Look at the TV 📺</small>
          </div>
        ) : x.phase === 'win' ? (
          <div className="bg-phone-won">
            {winner?.name} got BINGO! {x.open && <small>Keep your card: {placeName(x.winners.length)} place is still open.</small>}
          </div>
        ) : last ? (
          <>
            <div className="bg-phone-last" key={last}>
              {callText(x.set, last)}
            </div>
            <div className="bg-phone-before">{before.map((id) => callText(x.set, id)).join('  ·  ') || 'Listen for the next one!'}</div>
          </>
        ) : (
          <div className="bg-phone-before">This is your card. Listen for the first call!</div>
        )}
      </div>
      {won && <Celebration duration={7000} fireworks={false} />}
      <Card
        set={x.set}
        cells={mine.cells}
        marks={marks}
        line={won ? line : null}
        hint={mine.help && live ? isCalled : null}
        wrong={wrong}
        onTap={tap}
        className={`on-phone ${frozen ? 'frozen' : ''}`}
      />
      {live ? (
        <button className={`bg-bingo-btn ${mine.help && line ? 'ready' : ''}`} onClick={bingo} disabled={frozen || x.phase === 'howto'}>
          BINGO!
        </button>
      ) : null}
      <p className="bg-phone-note" role="status">
        {note ?? (
          <>
            <PatternIcon pattern={x.pattern} /> {PATTERNS[x.pattern]?.name}
            {live && mine.help && !line && `: ${left} more to go`}
          </>
        )}
      </p>
    </>
  );
}
