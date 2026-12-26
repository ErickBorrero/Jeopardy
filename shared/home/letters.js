// How wide a name is in Anton, the lettering on the boxes and the wheel, in ems with its spacing. So every name fits,
// whatever a new game is called.
const WIDTHS = { I: 0.23, ' ': 0.24, '!': 0.23, '’': 0.24, "'": 0.22, M: 0.75, W: 0.72 };
const SPACING = 0.045;
export const wide = (name) => Math.round([...name].reduce((w, c) => w + (WIDTHS[c] ?? 0.49) + SPACING, 0) * 100) / 100;

// A name on two lines, split at the space that's nearest the middle. A name without a space has only one.
export function twoLines(name) {
  const spaces = [...name].flatMap((c, i) => (c === ' ' ? [i] : []));
  if (!spaces.length) return [name];
  const at = spaces.reduce((a, b) => (Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a));
  return [name.slice(0, at), name.slice(at + 1)];
}
