# Codenames: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Codenames:** the new win song measures 8 to 10 dB quieter than the crowd cheer it plays with, so it may be hard to hear. Claude offered on 2026-12-24 to turn it up. No answer yet.
- **Codenames:** Erick to listen to the new setup song on the TV: how loud it is, and whether it starts over smoothly. Claude only measured both. It's at volume 1, like the old jingle (`intro` under `musicVolume` in the game's config), which comes out about as loud as Wavelength's setup song.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-25** Erick sent a new setup song, the pause menu music from GoldenEye 007, and asked to trim it to 1:35 and let it repeat (a969362, live the same day when he said push). It replaces the 13-second jingle, which played once, and plays on the setup and how-to-play screens, on the TV and solo on a phone.
  - The file ends at 1:36, on the bar line, because a cut at 1:35 sharp would trip up the beat at every repeat. Chrome needs about 25 ms to start a file over, so the last 25 ms are cut too. In a recording of the real game the beat after the join is 5 ms off.
  - For other songs that repeat: use a fixed bitrate (`-b:a 160k`). With a variable one, Chrome got the song's length wrong.
  - 5 new checks. Tried in a real browser, not on the TV or a real phone.
- **2026-12-24** Added three sounds Erick had hooked up on the PC but never committed: a clue is given, the other team's card is turned over, and the win (0d1a5fd, live the same day when he said push). Files and settings are exactly as Erick had them.
- **2026-12-16** Turned the round music down to 0.3.
- **2026-12-15** Added Erick's sounds: intro, round music, correct answer, dealing, clock tick and assassin.
- **2026-12-14** Built. A tap on a guesser's phone points at a card, then "Turn over" confirms it. The spymaster says the clue and types it, so it stays on the TV. Word sets are regular, kids, pictures and Spanish. It has an optional turn timer and a co-op mode that works with two players, which is enough for Erick and Nury to play on their own.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-codenames.md

Part of [[jeopardy-project]] (same repo as [[game-jeopardy]], [[game-family-feud]], [[game-millionaire]], [[game-chain-reaction]], [[game-wavelength]]). Roadmap: [[roadmap-family-games]].

#### Work log
- 2026-12-14 Decided to build Codenames as the next family game (picked from a brainstorm of new games). Why: a team game that makes good use of private phone screens (only the spymasters see the key). Design agreed: lives in the family games repo; any guesser's phone can tap a card (first tap counts); spymaster says the clue out loud AND types it (word + number) on their phone so it stays on the TV for reference; word sets: regular, kids (easier words), kids (pictures), Spanish; extras: optional turn timer in setup, Duet/co-op mode, sound effects, words editable from a Codenames tab in the Google Sheet. Left off: design confirmed, build starting.
- 2026-12-14 User asked for an instructions screen before starting this game and every game from now on. Built Codenames in the cloud clone of the repo (from 80b5e2a), NOT committed or pushed yet (waiting for the user's OK). Code: src/codenames/ (game.js rules for teams + co-op, content.js words/sheet/co-op best, CodenamesApp TV, Phone, Remote, Grid, parts, sounds, codenames.css), game/codenames/ (config.json, cards.json: 363 regular / 143 kids / 153 picture emoji / 228 Spanish, sheet-starter.csv); shared src/components/HowToPlay.jsx (full-screen rules after setup + ❓ overlay, reusable by any game); menu entry; ?game=codenames, host remote &host=codenames, demos &demo=howto|clue|guess|over|coop. Teams: 9/8/7 bystanders/1 assassin, spymasters picked in setup, rotate on Play again, games-won tally. Co-op: 12 family agents, 2 assassins, rotating spymaster, turn limit 6–10 or none, family best (most turns to spare) on the TV computer. Pointing: a tap on a guesser's phone points (names show on TV), then "Turn over". TV: click a card twice; P = peek key for a spymaster without a phone. Phones in Spanish with the Spanish set. Added a "Codenames" tab (887 rows) to the Google Sheet. Tested: rules unit tests, browser end-to-end with TV + 4 phones + host remote on a local PeerJS server (teams + co-op, undo, how-to overlay, sheet tab parsing), smoke check of the other games. Left off: user to OK the push, then live phone test at game night. No mp3s (all synth; folder public/sounds/codenames/).
- 2026-12-14 User OK'd the push: committed and pushed to main as 2f8d5b7 (Netlify deploy). Left off: live test on Netlify with real phones at game night. The Windows PC's local copy is behind origin/main.
- 2026-12-15 User added two mp3s to their local copy. Renamed and hooked up in game/codenames/config.json: correct-answer.mp3 ("right") and round-music.mp3 ("think", the Pink Panther theme; user wants it for while the round is going and guessing). Code change: the think music now loops through the whole round (clue + guess) without restarting each turn, instead of only while guessing. Edited on the Windows PC (Documents/Local Code/Jeopardy), NOT committed or pushed. Left off: user to listen locally, then OK the push. Offered to rename the confusing Millionaire mp3 names too (not answered yet).
- 2026-12-15 User added four more mp3s locally. Renamed and hooked up: deal-cards.mp3 ("deal", shuffle, made louder), clock-tick.mp3 ("tick"), assassin-card.mp3 ("assassin", Cappuccino Assassino, about 17s, skips the silent start). User said the James Bond theme is for the intro: intro-music.mp3 ("intro"). Code change: when a custom assassin sound is set, no winner/lost sound plays on top of it. Still only on the Windows PC, NOT committed or pushed. Left off: user to listen, then OK the push. Still built-in: clue, bystander, wrong, turn, timeUp, winner, lost.
- 2026-12-15 Pushed the Codenames sounds to main as 096b0b4 with the user's OK (with the Wavelength and Labyrinth sounds). Left off: check on the TV at game night; no music volume setting here yet (offered). User asked about playing with just their wife against an AI: pointed to Co-op, which works with 2 players; they're fine with that for now.
- 2026-12-16 User asked for quieter music while the round is going. Added "musicVolume" to games/codenames/config.json (intro 1, think 0.3; the round music was at full volume before). Same cloud branch (removed-players), committed, NOT pushed (waiting for the user's OK). Left off: check on the TV that 0.3 is right.
- 2026-12-16 The quieter round music is live (pushed as 8993859). User said the ding is for when the clue is given. Renamed and hooked up the three sounds they'd added: clue-given.mp3 ("clue"), wrong-team-card.mp3 ("wrong", the other team's card) and team-win.mp3 ("winner", plays with the crowd cheer, silent start skipped). Only on the Windows PC, NOT committed or pushed (waiting for the user's OK); tested in a cloud copy. Still built-in: bystander, turn, timeUp, lost. Left off: known bug, when the timer runs out during guessing the "turn" sound plays instead of "timeUp" (asked: fix now or roadmap).
- 2026-12-23 Spanish on a player's phone with the English cards, asked for by the user (see [[worklog-family-games]]): same cards in the same places, in Spanish with the small English word under it; words with two meanings show both ("Murciélago / Bate"). Sheet column "Spanish" (D) filled in for all English and picture cards; built-in copy in es.json. NOT pushed yet (ce09c04, goes out with Battleship).
