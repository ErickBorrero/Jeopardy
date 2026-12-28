# Pyramid

The classic TV game: teams of two, one gives clues, the other guesses, and the clock is running.

**Open it:** `/?game=pyramid`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=pyramid&play=phone`, or **▶ Play on this phone** on the home screen. It's the
Winner's Circle with the computer as your clue-giver: it lists things, you type what they have in common.
The screen is `Solo.jsx`, and `solo.js` decides whether a typed answer is close enough.

## How it plays

- **Teams of two.** Everyone scans in, and the setup screen pairs them up. Tap two players to swap them, or
  shuffle. With an odd number of players, one team has three.
- Each team has its own words: **Regular**, **Kids** or **Spanish**. The pyramid shows each team the categories
  from its own set, so a kids team can play against the grown-ups. A Spanish team's phones are in Spanish.
- **A round:** the team picks a category and decides who gives the clues, on their phones. It alternates by
  itself if they don't choose. When the clock starts, the words show up on the clue-giver's phone (and the host
  remote) only. 7 words, 30 seconds, a point each. A passed word comes back if there's time.
- **The host** starts every round from the host remote and marks each word: **Right**, **Pass** or **Bad clue** (the word
  is out). On the result screen, tapping a word corrects it.
- **The TV can do all of that too**, also when no host remote is connected or it drops off in the middle of a round. The
  players' phones can't: a team only picks its category and who gives the clues.
- **A clue-giver without a phone** can hold the host remote.
- **A tie** at the end: the tied teams each play one more category, until somebody is ahead.
- **Winner's Circle:** the top team has 60 seconds for six boxes. The clue-giver lists things ("a couch, a
  stool…") and the partner names the category ("Things you sit on"). All six wins the big prize.
- Both timers, the number of rounds, and skipping the Winner's Circle are on the setup screen. The choices in
  those menus, and the prize money, are in `config.json`.

Host keys: **Enter** next step · **→** right · **P** pass · **X** bad clue · **Space** pause · **S** switch the
clue-giver · **?** how to play · **U** undo. Test screens: `/?game=pyramid&demo=howto`, `&demo=pick`,
`&demo=ready`, `&demo=play`, `&demo=result`, `&demo=circle`, `&demo=circlewin`, `&demo=over`.

## Categories

From the sheet's **Pyramid** tab, or from `words.json`. `sheet-starter.csv` has all the built-in ones, ready to import.

| Column | What goes in it |
| --- | --- |
| `Set` | blank for regular, `Kids` or `Spanish` |
| `Round` | blank for the main game, `Winner's Circle` for the bonus round |
| `Category` | the name on the pyramid ("Life's a Beach"). Winner's Circle: what the partner has to say ("Things you sit on") |
| `Description` | what the words have in common ("Things you see at the beach"). Main game only |
| `Word 1` … `Word 7` | the 7 words. Winner's Circle: at least 3 examples, which are the computer's clues when playing alone |

A set needs at least 6 categories for a round in the sheet. Otherwise that round uses the built-in ones. A row
without enough words is skipped, and the setup screen says how many were.

The sheet has the regular and Spanish categories, the same ones as `words.json`. It has no kids rows, so that set plays
the built-in ones. A new category goes in the sheet, and in `words.json` and `sheet-starter.csv` too, because the game
uses `words.json` when it can't reach the sheet.

Categories nobody has seen yet come up first. Once they've all been played, the next ones come from the quarter that was
played longest ago. With 183 regular categories and six in a game (two teams, three rounds), that's 30 games before one
comes back, and then at least 22 games between two times. Each browser remembers for itself (`pyramid-used` in its storage), so the TV, a
phone that plays alone and the test version don't know about each other's games.

## Sounds

Put mp3s in `public/sounds/pyramid/` and list them in `config.json` under `"sounds"`. An empty name (`""`) uses
the built-in sound; music without a file is silent. `"file.mp3#t=START,END"` plays part of a file (seconds), and
`"musicVolume"` sets how loud each file is (0 to 1). It has two more: `cheer` and `fireworks`, for the shared crowd
and fireworks. They're turned down here, because at full volume they drown out the first 8 seconds of the outro.

| Slot | When it plays |
| --- | --- |
| `intro` | music: loops on setup and How to play. If it's the same file as `pickMusic`, it plays on until the clock starts |
| `pickMusic` | music: loops while a team picks a category and gets ready, until the clock starts. The same before the Winner's Circle |
| `pick` | a category is picked |
| `start` | the clock starts |
| `think` | music: loops while the clock runs in a round |
| `right`, `pass`, `foul` | a word is right, passed, or taken away for a bad clue |
| `tick` | each of the last 5 seconds |
| `timeUp` | time runs out |
| `perfect` | all 7 words |
| `tie` | a tie-breaker starts |
| `circleIntro` | the Winner's Circle comes up |
| `circleMusic` | music: loops while the clock runs in the Winner's Circle |
| `circleRight` | a box is guessed |
| `circleWin`, `circleLost` | all six boxes, or not |
| `winner` | music: the outro, once, on the winner screen, along with the shared crowd cheer and fireworks. Alone on a phone: for all six boxes |

Erick's own files, trimmed so they start right away and go around cleanly:

| File | What it is | Slots |
| --- | --- | --- |
| `intro-music.mp3` | `download.mp3`, without the 3-second sound and the silence before the song | `intro`, `pickMusic` |
| `round-music.mp3` | "Elevator Music" by aeiouFU, made louder (the original is very quiet) | `think` |
| `correct-answer.mp3` | the Windows 2000 ding | `right`, `circleRight` |
| `winners-circle-music.mp3` | "Tense music from game show" | `circleMusic` |
| `winners-circle-win.mp3` | `m-winner-10.mp3`, a little louder | `circleWin` |
| `winners-circle-lost.mp3` | `mus_wawa.mp3`, made louder | `circleLost` |
| `outro-music.mp3` | the full theme of The $100,000 Pyramid (2016) | `winner` |

## Files in this folder

| File | What it is |
| --- | --- |
| `PyramidApp.jsx` | the TV screens |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote (the host's phone) |
| `Solo.jsx`, `solo.js` | playing alone on a phone |
| `parts.jsx` | the pyramid, the clock and the rules text, shared by those |
| `game.js` | the rules (no screens) |
| `content.js` | loads the categories |
| `sounds.js` | built-in sounds and playing your own files |
| `pyramid.css` | styles |
| `config.json` | settings and sounds |
| `words.json` | the built-in categories |
| `sheet-starter.csv` | the built-in content, ready to import into the Google Sheet |

`tests/pyramid.test.js` checks the rules and the built-in categories, and `tests/pyramid-sounds.test.jsx` a whole
game with its songs, together with all the others: `npm test`.
