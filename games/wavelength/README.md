# Wavelength

All on one team: one clue, one dial.

**Open it:** `/?game=wavelength`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=wavelength&play=phone`, or **▶ Play on this phone** on the home screen. The computer gives the clue and you set the dial. The clues are in `solo-clues.json`: left end, right end, clue, and where it belongs (0 to 100). They're our own picks, so change any you disagree with. The target is wider than on the TV. The screen is `Solo.jsx`.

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
  `Spanish`), or from `cards.json` when there's no tab.
- Cards the family hasn't played yet come first. Once you've had them all, they come from the half you
  played longest ago, so cards from the last few games don't come right back.
- Settings: deck size, bonus card on a bullseye, an optional timer, and the target size (wider is easier).
- The family best (per deck size) is kept on the TV computer, and in the sheet's **Wavelength Scores**
  tab once it's set up: see [scores-setup.md](scores-setup.md).
- Host keys: **Enter** next step · **←**/**→** move the dial · **S** new card · **H** next hinter ·
  **P** peek · **U** undo. Test screens: `/?game=wavelength&demo=guess`, `&demo=reveal`, `&demo=over`.

## Files in this folder

| File | What it is |
| --- | --- |
| `WavelengthApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `Dial.jsx` | the dial |
| `game.js` | the rules (no screens) |
| `content.js` | loads the cards, keeps the family best |
| `sounds.js` | built-in sounds and playing your own files |
| `wavelength.css` | styles |
| `config.json` | settings and sounds |
| `cards.json` | the built-in cards |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |
| `scores-setup.md` | how to save the family best in the Google Sheet |

Sound files go in `public/sounds/wavelength/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
