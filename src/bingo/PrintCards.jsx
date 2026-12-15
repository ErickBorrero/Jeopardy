// Printable bingo cards (/?game=bingo&print=1). Each card has a number at the bottom; during the game
// the host types that number to check it.
import { useState } from 'react';
import { MAX_PAPER, SETS, cardFor } from './content.js';
import { Card } from './parts.jsx';
import './bingo.css';

const PER_PAGE = { 1: 'portrait', 2: 'landscape', 4: 'portrait' };
const params = new URLSearchParams(window.location.search);

export default function PrintCards() {
  const [set, setSet] = useState(SETS[params.get('set')] ? params.get('set') : 'classic');
  const [count, setCount] = useState(8);
  const [from, setFrom] = useState(1);
  const [per, setPer] = useState(2);
  const clamp = (n, max) => Math.max(1, Math.min(max, Math.round(Number(n)) || 1));
  const first = clamp(from, MAX_PAPER);
  const numbers = Array.from({ length: Math.min(clamp(count, 100), MAX_PAPER - first + 1) }, (_, i) => first + i);
  const pages = [];
  for (let i = 0; i < numbers.length; i += per) pages.push(numbers.slice(i, i + per));

  return (
    <div className="bg-print">
      <style>{`@page { size: ${PER_PAGE[per]}; margin: 0.5in; }`}</style>
      <div className="bg-print-bar">
        <h1>Print bingo cards</h1>
        <label>
          Cards
          <select value={set} onChange={(e) => setSet(e.target.value)}>
            {Object.entries(SETS).map(([k, s]) => (
              <option key={k} value={k}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          How many
          <input type="number" min="1" max="100" value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
        <label>
          First card number
          <input type="number" min="1" max={MAX_PAPER} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          On each page
          <select value={per} onChange={(e) => setPer(Number(e.target.value))}>
            {Object.keys(PER_PAGE).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary" onClick={() => window.print()}>
          Print {pages.length} page{pages.length === 1 ? '' : 's'}
        </button>
        <p>Every number is a different card, and the TV uses it to check a bingo. Reprinting the same numbers gives the same cards.</p>
      </div>
      {pages.map((page) => (
        <section key={page[0]} className={`bg-page per-${per}`}>
          {page.map((n) => (
            <Card key={n} set={set} cells={cardFor(set, n)} number={`${n} · ${SETS[set].name}`} className="on-paper" />
          ))}
        </section>
      ))}
    </div>
  );
}
