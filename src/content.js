// Loads everything from the /game folder (config, categories, final clue).
import config from '../game/config.json';
import finalClue from '../game/final.json';

const modules = import.meta.glob('../game/categories/*.json', { eager: true });

const categories = Object.entries(modules)
  .filter(([path]) => !path.split('/').pop().startsWith('_'))
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([path, mod]) => {
    const data = mod.default ?? mod;
    const clues = (data.clues ?? []).map((c, i) => ({
      ...c,
      value: c.value ?? config.values[i] ?? (i + 1) * 200,
    }));
    return { id: path, name: data.name ?? 'Untitled', clues };
  });

const rows = Math.max(config.values.length, ...categories.map((c) => c.clues.length), 0);

export { config, categories, finalClue, rows };

export const hasFinal = Boolean(config.finalJeopardy && finalClue?.clue);

// Picks Daily Double cells: those flagged in the category files, otherwise random ones.
export function pickDailyDoubles() {
  const flagged = [];
  const candidates = [];
  categories.forEach((cat, c) =>
    cat.clues.forEach((clue, r) => {
      if (clue.dailyDouble) flagged.push(`${c}-${r}`);
      if (r > 0) candidates.push(`${c}-${r}`);
    })
  );
  if (flagged.length) return flagged;
  const picks = [];
  const pool = [...candidates];
  const count = Math.min(config.dailyDoubles ?? 0, pool.length);
  while (picks.length < count) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return picks;
}
