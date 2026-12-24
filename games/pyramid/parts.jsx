// Small pieces shared by the Pyramid TV, phones and host remote.
import { useRef } from 'react';
import { pyramidRows } from './game.js';
import { secs, useNow } from '../../shared/time.js';

export const dollars = (n) => `$${n.toLocaleString('en-US')}`;
export const TEAM_COLORS = ['#ff9f1c', '#2ec4b6', '#e05297', '#7b8cff', '#8ac926', '#f25c54'];
export const teamColor = (i) => TEAM_COLORS[i % TEAM_COLORS.length];
// The button after a round, by what comes next (nextStep in game.js).
export const NEXT = { pick: 'Next team', tie: 'Tie-breaker!', circle: "To the Winner's Circle", over: 'See the winners' };

// Was the page opened on a finished game (from a refresh, or last game night)? Then the outro song stays quiet.
export function useOld(over) {
  const old = useRef(over);
  if (!over) old.current = false;
  return old.current;
}

// Boxes stacked as a pyramid. fromBottom: box 0 is at the bottom left (the Winner's Circle is climbed).
export function Pyramid({ count, box, fromBottom = false, className = '' }) {
  const rows = pyramidRows(count);
  let at = 0;
  const lines = (fromBottom ? [...rows].reverse() : rows).map((n) => Array.from({ length: n }, () => at++));
  if (fromBottom) lines.reverse();
  return (
    <div className={`py-pyramid ${className}`} style={{ '--py-wide': rows[rows.length - 1], '--py-tall': rows.length }}>
      {lines.map((line, r) => (
        <div className="py-row" key={r}>
          {line.map((i) => box(i))}
        </div>
      ))}
    </div>
  );
}

// The countdown. run: { endsAt, left, paused, time }. clock: the TV's time, on a phone.
export function Clock({ run, clock, className = '' }) {
  const running = run.endsAt != null;
  const now = useNow(200, running, clock);
  const ms = Math.max(0, running ? run.endsAt - now : run.left);
  const low = running && ms <= 10000;
  return (
    <div className={`py-clock ${low ? 'low' : ''} ${run.paused ? 'paused' : ''} ${className}`} style={{ '--py-part': Math.min(1, ms / (run.time * 1000)) }} role="timer">
      <span>{run.paused ? `⏸ ${secs(ms)}` : secs(ms)}</span>
    </div>
  );
}

// One dot per word: got it, not allowed, or still to go.
export function Pips({ total, marks }) {
  return (
    <div className="py-pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const done = Object.values(marks).sort((a, b) => (a === b ? 0 : a === 'right' ? -1 : 1))[i];
        return <i key={i} className={done ?? ''} />;
      })}
    </div>
  );
}

// The "How to play" steps.
export function howToSteps({ timer, circleTime, grand }) {
  return {
    tagline: 'Teams of two. One gives the clues, the other guesses, and the clock is running!',
    steps: [
      { icon: '🔺', title: 'Pick a category', text: 'Teams take turns. When you’re up, pick a box from the pyramid on your phone.' },
      { icon: '🔀', title: 'Who gives the clues?', text: 'Decide on your phones: one gives the clues, the other guesses. You can switch every round.' },
      { icon: '🗣️', title: 'Describe the word', text: 'The clue-giver sees a word on their phone. Say anything to describe it. Hands are fine too!' },
      { icon: '⏱', title: `7 words, ${timer} seconds`, text: 'Every word your partner says is a point. Stuck? Say “pass”, and it comes back later if there’s time.' },
      { icon: '🐦', title: 'Cuckoo!', text: 'Don’t say the word, any part of it, or what it rhymes with. The host takes that word away.' },
      circleTime
        ? { icon: '🏆', title: "The Winner's Circle", text: `The top team gets ${circleTime} seconds to climb six boxes. The clue-giver lists things (“a couch, a stool…”), and the partner names the category: “Things you sit on!” All six wins ${dollars(grand)}.` }
        : { icon: '🏆', title: 'Win the game', text: 'The team with the most points wins.' },
    ],
    tips: ['Sit facing your partner, and keep the clue-giver’s screen to yourself.', 'A tie at the end? The tied teams play one more category each.', ...(circleTime ? ["In the Winner's Circle, only list things. No describing, and no hands!"] : [])],
  };
}
