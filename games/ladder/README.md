# Word Ladder

Change one letter at a time to turn the first word into the last one: COLD → CORD → WORD → WARD → WARM. (Lewis Carroll's puzzle, which he called Doublets.)

**Open it:** `/?game=ladder`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**Modes** (picked on the setup screen)

- **Take turns**: everybody changes the same word, one team after the other. Whoever lands on the last word gets the points.
- **Race**: every team gets the same two words and builds its own ladder on its phones. The first to finish gets the points. The TV shows how many letters each team has in place, but not its words. Every team needs a phone. A word that doesn't count locks the team for 1.5 seconds. A hint shows which letter to change and locks the team for 10 seconds.
- **Solo**: 3, 5 or 10 ladders, no clock. Three stars for the shortest way, two for up to two steps more, one for getting there. A hint costs a star. Play on a phone or on the TV.

**On a phone, without a TV:** `/?game=ladder&play=phone`, or **▶ Play on this phone** on the home screen. Solo, or two players passing the phone.

**Every step** changes exactly one letter, has to be a real word, and can't be a word already used in that ladder.

**Points**: 100 for an easy ladder, 200 for a medium one, 300 for a hard one (`points` in `config.json`). The first team to reach the goal picked in setup (300 to 2,000) wins. "Start easy, get harder" plays two easy ladders, two medium ones, then hard ones; kid-friendly words stay on medium.

**Teams**: phones pair up into teams of two as they join, and an odd one out plays solo. Players can be moved in setup, or pick "Everyone for themselves". Partners alternate, but either phone can play the team's turn. A team without a phone plays on the TV.

**Keeping a ladder moving** (Take turns): nobody wants to leave the word one step from the end, so careful players could dodge forever. Two rules stop that:

- Pass, or run out of time, and the next team gets an extra step.
- Overtime (a checkbox in setup, on by default): two steps past the shortest way, every turn becomes two steps, and one more every 4 steps after that.

A ladder scores nothing if there's no way left to the last word, if everybody passes twice in a row, or after 40 steps.

**The host** starts every ladder and goes on to the next one, from the host remote (📱 Phones → Host remote) or on the TV. The players' phones can't: they play words, pass on their own turn, and in a race or solo take a step back or ask for a hint. The host remote also shows the shortest way on from here, lets in a word that isn't on the list, pauses, skips and undoes. The game checks every word by itself, and when no host remote is connected, or it drops off in the middle of a ladder, the TV has all it takes to go on.

**Keys** on the TV: Enter start / next · Ctrl+Z undo. When a word is played on the TV: ← / → pick the letter, type the new one, Enter plays it.

**Test shortcuts**: `/?game=ladder&demo=howto`, `turns`, `overtime`, `race`, `solo`, `result` and `winner` (a demo game is never saved).

## Pairs from the Google Sheet

Add a tab named **Word Ladder** to the Google Sheet (`sheet-starter.csv` has the built-in pairs in the right format):

| Column | Meaning |
| --- | --- |
| First word | 3, 4 or 5 letters |
| Last word | The same number of letters |
| Set | Blank for the regular words, `Kids` for the kid-friendly ones |

The game works out how many steps a pair needs, and so how hard it is. The setup screen lists any pair with no way through. A set with no rows in the sheet uses its built-in pairs. Pairs can come up either way around (WARM → COLD), and recently played ones wait until the others have been used.

## The word list

`words.json` has every 3 to 5 letter word players may use (about 19,000), without crude ones. Hints and "It can be done in…" only use everyday words, so a rare word can sometimes beat them. To add or remove words, use `extraWords` and `blockedWords` in `config.json`, e.g. `"extraWords": ["EMOJI"]`. Where the list comes from is in `words-copyright.txt`.

## Sounds

Put mp3s in `public/sounds/ladder/` and list them in `config.json` under `"sounds"`. An empty name (`""`) uses the
built-in sound; music without a file is silent. `"file.mp3#t=START,END"` plays just that part (seconds).

Any slot can have a list of files. Songs play one after the other. `step` climbs its list, one file for each step up the
ladder (then it stays on the last one), and `star` has one for each star. Any other list takes turns.

| Slot | When it plays |
| --- | --- |
| `intro` | music on the setup and how-to-play screens, looped |
| `think` | music while a ladder is being played, from "go" on. It waits during a pause, and the next ladder carries on where it left off |
| `raceMusic` | the same in a race, from the top each time. Empty: `think` |
| `overtimeMusic` | the same once overtime begins. Empty: `think` |
| `roundStart` | two new words |
| `count`, `go` | each of 3, 2, 1, and the start |
| `step` | a good step, a note higher each time |
| `oneAway` | after a step that leaves just one letter to go |
| `wrong` | a word that doesn't count |
| `pass` | a team passes |
| `hint`, `back` | a hint, or a step taken back (race and solo) |
| `tick` | each of the last 10 seconds |
| `timeUp` | a turn or a race runs out of time |
| `overtime` | overtime begins |
| `roundWin` | somebody lands on the last word |
| `star` | solo: each star of a finished ladder, as it pops up |
| `noWinner` | a ladder nobody finished |
| `winner` | music at the end of the game, along with the shared crowd cheer and fireworks |

Played right on a phone, the music stops when the phone is put away and carries on afterwards.

`musicVolume` sets how loud any of them is, from 0 to 1 (a slot without a number is 1). It has two more: `cheer` and
`fireworks`, for the shared ones. They're turned down here, because at full volume they drown out the winner song. iPhones
play music at full volume whatever it says, so the songs themselves are a little quieter than the sounds.

Everything is public domain, CC0 or MIT, so it's free to use on the site. The sounds are made out of notes in C major, the
key of the songs, so they blend with them. With other songs they may clash.

| File | What it is and where it's from |
| --- | --- |
| `intro-music-1.mp3` | "Happy Whistling Ukulele", Rafael Krux |
| `intro-music-2.mp3` | Scott Joplin's "The Entertainer", Kevin MacLeod |
| `round-music-1.mp3` | "And Just Like That", Bryan Teoh |
| `round-music-2.mp3`, `round-music-3.mp3`, `round-music-4.mp3` | "Ukulele Song", "Fancy Family" and "Silly Boy", Rafael Krux |
| `race-music.mp3` | "Rush" |
| `overtime-music.mp3` | "Old Time Piano Slow Car Chase", Kevin MacLeod |
| `winner-music.mp3` | "Wakka Wakka", Bryan Teoh |
| `two-new-words.mp3`, `countdown.mp3`, `go.mp3` | a run up the xylophone, then marimba and xylophone |
| `step-01.mp3` to `step-11.mp3`, `step-back.mp3` | xylophone and marimba |
| `one-letter-away.mp3` | strings and timpani, holding their breath |
| `not-a-word-1.mp3` to `not-a-word-3.mp3` | a boing, a trombone, and two coconuts |
| `pass.mp3`, `hint.mp3`, `clock-tick.mp3`, `clock-tock.mp3` | a whoosh, a celesta, and two wood blocks |
| `time-up.mp3`, `overtime-bell.mp3` | an alarm clock and a boxing bell |
| `ladder-finished.mp3`, `star-1.mp3` to `star-3.mp3` | up the xylophone to a ta-da with applause, and glockenspiel dings |
| `nobody-finished.mp3` | down a slide whistle, a crash, and a sad trombone |

The songs are from [FreePD](https://archive.org/details/freepd) (CC0). The sounds were made for this game with the instruments
of [FluidR3 GM](https://packages.ubuntu.com/noble/fluid-soundfont-gm) by Frank Wen and others (MIT license), and the crash is from
[Red Library: Crashes](https://archive.org/details/Red_Library_Crashes), USC sound effects archive (CC0).

## Files in this folder

| File | What it is |
| --- | --- |
| `LadderApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `parts.jsx` | tiles, the letter picker and clocks, shared by those three |
| `game.js` | the rules (no screens) |
| `words.js`, `words.json` | the word list, and finding a way between two words |
| `content.js`, `pairs.json` | loading and picking the pairs |
| `sounds.js` | built-in sounds and playing your own files |
| `ladder.css` | styles |
| `config.json` | settings and sounds |
| `sheet-starter.csv` | the built-in pairs, ready to import into the Google Sheet |
| `words-copyright.txt` | where the word list comes from |
