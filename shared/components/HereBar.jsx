// The slim top bar when a game is played right on a phone (?play=phone): back to the home screen, sound,
// the rules, and starting over. children: a game's own extra buttons.
export default function HereBar({ title, playing = false, muted, onMute, onRules, onNew, children }) {
  return (
    <header className={`topbar ${playing ? 'playing' : ''}`}>
      <span className="topbar-title">{title}</span>
      <div className="row">
        <a className="btn small" href="/" aria-label="All games">
          🎮
        </a>
        {children}
        <button type="button" className="btn small" onClick={onMute} aria-pressed={muted} aria-label={muted ? 'Sound off' : 'Sound on'}>
          {muted ? '🔇' : '🔊'}
        </button>
        {onRules && (
          <button type="button" className="btn small" onClick={onRules} aria-label="How to play">
            ❓
          </button>
        )}
        {playing && onNew && (
          <button type="button" className="btn small" onClick={onNew}>
            New game
          </button>
        )}
      </div>
    </header>
  );
}
