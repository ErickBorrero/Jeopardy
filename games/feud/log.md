# Family Feud: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **One phone per team** (asked 2027-01-01 by voice): a setting for each team to play off one phone as its buzzer. Its code is on `pending-changes` since 2027-01-01 (7d4a7b5), with 14 new checks. Added from the Project's chat when the log moved here, so the thread that built it should write the full entry.
- **Kids mode, with Jeopardy** (asked 2027-01-01): easier questions, and kids can make their own teams and host themselves. 50 Family Feud rounds with 30 Fast Money questions are written, and so is a Regular / Kids switch on the start screen. It wasn't on `pending-changes` yet when the log moved here. Left then: trying it in a browser, adding the questions to the Google Sheet, joining it with the one-phone setting, and all the checks. It also fixes Family Feud's part of the questions that come right back (Roadmap in `docs/log.md`).
- **Family Feud:** Erick to try Fast Money's two-step reveal on the test version, with the TV and the host phone. He wasn't sure that it should end at 200 points ("I think"). Is it right that the second player doesn't play when the first one gets there alone?
- **Family Feud:** Erick to listen on the TV if the intro song at the start of every round is too loud to call the names over. It's as loud as on the setup screen (`faceoffMusicVolume` in the game's config, now 1).
- **Family Feud:** choices Claude made that aren't confirmed: when neither face-off player is on the board, the next in line on each team get a try; a player's name can be skipped or set to sit out; the clock is still 20 and 25 seconds (`fastMoneySeconds` in the game's config).

## Roadmap

Nothing that is only about this game.

## Work log

- **2027-01-01** (11:04 AM ET, by voice) Erick played Fast Money. The voice listening doesn't work, because it hears the host reading the question. Typing in all the answers at the end of a round "worked great" and stays. He wants the reveal in two steps like on the show, first what the contestant said and then the points, and "if they reach 200 points, the game should just end. I think." Built in 2c98fdc.
  - Why the points came up together with the answer: on the host phone, tapping the matching survey answer put both on the TV at once.
  - Now the host phone shows one answer at a time with one big button: "Show the answer", then "Survey says… 38". The game finds the match by itself, in English and Spanish, and the host can tap another one first. Without a host phone it's the same on the TV: a button, Space, or a click on the answer.
  - At 200 points the reveal stops, and the answers that weren't shown stay covered. The last points stay up for 1.5 seconds before the song, the cheering and "WIN FAST MONEY!". If the first player gets there alone, the second one doesn't play and their phone says to come back. That's real: with the best answer every time, one player gets there in about 3 out of 4 draws of the built-in questions. The rule is one line in `fastScore` (`games/feud/game.js`).
  - The voice code and its checks are out. They're in git at 3d16faa.
  - Also fixed: Enter in the first box sent in all five answers, two Spanish answers matched the wrong one on the survey, and the last screen said "It's a tie!" after winning Fast Money at 0 to 0. The board is bigger on a big TV.
  - 1,353 checks passed, and so did the test site's build with the Google Sheet. 26 old behaviors and mistakes were put back one by one, and all were caught. Played in a real browser with the TV, four phones and the host phone, and the 13 other games opened without errors. Not tried on real phones. Picture: `feud/fast-money-two-steps.png` in the project files.
- **2026-12-25** Erick asked if any music plays while the two players come up for the face-off, and wants the intro song there at the start of every round (9cf2fd5, live the same day when he said push). It did play there, in every round, but only at 20% volume.
  - Now it plays as loud as on the setup screen until the question shows, and then drops to the same 20% as before. The next round starts it from the top. How loud: `faceoffMusicVolume` in the game's config (now 1). `faceoffMusic` can hold a song of its own.
  - Also fixed: the sound button didn't stop the song on the setup and winner screens, and after a refresh in the middle of a round the music stayed away.
  - 6 new checks. Measured in a real browser, not heard on the TV.
- **2026-12-24** Fixed what went wrong at game night (3d16faa, live the same night). Erick couldn't tell who was facing off, it seemed to cycle, and then that player's buzz didn't work. He had to work out himself who was next while a team played, and typing the Fast Money answers live was too fast.
  - Causes: who faced off came from the phones connected at that second, so a phone going to sleep changed who was up. Buzzing also opened up to 2 seconds after the question, while the phone said to buzz right away, and an early tap locked it.
  - Now each team has a fixed player order that belongs to the game. The TV, the host remote and every phone say whose turn it is, in the face-off and while a team plays, and it moves on by itself. Players without a phone can be added on the setup screen.
  - Fast Money: nobody types while the clock runs. The host presses Next, and checks or types the answers on the host phone before the reveal (Erick's backup idea). Voice, his first choice, is in too: the host's phone is the microphone, and Chrome on the TV computer writes the words down. It sends the sound to Google while it listens.
  - Erick's words were "very clear on rotating the people on Fast Money". Claude took that as the face-off and made both clear.
  - 33 new checks. Whole games were played in a real browser, the voice part with a stand-in for Google's speech service. Not tried on real phones.
- **2026-12-23** Questions now come from the Sheet's "Feud" tab: 45 rounds and 25 Fast Money questions, in English and Spanish. On Spanish phones, Fast Money questions sit behind a "Soy yo" button so the second player doesn't see them early. Fixed the crash when going to Fast Money during a face-off.
- **2026-12-12** First version. Erick chose generic TV-style survey questions over family ones. It has Fast Money, phone buzzers for the face-off, sound effects, and doubled and tripled rounds.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-family-feud.md

Part of [[jeopardy-project]] (same repo as [[game-jeopardy]]).

#### Work log
- 2026-12-12 Built first version: generic TV-style survey questions (not personalized), Fast Money, phone buzzers for face-off, sound effects, doubled/tripled rounds — built in the same repo as Jeopardy. Finished and pushed to main/Netlify.
- 2026-12-23 Spanish on a player's phone, asked for by the user (see [[worklog-family-games]]): the question once it's on the TV, and the answers that are up. Fast Money questions sit behind a "Soy yo" button so the second player doesn't see them early. Added a "Feud" tab to the Google Sheet (there was none) with the 45 rounds and 25 Fast Money questions in English and Spanish; the game now reads its questions from there. Also fixed an old crash: going to Fast Money during a face-off broke the TV screen (still live until the push). NOT pushed yet (ce09c04, goes out with Battleship).
