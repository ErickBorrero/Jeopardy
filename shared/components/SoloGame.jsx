// What the solo phone games (Jeopardy, Family Feud, Wavelength, Codenames) have in common: the page
// around the game, saving it, and the family's best score on this phone.
import { useCallback, useEffect, useRef, useState } from 'react';
import HereBar from './HereBar.jsx';
import HowToPlay from './HowToPlay.jsx';
import { isMuted, setMuted } from '../sounds.js';
import { firstTime, useAway } from '../play.js';

// A game kept in this browser, so a refresh (or a phone call) doesn't lose it. set(next) or set(fn).
export function useSaved(key) {
  const [value, setValue] = useState(() => {
    try {
      const g = JSON.parse(localStorage.getItem(key));
      return g?.v === 1 ? g : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  return [value, setValue];
}

// The best score so far on this phone. Returns { best, isNew } once a game is over (score is a number).
export function useBest(key, score) {
  const [result, setResult] = useState({ best: null, isNew: false });
  useEffect(() => {
    if (score == null) return;
    let best = null;
    try {
      best = JSON.parse(localStorage.getItem(key));
      if (best == null || score > best) localStorage.setItem(key, JSON.stringify(score));
    } catch {
      /* storage unavailable */
    }
    setResult({ best, isNew: best != null && score > best });
  }, [key, score]);
  return result;
}

// className: the game's own app class (colors). rules: what HowToPlay takes. game: null on the start screen.
// music(muted): starts the music that fits, and returns how to stop it. musicKey: when it changes, so does the music.
export function SoloPage({ name, title, className, game, onNew, over, rules, music, musicKey, start, children }) {
  const [muted, setMutedState] = useState(isMuted());
  const [showRules, setShowRules] = useState(false);
  // The first game on this phone opens on the rules.
  const was = useRef(game);
  useEffect(() => {
    if (game && !was.current && firstTime(name)) setShowRules(true);
    was.current = game;
  }, [game, name]);
  const musicRef = useRef(music);
  musicRef.current = music;
  const away = useAway();
  useEffect(() => (muted || away ? undefined : musicRef.current?.()), [muted, away, musicKey]);
  const leave = useCallback(() => {
    if (over || window.confirm('End this game and start over?')) onNew();
  }, [over, onNew]);
  return (
    <div className={`app here ${className}`}>
      <HereBar
        title={title}
        playing={Boolean(game)}
        muted={muted}
        onMute={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
        onRules={game ? () => setShowRules(true) : null}
        onNew={leave}
      />
      {game ? children : start}
      {showRules && rules && <HowToPlay title={`How to play ${title}`} {...rules} overlay onClose={() => setShowRules(false)} />}
    </div>
  );
}
