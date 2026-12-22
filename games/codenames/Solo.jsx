// Codenames on your own phone (?game=codenames&play=phone): the computer is your spymaster. The rules
// are the co-op ones in game.js; the boards and clues come from solo.js.
import { useEffect, useState } from 'react';
import cards from './cards.json';
import { pools } from './content.js';
import { publicView, reduce, remaining, startGame } from './game.js';
import { AGENTS, TURNS, soloBoard, soloClue } from './solo.js';
import { loopCode, playCode } from './sounds.js';
import Grid from './Grid.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { SoloPage, useSaved } from '../../shared/components/SoloGame.jsx';
import { playSound } from '../../shared/sounds.js';
import './codenames.css';

const RULES = {
  steps: [
    { icon: '🤖', title: 'The computer gives clues', text: `Somewhere on the board are ${AGENTS} agents. Your spymaster gives one word and a number.` },
    { icon: '👆', title: 'Find the agents', text: '“Ocean 2” means two of your words go with Ocean. Tap a card, then turn it over.' },
    { icon: '🙂', title: 'Bystanders end the turn', text: `You have ${TURNS} turns. A wrong card uses one up, and you can stop early.` },
    { icon: '💀', title: 'Avoid the assassin', text: 'One card is the assassin. Turn it over and the game is lost.' },
  ],
  tips: ['You always get one guess more than the number, for a word you missed earlier.'],
};

// The words of a set: the built-in ones, and any the family added to the Google Sheet.
const wordsOf = (set) => [...new Set([...cards[set], ...(pools[set] ?? []).map((c) => c.word)])];

export default function CodenamesSolo() {
  const [saved, setSaved] = useSaved('codenames-solo-v1'); // { v, g, set, given: [{ word, words }], built }
  const [selected, setSelected] = useState(null);
  const g = saved?.g;

  const put = (next, extra = {}) => setSaved((s) => ({ ...s, ...extra, g: { ...next, spy: 1 } }));
  const start = (c) => {
    const b = soloBoard(c.set, wordsOf(c.set)) ?? soloBoard(c.set, cards[c.set]);
    const fresh = startGame({ mode: 'coop', players: [{ name: 'You' }, { name: 'Computer' }], set: c.set, turns: TURNS });
    playCode('deal');
    setSelected(null);
    setSaved({ v: 1, set: c.set, given: [], built: b.clues, g: { ...reduce(fresh, { type: 'deal', board: b.board, key: b.key, now: Date.now() }), spy: 1 } });
  };

  // The spymaster thinks for a moment, then gives a clue.
  const thinking = g?.phase === 'clue';
  useEffect(() => {
    if (!thinking) return undefined;
    const t = setTimeout(() => {
      const clue = soloClue(saved.set, g, saved.given.map((x) => x.word), saved.built);
      const words = g.board.filter((c, i) => g.key[i] === 'f' && !g.revealed[i] && clue.words.includes(c.word)).map((c) => c.word);
      playCode('clue');
      put(reduce(g, { type: 'clue', word: clue.word, number: clue.number, now: Date.now() }), { given: [...saved.given, { word: clue.word, words }] });
    }, 1100);
    return () => clearTimeout(t);
  }, [thinking, g?.turnNo]); // eslint-disable-line react-hooks/exhaustive-deps

  const turnOver = () => {
    const k = g.key[selected];
    const next = reduce(g, { type: 'pick', index: selected, player: 0, now: Date.now() });
    setSelected(null);
    playCode({ f: 'right', n: 'bystander', a: 'assassin' }[k]);
    if (next.phase === 'over') {
      if (next.winner === 'family') {
        playSound('fanfare');
        playCode('winner');
      } else if (k !== 'a') playCode('lost', 700);
    }
    put(next);
  };
  const stop = () => {
    setSelected(null);
    const next = reduce(g, { type: 'endTurn', now: Date.now() });
    playCode(next.phase === 'over' ? 'lost' : 'turn');
    put(next);
  };

  const v = g && publicView(g);
  const over = g?.phase === 'over';
  const clue = g?.clue;
  const picks = g?.phase === 'guess' ? g.log[g.log.length - 1].picks.length : 0;
  return (
    <SoloPage
      name="codenames" title="Codenames" className="cn-app" game={g ?? null} onNew={() => setSaved(null)} over={over} rules={RULES}
      musicKey={!g ? 'intro' : over ? 'off' : 'think'} music={() => (!g ? loopCode('intro', { once: true }) : over ? undefined : loopCode('think'))}
      start={
        <PhoneStart
          game="codenames" title="CODENAMES" blurb="The computer is your spymaster. Follow its one-word clues and find every agent." defaults={{ set: 'standard' }}
          options={() => [{ key: 'set', label: 'Words', choices: [['standard', 'Regular'], ['kids', 'Kids'], ['spanish', 'Español']] }]} onStart={start}
        />
      }
    >
      {g && (
        <main className="solo-stage top cn-solo">
          {over && g.winner === 'family' && <Celebration duration={9000} />}
          <div className="fs-head">
            <span>🕵️ {remaining(g).f} left to find</span>
            <span>{over ? '' : `Turn ${g.turnNo} of ${TURNS}`}</span>
          </div>
          <div className={`cn-solo-clue ${over ? 'over' : ''}`} role="status">
            {over ? (
              <b>{g.winner === 'family' ? 'You found them all! 🎉' : g.why === 'assassin' ? '💀 That was the assassin' : 'Out of turns'}</b>
            ) : thinking ? (
              <span>🤖 Thinking of a clue…</span>
            ) : (
              <>
                <b key={g.turnNo}>
                  {clue.word} <em>{clue.number}</em>
                </b>
                <small>{g.guessesLeft === 1 && picks >= clue.number ? 'One extra guess, if you want it' : `${g.guessesLeft} guess${g.guessesLeft === 1 ? '' : 'es'} left`}</small>
              </>
            )}
          </div>
          <Grid board={g.board} shown={v.shown} revealedBy={g.revealed} over={over} selected={selected} onTap={g.phase === 'guess' ? (i) => setSelected(i === selected ? null : i) : undefined} roomy className="handheld" />
          {g.phase === 'guess' && (
            <div className="solo-form">
              <button className="btn primary" disabled={selected == null} onClick={turnOver}>
                {selected == null ? 'Tap a card' : `Turn over ${g.board[selected].word}`}
              </button>
              <button className="btn" onClick={stop}>
                Stop here
              </button>
            </div>
          )}
          {over && (
            <button className="btn primary solo-big" onClick={() => start({ set: saved.set })}>
              Play again
            </button>
          )}
          {saved.given.length > 0 && (
            <ul className="cn-solo-log">
              {(over ? saved.given : saved.given.slice(0, -1)).map((c, i) => (
                <li key={i}>
                  <b>{c.word}</b> {over ? c.words.join(', ') : c.words.length}
                </li>
              ))}
            </ul>
          )}
        </main>
      )}
    </SoloPage>
  );
}
