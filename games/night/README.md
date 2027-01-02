# Children of the Night

One player carries a lantern through a dark forest. The others are the children of the night, and have to stay out of its light.

**Open it:** `/?game=night`

Shared setup (running the site, Netlify, phones) is in the [main README](../../README.md).

**On a phone, without a TV:** `/?game=night&play=phone`, or **▶ Play on this phone** on the home screen. You're one of the children, or
the Seeker, and computer players are everybody else.

Needs one phone per player: 3 to 7 players, a Seeker and two to six children. Computer players can fill in.

## How it plays

1. **Hide.** The children have 40 seconds to walk to a dark spot. When all of them tap 👍, it goes on right away.
2. **The lantern.** The Seeker picks a way and rolls two dice, and the lantern walks that many stones along the trails. A 1 counts as one
   step and gives one more roll. At a crossing the Seeker picks the way (after 12 seconds the game does). It can't turn around on a
   trail, only on a crossing, on a red stone or at the end. **Whoever its light touches is frozen**, also on the way.
   Only in the first round it stops before it would freeze the last child, so nobody has lost before their first turn.
   Every 3 rounds, before it rolls, the Seeker **hears the children**: the parts of the forest they're in glow red (the forest is cut into
   3 × 2 parts), on the TV and on every phone. Not how many or where exactly, and frozen children don't make a sound.
3. **The children sneak**, all at the same time, up to 8 meters each. Light is a wall: nobody can walk into it.
   - Walk into a **firefly** to put it out. A ring shows everybody where that was, the Seeker too.
   - Get close to a **frozen friend** to wake them. That doesn't work while they're in the light. They get half their steps and can walk right away.
4. Then the lantern's turn comes again, until somebody wins.

**The children win** when all fireflies are out, nobody is frozen, and everybody is at the same hiding place. 📍 puts up a sign that only
the children can see. **The Seeker wins** when everybody is frozen, or at dawn, after 25 rounds.

Everybody takes a turn as the Seeker. The host can pick who's first, on the TV or on the host remote.

**Who sees what:** the TV and the Seeker's phone only show children who are frozen. They're never told where the others are, so there's
nothing to find in the phone either. The children see each other. Everybody's necklace glows in the color of their game piece.

## The six children

Everybody picks one on their phone before the game. No two can be the same.

| Child | What it can do |
| --- | --- |
| 🦌 Bramble, with the antlers (`wood`) | puts out fireflies from 6 meters away (`wood.catch`), even across a ray of light |
| 🦇 Vesper the bat | flies: Fly takes off, then the stick steers it over light, trees and the pond, until Land or the last step. A meter in the air takes `bat.cost` of a step. It lands in the dark, on the closest free spot. Fireflies and friends only count on the ground. After a flight the wings rest for one round (`bat.wait` 2; 1 is every round). It gets 20% more meters than the others, rounded up (`bat.steps`) |
| 🐸 Mire the frog | dives in the pond, where the light can't freeze it, but never two rounds in a row. Once every round it leaps out of the water, `frog.leap` meters past the edge at most, without using up steps. With `frog.overLight` the leap goes over light too (it always lands in the dark). Nobody else can get into the pond |
| 🐦‍⬛ Marrow the raven | decoy call: adds up to two parts of the forest (`raven.decoys`) to those the Seeker hears, different ones every time if it likes. Only the raven's phone knows which ones are fake |
| 🦊 Pip the fox | walks twice as far as the others, every round (`fox.steps` in `config.json`) |
| 🪨 Cinder the stone child | melts free by itself after one round (`stone.thaw`), if it's dark there |

## On the phone

- **Children:** the left thumb walks, dragging anywhere else looks around. Tap the map to make it bigger.
- **The Seeker:** tap a number to pick a way, and 🎲 to roll. Drag to look around from the lantern.
- On a computer: arrow keys or WASD to walk.
- A phone that can't draw 3D gets a flat map to play on. So does the TV.

## On the TV

- 🌙 makes the forest brighter or darker on the TV. That's only the picture: what counts as light stays the same. The host remote has it too.
- Keys: **Enter** next step · **1–9** pick a way for the lantern · **+ −** brighter and darker · **?** how to play.
- Test screens with computer players: `/?game=night&demo=hide`, `&demo=seek`, `&demo=sneak`, `&demo=over` (the children win), `&demo=lost` (the Seeker wins).
- A game goes on where it was when the TV is refreshed.

## Settings in `config.json`

| Setting | What it is |
| --- | --- |
| `steps`, `stepOptions` | how many meters a child walks a turn, and what setup offers |
| `flies`, `flyOptions` | fireflies for each child |
| `lightOptions` | how bright the lantern can be in setup. 6 is the usual, on the TV and alone on a phone. With 4 the children win most games, with 10 hardly any |
| `hideSeconds`, `turnSeconds`, `turnOptions` | seconds to hide, and for the children's turn |
| `rollSeconds`, `forkSeconds` | after this long the game rolls or picks a way for a Seeker who doesn't |
| `lantern` | milliseconds the `dice` are up, for every `step`, and to `rest` at the end. `branch`: after how many steps a branch breaks, at least and at most |
| `dawn` | the round after which the Seeker wins |
| `speed`, `catch`, `wake` | meters a second, and from how many meters a child gets a firefly or wakes a friend |
| `wakeSteps` | how much of their steps a child gets in the round a friend wakes them |
| `ping` | the Seeker hears the children `every` so many rounds, in a forest cut into `cols` × `rows` parts |
| `wood`, `bat`, `stone`, `frog`, `raven`, `fox` | the children's abilities |

Between computer players the children win about 8 games in 10 with light 4, 7 with light 5 and 7 with light 6 (the first two are from before the children's abilities got stronger on 2027-01-01; light 6 was 6 in 10 then). Hearing the children hardly
changes that: even a computer Seeker that knows where everybody is loses 7 in 10 with light 4, because its light is so small. That's why 6 is the usual.

## Your own sounds

Put mp3s in `public/sounds/night/` and list them in `config.json` under `"sounds"`. Empty (`""`) uses the built-in sound. The music slots
are silent without a file. `"file.mp3#t=START,END"` plays part of a file, and a list takes turns.

| Slot | When it plays | What's there now |
| --- | --- | --- |
| `intro` | music: setup and How to play | crickets |
| `forest` | music: during the game | our own song |
| `winnerChildren` | music: when the children win, once, right after `childrenWin` | "Enchanted Journey" by Kevin MacLeod |
| `winnerSeeker` | music: when the Seeker wins, once, after `seekerWins`, so the ice and the song aren't heard at the same time | "Magic Forest" by Kevin MacLeod |
| `start` | the children go and hide | an owl |
| `seekerTurn` | the lantern's turn begins | rustling leaves |
| `childrenTurn` | the children's turn begins | built-in |
| `roll` | the dice | dice on wood |
| `step` | the Seeker's every step | a muffled thud |
| `rustle` | a child's own steps in the leaves, only on that player's phone, never on the TV. `soundVolume` sets how loud it is | leaves |
| `branch` | instead of `step`, after 2 to 5 thuds (`lantern.branch`, a different number every time) | wood breaking underfoot |
| `fork` | the lantern gets to a crossing | a kalimba |
| `freeze` | the light touches a child (not the last one: then `seekerWins` plays) | ice |
| `wake` | a child wakes up | a kalimba |
| `thaw` | the stone child melts free | built-in |
| `ping` | the Seeker hears the children | built-in |
| `catch` | a firefly goes out | built-in |
| `allCaught` | the last firefly goes out | built-in |
| `fly` | the bat takes off | built-in |
| `dive` | the frog goes under water | built-in |
| `leap` | the frog leaps out of the water, only on its own phone: the TV would tell the Seeker | `frog-leap-splash.mp3`, from “Water Splash, Big, Dive Into Water” by Nicholas A. Judy (The Designer's Choice), CC0 |
| `meet` | somebody puts up the sign where to meet | built-in |
| `pick` | the Seeker picks a way | built-in |
| `hurry` | the last 10 seconds of a turn | built-in |
| `childrenWin`, `seekerWins` | the end, right before its song | a faint wind chime, and the same ice as `freeze` |

`musicVolume` sets how loud each song is, from 0 to 1. This game doesn't use the shared crowd cheer and fireworks.

The two songs at the end are "Enchanted Journey" and "Magic Forest" by Kevin MacLeod (incompetech.com),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from [archive.org](https://archive.org/details/abook-music-incompetech-cc-by-4.0),
shortened and with their volume changed. The license asks for the credit in `musicCredit`, so change that too when a song changes.

The ice is made from "Ice, Crackle, Creak" and "Wind Chimes, Small, Tinkling", and all the other recordings are made from
[The Designer's Choice](https://archive.org/details/designers-choice-complete) by Nicholas A. Judy, public
domain (CC0): "Crickets, Evening", "Owl, Whistle, Tawny", "Bush, Rustle", "Dice Rolls On Wooden Surface",
and "Kalimba, Notes". The wind chime is
["Windchime soft"](https://freesound.org/s/399538/) by Vendarro (CC0). The rustle is from "Footsteps, Leaves" by
Nicholas A. Judy (CC0). The Seeker's steps are
["Muffled thud"](https://freesound.org/s/512241/) by NeoSpica (CC0), and the branches are
["Monster footsteps on wood"](https://freesound.org/s/413504/) by DylanTheFish, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
cut into single steps. Both have the same step in them again, a few times as high: they were so low that a TV or a phone couldn't play
them. The music steps back while the Seeker walks. That license asks for the credit in `musicCredit` too.
**🎵 Music credits** on the start screen shows `musicCredit` from `config.json`.

## The light

The trees, rocks and lantern that are drawn are the same ones that decide what's lit (`light.js`). It's worked out once for every stone, on
a grid of 120 × 80 cells, and sent to the phones, so nobody can disagree about where the light is. After changing the forest or the light, run
`npm test`: it checks that the light stays dim, that nobody can walk through it, and that whole games end.

## Files in this folder

| File | What it is |
| --- | --- |
| `NightApp.jsx` | the TV screens and running the game |
| `Phone.jsx` | the players' phones, picking a child included |
| `Remote.jsx` | the host remote |
| `FlatMap.jsx` | the map on the phones, and the whole game where there's no 3D |
| `game.js` | the rules that don't depend on where anybody is, the six children, and what each phone may know |
| `match.js` | a game as it happens: turns, walking, freezing, waking, winning |
| `board.js` | the trails, stones and hiding places |
| `light.js`, `grid.js`, `edge.js` | where the light falls, packing that for sending, and its glowing edge |
| `place.js` | walking: what's in the way, the pond, where the bat can land and how far the frog leaps |
| `bots.js` | computer children and a computer Seeker |
| `Face.jsx` | a child without its mask. The masks come off when the children win |
| `world.js` | the 3D forest: puts everything in its place, the lantern, the fireflies and the children. It goes for 60 pictures a second: a phone or computer that can't keep up gets a softer picture (`shared/sharpness.js`), then thinner fur, and at last no small plants |
| `scenery.js` | the shapes of the trees, rocks, stump, mushrooms and plants. `python3 art/night-forest.py <folder with the pictures>` cuts what they and the ground wear into `public/night/forest-….webp`, and makes the title pictures, the two endings (`win-…`), and the children's faces and masks (`<name>-face`, `<name>-off`). What the light can't go through is in `light.js`: a new shape has to be about as big as the one there |
| `creature.js` | how the children and the Seeker walk, breathe, fly and freeze |
| `sheet-child.js`, `wood-sheet.json` | Bramble, built after a picture of the front, side and back. `art/night-sheet.py` cuts that picture into `public/night/wood-sheet.webp` |
| `picture-figure.js`, `figures.js`, `sheets.json` | the other five children and the Seeker, built after pictures of their front, side and back. `figures.js` says where everything is in each picture. `python3 art/night-figures.py <folder with the pictures>` cuts them into `public/night/<name>-sheet.webp` and writes `sheets.json` |
| `glow.js` | what the light looks like: how deep in the light every spot is, from the cells that the rules go by. So it's soft, and still shows every spot that can freeze a child |
| `shapes.js`, `skin.js` | round shapes, and what the figures wear: fur, bark, cloth, bone, stone and ice. A figure is one mesh that bends at its joints, plus one for its fur |
| `lantern.js` | the six-sided lantern, cut from its picture by `art/night-figures.py` |
| `look.js` | surfaces that are drawn by the game itself, and soft glows |
| `Ending.jsx` | the winning screens: ice on the screen, or fireflies |
| `sounds.js` | built-in sounds |
| `config.json` | times, distances, sounds, music credits |

The game's box and pictures on the home screen are made of these figures too. After a change to one of them, draw those again: [art/README.md](../../art/README.md).
