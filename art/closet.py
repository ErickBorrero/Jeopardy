# The wooden closet, empty: the boxes on its shelves are drawn by the site itself (shared/home/Closet.jsx), so a new game
# doesn't need a new closet. It's drawn to the measures of the screen, 100 dots to a meter, and home.css places the boxes by
# the same ones. Change something here, and it has to change there too.
import random

import kit
from kit import *

# In dots of the screen, from its top left corner: the closet's outside (x0 to x1, y0 to y1), how thick its boards are, and
# where the sign and the drawer's card go. air: how much more is drawn on every side, for screens that aren't 16:9.
SIZES = dict(
    tv=dict(W=1920, H=1080, x0=66, x1=1196, y0=162, y1=1050, side=34, mid=28, board=24, top=34, base=28, drawer=100, rows=3, depth=3.0, away=34,
            sign=(0.98, 631, 104), card=(760, 62), air=(390, 210)),
    phone=dict(W=390, H=844, x0=12, x1=378, y0=76, y1=772, side=11, mid=0, board=9, top=12, base=12, drawer=56, rows=4, depth=1.5, away=26,
               sign=(0.36, 195, 52), card=(272, 36), air=(0, 0)),
)


# which: 'tv' or 'phone'. scale: pixels to a dot.
def scene(which, scale, samples):
    P, tv = SIZES[which], which == 'tv'
    X = lambda px: (px - P['W'] / 2) / 100
    Z = lambda py: (P['H'] / 2 - py) / 100
    grain, bev = (0.55, 0.03) if tv else (1.4, 0.018)
    oak = lambda axis: wood('#c98a4b', '#9a5f2b', scale=grain, axis=axis, rough=0.42, coat=0.25)
    inside = wood('#8f5a2c', '#6e4220', scale=grain, axis='Z', rough=0.6, coat=0.05)
    W0, W1, T, B, D = X(P['x0']), X(P['x1']), Z(P['y0']), Z(P['y1']), P['depth']
    side, mid, board, top, base = [P[k] / 100 for k in ('side', 'mid', 'board', 'top', 'base')]
    lip = 0.16 if tv else 0.06

    def plank(x0, x1, z0, z1, y0, y1, m, b=bev):
        return box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, bevel=b)

    # The outside
    plank(W0, W0 + side, B, T, -0.12, D, oak('Z')); plank(W1 - side, W1, B, T, -0.12, D, oak('Z'))
    plank(W0 - lip, W1 + lip, T - top, T, -0.12 - lip, D, oak('X'))
    plank(W0 - lip / 2, W1 + lip / 2, T - top - lip * 0.5, T - top, -0.12 - lip * 0.5, D, oak('X'))
    plank(W0 - lip / 2, W1 + lip / 2, B, B + base, -0.12 - lip * 0.6, D, oak('X'))
    plank(W0, W1, B, T, D - 0.08, D, inside, 0)
    ceiling, floor = T - top - lip * 0.5, B + base

    # The drawer at the bottom: its front, an empty card in a brass frame, and two knobs. The site writes on the card.
    drawer, k = P['drawer'] / 100, 1.0 if tv else 0.52
    plank(W0 + side, W1 - side, floor + drawer, floor + drawer + board, -0.08, D, oak('X'))
    gap = 0.05 if tv else 0.025
    fw, fh, cx, cz = W1 - W0 - 2 * side - 2 * gap, drawer - 2 * gap, (W0 + W1) / 2, floor + drawer / 2
    cw, ch = P['card'][0] / 100, P['card'][1] / 100
    box((fw, 0.4 * k, fh), (cx, 0.1 * k, cz), wood('#d79a58', '#a96b35', scale=grain, axis='X', rough=0.4, coat=0.3), bevel=0.05 * k)
    box((cw + 0.17 * k, 0.1 * k, ch + 0.17 * k), (cx, -0.13 * k, cz), gold(0.24), bevel=0.045 * k)
    box((cw, 0.06 * k, ch), (cx, -0.17 * k, cz), mat('#fff4d8', rough=0.5, coat=0.25), bevel=0.02 * k)
    for s in (-1, 1):
        kx = cx + s * ((cw / 2 + fw / 2) / 2 + 0.03)
        cyl(0.085 * k, 0.2 * k, (kx, -0.18 * k, cz), gold(0.24), rot=(90, 0, 0), bevel=0.01 * k)
        ball(0.185 * k, (kx, -0.36 * k, cz), gold(0.2), scale=(1, 0.72, 1))
        torus(0.17 * k, 0.03 * k, (kx, -0.11 * k, cz), gold(0.3), rot=(90, 0, 0))

    # The shelves
    lowest = floor + drawer + board
    if mid: plank((W0 + W1) / 2 - mid / 2, (W0 + W1) / 2 + mid / 2, lowest - 0.02, ceiling + 0.02, -0.105, D, oak('Z'))
    high = (ceiling - lowest - (P['rows'] - 1) * board) / P['rows']
    for r in range(1, P['rows']):
        z = ceiling - r * high - (r - 1) * board
        plank(W0 + side, W1 - side, z - board, z, -0.08, D, oak('X'))

    # The wall behind it. A phone's closet has the page behind it instead.
    wall = box((60, 0.1, 40), (0, D + 0.07, 0), mat('#1a2fb4', rough=0.85, coat=0), bevel=0)
    wall.visible_camera = tv

    # The sign on top, and next to it on the TV a trophy and a plant
    size, sx, sy = P['sign']
    sign = text('FAMILY GAME NIGHT', size, (X(sx), 0.35 if tv else 0.15, Z(sy)), mat('#ffc52e', rough=0.28, coat=0.7), depth=0.24 if tv else 0.09, bevel=0.03 if tv else 0.01)
    sign.data.space_character = 1.09
    if tv:
        cup, au = group((X(1128), 0.75, T), (0, 0, 10), 1.02), gold(0.2)
        cyl(0.26, 0.2, (0, 0, 0.1), mat('#3a2415', rough=0.35, coat=0.4), bevel=0.03, parent=cup)
        lathe([(0.17, 0.2), (0.17, 0.24), (0.06, 0.32), (0.05, 0.42), (0.1, 0.48), (0.24, 0.62), (0.31, 0.82), (0.33, 1.06), (0.35, 1.08), (0.31, 1.08), (0.28, 0.84), (0.02, 0.6)], (0, 0, 0), au, parent=cup, n=80)
        for s in (-1, 1): tube([(s * 0.3, 0, 0.98), (s * 0.52, 0, 1.0), (s * 0.52, 0, 0.72), (s * 0.24, 0, 0.64)], 0.032, au, parent=cup)
        star = [(math.sin(R(i * 36)) * (0.15 if i % 2 == 0 else 0.065), math.cos(R(i * 36)) * (0.15 if i % 2 == 0 else 0.065)) for i in range(10)]
        slab(star[::-1], 0.03, (0, -0.31, 0.86), mat('#fff1c4', rough=0.3), bevel=0.006, parent=cup)
        pot = group((X(132), 0.8, T), (0, 0, 0), 1.0)
        lathe([(0.2, 0), (0.27, 0.4), (0.29, 0.42), (0.29, 0.48), (0.25, 0.48), (0.24, 0.4), (0.01, 0.38)], (0, 0, 0), mat('#f4f1ea', rough=0.4, coat=0.4), parent=pot, n=64)
        green, light = mat('#2f8f4a', rough=0.45, coat=0.3), mat('#4bb15e', rough=0.45, coat=0.3)
        for i in range(15):
            turn, tilt, long = i * 137.5, 18 + (i % 5) * 13, 0.5 - (i % 5) * 0.045
            leaf = group((0, 0, 0.42), (0, tilt, turn), parent=pot)
            ball(1, (0, 0, long * 0.9), green if i % 2 else light, scale=(0.028, 0.105, long * 0.62), parent=leaf, n=24)
        # The shelf on the wall, for the game that's out
        y = Z(612)
        box((6.2, 2.5, 0.24), (X(1556), D - 1.25, y - 0.12), oak('X'), bevel=0.04)
        for x in (1350, 1762): box((0.16, 1.7, 0.3), (X(x), D - 0.86, y - 0.38), oak('Y'), bevel=0.04)

    # A warm lamp from the front left, a soft room, and little lamps in the closet and above the shelf on the wall
    kit.studio(10, samples)
    kit.dark()
    if tv:
        lamp((-7, -13, 9), 1750, 5, '#ffe6c6', (-2.5, 0, 0)); lamp((9, -12, 3), 520, 7, '#e6ebff', (3, 0, -1))
        lamp((X(1556), -1.2, 6.2), 420, 1.6, '#ffe0a8', (X(1556), D, 0.6)); lamp((-3.3, -3.2, 7.5), 300, 2.0, '#ffdca0', (-3.3, 0.6, 4))
    else:
        lamp((-3.4, -9, 7), 720, 3.5, '#ffe6c6', (0, 0, 0)); lamp((5, -9, 1), 260, 5, '#e6ebff', (0, 0, -1)); lamp((0, -2.4, 6.4), 70, 1.6, '#ffdca0', (0, 0.3, 3.6))
    s = bpy.context.scene
    wide, tall = P['W'] + 2 * P['air'][0], P['H'] + 2 * P['air'][1]
    kit.camera((0, -P['away'], 0), (0, 0, 0), 36 * P['away'] / (wide / 100))
    s.render.resolution_x, s.render.resolution_y = round(wide * scale), round(tall * scale)
    s.render.film_transparent = not tv
