# Chain Reaction

Link the words: take turns, or race your own chain against the clock.

**Open it:** `/?game=chain`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=chain&play=phone`, or **▶ Play on this phone** on the home screen. The Solo mode, against the clock.

A chain is a ladder of words where each word joins the next: HOT → DOG → HOUSE → PARTY → ANIMAL. The top and bottom words are given; players work out the ones in between.

**Modes** (picked on the setup screen)

- **Classic**: teams take turns. The team that's up picks the next word down from the top or up from the bottom (on the TV, the host remote, or their own phone), one more letter of it is revealed, and they say their answer out loud. The host taps ✓ or ✗. Right: points, and they go again. Wrong: the next team is up.
- **Race**: every team plays its own chain at the same time (different chains, same length and difficulty), typing guesses on their phones. Each team has its own clock; when one team's clock runs out, the others keep going. After 3 wrong guesses on a word the team can buy a letter, which costs time (10 seconds by default). A wrong guess locks the team for 1.5 seconds, so guessing at random to unlock a hint doesn't pay. Winner: if more than one team finishes, the most time left; if only one finishes, that team; if nobody finishes, the most words solved, then the fewest hints. The TV shows every team's chain live so everyone can play along.
- **Solo**: one player against the clock (race rules). Type on a phone or on the TV.

Teams of one work in every mode ("Everyone for themselves"). Without phones, each race panel on the TV has a "Type for…" box.

**Scoring**: each word is worth 100 points in round 1, 200 in round 2, 300 in round 3 (`wordValues` in `config.json`). In race mode the round winner also gets 3× the word value. Round 1 uses easy chains, round 2 medium, round 3 and up hard.

**Speed rounds** (optional, on by default): one chain and 60 seconds for one team: 1,000 points for the whole chain, 100 a word otherwise. Type on phones, or say the words and the host accepts them on the remote.
- Classic: after each round, the team that won it plays a speed round (no speed round after a tied round).
- Race: one bonus speed round after the last round, for the leader (or any team the host picks).

**Host remote**: in the 📱 Phones panel, scan the Host remote code. It shows every answer and runs the game: top/bottom, ✓/✗, one more letter, skip a team; in race mode, accept a word (for a typo or an answer said out loud), stop a team's clock, and pause the clocks.

**No host** (a checkbox in setup): everyone can play.
- Classic: the team types its answer on a phone (or on the TV, for a team without one) and the game checks it. After 3 wrong guesses the next team is up; setup has 1, 2, 3, 5, or keep trying until it's right. A team can also pass.
- Race: the game always checks the answers; this just adds the start and next buttons to the phones.
- Any player's phone can start the next round. Only the team playing a speed round can start it.

**Host keys** on the TV: Enter start / next · ↑ or T top · ↓ or B bottom · Y right · N wrong · L one more letter · S skip the team · P pause (race) · U undo.

**Test shortcuts**: `/?game=chain&demo=race`, `&demo=classic` and `&demo=winner` (a demo game is never saved).

## Chains from the Google Sheet

Add a tab named **Chain Reaction** to the Google Sheet (`sheet-starter.csv` has the built-in chains in the right format):

| Column | Meaning |
| --- | --- |
| Chain | The words from top to bottom, separated by spaces (`Hot Dog House Party`). Use commas when a word has a space in it (`Ice Cream, Cheese, Cake`). 4 words or more. |
| Level | 1 (easy), 2 (medium) or 3 (hard). |
| Set | Blank for the regular chains, `Kids` for the kid-friendly set, `Spanish` (or `Español`) for the Spanish set, `Spanish Kids` (or `Español Niños`) for the Spanish kid-friendly set. |

**Spanish chains**: pick "Spanish chains" or "Spanish kid-friendly chains" under Chains in setup. Accents don't matter when typing, so `ano` counts for AÑO and `leon` for LEÓN. A set with no rows in the sheet uses its built-in chains.

Long chains are trimmed to the "Words per chain" picked in setup. Without the tab, the game uses `chains.json`. Recently played chains are skipped until the others have been used.

## Files in this folder

| File | What it is |
| --- | --- |
| `ChainApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `parts.jsx` | the word ladder, clocks and countdown, shared by those three |
| `game.js` | the rules (no screens) |
| `content.js` | loads the chains |
| `sounds.js` | built-in sounds and playing your own files |
| `chain.css` | styles |
| `config.json` | settings and sounds |
| `chains.json` | the built-in chains |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

Sound files go in `public/sounds/chain/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
