# Battleship

Hide your fleet on your phone, then watch the missiles fly in 3D on the TV.

**Open it:** `/?game=battleship`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=battleship&play=phone`, or **▶ Play on this phone** on the menu. You against
one, two or three computer captains (easy, normal or hard).

Every player's ships are on their own phone and nowhere else. The TV shows every ocean in 3D, with the hits,
the misses and the wrecks, but never where a ship is still hiding, so everyone can watch it. Needs at
least one phone; the computer can take the other side.

- **One on one**: two players. **Two teams**: one fleet per team; teammates take turns firing, and the others
  can tap a square to show the shooter where they'd aim. If the shooter's phone is gone, the next teammate
  fires. **Free-for-all**: up to 6 fleets, computer captains included, last one afloat wins.
- **Ocean size**: 10 × 10 for two people. It grows by itself with more: 12 × 12 for teams or 3–4 fleets, 13 × 13
  for 5–6. You can also pick it in setup.
- **Firing**: take turns, or everybody at once (the default in a free-for-all, so nobody waits long).
  When the last fleets go down together, it's a draw.
- **Classic**: one shot per turn. **Specials**: each side also gets 2 radars (how many ship squares are in a 3 by 3
  area; only that phone gets to know), 1 big bomb (a square and the four around it) and 1 torpedo (runs
  down a row or column until it hits). A special takes the place of that turn's shot.
- **Kids**: 6 × 6 with 3 ships (8 × 8 with 4 ships for more people), pictures along the edges instead of letters
  and numbers, squares next to a hit glow, and the radar shows exactly where.
- **Hiding ships**: drag to move, tap to turn, or 🔀 Shuffle. Ships can touch.
- **Host remote** (📱 Phones → Host remote): start, play again, and **Fire for them** when someone takes too long. It
  never shows a ship, so the host can play too.
- Three seas: clear day, sunset and moonlight, a new one each game or the one you pick.
- Host keys: **Enter** next step · **F** fire for whoever everyone is waiting for · **C** action camera on / off (the camera
  flies in for every shot) · **?** how to play. Test screens with computer captains:
  `/?game=battleship&demo=howto`, `&demo=place`, `&demo=battle`, `&demo=ffa`, `&demo=over` (add `&sea=0`, `1` or `2`, or `&level=kids`).
- Sizes, fleets, how many specials, and how long shots take are in `config.json`. Everything in the 3D world is drawn
  in code, so there are no image or model files. The 3D engine (three.js) only loads for the 3D games.

## Sounds

Put mp3s in `public/sounds/battleship/` and list them in `config.json` under `"sounds"`. An empty name (`""`) uses the
built-in sound; music without a file is silent. `"file.mp3#t=START,END"` plays just that part.

| Slot | When it plays |
| --- | --- |
| `intro` | music on the setup and how-to-play screens, once |
| `placeMusic` | music while everyone hides their ships, looped |
| `battle` | music during the battle, looped |
| `fleetReady` | a side has hidden its ships |
| `battleStations` | everyone is ready and the battle starts |
| `turn` | the next side's turn to fire |
| `launch` | a missile takes off |
| `bomb`, `torpedo`, `radar` | that special is used |
| `splash` | a miss |
| `explosion` | a hit |
| `sunk` | a ship goes down (right after its explosion) |
| `fleetLost` | somebody's last ship is gone |
| `tick`, `timeUp` | the last 5 seconds of the time to aim, and when it runs out |
| `winner` | the end of the game, along with the shared crowd cheer |

`musicVolume` sets how loud `intro`, `placeMusic` and `battle` are, from 0 to 1.

Every slot but `tick` has a file now. They are all public domain or CC0, so they are free to use on the site:

| File | What it is and where it's from |
| --- | --- |
| `intro-music.mp3` | "Anchors Aweigh", U.S. Navy Band, a 1929 recording ([archive.org](https://archive.org/details/AnchorsAweigh_188)) |
| `hiding-ships-music.mp3` | the sneaky first part of Grieg's "In the Hall of the Mountain King", Czech National Symphony Orchestra for Musopen ([Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg)) |
| `battle-music.mp3` | Holst's "Mars, the Bringer of War", U.S. Air Force Band ([archive.org](https://archive.org/details/Holst-ThePlanets)) |
| `winner-music.mp3` | the end of "The Stars and Stripes Forever", U.S. Marine Band ([archive.org](https://archive.org/details/StarsAndStripesForever)) |
| `fleet-ready.mp3`, `next-turn.mp3`, `battle-stations.mp3`, `torpedo-away.mp3`, `radar-ping.mp3`, `time-up.mp3`, `fleet-lost.mp3` | [Gold Tape 45: Submarine Effects](https://archive.org/details/GOLD_TAPE_45_Submarine_Effects), USC sound effects archive |
| `missile-launch.mp3` | a 6-inch naval gun, [SSE Library: Guns](https://archive.org/details/SSE_Library_GUNS) |
| `big-bomb-falling.mp3`, `ship-sinks.mp3` | [SSE Library: Explosions](https://archive.org/details/SSE_Library_EXPLOSIONS); the sinking also has a crash from [Red Library: Crashes](https://archive.org/details/Red_Library_Crashes) |
| `hit-explosion.mp3` | [Red Library: Explosions](https://archive.org/details/Red_Library_Explosions) |
| `miss-splash.mp3` | [Red Library: Water 1](https://archive.org/details/Red_Library_Water_1), slowed down so it sounds bigger |

## Files in this folder

| File | What it is |
| --- | --- |
| `BattleshipApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `parts.jsx` | ship icons, the news lines and the rules text |
| `game.js` | the rules (no screens), and who may know what |
| `bots.js` | the computer captains |
| `world.js`, `useStage.js` | the 3D battle: oceans, shots, camera |
| `sea.js`, `ships.js`, `fx.js` | the water and sky, the warships, fire and smoke |
| `sounds.js` | built-in sounds and playing your own files |
| `battleship.css` | styles |
| `config.json` | settings and sounds |
