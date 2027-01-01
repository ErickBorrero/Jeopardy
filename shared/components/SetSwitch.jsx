// The "Regular / Kids" switch at the top of Jeopardy's and Family Feud's setup screens.
export default function SetSwitch({ set, onChange, disabled = false }) {
  return (
    <div className="mode-switch" role="group" aria-label="Regular or kids">
      {[['standard', 'Regular'], ['kids', '🧒 Kids']].map(([key, label]) => (
        <button type="button" key={key} className={`btn ${set === key ? 'primary' : ''}`} aria-pressed={set === key} disabled={disabled} onClick={() => set !== key && onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}
