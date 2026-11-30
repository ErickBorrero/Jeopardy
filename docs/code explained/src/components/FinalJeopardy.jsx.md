# `src/components/FinalJeopardy.jsx` explained

**Role in the project:** The Final Jeopardy round. Every team secretly wagers, one last clue is revealed with a countdown and music, then the host marks each team right or wrong, and the wagers are added or subtracted from each score.

### Three "stages"
The component moves through three stages, stored in `stage` (line 8):

1. `'intro'` – wagers are entered (lines 65–90).
2. `'clue'` – the clue, timer and music (lines 92–107).
3. `'reveal'` – the answer and judging (lines 109–131).

---

## 1. Imports (lines 1–4)

| Line | Brings in | Why |
| --- | --- | --- |
| 1 | `useEffect`, `useRef`, `useState` | State, side effects, and `useRef` (a box to hold a value that doesn't cause redraws). |
| 2 | `config`, `finalClue` | The timer length and the Final Jeopardy category/clue/answer (from `game/final.json`). |
| 3 | `playSound`, `playThink`, `speakText`, `stopSpeaking` | Sounds, music and read-aloud. |
| 4 | `fmt` | Money formatter. |

## 2. Props (line 6)
`FinalJeopardy({ teams, onFinish })` – the teams, and a function to call with the updated teams when finished.

## 3. State and helpers (lines 7–15)

| Line | What it is |
| --- | --- |
| 7 | `seconds` – length of the Final Jeopardy timer (defaults to 30). |
| 8 | `stage` – which of the three stages we're in. |
| 9 | `wagers` – one wager per team, all starting at 0. `teams.map(() => 0)` builds a list of zeros the same length as `teams`. |
| 10 | `results` – one entry per team: `true` (correct), `false` (incorrect), or `null` (not judged yet). |
| 11 | `timeLeft` – seconds remaining. |
| 12 | `stopMusic` – a ref holding the function that stops the think music. It's a ref (not state) because changing it shouldn't redraw the screen, and it needs to survive between renders. It starts as a do-nothing function. |
| 14 | `maxWager(i)` – a team can wager up to its score, but never less than 0. |
| 15 | `clampWager(i, v)` – forces a typed value into the legal range: converts it to a number (blank becomes 0) and keeps it between 0 and `maxWager(i)`. |

---

## 4. Cleanup when leaving (lines 17–23)

```jsx
useEffect(() => () => { stopMusic.current(); stopSpeaking(); }, []);
```
An effect with an empty list runs its **cleanup** only when the component disappears. So if the host leaves Final Jeopardy while music or speech is playing, both are stopped. (`stopMusic.current` is the stop function stored in the ref.)

## 5. The countdown (lines 25–29)

Same idea as in `ClueModal`: only during the `'clue'` stage, tick `timeLeft` down by 1 each second (not below 0); the cleanup stops the interval when the stage changes.

## 6. Time's-up buzzer (lines 31–33)
When in the clue stage and `timeLeft` reaches 0, play the `timeUp` sound.

---

## 7. Showing the clue (lines 35–42)

```jsx
const showClue = () => {
  playSound('select');
  setWagers(wagers.map((w, i) => clampWager(i, w)));
  setTimeLeft(seconds);
  setStage('clue');
  speakText(finalClue.clue);
  stopMusic.current = playThink(seconds);
};
```
Triggered by the "Reveal clue & start music" button. In order: play a sound; tidy up every wager so nothing illegal slips through; reset the timer; switch to the clue stage; read the clue aloud (if enabled); and start the think music, saving its stop function in the ref so it can be stopped later.

## 8. Revealing the answer (lines 44–48)
`reveal()` stops the music and speech, then moves to the `'reveal'` stage.

## 9. Judging a team (lines 50–53)
```jsx
const judge = (i, ok) => {
  playSound(ok ? 'correct' : 'wrong');
  setResults(results.map((r, idx) => (idx === i ? ok : r)));
};
```
Plays the matching sound and records `true`/`false` for team `i`. Clicking again changes the choice (so a mis-click can be fixed).

## 10. Finishing (lines 55–58)
```jsx
const finish = () =>
  onFinish(teams.map((t, i) => ({ ...t, score: t.score + (results[i] ? wagers[i] : -wagers[i]) })));
```
Builds the final teams list: correct teams **gain** their wager, others **lose** it. This is handed to `App`, which stores it and moves on to the results screen.

---

## 11. What is drawn (lines 60–133)

### 11a. Always visible (lines 62–63)
The "FINAL JEOPARDY!" title and the category name.

### 11b. Stage `'intro'` – entering wagers (lines 65–90)
- A hint line (67): teams with $0 or less can't wager.
- A row for each team (69–84): the team name and score, and a number input for the wager.
  - `max` and `min` limit the input in the browser (76–77).
  - `disabled={maxWager(i) === 0}` (79) locks the box for teams that can't wager.
  - `onChange` (80) stores what's typed; `onBlur` (81) runs when the box loses focus and snaps the value into the legal range with `clampWager`.
- The **Reveal clue & start music** button (86–88) calls `showClue`.

### 11c. Stages `'clue'` and `'reveal'` – the clue (lines 92–107)
`stage !== 'intro'` shows the clue text (94). While specifically in the `'clue'` stage it also shows:
- the timer bar and label (97–100), same as in `ClueModal`,
- the **Reveal answer** button (101–103), calling `reveal`.

### 11d. Stage `'reveal'` – answer and judging (lines 109–131)
- The answer (111).
- A judging row per team (113–125): the team name with its wager, and ✓ / ✗ buttons. The `chosen` CSS class (118, 121) highlights whichever one was clicked, based on `results[i]`.
- **Show final results** (127–129) calls `finish`. It's `disabled` while any team is still `null` (`results.some((r) => r === null)`), so every team must be judged first.
