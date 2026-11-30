# `src/components/Setup.jsx` explained

**Role in the project:** The team setup screen. The players type in team names, add or remove teams, and press "Start game." While this screen is showing, the intro music plays.

---

## 1. Imports (lines 1–3)

| Line | Brings in | Why |
| --- | --- | --- |
| 1 | `useEffect`, `useState` | State to remember team names; an effect to start/stop music. |
| 2 | `config`, `categories` from `content.js` | Max team count, default team names and the number of loaded categories. |
| 3 | `playIntro` from `sounds.js` | Starts the looping intro music. |

## 2. The component and its props (line 5)
`Setup({ onStart })` – `onStart` is a function from `App` (`startGame`). It's called with the final list of team names.

## 3. Team names state (lines 6–9)

```jsx
const max = config.maxTeams ?? 6;
const [names, setNames] = useState(() =>
  (config.defaultTeams?.length ? config.defaultTeams : ['Team 1', 'Team 2']).slice(0, max)
);
```
- **Line 6** – the maximum number of teams, from the config (falls back to 6 if not set; `??` means "if missing, use this").
- **Lines 7–9** – `names` is the list of team names currently in the form. It starts from `defaultTeams` in the config, or `Team 1`/`Team 2` if none are set, and is cut to the max with `.slice(0, max)`. Giving `useState` a function means that work happens only once.

## 4. Helper functions that edit the list (lines 11–13)

- **`setName(i, value)` (11)** – builds a new list where team `i` has the new text and all others are unchanged.
- **`addTeam()` (12)** – adds one more entry named "Team N".
- **`removeTeam(i)` (13)** – builds a new list without entry `i` (`filter` keeps everything except that index).

They always create new lists rather than editing the old one, which is how React notices a change.

## 5. Intro music (lines 15–16)

```jsx
useEffect(() => playIntro(), []);
```
`playIntro()` starts the looping music and **returns a function that stops it**. Returning that from `useEffect` means React calls it when the screen goes away, so the music stops when you press Start game. The empty `[]` means "only do this once, when the screen first appears."

## 6. Submitting the form (lines 18–21)

```jsx
const start = (e) => {
  e.preventDefault();
  onStart(names.map((n, i) => n.trim() || `Team ${i + 1}`));
};
```
- `e.preventDefault()` stops the browser's default form behavior (reloading the page).
- Each name is trimmed of extra spaces; if a name was left empty it becomes "Team N". The cleaned list is passed to `App`.

## 7. What is drawn (lines 23–56)

The whole screen is a `<form>` (line 24), so pressing Enter in a text box also starts the game.

- **Title and subtitle (25–28)** – the game title, and a line saying how many category files were loaded (`categories.length`).
- **"Who is playing?" heading (29)**.
- **Team rows (30–44)** – `names.map(...)` creates one row per team:
  - an `<input>` (32–37) showing the name; `maxLength={24}` limits length, `onChange` updates the list as you type;
  - a remove "✕" button (38–42), shown only when more than one team exists (`names.length > 1`) so you can't remove everybody.
  - `key={i}` helps React track the rows.
- **Buttons row (45–54)**:
  - "+ Add team" (46–50) only appears while `names.length < max`.
  - "Start game" (51–53) is `type="submit"`, which triggers the form's submit handler above.
