# Jeopardy!

A React (Vite) family game night site for in-person play: **Jeopardy!**, **Family Feud**, **Who Wants to Be a Millionaire**, **Chain Reaction** and **Wavelength**. One person hosts; teams play.

The first screen is a game menu. Each game also has its own address: `/?game=jeopardy`, `/?game=feud`, `/?game=millionaire`, `/?game=chain` and `/?game=wavelength`.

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
| `maxTeams`, `defaultTeams` | Most players/teams in a game (12) and the default team names |
| `clueSeconds` | Countdown per clue (0 disables it) |
| `finalJeopardy`, `finalSeconds` | Enable Final Jeopardy and set its think time |
| `readCluesAloud` | Default for the text-to-speech toggle |
| `sounds` | Optional file overrides for built-in sounds |

## Sounds

All sounds are built in, synthesized with the Web Audio API, so no audio files are needed:
clue select, Daily Double fanfare, correct ding, wrong buzz, time's-up buzzer, think music, and a winner fanfare.

The think music plays during every clue's countdown (while teams decide on an answer) and during Final Jeopardy. It stops when the answer is revealed or a team gets it right.
The built-in tune is an original loop; the official Jeopardy! theme is copyrighted so it isn't bundled. To use the classic song, put your own copy at `public/sounds/jeopardy/think.mp3` and set `"think": "/sounds/jeopardy/think.mp3"` in `game/config.json`. It loops until the clue ends.

To use your own audio, put files in `public/sounds/jeopardy/` and set them in `game/config.json`:

```json
"sounds": { "correct": "/sounds/jeopardy/correct.mp3", "think": "/sounds/jeopardy/think.mp3" }
```

Sound names: `intro`, `select`, `dailyDouble`, `correct`, `wrong`, `timeUp`, `think`, `fanfare`, `buzz` (a phone buzzes in), `pop` (the winner fireworks).
`intro` loops on the team setup screen until you press Start game (if the browser blocks autoplay, it starts on your first click or keypress).
The header has buttons to mute everything and to have clues read aloud with text-to-speech.

## How a game plays

1. Enter team names and start.
2. The highlighted team picks a clue. Everyone can try to answer. Use the ✓ / ✗ buttons next to each team to award or deduct the value. A wrong answer locks that team out of the clue, and a correct answer gives that team control of the board.
3. A Daily Double lets the controlling team wager before the clue is shown.
4. When the board is cleared (or you click **Go to Final**), Final Jeopardy runs: wagers, think music, reveal, judge.
5. Final scores and the winner are shown.

The game state is saved in the browser, so a refresh resumes where you left off. Click a team name to give it control, and use the ±100 buttons to fix scores.

**Players or teams:** on the setup screen, **👤 Everyone for themselves** makes each phone (or typed name) its own team, up to
`maxTeams` (12) in `game/config.json`. **👥 Teams**: name the teams and put each phone on one (tap → Team, or 🔀 Shuffle);
phones left off a team pick one on their phone. Anyone on a team's phones can buzz in, wager and answer for it.

**Host remote:** in the 📱 Buzzers panel, open "Host remote" and scan it with the host's phone. It shows the answer to the clue
on the TV (without revealing it), the Final Jeopardy answer, and the board. From it you can pick clues, open buzzing, mark ✓ / ✗,
enter a Daily Double wager, show the answer on the TV and go back to the board. Only the host should scan that one.

## Family Feud

Everything for Family Feud is in `src/feud/` (screens and rules) and `game/feud/` (settings and questions).
It shares the phone buzzers, sound on/off and celebration with Jeopardy.
**Face-off:** each round starts with the question hidden. The TV shows who's facing off (each team takes turns through
its phones; pick someone else, or "Anyone on the team", from the menu under the team). When they're up front, press
**Space** (or ▶ on the host remote): the question appears and buzzing opens at the same moment. Only the two face-off
players' phones can buzz.

Once phones have joined, the setup screen lets you put each one on a team (or 🔀 Shuffle); phones left off pick their team on the phone.

**How a game plays**
1. **Face-off:** one player from each team. Press Space (or 🔔 on the host remote) to open buzzing; the first phone to buzz answers.
   Reveal the answer if it's on the board (click it or press 1–8), or X if not. Then pick which team plays (← / →).
2. **Playing:** the team guesses. Reveal the answers they get; X the ones they miss. Clear the board to win the points.
3. **Steal:** after 3 strikes the other team gets one guess. Click their answer to steal everything, or X to give the points to the playing team.
4. Rounds 4 and 5 are double and triple points (`multipliers` in `game/feud/config.json`). First team to the target score (300 by default) wins.
5. **Fast Money (optional):** two players from the winning team, 5 questions each against the clock. Type what they say, then reveal
   each answer and click the matching survey answer. 200 points between them wins. Player 2 gets a "Duplicate" buzzer if they repeat an answer.

Host keys: `1–8` reveal · `X` strike · `Space` open buzzing · `←` `→` pick the team that plays · `Enter` next round · `U` undo.
Mistakes are fine: ↩ Undo steps back one action at a time, and the −10 / +10 buttons fix scores.

**Host remote:** in the 📱 Phones panel, open "Host remote" and scan it with the host's phone. It shows every answer with its points and
has buttons for reveal, strike, buzzing and next round, so you can run the game from the couch. Only the host should scan that one.

**Questions:** 45 rounds and 25 Fast Money questions are built in (`game/feud/questions.json`). The point values are made-up estimates, not real survey results.
Played questions are remembered on that computer, so the next game picks new ones first.
To use your own, add a tab named **Feud** to the same Google Sheet as Jeopardy. Import `game/feud/sheet-starter.csv` into it to start with the built-in questions. Columns:

| Question | Round | Answer 1 | Points 1 | Answer 2 | Points 2 | … | Answer 8 | Points 8 |
|---|---|---|---|---|---|---|---|---|

Leave **Round** blank for a normal round, or write `Fast Money` for a Fast Money question. When the sheet has a Feud tab, it's used instead of the built-in questions.

**Sounds:** all built in. To use your own files, put them in `public/sounds/feud/` and list them in `game/feud/config.json`, for example
`"sounds": { "ding": "/sounds/feud/feud-ding.mp3", "strike": "/sounds/feud/feud-strike.mp3" }`.
Sound names: `intro` (loops on the setup screen), `roundMusic` (quiet background music during each round; empty uses the intro song, `"off"` turns it off; `roundMusicVolume` sets how loud, 0–1, default 0.2), `buzz` (a phone buzzes in during the face-off; without it, Jeopardy's buzz sound is used), `ding` (answer revealed), `strike` (the big X), `roundWin`, `youSaid` (a Fast Money answer is shown, before its points), `duplicate` (Fast Money "Duplicate!" button), `tick` (last 5 seconds of Fast Money), `timeUp`, `fanfare`.

## Who Wants to Be a Millionaire

Everything for Millionaire is in `src/millionaire/` (screens, rules, phone and host-remote pages) and `game/millionaire/` (settings and questions).
It shares the phones, sound on/off and celebration with the other games. Players are people (or teams); each phone that joins with a name becomes a player.

**How a game plays**
1. **Who's next?** Start a **Fastest Finger First** round (Space): everyone taps 4 answers into the right order on their phone, and the
   fastest correct order takes the hot seat. Or just click a player to put them in the hot seat (no phones needed).
2. **The hot seat:** the contestant taps their answer on their phone and presses **Final answer** (or you pick it: A–D or click it,
   then Enter). Nothing is revealed until you press Reveal (Enter, or the host remote), so take your time. Enter again for the next question.
   Lifelines and walking away are only on the TV and the host remote, not the contestant's phone.
   Miss and they drop to the last safe haven. They can walk away with what they've banked any time before a final answer.
3. **Lifelines**, once each per turn: **50:50** (F), **Ask the Audience** (V: everyone else votes on their phone, V again shows the chart;
   with no votes a pretend studio audience answers: usually right, and when it's wrong the vote is split, never one-sided), **Phone a Friend** (P: a 30-second clock while they ask someone in the room;
   no one to ask? I calls the 🤖 AI friend, who's usually right, more so on easy questions, and never sure when it's wrong).
4. When a turn ends, their winnings go on their total and it's the next player's turn. 🏁 End the game shows the leaderboard.

**Teams:** on the setup screen, pick **👥 Teams**, name the teams, and put each phone on a team (tap → Team, or
🔀 Shuffle). Phones left off a team pick one on their phone when the game starts. When a team is in the hot seat, anyone
on that team's phones can pick and lock in the answer. In Fastest Finger the team's fastest correct phone counts, and in
Ask the Audience every phone on the other teams gets a vote.

**Options on the setup screen:** the **Classic** ladder (15 questions, $100 to $1,000,000, safe at $1,000 and $32,000) or **Quick**
(10 questions, safe at $5,000 and $50,000), and **Regular** or **Kid-friendly** questions.

**Testing the end screens:** `/?game=millionaire&demo=winner` jumps to the end-of-game leaderboard and celebration, and
`/?game=millionaire&demo=million` opens the $1,000,000 question with the right answer locked in (press Enter to reveal).
Demo games are never saved, so they don't touch a real game in progress.

Host keys: `A–D` pick · `Enter` final answer → reveal → next · `F` 50:50 · `V` audience · `P` phone a friend · `W` walk away · `Space` Fastest Finger · `U` undo.

**Host remote:** in the 📱 Phones panel, open "Host remote" and scan it with the host's phone (`/?room=CODE&host=millionaire`).
It shows the right answer (✓) and has every button: pick their answer, final answer, reveal, lifelines, walk away, Fastest Finger and who plays next.

**Questions:** 150 regular questions (10 per level), 75 kid-friendly ones (5 per level) and 20 Fastest Finger questions are built in
(`game/millionaire/questions.json`), getting harder from $100 to the million. Answers are shuffled each time and played questions are remembered on that computer, so new ones come first.
To use your own, add a tab named **Millionaire** to the same Google Sheet. `game/millionaire/sheet-starter.csv` shows the format:

| Question | A | B | C | D | Correct | Level | Set |
|---|---|---|---|---|---|---|---|

**Correct** is the letter (or the answer's text); the answers are shuffled when played, so any letter is fine. **Level** is 1 (easiest) to 15 (hardest), or `FF` for a Fastest Finger question with its
4 items in A–D in the right order (the game shuffles them). **Set** is blank for regular questions, or `Kids`, `Toddler`, `Spanish` or `Bible`. Anything the tab doesn't have
(say, no Kids or FF rows) comes from the built-in questions.

**Sounds:** all built in except the music. To use your own files, put them in `public/sounds/millionaire/` and fill in the names in
`game/millionaire/config.json` -> `"sounds"`, e.g. `"correct": "/sounds/millionaire/millionaire-correct.mp3"`. Empty names use the built-in sound.
Music that loops: `intro` (setup and between players), `think` (while a question is up), `thinkHard` (questions at level 11+; falls back to `think`), `thinkMillion` (the million-dollar question),
`fastestFingerMusic` (while phones answer Fastest Finger). One-shots: `letsPlay` (each new question), `finalAnswer` (plays until the reveal),
`correct`, `wrong`, `million`, `walkAway`, `fifty` (50:50), `askAudience` (plays while the audience votes and stops when you show the results), `fastestFinger` (Fastest Finger starts), `fastestFingerWin`, `winner` (the end-of-game winner screen),
`phoneAFriend` (plays during the Phone a Friend clock and stops when it ends), `phoneClock` (ticks in the last 10 seconds when there's no `phoneAFriend` file).
Only one sound file plays at a time: a new sound cuts off the last one, and the looping music waits for it to finish.

## Chain Reaction

Everything for Chain Reaction is in `src/chain/` (screens, rules, phone and host-remote pages) and `game/chain/` (settings and chains).

A chain is a ladder of words where each word joins the next: HOT → DOG → HOUSE → PARTY → ANIMAL. The top and bottom words are given; players work out the ones in between.

**Modes** (picked on the setup screen)

- **Classic**: teams take turns. The team that's up picks the next word down from the top or up from the bottom (on the TV, the host remote, or their own phone), one more letter of it is revealed, and they say their answer out loud. The host taps ✓ or ✗. Right: points, and they go again. Wrong: the next team is up.
- **Race**: every team plays its own chain at the same time (different chains, same length and difficulty), typing guesses on their phones. Each team has its own clock; when one team's clock runs out, the others keep going. After 3 wrong guesses on a word the team can buy a letter, which costs time (10 seconds by default). A wrong guess locks the team for 1.5 seconds, so guessing at random to unlock a hint doesn't pay. Winner: if more than one team finishes, the most time left; if only one finishes, that team; if nobody finishes, the most words solved, then the fewest hints. The TV shows every team's chain live so everyone can play along.
- **Solo**: one player against the clock (race rules). Type on a phone or on the TV.

Teams of one work in every mode ("Everyone for themselves"). Without phones, each race panel on the TV has a "Type for…" box.

**Scoring**: each word is worth 100 points in round 1, 200 in round 2, 300 in round 3 (`wordValues` in `game/chain/config.json`). In race mode the round winner also gets 3× the word value. Round 1 uses easy chains, round 2 medium, round 3 and up hard.

**Speed rounds** (optional, on by default): one chain and 60 seconds for one team: 1,000 points for the whole chain, 100 a word otherwise. Type on phones, or say the words and the host accepts them on the remote.
- Classic: after each round, the team that won it plays a speed round (no speed round after a tied round).
- Race: one bonus speed round after the last round, for the leader (or any team the host picks).

**Host remote**: in the 📱 Phones panel, scan the Host remote code. It shows every answer and runs the game: top/bottom, ✓/✗, one more letter, skip a team; in race mode, accept a word (for a typo or an answer said out loud), stop a team's clock, and pause the clocks.

**Host keys** on the TV: Enter start / next · ↑ or T top · ↓ or B bottom · Y right · N wrong · L one more letter · S skip the team · P pause (race) · U undo.

**Test shortcuts**: `/?game=chain&demo=race`, `&demo=classic` and `&demo=winner` (a demo game is never saved).

### Chains from the Google Sheet

Add a tab named **Chain Reaction** to the same Google Sheet (`game/chain/sheet-starter.csv` has the built-in chains in the right format):

| Column | Meaning |
| --- | --- |
| Chain | The words from top to bottom, separated by spaces (`Hot Dog House Party`). Use commas when a word has a space in it (`Ice Cream, Cheese, Cake`). 4 words or more. |
| Level | 1 (easy), 2 (medium) or 3 (hard). |
| Set | Blank for the regular chains, `Kids` for the kid-friendly set, `Spanish` (or `Español`) for the Spanish set, `Spanish Kids` (or `Español Niños`) for the Spanish kid-friendly set. |

**Spanish chains**: pick "Spanish chains" or "Spanish kid-friendly chains" under Chains in setup. Accents don't matter when typing, so `ano` counts for AÑO and `leon` for LEÓN. A set with no rows in the sheet uses its built-in chains.

Long chains are trimmed to the "Words per chain" picked in setup. Without the tab, the game uses `game/chain/chains.json`. Recently played chains are skipped until the others have been used.



## Wavelength

A game where the whole family plays as one team. Each card has two ends (Cold ↔ Hot). The **hinter**
sees a hidden target on the dial on their phone, says one clue out loud, and everyone else moves
their own marker on their phone. The family dial is the average of the markers. Lock it in, reveal:
4 points for a bullseye, 3 or 2 if you're close. A bullseye can earn a bonus card.

- Players without a phone just talk it over; the host moves the dial (arrow keys, dragging it on the
  TV, or the host remote). A hinter without a phone can peek at the target on the TV (**P**) or on the
  host remote.
- Each player can get their own cards when they're the hinter (Regular, Kids or Spanish). Players on the
  Spanish cards see their phone in Spanish.
- Cards come from the sheet's **Wavelength** tab (columns `Left`, `Right`, `Set`: blank, `Kids` or
  `Spanish`), or from `game/wavelength/cards.json` when there's no tab.
- Settings: deck size, bonus card on a bullseye, an optional timer, and the target size (wider is easier).
- The family best (per deck size) is kept on the TV computer, and in the sheet's **Wavelength Scores**
  tab once it's set up: see `docs/wavelength-scores.md`.
- Host keys: **Enter** next step · **←**/**→** move the dial · **S** new card · **H** next hinter ·
  **P** peek · **U** undo. Test screens: `/?game=wavelength&demo=guess`, `&demo=reveal`, `&demo=over`.

## Codenames

Spymasters give one-word clues and their team finds its secret agents on a 5×5 board. After setup
there's a **How to play** screen; the ❓ button (or **?**) brings the rules back any time.

- **Teams** (Red vs Blue): each team picks a spymaster in setup. Spymasters see the key on their
  phone; everyone else sees the board. The team going first has 9 cards, the other 8, plus 7
  bystanders and one assassin. A tally of games won tonight carries over with **Play again**
  (which can rotate the spymasters).
- **Co-op**: the whole family against the board. The spymaster rotates every turn. Find all 12 family
  agents within the turn limit (6–10, or no limit) and avoid the 2 assassins. The family best (most
  turns to spare) is kept on the TV computer.
- The spymaster says the clue out loud **and** types it (word + number, 0–9 or ∞) on their phone, so
  it stays on the TV. A clue that's a word on the board is refused. Without a phone, the host types it
  on the TV or the host remote; the spymaster can peek at the key on the TV (**P**).
- Guessers tap a card on their phone to point at it (everyone sees who's pointing where), then turn
  it over. The host can also click a card twice on the TV, or tap it on the host remote.
- Cards: Regular words, Kids (easy words), Kids (pictures) or Spanish (phones switch to Spanish).
  Words come from the sheet's **Codenames** tab (columns `Word`, `Set`: blank, `Kids`, `Pictures` or
  `Spanish`, and `Picture`: an emoji, for picture cards), or from `game/codenames/cards.json`. A set
  needs at least 25 rows in the sheet, otherwise its built-in words are used.
  `game/codenames/sheet-starter.csv` has every built-in word.
- Optional timer for each clue and each round of guessing. Sounds are synthesized; put your own mp3s
  in `public/sounds/codenames/` and list them in `game/codenames/config.json`.
- Host keys: **Enter** next step · click a card twice to turn it over · **E** end the turn · **P** show
  the key · **?** how to play · **U** undo. Test screens: `/?game=codenames&demo=howto`, `&demo=clue`,
  `&demo=guess`, `&demo=over`, `&demo=coop`.

## Labyrinth

Every player's phone is a first-person 3D view of the same labyrinth, and the race is on. The TV is for
spectators: it shows the race through the players' eyes. Needs at least one phone (each player walks
with their own).

- **Race to the center**: everyone starts at the edge, first to the golden cup. The maze looks the same
  after a quarter turn, so up to 4 players get exactly the same walk (5–8 get entrances that are equal
  or within a few steps). **Race to get out**: everyone starts in the middle, any of the 8 doorways wins.
- Phone: hold ▲ to walk, tap ↰ ↱ to turn, ↶ to turn around (or swipe the view; arrow keys on a computer).
  A turn button lights up when there's a way through on that side.
- **Host remote** (📱 Phones → Host remote): the whole map from above with everyone on it. Tap a player to
  put their view on the TV, or use 🎬 Auto (takes turns, and cuts to whoever is about to make it) or
  🔲 Everyone (split screen). The host also sets off events: lights out, move the walls (always still
  solvable, and the same on every side), a 5-second map on the TV, and 🧭 help for one player.
- Walls: green hedges, mossy stone, or switch every round. Three sizes, 1–5 rounds, time limit. Easier
  options: a golden light above the goal and dots where you've been. Surprises can happen on their own.
- When the first player makes it, everyone else has 45 seconds. Points by finishing order. After each
  round the TV replays everyone's route on the map.
- Settings, points, event lengths and sounds are in `game/labyrinth/config.json`; your own mp3s go in
  `public/sounds/labyrinth/`. Everything in the 3D world is drawn in code (`src/labyrinth/textures.js`,
  `world.js`), so there are no image files. The 3D engine (three.js) only loads for this game.
- Host keys: **Enter** next step · **1–9** show a player · **A** auto camera · **0** everyone · **B** lights out ·
  **S** move the walls · **M** map · **?** how to play. Test screens with computer players:
  `/?game=labyrinth&demo=race`, `&demo=escape`, `&demo=all`, `&demo=over` (add `&style=hedge` or `&style=stone`).

## Bingo

A card on every player's phone, printed cards for anyone who'd rather have paper, and the TV calls.

- **Cards**: Classic (1–75), Pictures (for kids), Christmas, and Disney (characters by name, with an
  emoji hint). The picture sets are lists of `[emoji, name]` in `game/bingo/cards.json`; a set needs at
  least 24 and is better with 40 or more.
- **Ways to win**: any line, four corners, big X, picture frame or blackout. Stop at 1st place or play on
  for 2nd and 3rd. First places are tallied through **Play again**.
- **Phones**: players tap the squares themselves, then hit **BINGO!**; the TV checks it, and the first one
  in gets the place. Tapping a square that hasn't been called freezes the card for 3 seconds. Turn on
  🧒 **Help** next to a player in setup to make their called squares glow (and never freeze).
- **Printed cards**: 🖨 **Print cards** in setup (or `/?game=bingo&print=1`), 1, 2 or 4 to a page. The
  number at the bottom makes the card: when someone shouts, press **C** (or use the host remote), type
  the number, and the TV shows whether it's a bingo. Changing a set in `cards.json` changes its cards, so
  print new ones after that.
- The TV reads each call out loud (🗣 in the top bar turns it off).
- Settings and sounds are in `game/bingo/config.json`; your own mp3s go in `public/sounds/bingo/`.
- Host keys: **Enter** next call · **R** say it again · **U** take it back · **C** check a printed card ·
  **?** how to play. Test screens: `/?game=bingo&demo=howto`, `&demo=play`, `&demo=win`, `&demo=check`,
  `&demo=over` (add `&set=kids`, `christmas` or `disney`).

### How to play screens

`src/components/HowToPlay.jsx` is a shared rules screen for any game: show it full screen after
setup (with a start button) and as an overlay from a ❓ button. Each game passes its own steps.
