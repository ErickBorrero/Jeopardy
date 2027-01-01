# Jeopardy!

Pick a category, buzz in, answer in the form of a question. Daily Doubles and Final Jeopardy included, with wagers and answers on the phones.

**Open it:** `/?game=jeopardy`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=jeopardy&play=phone`, or **▶ Play on this phone** on the home screen. The whole board solo: type each answer (capitals, accents and small typos don't matter), with the Daily Double and Final Jeopardy. When the game is too strict, “I was right” fixes it. With a **Boards** tab in the Google Sheet you pick the board first. The screen is `Solo.jsx`; checking answers is in `shared/match.js`.

## How a game plays

1. Enter team names and start.
2. The highlighted team picks a clue. Everyone can try to answer. Use the ✓ / ✗ buttons next to each team to award or deduct the value. A wrong answer locks that team out of the clue, and a correct answer gives that team control of the board.
3. A Daily Double lets the controlling team wager before the clue is shown.
4. When the board is cleared (or you click **Go to Final**), Final Jeopardy runs: wagers, think music, reveal, judge.
5. Final scores and the winner are shown.

The game state is saved in the browser, so a refresh resumes where you left off. Click a team name to give it control, and use the ±100 buttons to fix scores.

**Players or teams:** on the setup screen, **👤 Everyone for themselves** makes each phone (or typed name) its own team, up to
`maxTeams` (12) in `config.json`. **👥 Teams**: name the teams, and choose how they play. The next game starts with the same teams.

- **📱 Everyone's own phone:** put each phone on a team (tap → Team, or 🔀 Shuffle); phones left off a team pick one on their phone. Anyone on a
  team's phones can buzz in, wager and answer for it.
- **🔔 One phone per team:** only one phone for each team scans the QR code, and it's the whole team's buzzer, also for wagers and the Final's answer.
  It doesn't ask for a name, only which team it's for. The QR code screen shows which team still needs a phone, and says when they're all in. The
  browser remembers this choice, for the regular and the kids' version apart.

**The kids' version:** the **🧒 Kids** button at the top of the setup screen. Everything works the same, for the host too, but the questions are easy
ones about animals, superheroes, school and so on, and there's more time: 30 seconds for a clue and 60 for the Final (`kids` in `config.json`).

- There are 48 categories, and every game gets six of them. Once they've all been played, the ones from longest ago come back first.
  **🔀 Different categories** swaps them for six others before the game starts.
- Kids make up their own teams, and start with **🔔 One phone per team**. The other ways to play are still there.
- For kids who can't read yet, **🤐 Not reading clues** at the top makes the TV read the clues out loud.
- It's on a phone without a TV as well (**Questions: Kids**), with a best score of its own.
- The browser remembers which version was played last.

**Host remote:** in the 📱 Buzzers panel, open "Host remote" and scan it with the host's phone. It shows the answer to the clue
on the TV (without revealing it), the Final Jeopardy answer, and the board. From it you can pick clues, open buzzing, mark ✓ / ✗,
enter a Daily Double wager, show the answer on the TV and go back to the board. Only the host should scan that one.

## Questions from the Google Sheet

Jeopardy reads the sheet set in `shared/config.json`. `sheet-starter.csv` has the built-in questions in the right format.

### Several boards (board picker)

Put each board on its own tab. Then add a tab named exactly **Boards** that lists the boards:

| Board | Description | Set |
| --- | --- | --- |
| Disney Plus Kids | Zootopia, Toy Story, Moana… | Kids |
| Classic Trivia 1 | Capitals, presidents, science… | |

- **Board** must match the tab's name exactly. **Description** is optional and appears under the picker.
- **Set** is optional too: with `Kids`, the board can also be picked in the kids' version. The regular version has all of them.
- The setup screen shows a **Choose a game** dropdown with these boards, in this order. The first one is the default.
- The browser remembers the last board you picked. A game in progress keeps its board after a refresh.
- To add a board: make a new tab with the usual columns, then add its name to Boards. No commit needed.
- To hide a board, remove its row from Boards. The tab itself can stay.

The picker needs the normal share link ("Anyone with the link can view") in `sheetUrl` (`shared/config.json`), not a "Publish to web" link. Without a Boards tab, the game loads the tab in the link (the `gid=` part picks the tab, or the first tab if there's none).

### The kids' categories

They're all in one tab, named exactly **Kids Mix**, and the game makes a new mix of six every time. `sheet-starter-kids.csv` has the built-in ones in the
right format. Add as many categories as you like, each with five clues, and as many rows with `Final` in the Round column: a game takes one of them.
Without this tab (or with six categories or fewer in it) the built-in ones are used.

### Sheet columns

(First row is the header, order and capitalization don't matter.)

| Column | Required | Meaning |
| --- | --- | --- |
| Category | yes | Category name. Categories appear on the board in the order they first show up. |
| Clue | yes | The clue shown on screen. |
| Answer | yes | The answer shown to the host. |
| Value | no | Overrides the tier value from `config.json` (e.g. `1200`). |
| Daily Double | no | `TRUE`, `yes` or `x` to make the clue a Daily Double (a checkbox works too). |
| Image | no | Image URL or a file in `public/`. |
| Round | no | `Final` marks the Final Jeopardy row (its Category is the Final category). |
| Category (Spanish), Clue (Spanish), Answer (Spanish) | no | The same in Spanish, only for players whose phone is in Spanish (🌐). An empty cell shows the English. |

Within a category, list the clues from cheapest to most expensive. Blank rows are skipped. Without a `Final` row, Final Jeopardy is skipped.

If the sheet can't be loaded (bad link, not shared, offline), the setup screen shows a warning and the game falls back to the JSON files in this folder.

A saved game in progress keeps its scores but follows the board in the sheet, so change the sheet between games, not during one.

## Questions from this folder

Used when there's no sheet, or it can't be loaded.

```
config.json          title, tier values, timers, Daily Doubles, sound overrides
final.json           the Final Jeopardy category / clue / answer
kids.json            all the categories and Finals of the kids' version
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
| `maxTeams`, `defaultTeams` | Most players/teams in a game (12) and the default team names |
| `clueSeconds` | Countdown per clue (0 disables it) |
| `finalJeopardy`, `finalSeconds` | Enable Final Jeopardy and set its think time |
| `kids` | Settings that are different in the kids' version: its own `clueSeconds` and `finalSeconds` |
| `readCluesAloud` | Default for the text-to-speech toggle |
| `sounds` | Files for Jeopardy's sounds |

## Sounds

Every sound has a built-in version (synthesized, no file needed). The files in use now are in `public/sounds/jeopardy/`.

- In `config.json` here: `intro` (loops on the setup screen until you press Start game), `select`, `dailyDouble`, `correct`, `wrong`, `timeUp`, `think` (loops during a clue's countdown and Final Jeopardy).
- In `shared/config.json`, because other games use them too: `fanfare` (the winner cheer), `pop` (the winner fireworks), `buzz` (a phone buzzes in). Change them there.

If the browser blocks autoplay, the intro starts on your first click or keypress. The header has buttons to mute everything and to have clues read aloud with text-to-speech.

## Files in this folder

| File | What it is |
| --- | --- |
| `JeopardyApp.jsx` | the TV: the game itself, from setup to results |
| `Splash`, `Setup`, `Board`, `Scoreboard`, `ClueModal`, `FinalJeopardy`, `Results` (`.jsx`) | the TV screens, one file each |
| `Remote.jsx` | the host remote (the host's phone) |
| `content.js` | loads the questions from the sheet or this folder |
| `sounds.js` | built-in sounds and playing your own files |
| `jeopardy.css` | styles only Jeopardy uses |
| `config.json` | settings and sounds |
| `categories/`, `final.json` | the built-in questions |
| `kids.json` | the built-in questions of the kids' version |
| `sheet-starter.csv`, `sheet-starter-kids.csv` | the built-in content, ready to import into the Google Sheet (the kids' go in the **Kids Mix** tab) |

Sound files go in `public/sounds/jeopardy/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.

The buzzer and the wager / Final Jeopardy screens on players' phones are in `shared/phones/PhoneEntry.jsx`, because Family Feud uses the same buzzer.
