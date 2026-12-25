// Fast Money by voice: from what a microphone heard to the answer. The microphone hears the host read the question
// first ("name a fruit you put in a pie… apple"), so everything up to the end of the question is left out.
import { distance, findAnswer, plain } from '../../shared/match.js';

// Speech often mishears a word or two of the question ("pipes" for "pies").
const alike = (a, b) => a === b || (Math.min(a.length, b.length) > 2 && distance(a, b) <= Math.floor(Math.max(a.length, b.length) / 3));

// Where the question ends in what was heard: how many of the words belong to it (0: it isn't in there).
function questionIn(heard, asked) {
  // The best stretch they have in common, allowing for words that were skipped, added or misheard.
  // same: how many words match, exact: how many of those to the letter.
  const none = { score: 0, same: 0, exact: 0 };
  let best = { ...none, from: 0, askedFrom: 0, to: 0, askedTo: 0 };
  let above = Array(asked.length + 1).fill(none);
  heard.forEach((h, i) => {
    const row = [none];
    asked.forEach((q, j) => {
      const last = above[j].score > 0 ? above[j] : { ...none, from: i, askedFrom: j };
      const exact = h === q ? 1 : 0;
      const same = exact || alike(h, q) ? 1 : 0;
      const both = { ...last, score: last.score + (same ? 1 + exact : -1), same: last.same + same, exact: last.exact + exact };
      const top = [both, { ...above[j + 1], score: above[j + 1].score - 1 }, { ...row[j], score: row[j].score - 1 }].reduce((x, y) => (y.score > x.score ? y : x));
      row.push(top.score > 0 ? top : none);
      if (top.score > 0 && top.score >= best.score) best = { ...top, to: i + 1, askedTo: j + 1 };
    });
    above = row;
  });
  const { same, exact, from, to, askedFrom, askedTo } = best;
  // Is that really the host reading?
  const start = askedFrom < 2;
  if (to === heard.length && from > 0 && !start) return 0; // no: an answer that ends like it ("wake up in the morning")
  if (to === heard.length && from === 0 && askedFrom === 0) return to; // only just started
  if (same >= 2 && exact && from === 0 && askedTo === asked.length) return to; // only the end of it: Next was pressed late
  return same >= 3 && exact >= 2 ? to : 0;
}

const FILLER = /^(um+|uh+|er+|hmm+|oh|ah|well|okay|ok|so|like|i would say|id say|ill say|im going to say|i think|maybe|its|it is|how about|lets say|eh+|este|pues|bueno|yo diria|diria|digo|creo que|a|an|the) /;

// said: what the microphone heard since the question came up.
export function answerIn(said, question) {
  let words = String(said).split(/\s+/).filter((w) => plain(w));
  const asked = plain(question).split(' ');
  // Again and again, for a host who reads it twice.
  for (let n; (n = questionIn(words.map(plain), asked)); ) words = words.slice(n);
  for (let m; (m = `${words.map(plain).join(' ')} `.match(FILLER)) && words.length > m[1].split(' ').length; ) words = words.slice(m[1].split(' ').length);
  return words.join(' ').slice(0, 60);
}

// Which survey answer it is: its place on the list, or -1.
export function surveyMatch(text, answers) {
  const i = findAnswer(text, answers.map((a) => a.text));
  return i < 0 ? findAnswer(text, answers.map((a) => a.es ?? '')) : i;
}
