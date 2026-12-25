// Fast Money on the host's phone: read the question, press Next, and that's all while the clock runs. What was said
// can be written down by listening through this phone (ears.js, on the TV), and it's checked or typed in here before
// the TV reveals anything.
import { useEffect, useState } from 'react';
import { surveyMatch } from './heard.js';
import { plain } from '../../shared/match.js';
import { useTooSoon } from '../../shared/time.js';

export default function FastRemote({ info, press, send, mic, setMic, head }) {
  const who = info.names[info.player];
  const screens = { ready: Ready, answering: Answering, check: Check, reveal: Reveal, done: Done };
  const Screen = screens[info.step] ?? Reveal;
  return (
    <div className="phone remote">
      {head}
      <div className="remote-status">
        FAST MONEY · {who} · {info.total} of {info.target} points
      </div>
      <Screen key={info.player} info={info} who={who} press={press} send={send} mic={mic} setMic={setMic} />
      <button className="btn small" onClick={() => press('undo')}>
        ↩ Undo
      </button>
    </div>
  );
}

function Ready({ info, who, press, mic, setMic }) {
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
      <Microphone info={info} who={who} press={press} mic={mic} setMic={setMic} />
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

function Microphone({ info, who, press, mic, setMic }) {
  const { ears } = info;
  if (!ears.able) return <p className="muted">🎤 To have the answers written down as they’re said, open the game in Chrome on the TV’s computer.</p>;
  if (mic !== 'on')
    return (
      <div className="remote-mic">
        <button className="btn" onClick={() => setMic(true)} disabled={mic === 'asking'}>
          🎤 Listen with this phone
        </button>
        <span className={mic === 'blocked' || mic === 'none' ? 'remote-problem' : 'muted'}>
          {mic === 'blocked'
            ? 'This phone didn’t allow the microphone. Allow it for this page in the browser’s settings, then try again.'
            : mic === 'none'
              ? 'Phones only allow the microphone on the real site, not on a copy that runs on a computer.'
              : ears.source === 'here'
                ? 'The TV’s own computer is listening now.'
                : 'It writes down what they say. Chrome on the TV sends the sound to Google while it listens.'}
        </span>
      </div>
    );
  return (
    <div className="remote-mic on">
      <span className={ears.problem ? 'remote-problem' : 'remote-heard'}>
        {ears.problem ?? (ears.heard ? `✓ I heard: “${ears.heard}”` : ears.testing ? '🎤 Say something to test it…' : '🎤 I didn’t hear anything.')}
      </span>
      <div className="row">
        {!ears.testing && (
          <button className="btn small" onClick={() => press('earsTest')}>
            Test it again
          </button>
        )}
        <button className="btn small" onClick={() => press('earsLang', { lang: ears.lang === 'es' ? 'en' : 'es' })}>
          {who} answers in {ears.lang === 'es' ? 'Spanish' : 'English'} ⇄
        </button>
        <button className="btn small" onClick={() => setMic(false)}>
          Turn it off
        </button>
      </div>
      <span className="muted">Hold the phone between you and {who}.</span>
    </div>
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
      {(q.said || info.ears.source) && <div className={`remote-live ${same ? 'same' : ''}`}>{q.said ? `“${q.said}”` : info.ears.problem ?? '🎤 Listening…'}</div>}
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
  // What's typed here stays put while the TV catches up. Words that are still coming in fill the boxes nobody touched.
  const [mine, setMine] = useState({});
  const tooSoon = useTooSoon('check');
  const type = (i, text) => {
    setMine((m) => ({ ...m, [i]: text }));
    send('fastType', { i, text });
  };
  return (
    <form
      className="remote-check"
      onSubmit={(e) => {
        e.preventDefault();
        if (tooSoon()) return;
        Object.entries(mine).forEach(([i, text]) => send('fastType', { i: Number(i), text }));
        press('fastReveal');
      }}
    >
      <p className="phone-msg">What did {who} say? Fix anything that’s wrong, then reveal.</p>
      {info.questions.map((q, i) => (
        <label key={i}>
          <span>
            {i + 1}. {q.question}
          </span>
          <input value={mine[i] ?? q.said} onChange={(e) => type(i, e.target.value)} placeholder="Nothing" maxLength={60} autoComplete="off" enterKeyHint="done" />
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

function Reveal({ info, press }) {
  const scored = info.questions.every((q) => q.points != null);
  return (
    <>
      <p className="muted">Tap “Show” to put an answer on the TV, then tap what it matches. The likely one has a gold border.</p>
      {info.questions.map((q, i) => {
        const match = q.points == null ? surveyMatch(q.said, q.answers) : -2;
        return (
          <div key={i} className="remote-review">
            <div className="remote-q">
              {i + 1}. {q.question}
            </div>
            <div className="remote-said">
              They said: <b>{q.said || '(nothing)'}</b>
              {q.points != null ? (
                <span className="remote-scored"> · {q.points} pts</span>
              ) : (
                !q.shown && (
                  <button className="btn small" onClick={() => press('fastShow', { i })}>
                    Show on TV
                  </button>
                )
              )}
            </div>
            <ol className="remote-answers">
              {q.answers.map((a, k) => (
                <li key={k}>
                  <button
                    className={`remote-answer ${q.points != null ? (q.points > 0 && a.points === q.points ? 'matched' : 'revealed') : k === match ? 'match' : ''}`}
                    disabled={q.points != null}
                    onClick={() => press('fastScore', { i, points: a.points })}
                  >
                    <span>
                      {a.text}
                      {a.es && <small className="remote-es">{a.es}</small>}
                    </span>
                    <b>{a.points}</b>
                  </button>
                </li>
              ))}
              {q.points == null && (
                <li>
                  <button className={`btn bad remote-answer ${match === -1 ? 'match' : ''}`} onClick={() => press('fastScore', { i, points: 0 })}>
                    <span>Not on the board</span>
                    <b>0</b>
                  </button>
                </li>
              )}
            </ol>
          </div>
        );
      })}
      {scored && (
        <button className="btn primary remote-big" onClick={() => press(info.player === 0 ? 'fastNextPlayer' : 'fastDone')}>
          {info.player === 0 ? `${info.names[1]}’s turn ▶` : 'Did they make it? ▶'}
        </button>
      )}
    </>
  );
}

function Done({ info, press }) {
  return (
    <>
      <p className="phone-msg">{info.total >= info.target ? `🏆 They won with ${info.total} points!` : `${info.target - info.total} points short.`}</p>
      <button className="btn primary remote-big" onClick={() => press('endGame')}>
        Final scores ▶
      </button>
    </>
  );
}
