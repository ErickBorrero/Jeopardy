# Family Feud

Survey says! Two teams, face-offs on the phone buzzers, steals, double and triple rounds, and Fast Money.

**Open it:** `/?game=feud`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=feud&play=phone`, or **▶ Play on this phone** on the home screen. Solo: 1, 3 or 5 survey rounds with three strikes each (the last one counts double), then Fast Money, 5 questions in 60 seconds. A guess matches an answer when it has the word that matters (“phone” for “Check phone”), and after a round you can claim an answer the game didn't recognize. The best score for each length is kept on the phone. The screen is `Solo.jsx`; matching guesses is in `shared/match.js`.

## Who's up

Every team has its players in a fixed order: the order they're listed in on the setup screen. The game goes down that list by itself,
and says on the TV, on the host remote and on every phone whose turn it is.

- **Setup:** once phones have joined, put each one on a team (or 🔀 Shuffle). Phones left off pick their team on the phone and go to the
  end of its list. Somebody without a phone gets a turn too: type their name under the team.
- **Face-off:** the next player of each team comes up, with their names big on the TV and the question still hidden. Their two phones say
  "Tap when you're up front", and the TV shows **✓ Ready to buzz** once they have, so you know both buttons work before you start. Then press
  **Space** (or ▶ on the host remote): the question appears and buzzing opens at that same moment. Only those two phones can buzz.
  A phone that goes to sleep doesn't change who's up. While it's away, or when a player has no phone, anyone on their team can buzz for them.
  "Change player" puts somebody else up, or "Anyone on the team".
- **Who answers in the face-off:** whoever buzzed, then the other player. If neither is on the board, the next in line on each team.
- **While a team plays:** the player after the one who faced off starts, and every answer or strike moves on to the next one. **S** (or
  ⏭ Skip) passes somebody by once. Click a name under the team (or "Players" on the host remote) when somebody has to leave the room, and again when
  they're back.

## How a game plays

1. **Face-off:** one player from each team; the first phone to buzz answers. Reveal the answer if it's on the board (click it or press 1–8),
   or X if not. The top answer wins right away, otherwise the other player gets a try. The TV says who won: they pick which team plays (← / →).
   If a buzz didn't count, press Space (🔔 Buzz again) to open buzzing again.
2. **Playing:** the team guesses. Reveal the answers they get; X the ones they miss. Clear the board to win the points.
3. **Steal:** after 3 strikes the other team gets one guess. Click their answer to steal everything, or X to give the points to the playing team.
4. Rounds 4 and 5 are double and triple points (`multipliers` in `config.json`). First team to the target score (300 by default) wins.
5. **Fast Money (optional):** two players from the winning team, 5 questions each against the clock (20 and 25 seconds, `fastMoneySeconds` in
   `config.json`). 200 points between them wins.

Host keys: `1–8` reveal · `X` strike · `Space` show the question, or open buzzing again · `←` `→` pick the team that plays · `S` skip a player ·
`Enter` next round · `U` undo.
Mistakes are fine: ↩ Undo steps back one action at a time, and the −10 / +10 buttons fix scores.

**Host remote:** in the 📱 Phones panel, open "Host remote" and scan it with the host's phone. It shows who's up, and every answer with its
points, and has buttons for everything, so you can run the whole game from the couch. Only the host should scan that one.

## Fast Money

Nobody has to type while the clock runs. The host reads the question, and presses **NEXT** on their phone (or Enter on the TV's computer) as soon as the player
has said something. "Pass" comes back to a question later, and "Same answer!" is for Player 2 repeating Player 1. When all five are done, or the
time is up, the host sees the five questions with what was said, fixes or fills in what's missing, and only then presses **Reveal the answers**. That
happens on the host's phone, or on the TV when there's no host remote. For every answer the likely match on the survey has a gold border.

The next two players in line play, unless you pick others before the clock starts.

**By voice:** the answers can write themselves down. Before the clock starts, press **🎤 Listen with this phone** on the host remote, say something, and it shows
what it heard. Then hold the phone between you and the player. ("Use this computer's microphone" on the TV does the same with the computer's own.)

- It needs an up-to-date **Chrome on the computer that runs the TV** (version 139 or newer). The phone can be any kind. Chrome doesn't write down the words by
  itself: it sends the sound to Google, only while it's listening. The microphone goes off when Fast Money is over.
- Phones only allow their microphone on an `https` address: the real site, not a copy that runs on your computer.
- You can read the questions out loud as always: the question itself is left out of the answer. Every question listens on its own, so words that come
  back a second late still land in the right box.
- It mishears now and then, which is what the check before the reveal is for. What you type always wins over what it heard.
- For a player who answers in Spanish, switch the language next to the microphone. It starts in the language of their phone.

**Questions:** 45 rounds and 25 Fast Money questions are built in (`questions.json`). The point values are made-up estimates, not real survey results.
Played questions are remembered on that computer, so the next game picks new ones first.
To use your own, add a tab named **Feud** to the Google Sheet. Import `sheet-starter.csv` into it to start with the built-in questions. Columns:

| Question | Round | Answer 1 | Points 1 | Answer 2 | Points 2 | … | Answer 8 | Points 8 |
|---|---|---|---|---|---|---|---|---|

Leave **Round** blank for a normal round, or write `Fast Money` for a Fast Money question. When the sheet has a Feud tab, it's used instead of the built-in questions.

For players whose phone is in Spanish (🌐), add **Question (Spanish)** and **Answer 1 (Spanish)** to **Answer 8 (Spanish)**. The TV doesn't use them; an empty cell shows the English.
The phone shows the question once it's on the TV, and only the answers that are up. In Fast Money it isn't on the phone of the player who's waiting in the other room.
When the TV hasn't been told who's playing ("Somebody else"), the question is behind a button instead.

**Sounds:** each one has a built-in version. To use your own files, put them in `public/sounds/feud/` and list them in `config.json`, for example
`"sounds": { "ding": "/sounds/feud/feud-ding.mp3", "strike": "/sounds/feud/feud-strike.mp3" }`.
Sound names: `intro` (loops on the setup screen and when somebody wins), `faceoffMusic` (every round, while the two players come up for the face-off; `faceoffMusicVolume` sets how loud, 0–1, default 1), `roundMusic` (quiet background music from the question until the round is won; `roundMusicVolume`, default 0.2), `buzz` (a phone buzzes in during the face-off; without it, the shared buzz sound is used), `ding` (answer revealed), `strike` (the big X), `roundWin`, `youSaid` (a Fast Money answer is shown, before its points), `duplicate` (Fast Money "Duplicate!" button), `tick` (last 5 seconds of Fast Money), `timeUp`, `fanfare`.
Left empty, `faceoffMusic` and `roundMusic` use the intro song, which then plays on from one to the other and only gets quieter. `"off"` is no music.

The players' phone screens are in `shared/phones/PhoneEntry.jsx` (the same buzzer as Jeopardy).

## Files in this folder

| File | What it is |
| --- | --- |
| `FeudApp.jsx` | the TV screens |
| `FastMoney.jsx` | Fast Money on the TV |
| `Remote.jsx` | the host remote (the host's phone) |
| `FastRemote.jsx` | Fast Money on the host remote |
| `phone.js` | what a player's phone says: whose turn it is |
| `game.js` | the rules (no screens), whose turn it is included |
| `ears.js` | Fast Money by voice: from the microphone to words |
| `heard.js` | from those words to the answer, and which survey answer it is |
| `Solo.jsx` | playing alone on a phone |
| `content.js` | loads the questions |
| `sounds.js` | built-in sounds and playing your own files |
| `feud.css` | styles |
| `config.json` | settings and sounds |
| `questions.json` | the built-in rounds and Fast Money questions |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

Sound files go in `public/sounds/feud/` and are listed in `config.json` under `"sounds"`. An empty name (`""`) uses the built-in sound.
