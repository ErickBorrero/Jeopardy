// Dollars, with the minus sign in front: $400, -$200.
export const fmt = (n) => (n < 0 ? `-$${Math.abs(n)}` : `$${n}`);
