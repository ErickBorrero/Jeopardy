# Prop Hunt

Hide and seek where the chairs might be somebody. Hiders turn into things: a stool, a birthday cake, a traffic cone.
Seekers go around with a laser and zap whatever looks odd.

**Open it:** `/?game=prophunt`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=prophunt&play=phone`, or **▶ Play on this phone** on the home screen. You against 2, 4 or 6
computer players: hide, seek, or take turns.

Needs one phone per player (2 to 10 players; computer players can fill in). It's played in the same places as
[Wallflowers](../wallflowers/README.md), with the same characters.

## Places, and what's in them

Everybody votes for one before every round (see below).

- **The big house**, with 41 things to turn into: chairs, lamps, plants, crates of fruit, toy blocks, a teddy bear, a giant
  rubber duck, a birthday cake, a gumball machine, traffic cones, even the fridge and the toilet.
- **The art museum**, with 45: statues, vases, easels, paint pots, giant party hats, planets, a toy rocket, warning signs,
  a fire extinguisher, traffic cones.
- **Winter wonderland**, with 51: snowmen, sleds, presents, giant candy canes, gingerbread men, a cup of cocoa, a nutcracker,
  penguins, ice blocks, lanterns.
- **The prison**, with 58: a ball and chain, a cake with a file in it, laundry carts, stacks of uniforms and trays, a safe, a pay
  phone, a punching bag, oil drums, a guard dog, a mouse with cheese.
- **The carnival**, with 56: giant popcorn, cotton candy, a hot dog, a unicycle, clown shoes, a jack-in-the-box, balloons, a seal with
  a ball, an elephant's stool, a crystal ball, a hat with a rabbit in it.
- **The zoo**, with 59: a lion, a zebra, a baby hippo, flamingos, parrots, penguins, pigs, a sheep, a giant egg, a bunch of bananas,
  a treasure chest, a toy panda, a frog that eats trash, a giant baby bottle.
- **The castle**, with 61: a suit of armor, a catapult, a crown on a cushion, a giant goblet, chess pieces, a roast turkey, a witch's
  cauldron, a flying broom, a rocking horse, a garden gnome, a frog king, a glass slipper, a baby dragon.
- **The school**, with 62: a giant pencil, a box of crayons, a bottle of glue, a skeleton, a volcano, a robot, a tuba, a drum, a lunchbox,
  a milk carton, a giant sandwich, a space hopper, a bookworm, an owl with a graduation hat, a sandcastle.
- **The subway**, with 69: a train seat, a suitcase, a fire hydrant, a parking meter, a stack of donuts, a box of noodles, a giant
  sock, an accordion, a cool rat, a bed made of a sardine tin, a matchbox, a pigeon with a cap, an alligator from the sewer, the
  station cat, a button that says do not press.
- **The small town**, with 82: a giant burger, a jukebox, a toy dinosaur, a movie camera, a fire hydrant, a pineapple that's
  surprised, a barber pole, a giant letter, a happy bowling pin, a gas pump, a lemonade stand, a scarecrow, a prize pie, a raccoon in
  a trash can, a snail with the mail, the mayor.

Everything that's loose is somewhere else every round: about 75 to 120 things, shuffled by the TV and the same on every phone. So
it's no use knowing where the chairs were last time. Big furniture, like beds and bookcases, stays where it is, and nobody can turn
into it. The fridge and the toilet don't move either, but those you can be.

## The vote on the map

Before every round, and not only before the first one, everybody votes on where it's played.

- The TV shows three maps with a picture of each, drawn at random. The one that was just played is never one of them.
- Everybody taps the one they want on their own phone, and can change their mind until it's over. The TV and the host remote show the votes as
  they come in. Computer players don't vote.
- It takes 20 seconds, so nobody has to wait for a phone that's asleep. Once everybody has voted it's over right away. The host can end it sooner:
  **Count the votes now** on the TV or the host remote, or Enter.
- The most votes win. A tie is settled at random, and so is a vote that nobody took part in. The winner fills the TV for 4 seconds, and
  meanwhile the TV and the phones get that map ready. Then the round starts by itself.

`mapVote` in `config.json` has how many `maps` there are to choose from, how many `seconds` it takes, and how long the `result` is up.

On a phone by itself there's nobody to vote with, so there you still pick the map at the start.

## How a round goes

1. **Hide** (1 to 3 minutes). Hiders walk up to a thing until it glows, tap the button, and look just like it. Then they find a
   spot where nobody would wonder about one more. Seekers can walk around meanwhile; their phones aren't told where the hiders
   are until the hunt starts. When every hider taps 👍, the hunt starts early. Whoever isn't anything yet by then turns into the
   nearest thing.
2. **Hunt** (2 to 5 minutes). Seekers look through their own eyes and fire ⚡. One shot, then the blaster loads: 5 seconds after a
   hit, 8 after a miss (2 to 20 in setup). Hiders may walk around and turn into something else at any time, but not more than once every 10 seconds.
3. **Two zaps and a hider is out** (1, 2 or 3 in setup). After the first one they have a moment to run, and they can turn into
   something else at once. Whoever is out watches through the seekers' eyes and the cameras.
4. **Reveal.** The TV visits every hiding spot, and eyes pop open on the thing that was somebody. The phones vote for the
   best spot.

Seekers change every round. By default there are enough rounds for everybody to seek once.
The host can pick who seeks first, on the TV or on the host remote: next to the rules, and again before "Play again". Without a pick
the game decides. The vote on the map comes right after that.

**A hider looks exactly like the real thing**: a real chair and a hider who's a chair are drawn by the very same code. What
gives them away: walking (then little feet stick out), standing somewhere odd, and the whistle.

**Whistles:** each hider whistles on their own every 20 to 30 seconds (often / normal / rarely in setup), and every 8 to 10
seconds at the end. It plays on the seekers' phones, louder when close and from the side it's on; an arrow can show the
direction. A hider's phone counts down to the next one. 😗 whistles early for a point.

**Points** (in `config.json`): hiders 1 per 15 seconds, 5 more if never knocked out, 1 per early whistle (5 at most).
Seekers 4 per hider. Best hiding spot 3.

## On the phone

- Left thumb walks, dragging anywhere else looks around, ⤴ jumps (small things can stand on beds, tables and counters).
- **Hiders:** the big button shows what glows in front of you. Tap it, or tap the thing itself, to turn into it. Its number counts
  down until you can change again. ↻ turns you by an eighth. When you stop walking, you're put down neatly: clear of the wall and
  the furniture, the way a real one would stand.
- **Seekers:** ⚡ fires at the cross in the middle. The ring around it shows how far the blaster has loaded.
- On a computer: arrow keys or WASD, space to jump, E to turn into something, R to turn, F to fire.

## On the TV

- During the hunt it switches between the seekers' views and security cameras. Those are never chosen by where somebody is
  hiding. While the hiders pick something, it only tours the rooms, without showing anybody.
- **Host remote** (📱 Phones → Host remote): pick who seeks first, end the vote on the map, switch cameras, 30 more seconds, start the hunt, next round. It shows no hiding
  spots, so the host can play too.
- Keys: **Enter** next step · **A** auto camera · **C** security cameras · **1–9** a seeker's view · **← →** next camera or spot · **?** how to play.
- Test screens with computer players: `/?game=prophunt&demo=hide`, `&demo=seek`, `&demo=round`, `&demo=over` (add `&map=museum`), and `&demo=vote` for the vote on the map (`&demo=vote&phone` for what somebody's phone
  shows then).

## Settings in `config.json`

| Setting | What it is |
| --- | --- |
| `hideOptions`, `seekOptions`, `zapOptions`, `reloadOptions` | what setup offers for the time to hide, the time to hunt (both in seconds), zaps until a hider is out, and the seconds the blaster loads |
| `mapVote` | the vote on the map, see above |
| `laser` | seconds to load after a `hit` and after a `miss`, unless setup says something else, how far it `reach`es (meters), and how long somebody who just got zapped can't be zapped again (`shield`) |
| `change` | seconds between two changes while hiding (`hide`) and in the hunt (`hunt`), and from how far you can turn into something (`reach`, in meters) |
| `whistles`, `lastWhistles` | seconds between two whistles, and how many `seconds` before the end they get more frequent |
| `dare` | 😗: seconds to `wait` between two, and how many a round (`most`) |
| `speed` | how fast hiders and seekers walk (meters a second) |
| `points` | see above. `every`: seconds a hider needs for a point |

## Your own sounds

Put mp3s in `public/sounds/prophunt/` and list them in `config.json` under `"sounds"`. Empty (`""`) uses the built-in sound; the
music slots are silent without a file. `"file.mp3#t=START,END"` plays part of a file.

Every slot takes one file or a list: `["/sounds/prophunt/song-1.mp3", "/sounds/prophunt/song-2.mp3"]`. Files in a list take turns.
For music, every round starts with the next song, and when a song ends, the next one starts. A song by itself starts over. Only
`winner` plays once.

| Slot | When it plays | Where |
| --- | --- | --- |
| `intro` | music: setup and How to play | TV |
| `vote` | music: the vote on the map | TV |
| `hide` | music: while hiders pick something | TV |
| `hunt` | music: during the hunt | TV |
| `reveal` | music: visiting the hiding spots | TV |
| `winner` | music: the final winner, once, along with the shared crowd cheer and fireworks | TV |
| `voted` | somebody votes for a map | TV |
| `voteTick` | the last 5 seconds of the vote, once a second | TV |
| `mapPicked` | the map that won comes up | TV |
| `go` | a round starts | TV |
| `ready` | a hider says they're hidden | TV |
| `count` | the last 5 seconds of hiding, once a second | TV |
| `huntStart` | the hunt starts | TV |
| `change` | a hider turns into something | only that phone (it would give them away) |
| `zap` | a seeker fires | TV, that seeker's phone |
| `miss` | right with the `zap`, when it hits nobody: the blaster powers down | TV, that seeker's phone |
| `loaded` | the blaster is ready, also when the hunt starts | that seeker's phone |
| `hit` | a hider is zapped, but not out yet | TV, both phones |
| `found` | a hider is out | TV, both phones |
| `whistle` | a hider whistles | seekers' phones, softly on the TV |
| `hurry` | 30 seconds left | TV |
| `tick` | the last 10 seconds of the hunt, once a second | TV |
| `hidersWin`, `seekersWin` | the end of a round | TV |

Right on a phone, the phone plays what the TV would. The music stops when the phone is put away and carries on afterwards.

`musicVolume` sets how loud each song is, from 0 to 1 (a slot without a number is 1). It has two more: `cheer` and
`fireworks`, for the shared ones. `soundVolume`, which isn't there now, does the same for the other slots: `"soundVolume": { "zap": 0.5 }`.

**Whistles have to be heard.** When a hider whistles, the music gets quieter for a second. An iPhone doesn't let a page change a
song's volume, so there they play as loud as their file is. That's why the songs are made quieter in the files
themselves. Do the same with your own.

### The songs

All from [FreePD](https://archive.org/details/freepd), cut where they're silent.

| File | Song |
| --- | --- |
| `intro-music-1.mp3`, `intro-music-2.mp3` | "Heroic Adventure", Rafael Krux, and "Adventures of Flying Jack", Alexander Nakarada |
| `hiding-music-1.mp3`, `hiding-music-2.mp3` | "Patron Saint of Heists", Bryan Teoh, and "Desert Fox", Rafael Krux |
| `hunt-music-1.mp3`, `hunt-music-2.mp3`, `hunt-music-3.mp3` | "Kings Trailer", Rafael Krux, "Land of Pirates", Alexander Nakarada, and "Video Game Blockbuster", Rafael Krux |
| `reveal-music.mp3` | the middle of "Expedition", Rafael Krux |
| `winner-music.mp3` | "Fanfare X", Alexander Nakarada |
| `hiders-win.mp3` | the end of "Running Fanfare", Kevin MacLeod |
| `seekers-win.mp3` | the end of "New Hero in Town", Kevin MacLeod |

Alexander Nakarada's are free to use as long as the game says whose they are ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
The others are public domain (CC0).

**🎵 Music credits** at the bottom of the start screen shows `musicCredit` from `config.json`. When you swap a song, change its
line there too. Without any lines, the credits are gone.

### The sounds

All CC0, so nobody has to be named. They come from [Kenney](https://kenney.nl/assets/category:Audio) (Sci-fi Sounds, Impact Sounds,
Interface Sounds), Wyzowl's [SFX Kit](https://github.com/wyzowl/sfx-kit), and [Freesound](https://freesound.org).

| File | What it is |
| --- | --- |
| `zap-1.mp3`, `zap-2.mp3`, `zap-3.mp3` | Kenney's large and small lasers, one over the other |
| `laser-empty.mp3`, `laser-loaded.mp3` | SFX Kit "digital-power-down" (it starts when the zap is over) and "digital-power-up" |
| `zapped.mp3` | SFX Kit "digital-interference" with one of Kenney's punches |
| `knocked-out.mp3` | one of Kenney's explosions with SFX Kit "appear-burst" |
| `change.mp3` | SFX Kit "appear-poof" |
| `go-hide.mp3`, `thirty-seconds-left.mp3` | SFX Kit "sting-bold-short" and "digital-breach" |
| `countdown.mp3`, `tick.mp3` | one beep of SFX Kit "time-countdown", and one tick of "time-clock" |
| `ready.mp3` | Kenney's "confirmation 002" |
| `hunt-begins.mp3` | a trumpet call from Freesound, called "trumpet-2" in the npm package [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) |

`whistle.mp3` isn't from there: it's our own pick, cut where it's silent. Wallflowers has the same one. For another whistle, put yours in
its place. Every player's comes out a bit higher or lower.

## More things to be

The lists are `THINGS` in the places' own files in `shared/hideseek/`, and what's in a line is explained above the one in `house.js`. For something
new, draw it in `shared/hideseek/things.js`, a few boxes, cylinders and balls, and add a line. Then run `npm test`: it shuffles every place
many times over, and tells if something sticks into something else, blocks a doorway or closes off a room.

Changing how a thing looks changes it in Wallflowers too, where it stands still.

## Files in this folder

| File | What it is |
| --- | --- |
| `PropHuntApp.jsx` | the TV screens and running the round |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote |
| `game.js` | the rules (no screens): the ones of hide and seek, plus zapping |
| `place.js` | what stands where: shuffling, turning into something, putting it down neatly |
| `world.js` | the 3D scene: the things, the players who look like them, the laser |
| `bots.js` | computer players |
| `actor.js` | packing positions small for sending |
| `sounds.js` | built-in sounds |
| `config.json` | times, speeds, points, sounds, music credits |

The places, the vote on the map, the characters, walking, cameras and whistles are in `shared/hideseek/`, because Wallflowers has the same ones. Playing
sound files and music is in `shared/soundbox.js`.
