import { useEffect } from 'react';
import { playIntro, playSound } from '../sounds.js';
import { fmt } from './Scoreboard.jsx';
import Celebration from './Celebration.jsx';

export default function Results({ teams, onNewGame }) {
  // The crowd cheers first, then the intro music loops until leaving this screen.
  useEffect(() => {
    playSound('fanfare');
    let stop = () => {};
    const id = setTimeout(() => (stop = playIntro()), 7000);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, []);

  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const top = ranked[0].score;
  const winners = ranked.filter((t) => t.score === top);

  return (
    <div className="final">
      <Celebration sound />
      <h2 className="final-title">{winners.length > 1 ? "IT'S A TIE!" : 'WE HAVE A CHAMPION!'}</h2>
      <div className="final-category">{winners.map((w) => w.name).join(' & ')}</div>
      <ol className="podium">
        {ranked.map((t, i) => (
          <li key={i} className={t.score === top ? 'winner' : ''}>
            <span>{t.name}</span>
            <span>{fmt(t.score)}</span>
          </li>
        ))}
      </ol>
      <button className="btn primary" onClick={onNewGame}>
        New game
      </button>
    </div>
  );
}
