// The games on the home screen. Each one is a box in the closet and a slice of the prize wheel, in this order.
// On the TV a game lives at /?game=<id>, and right on a phone, without a TV, at /?game=<id>&play=phone.
//   blurb: what it is. phone: what it's like to play it alone.
//   ink: its lettering. Always light, because it's on the TV's blue wall too.
//   print: what's printed on its box. color: its slice of the wheel, and its card on a phone. Ink and color are #rrggbb.
// Its picture is in public/home/. How to make one: art/README.md.
export const GAMES = [
  {
    id: 'jeopardy', name: 'JEOPARDY!', blurb: 'Pick a category, answer in the form of a question', phone: 'Type your answers, the whole board to yourself',
    ink: '#ffcc33', color: '#1b33f0', print: 'linear-gradient(100deg, #0a17a0, #1b33f0 55%, #0a17a0)',
  },
  {
    id: 'feud', name: 'FAMILY FEUD', blurb: 'Survey says! Two teams, face-offs and Fast Money', phone: 'Guess the survey, then Fast Money',
    ink: '#fff3c4', color: '#ff8a00', print: 'linear-gradient(100deg, #d65400, #ff8a00 50%, #d04a00)',
  },
  {
    id: 'millionaire', name: 'MILLIONAIRE', blurb: 'Climb the money ladder: lifelines, Fastest Finger and the hot seat', phone: 'Straight into the hot seat',
    ink: '#ffffff', color: '#4a35e0', print: 'radial-gradient(circle at 70% 40%, #5b3cff, #1a2aa8 60%, #101a78)',
  },
  {
    id: 'chain', name: 'CHAIN REACTION', blurb: 'Link the words: take turns, or race your own chain against the clock', phone: 'Race the clock on your own chain',
    ink: '#35e0ff', color: '#1b6fa8', print: 'linear-gradient(100deg, #0b2a4a, #17629a 60%, #0b2a4a)',
  },
  {
    id: 'wavelength', name: 'WAVELENGTH', blurb: 'All on one team: one clue, one dial. Can the family read each other’s minds?', phone: 'The computer gives the clues',
    ink: '#4fe3d3', color: '#7a35a8', print: 'linear-gradient(100deg, #3c1a63, #7a35a8 60%, #3c1a63)',
  },
  {
    id: 'codenames', name: 'CODENAMES', blurb: 'Spymasters give one-word clues: Red vs Blue, or the whole family against the board', phone: 'The computer is your spymaster',
    ink: '#ead9b4', color: '#4a5060', print: 'linear-gradient(105deg, #a51e33 0 34%, #2a2d36 34.3% 62%, #1b58ad 62.3%)',
  },
  {
    id: 'labyrinth', name: 'LABYRINTH', blurb: 'Your phone is your eyes: race through a 3D maze while everyone else watches', phone: 'Race computer explorers',
    ink: '#ffe39a', color: '#3c8c33', print: 'linear-gradient(100deg, #1d5a24, #3c8c33 55%, #1d5a24)',
  },
  {
    id: 'wallflowers', name: 'WALLFLOWERS', blurb: 'Hide and seek with paint: color yourself like the wallpaper and hope nobody looks twice', phone: 'Hide from the computer, or go seeking',
    ink: '#ffe9d6', color: '#c9593f', print: 'repeating-linear-gradient(90deg, #c9593f 0 5%, #ad4630 5% 10%)',
  },
  {
    id: 'prophunt', name: 'PROP HUNT', blurb: 'Hide and seek as a chair, a cake or a traffic cone. Hold still, or run before the second zap', phone: 'Hide from the computer, or grab the blaster',
    ink: '#fff6e0', color: '#57409f', print: 'repeating-linear-gradient(-55deg, #ff7420 0 0.35em, #fff6e0 0.35em 0.7em) 100% 0 / 1.1em 100% no-repeat, linear-gradient(100deg, #35267a, #6a50bb 60%, #35267a)',
  },
  {
    id: 'night', name: 'CHILDREN OF THE NIGHT', blurb: 'Sneak through a dark forest and catch the fireflies. If the lantern finds you, you’re frozen', phone: 'Hide from the lantern, or carry it',
    ink: '#ffdf9a', color: '#1f5548', print: 'radial-gradient(circle at 78% 42%, #ffb84f 0, #8a5a1c 14%, transparent 40%), linear-gradient(100deg, #0c1a2e, #1f5548 60%, #0c1a2e)',
  },
  {
    id: 'bingo', name: 'BINGO', blurb: 'Numbers, pictures, Christmas or Disney: a card on every phone, or print them', phone: 'Your card against the computer’s',
    ink: '#fff8e7', color: '#c22f63', print: 'linear-gradient(100deg, #8a1c42, #c8336a 60%, #8a1c42)',
  },
  {
    id: 'ladder', name: 'WORD LADDER', blurb: 'Change one letter at a time: turn COLD into WARM before anybody else does', phone: 'Solo, or pass the phone',
    ink: '#fbeccb', color: '#6540a0', print: 'linear-gradient(100deg, #3d2368, #6540a0 60%, #3d2368)',
  },
  {
    id: 'battleship', name: 'BATTLESHIP', blurb: 'Hide your fleet on your phone, then watch the missiles fly in 3D on the TV', phone: 'Hunt down the computer’s fleet',
    ink: '#eaf6ff', color: '#2f7ea8', print: 'linear-gradient(180deg, #7f99ac 0 46%, #0f4a70 47%, #0c3a5a)',
  },
  {
    id: 'pyramid', name: 'PYRAMID', blurb: 'Teams of two: one gives clues, one guesses, 30 seconds on the clock. Then climb the Winner’s Circle', phone: 'The computer gives the clues',
    ink: '#fff1d6', color: '#d9761b', print: 'linear-gradient(100deg, #5d1f6e, #c8641a 50%, #f0a028)',
  },
];

export const onTv = (g) => `/?game=${g.id}`;
export const onPhone = (g) => `/?game=${g.id}&play=phone`;
export const picture = (g) => `/home/${g.id}.webp`;
export const smallPicture = (g) => `/home/small/${g.id}.webp`;

// Loads pictures before they're on the screen, so that none of them pops in late.
const fetched = new Set();
export function getReady(...urls) {
  for (const url of urls) {
    if (fetched.has(url)) continue;
    fetched.add(url);
    new Image().src = url;
  }
}
