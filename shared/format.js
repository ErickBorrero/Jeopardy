// Dollars, with the minus sign in front: $400, -$200.
export const fmt = (n) => (n < 0 ? `-$${Math.abs(n)}` : `$${n}`);
// Who won, in words. Right on a phone the first player is "You".
export const winLine = (names) => (names.length === 1 && names[0] === 'You' ? 'You win!' : `${names.join(' & ')} ${names.length > 1 ? 'win' : 'wins'}!`);
