// The host's phone for Bingo: call the next one from the couch, take a call back, and check
// printed cards. Opened from the "Host remote" QR code in the 📱 Phones panel
// (/?room=CODE&host=bingo).
import { useState } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { MAX_PAPER, config } from './content.js';
import { PATTERNS, placeName } from './game.js';
import { AutoPicker, Ball, Card, medal, callText } from './parts.jsx';
import './bingo.css';

export default function BingoRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  if (status !== 'connected' || !info) return <RemoteWaiting className="phone bg-phone bg-remote" code={code} status={status} reclaim={reclaim} />;
  const x = info.view;
  const wrap = (body) => (
    <div className="phone bg-phone bg-remote" data-set={x?.set}>
      <div className="remote-head">
        <span>🎤 Host remote</span>
        {x && (
          <span>
            {x.called.length} of {x.total} called
          </span>
        )}
      </div>
      {body}
    </div>
  );
  if (info.kind !== 'bingo') return wrap(<p className="phone-msg">The TV isn't playing Bingo right now. Scan the host remote code from the game that's on.</p>);
  if (!x) return wrap(<p className="phone-msg">Connected! Start the game on the TV.</p>);

  const last = x.called[x.called.length - 1];
  const winners = x.winners.length > 0 && (
    <p className="phone-msg">{x.winners.map((w) => `${medal(w.place)} ${w.name}`).join('  ')}</p>
  );

  if (x.phase === 'howto')
    return wrap(
      <>
        <p className="phone-msg">
          {PATTERNS[x.pattern].name}: {PATTERNS[x.pattern].text.toLowerCase()}
        </p>
        <button className="btn primary remote-big" onClick={() => press('enter')}>
          Start the game
        </button>
      </>
    );
  if (x.phase === 'over')
    return wrap(
      <>
        {winners || <p className="phone-msg">Game over</p>}
        <button className="btn primary remote-big" onClick={() => press('again')}>
          Play again with new cards
        </button>
      </>
    );
  if (info.check) return wrap(<RemoteCheck x={x} check={info.check} name={x.players[info.check.player]?.name} press={press} />);
  if (x.phase === 'win')
    return wrap(
      <>
        {winners}
        <button className="btn primary remote-big" onClick={() => press('enter')}>
          {info.more ? `Keep playing for ${placeName(x.winners.length)} place` : 'See the winners'}
        </button>
        {x.open && <PaperForm info={info} press={press} />}
        {info.more && (
          <button className="btn small" onClick={() => press('end')}>
            🏁 End the game here
          </button>
        )}
      </>
    );
  return wrap(
    <>
      {last ? <Ball set={x.set} id={last} className="on-remote" key={last} /> : <p className="phone-msg">Ready for the first call?</p>}
      <button className="btn primary remote-big bg-next" onClick={() => press('enter')} disabled={x.called.length >= x.total}>
        {x.called.length >= x.total ? 'Everything has been called' : 'Call the next one'}
      </button>
      {info.auto && <AutoPicker auto={info.auto} choices={config.autoSeconds} onChange={(p) => press('auto', p)} />}
      <div className="row">
        <button className="btn small" onClick={() => press('repeat')} disabled={!last}>
          🔁 Say it again
        </button>
        <button className="btn small" onClick={() => window.confirm(`Take back ${callText(x.set, last)}?`) && press('uncall')} disabled={!last}>
          ↩ Take it back
        </button>
      </div>
      {winners}
      <PaperForm info={info} press={press} />
      <button className="btn small" onClick={() => window.confirm('End the game now?') && press('end')}>
        🏁 End the game
      </button>
    </>
  );
}

function RemoteCheck({ x, check, name, press }) {
  return (
    <>
      <p className="phone-msg">
        <b>{check.line ? 'It’s a BINGO!' : `Not yet: ${check.toGo} more to go`}</b>
        {name && ` · ${name}`}
      </p>
      <Card set={x.set} cells={check.cells} marks={check.hit} line={check.line} number={check.number} className="on-phone" />
      {check.line && !check.used && (
        <button className="btn primary remote-big" onClick={() => press('acceptCheck')}>
          Give them {placeName(x.winners.length)} place
        </button>
      )}
      {check.used && <p className="phone-msg">This card already won.</p>}
      <button className="btn" onClick={() => press('closeCheck')}>
        Back to the game
      </button>
    </>
  );
}

// "Someone with a printed card says BINGO": who, and the number at the bottom of their card.
export function PaperForm({ info, press, startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [number, setNumber] = useState('');
  const [player, setPlayer] = useState('');
  const paper = info.paper ?? [];
  if (!open)
    return (
      <button className="btn small" onClick={() => setOpen(true)}>
        📄 Check a printed card
      </button>
    );
  const n = Number(number);
  const ok = Number.isInteger(n) && n >= 1 && n <= MAX_PAPER;
  return (
    <form
      className="bg-paper-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        press('check', { number: n, player: player === '' ? (paper.length === 1 ? paper[0].i : null) : Number(player) });
        setNumber('');
      }}
    >
      <b>The number at the bottom of the card</b>
      <div className="row">
        <input type="number" inputMode="numeric" min="1" max={MAX_PAPER} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="1–999" aria-label="Card number" autoFocus={startOpen} />
        {paper.length > 1 && (
          <select value={player} onChange={(e) => setPlayer(e.target.value)} aria-label="Whose card is it?">
            <option value="">Whose card?</option>
            {paper.map((p) => (
              <option key={p.i} value={p.i}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <button className="btn primary" type="submit" disabled={!ok}>
          Check it
        </button>
      </div>
    </form>
  );
}
