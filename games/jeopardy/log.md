# Jeopardy: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Kids mode, with Family Feud** (asked 2027-01-01): easier questions, and kids can make their own teams and host themselves. 48 Jeopardy categories with 16 Finals are written, and so is a Regular / Kids switch on the start screen. It wasn't on `pending-changes` yet when the log moved here.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-24** Added two boards to the Sheet for that night's game, because the family had already played a good number of the boards, mostly the Disney ones: "Disney Favorites 1" (Frozen, Toy Story, Moana, Ratatouille, Tangled, Encanto) and "Disney Favorites 2" (Inside Out, Coco, Zootopia, Ice Age, Disney Villains, Name That Movie). No answers repeat from the older Disney boards. The Spanish hasn't been looked over by a Spanish speaker. For later boards: they're a big Disney family and like the modern animated movies, but didn't care much for Monsters, Inc., so leave it out. No code changed. The live Sheet check couldn't run from the cloud.
- **2026-12-23** On Spanish phones, the answer shows only after the TV shows it, and a Daily Double clue only after the wager.
- **2026-12-13** Added a button that turns off the lock for buzzing too early. The clue timer now starts when buzzing opens, not when the clue appears. Added four boards: "Noche en Español", "Disney+ Frozen & Friends", "Disney+ Pixar Party" and "Disney+ Shows & Heroes".
- **2026-12-12** Host phone remote that shows the answers without putting them on the TV.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-jeopardy.md

Part of [[jeopardy-project]] (shared repo with [[game-family-feud]] and [[game-millionaire]]).

#### Work log
- (before 2026-12-12) Moved hosting to Netlify with categories/questions managed from a Google Sheet — why: easier updates than pushing to GitHub each time.
- (before 2026-12-12) Added phone buzz-in via PeerJS (chosen over Firebase) — wanted it easy to revert if it didn't work.
- 2026-12-12 Host phone remote that shows answers without revealing them on the TV — pushed to main.
- 2026-12-13 Asked for a toggle to turn off the penalty/lockout for buzzing before buzzing opens. Added a "🔒 Early-buzz lock on / 🔓 off" button in the Jeopardy TV top bar: remembered on that computer, works mid-game, phones follow it right away (off = an early tap does nothing; turning it off frees a phone that's mid-lock). Family Feud keeps its early-buzz lock. Tested with a phone on a local PeerJS server. Pushed to main as 33a1bf9 with the user's OK (Netlify deploy). Left off: try it on game night with real phones.
- 2026-12-13 Asked for a Spanish board and more Disney+ kids boards. Added 4 board tabs to the sheet (no code change) and listed them in the Boards tab: "Noche en Español" (all-Spanish: geografía, comida, música, historia, animales, dichos), "Disney+ Frozen & Friends", "Disney+ Pixar Party", "Disney+ Shows & Heroes". Each checked with the game's board parser (6×5, one Daily Double, Final). Live now via the board picker.
- 2026-12-13 Asked for the clue timer to start when buzzing is unlocked, not when the clue shows. ClueModal.jsx: with phone buzzers on, the clock and think music wait until buzzing actually opens (after the random opening delay), then keep running through wrong answers/re-opens. No phones or Daily Double: starts when the clue shows, as before. Tested with a phone on a local PeerJS server (clock held at 20 until Space, then counted down). Pushed to main as 85faae4 (with the Wavelength fix) with the user's OK (Netlify deploy). Left off: try it on game night with real phones. The Windows PC's local copy is behind (still at an older commit).
- 2026-12-23 Spanish on a player's phone, asked for by the user (see [[worklog-family-games]]): categories, the open clue above the buzzer, Final Jeopardy; the answer shows only after the TV shows it, and a Daily Double clue only after the wager. The host remote shows the Spanish answer under the English one. Sheet columns: Category / Clue / Answer (Spanish) on every English board. NOT pushed yet (ce09c04, goes out with Battleship).
