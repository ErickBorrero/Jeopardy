# Draws the home screen's pictures and puts them in public/home/, as small as a page needs them (README.md).
#   python art/draw.py lingo pictionary     these games, big and small
#   python art/draw.py closet-tv            something else from the list below
#   python art/draw.py lingo --look         a quick, rough one, to see how it's coming along. It says where it is.
import argparse
import os
import sys
import tempfile
import time

sys.dont_write_bytecode = True
import bpy
from PIL import Image

import closet
import games
import kit
import wheel

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'home')
# name: how to set it up, at a size in pixels (or a scale, for the closets) and a number of samples; the size and samples for
# the real one and for a look; how wide it is on the site (None: as it's drawn); and how good the .webp is.
OTHERS = {
    'closet-tv': (lambda *a: closet.scene('tv', *a), (1.5, 40), (0.4, 16), None, 93),
    'closet-phone': (lambda *a: closet.scene('phone', *a), (3, 40), (1, 16), None, 84),
    'wheel-rim': (lambda *a: wheel.scene('rim', *a), (1100, 48), (300, 16), None, 84),
    'wheel-spin': (lambda *a: wheel.scene('spin', *a), (1100, 48), (300, 16), 560, 84),
    'wheel-pointer': (lambda *a: wheel.scene('pointer', *a), (1100, 48), (300, 16), 460, 84),
}


def a_game(name):
    def scene(size, samples):
        getattr(games, name)()
        kit.studio(size, samples)
    return scene, (1040, 64), (360, 24), 840, 84


def save(picture, path, wide, quality):
    if wide: picture = picture.resize((wide, round(picture.height * wide / picture.width)), Image.LANCZOS)
    picture.save(path, quality=quality, method=6, alpha_quality=90)
    print(f'{os.path.relpath(path)}  {picture.width} x {picture.height}, {round(os.path.getsize(path) / 1024)} KB')


ask = argparse.ArgumentParser()
ask.add_argument('names', nargs='+', help='games (the functions in games.py), or: ' + ', '.join(OTHERS))
ask.add_argument('--look', action='store_true')
ask.add_argument('--threads', type=int, default=0)
wanted = ask.parse_args()
for name in wanted.names:
    if name not in OTHERS and not callable(getattr(games, name, None)): ask.error(f'nobody has drawn "{name}" yet: add it to games.py')
# A game with too much in its picture for something as small as a fingertip has a simpler one for that: <name>_small
names = [n for name in wanted.names for n in (name, f'{name}_small') if n == name or hasattr(games, n)]

there = tempfile.mkdtemp()
for name in names:
    start = time.time()
    kit.reset()
    scene, real, look, wide, quality = OTHERS.get(name) or a_game(name)
    scene(*(look if wanted.look else real))
    render = bpy.context.scene.render
    if wanted.threads: render.threads_mode, render.threads = 'FIXED', wanted.threads
    png = os.path.join(there, f'{name}.png')
    kit.shoot(png)
    print(f'{name}: {round(time.time() - start)} seconds')
    if wanted.look:
        print(png)
        continue
    picture = Image.open(png)
    if not render.film_transparent: picture = picture.convert('RGB')
    os.makedirs(os.path.join(SITE, 'small'), exist_ok=True)
    if not name.endswith('_small'): save(picture, os.path.join(SITE, f'{name}.webp'), wide, quality)
    if name in OTHERS or name == 'mystery' or f'{name}_small' in names: continue
    save(picture, os.path.join(SITE, 'small', f"{name.removesuffix('_small')}.webp"), 240, 82)
