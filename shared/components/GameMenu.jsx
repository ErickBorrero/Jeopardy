// First screen: pick tonight's game. Each game lives at /?game=<name>.
const GAMES = [
  { id: 'jeopardy', name: 'JEOPARDY!', blurb: 'Pick a category, answer in the form of a question', className: 'menu-jeopardy' },
  { id: 'feud', name: 'FAMILY FEUD', blurb: 'Survey says! Two teams, face-offs and Fast Money', className: 'menu-feud' },
  { id: 'millionaire', name: 'MILLIONAIRE', blurb: 'Climb the money ladder: lifelines, Fastest Finger and the hot seat', className: 'menu-millionaire' },
  { id: 'chain', name: 'CHAIN REACTION', blurb: 'Link the words: take turns, or race your own chain against the clock', className: 'menu-chain' },
  { id: 'wavelength', name: 'WAVELENGTH', blurb: 'All on one team: one clue, one dial. Can the family read each other’s minds?', className: 'menu-wavelength' },
  { id: 'codenames', name: 'CODENAMES', blurb: 'Spymasters give one-word clues: Red vs Blue, or the whole family against the board', className: 'menu-codenames' },
  { id: 'labyrinth', name: 'LABYRINTH', blurb: 'Your phone is your eyes: race through a 3D maze while everyone else watches', className: 'menu-labyrinth' },
  { id: 'wallflowers', name: 'WALLFLOWERS', blurb: 'Hide and seek with paint: color yourself like the wallpaper and hope nobody looks twice', className: 'menu-wallflowers' },
  { id: 'bingo', name: 'BINGO', blurb: 'Numbers, pictures, Christmas or Disney: a card on every phone, or print them', className: 'menu-bingo' },
  { id: 'ladder', name: 'WORD LADDER', blurb: 'Change one letter at a time: turn COLD into WARM before the other team does', className: 'menu-ladder' },
];

export default function GameMenu() {
  return (
    <div className="setup game-menu">
      <h1 className="logo">Family Game Night</h1>
      <div className="menu-games">
        {GAMES.map((g) => (
          <a key={g.id} className={`menu-game ${g.className}`} href={`/?game=${g.id}`}>
            <span className="menu-name">{g.name}</span>
            <span className="menu-blurb">{g.blurb}</span>
          </a>
        ))}
      </div>
      <a className="phone-link" href="/?room=">
        On a phone? Join as a buzzer
      </a>
    </div>
  );
}
