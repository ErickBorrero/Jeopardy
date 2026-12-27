# Wallflowers

Hide and seek with paint. Everyone is a Bud, a little blank plant bulb, loose in a 3D house, a museum, a prison, a castle, a school, a subway station, a small town, at the fair or the zoo.
Hiders paint themselves to match the wallpaper, the books or the rug, strike a pose and hold still. Seekers go
looking with a spray bottle.

**Open it:** `/?game=wallflowers`

Shared setup (running the site, Netlify, the Google Sheet, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=wallflowers&play=phone`, or **▶ Play on this phone** on the home screen. You against 2, 4 or 6 computer players: hide, seek, or take turns.

Needs one phone per player (2 to 10 players; computer players can fill in). The game, its characters,
places, artworks and sounds are our own, and everything is drawn in code, so there are no image files.

## Places

Everybody votes for one before every round (see below).

**Small things lying around** in setup is off, unless somebody turns it on. The places from the winter wonderland on are shared with
Prop Hunt, where hiders turn into things, so each has about a hundred of those: traffic cones, chairs, boxes, balls, toys, animals. For
hiding against the wallpaper that's too much. Off, they're put away. What stays is everything that isn't loose, like tables, shelves and
a carousel, and whatever stands tall against a wall, like plants, suits of armor and nutcrackers. The big house and the art museum were
made for Wallflowers and have about half as much in them, so they always stay the way they are. Prop Hunt always has all of it. The rule
is in `place.js`.

- **The big house:** kitchen, study, bathroom, bedroom, hallway, living room, dining room, playroom.
- **The art museum:** lobby, sculpture hall, modern art, pattern room, gift shop, art studio, portrait gallery, ancient world,
  space room. The big canvases reach the floor, and a few empty plinths are waiting for a statue (a blank Bud is just the right white).
- **Winter wonderland:** outdoors, in the snow. A village square with a giant tree, a log cabin, Santa's workshop, a gingerbread
  house, an ice palace, a skating rink, a frozen lake, a snowman meadow, and a forest with Santa's sleigh.
- **The prison:** a cell block, a guard room, a mess hall, a kitchen, a laundry, a front desk with a height chart, a shop that makes
  license plates, a visiting room, the warden's office, and a yard with a basketball hoop. A secret tunnel goes there from the last cell.
- **The carnival:** early in the evening, with the lights on. A big top with a ring, a carousel, a funhouse where nothing is straight,
  booths along the midway, an arcade, a circus train, a food tent, a fortune teller, and the room where the clowns get dressed.
- **The zoo:** a savanna with a lion rock, a monkey house with a giant tree, a bird house made of glass, a reptile house with walls
  like a snake, a beach for the penguins, an aquarium, a farm, a gift shop, an animal doctor, and a plaza with an elephant fountain.
- **The castle:** a great hall with a throne, an armory, a royal bedroom, a wizard's tower, a stable with a pumpkin coach, a courtyard
  with a giant chessboard, a rose garden, a kitchen, a gate with guards who never laugh, a treasury, and a cave where a dragon sleeps on its gold.
- **The school:** a hallway full of lockers, a classroom, an art room with paint running down the walls, a music room, a science lab, a
  library with a tree to read under, a cafeteria, a gym with a climbing wall, the principal's office, and a playground with the school bus.
- **The subway:** a street corner in the big city, a ticket hall, a café, a passage where an octopus plays the music, a platform with a
  new and an old train to walk through, a tunnel, a workshop where a train is asleep, a control room, the lost and found, and the
  secret disco of the rats who live down there.
- **The small town:** Acorn Hill in the fall, on the day of the acorn festival. The mayor is a squirrel. Main Street with a truck full of
  pumpkins, a diner, a toy store, a movie theater, a fire station, a town square with the biggest pumpkin of the year, a backyard,
  a car wash, a grocery store, a barbershop, a post office, and a bowling alley.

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

1. **Hide** (1 to 3 minutes). Hiders run around, pick a spot, pose and paint. Seekers can walk
   around the empty rooms meanwhile; their phones aren't told where the hiders are until the hunt starts.
   When every hider taps 👍, the hunt starts early.
2. **Hunt** (2 to 5 minutes). Seekers look through their own eyes and spray 💦. Five sprays in the bottle, one
   back every 4 seconds (`spray` in `config.json`). An empty bottle does nothing and makes no sound. With **Unlimited sprays for seekers** in
   setup it never runs out (off is the usual). A sprayed hider is out and watches through the cameras.

   **A hider is out after** 1 to 10 sprays, up to setup. One is the usual. With more, a hider who gets sprayed has 3 seconds in which
   no spray counts (`shield` under `spray` in `config.json`). Their paints close, so they can run, hide somewhere else and paint themselves
   again. Hearts at the top of their phone show how many sprays they can still take. The TV and the host remote show 💧1/3, and the TV
   watches them run. The last spray is the one that finds them: only that one gives points, to whoever did it. Computer players run and hide again too.
3. **Reveal.** The TV visits every hiding spot, and the phones vote for the best disguise.

Seekers change every round. By default there are enough rounds for everybody to seek once.
The host can pick who seeks first, on the TV or on the host remote: next to the rules, and again before "Play again". Without a pick
the game decides. The vote on the map comes right after that.

**Whistles:** each hider whistles on their own every 20 to 30 seconds (often / normal / rarely in setup), and every
8 to 10 seconds at the end. It plays on the seekers' phones, louder when close and from the side it's on; an
arrow can show the direction. A hider's phone counts down to the next one. 😗 whistles early for a point.

**Points** (in `config.json`): hiders 1 per 15 seconds, 5 more if never found, 1 per early whistle (5 at most).
Seekers 4 per hider. Best disguise 3.

## On the phone

- Left thumb walks, dragging anywhere else looks around, ⤴ jumps (beds, tables and counters too).
- Seekers jump just over 2 meters high, twice as high as hiders (`jump` in `config.json`, in meters). Hiders can climb a wall in a pose and hop onto a
  shelf or a cupboard from there, and that's how seekers get up there after them. What's too close to the ceiling for a seeker to stand on, they can see
  from something else that's high, or in the middle of a jump. Computer seekers hop up on things now and then too.
- Hiders are slim, and about two thirds as tall as a seeker (seekers are round). They can walk under tables, and the camera ducks under there with them.
- 🤸 poses: stand, tuck (small enough to crawl under a chair or a coffee table), on the wall, on the floor, stretch, star, L shape and beach.
  On the wall, ▲ ▼ slide up and down; ↺ ↻ turn.
  - **L shape:** sitting on the floor with a straight back and the legs out in front. It folds into the corner where a wall, a couch or a box
    meets the floor, so the back takes the color of the one and the legs of the other.
  - **Beach:** lying on one side, with the elbow on the floor and the hand holding up the head.
  - Both go up against a wall or a piece of furniture that's within 60 cm, and move over or turn when something's in the way. They only
    say no when there's no room at all. Get up and you're back where you stood.
- In a pose your eyes are gone, on every screen, so seekers only have your outline to go by. That goes for any pose, also for standing still
  (after a second or so). They're back when you walk.
- 🎨 paint: 💧 tap any color in the room to pick it up (the true color, without shadows), then rub it on. Thin,
  Brush, Wide; Part colors one body part, All everything; 🌑 ☀️ make the color darker or lighter; Undo.
  Moving the camera while painting: two fingers zoom and slide, one finger beside your body (or anywhere with ✋ Move or 💧 Pick) turns around you, and ＋ － ⟲ zoom and go back to the front. With 💧, hold still for a magnifier.
- **✨ Paint helper** (next to a name in setup) is for little ones: a button that paints them like whatever is behind them, as a
  seeker right in front of them would see it. Pose first, then tap it. From the side the picture doesn't line up as well. The computer players paint
  themselves the same way.
- On a computer: arrow keys or WASD, space to jump, F to spray.

## On the TV

- During the hunt it switches between the seekers' views and security cameras. Those show the hiders as they
  are, painted, and are never chosen by where somebody is hiding. While hiders paint, it only tours the empty rooms.
- **Host remote** (📱 Phones → Host remote): pick who seeks first, end the vote on the map, switch cameras, 30 more seconds, start the hunt, next round. It shows no hiding spots, so the host can play too.
- Keys: **Enter** next step · **A** auto camera · **C** security cameras · **1–9** a seeker's view · **← →** next camera or spot · **?** how to play.
- Test screens with computer players: `/?game=wallflowers&demo=hide`, `&demo=seek`, `&demo=round`, `&demo=over` (add `&map=museum`), and `&demo=vote` for the vote on the map (`&demo=vote&phone` for what somebody's phone
  shows then).
  `&clutter=1` brings all the small things: compare `&demo=seek&map=castle` with `&demo=seek&map=castle&clutter=1`.

## Your own sounds

Put mp3s in `public/sounds/wallflowers/` and list them in `config.json` under `"sounds"`. Empty (`""`) uses the
built-in sound; the music slots are silent without a file. `"file.mp3#t=START,END"` plays part of a file.

A music slot takes one song or a list: `["/sounds/wallflowers/song-1.mp3", "/sounds/wallflowers/song-2.mp3"]`. Songs in a list
take turns: every round starts with the next one, and when a song ends, the next one starts. A song by itself starts over.
Only `winner` plays once.

| Slot | When it plays | Where |
| --- | --- | --- |
| `intro` | music: setup and How to play | TV |
| `vote` | music: the vote on the map | TV |
| `hide` | music: while hiders paint | TV |
| `hunt` | music: during the hunt (use quiet files, see below) | TV |
| `reveal` | music: visiting the hiding spots | TV |
| `voted` | somebody votes for a map | TV |
| `voteTick` | the last 5 seconds of the vote, once a second | TV |
| `mapPicked` | the map that won comes up | TV |
| `count` | the last 5 seconds of hiding | TV |
| `go` | a round starts, the hunt starts | TV, seekers' phones |
| `ready` | a hider says they're hidden | TV |
| `whistle` | a hider whistles | seekers' phones, softly on the TV |
| `spray` | a seeker sprays | TV, that seeker's phone |
| `hit` | a hider is sprayed, but not out yet | TV, both phones |
| `found` | a hider is out | TV, both phones |
| `hurry` | 30 seconds left | TV |
| `tick` | the last 10 seconds of the hunt | TV |
| `hidersWin`, `seekersWin` | the end of a round | TV |
| `pick` | a color is picked up | that phone |
| `winner` | music: the final winner, once, along with the shared crowd cheer and fireworks | TV |

Right on a phone, the phone plays what the TV would. The music stops when the phone is put away and carries on afterwards.

`musicVolume` sets how loud each song is, from 0 to 1 (a slot without a number is 1). It has two more: `cheer` and
`fireworks`, for the shared ones. They're turned down, because at full volume they drown out the winner song.

**Whistles have to be heard.** When a hider whistles, the music gets quieter for a second. An iPhone doesn't let a page change
the volume, so there the songs play as loud as their file is, whatever `musicVolume` says. That's why the hunt songs are
made quieter in the files themselves, by about 5 dB. Do the same with your own.

### The songs

| File | Song |
| --- | --- |
| `intro-music.mp3` (also for the vote) | ["Fun in a Bottle"](https://archive.org/details/fun-in-a-bottle), Kevin MacLeod |
| `hiding-music-1.mp3`, `hiding-music-2.mp3` | "Managing Mischief", Bryan Teoh, and "Lurking Sloth", Alexander Nakarada |
| `hunt-music-1.mp3` | ["Le Grand Chase"](https://archive.org/details/le-grand-chase), Kevin MacLeod |
| `hunt-music-2.mp3`, `hunt-music-3.mp3` | "Busybody", Bryan Teoh, and "Village Tarantella", Kevin MacLeod |
| `reveal-music.mp3` | ["Fluffing a Duck"](https://archive.org/details/kevin.macleod-fad), Kevin MacLeod |
| `winner-music.mp3` | "Hillbilly Swing", Kevin MacLeod |

The three with a link are free to use as long as the game says whose they are ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
[incompetech.com](https://incompetech.com)). The others are from [FreePD](https://archive.org/details/freepd) (CC0). All of them are cut
where they're silent, and made quieter.

**🎵 Music credits** at the bottom of the start screen shows `musicCredit` from `config.json`. When you swap a song, change its
line there too. Without any lines, the credits are gone.

### The sounds

`whistle.mp3` is our own pick, cut where it's silent. Prop Hunt has the same one. For another whistle, put yours in its place. Every
player's comes out a bit higher or lower. The other sounds are still the built-in ones.

## How big hiders are

`SMALL` in `map.js` is a hider's size next to a seeker's (0.64). Change that one number and the rest follows: the gaps they
fit through, the brushes, the cameras, and the statues in the museum.

How slim they are is `SLENDER` in `bud.js` (the seekers' shape is `ROUND`, right above it). Two more numbers go with it: `SLIM` in `map.js`
for the gaps they fit through, and the statue in `things.js`, so that a hider can still pass for one.

After any of that, run `npm test`: it looks for places where somebody that size could disappear, like inside a piece of furniture or
behind a curtain.

## Files in this folder

| File | What it is |
| --- | --- |
| `WallflowersApp.jsx` | the TV screens and running the round |
| `Phone.jsx` | the players' phones |
| `Remote.jsx` | the host remote |
| `game.js` | the rules (no screens): the ones of hide and seek, with the numbers from `config.json` |
| `place.js` | the place of a round, with its small things or without |
| `world.js` | the 3D scene, picking colors and the paint helper |
| `bots.js` | computer players |
| `actor.js` | packing positions small for sending |
| `poses.js` | where somebody goes who sits or lies on one side: up against a wall, and never into one |
| `sounds.js` | built-in sounds |
| `config.json` | times, speeds, how high seekers jump, sprays (`sprayOptions`: what setup offers), points, sounds, music credits |

What [Prop Hunt](../prophunt/README.md) uses too is in `shared/hideseek/`: the places (a file for each: rooms, furniture, cameras; its
[README](../../shared/hideseek/README.md) says how to make one), wallpapers and pictures (`textures.js`), how big everybody is, walls
and walking (`map.js`), the characters with their poses and paint (`bud.js`), and the vote on the map (`MapVote.jsx`). A change there changes both games. Playing sound files and music is in `shared/soundbox.js`.
