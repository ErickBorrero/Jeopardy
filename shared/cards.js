// Picking cards, so a family that plays a lot doesn't keep getting the same ones.

const shuffle = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// n cards from the pool ([{ id }]). used: the ids of the cards that have been played, the latest at the end.
// Cards nobody has seen yet come first. When they run out, it's luck again, but only among the half that was played
// longest ago. So the last few games stay away, and the cards of an old one don't all come back together.
// among: how many of the ones played longest ago can come back, if it shouldn't be half of them.
export function nextCards(pool, n, used, rand = Math.random, among = null) {
  const age = new Map(used.map((id, i) => [id, i])); // higher: played later
  const fresh = shuffle(pool.filter((c) => !age.has(c.id)), rand).slice(0, n);
  const played = pool.filter((c) => age.has(c.id)).sort((a, b) => age.get(a.id) - age.get(b.id));
  const missing = n - fresh.length;
  const older = played.slice(0, Math.max(missing, among ?? Math.ceil(played.length / 2)));
  return [...fresh, ...shuffle(older, rand).slice(0, missing)];
}
