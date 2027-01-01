# Bingo: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Bingo's pictures:** live since 2026-12-25, when Erick said to push everything. He hasn't named any to change, or said anything about the seven replaced words (all in `bingo/pictures-before-and-now.png` in the project files). Look at them on the TV once, because Windows draws its own emojis.
- **Bingo:** check that squares no longer mark themselves on Erick's son's phone. Check the music volume and the calling voice on the TV. Erick hasn't said whether he wants a Bingo tab in the Google Sheet.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-25** Erick said on a voice call that a lot of the emojis don't match the word. It's fine, because it's just for fun, but worth a thread to make them match better (4875cd6, live the same day when he said push). Disney was the one that was off: 51 of 54 names only had a hint, like a balloon for Mickey Mouse. In Christmas it was 12 of 48, and Pictures was fine except for one.
  - A picture can be two or three emojis now, with a space in between in `cards.json`: "🐻 🍯" is Winnie the Pooh. The rule Claude went by: somebody who can't read yet hears the word and has to find its picture.
  - Where no emoji fits, Claude took another word: Timon is now Pumbaa, Sulley is Nick Wilde, Lights is Church, Ornament is Mistletoe, Toys is Toy soldier, Mittens is Gloves and Sleigh is Sled. Not confirmed by Erick.
  - The FREE square is a heart in Pictures and Christmas. It was the same present as Present, and nearly the same star as Star.
  - Printed Christmas and Disney cards from before don't fit any more, because of the replaced words.
  - Only emojis from 2019 or before: Windows 10 and older phones show an empty box for newer ones. Codenames' Pictures have two newer ones, Toothbrush and Coin (left alone).
  - Before and now, all in one picture: `/mnt/project-files/bingo/pictures-before-and-now.png`.
  - 8 new checks. A whole Disney game was played in a real browser with a TV, two phones and the host remote. Looked at with the emojis of iPhones, Android and Windows 11, but not on real phones or the TV.
- **2026-12-24** Erick wants Bingo to be a calm, wind-down game. He keeps the background song, which everyone loves, and asked for the missing sounds. Added soft ones for the start, each new ball (four that take turns), BINGO, "not yet" and the winner. They were made from the FluidR3 instrument set (MIT) in C major, the song's key, so they blend with it. Bingo now ends with soft applause and silent fireworks instead of the shared loud cheer. That part was Claude's choice, and emptying the `cheer` slot undoes it. Erick said they seem great and to push, so 1960695 was merged into `main` the same day. Listening page: https://claude.ai/artifact/MF2SLrFmfMcAawSGJCSH8q.
- **2026-12-16** Added automatic calls (every 6 to 30 seconds) and "Everyone gets a BINGO". Fixed two phones sharing one player's card, which looked like squares marking themselves.
- **2026-12-15** Built with Classic, Pictures, Christmas and Disney cards, on phones or printed. Players mark their own squares, kids get help, and the TV reads the calls out loud. Disney is names with an emoji hint, no character art. Erick passed on Spanish lotería. The background music is the first 18.5 minutes of a longer mix, and it dips while the voice talks.

## Older notes, kept whole

The work log above sums these up, and wins where they differ. "Left off" and "NOT pushed" lines are from that day.

### game-bingo.md

Part of [[jeopardy-project]] (same repo as [[game-codenames]], [[game-wavelength]], [[game-labyrinth]]). Roadmap: [[roadmap-family-games]].

#### Work log
- 2026-12-15 User was asked to make Bingo for game night. Choices: card sets Classic 1–75, kids' pictures, Christmas and Disney characters; cards on phones plus printable cards; players tap their own squares, kids get help; extras: different win patterns, play on for 2nd/3rd place, TV reads the calls out loud. Not picked: Spanish lotería, auto-caller. Built in a cloud clone of the repo (from 096b0b4), NOT committed or pushed (waiting for the user's OK). Code: src/bingo/ (game.js rules, content.js sets and cards, BingoApp TV, Phone, Remote, PrintCards, parts, sounds, bingo.css), game/bingo/ (config.json, cards.json); menu entry; ?game=bingo, &print=1, host remote &host=bingo, demos &demo=howto|play|win|check|over with &set=. A card is made from its number, so the host checks a printed card by typing its number (C key or remote). Disney is names plus an emoji hint, no character art. No Google Sheet tab. Tested: simulated games for every set and pattern, full browser game with TV + 4 phones + host remote on a local PeerJS server, print PDFs, smoke check of the other games. Left off: user to OK the push, then try with real phones. No mp3s yet (all synth; folder public/sounds/bingo/).
- 2026-12-15 User OK'd the push: committed and pushed to main as 9d7c121 (Netlify deploy). Left off: live test on Netlify with real phones and the TV's voice. The Windows PC's local copy is behind origin/main. Asked whether to put a Bingo tab in the Google Sheet on the roadmap (not answered yet).
- 2026-12-15 User added a song (Golden Roast Jazz Club bossa nova mix) and wants it to run from the intro straight into the rounds. The original is 71 min / 69 MB (AAC named .mp3), so made public/sounds/bingo/background-music.mp3 from its first 18.5 min (7 tunes, ends in silence, 18 MB). Code change: new config sound "music" = one track that never restarts (setup, rules, rounds, end, play again; resumes after mute); volume 0.35, dips while the voice talks. The big original is still in the folder, must not be committed. On the Windows PC (Documents/Local Code/Jeopardy, level with 9d7c121), NOT committed or pushed. Left off: user to listen, then OK the push, and delete or move the original. The top-bar 🗣 button turns the TV's voice off (user asked).
- 2026-12-15 Pushed the Bingo music to main as e878eb1 with the user's OK (Netlify deploy), last thing of the night. The 71-min original was not pushed. Left off: check the music volume and the voice on the TV, and try real phones. The Windows PC has the same files but its git is one commit behind (9d7c121), with the original song still in public/sounds/bingo/ to move or delete.
- 2026-12-16 User asked for automatic next calls, and reported that their son's phone always marks what's called even with help off. Built in a cloud clone (/home/claude/jeopardy, branch removed-players), committed there, NOT pushed (waiting for the user's OK). Automatic calls: on/off + 6–30 seconds in setup, on the TV (A key) and on the host remote; pauses on a BINGO, a card check or an open window; taking a call back turns it off. Likely cause of the marking (reproduced): two phones on one player share a card, because a phone remembered a name picked in an earlier game. Fix in shared/phones: own name comes first, plus a "Another phone is also playing as…" warning (also Codenames, Wavelength, Labyrinth). Help can now be switched during a game by clicking the player's name on the TV. Left off: user to OK the push, then confirm on the son's phone.
- 2026-12-16 User asked for an option to keep going until everyone finishes, not just to 3rd place. Added "Everyone gets a BINGO" next to 1st/2nd/3rd in setup (4th place and on get a medal and are listed under the podium). Same cloud branch (removed-players), committed, NOT pushed (waiting for the user's OK).
