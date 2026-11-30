import { categories, rows } from '../content.js';

export default function Board({ used, onPick }) {
  return (
    <div
      className="board"
      style={{
        gridTemplateColumns: `repeat(${categories.length}, minmax(0, 1fr))`,
        gridTemplateRows: `auto repeat(${rows}, 1fr)`,
      }}
    >
      {categories.map((cat) => (
        <div key={cat.id} className="cell category">
          {cat.name}
        </div>
      ))}
      {Array.from({ length: rows }).map((_, r) =>
        categories.map((cat, c) => {
          const clue = cat.clues[r];
          const key = `${c}-${r}`;
          if (!clue) return <div key={key} className="cell empty" />;
          const isUsed = used[key];
          return (
            <button
              key={key}
              className="cell value"
              disabled={isUsed}
              onClick={() => onPick(c, r)}
              aria-label={`${cat.name} for ${clue.value}`}
            >
              {isUsed ? '' : `$${clue.value}`}
            </button>
          );
        })
      )}
    </div>
  );
}
