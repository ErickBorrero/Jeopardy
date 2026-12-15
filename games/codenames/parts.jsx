// Small pieces shared by the Codenames TV, phones and host remote.
import { useState } from 'react';
import { INF, TEAM_NAMES } from './game.js';

export const TEAM_CLASS = ['red', 'blue'];

// The clue as text: "PLANET · 2" (∞ for unlimited).
export const clueText = (c) => (c ? `${c.word ? c.word.toUpperCase() : '🗣️'} · ${c.number === INF ? '∞' : c.number}` : '');

// Clue entry: a word (optional, it's said out loud too) and a number.
// problem(word): returns a message when the word can't be used (it's on the board), else null.
export function ClueForm({ onSend, problem, t = CLUE_TEXT.en, compact = false }) {
  const [word, setWord] = useState('');
  const [number, setNumber] = useState(null);
  const issue = word.trim() ? problem?.(word) : null;
  const ready = number != null && !issue;
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, INF];
  return (
    <form
      className={`cn-clue-form ${compact ? 'compact' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSend({ word: word.trim(), number });
        setWord('');
        setNumber(null);
      }}
    >
      <input
        className="cn-clue-input"
        value={word}
        maxLength={30}
        placeholder={t.word}
        aria-label={t.word}
        autoComplete="off"
        autoCorrect="off"
        onChange={(e) => setWord(e.target.value.replace(/\s+/g, ' '))}
      />
      {issue && <p className="cn-clue-issue">{issue}</p>}
      <div className="cn-numbers" role="group" aria-label={t.number}>
        {numbers.map((n) => (
          <button key={n} type="button" className={`btn cn-num ${number === n ? 'primary' : ''}`} onClick={() => setNumber(n)}>
            {n === INF ? '∞' : n}
          </button>
        ))}
      </div>
      <button type="submit" className="btn primary cn-send" disabled={!ready}>
        {number == null ? t.pickNumber : `${t.send} ${word.trim() ? word.trim().toUpperCase() : ''} · ${number === INF ? '∞' : number}`}
      </button>
    </form>
  );
}

export const CLUE_TEXT = {
  en: { word: 'Clue word (also say it out loud)', number: 'How many cards?', pickNumber: 'Pick how many cards', send: 'Give clue:', onBoard: "That word is on the board, so it can't be the clue." },
  es: { word: 'Palabra pista (dila también en voz alta)', number: '¿Cuántas cartas?', pickNumber: 'Elige cuántas cartas', send: 'Dar pista:', onBoard: 'Esa palabra está en el tablero; no puede ser la pista.' },
};

export const teamName = (i) => TEAM_NAMES[i] ?? '';

// The "How to play" steps for each mode.
export function howToSteps(mode, { timer = 0, turns = 0, coop = { family: 12, assassins: 2 }, pictures = false } = {}) {
  const thing = pictures ? 'pictures' : 'words';
  if (mode === 'coop') {
    return {
      tagline: 'The whole family against the board. Can you find all your secret agents?',
      steps: [
        { icon: '🟩', title: 'The board', text: `There are 25 ${thing}. ${coop.family} of them are the family's secret agents. The rest are bystanders, plus ${coop.assassins} assassins 💀.` },
        { icon: '🕵️', title: 'One spymaster each turn', text: "Each turn one player is the spymaster and sees the secret key on their phone. It's a new spymaster every turn, so everyone gets a go." },
        { icon: '🗣️', title: 'Give a clue', text: `The spymaster says ONE word and a number, like "Ocean · 3": three ${thing} go with "ocean". They type it on their phone too, so it stays on the TV.` },
        { icon: '👆', title: 'Talk it over, then tap', text: `Everyone else talks it over and taps ${thing} on their phone. Tapping points at a card so the family can see; then turn it over.` },
        { icon: '✅', title: 'Keep going or stop', text: 'A secret agent? Keep guessing, up to one more than the number. A bystander ends the turn. You can also stop any time.' },
        { icon: '💀', title: "Don't hit an assassin!", text: `Turn over an assassin and the family loses. Find all ${coop.family} agents${turns ? ` within ${turns} turns` : ''} to win!` },
      ],
      tips: [
        'The spymaster can\'t point, nod or make faces. Only the clue!',
        'A clue can\'t be one of the words on the board.',
        ...(timer ? [`Each clue and each round of guessing gets ${timer} seconds.`] : []),
      ],
    };
  }
  return {
    tagline: 'Red against Blue. Two spymasters, one-word clues, and an assassin to avoid.',
    steps: [
      { icon: '🟥', title: 'Two teams', text: `There are 25 ${thing} on the board. Some belong to Red, some to Blue. The rest are bystanders, plus one assassin 💀.` },
      { icon: '🕵️', title: 'Spymasters see the key', text: "Each team has a spymaster who sees on their phone which cards are whose. Everyone else only sees the board." },
      { icon: '🗣️', title: 'Give a clue', text: `On your turn, your spymaster says ONE word and a number, like "Planet · 2": two ${thing} go with "planet". They type it on their phone so it stays on the TV.` },
      { icon: '👆', title: 'Talk it over, then tap', text: `Your team talks it over and taps a ${pictures ? 'picture' : 'word'} on their phone to point at it, then turns it over.` },
      { icon: '✅', title: 'Keep going or stop', text: "Your own color? Keep guessing, up to one more than the number. A bystander or the other team's card ends your turn (and helps them!). You can stop any time." },
      { icon: '🏆', title: 'Win, or hit the assassin', text: 'The first team to find all its cards wins. Turn over the assassin and your team loses on the spot!' },
    ],
    tips: [
      'The team that goes first has 9 cards to find; the other team has 8.',
      "Spymasters can't point, nod or make faces. Only the clue!",
      "A clue can't be one of the words on the board.",
      ...(timer ? [`Each clue and each round of guessing gets ${timer} seconds.`] : []),
    ],
  };
}
