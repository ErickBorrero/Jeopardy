# `src/components/ClueModal.jsx` explained

**Role in the project:** The popup that appears when a clue is picked on the board. It handles everything that happens during one clue:
- (Daily Doubles only) asking the team for a wager,
- showing the clue text, the countdown timer and the "think" music,
- letting the host mark each team ✓ (correct) or ✗ (incorrect),
- revealing the answer and returning to the board.

`App` creates a **new** `ClueModal` for every clue (via a `key`), so all the state below starts fresh each time.

### Two "stages"
The popup is always in one of two stages, stored in `stage`:
- `'wager'` – the Daily Double wager screen (lines 78–106).
- `'clue'` – the normal clue screen (lines 107–158).

Regular clues start at `'clue'`; Daily Doubles start at `'wager'` and move to `'clue'` after the wager is locked in.

---

## 1. Imports (lines 1–4)

| Line | Brings in | Why |
| --- | --- | --- |
| 1 | `useEffect`, `useState` | Remembered data and side effects (timer, music, speech). |
| 2 | `config` from `content.js` | Reads `clueSeconds` (the timer length). |
| 3 | `playSound`, `playThink`, `speakText`, `stopSpeaking` from `sounds.js` | Sound effects, waiting music, and read-aloud. |
| 4 | `fmt` from `Scoreboard.jsx` | Formats numbers as money (`$400`). |

## 2. Props (line 6)
```jsx
ClueModal({ category, clue, isDouble, teams, active, maxBoardValue, onScore, onClose })
```
| Prop | Meaning |
| --- | --- |
| `category` | The category object (used to show its name). |
| `clue` | The clue: `clue`, `answer`, `value`, optional `image`. |
| `isDouble` | `true` if this is a Daily Double. |
| `teams` | All teams (name and score). |
| `active` | Index of the team in control (the one who wagers on a Daily Double). |
| `maxBoardValue` | Highest value on the board; the Daily Double wager limit is the team's score or this, whichever is higher. |
| `onScore(i, amount)` | Adds/subtracts points for team `i` (from `App`). |
| `onClose(winner)` | Closes the popup, telling `App` which team (if any) won. |

---

## 3. State: what the popup remembers (lines 7–14)

| Line | Variable | Meaning |
| --- | --- | --- |
| 7 | `seconds` | Timer length from the config. `?? 0` means no timer if it isn't set. |
| 8 | `stage` | `'wager'` for Daily Doubles, otherwise `'clue'`. |
| 9 | `wager` | The wager amount. It starts at the clue's value, but no more than the team's score (and at least 5), as a sensible default. |
| 10 | `revealed` | Whether the answer is showing. |
| 11 | `attempted` | List of team indexes that already answered wrong (so they get locked out of this clue). |
| 12 | `winner` | Index of the team that got it right, or `null`. |
| 13 | `locked` | `true` once the clue is finished (someone was right, everyone was wrong, or it's a Daily Double that was answered). Hides the ✓/✗ buttons. |
| 14 | `timeLeft` | Seconds remaining on the countdown. |

## 4. Values calculated every time (lines 16–18)

- **Line 16 – `maxWager`** – the highest allowed Daily Double wager: the team's score or the board's top value, whichever is greater (the real Jeopardy rule).
- **Line 17 – `value`** – the points at stake: the wager for a Daily Double, otherwise the clue's printed value.
- **Line 18 – `running`** – `true` only while the countdown should be active: we're on the clue stage, the answer isn't revealed, the clue isn't locked, and a timer is configured. Several effects below depend on this one flag.

---

## 5. Reading the clue aloud (lines 20–23)

```jsx
useEffect(() => {
  if (stage === 'clue') speakText(clue.clue);
  return stopSpeaking;
}, [stage, clue.clue]);
```
Once the clue is on screen, `speakText` reads it out (it only does something if the "Reading clues" option is on). The returned `stopSpeaking` is the cleanup: it cuts off speech when the popup closes or the stage changes. For a Daily Double the clue isn't read during the wager stage because of the `if`.

## 6. The countdown (lines 25–29)

```jsx
useEffect(() => {
  if (!running) return undefined;
  const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
  return () => clearInterval(id);
}, [running]);
```
- If the clock shouldn't be running, do nothing.
- Otherwise start an interval that drops `timeLeft` by 1 every second (never below 0).
- The cleanup stops the interval whenever `running` flips to `false` (answer revealed, locked) or the popup closes, so the clock freezes at that point.

## 7. "Think" music (lines 31–36)

```jsx
useEffect(() => {
  if (!running) return undefined;
  return playThink(seconds);
}, [running]);
```
While `running` is `true`, the waiting music plays. `playThink` returns a function that stops it, and returning it means the music automatically stops when `running` becomes `false` (answer revealed, everyone answered, etc.) or the popup closes. The `eslint-disable` comment on line 35 just tells the code checker "I know `seconds` isn't in the dependency list; it never changes, so this is intentional."

## 8. Time's up buzzer (lines 38–40)

```jsx
useEffect(() => {
  if (running && timeLeft === 0) playSound('timeUp');
}, [timeLeft, running]);
```
Each time `timeLeft` changes, check whether it hit 0 while the clock was active; if so, play the buzzer.

---

## 9. Marking a team correct (lines 42–48)

```jsx
const correct = (i) => {
  onScore(i, value);
  playSound('correct');
  setWinner(i);
  setRevealed(true);
  setLocked(true);
};
```
Called by a ✓ button. In order: award the points to team `i`; play the "correct" sound; remember `i` as the winner (so they get control of the board when closing); show the answer; and lock the clue so no more judging happens.

## 10. Marking a team incorrect (lines 50–59)

```jsx
const wrong = (i) => {
  onScore(i, -value);
  playSound('wrong');
  const next = [...attempted, i];
  setAttempted(next);
  if (isDouble || next.length === teams.length) {
    setRevealed(true);
    setLocked(true);
  }
};
```
- Takes the points **away** from team `i` and plays the "wrong" sound.
- Adds team `i` to `attempted` so their buttons become disabled (see section 15d).
- If it was a Daily Double (only one team may answer) or *every* team has now been wrong, the answer is revealed and the clue locks. Otherwise the other teams may still try, and the music keeps playing.

## 11. Locking in a Daily Double wager (lines 61–66)

```jsx
const lockWager = () => {
  const w = Math.max(5, Math.min(maxWager, Number(wager) || 5));
  setWager(w);
  playSound('select');
  setStage('clue');
};
```
- The text typed in the box is turned into a number (`Number(wager)`); if it's blank or invalid it becomes 5 (`|| 5`).
- `Math.min(maxWager, …)` caps it at the max; `Math.max(5, …)` makes sure it's at least 5.
- Saves the cleaned value, plays a sound, and switches to the clue stage (which starts the timer and music).

## 12. Which teams can answer (line 68)

```jsx
const eligible = isDouble ? [active] : teams.map((_, i) => i);
```
On a Daily Double only the team in control answers, so the list is just `[active]`. On a normal clue it's every team (`[0, 1, 2, …]`). The judging buttons are drawn from this list.

---

## 13. The frame and header (lines 70–76)

- `overlay` (71) – the dark full-screen backdrop.
- `modal` (72) – the popup box.
- **Header (73–76)** – shows the category name on the left. On the right it shows the money: if it's a Daily Double on the clue stage it shows `Wager $X`; otherwise the clue's value.

## 14. Stage 1 – the Daily Double wager screen (lines 78–106)

Shown when `stage === 'wager'`.

| Lines | What it draws |
| --- | --- |
| 80 | The "DAILY DOUBLE!" banner. |
| 81–87 | A prompt naming the team in control, plus a hint of the allowed range (5 to `maxWager`) and their current score. |
| 88–97 | A number `<input>` bound to `wager` (typing updates it via `onChange`). Pressing **Enter** calls `lockWager` (line 95). `autoFocus` puts the cursor in the box immediately. |
| 98–105 | Two buttons: **Lock in wager** (calls `lockWager`) and **True Daily Double** (sets the wager to the maximum with one click). |

## 15. Stage 2 – the clue screen (lines 107–158)

Shown for every other case. It's built from several parts:

### 15a. Clue image and text (lines 109–110)
`clue.image && <img ...>` only draws an image if the clue has one (`&&` skips it otherwise). Then the clue text itself is shown.

### 15b. The timer bar (lines 112–117)
Only shown if a timer exists and the answer isn't revealed yet. The bar's width is `timeLeft / seconds` as a percentage, so it shrinks as time runs out. The `low` CSS class is added at 5 seconds or fewer (typically to turn it red). The label shows the seconds, or "TIME'S UP!" at zero.

### 15c. The answer (line 119)
Shown only after `revealed` is `true`.

### 15d. Judging buttons (lines 121–145)
Shown until the clue is `locked`. For each team in `eligible`:
- the team's name (125),
- a **✓** button calling `correct(i)` (126–133),
- a **✗** button calling `wrong(i)` (134–141).

Both are `disabled` if that team is in `attempted` (already answered wrong), which is how a wrong answer locks a team out. The `aria-label`s describe each button for screen readers since they only contain a symbol.

### 15e. Bottom buttons (lines 147–156)
- **Reveal answer** (148–152) – only shown while the answer is hidden; sets `revealed` to `true`, which also stops the clock and music (because `running` becomes false).
- **Back to board / Skip** (153–155) – always shown. Calls `onClose(winner)` so `App` marks the clue used and (if someone won) gives that team control. The label says "Back to board" once the clue is finished, or "Skip" if nobody has answered yet.
