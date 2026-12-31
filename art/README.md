# The home screen's pictures

Every game has a picture of its own: a toy on a round stand. It's on the game's box in the closet, on its slice of the prize wheel, and big when the game is picked. They're drawn with code, in Blender, all with the same camera and lamps, so a new one looks like it belongs with the rest. It doesn't take a graphics chip, so it works in the cloud too.

## A new game

1. Get Blender, once. It's a Python package (430 MB, for Python 3.13). Keep it outside the repo:
   ```
   python3.13 -m venv ~/blender
   ~/blender/bin/pip install bpy==5.3.1 pillow
   ```
2. In `games.py`, add a function named after the game, the same name as in `?game=<name>`. It starts with `stand(dark, light)`, and then one thing that says at a glance what the game is, built from the shapes in `kit.py`. Any other game in there is an example.
3. Have a look. This takes a few seconds and says where the picture is:
   ```
   ~/blender/bin/python art/draw.py <name> --look
   ```
   - On a phone the box shows it no bigger than a fingertip. Shrink it to 60 pixels: can you still tell what it is? Few and big parts, thick lines, and colors that stand out from the stand and from the box.
   - Nothing sticks out of the picture.
   - If the big picture really needs more than that, add a second function, `<name>_small`, with a simpler toy. The box and the wheel get that one.
4. Draw the real one, big and small. That takes about half a minute, and puts them in `public/home/` and `public/home/small/`:
   ```
   ~/blender/bin/python art/draw.py <name>
   ```
5. Add the game to `shared/home/games.js`, with its name, what it is and its colors. That gives it its box in the closet and its slice on the wheel.
6. `npx vitest run tests/home.test.jsx` says what's still missing.

The Price Is Right, Pictionary and Lingo are drawn already (`priceright`, `pictionary` and `lingo` in `games.py`), so for those only the last three steps are left.

## The maps of Wallflowers and Prop Hunt

The pictures for the vote on the map come from `maps.mjs`, which draws them from the maps themselves, without Blender. See [its README](../shared/hideseek/README.md).

## Children of the Night

Its pictures are made of the game's own 3D figures, in what they wear in the game. After a change to one of them, `~/blender/bin/python art/draw.py night` puts it in the pictures too. That needs `npm install`, and takes a few minutes. The big one has all six children, with the Seeker and the lantern behind them. The small one has only Pip and the Seeker, because on a fingertip all seven are a blur.

| File | What it does |
| --- | --- |
| `night.mjs` | takes the figures out of the game and puts them in their poses |
| `night.py` | puts them on the stand: who is where, the floor of the forest, the lights |
| `night-box.py` | makes the cover of the box, out of the picture of the forest in the fog |
| `night-figures.py`, `night-sheet.py`, `night-forest.py` | cut the pictures for the game itself. See [its README](../games/night/README.md) |

## The rest

| Name for `draw.py` | What it is | Code |
| --- | --- | --- |
| `closet-tv`, `closet-phone` | The wooden closet, empty. The site draws the boxes on its shelves, so a new game doesn't need a new closet. Its measures are in `shared/home/home.css` too: change both. | `closet.py` |
| `wheel-rim`, `wheel-spin`, `wheel-pointer` | The prize wheel's rim, button and pointer. The site draws the slices. | `wheel.py` |
| `mystery` | The present that's there until the wheel has picked a game | `games.py` |

The two closets take a few minutes each, the rest up to half a minute. The lettering is [Anton](https://fonts.google.com/specimen/Anton), which is free to use (`fonts/Anton-license.txt`).
