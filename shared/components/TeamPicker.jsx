// Put the phones that joined onto teams: each team's name box with its phones under it,
// the phones that aren't on a team yet, and a shuffle. Used by Jeopardy, Family Feud and
// Millionaire. Phones left off a team pick one on their phone when the game starts.
//
// One phone per team (OnePhoneSwitch): then a team has one phone, its buzzer, and its players are only names. The game tells
// the phones with syncGame(phase, teams, kind, { onePhone: true }), on the setup screen too (phase 'setup').

import { useEffect, useState } from 'react';
import LangToggle from './LangToggle.jsx';
import { restoreAllPhones, restorePhone, useBuzzHost } from '../phones/host.js';

export const normName = (s) => (s || '').trim().toLowerCase();

// assign: { lowercased phone name: team index }
export function teamOf(assign, name, count) {
  const t = assign[normName(name)];
  return Number.isInteger(t) && t >= 0 && t < count ? t : null;
}

// The phones on each team, e.g. [['Mom', 'Sam'], ['Dad']].
export const membersOf = (assign, phones, count) =>
  Array.from({ length: count }, (_, i) => phones.filter((n) => teamOf(assign, n, count) === i));

// For the phone hub (setPhoneTeams): { lowercased phone name: team index } from a game's teams.
export function phoneTeamsOf(teams) {
  const map = {};
  (teams ?? []).forEach((t, i) => (t.members ?? []).forEach((m) => (map[normName(m)] = i)));
  return map;
}

// The names of the phones that joined, once each, without the ones the host removed.
export function phoneNames(host) {
  const out = [];
  for (const p of host.status === 'ready' ? host.phones : []) {
    const n = (p.name || '').trim();
    if (n && !host.removed.includes(normName(n)) && !out.some((x) => normName(x) === normName(n))) out.push(n);
  }
  return out;
}

// On every setup screen where phone players can be removed: who was, with a way to bring them back.
export function RemovedPhones() {
  const host = useBuzzHost();
  // Every setup screen starts with nobody removed.
  useEffect(() => {
    restoreAllPhones();
    return restoreAllPhones;
  }, []);
  const gone = phoneNames({ ...host, removed: [] }).filter((n) => host.removed.includes(normName(n)));
  if (!gone.length) return null;
  return (
    <div className="removed-phones">
      <span className="muted">Removed:</span>
      {gone.map((n) => (
        <button type="button" key={n} className="btn small" onClick={() => restorePhone(n)} aria-label={`Add ${n} back`}>
          ↩ Add {n} back
        </button>
      ))}
    </div>
  );
}

// fixed: the number of teams can't change (Family Feud's two teams).
// noPhone, onNoPhone: players who take turns without a phone, when the game has a use for them. Their names are in
// phones too, like everybody's.
// onePhone: each team plays on one phone. phones are then only the names in noPhone.
export default function TeamPicker({ teamNames, onTeamNames, phones, assign, onAssign, onRemovePhone, noPhone, onNoPhone, onePhone = false, fixed = false, max = 12 }) {
  const count = teamNames.length;
  const label = (i) => teamNames[i]?.trim() || `Team ${i + 1}`;
  const putOn = (n, t) => onAssign({ ...assign, [normName(n)]: t });
  const removeTeam = (i) => {
    onTeamNames(teamNames.filter((_, j) => j !== i));
    const next = {};
    Object.entries(assign).forEach(([k, t]) => {
      if (t !== i && t != null) next[k] = t > i ? t - 1 : t;
    });
    onAssign(next);
  };
  // Deal the phones out evenly, in a random order.
  const shuffle = () => {
    const list = [...phones].sort(() => Math.random() - 0.5);
    const next = {};
    list.forEach((n, k) => (next[normName(n)] = k % count));
    onAssign(next);
  };
  const unassigned = phones.filter((n) => teamOf(assign, n, count) == null);
  const hasPhone = (n) => !noPhone?.includes(n);
  const add = (name, i) => {
    onNoPhone([...noPhone, name]);
    putOn(name, i);
  };

  return (
    <div className="team-picker">
      {teamNames.map((n, i) => (
        <div className="team-card" key={i}>
          <div className="team-row">
            <input
              value={n}
              maxLength={24}
              aria-label={`Team ${i + 1} name`}
              onChange={(e) => onTeamNames(teamNames.map((x, j) => (j === i ? e.target.value : x)))}
            />
            {!fixed && count > 1 && (
              <button type="button" className="btn small" onClick={() => removeTeam(i)} aria-label="Remove team">
                ✕
              </button>
            )}
          </div>
          {onePhone && <TheirPhone team={i} />}
          {(!onePhone || phones.some((m) => teamOf(assign, m, count) === i)) && (
            <div className="team-members">
              {phones
                .filter((m) => teamOf(assign, m, count) === i)
                .map((m) => (
                  <span key={m} className="team-chip-row">
                    <button type="button" className="team-chip" title="Take off this team" onClick={() => (hasPhone(m) ? putOn(m, null) : onNoPhone(noPhone.filter((n) => n !== m)))}>
                      {hasPhone(m) ? '📱' : '🙂'} {m} ✕
                    </button>
                    {hasPhone(m) && <LangToggle name={m} />}
                  </span>
                ))}
              {!phones.some((m) => teamOf(assign, m, count) === i) && <span className="muted">{noPhone ? 'Nobody on this team yet' : 'No phones on this team yet'}</span>}
            </div>
          )}
          {noPhone && <AddPlayer taken={phones} onAdd={(name) => add(name, i)} label={`Add a player ${onePhone ? '' : 'without a phone '}to ${label(i)}`} hint={onePhone ? 'Add a player’s name, if you want' : undefined} />}
        </div>
      ))}
      <div className="row">
        {!fixed && count < max && (
          <button type="button" className="btn small" onClick={() => onTeamNames([...teamNames, `Team ${count + 1}`])}>
            + Add a team
          </button>
        )}
        {phones.length > 1 && count > 1 && (
          <button type="button" className="btn small" onClick={shuffle}>
            🔀 Shuffle {noPhone ? 'everyone' : 'phones'} into teams
          </button>
        )}
      </div>
      {unassigned.length > 0 && (
        <div className="team-unassigned">
          <h3>📱 Not on a team yet</h3>
          {unassigned.map((m) => (
            <div className="team-row phone-row" key={m}>
              <span className="phone-player">{m}</span>
              <span className="team-put">
                <LangToggle name={m} />
                {teamNames.map((_, i) => (
                  <button type="button" key={i} className="btn small" onClick={() => putOn(m, i)}>
                    → {label(i)}
                  </button>
                ))}
                {onRemovePhone && (
                  <button type="button" className="btn small" onClick={() => onRemovePhone(m)} aria-label={`Remove ${m}`}>
                    ✕
                  </button>
                )}
              </span>
            </div>
          ))}
          <p className="muted">Anyone left here picks their team on their phone when the game starts.</p>
        </div>
      )}
    </div>
  );
}

// One phone per team: has this team's phone scanned in?
function TheirPhone({ team }) {
  const host = useBuzzHost();
  const on = host.phones.some((p) => p.team === team);
  return <div className={`team-phone ${on ? 'on' : ''}`}>{on ? '📱 Their phone is in ✓' : '📵 Their phone hasn’t scanned in yet'}</div>;
}

function AddPlayer({ taken, onAdd, label, hint = 'Add a player without a phone' }) {
  const [name, setName] = useState('');
  const n = name.trim();
  const ok = n && !taken.some((x) => normName(x) === normName(n));
  const add = () => {
    if (!ok) return;
    onAdd(n);
    setName('');
  };
  return (
    <div className="team-add">
      <input
        value={name}
        maxLength={20}
        placeholder={hint}
        aria-label={label}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault(); // not "Start the game"
          add();
        }}
      />
      <button type="button" className="btn small" onClick={add} disabled={!ok}>
        + Add
      </button>
    </div>
  );
}

// The "Everyone for themselves / Teams" switch.
export function ModeSwitch({ teams, onChange }) {
  return (
    <div className="mode-switch" role="group" aria-label="Players or teams">
      <button type="button" className={`btn ${!teams ? 'primary' : ''}`} aria-pressed={!teams} onClick={() => onChange(false)}>
        👤 Everyone for themselves
      </button>
      <button type="button" className={`btn ${teams ? 'primary' : ''}`} aria-pressed={teams} onClick={() => onChange(true)}>
        👥 Teams
      </button>
    </div>
  );
}

// Does everybody scan in with their own phone, or just one phone for each team?
export function OnePhoneSwitch({ on, onChange }) {
  return (
    <div className="one-phone">
      <div className="mode-switch" role="group" aria-label="Phones">
        <button type="button" className={`btn ${!on ? 'primary' : ''}`} aria-pressed={!on} onClick={() => onChange(false)}>
          📱 Everyone’s own phone
        </button>
        <button type="button" className={`btn ${on ? 'primary' : ''}`} aria-pressed={on} onClick={() => onChange(true)}>
          🔔 One phone per team
        </button>
      </div>
      <p className="muted">{on ? 'Only one phone per team scans in. It’s the whole team’s buzzer.' : 'Everybody scans in with their own phone.'}</p>
    </div>
  );
}
