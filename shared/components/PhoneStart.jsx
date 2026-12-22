// The start screen for playing on this phone (?play=phone): a few big buttons and Start.
//
//   <PhoneStart game="ladder" title="WORD LADDER" blurb="…" defaults={{ mode: 'solo' }}
//     options={(c) => [{ key: 'mode', label: 'Play', choices: [['solo', 'Solo'], ['pass', 'Pass the phone']] }]}
//     onStart={(choices) => …} />
//
// options gets the current choices, so one choice can bring up another. Choices are remembered.
import { useState } from 'react';
import { loadChoices, saveChoices } from '../play.js';

export default function PhoneStart({ game, title, blurb, defaults, options, onStart, startLabel = '▶ Play', className = '', children }) {
  const [c, setC] = useState(() => loadChoices(game, defaults));
  const pick = (key, value) =>
    setC((old) => {
      const next = { ...old, [key]: value };
      saveChoices(game, next);
      return next;
    });
  // A remembered choice that isn't offered any more goes back to the first one.
  const rows = options(c).map((o) => ({ ...o, value: !o.choices || o.choices.some(([v]) => v === c[o.key]) ? c[o.key] : o.choices[0][0] }));
  const chosen = { ...c, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
  return (
    <form
      className={`phone-start ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        onStart(chosen);
      }}
    >
      <h1 className="phone-start-title">{title}</h1>
      <p className="phone-start-blurb">{blurb}</p>
      <button className="btn primary phone-start-go" type="submit">
        {startLabel}
      </button>
      {rows.map((o) =>
        o.choices ? (
          <fieldset key={o.key} className="phone-start-row">
            <legend>{o.label}</legend>
            <div>
              {o.choices.map(([v, label]) => (
                <button type="button" key={v} className={`btn ${o.value === v ? 'on' : ''}`} aria-pressed={o.value === v} onClick={() => pick(o.key, v)}>
                  {label}
                </button>
              ))}
            </div>
            {o.note && <p>{o.note}</p>}
          </fieldset>
        ) : (
          <label key={o.key} className="phone-start-row">
            <span>{o.label}</span>
            <input value={c[o.key] ?? ''} maxLength={20} placeholder={o.placeholder} onChange={(e) => pick(o.key, e.target.value)} />
          </label>
        )
      )}
      {children}
    </form>
  );
}
