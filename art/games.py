# A picture for every game: a toy on a round stand. python art/draw.py <name> draws one (README.md).
# Each function is named after a game, as in shared/home/games.js. It starts with the stand, whose top is at z = 0, and puts
# the toy on it with the shapes in kit.py. The picture shows x from -2 to 2 and z up to 3, and the camera is in front.
import os
import random
import tempfile

from PIL import Image, ImageDraw

import kit
from kit import *
from kit import _add, _bevel, _mats


def image_mat(path, rough=0.6, coat=0.1, project=None, scale=1.0):
    m = bpy.data.materials.new('img'); m.use_nodes = True
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(path); i.extension = 'REPEAT'
    if project:
        # The wall's pattern as the camera sees it: whatever stands in front of the wall gets what's right behind it.
        cam, wall_y = project
        L = t.links; N = t.nodes.new
        g = N('ShaderNodeNewGeometry'); sub = N('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = cam
        L.new(g.outputs['Position'], sub.inputs[0]); s = N('ShaderNodeSeparateXYZ'); L.new(sub.outputs[0], s.inputs[0])
        d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[0].default_value = wall_y - cam[1]; L.new(s.outputs['Y'], d.inputs[1])
        sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; L.new(sub.outputs[0], sc.inputs[0]); L.new(d.outputs[0], sc.inputs['Scale'])
        ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; ad.inputs[1].default_value = cam; L.new(sc.outputs[0], ad.inputs[0])
        s2 = N('ShaderNodeSeparateXYZ'); L.new(ad.outputs[0], s2.inputs[0]); c = N('ShaderNodeCombineXYZ')
        for a, o in (('X', 'X'), ('Y', 'Z')):
            k = N('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = scale; L.new(s2.outputs[o], k.inputs[0]); L.new(k.outputs[0], c.inputs[a])
        L.new(c.outputs[0], i.inputs[0])
    t.links.new(i.outputs[0], b.inputs['Base Color'])
    return m


def leafy(m='#2f8a34', m2='#14521f'):
    key = ('leafy', m, m2)
    if key in _mats: return _mats[key]
    x = bpy.data.materials.new('leaf'); x.use_nodes = True; t = x.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = 0.55
    v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 15; c = t.nodes.new('ShaderNodeTexCoord')
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = lin('#63c24a'); r.color_ramp.elements[1].color = lin(m2); r.color_ramp.elements[1].position = 0.75
    e = r.color_ramp.elements.new(0.35); e.color = lin(m)
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = 1.0; u.inputs['Distance'].default_value = 0.09; u.invert = True
    t.links.new(c.outputs['Object'], v.inputs['Vector']); t.links.new(v.outputs['Distance'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    t.links.new(v.outputs['Distance'], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    _mats[key] = x
    return x


def leaves(z, parent=None, m='#5fae4a'):
    for s in (-1, 1): ball(1, (s * 0.12, 0, z + 0.16), mat(m, rough=0.4, coat=0.4), scale=(0.12, 0.045, 0.25), rot=(0, s * 32, 0), parent=parent)


def jeopardy():
    stand('#0b1aa8', '#1426d8')
    g = group((0, 0.42, 0.02), (-5, 0, 0))
    blue, dark = mat('#1230e8', rough=0.25, coat=0.6), mat('#050a4d', rough=0.4)
    for c in range(5):
        a = (c - 2) * 9.5
        r = 3.9
        col = group((math.sin(R(a)) * r, r - math.cos(R(a)) * r, 0), (0, 0, a), parent=g)
        box((0.665, 0.14, 2.66), (0, 0.07, 1.35), dark, bevel=0.03, parent=col)
        for r_, v in enumerate(('$200', '$400', '$600', '$800')):
            z = 2.31 - r_ * 0.635
            box((0.6, 0.1, 0.57), (0, -0.03, z), blue, bevel=0.04, parent=col)
            text(v, 0.27, (0, -0.085, z), mat('#ffcc33', rough=0.28, coat=0.6), depth=0.03, bevel=0.005, parent=col)
    # The buzzer
    cyl(0.56, 0.24, (0.82, -0.84, 0.13), mat('#16181f', rough=0.3), bevel=0.06)
    torus(0.42, 0.036, (0.82, -0.84, 0.255), gold())
    ball(0.385, (0.82, -0.84, 0.24), mat('#e8172c', rough=0.18, coat=1.0), scale=(1, 1, 0.74))


def feud():
    stand('#c8500a', '#ff8a00')
    g = group((0, 0.34, 0.0), (-4, 0, 0))
    def arch(w, h, r):  # flat bottom, wide round top
        return [(-w / 2, 0), (w / 2, 0), (w / 2, h - r)] + [(w / 2 * math.cos(R(a)), h - r + r * math.sin(R(a))) for a in range(6, 175, 6)] + [(-w / 2, h - r)]
    slab(arch(3.06, 2.78, 0.62), 0.24, (0, 0.08, 0.03), mat('#ff8a00', rough=0.25, coat=0.7), bevel=0.06, parent=g)
    slab(arch(2.56, 2.34, 0.5), 0.1, (0, -0.06, 0.21), mat('#1a0a3c', rough=0.4), bevel=0.02, parent=g)
    bulb = mat('#fff0c0', emit=4.5, glow='#ffd98a', coat=0)
    path = [(1.405, 0.12 + i * 0.275) for i in range(7)] + [(1.405 * math.cos(R(a)), 1.98 + 0.56 * math.sin(R(a))) for a in range(12, 169, 12)] + [(-1.405, 1.77 - i * 0.275) for i in range(7)]
    for x, z in path: ball(0.058, (x, -0.07, z + 0.14), bulb, parent=g, n=20)
    bar, num = mat('#1a46f0', rough=0.22, coat=0.7), mat('#ffd24a', rough=0.3, coat=0.3)
    white = mat('#ffffff', rough=0.4)
    for i, w in enumerate((1.02, 0.78, 0.9, 0.6)):
        z = 1.98 - i * 0.46
        box((2.2, 0.12, 0.385), (0, -0.12, z), bar, bevel=0.05, parent=g)
        text(str(i + 1), 0.235, (-0.92, -0.2, z), num, depth=0.03, bevel=0.005, parent=g)
        box((w, 0.03, 0.1), (-0.66 + w / 2, -0.19, z), white, bevel=0.014, parent=g)
        text(('42', '27', '16', '8')[i], 0.235, (0.86, -0.2, z), num, depth=0.03, bevel=0.005, parent=g)
    # The strike
    x = group((0.94, -0.78, 0.56), (-10, 8, -14))
    red = mat('#f0172a', rough=0.2, coat=0.9)
    for a in (45, -45): box((1.3, 0.24, 0.31), (0, 0, 0), red, rot=(0, a, 0), bevel=0.06, parent=x)


def millionaire():
    stand('#10186e', '#1c2aa8')
    torus(1.3, 0.03, (0, 0, 0.03), mat('#8fb0ff', emit=6, glow='#6f8dff'), n=160)
    coin, rim = gold(0.24), gold(0.14)
    random.seed(4)
    spots = [(-1.0, -0.62, 2), (-0.36, -0.88, 4), (0.36, -0.8, 7), (0.98, -0.42, 11), (1.12, 0.32, 16)]
    for x, y, n in spots:  # a staircase of coins
        for k in range(n):
            cyl(0.355, 0.1, (x + random.uniform(-.018, .018), y + random.uniform(-.018, .018), 0.07 + k * 0.107), coin, bevel=0.02, n=64)
    g = group((-0.36, 0.5, 1.4), (-5, 0, 12))
    cyl(1.36, 0.22, (0, 0, 0), coin, rot=(90, 0, 0), bevel=0.06, n=160, parent=g)
    torus(1.18, 0.065, (0, -0.1, 0), rim, rot=(90, 0, 0), parent=g, n=160)
    text('$', 1.5, (0, -0.12, 0), rim, depth=0.12, bevel=0.03, parent=g)


def chain():
    stand('#0b2a4a', '#10406e')
    def link(loc, rot, m, L=0.4, W=0.44, r=0.165):
        pts = [(L + W * math.cos(R(a)), 0, W * math.sin(R(a))) for a in range(-90, 91, 10)] + [(-L + W * math.cos(R(a)), 0, W * math.sin(R(a))) for a in range(90, 271, 10)]
        return tube(pts, r, m, loc, rot, closed=True, smooth=False)
    cyan, pink = mat('#12c9f2', rough=0.18, coat=1.0), mat('#ff3d98', rough=0.18, coat=1.0)
    d = Vector((0.9, 0.0, 0.52))
    c = Vector((0.0, 0.36, 1.56))
    ang = -math.degrees(math.atan2(d.z, d.x))
    link(c - d, (0, ang, 0), cyan); link(c + d, (0, ang, 0), cyan)
    link(c, (80, ang, 0), pink)
    tile, ink = mat('#ffcf33', rough=0.3, coat=0.5), mat('#2a1d00', rough=0.5)
    for i, ch in enumerate('LINK'):
        x = (i - 1.5) * 0.63
        t = group((x, -0.92 + abs(i - 1.5) * 0.08, 0.32), (-12, 0, (i - 1.5) * 5))
        box((0.58, 0.2, 0.6), (0, 0, 0), tile, bevel=0.07, parent=t)
        text(ch, 0.36, (0, -0.11, 0), ink, depth=0.02, bevel=0.003, parent=t)


def wavelength():
    stand('#4a1f78', '#6a2c91')
    g = group((0, 0.1, 0.42), (-6, 0, 0))
    box((2.7, 0.74, 0.44), (0, 0.0, -0.19), mat('#2b1846', rough=0.3, coat=0.6), bevel=0.11, parent=g)
    half = lambda r: arc(0, 0, r, 0, 180, 60)
    slab(half(1.72), 0.3, (0, 0.05, 0.02), mat('#2ec4b6', rough=0.25, coat=0.7), bevel=0.06, parent=g)
    slab(half(1.52), 0.08, (0, -0.12, 0.05), mat('#fff3d6', rough=0.45), bevel=0.012, parent=g)
    for (p, col), i in zip(((2, '#ffc83a'), (3, '#f4784f'), (4, '#ee2f61'), (3, '#f4784f'), (2, '#ffc83a')), range(5)):
        a = 78 + i * 15
        slab([(0, 0)] + arc(0, 0, 1.45, a + 0.5, a + 14.5, 8), 0.05, (0, -0.17, 0.05), mat(col, rough=0.35, coat=0.4), bevel=0.006, parent=g)
        b = R(a + 7.5)
        text(str(p), 0.22, (math.cos(b) * 1.24, -0.205, 0.05 + math.sin(b) * 1.24), mat('#3a1030', rough=0.5), rot=(0, 90 - (a + 7.5), 0), depth=0.012, bevel=0.002, parent=g)
    n = group((0, -0.3, 0.05), (0, -20, 0), parent=g)
    slab([(-0.075, 0), (0.075, 0), (0.03, 1.02), (-0.03, 1.02)], 0.08, (0, 0, 0), mat('#c0101c', rough=0.2, coat=0.9), bevel=0.014, parent=n)
    cyl(0.29, 0.2, (0, -0.02, 0.0), mat('#2b1846', rough=0.25, coat=0.8), rot=(90, 0, 0), bevel=0.05, parent=n)
    torus(0.25, 0.034, (0, -0.115, 0.0), gold(), rot=(90, 0, 0), parent=n)


def codenames():
    stand('#22262f', '#343a48')
    # Word cards on a slanted table
    colors = ['#ead9b4', '#d7263d', '#ead9b4', '#1f6fd6', '#1f6fd6', '#ead9b4', '#15171c', '#ead9b4', '#ead9b4', '#d7263d', '#1f6fd6', '#d7263d']
    g = group((0, 0.72, 1.3), (-14, 0, 0))
    box((3.0, 0.14, 2.5), (0, 0.1, 0.0), mat('#171a21', rough=0.4, coat=0.3), bevel=0.06, parent=g)
    for i, c in enumerate(colors):
        x, z = (i % 4 - 1.5) * 0.71, 0.8 - (i // 4) * 0.78
        box((0.64, 0.08, 0.68), (x, 0, z), mat(c, rough=0.4, coat=0.35), bevel=0.04, parent=g)
        if c == '#ead9b4': box((0.42, 0.02, 0.07), (x, -0.045, z - 0.16), mat('#b9a06f', rough=0.5), bevel=0.008, parent=g)
    def agent(x, y, col, dark, turn):
        a = group((x, y, 0), (0, 0, turn), 1.28)
        coat, hat = mat(col, rough=0.33, coat=0.5), mat(dark, rough=0.42, coat=0.3)
        lathe([(0.42, 0.0), (0.44, 0.04), (0.42, 0.1), (0.33, 0.42), (0.25, 0.72), (0.2, 0.84), (0.1, 0.9)], (0, 0, 0.012), coat, parent=a)
        for s in (-1, 1): box((0.26, 0.05, 0.3), (s * 0.1, -0.22, 0.75), hat, rot=(14, s * 32, 0), bevel=0.02, parent=a)
        ball(0.25, (0, 0, 1.05), mat('#f6dcb5', rough=0.45), parent=a)
        box((0.4, 0.06, 0.1), (0, -0.225, 1.08), mat('#0b0c10', rough=0.12, coat=1), bevel=0.03, parent=a)
        lathe([(0.45, 0.0), (0.46, 0.02), (0.44, 0.035), (0.27, 0.05), (0.27, 0.06), (0.25, 0.28), (0.2, 0.33), (0.12, 0.31), (0.02, 0.3)], (0, 0.0, 1.18), hat, rot=(-6, 0, 0), parent=a)
        lathe([(0.276, 0.0), (0.278, 0.01), (0.27, 0.08), (0.268, 0.081)], (0, 0.0, 1.235), mat('#0f1116', rough=0.4), rot=(-6, 0, 0), parent=a)
    agent(-0.68, -0.6, '#d7263d', '#8f1022', 14)
    agent(0.68, -0.6, '#1f6fd6', '#0f3f85', -14)


def labyrinth():
    stand('#1d4423', '#3b7d34')
    g = group((0, 0.12, 0.78), (35, 0, 0))   # the maze leans toward you, like the wooden toy
    cyl(1.62, 0.16, (0, 0, -0.05), wood('#b98a55', '#8a5c30', axis='X'), bevel=0.05, n=160, parent=g)
    cyl(1.5, 0.02, (0, 0, 0.04), mat('#d8c08a', rough=0.8, coat=0), bevel=0.004, n=160, parent=g)
    hedge = leafy()
    def ring(r, a0, a1, h=0.4, w=0.15):
        n = max(3, int(abs(a1 - a0) / 5)); v = []; f = []
        for i in range(n + 1):
            a = R(a0 + (a1 - a0) * i / n)
            for rr, z in ((r - w / 2, 0), (r + w / 2, 0), (r + w / 2, h), (r - w / 2, h)): v.append((rr * math.cos(a), rr * math.sin(a), z))
        for i in range(n):
            for k in range(4): f.append((i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k))
        f += [(3, 2, 1, 0), tuple(n * 4 + k for k in range(4))]
        ob = _bevel(_add(bpy.data.objects.new('hedge', kit._mesh(v, f, 40)), hedge, (0, 0, 0.05), parent=g), 0.045, 3)
    def wall(a, r0, r1, h=0.4, w=0.15):
        m = (r0 + r1) / 2; box((r1 - r0 + 0.1, w, h), (m * math.cos(R(a)), m * math.sin(R(a)), 0.05 + h / 2), hedge, rot=(0, 0, a), bevel=0.045, seg=3, parent=g)
    ring(1.38, -78, 248)
    ring(1.03, -40, 128); ring(1.03, 150, 292)
    ring(0.68, -120, 40); ring(0.68, 66, 214)
    ring(0.36, 100, 390)
    wall(20, 1.03, 1.38); wall(196, 1.03, 1.38); wall(100, 0.68, 1.03); wall(292, 0.68, 1.03); wall(214, 0.36, 0.68); wall(330, 0.36, 0.68)
    # The way out in the middle, and somebody looking for it
    fl = group((0, 0, 0.05), (-35, 0, 0), parent=g)
    cyl(0.034, 1.35, (0, 0, 0.67), gold(), bevel=0.008, n=24, parent=fl)
    slab([(0, 0), (0.78, 0.25), (0, 0.52)], 0.045, (0.03, 0, 0.8), mat('#ffcc33', rough=0.35), bevel=0.012, parent=fl)
    p = group((0.2, -1.2, 0.05), (-30, 0, 0), 1.15, parent=g)
    lathe([(0.12, 0), (0.13, 0.03), (0.07, 0.3), (0.03, 0.34)], (0, 0, 0), mat('#ff5a3c', rough=0.25, coat=0.8), parent=p)
    ball(0.1, (0, 0, 0.4), mat('#ffe0bd', rough=0.4), parent=p)


def wallflowers():
    stand('#7f5aa6', '#c99a63')
    im = Image.new('RGB', (512, 512), '#9b86c4'); d = ImageDraw.Draw(im)
    for x, y, r, c in [(128, 128, 62, '#f3e6c4'), (384, 384, 62, '#f3e6c4'), (384, 128, 50, '#6d4f9e'), (128, 384, 50, '#6d4f9e')]:
        big = Image.new('L', (r * 8, r * 8)); ImageDraw.Draw(big).ellipse((0, 0, r * 8 - 1, r * 8 - 1), fill=255); big = big.resize((r * 2, r * 2), Image.LANCZOS)
        im.paste(Image.new('RGB', (r * 2, r * 2), c), (x - r, y - r), big)
    path = os.path.join(tempfile.mkdtemp(), 'dots.png'); im.save(path)
    # Where studio() puts the camera (elev 17, 12 away, looking at z = 1.2)
    cam = (0, -12 * math.cos(R(17)), 1.2 + 12 * math.sin(R(17)))
    wy = 0.52
    paper = image_mat(path, 0.55, 0.12, (cam, wy), 0.92)
    skin = image_mat(path, 0.3, 0.6, (cam, wy), 0.92)
    box((3.0, 0.14, 2.72), (0, wy + 0.07, 1.36), paper, bevel=0.02)
    box((3.06, 0.2, 0.2), (0, wy + 0.04, 0.11), mat('#fffaf0', rough=0.35), bevel=0.03)
    box((3.1, 0.24, 0.12), (0, wy + 0.07, 2.76), mat('#fffaf0', rough=0.35), bevel=0.04)
    # A painting on the wall
    f = group((-0.88, wy - 0.05, 1.86), (0, 0, 0))
    box((0.98, 0.09, 0.8), (0, 0, 0), gold(0.3), bevel=0.03, parent=f)
    box((0.8, 0.04, 0.62), (0, -0.04, 0), mat('#7cc6e8', rough=0.5), bevel=0.005, parent=f)
    slab([(-0.4, -0.31), (0.4, -0.31), (0.4, -0.08), (0.1, 0.06), (-0.14, -0.1), (-0.4, 0.02)], 0.02, (0, -0.065, 0), mat('#3f9a57', rough=0.5), bevel=0.003, parent=f)
    ball(0.1, (0.2, -0.06, 0.16), mat('#ffd23f', rough=0.4), scale=(1, 0.2, 1), parent=f)
    # The Bud, painted like the wallpaper: body, leaf arms, feet and sprout as in the game
    b = group((0.5, -0.12, 0.0), (0, 0, -8), 2.5)
    # Half as wide since the family picked that on 2026-12-25 (shared/hideseek/bud.js)
    prof = [(0.001, 0.1), (0.05, 0.1035), (0.0975, 0.15), (0.1235, 0.26), (0.1275, 0.36), (0.1205, 0.48), (0.109, 0.6), (0.095, 0.7), (0.0595, 0.772), (0.028, 0.798), (0.001, 0.805)]
    fine = []
    for i in range(len(prof) - 1):  # smooth it out
        p0, p1, p2, p3 = prof[max(0, i - 1)], prof[i], prof[i + 1], prof[min(len(prof) - 1, i + 2)]
        for k in range(6):
            t = k / 6; fine.append(tuple(max(0.0005, 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3)) for j in (0, 1)))
    lathe(fine + [prof[-1]], (0, 0, 0), skin, parent=b, smooth=180)
    for s in (-1, 1):
        ball(1, (s * 0.163, -0.015, 0.425), skin, scale=(0.046, 0.034, 0.185), rot=(0, -s * 17, 0), parent=b)
        ball(1, (s * 0.062, -0.035, 0.062), skin, scale=(0.056, 0.088, 0.062), parent=b)
        ball(1, (s * 0.04, 0, 0.88), skin, scale=(0.038, 0.016, 0.092), rot=(0, s * 28, 0), parent=b)
        ball(0.026, (s * 0.044, -0.108, 0.56), mat('#2b2622', rough=0.15, coat=1), scale=(0.94, 0.6, 1.3), parent=b)
    # Paint pot and brush, just put down
    pot = group((-0.72, -0.82, 0.02), (0, 0, 12))
    cyl(0.34, 0.5, (0, 0, 0.26), mat('#f2f4f8', rough=0.25, coat=0.6), bevel=0.03, parent=pot)
    torus(0.335, 0.028, (0, 0, 0.51), mat('#cfd4de', rough=0.2, metal=1, coat=0), parent=pot)
    cyl(0.31, 0.02, (0, 0, 0.515), mat('#a48fd0', rough=0.4, coat=0.2), bevel=0.004, parent=pot)
    for x, l in ((-0.12, 0.3), (0.05, 0.2), (0.17, 0.25)): box((0.1, 0.05, l), (x, -0.32, 0.5 - l / 2), mat('#9b86c4', rough=0.12, coat=1), bevel=0.024, parent=pot)
    br = group((0.12, 0.02, 0.62), (0, 24, 0), parent=pot)
    cyl(0.042, 0.72, (0, 0, 0.36), wood('#e2a558', '#c07f35'), bevel=0.02, n=24, r2=0.03, parent=br)
    box((0.2, 0.09, 0.15), (0, 0, -0.03), mat('#cfd4de', rough=0.2, metal=1, coat=0), bevel=0.015, parent=br)


def prophunt():  # a traffic cone that has feet, and looks around to see if anybody noticed
    stand('#3a2a78', '#6a50bb')
    g = group((0, 0, 0), (0, 0, -6), 1.12)
    orange, white, skin = mat('#ff6a13', rough=0.32, coat=0.6), mat('#fbfbff', rough=0.35, coat=0.5), mat('#9b86c4', rough=0.35, coat=0.6)
    for s in (-1, 1): ball(1, (s * 0.36, -0.3, 0.13), skin, scale=(0.25, 0.34, 0.15), rot=(0, 0, -s * 8), parent=g)
    box((1.92, 1.6, 0.17), (0, 0.05, 0.36), orange, bevel=0.075, parent=g)
    r = lambda z: 0.72 - (z - 0.44) * 0.29
    pts = [(r(0.44) + 0.05, 0.44), (r(0.5), 0.5)] + [(r(z), z) for z in (1.0, 1.5, 2.0, 2.28)] + [(0.13, 2.36), (0.02, 2.37)]
    lathe(pts, (0, 0.05, 0), orange, parent=g, n=96)
    for a, b in ((0.72, 0.98), (1.72, 1.98)): lathe([(r(a) - 0.01, a), (r(a) + 0.018, a + 0.012), (r(b) + 0.018, b - 0.012), (r(b) - 0.01, b)], (0, 0.05, 0), white, parent=g, n=96)
    leaves(2.36, g)
    for s in (-1, 1):
        ball(0.205, (s * 0.21, -0.38, 1.4), mat('#ffffff', rough=0.12, coat=1), scale=(1, 0.62, 1.15), parent=g)
        ball(0.105, (s * 0.21 + 0.07, -0.497, 1.41), mat('#1d1712', rough=0.1, coat=1), scale=(1, 0.42, 1.15), parent=g)


def night():  # the child with the wooden mask, holding up a lantern
    stand('#173a34', '#3f7a45')
    g = group((-0.22, 0.05, 0), (0, 0, 8), 1.22)
    bark, cloak, face = wood('#7d6a4a', '#4c3c28', scale=3), mat('#5b7a4c', rough=0.75, coat=0, bump=(9, 0.5)), wood('#f0cf94', '#c89a58', scale=1.6)
    hole, horn = mat('#1c130c', rough=0.6, coat=0), wood('#c79a63', '#8a6236')
    for s in (-1, 1): ball(1, (s * 0.24, -0.16, 0.09), bark, scale=(0.19, 0.27, 0.11), rot=(0, 0, -s * 10), parent=g)
    lathe([(0.02, 0.1), (0.62, 0.12), (0.63, 0.2), (0.5, 0.7), (0.36, 1.05), (0.2, 1.2), (0.02, 1.22)], (0, 0, 0), cloak, parent=g, n=72)
    torus(0.3, 0.12, (0, 0, 1.13), mat('#d8cdb6', rough=0.9, coat=0, bump=(14, 0.6)), parent=g)
    h = group((0, -0.02, 1.62), (4, 0, 0), parent=g)
    ball(0.44, (0, 0.06, 0), bark, scale=(1, 0.95, 1.05), parent=h)
    # The mask: a long face with a ridge, and dark eyes
    slab([(-0.36, 0.34), (-0.16, 0.42), (0.16, 0.42), (0.36, 0.34), (0.42, 0.06), (0.3, -0.24), (0.13, -0.56), (-0.13, -0.56), (-0.3, -0.24), (-0.42, 0.06)], 0.16, (0, -0.4, 0), face, bevel=0.05, parent=h)
    slab([(-0.07, 0.34), (0.07, 0.34), (0.11, -0.46), (-0.11, -0.46)], 0.12, (0, -0.48, 0), face, bevel=0.045, parent=h)
    for s in (-1, 1):
        ball(0.12, (s * 0.21, -0.5, 0.06), hole, scale=(1.05, 0.35, 0.8), rot=(0, s * 14, 0), parent=h)
        ball(0.026, (s * 0.05, -0.57, -0.38), hole, scale=(1, 0.5, 1.4), parent=h)
        tube([(s * 0.2, 0, 0.3), (s * 0.46, 0, 0.56), (s * 0.72, 0, 0.66), (s * 0.8, 0, 1.0)], 0.062, horn, parent=h)
        tube([(s * 0.5, 0, 0.57), (s * 0.5, -0.02, 0.76), (s * 0.44, -0.02, 0.92)], 0.05, horn, parent=h)
    lathe([(0.3, -0.05), (0.49, -0.06), (0.52, 0.02), (0.45, 0.16), (0.27, 0.28), (0.05, 0.33), (0.045, 0.44), (0.01, 0.45)], (0, 0.04, 0.3), mat('#8fbf4a', rough=0.6, coat=0.1, bump=(12, 0.4)), parent=h, n=64)
    # Its necklace
    ball(0.13, (0, -0.52, 0.86), mat('#54f07a', rough=0.15, coat=1, emit=1.6), scale=(0.85, 0.6, 1.2), parent=g)
    # The lantern
    tube([(0.34, -0.1, 0.98), (0.62, -0.3, 1.02), (0.86, -0.36, 1.2)], 0.1, bark, parent=g)
    l = group((0.95, -0.4, 0.72), (0, 0, 10), 1.12, parent=g)
    iron = mat('#33363f', rough=0.35, metal=0.8, coat=0.2)
    torus(0.13, 0.026, (0, 0, 0.5), iron, rot=(90, 0, 0), parent=l)
    lathe([(0.34, 0.24), (0.34, 0.28), (0.1, 0.44), (0.02, 0.45)], (0, 0, 0), iron, parent=l, n=6, smooth=0)
    cyl(0.32, 0.08, (0, 0, -0.28), iron, bevel=0.02, n=6, parent=l)
    cyl(0.22, 0.46, (0, 0, 0), mat('#ffb63a', rough=0.3, emit=2.6, glow='#ff9a1e'), bevel=0.05, n=48, parent=l)
    ball(0.1, (0, -0.16, -0.03), mat('#fff3c4', emit=5, glow='#ffe9a0'), scale=(0.8, 0.8, 1.7), parent=l)
    for i in range(6): cyl(0.026, 0.52, (0.29 * math.cos(R(60 * i)), 0.29 * math.sin(R(60 * i)), 0), iron, bevel=0.004, n=12, parent=l)
    # Fireflies
    for x, z, r in ((-1.25, 1.75, 0.085), (-1.12, 0.75, 0.07), (1.22, 2.2, 0.08)): ball(r, (x, -0.5, z), mat('#d4ff5a', rough=0.3, emit=3), parent=None)


def bingo():
    stand('#7a1c3b', '#a3264f')
    # A card with daubs, behind the balls
    c = group((0.0, 0.62, 1.5), (-9, 5, 0))
    box((2.5, 0.1, 2.9), (0, 0.05, 0), mat('#fff8e7', rough=0.5, coat=0.2), bevel=0.05, parent=c)
    ink, daub = mat('#33151f', rough=0.6), mat('#e8336d', rough=0.35, coat=0.5)
    col = ['#2f7fe0', '#e23d3d', '#8a5bd6', '#1f9d57', '#ee8a12']
    nums = [[7, 12, 3, 9, 14], [22, 18, 27, 30, 16], [39, 44, 0, 33, 41], [53, 48, 60, 51, 57], [66, 71, 62, 75, 69]]
    hits = {(0, 0), (1, 1), (2, 2), (3, 3), (4, 0), (1, 3), (4, 2)}
    for i in range(5):
        x = (i - 2) * 0.46
        box((0.43, 0.05, 0.42), (x, -0.01, 1.14), mat(col[i], rough=0.35, coat=0.4), bevel=0.025, parent=c)
        text('BINGO'[i], 0.27, (x, -0.045, 1.14), mat('#ffffff', rough=0.4), depth=0.02, bevel=0.003, parent=c)
        for j in range(5):
            z = 0.66 - j * 0.46
            box((0.42, 0.03, 0.42), (x, 0.0, z), mat('#f1e3c4', rough=0.55, coat=0), bevel=0.012, parent=c)
            if (i, j) in hits: cyl(0.165, 0.03, (x, -0.02, z), daub, rot=(90, 0, 0), bevel=0.01, n=48, parent=c)
            elif nums[i][j]: text(str(nums[i][j]), 0.19, (x, -0.02, z), ink, depth=0.008, bevel=0.001, parent=c)
    def bb(x, y, z, r, color, letter, n, rx=0, rz=0):
        b = group((x, y, z), (rx, 0, rz), r)
        ball(1, (0, 0, 0), mat(color, rough=0.12, coat=1.0), parent=b, n=72)
        # the white spot follows the ball's curve
        q = 0.66; pr = [(max(0.0005, 1.012 * math.sin(k * math.asin(q) / 14)), 1.012 * math.cos(k * math.asin(q) / 14)) for k in range(14, -1, -1)]
        lathe(pr, (0, 0, 0), mat('#ffffff', rough=0.25, coat=0.6), rot=(90, 0, 0), parent=b, smooth=180)
        text(letter, 0.24, (0, -1.0, 0.33), mat(color, rough=0.5), depth=0.02, bevel=0.002, rot=(-14, 0, 0), parent=b)
        text(n, 0.46, (0, -1.0, -0.1), mat('#1d1218', rough=0.5), depth=0.02, bevel=0.003, rot=(4, 0, 0), parent=b)
    bb(-0.94, -0.52, 0.6, 0.58, '#2f7fe0', 'B', '7', -6, -8)
    bb(0.98, -0.5, 0.56, 0.54, '#ee8a12', 'O', '66', -4, 12)
    bb(0.06, -0.92, 0.64, 0.62, '#1f9d57', 'G', '53', -6, 3)


def ladder():
    stand('#4a2c7c', '#5b3a92')
    g = group((0, 0.28, 0.02), (-9, 0, 0))
    w = wood('#b9824a', '#8a5427')
    for s in (-1, 1):
        box((0.2, 0.24, 3.06), (s * 1.24, 0.02, 1.53), w, bevel=0.06, parent=g)
    cream, green, warm, ink = mat('#fbeccb', rough=0.35, coat=0.4), mat('#57c878', rough=0.3, coat=0.6), mat('#ffb45e', rough=0.3, coat=0.6), mat('#33200f', rough=0.5)
    words = ['WARM', 'WARD', 'CARD', 'CORD', 'COLD']
    for i, word in enumerate(words):
        z = 2.68 - i * 0.595
        box((2.36, 0.1, 0.1), (0, 0.06, z), wood('#b9824a', '#8a5427', axis='X'), bevel=0.03, parent=g)
        for k, ch in enumerate(word):
            changed = i < 4 and words[i + 1][k] != ch
            t = group(((k - 1.5) * 0.545, -0.08, z), parent=g)
            box((0.51, 0.19, 0.525), (0, 0, 0), warm if i == 0 else green if changed else cream, bevel=0.06, parent=t)
            text(ch, 0.32, (0, -0.103, 0), ink, depth=0.02, bevel=0.003, parent=t)


def battleship():
    stand('#0d3048', '#0b3a57', trim=True)
    # Water: a glossy disc with waves
    n = 150; v, f, idx = [], [], {}
    random.seed(2)
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = (i / n * 2 - 1) * 1.46, (j / n * 2 - 1) * 1.46
            if x * x + y * y <= 1.46 ** 2:
                z = 0.03 * math.sin(4.2 * x + 2.0 * y) + 0.022 * math.sin(-3.1 * x + 6.2 * y + 1) + 0.014 * math.sin(11 * x + 3 * y) + 0.012 * math.sin(2 * x - 12 * y)
                idx[(i, j)] = len(v); v.append((x, y, 0.1 + z))
    for j in range(n):
        for i in range(n):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in idx for k in q): f.append(tuple(idx[k] for k in q))
    _add(bpy.data.objects.new('sea', kit._mesh(v, f, 180)), mat('#0f6fa8', rough=0.08, coat=1.0, bump=(26, 0.25)))
    cyl(1.47, 0.1, (0, 0, 0.05), mat('#0c5583', rough=0.2, coat=0.8), bevel=0.02, n=160)
    line = mat('#8fd6ff', rough=0.4, emit=0.7)
    for k in (-0.9, -0.45, 0, 0.45, 0.9):
        l = math.sqrt(1.43 ** 2 - k * k)
        box((0.016, 2 * l, 0.012), (k, 0, 0.165), line, bevel=0.002); box((2 * l, 0.016, 0.012), (0, k, 0.165), line, bevel=0.002)
    # The ship, coming at you at an angle
    s = group((0.02, 0.18, 0.12), (0, 0, -24), 1.12)
    hull, deck, dark, light = mat('#7f8c99', rough=0.35, coat=0.4), mat('#b98d5b', rough=0.5), mat('#4b5661', rough=0.35, coat=0.4), mat('#a9b5c1', rough=0.33, coat=0.4)
    out = lambda k, t: [(-1.5, 0), (-1.42, 0.24 * k), (-1.0, 0.33 * k), (0.4, 0.33 * k), (1.0, 0.24 * k), (1.62 * t, 0), (1.0, -0.24 * k), (0.4, -0.33 * k), (-1.0, -0.33 * k), (-1.42, -0.24 * k)]
    lo, hi = out(0.72, 0.9), out(1.0, 1.04); m = len(lo)
    hv = [(x, y, -0.05) for x, y in lo] + [(x, y, 0.4 + (0.1 if x > 1.2 else 0.0)) for x, y in hi]
    hf = [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)] + [tuple(range(m - 1, -1, -1)), tuple(range(m, 2 * m))]
    _bevel(_add(bpy.data.objects.new('hull', kit._mesh(hv, hf, 25)), hull, parent=s), 0.03, 3)
    red = [(x * 1.004, y * 1.03, z) for z, k in ((0.0, 0), (0.1, 1)) for x, y in [(a + (b - a) * (0.12 + 0.22 * k), c + (d - c) * (0.12 + 0.22 * k)) for (a, c), (b, d) in zip(lo, hi)]]
    _add(bpy.data.objects.new('stripe', kit._mesh(red, [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], 25)), mat('#c8202f', rough=0.35, coat=0.5), parent=s)
    box((1.05, 0.46, 0.2), (-0.1, 0, 0.5), light, bevel=0.05, parent=s)
    box((0.6, 0.36, 0.26), (0.02, 0, 0.72), light, bevel=0.05, parent=s)
    box((0.34, 0.3, 0.3), (0.12, 0, 0.98), light, bevel=0.05, parent=s)
    box((0.36, 0.32, 0.07), (0.13, 0, 1.03), mat('#10202c', rough=0.1, coat=1), bevel=0.02, parent=s)
    cyl(0.022, 0.62, (0.06, 0, 1.4), dark, bevel=0.006, n=20, parent=s)
    box((0.03, 0.42, 0.03), (0.06, 0, 1.5), dark, bevel=0.01, parent=s)
    ball(0.035, (0.06, 0, 1.72), mat('#ff3b3b', emit=3), parent=s, n=20)
    for x in (-0.3, -0.62):
        cyl(0.125, 0.42, (x, 0, 0.8), dark, rot=(0, -8, 0), bevel=0.03, n=48, parent=s); cyl(0.13, 0.09, (x - 0.02, 0, 0.93), mat('#c8202f', rough=0.35), rot=(0, -8, 0), bevel=0.01, n=48, parent=s)
    def turret(x, z, turn):
        t = group((x, 0, z), (0, 0, turn), parent=s)
        cyl(0.2, 0.14, (0, 0, 0.05), dark, bevel=0.03, n=48, parent=t); box((0.32, 0.32, 0.16), (0.02, 0, 0.18), hull, bevel=0.06, parent=t)
        for y in (-0.08, 0.08): cyl(0.034, 0.52, (0.36, y, 0.24), dark, rot=(0, 78, 0), bevel=0.01, n=20, parent=t)
    turret(0.62, 0.42, -14); turret(1.02, 0.42, -14); turret(-1.05, 0.42, 194)
    # Hits and misses, like the pegs in the box
    def peg(x, y, color): cyl(0.085, 0.24, (x, y, 0.24), mat(color, rough=0.2, coat=0.9), bevel=0.03, n=40); cyl(0.13, 0.035, (x, y, 0.17), mat(color, rough=0.2, coat=0.9), bevel=0.012, n=40)
    peg(-1.12, -0.22, '#ffffff'); peg(-0.68, -1.1, '#ffffff'); peg(1.12, -0.24 - 0.44, '#ffffff'); peg(0.22, -1.12, '#ff2b3d')


def pyramid():
    stand('#4a1658', '#5d1f6e')
    g = group((0, 0.12, 0.02), (-4, 0, 0))
    face, trim, side = mat('#ef8a1d', rough=0.25, coat=0.8), gold(0.18), mat('#8e4410', rough=0.35, coat=0.5)
    lit = mat('#fff0b8', rough=0.3, emit=2.2, glow='#ffc94d')
    H, W = 0.86, 0.98
    signs = {(2, 0): 'star', (1, 0): '?', (1, 1): '!', (0, 0): 'A', (0, 1): '…', (0, 2): 'Z'}
    for row in range(3):
        for i in range(3 - row):
            x, z = (i - (2 - row) / 2) * (W + 0.06), 0.44 + row * (H + 0.05)
            b = group((x, 0, z), parent=g)
            box((W, 0.72, H), (0, 0, 0), side, bevel=0.05, parent=b)
            top = row == 2
            slab(rrect(W - 0.05, H - 0.05, 0.08), 0.06, (0, -0.36, 0), trim, bevel=0.015, parent=b)
            slab(rrect(W - 0.17, H - 0.17, 0.05), 0.05, (0, -0.385, 0), lit if top else face, bevel=0.01, parent=b)
            if top:
                pts = [(math.sin(R(k * 36)) * (0.31 if k % 2 == 0 else 0.135), math.cos(R(k * 36)) * (0.31 if k % 2 == 0 else 0.135) - 0.02) for k in range(10)]
                slab(pts[::-1], 0.06, (0, -0.42, 0), mat('#b1261e', rough=0.25, coat=0.8), bevel=0.014, parent=b)
            else:
                lines = [(0.5, 0.1), (0.34, -0.08)] if (row + i) % 2 else [(0.38, 0.1), (0.52, -0.08)]
                for w_, z_ in lines: box((w_, 0.03, 0.085), (0, -0.42, z_), mat('#fff1d6', rough=0.4), bevel=0.014, parent=b)


# ---- What stands there until the wheel has picked a game
def mystery():  # a present
    stand('#0b1aa8', '#1e36e0')
    g = group((0, 0.12, 0.0), (0, 0, 24))
    side, lid, au = mat('#7a2fd0', rough=0.28, coat=0.7), mat('#9a4cf0', rough=0.28, coat=0.7), gold(0.24)
    box((1.72, 1.72, 1.5), (0, 0, 0.77), side, bevel=0.06, parent=g)
    top = group((0, 0, 1.6), (0, 0, 0), parent=g)
    box((1.9, 1.9, 0.34), (0, 0, 0.05), lid, bevel=0.06, parent=top)
    for q in (0, 90):
        box((0.3, 1.77, 1.52), (0, 0, 0.77), au, rot=(0, 0, q), bevel=0.02, parent=g); box((0.3, 1.95, 0.37), (0, 0, 0.055), au, rot=(0, 0, q), bevel=0.02, parent=top)
    text('?', 0.95, (-0.02, -1.3, 1.02), mat('#fff3d0', rough=0.25, coat=0.8), depth=0.16, bevel=0.03, rot=(0, 0, -6))
    for s in (-1, 1): torus(0.3, 0.085, (s * 0.31, 0, 0.42), au, rot=(90, s * 24, 0), parent=top)
    ball(0.15, (0, 0, 0.3), au, parent=top)


# ---- Drawn already, for games that may come later
def priceright():  # the famous one-dollar bid on a big price tag, and a present
    stand('#0d8f80', '#17b9a4')
    b = group((0.62, 0.5, 0.0), (0, 0, 18))
    box((1.35, 1.35, 1.25), (0, 0, 0.64), mat('#e8344e', rough=0.3, coat=0.6), bevel=0.05, parent=b); box((1.47, 1.47, 0.28), (0, 0, 1.36), mat('#ff4a64', rough=0.3, coat=0.6), bevel=0.05, parent=b)
    for q in (0, 90): box((0.26, 1.5, 1.53), (0, 0, 0.75), gold(0.3), rot=(0, 0, q), bevel=0.02, parent=b)
    for s in (-1, 1): torus(0.24, 0.07, (s * 0.25, 0, 1.68), gold(0.3), rot=(90, s * 22, 0), parent=b)
    t = group((-0.42, -0.5, 1.08), (-6, -14, -8))
    slab([(-0.82, -0.98), (0.82, -0.98), (0.82, 0.62), (0.4, 1.12), (-0.4, 1.12), (-0.82, 0.62)], 0.16, (0, 0, 0), mat('#ffd23f', rough=0.3, coat=0.6), bevel=0.05, parent=t)
    torus(0.13, 0.04, (0, -0.09, 0.82), gold(0.25), rot=(90, 0, 0), parent=t); cyl(0.11, 0.03, (0, -0.075, 0.82), mat('#0d6a60', rough=0.5), rot=(90, 0, 0), bevel=0.004, parent=t)
    text('$1', 1.0, (0, -0.1, -0.22), mat('#d3122f', rough=0.3, coat=0.5), depth=0.07, bevel=0.012, parent=t)


def pictionary():  # a drawing pad with a doodle and a big pencil
    stand('#1c5fc4', '#2f7fe8')
    g = group((-0.08, 0.35, 0.02), (-10, 0, 5))
    box((2.5, 0.16, 2.5), (0, 0.06, 1.27), mat('#ffb300', rough=0.35, coat=0.5), bevel=0.05, parent=g); box((2.26, 0.08, 2.18), (0, -0.05, 1.17), mat('#fffdf6', rough=0.55), bevel=0.015, parent=g)
    for i in range(9): torus(0.085, 0.022, (-1.0 + i * 0.25, -0.02, 2.44), mat('#dfe4ee', rough=0.2, metal=1, coat=0), rot=(0, 90, 0), parent=g, n=40)
    ink = mat('#1a2b6b', rough=0.4)
    line = lambda pts, m=ink, smooth=False: tube([(x, -0.11, z) for x, z in pts], 0.034, m, parent=g, smooth=smooth)
    line([(-0.72, 0.42), (-0.72, 1.12), (0.22, 1.12), (0.22, 0.42), (-0.72, 0.42)]); line([(-0.88, 1.08), (-0.25, 1.66), (0.38, 1.08)], mat('#e0263c', rough=0.4)); line([(-0.36, 0.42), (-0.36, 0.8), (-0.12, 0.8), (-0.12, 0.42)])
    line([(0.72 + 0.2 * math.cos(R(a)), 1.72 + 0.2 * math.sin(R(a))) for a in range(0, 361, 30)], mat('#ffa000', rough=0.4), True)
    p = group((1.02, -0.72, 0.1), (12, -14, 0))
    cyl(0.17, 1.7, (0, 0, 1.25), mat('#ff5a36', rough=0.3, coat=0.6), bevel=0.02, n=6, parent=p); cyl(0.0201, 0.36, (0, 0, 0.22), mat('#f0c890', rough=0.5), bevel=0, n=24, r2=0.165, parent=p); cyl(0.004, 0.13, (0, 0, 0.1), mat('#20242e', rough=0.4), bevel=0, n=24, r2=0.062, parent=p)
    cyl(0.175, 0.16, (0, 0, 2.17), mat('#dfe4ee', rough=0.2, metal=1, coat=0), bevel=0.01, parent=p); cyl(0.165, 0.24, (0, 0, 2.36), mat('#ff8fa8', rough=0.5), bevel=0.05, parent=p)


def lingo():  # five letters, and the last row has them all
    stand('#3a7a12', '#57a81f')
    g = group((0, 0.3, 0.02), (-9, 0, 0))
    box((3.06, 0.18, 2.62), (0, 0.1, 1.33), mat('#1c2b5e', rough=0.35, coat=0.5), bevel=0.07, parent=g)
    green, yellow, grey, ink = mat('#35b34a', rough=0.3, coat=0.6), mat('#ffc928', rough=0.3, coat=0.6), mat('#eef1f8', rough=0.35, coat=0.5), mat('#12203f', rough=0.5)
    for r_, (w, c) in enumerate((('LIGHT', 'ggy..'), ('LINEN', 'ggg..'), ('LINGO', 'ggggg'))):
        for k, ch in enumerate(w):
            t = group(((k - 2) * 0.575, -0.06, 2.14 - r_ * 0.8), parent=g)
            box((0.53, 0.18, 0.7), (0, 0, 0), {'g': green, 'y': yellow, '.': grey}[c[k]], bevel=0.06, parent=t); text(ch, 0.42, (0, -0.1, 0), ink, depth=0.02, bevel=0.003, parent=t)
