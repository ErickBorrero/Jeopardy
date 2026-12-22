# Bingo

Numbers, pictures, Christmas or Disney.

**Open it:** `/?game=bingo`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=bingo&play=phone`, or **▶ Play on this phone** on the menu. Your card against up to 5 computer players, with the balls called by themselves. **Next ball** skips the wait.

A card on every player's phone, printed cards for anyone who'd rather have paper, and the TV calls.

- **Cards**: Classic (1–75), Pictures (for kids), Christmas, and Disney (characters by name, with an
  emoji hint). The picture sets are lists of `[emoji, name]` in `cards.json`; a set needs at
  least 24 and is better with 40 or more.
- **Ways to win**: any line, four corners, big X, picture frame or blackout. Stop at 1st place or play on
  for 2nd and 3rd, or until everyone gets a BINGO. First places are tallied through **Play again**.
- **Phones**: players tap the squares themselves, then hit **BINGO!**; the TV checks it, and the first one
  in gets the place. Tapping a square that hasn't been called freezes the card for 3 seconds. Turn on
  🧒 **Help** next to a player in setup to make their called squares glow (and never freeze). During a game,
  click the player's name on the TV to turn it on or off. Help never marks squares by itself.
- **Printed cards**: 🖨 **Print cards** in setup (or `/?game=bingo&print=1`), 1, 2 or 4 to a page. The
  number at the bottom makes the card: when someone shouts, press **C** (or use the host remote), type
  the number, and the TV shows whether it's a bingo. Changing a set in `cards.json` changes its cards, so
  print new ones after that.
- **Automatic calls**: pick it in setup, or turn it on and off during the game with ⏱ on the TV, **A**, or the
  host remote, and choose how many seconds between calls (`autoSeconds` in `config.json`). It waits while
  someone has a BINGO, a printed card is being checked, or a window is open on the TV. Taking a call back
  turns it off.
- The TV reads each call out loud (🗣 in the top bar turns it off).
- Settings and sounds are in `config.json`; your own mp3s go in `public/sounds/bingo/`.
- Host keys: **Enter** next call · **A** automatic calls · **R** say it again · **U** take it back · **C** check a printed card ·
  **?** how to play. Test screens: `/?game=bingo&demo=howto`, `&demo=play`, `&demo=win`, `&demo=check`,
  `&demo=over` (add `&set=kids`, `christmas` or `disney`).

## Files in this folder

| File | What it is |
| --- | --- |
| `BingoApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `PrintCards.jsx` | the page with cards to print |
| `parts.jsx` | the card and the called ball, shared by those |
| `game.js` | the rules (no screens) |
| `content.js` | the card sets, and making a card from its number |
| `sounds.js` | built-in sounds and playing your own files |
| `bingo.css` | styles |
| `config.json` | settings and sounds |
| `cards.json` | the picture sets |

Sound files go in `public/sounds/bingo/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
