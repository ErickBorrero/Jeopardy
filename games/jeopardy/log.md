# Jeopardy: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **The kids' version, with Family Feud:** on the test version since 2027-01-01. Still to hear how the kids like it, and how it goes on the TV with real phones. Choices Claude made that aren't confirmed: every game is a new mix of six categories, kids get 30 seconds for a clue and 60 for the Final (20 and 30 in the regular version), the dollar values and the rules are the same, and kids start with one phone per team.

## Roadmap

Nothing that is only about this game.

## Work log

- **2027-01-01** (12:26 PM ET, by voice) On New Year's Eve the kids liked playing these games by themselves, and even hosting. Erick wants a kids' version of Jeopardy and Family Feud with "easier questions or categories". Kids "can form their own teams", with "one buzzer per team", and nothing changes for the host. Built for both games (fa6853b to d0ff86e). What's only about Family Feud is in [its log](../feud/log.md).
  - For kids there were only seven Disney and movie boards, in one list with the regular ones.
  - Now the setup screen starts with a switch, Regular or Kids. Kids get six easy categories out of 48, other ones every game, with 16 Finals. "Different categories" swaps them before the game starts. The seven boards are in the kids' version too.
  - The kids have more time: 30 seconds for a clue and 60 for the Final. The rest is the same game, for the host too. For kids who can't read yet, "Not reading clues" at the top makes the TV read them out loud. That was there already.
  - Kids start with one phone per team, on the same screens as in Family Feud. The regular version has that under "Teams", and it's off there until somebody picks it. New for both: the next game starts with the same teams and phones.
  - The kids' questions are in the Google Sheet, in a new tab called "Kids Mix", so they can be changed there. The "Boards" tab has a new "Set" column, with "Kids" for the seven boards. The live site uses neither yet.
  - It's also on a phone without a TV, with a best score of its own.
  - Fixed on the way: when people had typed in their team's name as their own, the phones said "Ninjas (Ninjas) buzzed in".
  - 34 new checks for both games, 1,420 in all, and they pass. 37 mistakes were put in on purpose, and all were caught. The Google Sheet can't be reached from the cloud computer, so Netlify checks it when it builds the test version. Both games were played in a real browser with the TV, a phone for each team and the host's phone, and alone on a small phone. The 12 other games opened without errors. Not tried on real phones.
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
