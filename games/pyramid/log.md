# Pyramid: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Pyramid:** Erick to listen to the songs on the TV. Claude set the volumes by measuring, not by ear; they're under `musicVolume` in the game's config. How the game was built is in its README, because these notes only have the plan.
- **Pyramid, only the host runs the rounds:** Erick to try it with real phones and the host remote.
- **Pyramid's new categories:** Claude wrote all 415, so tell Claude which ones to change or take out. That can be done right in the Sheet's "Pyramid" tab too.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-27** (typed, 9:50 PM) Erick: "In pyramid, I want to take away the option for a team to start the rounds. They can pick the categories and who gives clues, but starting should be for the host or the main screen."
  - It only happened when no host remote was connected: then the clue-giver's phone had "Start the clock", Right and Pass, and the whole team's phones had "Next" after a round.
  - Claude first took off only the start (9a879dd) and asked about the rest. Erick, 9:53 PM: "Take those off as well. We will always have a host." So all of them are gone (5230ece).
  - **Now a team's phones only pick the category and who gives the clues.** The clue-giver still sees the words. The TV takes nothing else from a player's phone, so a phone that still has the old page open can't start or mark anything either.
  - The host remote and the TV keep all their buttons. If the host remote drops off in the middle of a round, the TV carries on.
  - On the TV, the screen before a round says "No host remote is connected, so start the clock and mark the words here." when that's so. The phones always say "The host starts the clock.", in Spanish too.
  - Playing alone on a phone hasn't changed.
  - On the test site since 10:13 PM (cb71ff2), and live since 2026-12-27, 11:28 PM ET (f60e5f4), when Erick said to push it.
  - A new check, `pyramid-host.test.jsx`: two phones send the TV everything a host can do, before, during and after a round and in the Winner's Circle, and nothing changes. The host remote drops off in the middle of a round there too. The first two pushes never came up on the test site, most likely because that new check had a mistake in it (it looked for the team's name on the setup screen, where it's only a hint in the box).
  - The checks weren't run on the cloud computer when this was built, because the games' packages weren't installed for this. Netlify ran them all when it built the test site, the Google Sheet's too, and they passed. The new check hasn't been tried against the old code to see it fail.
  - Claude played a round from the TV on the test site (start, Right, Pass, time up, next team). Not tried: a real TV, real phones and a real host remote, because Claude's browser can't connect phones.
- **2026-12-27** (voice call, 9:13 PM) Erick: the family sees too many repeats in Pyramid's categories. He asked for a lot more regular ones and, as Claude heard it, Spanish ones ("trash" in the call's text), not kids, and for the game not to repeat them that often.
  - **The Google Sheet has a "Pyramid" tab now**, live since 9:26 PM: 183 regular categories (it was 40) and 159 for the Winner's Circle (36), and 104 Spanish ones (26) and 95 (24). 415 of them are new. Claude opened the live game and it says "Categories from your Google Sheet", with those numbers at the bottom of the setup screen.
  - The tab holds the old ones too, because a set that's in the Sheet replaces the built-in one. It has no kids rows, so kids still plays the 26 and 24 built-in ones.
  - Claude wrote the categories, and nobody has looked them over yet. The Spanish ones are written for Spanish speakers and not translated (a telenovela, a quinceañera, El Chavo del 8, and sayings as names).
  - The same ones are in `words.json` and `sheet-starter.csv` (ca7182b), for when the game can't reach the Sheet.
  - **Why it repeated so soon:** there were only 40, and a normal game takes six, so the seventh game had old ones. From then on the same six came back together. The game also remembered only 200 categories, with all the sets and the Winner's Circle counted together.
  - **The new picking** (57f065b, on the test site since about 9:37 PM, live since 2026-12-27, 11:28 PM ET, with f60e5f4): ones nobody has seen come first. After that they come from the quarter that was played longest ago, and the game remembers all of them. A regular category comes back after 30 games at the earliest, and then stays away for at least 22 games. Spanish: 17, then 12. Kids: 4, then 2. A normal game is two teams with three rounds each.
  - Each browser remembers for itself, so the TV, a phone that plays alone and the test site don't know about each other's games.
  - Erick typed "Dont do the checks" at 9:23 PM, for this work, so nothing was run on the cloud computer before the push to the test site. There's a new check in `pyramid.test.js` that plays 150 games in all the sets and counts, and Netlify runs it with the others when it builds the test site. That build came up, so all the checks passed there, the Google Sheet's too. Claude also saw the new picking at work on the test site with the kids' set.
  - `tests/live/sheet.test.js`: Pyramid is off the list of games without a tab, so a build stops if the tab goes missing.
- **2026-12-24** Added the seven songs and sounds Erick picked, taken from the PC copy (889d87f, live the same day when he said push). One intro song plays from the setup screen until the clock starts, without starting over. Elevator music plays in the rounds, tense music in the Winner's Circle, and a Windows ding on every right answer in both. The Winner's Circle has a win sound, and a "wawa" when it's lost. A regular round can't be lost, so the wawa plays only there. The 2016 theme is the outro on every winner screen, along with the cheer and the fireworks. Those two are turned down in Pyramid only, because at full volume they covered the first 8 seconds of the theme. The first 6 seconds of the intro file are cut: a short swell in another key, then silence. The built-in tick and time's-up buzzer are louder, so the songs don't cover them. Nine moments still use built-in sounds (the README has the list). The Google Sheet couldn't be checked from the cloud.
- **2026-12-23** Made because someone asked for it. The plan: teams of two like the TV show, played mostly out loud with a host phone running it. Each pair picks who gives clues and who guesses, and only the clue-giver's phone shows the words. The host phone runs the timer (30 seconds by default) and marks right or pass. The TV shows the pyramid and the score. It ends with a Winner's Circle round, and has kids and Spanish word sets.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-pyramid.md

Repo: [[jeopardy-project]] — roadmap: [[roadmap-family-games]]

- New game for the family game night repo: Pyramid ($10,000 Pyramid), made because someone requested it
- Format: teams of two, like the TV show; play is mostly verbal, with a host phone for the person running the game
- Everyone scans in on their phones; within each team of two, players pick on their phones who is clue-giver and who is guesser; the clue-giver sees the secret words on their own phone; after that, phone interaction stays minimal
- Host phone runs the round timer (default 30 seconds, length adjustable in the start menu) and marks each word right or pass; the TV shows the pyramid of categories and the score
- They will always have a host, so teams' phones only pick the category and who gives clues; starting rounds, marking words and moving on are only for the host or the main screen
- Include the Winner's Circle bonus round at the end, plus kids and Spanish word sets like the other games

#### Log
- 2026-12-23: started planning the game; no build yet
