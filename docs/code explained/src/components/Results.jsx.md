# `src/components/Results.jsx` explained

**Role in the project:** The final "game over" screen. It announces the champion (or a tie), lists every team ranked by score, plays the winner sounds, and offers a "New game" button.

---

## 1. Imports (lines 1–3)
- `useEffect` – to run the sounds when the screen appears.
- `playIntro`, `playSound` from `sounds.js` – the intro music loop and one-off sound effects.
- `fmt` from `Scoreboard.jsx` – formats scores as money.

## 2. Props (line 5)
`Results({ teams, onNewGame })` – the final teams list, and the function that resets to the setup screen.

## 3. Celebration sounds (lines 6–10)

```jsx
useEffect(() => {
  playSound('fanfare');
  return playIntro();
}, []);
```
- When the screen first appears (`[]`), it plays the `fanfare` sound once.
- At the same time it starts the looping intro music. `playIntro()` returns a "stop" function; returning it from the effect means React calls it when the screen is left (for example by pressing New game), so the music doesn't keep playing.

## 4. Working out the winner(s) (lines 12–14)

| Line | What it does |
| --- | --- |
| 12 | `ranked` – a copy of the teams sorted highest score first. The `[...teams]` copy is important: `sort` changes the array it's called on, and we don't want to change the original. |
| 13 | `top` – the best score (the first team after sorting). |
| 14 | `winners` – every team whose score equals the top score. If more than one, it's a tie. |

## 5. What is drawn (lines 16–32)
- **Heading (18)** – "IT'S A TIE!" when `winners.length > 1`, otherwise "WE HAVE A CHAMPION!".
- **Winner names (19)** – the winning team name(s) joined with " & ".
- **Podium list (20–27)** – an ordered list (`<ol>`) with one row per team in ranked order, showing name and score. Any team tied for the top gets the `winner` CSS class so it can be highlighted.
- **New game button (28–30)** – calls `onNewGame`.
