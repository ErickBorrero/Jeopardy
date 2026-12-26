// First screen: pick tonight's game. Each game lives at /?game=<name>, and the ones that can be played
// right on a phone, without a TV, also at /?game=<name>&play=phone (`phone`: what that's like).
const GAMES = [
  { id: 'jeopardy', name: 'JEOPARDY!', blurb: 'Pick a category, answer in the form of a question', className: 'menu-jeopardy', phone: 'Type your answers, the whole board to yourself' },
  { id: 'feud', name: 'FAMILY FEUD', blurb: 'Survey says! Two teams, face-offs and Fast Money', className: 'menu-feud', phone: 'Guess the survey, then Fast Money' },
  { id: 'millionaire', name: 'MILLIONAIRE', blurb: 'Climb the money ladder: lifelines, Fastest Finger and the hot seat', className: 'menu-millionaire', phone: 'Straight into the hot seat' },
  { id: 'chain', name: 'CHAIN REACTION', blurb: 'Link the words: take turns, or race your own chain against the clock', className: 'menu-chain', phone: 'Race the clock on your own chain' },
  { id: 'wavelength', name: 'WAVELENGTH', blurb: 'All on one team: one clue, one dial. Can the family read each other’s minds?', className: 'menu-wavelength', phone: 'The computer gives the clues' },
  { id: 'codenames', name: 'CODENAMES', blurb: 'Spymasters give one-word clues: Red vs Blue, or the whole family against the board', className: 'menu-codenames', phone: 'The computer is your spymaster' },
  { id: 'labyrinth', name: 'LABYRINTH', blurb: 'Your phone is your eyes: race through a 3D maze while everyone else watches', className: 'menu-labyrinth', phone: 'Race computer explorers' },
  { id: 'wallflowers', name: 'WALLFLOWERS', blurb: 'Hide and seek with paint: color yourself like the wallpaper and hope nobody looks twice', className: 'menu-wallflowers', phone: 'Hide from the computer, or go seeking' },
  { id: 'prophunt', name: 'PROP HUNT', blurb: 'Hide and seek as a chair, a cake or a traffic cone. Hold still, or run before the second zap', className: 'menu-prophunt', phone: 'Hide from the computer, or grab the blaster' },
  { id: 'bingo', name: 'BINGO', blurb: 'Numbers, pictures, Christmas or Disney: a card on every phone, or print them', className: 'menu-bingo', phone: 'Your card against the computer’s' },
  { id: 'ladder', name: 'WORD LADDER', blurb: 'Change one letter at a time: turn COLD into WARM before the other team does', className: 'menu-ladder', phone: 'Solo, or pass the phone' },
  { id: 'battleship', name: 'BATTLESHIP', blurb: 'Hide your fleet on your phone, then watch the missiles fly in 3D on the TV', className: 'menu-battleship', phone: 'Hunt down the computer’s fleet' },
  { id: 'pyramid', name: 'PYRAMID', blurb: 'Teams of two: one gives clues, one guesses, 30 seconds on the clock. Then climb the Winner’s Circle', className: 'menu-pyramid', phone: 'The computer gives the clues' },
];

export default function GameMenu() {
  return (
    <div className="setup game-menu">
      <h1 className="logo">Family Game Night</h1>
      <div className="menu-games">
        {GAMES.map((g) => (
          <section key={g.id} className={`menu-game ${g.className}`}>
            <a className="menu-tv" href={`/?game=${g.id}`} aria-label={`${g.name} on the TV`}>
              <span className="menu-name">{g.name}</span>
              <span className="menu-blurb">{g.blurb}</span>
            </a>
            {g.phone && (
              <a className="menu-here" href={`/?game=${g.id}&play=phone`} aria-label={`Play ${g.name} on this phone. ${g.phone}`}>
                <b>
                  ▶ Play <span className="menu-here-phone">on this phone</span>
                  <span className="menu-here-solo">solo</span>
                </b>
                <small>{g.phone}</small>
              </a>
            )}
          </section>
        ))}
      </div>
      <a className="phone-link" href="/?room=">
        On a phone? Join a game on the TV
      </a>
    </div>
  );
}
