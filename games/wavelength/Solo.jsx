// Wavelength on your own phone (?game=wavelength&play=phone): the clues come from solo-clues.json, and
// you put the dial where each one belongs. The target zone is wider than on the TV, because one person
// is guessing what a whole room would settle on.
import { useEffect } from 'react';
import clues from './solo-clues.json';
import { config } from './content.js';
import { SETS, pointsFor, ratingFor } from './game.js';
import { loopWave, playWave } from './sounds.js';
import Dial, { Ends } from './Dial.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { SoloPage, useBest, useSaved } from '../../shared/components/SoloGame.jsx';
import { playSound } from '../../shared/sounds.js';
import './wavelength.css';

const BAND = 7;
const POINTS = [4, 3, 2];
const USED = 'wavelength-solo-used';
const RULES = {
  steps: [
    { icon: '🎚️', title: 'Two ends', text: 'Every card is a scale, like Cold on the left and Hot on the right.' },
    { icon: '💬', title: 'One clue', text: 'The clue belongs somewhere on that scale. “A spring morning” is a bit left of the middle.' },
    { icon: '🎯', title: 'Set the dial', text: 'Drag the needle to where you think the clue goes, then lock it in.' },
    { icon: '⭐', title: '4, 3 or 2 points', text: 'The closer you are, the more you get.' },
  ],
};

// Clues that haven't come up lately first, and never two from the same card in a row.
function deal(set, count) {
  let used = [];
  try {
    used = JSON.parse(localStorage.getItem(USED)) ?? [];
  } catch {
    /* storage unavailable */
  }
  const id = (c) => `${set}:${c[0]}:${c[2]}`;
  const list = clues[set].map((c) => ({ c, k: used.indexOf(id(c)) * 10 + Math.random() })).sort((a, b) => a.k - b.k);
  const out = [];
  for (const { c } of list) if (out.length < count && !out.some((o) => o[0] === c[0])) out.push(c);
  try {
    const now = out.map(id);
    localStorage.setItem(USED, JSON.stringify([...used.filter((u) => !now.includes(u)), ...now].slice(-400)));
  } catch {
    /* storage unavailable */
  }
  return out.map(([left, right, clue, target]) => ({ left, right, clue, target }));
}

export default function WavelengthSolo() {
  const [game, setGame] = useSaved('wavelength-solo-v1');
  const patch = (p) => setGame((g) => ({ ...g, ...p }));
  const start = (c) => {
    playWave('deal');
    setGame({ v: 1, set: c.set, cards: deal(c.set, c.count), at: 0, dial: 50, shown: false, points: [], over: false });
  };
  const card = game?.cards[game.at];
  const total = game?.points.reduce((a, b) => a + b, 0) ?? 0;
  const lock = () => {
    const p = pointsFor(game.dial, card.target, BAND, POINTS);
    playWave('reveal');
    setTimeout(() => playWave(p === 4 ? 'bullseye' : p === 3 ? 'good' : p ? 'ok' : 'miss'), 900);
    patch({ shown: true, points: [...game.points, p] });
  };
  const next = () => {
    if (game.at + 1 >= game.cards.length) return patch({ over: true });
    playWave('deal');
    patch({ at: game.at + 1, dial: 50, shown: false });
  };
  const got = game?.points[game.at];
  return (
    <SoloPage
      name="wavelength" title="Wavelength" className="wl-app" game={game} onNew={() => setGame(null)} over={game?.over} rules={RULES}
      musicKey={!game ? 'intro' : game.over ? 'off' : 'think'} music={() => (!game ? loopWave('intro', { once: true }) : game.over ? undefined : loopWave('think'))}
      start={
        <PhoneStart
          game="wavelength" title="WAVELENGTH" blurb="One clue, one dial. Can you put it exactly where it belongs?" defaults={{ set: 'standard', count: 7 }}
          options={() => [
            { key: 'set', label: 'Cards', choices: Object.keys(clues).map((k) => [k, { standard: 'Regular', kids: 'Kids', spanish: 'Español' }[k] ?? SETS[k]]) },
            { key: 'count', label: 'How many', choices: [5, 7, 10].map((n) => [n, n]) },
          ]}
          onStart={start}
        />
      }
    >
      {game && !game.over && (
        <main className="solo-stage">
          <div className="fs-head">
            <span>
              Card {game.at + 1} of {game.cards.length}
            </span>
            <span>
              {total} point{total === 1 ? '' : 's'}
            </span>
          </div>
          <div className="wl-solo-clue">
            <small>Where does this go?</small>
            <b key={card.clue}>{card.clue}</b>
          </div>
          <div className="wl-solo-dial">
            <Dial key={game.at} target={game.shown ? card.target : null} open={game.shown} band={BAND} points={POINTS} needle={game.dial} locked={game.shown} onPick={game.shown ? undefined : (dial) => patch({ dial })} />
            <Ends spectrum={card} />
          </div>
          {game.shown ? (
            <div className="solo-form" role="status">
              <div className={`solo-verdict ${got ? 'right' : 'wrong'}`}>{got === 4 ? '🎯 Bullseye! +4' : got ? `+${got}` : 'Not this time'}</div>
              <button className="btn primary" onClick={next}>
                {game.at + 1 < game.cards.length ? 'Next card' : 'See your score'}
              </button>
            </div>
          ) : (
            <div className="solo-form">
              <button className="btn primary" onClick={lock}>
                Lock it in
              </button>
            </div>
          )}
        </main>
      )}
      {game?.over && <Over game={game} total={total} onNew={() => setGame(null)} />}
    </SoloPage>
  );
}

function Over({ game, total, onNew }) {
  const count = game.cards.length;
  const { best, isNew } = useBest(`wavelength-solo-best-${count}`, total);
  const good = total >= count * 2;
  useEffect(() => {
    if (good) playSound('fanfare');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="solo-stage">
      {good && <Celebration duration={8000} />}
      <p className="solo-sub">{ratingFor({ score: total, deck: count, played: game.points, cfg: { points: POINTS } }, config.ratings)}</p>
      <div className="solo-score">
        {total} <small>of {count * 4}</small>
      </div>
      {isNew ? <p className="solo-sub">🏆 Your best game yet!</p> : best != null && <p className="muted">Your best with {count} cards: {best}</p>}
      <button className="btn primary solo-big" onClick={onNew}>
        Play again
      </button>
    </main>
  );
}
