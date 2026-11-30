# `src/App.jsx` explained

**Role in the project:** `App` is the "brain" and the top-level screen switcher of the game. It holds the game's main data (teams, scores, which clues are used, which phase we're in) and decides which screen to show. The screens themselves (`Splash`, `Setup`, `Board`, `ClueModal`, `FinalJeopardy`, `Results`, `Scoreboard`) live in `src/components/`; `App` passes them data and functions as **props**.

### The shape of the game data
Most of the file revolves around one object called `game`. While a game is running it looks like this:

```js
{
  phase: 'board',            // 'board' | 'final' | 'over'
  teams: [{ name, score }],  // one entry per team
  active: 0,                 // index of the team that currently controls the board
  used: { '0-1': true },     // clues already played, keyed "categoryIndex-rowIndex"
  doubles: ['2-3']           // which clues are Daily Doubles, same key format
}
```

When `game` is `null`, no game has started yet.

---

## 1. Imports (lines 1–10)

| Lines | What it brings in | Why |
| --- | --- | --- |
| 1 | `useEffect`, `useState` from React | `useState` stores data that changes; `useEffect` runs "side effects" (like saving to the browser). |
| 2 | `categories`, `config`, `hasFinal`, `pickDailyDoubles` from `content.js` | The game content loaded from the `game/` folder, and a helper that randomly picks Daily Doubles. |
| 3 | `isMuted`, `isSpeaking`, `playSound`, `setMuted`, `setSpeaking` from `sounds.js` | Sound and read-aloud controls. |
| 4–10 | The seven screen components | These are the pieces `App` chooses between and displays. |

---

## 2. Saving and loading a game (lines 12–21)

```jsx
const SAVE_KEY = 'jeopardy-save-v1';

function loadSaved() { ... }
```

- **Line 12** – `SAVE_KEY` is the name under which the game is stored in the browser's `localStorage` (a small storage area that survives page reloads). The `-v1` lets you change the format later without clashing with old saves.
- **Lines 14–21** – `loadSaved()` reads that storage and returns the saved game, or `null` if there isn't a usable one.
  - Line 16 reads the text and converts it back into an object with `JSON.parse`.
  - Line 17 only accepts it if it has at least one team (`saved?.teams?.length`); otherwise it returns `null`.
  - Lines 18–20: the `try/catch` means if the stored text is corrupted and parsing throws an error, the game just starts fresh instead of crashing.

---

## 3. The `App` component and its state (lines 23–28)

```jsx
const [game, setGame] = useState(loadSaved);
const [entered, setEntered] = useState(Boolean(game));
const [selected, setSelected] = useState(null);
const [muted, setMutedState] = useState(isMuted());
const [speak, setSpeakState] = useState(isSpeaking());
```

Each `useState` creates a piece of remembered data plus a function to change it. Changing it makes React redraw the screen.

| Line | Variable | Meaning |
| --- | --- | --- |
| 24 | `game` | The whole game object described above. Passing the function `loadSaved` (not calling it) means it only runs once, on first load – so a saved game is resumed automatically. |
| 25 | `entered` | Whether the player has clicked past the "Click to start" splash screen. It begins `true` if a saved game was loaded, so resuming skips the splash. |
| 26 | `selected` | The clue currently open in the popup, as `{ c, r }` (category column, row). `null` means no popup. |
| 27 | `muted` | Whether sound is off. It's a React copy of the value stored in `sounds.js` so the button label updates. |
| 28 | `speak` | Whether clues are read aloud. Same idea as `muted`. |

---

## 4. Auto-saving (lines 30–33)

```jsx
useEffect(() => {
  if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  else localStorage.removeItem(SAVE_KEY);
}, [game]);
```

An effect that runs every time `game` changes (that's what `[game]` at the end means). If there is a game, it's saved as text; if `game` is `null` (a new game was started or the game was abandoned), the save is deleted. This is how a refresh doesn't lose your scores.

---

## 5. Starting and abandoning a game (lines 35–49)

- **`startGame(names)` (lines 35–42)** – called by the setup screen with the team names. It creates a fresh `game` object: phase `board`, every team at score 0, the first team in control, no clues used, and Daily Doubles chosen by `pickDailyDoubles()`.
- **`newGame()` (lines 44–49)** – resets everything back to the setup screen.
  - Line 45: it only goes ahead if there's no game, or the game is already over, or the user confirms the popup (`window.confirm`). This prevents accidentally wiping a game in progress.
  - Lines 46–47: closes any open clue and sets `game` to `null`, which makes the setup screen appear again.

---

## 6. Changing a team's score (lines 51–52)

```jsx
const adjust = (i, delta) =>
  setGame((g) => ({ ...g, teams: g.teams.map((t, idx) => (idx === i ? { ...t, score: t.score + delta } : t)) }));
```

Adds `delta` (positive or negative) to team number `i`. It copies the game, copies the teams list, and only changes the matching team. React state must be replaced, not edited in place, which is why it uses the `...` spread copies. Using the `(g) => ...` form guarantees it works on the latest game even if two updates happen quickly. This function is used by the scoreboard's ±100 buttons and by the clue popup when a team is right or wrong.

---

## 7. Picking a clue (lines 54–58)

```jsx
const pickClue = (c, r) => {
  const isDouble = game.doubles.includes(`${c}-${r}`);
  playSound(isDouble ? 'dailyDouble' : 'select');
  setSelected({ c, r });
};
```

Called when someone clicks a dollar amount on the board. It checks whether that cell is a Daily Double, plays the matching sound, and stores the choice in `selected`, which causes the popup to appear (see section 12g).

---

## 8. Closing a clue (lines 60–72)

`closeClue(winner)` runs when the popup is closed. `winner` is the index of the team that got it right, or `null`.

| Lines | What happens |
| --- | --- |
| 61 | Builds the clue's key, like `"2-3"`. |
| 62 | Makes a new `used` object with that clue marked as played. |
| 63 | Counts the total number of clues across all categories. |
| 64 | `finished` is `true` when the number of used clues reaches that total. |
| 65 | Clears `selected` so the popup disappears. |
| 66–71 | Saves the new game state: the updated `used`; `active` becomes the winner if there was one (the `??` means "otherwise keep the current team"); and if the board is finished the phase moves on to `'final'` (when a Final Jeopardy exists) or `'over'`. |

---

## 9. Ending the board early (lines 74–78)

`endBoard()` asks for confirmation (the wording changes depending on whether Final Jeopardy exists), then jumps straight to `'final'` or `'over'`. It's wired to the "Go to Final" / "End game" button in the header.

---

## 10. Sound and speech toggles (lines 80–87)

```jsx
const toggleMute = () => {
  setMuted(!muted);        // tell the sound engine (and save the choice)
  setMutedState(!muted);   // update the button on screen
};
```

Each toggle does two things: updates the real setting in `sounds.js`, and updates the React copy so the button text redraws. `toggleSpeak` is identical but for read-aloud.

---

## 11. Values worked out on each render (lines 89–90)

- **Line 89** – `clue` is the actual clue object for the open popup (`categories[selected.c].clues[selected.r]`), or `null` if nothing is selected. The `selected && ...` prevents an error when nothing is selected.
- **Line 90** – `maxBoardValue` is the highest dollar value on the board. The Daily Double popup uses it as the maximum possible wager.

---

## 12. What gets drawn (lines 92–154)

Everything in the `return (...)` is JSX – what the screen looks like.

### 12a. The top bar (lines 94–114)
A header with the game title and buttons:
- **Sound on/off** (97–99) – label depends on `muted`. `aria-pressed` tells screen readers it's a toggle.
- **Reading clues / Not reading clues** (100–102).
- **Go to Final / End game** (103–107) – only shown during the board phase (`game?.phase === 'board'`). The `?.` is safe if `game` is `null`.
- **New game** (108–112) – only shown if there's a game.

### 12b. Splash screen (line 116)
`{!game && !entered && <Splash ... />}` – shows only when there's no game and the player hasn't clicked in yet. Clicking calls `setEntered(true)`.

### 12c. Team setup screen (line 118)
`{!game && entered && <Setup onStart={startGame} />}` – after the splash, and until a game starts. When teams are submitted, `startGame` creates the game and this screen disappears.

### 12d. The main board (lines 120–130)
Shown when `game.phase === 'board'`:
- `Board` gets the `used` clues and `pickClue` so it can grey out played cells and report clicks.
- `Scoreboard` gets the teams, who's active, a function to give a team control (`onSelect` sets `active`), and `adjust` for manual score fixes.

### 12e. Final Jeopardy (lines 132–137)
Shown when `phase === 'final'`. `onFinish` receives the teams with their final scores and moves the game to the `'over'` phase.

### 12f. Results (line 139)
Shown when `phase === 'over'`. "New game" calls `newGame`.

### 12g. The clue popup (lines 141–153)
Shown only on the board phase when something is selected. Props passed:
- `key={`${selected.c}-${selected.r}`}` – a unique key per clue, so React builds a brand-new popup (with fresh timer and state) each time a different clue is opened.
- `category`, `clue` – what to display.
- `isDouble` – whether to show the wager screen first.
- `teams`, `active` – who can answer and who's wagering.
- `maxBoardValue` – the wager cap.
- `onScore={adjust}` – lets the popup add or subtract points.
- `onClose={closeClue}` – called when the popup finishes.

---

## Quick summary of the flow

Splash → Setup (`startGame`) → Board (`pickClue` → ClueModal → `closeClue`, repeat) → Final Jeopardy → Results → New game (back to Setup). Throughout, every change to `game` is auto-saved to the browser.
