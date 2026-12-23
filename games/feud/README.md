# Family Feud

Survey says! Two teams, face-offs on the phone buzzers, steals, double and triple rounds, and Fast Money.

**Open it:** `/?game=feud`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=feud&play=phone`, or **▶ Play on this phone** on the menu. Solo: 1, 3 or 5 survey rounds with three strikes each (the last one counts double), then Fast Money, 5 questions in 60 seconds. A guess matches an answer when it has the word that matters (“phone” for “Check phone”), and after a round you can claim an answer the game didn't recognize. The best score for each length is kept on the phone. The screen is `Solo.jsx`; matching guesses is in `shared/match.js`.

**Face-off:** each round starts with the question hidden. The TV shows who's facing off (each team takes turns through
its phones; pick someone else, or "Anyone on the team", from the menu under the team). When they're up front, press
**Space** (or ▶ on the host remote): the question appears and buzzing opens at the same moment. Only the two face-off
players' phones can buzz.

Once phones have joined, the setup screen lets you put each one on a team (or 🔀 Shuffle); phones left off pick their team on the phone.

## How a game plays

1. **Face-off:** one player from each team. Press Space (or 🔔 on the host remote) to open buzzing; the first phone to buzz answers.
   Reveal the answer if it's on the board (click it or press 1–8), or X if not. Then pick which team plays (← / →).
2. **Playing:** the team guesses. Reveal the answers they get; X the ones they miss. Clear the board to win the points.
3. **Steal:** after 3 strikes the other team gets one guess. Click their answer to steal everything, or X to give the points to the playing team.
4. Rounds 4 and 5 are double and triple points (`multipliers` in `config.json`). First team to the target score (300 by default) wins.
5. **Fast Money (optional):** two players from the winning team, 5 questions each against the clock. Type what they say, then reveal
   each answer and click the matching survey answer. 200 points between them wins. Player 2 gets a "Duplicate" buzzer if they repeat an answer.

Host keys: `1–8` reveal · `X` strike · `Space` open buzzing · `←` `→` pick the team that plays · `Enter` next round · `U` undo.
Mistakes are fine: ↩ Undo steps back one action at a time, and the −10 / +10 buttons fix scores.

**Host remote:** in the 📱 Phones panel, open "Host remote" and scan it with the host's phone. It shows every answer with its points and
has buttons for reveal, strike, buzzing and next round, so you can run the game from the couch. Only the host should scan that one.

**Questions:** 45 rounds and 25 Fast Money questions are built in (`questions.json`). The point values are made-up estimates, not real survey results.
Played questions are remembered on that computer, so the next game picks new ones first.
To use your own, add a tab named **Feud** to the Google Sheet. Import `sheet-starter.csv` into it to start with the built-in questions. Columns:

| Question | Round | Answer 1 | Points 1 | Answer 2 | Points 2 | … | Answer 8 | Points 8 |
|---|---|---|---|---|---|---|---|---|

Leave **Round** blank for a normal round, or write `Fast Money` for a Fast Money question. When the sheet has a Feud tab, it's used instead of the built-in questions.

For players whose phone is in Spanish (🌐), add **Question (Spanish)** and **Answer 1 (Spanish)** to **Answer 8 (Spanish)**. The TV doesn't use them; an empty cell shows the English.
The phone shows the question once it's on the TV, and only the answers that are up. In Fast Money the question is behind a button, so Player 2 doesn't see it early.

**Sounds:** each one has a built-in version. To use your own files, put them in `public/sounds/feud/` and list them in `config.json`, for example
`"sounds": { "ding": "/sounds/feud/feud-ding.mp3", "strike": "/sounds/feud/feud-strike.mp3" }`.
Sound names: `intro` (loops on the setup screen), `roundMusic` (quiet background music during each round; empty uses the intro song, `"off"` turns it off; `roundMusicVolume` sets how loud, 0–1, default 0.2), `buzz` (a phone buzzes in during the face-off; without it, the shared buzz sound is used), `ding` (answer revealed), `strike` (the big X), `roundWin`, `youSaid` (a Fast Money answer is shown, before its points), `duplicate` (Fast Money "Duplicate!" button), `tick` (last 5 seconds of Fast Money), `timeUp`, `fanfare`.

The players' phone screens are in `shared/phones/PhoneEntry.jsx` (the same buzzer as Jeopardy).

## Files in this folder

| File | What it is |
| --- | --- |
| `FeudApp.jsx` | the TV screens |
| `Remote.jsx` | the host remote (the host's phone) |
| `game.js` | the rules (no screens) |
| `content.js` | loads the questions |
| `sounds.js` | built-in sounds and playing your own files |
| `feud.css` | styles |
| `config.json` | settings and sounds |
| `questions.json` | the built-in rounds and Fast Money questions |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

Sound files go in `public/sounds/feud/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
