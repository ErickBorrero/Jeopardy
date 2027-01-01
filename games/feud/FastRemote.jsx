// Fast Money on the host's phone: read the question, press Next, and that's all while the clock runs. What was said is
// typed in here afterwards, before the TV reveals anything, and then this phone reveals it step by step.
import { useEffect, useState } from 'react';
import { enterGoesOn, revealAt, surveyMatch } from './fast.js';
import { plain } from '../../shared/match.js';
import { useTooSoon } from '../../shared/time.js';

export default function FastRemote({ info, press, send, head }) {
  const who = info.names[info.player];
  const screens = { ready: Ready, answering: Answering, check: Check, reveal: Reveal, done: Done };
  const Screen = screens[info.step] ?? Reveal;
  return (
    <div className="phone remote">
      {head}
      <div className="remote-status">
        FAST MONEY · {who} · {info.total} of {info.target} points
      </div>
      <Screen key={info.player} info={info} who={who} press={press} send={send} />
      <button className="btn small" onClick={() => press('undo')}>
        ↩ Undo
      </button>
    </div>
  );
}

function Ready({ info, press }) {
  const [one, two] = info.names;
  const tooSoon = useTooSoon('ready');
  return (
    <>
      {[0, 1].map(
        (p) =>
          p >= info.player &&
          info.options.length > 0 && (
            <label key={p} className="remote-facer">
              Player {p + 1}
              <select value={info.players[p] ?? ''} onChange={(e) => press('fastPlayer', { player: p, name: e.target.value })}>
                {info.options.map((n) => (
                  <option key={n}>{n}</option>
                ))}
                <option value="">Somebody else</option>
              </select>
            </label>
          )
      )}
      <p className="phone-msg">{info.player === 0 ? `${two} leaves the room.` : `Bring ${two} back in. ${one}’s answers are hidden on the TV.`}</p>
      <div className="remote-read">
        <span className="muted">Read this out loud, then start the clock:</span>
        <div className="remote-q">{info.questions[0].question}</div>
      </div>
      <button className="btn primary remote-big remote-next" onClick={() => !tooSoon() && press('fastStart')}>
        ▶ Start the clock ({info.seconds} seconds)
      </button>
    </>
  );
}

// The TV's clock, on this phone.
function useSecondsLeft(info) {
  const left = () => Math.max(0, Math.ceil((info.endsAt - (Date.now() - info.got + info.now)) / 1000));
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(id);
  }, []);
  return left();
}

function Answering({ info, press }) {
  const left = useSecondsLeft(info);
  const i = info.idx;
  const q = info.questions[i];
  const same = q.before && plain(q.said) === plain(q.before);
  const tooSoon = useTooSoon(i);
  return (
    <>
      <div className="remote-clock-row">
        <span className={`remote-clock ${left <= 5 ? 'low' : ''}`}>{left}</span>
        <span className="fm-dots">
          {info.questions.map((x, k) => (
            <span key={k} className={x.done ? 'done' : k === i ? 'now' : ''} />
          ))}
        </span>
      </div>
      <div className="remote-q remote-fast-q">{q.question}</div>
      {q.said && <div className={`remote-live ${same ? 'same' : ''}`}>“{q.said}”</div>}
      {q.before && (
        <div className="remote-before">
          {info.names[0]} said: <b>{q.before}</b>
        </div>
      )}
      <button className="btn primary remote-next" onClick={() => !tooSoon() && press('fastAnswer', { i })}>
        NEXT ▶
      </button>
      <div className="remote-two">
        <button className="btn remote-big" onClick={() => !tooSoon() && press('fastPass', { i })}>
          Pass
        </button>
        {info.player === 1 && (
          <button className="btn bad remote-big" onClick={() => press('fastDuplicate', { i })}>
            ✗ Same answer!
          </button>
        )}
      </div>
    </>
  );
}

function Check({ info, who, press, send }) {
  // What's typed here stays put while the TV catches up. (Somebody may have typed along on the TV's computer.)
  const [mine, setMine] = useState({});
  const tooSoon = useTooSoon('check');
  const type = (i, text) => {
    setMine((m) => ({ ...m, [i]: text }));
    send('fastType', { i, text });
  };
  return (
    <form
      className="remote-check"
      onKeyDown={enterGoesOn}
      onSubmit={(e) => {
        e.preventDefault();
        if (tooSoon()) return;
        Object.entries(mine).forEach(([i, text]) => send('fastType', { i: Number(i), text }));
        press('fastReveal');
      }}
    >
      <p className="phone-msg">What did {who} say? Type it in, then reveal.</p>
      {info.questions.map((q, i) => (
        <label key={i}>
          <span>
            {i + 1}. {q.question}
          </span>
          <input value={mine[i] ?? q.said} onChange={(e) => type(i, e.target.value)} placeholder="Nothing" maxLength={60} autoComplete="off" enterKeyHint={i < info.questions.length - 1 ? 'next' : 'done'} />
          {q.before && (
            <small>
              {info.names[0]} said: {q.before}
            </small>
          )}
        </label>
      ))}
      <button className="btn primary remote-big" type="submit">
        Reveal the answers ▶
      </button>
    </form>
  );
}

// One answer at a time, and the big button always does what comes next, in two steps like on the show: first the TV
// shows what they said, then what the survey says.
function Reveal({ info, who, press }) {
  const at = revealAt(info.questions);
  const tooSoon = useTooSoon(at);
  if (at < 0)
    return (
      <>
        <p className="phone-msg">
          {who} got {info.total} points.
        </p>
        <button className="btn primary remote-big" onClick={() => !tooSoon() && press('fastNextPlayer')}>
          {info.names[1]}’s turn ▶
        </button>
      </>
    );
  return <Answer key={at} i={at} info={info} who={who} press={press} />;
}

function Answer({ i, info, who, press }) {
  const { question, said, shown, answers } = info.questions[i];
  const [pick, setPick] = useState(() => surveyMatch(said, answers)); // which one on the survey it is. -1: none of them
  const points = answers[pick]?.points ?? 0;
  const first = Boolean(said && !shown); // step one. (When they said nothing, there's only the second.)
  const tooSoon = useTooSoon(first);
  const go = () => (first ? press('fastShow', { i }) : press('fastScore', { i, points }));
  const choice = (k, name, worth) => (
    <li key={k}>
      <button className={`remote-answer ${k < 0 ? 'btn bad' : ''} ${k === pick ? 'match' : ''}`} aria-pressed={k === pick} onClick={() => setPick(k)}>
        <span>{name}</span>
        <b>{worth}</b>
      </button>
    </li>
  );
  return (
    <>
      <span className="fm-dots">
        {info.questions.map((q, k) => (
          <span key={k} className={q.points != null ? 'done' : k === i ? 'now' : ''} />
        ))}
      </span>
      <div className="remote-q">{question}</div>
      <div className="remote-said">
        {who} said: <b>{said || 'nothing'}</b>
      </div>
      <button className="btn primary remote-reveal" onClick={() => !tooSoon() && go()}>
        {first ? 'Show the answer ▶' : `Survey says… ${points} ▶`}
      </button>
      <p className="muted">The one with the gold border is the match on the survey. Not right? Tap the right one.</p>
      <ol className="remote-answers">
        {answers.map((a, k) =>
          choice(
            k,
            <>
              {a.text}
              {a.es && <small className="remote-es">{a.es}</small>}
            </>,
            a.points
          )
        )}
        {choice(-1, 'Not on the board', 0)}
      </ol>
    </>
  );
}

function Done({ info, press }) {
  const tooSoon = useTooSoon('done'); // a second tap on the last points
  return (
    <>
      <p className="phone-msg">{info.total >= info.target ? `🏆 They won with ${info.total} points!` : `${info.target - info.total} points short.`}</p>
      <button className="btn primary remote-big" onClick={() => !tooSoon() && press('endGame')}>
        Final scores ▶
      </button>
    </>
  );
}
