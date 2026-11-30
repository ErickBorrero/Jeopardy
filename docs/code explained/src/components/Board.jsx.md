# `src/components/Board.jsx` explained

**Role in the project:** Draws the main Jeopardy board: a row of category names across the top and a grid of dollar-amount buttons beneath them. Clicking a dollar amount tells `App` which clue was picked.

---

## 1. Import (line 1)

```jsx
import { categories, rows } from '../content.js';
```
- `categories` – the list of categories loaded from `game/categories/*.json`.
- `rows` – the number of rows (tiers) the board needs, worked out in `content.js`.

## 2. Props (line 3)
`Board({ used, onPick })`
- `used` – an object of clues already played, keyed like `"2-3"` (category column 2, row 3).
- `onPick(c, r)` – a function from `App` called when a clue is clicked.

## 3. The grid container (lines 5–11)

```jsx
<div className="board" style={{
  gridTemplateColumns: `repeat(${categories.length}, minmax(0, 1fr))`,
  gridTemplateRows: `auto repeat(${rows}, 1fr)`,
}}>
```
The board uses CSS Grid. The sizes are set here in code (not in the CSS file) because they depend on the content:
- **Columns** – one equal-width column per category. So adding a category file automatically adds a column.
- **Rows** – the first row is `auto` (just tall enough for the category names), followed by `rows` equal rows for the clues.

## 4. Category headers (lines 12–16)
`categories.map(...)` makes one header cell per category showing its name. `key={cat.id}` gives React a unique id for each.

## 5. Clue cells (lines 17–35)

Because grids fill left to right, top to bottom, the code loops **row by row** (outer loop, line 17), and inside each row goes through **each category** (inner loop, line 18). This produces the cells in the right order.

For each cell:
| Line | What it does |
| --- | --- |
| 19 | Gets the clue for this category at this row (`cat.clues[r]`). |
| 20 | Builds the key `"c-r"` used for the `used` lookup. |
| 21 | If a category has fewer clues than the others, there's no clue here, so it draws an empty, non-clickable cell. |
| 22 | Checks whether this clue has been played. |
| 24–32 | Otherwise draws a `<button>`: |

The button details:
- `disabled={isUsed}` – played clues can't be clicked again.
- `onClick={() => onPick(c, r)}` – reports the click to `App`.
- `aria-label` – text for screen readers (e.g. "Science for 400"), since the button itself only shows a number.
- Label (line 31) – `$400`, or blank if already used so the cell looks "erased."
