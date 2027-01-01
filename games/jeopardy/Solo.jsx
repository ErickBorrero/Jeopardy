// Jeopardy on your own phone (?game=jeopardy&play=phone). The whole board, typed answers, a Daily Double
// and Final Jeopardy. The game checks the answers; "I was right" is there for when it's too strict.
import { useEffect, useState } from 'react';
import { boards, boardsFor, categories, config, currentBoard, currentSet, finalClue, markPlayed, pickDailyDoubles, readBoard } from './content.js';
import { playIntro, playSound, playThink } from './sounds.js';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { SoloPage, useBest, useSaved } from '../../shared/components/SoloGame.jsx';
import { isRight } from '../../shared/match.js';
import { fmt } from '../../shared/format.js';
import './jeopardy.css';

const RULES = {
  steps: [
    { icon: '👆', title: 'Pick a clue', text: 'Any category, any amount. The bigger the money, the harder it is.' },
    { icon: '⌨️', title: 'Type your answer', text: 'No need for “What is…”. Capitals and small typos don’t matter.' },
    { icon: '💰', title: 'Win it or lose it', text: 'Right adds the money, wrong takes it away. Not sure? Skip it for free.' },
    { icon: '⭐', title: 'Daily Double and Final', text: 'You choose how much to risk before you see the clue.' },
  ],
  tips: ['If you were right and the game didn’t get it, tap “I was right”.'],
};

export default function JeopardySolo() {
  const [game, setGame] = useSaved('jeopardy-solo-v1');
  const [loading, setLoading] = useState(false);
  const patch = (p) => setGame((g) => ({ ...g, ...p }));

  const start = async (c) => {
    const kids = c.set === 'kids';
    const name = (kids ? c.kidsBoard : c.board) || null;
    const mix = kids && !name;
    let board = { categories, final: finalClue }; // the one that's loaded
    if (mix || c.set !== currentSet || name !== currentBoard) {
      setLoading(true);
      board = await readBoard(c.set, name);
      setLoading(false);
    }
    if (mix) markPlayed(board);
    // The clues are kept with the game, so it stays the same if the sheet changes.
    const final = config.finalJeopardy && board.final?.clue ? board.final : null;
    setGame({ v: 1, set: c.set, phase: 'board', categories: board.categories, final, doubles: pickDailyDoubles(board.categories), used: {}, score: 0, right: 0, tried: 0, open: null });
  };

  const total = game?.categories.reduce((n, c) => n + c.clues.length, 0) ?? 0;
  const pick = (c, r) => {
    const double = game.doubles.includes(`${c}-${r}`);
    playSound(double ? 'dailyDouble' : 'select');
    patch({ open: { c, r, double, value: double ? null : game.categories[c].clues[r].value } });
  };
  const close = (delta, tried) => {
    const used = { ...game.used, [`${game.open.c}-${game.open.r}`]: delta > 0 ? 'right' : tried ? 'wrong' : 'skipped' };
    const done = Object.keys(used).length >= total;
    patch({ used, open: null, score: game.score + delta, right: game.right + (delta > 0 ? 1 : 0), tried: game.tried + (tried ? 1 : 0), phase: done ? (game.final ? 'final' : 'over') : 'board' });
  };
  const toFinal = () => window.confirm(game.final ? 'Skip the rest of the board and go to Final Jeopardy?' : 'End the game now?') && patch({ phase: game.final ? 'final' : 'over', open: null });

  const music = !game ? 'intro' : game.phase === 'final' && game.wager != null ? 'think' : null;
  return (
    <SoloPage
      name="jeopardy" title="Jeopardy!" className="jp-solo" game={game} onNew={() => setGame(null)} over={game?.phase === 'over'} rules={RULES}
      musicKey={music} music={() => (music === 'intro' ? playIntro() : music === 'think' ? playThink(30) : undefined)}
      start={
        loading ? (
          <p className="solo-stage">Loading the board…</p>
        ) : (
          <PhoneStart
            game="jeopardy" title="JEOPARDY!" blurb="The whole board to yourself. Type your answers and see how much you can win."
            defaults={{ set: 'standard', board: currentBoard ?? boards[0]?.name }}
            options={(c) => {
              const names = boardsFor(c.set).map((b) => [b.name, b.name]);
              const set = { key: 'set', label: 'Questions', choices: [['standard', 'Regular'], ['kids', 'Kids']] };
              if (c.set === 'kids') return [set, ...(names.length ? [{ key: 'kidsBoard', label: 'Board', choices: [['', 'A new mix every game'], ...names] }] : [])];
              return [set, ...(names.length > 1 ? [{ key: 'board', label: 'Board', choices: names }] : [])];
            }}
            onStart={start}
          />
        )
      }
    >
      {game?.phase === 'board' && !game.open && (
        <main className="solo-stage top">
          <Score value={game.score} />
          {game.categories.map((cat, c) => (
            <section key={c} className="jp-cat">
              <h2>{cat.name}</h2>
              <div>
                {cat.clues.map((x, r) => {
                  const u = game.used[`${c}-${r}`];
                  return (
                    <button key={r} type="button" className={`jp-value ${u ?? ''}`} disabled={Boolean(u)} onClick={() => pick(c, r)} aria-label={`${cat.name} for ${x.value}`}>
                      {u ? { right: '✓', wrong: '✗', skipped: '–' }[u] : `$${x.value}`}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          <button className="btn small" onClick={toFinal}>
            {game.final ? 'Go to Final Jeopardy' : 'End the game'}
          </button>
        </main>
      )}
      {game?.open && (
        <Clue
          key={`${game.open.c}-${game.open.r}`} category={game.categories[game.open.c].name} clue={game.categories[game.open.c].clues[game.open.r]} double={game.open.double} value={game.open.value}
          most={Math.max(game.score, ...game.categories.flatMap((c) => c.clues.map((x) => x.value)))}
          onWager={(value) => patch({ open: { ...game.open, value } })}
          onDone={close}
        />
      )}
      {game?.phase === 'final' && <Final game={game} patch={patch} />}
      {game?.phase === 'over' && <Over game={game} onNew={() => setGame(null)} />}
    </SoloPage>
  );
}

const Score = ({ value }) => <div className={`solo-score ${value < 0 ? 'low' : ''}`}>{fmt(value)}</div>;

function Wager({ min, most, onWager, children }) {
  const [text, setText] = useState('');
  const n = Number(text);
  const ok = text !== '' && Number.isInteger(n) && n >= min && n <= most;
  return (
    <form
      className="solo-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onWager(n);
      }}
    >
      {children}
      <label htmlFor="jp-wager">
        How much will you risk? ({fmt(min)} to {fmt(most)})
      </label>
      <input id="jp-wager" type="number" inputMode="numeric" min={min} max={most} value={text} placeholder="$" onChange={(e) => setText(e.target.value)} autoFocus />
      <button className="btn primary" type="submit" disabled={!ok}>
        Lock it in
      </button>
      <button className="btn" type="button" onClick={() => onWager(most)}>
        All of it ({fmt(most)})
      </button>
    </form>
  );
}

// Type an answer, then see how it went. onDone(right, tried)
function Answer({ answer, onJudge, onDone, skip = true, next = 'Back to the board' }) {
  const [text, setText] = useState('');
  const [state, setState] = useState(null); // null | 'right' | 'wrong' | 'skipped'
  const judge = (how) => {
    setState(how);
    onJudge?.(how);
    if (how !== 'skipped') playSound(how === 'right' ? 'correct' : 'wrong');
  };
  if (!state) {
    return (
      <form
        className="solo-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) judge(isRight(text, answer) ? 'right' : 'wrong');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" aria-label="Your answer" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" autoFocus maxLength={80} />
        <button className="btn primary" type="submit" disabled={!text.trim()}>
          Answer
        </button>
        {skip && (
          <button className="btn" type="button" onClick={() => judge('skipped')}>
            Skip it
          </button>
        )}
      </form>
    );
  }
  return (
    <div className="solo-form" role="status">
      <div className={`solo-verdict ${state}`}>{{ right: '✓ Right!', wrong: '✗ Not quite', skipped: 'The answer:' }[state]}</div>
      <div className="answer">{answer}</div>
      {state === 'wrong' && <p className="muted">You said “{text.trim()}”</p>}
      <button className="btn primary" type="button" onClick={() => onDone(state === 'right', state !== 'skipped')} autoFocus>
        {next}
      </button>
      {state === 'wrong' && (
        <button className="btn small" type="button" onClick={() => judge('right')}>
          I was right
        </button>
      )}
    </div>
  );
}

function Clue({ category, clue, double, value, most, onWager, onDone }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <main className="solo-stage">
      <div className="jp-from">
        {category} {value != null && <b>{fmt(value)}</b>}
      </div>
      {double && value == null ? (
        <Wager min={5} most={most} onWager={onWager}>
          <div className="daily-double jp-dd">DAILY DOUBLE!</div>
        </Wager>
      ) : (
        <>
          <p className="jp-clue">{clue.clue}</p>
          {clue.image && <img className="jp-image" src={clue.image} alt="" />}
          <Answer answer={clue.answer} skip={!double} onDone={(right, tried) => onDone(tried ? (right ? value : -value) : 0, tried)} />
        </>
      )}
    </main>
  );
}

function Final({ game, patch }) {
  const most = Math.max(0, game.score);
  return (
    <main className="solo-stage">
      <Score value={game.score} />
      <h1 className="final-title">FINAL JEOPARDY!</h1>
      <div className="final-category">{game.final.category}</div>
      {game.wager == null ? (
        most ? (
          <Wager min={0} most={most} onWager={(wager) => patch({ wager })} />
        ) : (
          <button className="btn primary" onClick={() => patch({ wager: 0 })}>
            Show the clue (just for fun)
          </button>
        )
      ) : (
        <>
          <p className="jp-clue">{game.final.clue}</p>
          <Answer answer={game.final.answer} skip={false} next="See how you did" onDone={(right) => patch({ phase: 'over', score: game.score + (right ? game.wager : -game.wager), finalRight: right })} />
        </>
      )}
    </main>
  );
}

function Over({ game, onNew }) {
  const { best, isNew } = useBest(game.set === 'kids' ? 'jeopardy-solo-best-kids' : 'jeopardy-solo-best', game.score);
  useEffect(() => {
    if (game.score > 0) playSound('fanfare');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="solo-stage">
      {game.score > 0 && <Celebration duration={9000} />}
      <p className="solo-sub">You finished with</p>
      <Score value={game.score} />
      <p className="solo-sub">
        {game.right} of {game.tried} answers right
      </p>
      {isNew ? <p className="solo-sub">🏆 Your best game yet!</p> : best != null && <p className="muted">Your best: {fmt(best)}</p>}
      <button className="btn primary solo-big" onClick={onNew}>
        Play again
      </button>
    </main>
  );
}
