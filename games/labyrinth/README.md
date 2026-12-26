# Labyrinth

Your phone is your eyes: race through a 3D maze while everyone else watches.

**Open it:** `/?game=labyrinth`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=labyrinth&play=phone`, or **▶ Play on this phone** on the home screen. You against up to 4 computer explorers. The map flashes up on the phone instead of the TV.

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
- Worlds: green hedges, mossy stone, ice palace, desert temple, candy land or volcano, or a new one every
  round (all six come up before one repeats). The maze itself is different every round. Three sizes, 1–5 rounds, time limit. Easier
  options: a golden light above the goal and dots where you've been. Surprises can happen on their own.
- When the first player makes it, everyone else has 45 seconds (turn on **Casual** in setup to keep the full time). Points by finishing order. After each
  round the TV replays everyone's route on the map.
- Songs: `raceHedge`, `raceStone`, `raceIce`, `raceDesert`, `raceCandy` and `raceLava` in `config.json`. A world
  without its own song borrows the hedges' (desert, candy) or the stone maze's (ice, volcano).
- Settings, points, event lengths and sounds are in `config.json`; your own mp3s go in
  `public/sounds/labyrinth/`. Everything in the 3D world is drawn in code (`textures.js`,
  `world.js`), so there are no image files. The 3D engine (three.js) only loads for this game.
- Host keys: **Enter** next step · **1–9** show a player · **A** auto camera · **0** everyone · **B** lights out ·
  **S** move the walls · **M** map · **?** how to play. Test screens with computer players:
  `/?game=labyrinth&demo=race`, `&demo=escape`, `&demo=all`, `&demo=over` (add `&style=hedge`, `stone`, `ice`, `desert`, `candy` or `lava`).

## Files in this folder

| File | What it is |
| --- | --- |
| `LabyrinthApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `parts.jsx` | the map and other shared pieces |
| `game.js` | the rules (no screens) |
| `world.js`, `textures.js`, `walker.js` | the 3D world, its textures, and walking through it |
| `sounds.js` | built-in sounds and playing your own files |
| `labyrinth.css` | styles |
| `config.json` | settings and sounds |

Sound files go in `public/sounds/labyrinth/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
