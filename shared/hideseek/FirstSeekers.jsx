// "Who seeks first?": the same buttons on the TV and on the host's phone, right before a game starts. Without a pick the
// game decides. view: what the phones know about the game. onPick: gets a player, or null to leave it to the game.
export default function FirstSeekers({ view, onPick }) {
  const { players, picked = [], seekers } = view;
  const button = (i, label, on, color) => (
    <button key={i} type="button" className={`btn ${on ? 'primary' : ''}`} style={{ '--me': color }} aria-pressed={on} onClick={() => onPick(i)}>
      {label}
    </button>
  );
  return (
    <div className="first-seekers">
      <b>
        🔎 Who seeks first?
        {seekers > 1 && ` Pick up to ${seekers}.`}
      </b>
      <div className="row">
        {button(null, '🎲 Automatic', !picked.length)}
        {players.map((p, i) => button(i, p.name, picked.includes(i), p.color))}
      </div>
    </div>
  );
}
