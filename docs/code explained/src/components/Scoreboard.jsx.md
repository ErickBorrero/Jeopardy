# `src/components/Scoreboard.jsx` explained

**Role in the project:** Shows every team's name and score under the board. It highlights the team that currently controls the board, lets you click a team to give it control, and has ±100 buttons for fixing scores by hand. It also exports `fmt`, a money-formatting helper used by other components.

---

## 1. The money formatter (line 1)

```jsx
const fmt = (n) => (n < 0 ? `-$${Math.abs(n)}` : `$${n}`);
```
Turns a number into text. `500` → `$500`; `-300` → `-$300`. It puts the minus sign **before** the dollar sign, which is the usual way to write negative money. It's exported at the bottom (line 27) so `ClueModal`, `FinalJeopardy` and `Results` can reuse it.

## 2. Props (line 3)
`Scoreboard({ teams, active, onSelect, onAdjust })`
- `teams` – list of `{ name, score }`.
- `active` – index of the team with control.
- `onSelect(i)` – give team `i` control.
- `onAdjust(i, delta)` – change team `i`'s score by `delta`.

## 3. One card per team (lines 6–22)

`teams.map((t, i) => ...)` draws a card for each team.

- **Card (line 7)** – gets the extra CSS class `active` if `i === active`, which highlights it.
- **Name button (lines 8–11)** – clicking calls `onSelect(i)`. The `title` is a hover tooltip. Line 9 adds a "▶ " arrow in front of the active team's name.
- **Score (line 12)** – shows `fmt(t.score)`; if the score is below zero it adds the `negative` class (so it can be shown in red).
- **Adjust buttons (lines 13–20)** – "−100" and "+100" call `onAdjust(i, -100)` / `onAdjust(i, 100)`. They have `aria-label`s so screen readers say which team is affected.

## 4. Export (line 27)
`export { fmt };` – makes `fmt` available to import from this file, in addition to the default export (the `Scoreboard` component).
