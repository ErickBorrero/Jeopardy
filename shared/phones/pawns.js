// The game pieces on the join screen. Everybody who joins has one of their own and picks its color with the arrows on
// their phone (host.js keeps who has which one). With teams, each team has its color.
// public/join/<color>.webp is the piece on the TV, <color>-front.webp the one on the player's own phone.
// The arrows go through them in this order, so two next to each other look nothing alike.
export const PAWNS = ['pink', 'sky', 'purple', 'red', 'yellow', 'green', 'orange', 'teal', 'white', 'black', 'lime', 'brown'];
export const TEAM_PAWNS = ['sky', 'red', 'green', 'yellow', 'purple', 'orange', 'pink', 'teal', 'lime', 'white', 'black', 'brown'];
// The same colors for what's drawn next to the pieces: the arrows on the phone, the key to the teams on the TV.
export const DOT = { sky: '#35a7ff', red: '#e02a2f', green: '#2a9440', yellow: '#ffd92e', purple: '#8b3fe0', orange: '#ff8a1f', pink: '#ff6fae', teal: '#19c3b2', lime: '#8fe02d', white: '#f4f4f4', black: '#2a2d36', brown: '#9a6434' };

// For a game that has a color for every player: players with a piece ([{ piece }]) play in its color, and everybody else
// (computer players) gets the next one that's left. colors: the game's own shades, { piece: '#rrggbb' }, in the order
// they're handed out. A game's players never look the same, not even when two of them have the same piece.
export function playerColors(players, colors) {
  const all = Object.keys(colors);
  const used = new Set();
  const use = (c) => used.add(c) && c;
  const own = players.map(({ piece }) => (colors[piece] && !used.has(piece) ? use(piece) : null));
  return own.map((c, i) => colors[c ?? use(all.find((x) => !used.has(x)) ?? all[i % all.length])]);
}
