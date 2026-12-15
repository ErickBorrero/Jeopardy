import { useEffect, useState } from 'react';
import { playIntro, playSoundAndWait } from './sounds.js';
import { fmt } from '../../shared/format.js';
import Celebration from '../../shared/components/Celebration.jsx';

export default function Results({ teams, onNewGame }) {
  // The crowd cheers (with confetti) first. When the cheering ends, the intro music
  // and the fireworks start together, and the music loops until leaving this screen.
  const [party, setParty] = useState(false);
  useEffect(() => {
    let alive = true;
    let stopMusic = () => {};
    const cheer = playSoundAndWait('fanfare');
    cheer.done.then(() => {
      if (!alive) return;
      setParty(true);
      stopMusic = playIntro();
    });
    return () => {
      alive = false;
      cheer.stop();
      stopMusic();
    };
  }, []);

  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const top = ranked[0].score;
  const winners = ranked.filter((t) => t.score === top);

  return (
    <div className="final">
      <Celebration sound fireworks={party} />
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
