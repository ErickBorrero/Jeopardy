const fmt = (n) => (n < 0 ? `-$${Math.abs(n)}` : `$${n}`);

export default function Scoreboard({ teams, active, onSelect, onAdjust }) {
  return (
    <div className={`scoreboard ${teams.length > 6 ? 'many' : ''}`}>
      {teams.map((t, i) => (
        <div key={i} className={`team ${i === active ? 'active' : ''}`}>
          <button className="team-name" onClick={() => onSelect(i)} title="Give this team control of the board">
            {i === active ? '▶ ' : ''}
            {t.name}
          </button>
          {t.members?.length > 0 && <span className="team-members-line">{t.members.join(', ')}</span>}
          <div className={`team-score ${t.score < 0 ? 'negative' : ''}`}>{fmt(t.score)}</div>
          <div className="adjust">
            <button onClick={() => onAdjust(i, -100)} aria-label={`Subtract 100 from ${t.name}`}>
              −100
            </button>
            <button onClick={() => onAdjust(i, 100)} aria-label={`Add 100 to ${t.name}`}>
              +100
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export { fmt };
