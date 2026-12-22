// "How to play": a rules screen every game can show after setup and before the first round, and
// again any time from a ❓ button (as an overlay). Each game passes its own steps.
//
//   <HowToPlay title="How to play Codenames" steps={[{ icon: '🕵️', title: 'Spymasters', text: '…' }]}
//              tips={['…']} startLabel="Deal the board" onStart={…} />          full screen
//   <HowToPlay … overlay onClose={…} />                                         over the game
//
// className lets a game theme it (colors come from the game's own CSS variables).
import { useEffect } from 'react';
import { HERE } from '../play.js';

export default function HowToPlay({ title, tagline, steps, tips = [], startLabel = 'Start the game', onStart, onClose, overlay = false, className = '', children }) {
  // Enter starts (full screen); Escape or Enter closes (overlay).
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (overlay && (e.key === 'Escape' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [overlay, onClose]);

  const body = (
    <div className={`howto ${overlay ? 'howto-overlay-card' : ''} ${className}`} onClick={(e) => e.stopPropagation()}>
      <h1 className="howto-title">{title}</h1>
      {tagline && <p className="howto-tagline">{tagline}</p>}
      <ol className="howto-steps">
        {steps.map((s, i) => (
          <li key={i} className="howto-step">
            <span className="howto-icon" aria-hidden="true">
              {s.icon}
            </span>
            <div>
              <b>{s.title}</b>
              <p>{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      {tips.length > 0 && (
        <div className="howto-tips">
          <b>Good to know</b>
          <ul>
            {tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      {children}
      {overlay ? (
        <button className="btn primary howto-go" onClick={onClose} autoFocus>
          {HERE ? 'Got it!' : 'Got it, back to the game'}
        </button>
      ) : (
        onStart && (
          <button className="btn primary howto-go" onClick={onStart} autoFocus>
            {startLabel}
            {!HERE && ' (Enter)'}
          </button>
        )
      )}
    </div>
  );

  if (!overlay) return <div className="howto-page">{body}</div>;
  return (
    <div className="overlay howto-overlay" onClick={onClose}>
      {body}
    </div>
  );
}
