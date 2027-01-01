# Labyrinth: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Labyrinth:** the four newer worlds have no song of their own yet: ice palace and volcano borrow the stone maze's, desert temple and candy land the hedge maze's. Erick noticed on 2026-12-24 that they repeat, but otherwise has nothing bad to say about the game. Claude offered to look for four free songs. No answer yet.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-16** Quite popular with the family, so it got four more worlds (ice palace, desert temple, candy land, volcano), six in all. A Casual option keeps the clock from being cut when the first person finishes.
- **2026-12-15** Added Erick's songs for the hedge maze, the stone maze and the start screen.
- **2026-12-14** Erick's idea: a first-person 3D maze race on phones. The host phone sees the whole map and picks whose view the TV shows. The TV is for people watching, so players rarely need to look at it. It has surprise events (lights out, moving walls, the map on the TV) and computer players.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-labyrinth.md

Part of [[jeopardy-project]] (same repo as [[game-jeopardy]], [[game-codenames]], [[game-wavelength]]). Roadmap: [[roadmap-family-games]].

#### Work log
- 2026-12-14 User's idea: a labyrinth with different entrances; each contestant's phone is a first-person 3D view, racing to the center (or from the center out); the host phone has a top-down view of everyone and picks whose view shows on the TV. User wants walls in either a mossy stone or tall green hedge style, wants the surprise events (lights out, moving walls, map on the TV), and says the TV is for spectators, so contestants needn't look at it often.
- 2026-12-14 Asked to start building right away. Built the full first version in a cloud clone of the repo, committed locally as eea49ae, NOT pushed (waiting for the user's OK). Code: src/labyrinth/ (game.js rules, world.js three.js scene, textures.js drawn in code, walker.js, LabyrinthApp TV, Phone, Remote, parts with MapView, sounds), game/labyrinth/config.json; added three; sendLive in src/buzz/host.js for positions; ?game=labyrinth, &host=labyrinth, demos &demo=race|escape|all|over with &style=hedge|stone. Has: both wall styles or switching each round, race in / race out, 3 sizes, computer players, auto camera / split screen, hint for one player, 45s after the first finisher, route replay. Tested: rules on hundreds of mazes, full game in the browser with TV + 2 phones + host remote on a local PeerJS server (events, refreshes), smoke check of the other games. Left off: user to OK the push, then try on real phones (3D speed and walking controls are the open questions). No mp3s (all synth; folder public/sounds/labyrinth/).
- 2026-12-14 User OK'd the push (happy with solo play against computer players and having both wall styles): pushed to main as eea49ae (Netlify deploy). Left off: user is going to try it on real phones; waiting on feedback about 3D speed and the walking controls.
- 2026-12-14 User asked to catch their local copy up: fast-forwarded Documents/Local Code/Jeopardy on the Windows PC from 415ba29 to eea49ae (clean, nothing unpushed). Local = GitHub now. npm install still has to be run there (three is new).
- 2026-12-15 User added two songs and wanted a different one per maze: Delfino Plaza for the daytime hedges, Luigi's Mansion exterior for the mossy stone. Renamed to hedge-maze-music.mp3 and stone-maze-music.mp3; new config sounds "raceHedge" and "raceStone" ("race" is the fallback when a style has no song of its own). Only on the Windows PC, NOT committed or pushed, together with the Codenames and Wavelength sounds. Left off: waiting for the user's OK to push.
- 2026-12-15 User added the Roblox main menu song for Labyrinth's start screen: intro-music.mp3 ("intro"). Added per-song "musicVolume" to the config (intro 0.4, races 1). With the user's OK, pushed all the Codenames, Wavelength and Labyrinth sounds to main as 096b0b4 (one Netlify deploy). Windows PC local copy = GitHub. Left off: listen on the TV at game night; real-phone feedback on Labyrinth still pending.
- 2026-12-16 User said Labyrinth was quite popular and asked for more maps, plus a casual toggle so the timer isn't cut when the first person finishes. Built in a cloud clone (/home/claude/jeopardy, branch removed-players), committed there, NOT pushed (waiting for the user's OK). Four new worlds (ice palace, desert temple, candy land, volcano; six in all), all drawn in code; "A new world every round" goes through all six before repeating. "Casual" checkbox in setup, off by default. New config song slots raceIce, raceDesert, raceCandy, raceLava are empty: they borrow the hedge song (desert, candy) or the stone song (ice, volcano). Left off: user to OK the push, try the new worlds on real phones, and maybe add songs for them.
