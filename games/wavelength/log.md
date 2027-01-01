# Wavelength: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Wavelength:** Erick didn't say on which screen the music went quiet. The start screen's song did (fixed in 2cd4674). The song during the cards started over in every test, also with the Wi-Fi cut at the moment it ended. If it goes quiet in the middle of a game, ask what was on the TV right then.
- **Wavelength:** saving family bests to the Google Sheet needs a one-time setup by Erick (`docs/wavelength-scores.md`). Its address then goes in the game's config as `scoresUrl`.

## Roadmap

- Wavelength: write-your-own cards, typed by the hinter on their phone.

## Work log

- **2026-12-24** Played at game night. Erick said everything was great except that the music went quiet once the song was over (see the whole-repo log).
- **2026-12-15** Added Erick's songs: round music that keeps playing from card to card (0.4) and music for the setup screen (0.7).
- **2026-12-13** Built because Erick wanted a game where the whole family is one team. He calls the clue-giver the "hinter". A game is 7 cards by default, and each bullseye adds one. Every phone has its own slider, and the family dial sits at the average. The best score for each deck size is saved on the TV computer. Fixed the next card's target showing while the shutter was still closing.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-wavelength.md

Part of [[jeopardy-project]] (same repo as [[game-jeopardy]], [[game-family-feud]], [[game-millionaire]], [[game-chain-reaction]]). Roadmap: [[roadmap-family-games]].

#### Work log
- 2026-12-13 Started Wavelength. Why: user wanted co-op family games where everyone is one team, so nobody competes against each other. Design agreed: the TV shows a half-circle dial with a spectrum card (e.g. Cold ↔ Hot). The psychic role rotates; the psychic's phone shows the hidden target and they give the clue OUT LOUD. Each other phone has its own slider, the TV shows everyone's markers live, and the family dial sits at their average until they lock in. Shutter reveal; scoring 4 bullseye / 3 / 2. Game = deck of cards (7 default, adjustable) and each bullseye adds a card; the family total gets a rating. Extras in the first build: family high score saved to the Sheet, kids + Spanish sets, optional per-card discussion timer set in setup. Spanish set has NO kids version (Spanish speakers are all adults). Not chosen for the first build: write-your-own cards on the psychic's phone. Left off: design confirmed, build not started.
- 2026-12-13 User asked to call the clue-giver the "hinter" (not psychic) and to build it fully. Built and pushed to main as 55697fc (Netlify deploy). Code: src/wavelength/ (game.js rules, WavelengthApp TV, Phone, Remote, Dial), game/wavelength/ (config, cards.json: 90 regular / 45 kids / 53 Spanish, sheet-starter.csv); menu entry; ?game=wavelength, host remote &host=wavelength, demos &demo=guess|reveal|over. host.js got a per-phone "secret" so only the hinter's phone gets the target. Extras built: per-player card set chosen in setup (hinter's card comes from their set; Spanish players' phones are in Spanish), Lock → Reveal steps, auto-lock when every connected phone taps "I'm happy", host dial for players without phones (arrows/drag/remote), TV peek (P) for a hinter without a phone, new card / next hinter, undo, target size (normal/wide/extra wide). Family best per deck size saved on the TV computer; only whole games count. Added "Wavelength" tab (188 cards) and "Wavelength Scores" tab (header only) to the Google Sheet. Tested: rules unit tests, browser end-to-end with TV + 3 phones + host remote on a local PeerJS server, smoke check of other games. Left off: live test on Netlify with real phones. Writing bests to the sheet needs the user's one-time Apps Script web app (docs/wavelength-scores.md), then its URL in game/wavelength/config.json "scoresUrl" (not done). No mp3s yet (all synth; folder public/sounds/wavelength/).
- 2026-12-13 User asked to update their local copy: fast-forwarded the local repo (Documents/Local Code/Jeopardy on the Windows PC) from 8f02c7e to origin/main 55697fc; it was clean with nothing unpushed. Local = GitHub now.
- 2026-12-13 Bug: going to the next card, the new card's target showed on the TV while the shutter was still closing. Fix in WavelengthApp.jsx (CardScreen → CardStage): when the card changes while the shutter is open (after a reveal or a peek), the TV keeps the old card (target, needle, ends) while the shutter swings shut (~1.45s), then shows the new one. Phones get the new card right away as before. Tested in the browser with the reveal demo. Pushed to main as 85faae4 (with the Jeopardy timer change) with the user's OK (Netlify deploy). Left off: check it on the TV at game night. The Windows PC's local copy is behind origin/main now.
- 2026-12-15 User added a song for the round ("Wavelength - Lo-Fi House - Summer Chill - Kaided"). Renamed to public/sounds/wavelength/round-music.mp3 and hooked up as "think". Code change: that music now loops for the whole game, card after card, instead of restarting each guess. Added "musicVolume" to game/wavelength/config.json (0.4, because the track is much louder than the Codenames one). On the Windows PC only (Documents/Local Code/Jeopardy), NOT committed or pushed, together with the Codenames sounds. Left off: user to listen, then OK the push.
- 2026-12-15 User added the Super Mario 64 "Dire, Dire Docks" song for the start/setup screen. Renamed to intro-music.mp3 and hooked up as "intro". "musicVolume" in the config is now per song: intro 0.7, think 0.4. Still only on the Windows PC, NOT committed or pushed (with the Codenames sounds). Left off: waiting for the user's OK to push.
- 2026-12-15 Pushed the Wavelength songs to main as 096b0b4 with the user's OK (with the Codenames and Labyrinth sounds). Left off: check the music volume on the TV at game night.
