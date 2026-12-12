# Jeopardy!

A React (Vite) Jeopardy game for in-person play. One person hosts and judges answers; teams play.

## Run it

```
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Hosting on Netlify

`netlify.toml` already has the settings. In Netlify, choose **Add new site → Import an existing project → GitHub** and pick this repo. Netlify reads the build command (`npm run build`) and publish folder (`dist`) from the file. After that, every push to `main` redeploys the site.

## Editing the questions from a Google Sheet (no redeploy)

When `sheetUrl` is set in `game/config.json`, the game loads its questions from a Google Sheet every time the page opens. Edit the sheet, refresh the game, and the new board is there.

**One-time setup**

1. In Google Sheets, choose **File → Import → Upload** and upload `game/sheet-starter.csv`. It contains the current questions, so you start with a working board.
2. Make the sheet readable by the game, using either option:
   - **Share → General access → Anyone with the link → Viewer**, then copy the link. Changes show up almost immediately.
   - Or **File → Share → Publish to web**, then copy that link. Google caches published sheets, so changes can take about 5 minutes to appear.
3. Paste the link into `game/config.json` as `"sheetUrl": "https://docs.google.com/..."` and commit. This is the last time you need to commit for question changes.

**Several games in one sheet (game picker)**

Put each game on its own tab. Then add a tab named exactly **Boards** that lists the games:

| Board | Description |
| --- | --- |
| Disney Plus Kids | Zootopia, Toy Story, Moana… |
| Classic Trivia 1 | Capitals, presidents, science… |

- **Board** must match the tab's name exactly. **Description** is optional and appears under the picker.
- The setup screen shows a **Choose a game** dropdown with these boards, in this order. The first one is the default.
- The browser remembers the last game you picked. A game in progress keeps its board after a refresh.
- To add a game: make a new tab with the usual columns, then add its name to Boards. No commit needed.
- To hide a game, remove its row from Boards. The tab itself can stay.

The picker needs the normal share link ("Anyone with the link can view") in `sheetUrl`, not a "Publish to web" link. Without a Boards tab, the game loads the tab in the link (the `gid=` part picks the tab, or the first tab if there's none).

**Sheet columns** (first row is the header, order and capitalization don't matter)

| Column | Required | Meaning |
| --- | --- | --- |
| Category | yes | Category name. Categories appear on the board in the order they first show up. |
| Clue | yes | The clue shown on screen. |
| Answer | yes | The answer shown to the host. |
| Value | no | Overrides the tier value from `config.json` (e.g. `1200`). |
| Daily Double | no | `TRUE`, `yes` or `x` to make the clue a Daily Double (a checkbox works too). |
| Image | no | Image URL or a file in `public/`. |
| Round | no | `Final` marks the Final Jeopardy row (its Category is the Final category). |

Within a category, list the clues from cheapest to most expensive. Blank rows are skipped. Without a `Final` row, Final Jeopardy is skipped.

If the sheet can't be loaded (bad link, not shared, offline), the setup screen shows a warning and the game falls back to the JSON files below. Leave `sheetUrl` empty (`""`) to always use the JSON files.

A saved game in progress keeps its scores but follows the board in the sheet, so change the sheet between games, not during one.

## Editing the questions: the `game/` folder

```
game/
  config.json          title, tier values, timers, Daily Doubles, sound overrides
  final.json           the Final Jeopardy category / clue / answer
  categories/
    01-science.json    one file = one category (column on the board)
    02-geography.json
    ...
    _template.json     copy this to make a new category (files starting with _ are ignored)
```

Categories appear on the board in filename order (so prefix with `01-`, `02-`, ...).

### Category file

```json
{
  "name": "Science",
  "clues": [
    { "clue": "Tier 1 clue", "answer": "What is ...?" },
    { "clue": "Tier 2 clue", "answer": "What is ...?" },
    { "clue": "Tier 5 clue", "answer": "What is ...?", "dailyDouble": true, "image": "/images/pic.png", "value": 1200 }
  ]
}
```

- The clues are listed in tier order. The first clue gets `values[0]` from `config.json`, the second gets `values[1]`, and so on.
- Optional per clue: `dailyDouble` (true), `image` (a file in `public/`), `value` (overrides the tier value).
- Add as many category files as you like. Six fits best on a screen.

### `config.json`

| key | meaning |
| --- | --- |
| `title` | Title shown on the setup screen |
| `values` | Dollar value for each tier |
| `dailyDoubles` | How many random Daily Doubles to place, used only if no clue has `"dailyDouble": true` |
| `maxTeams`, `defaultTeams` | Team limits and default names |
| `clueSeconds` | Countdown per clue (0 disables it) |
| `finalJeopardy`, `finalSeconds` | Enable Final Jeopardy and set its think time |
| `readCluesAloud` | Default for the text-to-speech toggle |
| `sounds` | Optional file overrides for built-in sounds |

## Sounds

All sounds are built in, synthesized with the Web Audio API, so no audio files are needed:
clue select, Daily Double fanfare, correct ding, wrong buzz, time's-up buzzer, think music, and a winner fanfare.

The think music plays during every clue's countdown (while teams decide on an answer) and during Final Jeopardy. It stops when the answer is revealed or a team gets it right.
The built-in tune is an original loop; the official Jeopardy! theme is copyrighted so it isn't bundled. To use the classic song, put your own copy at `public/sounds/think.mp3` and set `"think": "/sounds/think.mp3"` in `game/config.json`. It loops until the clue ends.

To use your own audio, put files in `public/sounds/` and set them in `game/config.json`:

```json
"sounds": { "correct": "/sounds/correct.mp3", "think": "/sounds/think.mp3" }
```

Sound names: `intro`, `select`, `dailyDouble`, `correct`, `wrong`, `timeUp`, `think`, `fanfare`.
`intro` loops on the team setup screen until you press Start game (if the browser blocks autoplay, it starts on your first click or keypress).
The header has buttons to mute everything and to have clues read aloud with text-to-speech.

## How a game plays

1. Enter team names and start.
2. The highlighted team picks a clue. Everyone can try to answer. Use the ✓ / ✗ buttons next to each team to award or deduct the value. A wrong answer locks that team out of the clue, and a correct answer gives that team control of the board.
3. A Daily Double lets the controlling team wager before the clue is shown.
4. When the board is cleared (or you click **Go to Final**), Final Jeopardy runs: wagers, think music, reveal, judge.
5. Final scores and the winner are shown.

The game state is saved in the browser, so a refresh resumes where you left off. Click a team name to give it control, and use the ±100 buttons to fix scores.
