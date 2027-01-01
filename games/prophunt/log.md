# Prop Hunt: log and roadmap

The one log for this game. New entries go at the top of the work log. Things about more than one game, shared code and what's live are in [docs/log.md](../../docs/log.md). How the game works is in the README next to this file. Moved here from Claude's memory and the Project's files on 2027-01-01.

The repo is public, so keep anything personal about the family out of this file.

## Still open

- **Prop Hunt:** live since 2026-12-26. Erick tried it on the test version and finds it "pretty awesome". Still to hear, after a game night:
  - Is 2 zaps right? Setup has 1, 2 and 3. In simulated hunts, one computer seeker knocked out about half of four hiders with 2 zaps, 83% with 1 and 25% with 3.
  - The times to hide (2 minutes), hunt (3 minutes) and reload (5 and 8 seconds, all four in setup), whether whistles are heard over the music, and how smoothly it runs on phones.
- **Prop Hunt's songs and sounds:** Erick to listen (the page is in the work log) and say which ones to swap. Claude picked them by their composers' words, titles and measuring, not by ear. The whistle is Erick's own since 2026-12-26; the page still has the old one.
- **Prop Hunt:** choices Claude made that Erick was told about and hasn't said anything to: loose things are somewhere else every round, a hider can change right after the first zap, little feet stick out while a hider walks, and the number of zaps is a setting.
- **Prop Hunt's check of the blaster's reload** ("a seeker's blaster has one shot") failed once by chance on 2026-12-27 and passed in every other run. The hider can walk out of the way between two zaps.

## Roadmap

Nothing that is only about this game.

## Work log

- **2026-12-27** (voice call, for Wallflowers too) Erick wants a vote on the map in Wallflowers and Prop Hunt, in place of choosing it in setup: three random maps on the screen, everybody votes, and the most votes win. Before every round, not once per game. Built (637ef93 and 8533c5b) and live since 2026-12-27 1:13 PM.
  - The TV shows three maps with a picture of each, and so do the phones. A tap is a vote, and the last one counts. The TV and the host's phone show the votes as they come in. The winner fills the TV for 4 seconds, and then the round starts by itself.
  - Claude's choices, not confirmed: the vote takes 20 seconds, so a phone that's asleep doesn't hold it up, and it's over right away once everybody has voted. The host can end it sooner. The map that was just played is never one of the three. A tie is settled at random (Erick was told), and so is a vote that nobody took part in. Computer players don't vote.
  - "Who seeks first?" stays where it was, next to the rules and above "Play again", and the vote comes right after it. "Where" is gone from setup. On a phone by itself there's nobody to vote with, so there you still pick the map at the start.
  - The pictures come from the maps themselves: `art/maps.mjs` draws them without Blender, a graphics chip or a browser. A check fails when a map has none. How to make one is in `shared/hideseek/README.md`. When Wallflowers has its small things put away, its pictures are without them too (`public/maps/tidy/`).
  - While the winner is up, the TV puts up the new map behind it and the phones paint its patterns, so the round starts sooner on a slow phone. Not measured on one.
  - Four new sound slots in both games: `vote` (music, for now the songs of the start screens), `voted`, `voteTick` and `mapPicked`.
  - It's in English on the phones, like the rest of these two games.
  - Found by looking at it on the test site, and fixed: the winner's big picture came in late, over black; on a phone the first line was under the bar with your name; and as a seventh step in How to play it pushed the button off the TV, so it's a line under Good to know.
  - 30 new checks. Not seen: 3D and real phones. To look at it without phones: `?game=wallflowers&demo=vote` and `?game=prophunt&demo=vote`. With `&phone` behind it you see what a phone shows.
- **2026-12-26** (project chat, 1:09 AM, finished at 2:30 PM) Built the eight new maps from Erick's list, for Wallflowers and Prop Hunt together. Both games share every map, no separate versions (Erick, voice call). The commits are under "Where things stand". All on `pending-changes`, not live.
  - Each has 9 to 12 rooms or areas and 51 to 82 things to turn into. What's in them is in the READMEs of both games. Everything is drawn in code and our own.
  - Claude's choices, not confirmed: what every place looks like and what's in it, like the big top in the evening, an octopus that plays music in the subway, and a small town in the fall with a squirrel for a mayor.
  - A map is one file in `shared/hideseek/` (`town.js`, for example). The README there says how to build one, how big it can be and what its checks look for. Every map gets the same 27 checks.
  - Fixed on the way, in the house and the museum too: now and then a computer hider in Prop Hunt stood still for the whole round, because it couldn't get to the thing it wanted (1 in 60), and computer players walked back to where they started (b708ed9).
  - Netlify stopped two builds although every check passed in the cloud, because its computer is slower and busier. Those checks failed by chance, and they're fixed (b708ed9, 982b9df and 1196370). To find more like that: run the tests with many more at once than the computer has room for. One of them turned up a real mistake: the first tap on Battleship's flat board could land nowhere.
  - Also fixed: on "Play on this phone", the name WALLFLOWERS stuck out by 5 pixels on phones that don't have its lettering, like iPhones, and the page slid sideways (27040fb). `phone-titles.test.jsx` checks every game's name.
  - Looked at every room and opened both games in a real browser with computer players, seeking and hiding. Not on real phones or the TV. A phone that's four times slower than the cloud's computer needs a second and a half to put up the small town, and a third of a second for the house.
- **2026-12-26** (project chat, 11:08 AM) Erick sent an mp3 to be the whistle in Wallflowers and Prop Hunt, and asked to skip the checks and just push it to `pending-changes` (18c3c02, not live). It takes the place of the built-in two notes.
  - The file was 3 seconds long with silence before and after, so it's cut to 1.3 seconds. Every hider's still comes out a bit higher or lower. It's `whistle.mp3` in both games' sound folders.
  - `npm test` and the Sheet check weren't run before this push, for this one time. Netlify ran them before it built the test version, and they passed. Claude only measured the sound, so how loud it is over the music is for Erick to hear.
- **2026-12-26** (project chat, 1:43 AM) Erick wants to choose the first seeker or seekers when starting a game, on the computer or the host's phone (4093ec6, on `pending-changes`, not live). Claude took that as both hide and seek games, so Wallflowers has it too.
  - "Who seeks first?" is next to the rules, right before round 1, and again above "Play again". The TV and the host's phone show the same buttons and the same pick. As many can be picked as setup has seekers, and one too many takes the place of the first one. "Automatic" is today's way: whoever has been a seeker the least.
  - Only the first round can be picked. After that everybody else gets a turn, as before. Claude's choice, and easy to open up to every round.
  - The buttons are `shared/hideseek/FirstSeekers.jsx`, the rule is `pickFirst` in `rules.js`. 7 new checks, 572 in all. Whole games were played in a real browser with a TV, two phones and the host's phone, not on real phones.
- **2026-12-26** (1 AM, voice call) After trying the game, Erick asked for a quick push with a setting for the laser's reload times (2e62112, live at 1:09 AM). Setup has "Laser reloads after a hit" and "after a miss" now, each 2 to 20 seconds (`reloadOptions` in the game's config). 5 and 8 stay the default. Solo on a phone there are three choices each. How to play says the chosen times. One new check, 565 in all. Looked at in a browser, not on real phones.
- **2026-12-25** (night) Built Prop Hunt, the 13th game, with everything from the entry below (b9acfd0, c72a07b, 9dc626f, 35bee35, 94f12d2 and 80a7b1c, live the same night when he said push). How it plays and all its settings are in `games/prophunt/README.md`.
  - There are 41 things to turn into in the house and 45 in the museum, from a traffic cone to the toilet. The lists are `THINGS` in `shared/hideseek/house.js` and `museum.js`, and a new line there is a new thing to be.
  - Wallflowers and Prop Hunt now share their places, characters, walking, cameras and whistles (`shared/hideseek/`) and the music player (`shared/soundbox.js`), so a change there changes both games.
  - Songs, all from FreePD: "Heroic Adventure" and "Adventures of Flying Jack" (start screens), "Patron Saint of Heists" and "Desert Fox" (hiding), "Kings Trailer", "Land of Pirates" and "Video Game Blockbuster" (the hunt), "Expedition" (the reveal) and "Fanfare X" (the winner). Alexander Nakarada's three are CC BY 4.0, so the start screen has "Music credits". The effects are free sound files (CC0) from Kenney, Wyzowl's SFX Kit and Freesound, not built-in beeps, except the whistle.
  - Listening page, where a whistle or a zap can be played over a song: https://claude.ai/artifact/7LS9WD7y6MUgR1aqmLLxcb
  - 75 new checks. Whole games were played in a real browser: solo as a hider and as a seeker, and with a TV, three phones and the host remote, also on small phones and phones held sideways. Not on real phones or the TV. It's about as much work for the TV computer as Wallflowers.
  - Fixed on the way, in Wallflowers too: when the TV visits the hiding spots, a wall could slide in front of the camera for a second. And in every game: on a phone 320 pixels wide, the steps of "How to play" stuck out of their box (f14ad49).
- **2026-12-25** (evening, voice call) Erick wants Prop Hunt as the next game: like Wallflowers with its whistling, but hiders turn into things on the map. Built the same night (see above).
  - Erick's choices: hiders can become any valid object on the map, furniture or not (a traffic cone, say), and every map gets its own list. Try walking up to a thing and interacting with it; swiping through a list was his first idea, "we can play with that". A wait between changes. Seekers have a laser with a zap sound, one shot and then about 5 seconds to reload, "to start out with". Whistles every 20 to 30 seconds. Times to hide and hunt as in Wallflowers (2 and 3 minutes), to adjust later.
  - Erick's answers the same evening: seekers as in Wallflowers (automatic, one for every four players). Two zaps to knock a hider out, so they can try to run away; maybe 3 if 2 isn't challenging enough. The reload is 5 seconds after a hit and 8 after a miss. Hiders can move and change into something else at any time in the round. Two maps to start with (the house and the museum are fine). Found hiders watch, and scoring is as in Wallflowers. Claude's 2 seconds between changes while hiding and 10 in the hunt are fine.
  - Music: its own songs, not Wallflowers'. Still fun, but away from silly: adventure and action. Claude finds the first ones, all in slots Erick can replace.
  - Claude's own choices, not confirmed: the loose objects are shuffled every round, and a hider who takes the first zap can change right away.
