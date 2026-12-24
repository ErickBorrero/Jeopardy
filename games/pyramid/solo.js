// Playing alone on a phone: the computer gives the Winner's Circle clues, and this decides whether what
// was typed names the category. "Sit", "things to sit on" and "stuff you sit on" all mean "Things you sit on".
import { findAnswer } from '../../shared/match.js';

// Words that are in every category, so they don't count as an answer.
const FILLER = new Set(
  ('thing things stuff something you we people they that which are is can do does with find might say says would what who kind kinds type types ' +
    'cosa cosas algo que te se tu tus son es estan con donde lo dice diria tipos puedes').split(' ')
);
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const keyWords = (s) => (plain(s).match(/[a-z0-9]+/g) ?? []).filter((w) => !FILLER.has(w)).join(' ');

export function namesIt(guess, category) {
  const g = keyWords(guess);
  // Nothing but filler ("things you say"): only the whole category will do.
  if (!g) return false;
  return findAnswer(g, [keyWords(category)]) === 0;
}
