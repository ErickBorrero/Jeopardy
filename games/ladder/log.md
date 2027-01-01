# Word Ladder: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Word Ladder:** Erick to listen to the new songs and sounds on the TV. Claude picked them and set the volumes by measuring, not by ear; they're under `musicVolume` in the game's config. iPhones ignore those volumes, so the music is louder there.
- **Word Ladder:** two rules Claude added aren't confirmed: passing gives the next team an extra step, and "overtime" gives extra steps when a ladder drags on. The "Word Ladder" tab isn't in the Google Sheet yet (rows are ready in `sheet-starter.csv`).
- **Word Ladder, only the host starts the ladders:** Erick to try it with real phones and the host remote.
- **Word Ladder's new points and hint:** Erick to try them with real phones and the host remote. Do 50, 50 and 20 feel right?

## Roadmap

- Word Ladder: a different word set for each team in Race (kids against adults), like Chain Reaction has.

## Work log

- **2026-12-27** (voice call, 10:17 to 10:21 PM) Erick: the scoring punishes whoever does the work, because only the player who lands on the last word gets points. The two partners on a team clash, because both try to submit at the same time instead of talking it out. And he wants a button on the host's phone and the main screen that gives a player a hint: which letter to change, not what to change it to, for about 20 points.
  - **Take turns:** every word that gets closer to the last one earns 50 points, and the word that finishes the ladder 50 extra. A word that gets no closer earns nothing. The TV and the phones show the points as they're earned, and Undo takes them back. Agreed on the call.
  - **Teams of two are gone** from Take turns and Race. Everybody plays for themselves. A game that was saved with teams still opens, and a TV that remembers "teams" opens with players.
  - **The hint button** is on the host remote and on the TV, only in Take turns. The letter lights up on the TV and on the player's phone.
  - **A race** can have any number of players, each with a phone. The TV has a lane for each: up to four next to each other, more in two rows, tried with 10 and 12. It scores as before, the first one there gets 100, 200 or 300 (Claude's pick, Erick was told).
  - Claude's picks:
    - "Closer" means fewer steps left than before the word, counted with everyday words and with all 19,000 words the game knows. One of the two is enough. With only the full list, 1 in 6 steps on the way that the game itself shows would have earned nothing.
    - In a turn of several steps, going away and coming back doesn't count.
    - When nobody finishes a ladder, the points for its words stay.
    - When somebody reaches the goal in the middle of a ladder, it's played to its end, and then whoever has the most points wins. Level at the top: one more ladder. In simulated games that happened in about 1 of 6.
    - A hint can take a score below zero, so it always costs the same. One for each word, and it's gone when the turn passes on.
  - The goals in setup stay at 300 to 2,000. In simulated games 1,000 points took about 5 ladders with two players, 7 with four, 10 with six and 13 with ten.
  - Passing and overtime are as they were. Leaving the word one step from the end still helps the next player, but only by 100 points instead of the whole ladder.
  - The player colors go up to 12 now (there were 6).
  - New checks: `ladder-points.test.jsx`, 20 of them. Only the last word scoring, a free hint, a tie that ends the game, and points for going away and coming back were each put into the game to see them fail. `ladder-host.test.jsx` failed on the confetti, which kept the test site from building since 42df3ef. That's fixed too.
  - On the test site since 10:51 PM (147e6be; f60e5f4 after it only makes one check stricter), and live since 2026-12-27, 11:28 PM ET (f60e5f4), when Erick said to push it. 1,273 checks passed on the cloud computer, and Netlify's own, with the Google Sheet, when it built the test site.
  - Claude looked at it there: a ladder from the TV with points, a hint and Undo, the rules, a race with 6, 10 and 12 players, also in a small laptop window, and two players on one phone. On a small laptop window, Take turns has to be scrolled a bit when a word is played on the TV itself. Not tried: a real TV, real phones and a real host remote, because Claude's browser can't connect phones. The checks cover those with pretend phones.
  - Pictures: `ladder-scoring/tv-points-and-hint.png` and `tv-race-with-ten.png`.
- **2026-12-27** (voice call, 10:16 PM) Erick: "same problem as pyramid, where the players can start the rounds themselves and stuff. We need to take that away."
  - Every player's phone had "Start" on the first screen, and "Next two words", "See the winner" or "See your stars" after a ladder. Now only the host remote and the TV have those (42df3ef).
  - The phones say who does it: "The host starts the first ladder.", "The host brings up the next two words.", "The host shows the winner." or "The host shows your stars."
  - The TV doesn't take a start from a player's phone anymore, so a phone that still has the old page open can't do it either.
  - **What stays on the phones** (Claude's reading, as the players' own moves): playing a word, Pass on their own turn, and in a race or solo a step back and the hint.
  - That goes for Solo on the TV too: with a phone in hand, the next ladder still starts on the TV or the host remote. Playing right on a phone without a TV hasn't changed.
  - Claude added a line to "How to play" on the TV: "The host starts every ladder, on this screen or on the host remote." (fbadc2e). It isn't there when somebody plays right on a phone.
  - If the host remote drops off in the middle of a ladder, the TV has all the buttons to go on.
  - On the test site since about 10:50 PM (147e6be, together with the new scoring), and live since 2026-12-27, 11:28 PM ET (f60e5f4), when Erick said to push it. The first two pushes never came up there: the new check stumbled over the winner's confetti, which the pretend browser can't draw. The scoring work fixed that.
  - A new check, `ladder-host.test.jsx`: in Take turns, a race and solo, phones send the TV everything a host can do, before, during and after a ladder, and nothing changes. They still play words, pass, step back and get a hint. The host remote drops off in the middle of a race there too.
  - All 1,273 checks pass on 147e6be, on the cloud computer too. With the old buttons or the old rule on the TV put back, the new check fails. The Google Sheet can't be reached from there; Netlify checked it when it built the test site.
  - Claude started a ladder, skipped it and went on to the next one from the TV on the test site. Not tried: a real TV, real phones and a real host remote, because Claude's browser can't connect phones. What the phones show was only seen in the checks.
- **2026-12-24** Fixed a leftover letter (cf338c8, live the same night). When everybody plays on one screen, the TV or one phone, a letter that was picked but not played was still there for the next player after a pass or when time ran out. Six new checks. Claude found it while adding the sounds, and Erick didn't ask for it.
- **2026-12-24** Erick asked for fun music and sounds, left the choices to Claude, and said to push when done (4574116, live the same day). There are nine songs: two for the start screens, four that take turns while people think, and one each for a race, overtime and the winner. There are 30 sounds: every step up the ladder is a note higher, a word that doesn't count gets a boing, a trombone or two coconuts, and a ladder nobody finishes gets a slide whistle and a crash. The songs are from the FreePD collection on archive.org (CC0), a good place for free songs. The sounds were made from the FluidR3 instrument set (MIT) in C major, the key of the songs. Any slot can have a list of files now. The cheer and the fireworks are turned down in this game, so the winner song can be heard. Solo stars pop up one by one with a ding. Fixed: turning the sound off didn't stop the winner song. Whole games were tested in a real browser (the TV, solo on a phone-sized screen, a race with two phones), but not on real phones.
- **2026-12-22** Nury wanted this one. Take turns changing one letter until the first word becomes the second, always making a real word. Whoever finishes gets the points, and play goes to a point total. Teams of two, with a solo player allowed for odd numbers. It also has Race and Solo, and Adults and Kids words. It can start right on a phone, alone or with two people passing it.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-word-ladder.md

Part of [[jeopardy-project]] (family game night repo). Roadmap: [[roadmap-family-games]].

#### Work log
- 2026-12-22 User's wife wants this game: two words of the same length, take turns changing one letter of the word in the middle, always a valid word, until it becomes the second word. User asked to fully build it. Decided: the person or team that completes the switch gets points, play to a point total; teams of 2, with a solo player allowed for odd numbers; extra modes Race and Solo; word sets Adults and Kids. Built in a cloud clone (/home/claude/jeopardy, branch word-ladder, from 58bf52a), committed there, NOT pushed (waiting for the user's OK). Address ?game=ladder, code in games/ladder/. Additions the user hasn't confirmed: passing gives the next team an extra step, and "overtime" (extra steps per turn when a ladder drags on, can be switched off in setup), because careful players could otherwise dodge the last step forever. Tested with rules tests, simulated phones and a load check of the other games. Left off: user to OK the push (one Netlify deploy), then a "Word Ladder" tab in the Google Sheet (sheet-starter.csv), a try on real phones, and the user's own sounds (all built-in for now).
- 2026-12-22 User wanted to start a game right from the main screen on a phone, like a mobile game, then OK'd the push. Added "Play on this phone" on the menu (?game=ladder&play=phone): solo, or two players passing the phone; also fixed the TV layout running off a phone's screen. Pushed to GitHub main as b23337a, published on Netlify (family-game-night-863, no password). Replaces the "NOT pushed" note above. User said yes to the roadmap item on different word sets per team in Race. Left off: try it on real phones; the passing and overtime rules still unconfirmed; Google Sheet tab "Word Ladder" not added yet.
- 2026-12-27 Decided, replacing the 12-22 scoring and teams of 2: no teams (partners clashed by submitting at the same time), everybody plays for themselves in Take turns and Race; in Take turns every word that gets closer scores 50, plus 50 extra for finishing, because only paying the finisher punished whoever did the work; a hint button for the host's phone and main screen that shows which letter to change (not the new letter) and costs about 20 points.
