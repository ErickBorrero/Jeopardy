# Code explained

Companion notes for learning this Jeopardy codebase. This folder mirrors the repo: every file has a markdown file with the same name plus `.md` (for example `src/App.jsx` → `src/App.jsx.md`). Generated or third-party folders (`node_modules`, `dist`) are left out.

Line numbers in the explanations refer to the code as it is now. If you edit a file, the numbers may drift, but the section names will still tell you what to look for.

## Fully explained (read in this order)

1. [`src/main.jsx`](src/main.jsx.md) – where the app starts.
2. [`src/App.jsx`](src/App.jsx.md) – the game's state and the screen switcher.
3. Components in `src/components/`:
   - [`Splash.jsx`](src/components/Splash.jsx.md) – "Click to start" screen
   - [`Setup.jsx`](src/components/Setup.jsx.md) – team setup
   - [`Board.jsx`](src/components/Board.jsx.md) – the clue grid
   - [`Scoreboard.jsx`](src/components/Scoreboard.jsx.md) – team scores (and the `fmt` money helper)
   - [`ClueModal.jsx`](src/components/ClueModal.jsx.md) – the clue popup, timer, wagers, judging
   - [`FinalJeopardy.jsx`](src/components/FinalJeopardy.jsx.md) – the final round
   - [`Results.jsx`](src/components/Results.jsx.md) – winner screen

## Placeholders (short description only, not yet explained line by line)

Everything else: `src/content.js`, `src/sounds.js`, `src/styles.css`, the `game/` files, `public/sounds/`, and the root config files.
