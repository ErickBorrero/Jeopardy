// One phone per team (extra.onePhone): nobody types a name. This phone only asks which team it's for, and is that team's
// buzzer from then on. Before the game starts it says so, in the style of the other join screens (join-phone.css).
import { wide } from '../home/letters.js';
import Pawn from './Pawn.jsx';

// One dot of the 390 x 844 drawing behind the join screens.
export const size = (n) => `calc(${Math.round(n * 100) / 100} * var(--u))`;
const fit = (text, most, room) => size(Math.min(most, room / Math.max(1, wide(text.toUpperCase()))));
const ON_SHELF = 3; // more teams than this don't fit next to each other

export default function TeamPhone({ game, t, langButton, onPick }) {
  const { teams, spots = [], you } = game;
  const pieceOf = (i, rest) => <Pawn color={spots[i]?.color ?? 'sky'} front {...rest} />;

  if (you != null) {
    const { name } = teams[you];
    return (
      <div className="phone join-phone">
        <div className="join-pstage">
          <h1 style={{ color: '#ffcc33', fontSize: fit(t.teamIn, 66, 344) }}>{t.teamIn}</h1>
          {pieceOf(you, { className: 'join-ppiece' })}
          <div className="join-pplate" />
          <div className="join-pname" style={{ fontSize: fit(name, 30, 270) }}>{name}</div>
          <p>{t.teamBuzzer}</p>
          {spots[you]?.taken && <p className="notice">{t.twoPhones(name)}</p>}
          <button className="join-change" onClick={() => onPick(null)}>
            {t.changeTeam}
          </button>
          {langButton}
        </div>
      </div>
    );
  }

  const tell = spots.length && spots.every((s) => s.taken) ? t.allHaveOne : t.onlyOne;
  const mark = (i) => spots[i]?.taken && <small>{t.hasPhone}</small>;
  if (teams.length > ON_SHELF)
    return (
      <div className="phone">
        <h1 className="phone-title">{t.onePhone}</h1>
        <p className="phone-msg">{t.phoneFor}</p>
        <div className="phone-teams">
          {teams.map((team, i) => (
            <button key={i} className="btn phone-team" onClick={() => onPick(i)}>
              {team.name} {mark(i)}
            </button>
          ))}
        </div>
        <p className="muted">{tell}</p>
        {langButton}
      </div>
    );
  return (
    <div className="phone join-phone">
      <div className="join-pstage">
        <h1 style={{ color: '#ffcc33', fontSize: fit(t.onePhone, 66, 344) }}>{t.onePhone}</h1>
        <p className="join-pask">{t.phoneFor}</p>
        <div className="join-pteams">
          {teams.map((team, i) => (
            <button type="button" key={i} onClick={() => onPick(i)}>
              {pieceOf(i)}
              <b style={{ fontSize: fit(team.name, 28, 350 / teams.length - 40) }}>{team.name}</b>
              {mark(i)}
            </button>
          ))}
        </div>
        <p className="join-pafter">{tell}</p>
        {langButton}
      </div>
    </div>
  );
}
