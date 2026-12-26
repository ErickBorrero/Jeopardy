# Codenames

Red against Blue, or the whole family against the board.

**Open it:** `/?game=codenames`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=codenames&play=phone`, or **▶ Play on this phone** on the home screen. The computer is your spymaster: find 9 agents in 7 turns. `solo-clues.json` is its clue book: for each clue, every word that goes with it. Boards are built from it (`solo.js`), so there's always a clean clue to give. When you add a word to `cards.json`, add it to the clues it fits too. The screen is `Solo.jsx`.

Spymasters give one-word clues and their team finds its secret agents on a 5×5 board. After setup
there's a **How to play** screen; the ❓ button (or **?**) brings the rules back any time.

- **Teams** (Red vs Blue): each team picks a spymaster in setup. Spymasters see the key on their
  phone; everyone else sees the board. The team going first has 9 cards, the other 8, plus 7
  bystanders and one assassin. A tally of games won tonight carries over with **Play again**
  (which can rotate the spymasters). The team that lost goes first in the next game, unless you
  picked Red or Blue under **Who goes first**.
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
  `Spanish`, and `Picture`: an emoji, for picture cards), or from `cards.json`. A set
  needs at least 25 rows in the sheet, otherwise its built-in words are used.
  `sheet-starter.csv` has every built-in word.
- Words the family hasn't seen yet come first. Once you've had them all, a board is made of the half
  you played longest ago, so words from the last few games don't come right back.
- A player's phone can be in Spanish (🌐) with the English cards: same cards, same places, with the English word
  small underneath. The Spanish comes from the tab's `Spanish` column, or from `es.json` when it's empty.
- Optional timer for each clue and each round of guessing. Every sound has a built-in version; put your own mp3s
  in `public/sounds/codenames/` and list them in `config.json`.
- Host keys: **Enter** next step · click a card twice to turn it over · **E** end the turn · **P** show
  the key · **?** how to play · **U** undo. Test screens: `/?game=codenames&demo=howto`, `&demo=clue`,
  `&demo=guess`, `&demo=over`, `&demo=coop`.

## Files in this folder

| File | What it is |
| --- | --- |
| `CodenamesApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `Grid.jsx`, `parts.jsx` | the board and the clue form, shared by those three |
| `game.js` | the rules (no screens) |
| `content.js` | loads the words |
| `sounds.js` | built-in sounds and playing your own files |
| `es.json` | the English words in Spanish, for phones in Spanish |
| `codenames.css` | styles |
| `config.json` | settings and sounds |
| `cards.json` | the built-in words and pictures |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

Sound files go in `public/sounds/codenames/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
