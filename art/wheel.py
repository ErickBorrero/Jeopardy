# The prize wheel's rim, its SPIN button and its pointer. The slices are drawn by the site (shared/home/Wheel.jsx).
import kit
from kit import *
from kit import _add, _bevel, _mesh


def rim():
    g = group((0, 0, 0), (90, 0, 0))
    profile = [(1.0, -0.06), (1.0, 0.09), (1.03, 0.12), (1.075, 0.09), (1.12, 0.09), (1.165, 0.12), (1.195, 0.09), (1.195, -0.06)]
    n, m = 240, len(profile)
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in profile for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    _bevel(_add(bpy.data.objects.new('rim', _mesh(v, f, 50)), gold(0.22), parent=g), 0.012, 3)
    bulb = mat('#fff3cf', emit=5.5, glow='#ffdf9a', coat=0)
    for i in range(36):
        a = R(i * 10 + 5)
        ball(0.033, (1.0975 * math.cos(a), 1.0975 * math.sin(a), 0.105), bulb, parent=g, n=24)
    return 2.46


def spin():
    g = group((0, 0, 0), (90, 0, 0))
    cyl(0.94, 0.2, (0, 0, 0), gold(0.2), bevel=0.07, n=160, parent=g)
    cyl(0.8, 0.12, (0, 0, 0.1), mat('#16181f', rough=0.3), bevel=0.03, n=160, parent=g)
    lathe([(0.76, 0.0), (0.76, 0.08), (0.74, 0.14), (0.66, 0.2), (0.45, 0.245), (0.2, 0.262), (0.001, 0.266)], (0, 0, 0.12), mat('#e8172c', rough=0.2, coat=1.0), parent=g, n=160, smooth=60)
    text('SPIN', 0.5, (0, -0.40, 0), mat('#ffffff', rough=0.35, coat=0.4), depth=0.07, bevel=0.012)
    return 2.0


def pointer():  # points left, at the game it picked
    slab([(-0.86, 0), (-0.1, 0.36), (0.42, 0.36), (0.6, 0.18), (0.6, -0.18), (0.42, -0.36), (-0.1, -0.36)], 0.2, (0, 0, 0), gold(0.2), bevel=0.05)
    slab([(-0.6, 0), (-0.04, 0.24), (0.38, 0.24), (0.47, 0.13), (0.47, -0.13), (0.38, -0.24), (-0.04, -0.24)], 0.12, (0, -0.1, 0), mat('#e8172c', rough=0.2, coat=1.0), bevel=0.04)
    ball(0.1, (0.24, -0.17, 0), gold(0.2), scale=(1, 0.5, 1))
    return 1.9


# Each of them says how wide the picture around it is.
def scene(what, size, samples):
    wide = {'rim': rim, 'spin': spin, 'pointer': pointer}[what]()
    kit.studio(size, samples)
    kit.dark()
    lamp((-3, -7, 5), 520, 3.2, '#fff1dc', (0, 0, 0)); lamp((4, -7, 1), 200, 4, '#dbe6ff', (0, 0, 0)); lamp((0, -5, -5), 120, 4, '#ffe2b8', (0, 0, 0))
    kit.camera((0, -12, 0), (0, 0, 0), flat=wide)
