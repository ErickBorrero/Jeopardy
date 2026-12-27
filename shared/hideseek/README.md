# The places of Wallflowers and Prop Hunt

Both games are played in the same places. A place is one file that says where everything is: no 3D files and no pictures, everything
is made of boxes, cylinders, balls and roofs, with patterns that are drawn in code.

## Adding a place

1. Make a file like `prison.js` or `winter.js` here. (`house.js` and `museum.js` are older, and put up their own walls.)
   - `ROOMS` and `LINKS`: the rooms and the doorways between them. `building.js` makes floors and walls out of those, and explains
     what else you can say about a room. A room with `open: true` is outdoors.
   - `THINGS`: what a hider in Prop Hunt can turn into, about 50 of them. What's in a line is explained in `house.js`. Things that many
     places can use are in `things.js`, and things that belong in one place are in its own file.
   - The furniture, the pictures on the walls, and `loose(...)` for the usual places of the things.
   - `cams`: what the TV shows during a round. A camera's name starts with the name of its room.
   - Market stalls, ticket booths, lampposts, strings of lights and painted walls for outdoors: `outdoors.js`.
   - `addPatterns` at the bottom: its own wallpapers and pictures. Every name can be used once, over all the places. What helps to draw
     them (stripes, stars, leaves, eyes, a smile, a picture that isn't square) is in `textures.js`.
   - `scenery`: what's behind the walls and on top of the rooms, all with `far: true`. A roof starts a few centimeters above the
     ceiling (`H + 0.06`), or it covers up the ceiling.
2. Add it to the list in `index.js`, and make a file for it in `tests/places/`. It turns up in the vote before every round by itself.
3. Give it a picture for that vote. `node art/maps.mjs <name> --look` shows what all of its cameras see. Pick the one that says at a glance where
   you are, even to somebody who can't read, add it to `VIEWS` in `art/maps.mjs`, and run it again without `--look`. It needs
   `npm install --no-save @napi-rs/canvas` once.
4. Run `npx vitest run tests/places/<name>.test.js`, and then `npm test`.
5. Add it to the lists in the READMEs of [Wallflowers](../../games/wallflowers/README.md) and [Prop Hunt](../../games/prophunt/README.md).

## What makes it work

For the hiders in Wallflowers, who paint themselves to look like what's behind them:

- Bold, flat patterns on the walls, and lots of flat things to stand against. A pattern that gets lost at 3 meters is too small.
- Whatever you can see has to be as solid as it looks, or somebody can disappear in it. Round things need `bumpRound`, because a
  cylinder of more than 0.8 m is solid as a square. Hanging things, like curtains and branches, are fine from 0.75 m up.
- Nothing hollow, and no gap behind a counter or a bed: fill it up, or leave 0.7 m or more.
- Hiders climb walls, and get onto everything that's high from there. Seekers jump 2 meters high, so they can follow them, up to 95 cm below the
  ceiling. Somebody on top of something higher than that has to be in sight from something else, or from the top of a jump.
- No picture on a wall that's hidden behind something else.
- It also has to look good without its loose things, because that's how Wallflowers is played unless setup says something else
  (`games/wallflowers/place.js`). Only what's taller than 1.15 m and has `at: 'wall'` stays then. The checks go through the place both ways.

For Prop Hunt, where about 90 things are shuffled every round:

- Passages of 1.2 m and more, and better two ways around everything than one. A corner that one crate can close off gets closed off.
- Two ways around a desk or a counter: put it in the middle of the room, not against the wall.
- About 90 usual places on the floor, at least a meter away from a doorway. Things with the same word at the start of their id
  (`food-pot`, `food-cake`) take each other's places, so make groups of three to eight. Plants are in a group called `plant`.
- A thing that can stand against a wall needs its place 0.46 m from that wall, or more than 0.92 m. In between, it closes off a strip
  where somebody could get stuck behind it.
- `more` adds up to about 35 on average.

For the TV and the phones: up to about 2,000 parts and 250 patterns, and no more than about 120,000 triangles. Balls cost the most, so
tiny ones like light bulbs get `sides: 6`. Scenery behind the walls gets `far: true`, so nobody can bump into it and it doesn't cost shadows.

## The vote on the map

`MapVote.jsx` has its screens (the TV, a player's phone, the host's phone), `mapvote.css` their looks, and `rules.js` the rules, from `startVote` on. How
it goes is in the games' READMEs. While the winner's picture is up, the TV puts up the map behind it and the phones paint its patterns
(`paintAhead` in `textures.js`), which is most of the work of a big one on a slow phone.

When a map changes a lot, draw its picture again: `node art/maps.mjs <name>`. The pictures are in `public/maps/`, a big one for the TV and a small one to
choose from. The ones in `tidy/` are without the small things that Wallflowers puts away.
