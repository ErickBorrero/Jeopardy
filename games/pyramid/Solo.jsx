// Pyramid on your own phone (?game=pyramid&play=phone): the Winner's Circle, with the computer as your
// clue-giver. It lists things one at a time, and you type what they have in common. The rules are in game.js.
import { useCallback, useEffect, useState } from 'react';
import { config, pickCircleWithClues } from './content.js';
import { BOXES, prizeOf, reduce, startGame } from './game.js';
import { namesIt } from './solo.js';
import { loopPyramid, playPyramid, volumeOf } from './sounds.js';
import { Clock, Pyramid, dollars, useOld } from './parts.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { SoloPage, useBest, useSaved } from '../../shared/components/SoloGame.jsx';
import { playSound } from '../../shared/sounds.js';
import './pyramid.css';

const CLUE_MS = 3000; // a new clue this often

const RULES = {
  steps: [
    { icon: '🤖', title: 'The computer gives clues', text: '“A couch, a stool, a saddle…” It lists things that go together.' },
    { icon: '⌨️', title: 'Name the category', text: 'Type what they have in common: “Things you sit on”, or just “sit”.' },
    { icon: '⏭', title: 'Stuck? Pass', text: 'A category you pass comes back later if there’s time. Wrong guesses are free.' },
    { icon: '🏆', title: 'Climb to the top', text: `All ${BOXES} boxes before the clock runs out wins ${dollars(config.circle.grand)}.` },
  ],
};

// The rules want a team, so this is a team of one that goes straight to the Winner's Circle.
function newGame({ set, time }) {
  const cats = pickCircleWithClues(set);
  const tile = { cats: { [set]: { title: '', hint: '', words: [''] } } };
  const now = Date.now();
  let g = startGame({ players: [{ name: 'You' }], teams: [{ name: 'You', set, members: [0] }], tiles: [tile], circleTime: time, cfg: config });
  for (const a of [{ type: 'begin' }, { type: 'choose', tile: 0 }, { type: 'start', now }, { type: 'stop', now }, { type: 'next', items: cats.map((c) => c.text) }, { type: 'start', now }]) g = reduce(g, a);
  return { v: 1, set, time, clues: cats.map((c) => c.clues), g, shownAt: now };
}

export default function PyramidSolo() {
  const [saved, setSaved] = useSaved('pyramid-solo-v1');
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState(null);
  const g = saved?.g;
  const run = g?.run;
  const over = g?.phase === 'result';
  const at = run?.queue[0];
  const prize = over ? prizeOf(run, g.cfg.circle) : null;
  const won = over && prize === g.cfg.circle.grand;
  const oldGame = useOld(over);
  const music = !g ? 'intro' : !over ? 'circleMusic' : won && !oldGame ? 'winner' : null;
  const best = useBest(`pyramid-solo-best-${saved?.set}-${saved?.time}`, prize);

  const put = useCallback((action) => {
    setGuess('');
    setWrong(null);
    setSaved((s) => ({ ...s, g: reduce(s.g, { now: Date.now(), ...action }), shownAt: Date.now() }));
  }, [setSaved]);

  // The clock.
  const endsAt = g?.phase === 'play' ? run.endsAt : null;
  useEffect(() => {
    if (!endsAt) return undefined;
    let last = null;
    const id = setInterval(() => {
      const s = Math.ceil((endsAt - Date.now()) / 1000);
      if (s <= 5 && s > 0 && s !== last) playPyramid('tick');
      last = s;
      if (s > 0) return;
      playPyramid('timeUp');
      playPyramid('circleLost', 800);
      put({ type: 'tick' });
    }, 100);
    return () => clearInterval(id);
  }, [endsAt, put]);

  // Clues, one at a time.
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!endsAt) return undefined;
    const id = setInterval(() => redraw((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  const clues = at == null || over ? [] : saved.clues[at].slice(0, 1 + Math.floor((Date.now() - saved.shownAt) / CLUE_MS));

  const submit = (e) => {
    e.preventDefault();
    if (!guess.trim()) return;
    if (!namesIt(guess, run.items[at])) {
      setWrong(guess.trim());
      setGuess('');
      playPyramid('pass');
      return;
    }
    const last = run.queue.length === 1;
    playPyramid(last && Object.keys(run.marks).length === BOXES - 1 ? 'circleWin' : 'circleRight');
    if (last) playSound('fanfare', volumeOf('cheer'));
    put({ type: 'mark', result: 'right', index: at });
  };

  return (
    <SoloPage
      name="pyramid" title="Pyramid" className="py-app" game={g ?? null} onNew={() => setSaved(null)} over={over} rules={RULES}
      musicKey={music} music={() => (music ? loopPyramid(music, { once: music !== 'circleMusic' }) : undefined)}
      start={
        <PhoneStart
          game="pyramid" title="PYRAMID" blurb="The computer lists things. Say what they have in common, and climb to the top before time runs out." defaults={{ set: 'standard', time: 90 }}
          options={() => [
            { key: 'set', label: 'Categories', choices: [['standard', 'Regular'], ['kids', 'Kids'], ['spanish', 'Español']] },
            { key: 'time', label: 'Clock', choices: [[60, '1 minute'], [90, '1:30'], [120, '2 minutes'], [180, '3 minutes']] },
          ]}
          onStart={(c) => {
            playPyramid('start');
            setSaved(newGame(c));
          }}
        />
      }
    >
      {g && (
        <main className="solo-stage top py-solo">
          {won && <Celebration duration={9000} />}
          {!over && <Clock run={run} className="small" />}
          <Pyramid
            count={BOXES}
            fromBottom
            className="mini"
            box={(i) => (
              <div key={i} className={`py-box ${run.marks[i] ?? (over ? 'missed' : '')} ${!over && at === i ? 'now' : ''}`}>
                <span>{over || run.marks[i] ? run.items[i] : dollars(g.cfg.circle.values[i])}</span>
              </div>
            )}
          />
          {over ? (
            <>
              <div className="solo-score">{dollars(prize)}</div>
              <p className="solo-sub">
                {won ? 'All six! You made it to the top.' : `${Object.keys(run.marks).length} of ${BOXES} boxes`}
                {best.isNew ? ' New best!' : best.best > prize ? ` Your best is ${dollars(best.best)}.` : ''}
              </p>
              <button className="btn primary solo-big" onClick={() => setSaved(newGame(saved))}>
                Play again
              </button>
            </>
          ) : (
            <>
              <ul className="py-clues" aria-live="polite">
                {clues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <form className="solo-form" onSubmit={submit}>
                <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="What do they have in common?" aria-label="Your guess" autoComplete="off" autoFocus />
                <p role="status">{wrong ? `Not “${wrong}”. Keep going!` : ' '}</p>
                <div className="solo-pair">
                  <button className="btn primary" type="submit">
                    Guess
                  </button>
                  <button className="btn" type="button" disabled={run.queue.length < 2} onClick={() => (playPyramid('pass'), put({ type: 'mark', result: 'pass', index: at }))}>
                    Pass
                  </button>
                </div>
              </form>
            </>
          )}
        </main>
      )}
    </SoloPage>
  );
}
