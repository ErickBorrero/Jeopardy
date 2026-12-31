# The home screen's two pictures of Children of the Night. They're made of the game's own 3D figures, in the pictures that
# those wear in the game, and of its forest. When any of that changes, draw them again: python art/draw.py night
# night(): all six children, and behind them the Seeker with the lantern.
# night_small(): Pip and the Seeker, for the box and the wheel. All seven at the size of a fingertip are a blur.
import json
import os
import subprocess
import tempfile

import bmesh
from PIL import Image

from kit import *
from kit import _add, _mats

HERE = os.path.dirname(os.path.abspath(__file__))
GAME, PICTURES = os.path.join(HERE, '..', 'games', 'night'), os.path.join(HERE, '..', 'public', 'night')
THERE = tempfile.mkdtemp()
CAMERA = Vector((0, -12 * math.cos(R(17)), 1.2 + 12 * math.sin(R(17))))  # as in kit.studio
RED, PURPLE, SKY, YELLOW, GREEN = '#ff4a3d', '#a873ff', '#38a0ff', '#ffd84a', '#4fe06a'  # the players' colors, in game.js
_shapes, _tiles = {}, {}


def shapes():
    if not _shapes:
        path = os.path.join(THERE, 'night.json')
        subprocess.run(['node', os.path.join(HERE, 'night.mjs'), path], check=True)
        with open(path) as f: _shapes.update(json.load(f))
    return _shapes


# A picture out of the game's sheet of the forest
def tile(name):
    if name not in _tiles:
        with open(os.path.join(GAME, 'forest.json')) as f: x, y, w, h = json.load(f)[name]
        path = os.path.join(THERE, f'{name}.png')
        Image.open(os.path.join(PICTURES, 'forest-sheet.webp')).convert('RGBA').crop((x, y, x + w, y + h)).save(path)
        _tiles[name] = path, w / h
    return _tiles[name]


def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree
    return m, t.nodes.new, t.links.new, next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')


# tint: how much of its red, green and blue shows
def wearing(path, tint=(1, 1, 1), repeat=False):
    key = ('wearing', path, tint)
    if key in _mats: return _mats[key]
    m, N, L, b = nodes('wearing')
    b.inputs['Roughness'].default_value = 0.7; b.inputs['Specular IOR Level'].default_value = 0.3
    i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(path); i.extension = 'REPEAT' if repeat else 'EXTEND'
    v = N('ShaderNodeVectorMath'); v.operation = 'MULTIPLY'; v.inputs[1].default_value = tint; L(i.outputs['Color'], v.inputs[0]); L(v.outputs[0], b.inputs['Base Color'])
    a = N('ShaderNodeMath'); a.operation = 'GREATER_THAN'; a.inputs[1].default_value = 0.5; L(i.outputs['Alpha'], a.inputs[0]); L(a.outputs[0], b.inputs['Alpha'])
    _mats[key] = m
    return m


def triangles(shape, m, parent, smooth=35):
    p, u = shape['p'], shape['u']
    n = len(p) // 3
    me = bpy.data.meshes.new('x'); me.from_pydata([(p[3 * i], -p[3 * i + 2], p[3 * i + 1]) for i in range(n)], [], [(i, i + 1, i + 2) for i in range(0, n, 3)])
    uv = me.uv_layers.new()
    for i in range(n): uv.data[i].uv = u[2 * i], u[2 * i + 1]
    x = bmesh.new(); x.from_mesh(me); bmesh.ops.remove_doubles(x, verts=x.verts, dist=0.002); x.to_mesh(me); x.free()
    me.shade_smooth(); me.set_sharp_from_angle(angle=R(smooth))
    return _add(bpy.data.objects.new('x', me), m, parent=parent)


# A soft round light in the air, that what's behind it shines through. back: how much further away it is than `at`.
def glow(at, r, color, strength=0.8, power=2.6, back=0.0, bright=1.3):
    m, N, L, b = nodes('glow')
    def math_(kind, a, value=None, first=None):
        n = N('ShaderNodeMath'); n.operation = kind; n.use_clamp = True
        if first is not None: n.inputs[0].default_value = first
        if value is not None: n.inputs[1].default_value = value
        L(a, n.inputs[1 if first is not None else 0])
        return n.outputs[0]
    far = N('ShaderNodeVectorMath'); far.operation = 'LENGTH'; L(N('ShaderNodeTexCoord').outputs['Object'], far.inputs[0])
    light = N('ShaderNodeEmission'); light.inputs[0].default_value = lin(color); light.inputs[1].default_value = bright
    mix = N('ShaderNodeMixShader'); L(math_('MULTIPLY', math_('POWER', math_('SUBTRACT', far.outputs['Value'], first=1), power), strength), mix.inputs[0])
    L(N('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1]); L(light.outputs[0], mix.inputs[2]); L(mix.outputs[0], next(n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
    away = (Vector(at) - CAMERA).normalized()
    n = 48
    me = bpy.data.meshes.new('glow'); me.from_pydata([(0, 0, 0)] + [(*p, 0) for p in arc(0, 0, 1, 0, 360, n)[:-1]], [], [(0, i + 1, (i + 1) % n + 1) for i in range(n)])
    o = _add(bpy.data.objects.new('glow', me), m, tuple(Vector(at) + away * back)); o.scale = (r,) * 3; o.rotation_euler = away.to_track_quat('Z', 'Y').to_euler()
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False


def firefly(x, y, z, big=1.0):
    ball(0.03 * big, (x, y, z), mat('#f4ffc0', emit=6, glow='#e6ff7a'), n=16)
    glow((x, y, z), 0.19 * big, '#d6ff55', 1.0, back=0.02, bright=1.5)


def child(name, x, y, z, turn, big, color=None):
    g = group((x, y, z), (0, 0, turn), big)
    shape = shapes()[name]
    triangles(shape, wearing(os.path.join(PICTURES, f"{shape['wears']}-sheet.webp")), g)
    if not color: return
    # The stone on its necklace
    a, b, c = shape['gem']
    o = lathe([(0.001, -0.102), (0.066, -0.037), (0.066, 0.045), (0.001, 0.102)], (a, -c - 0.02, b), mat(color, rough=0.12, coat=1.0, emit=0.95), rot=(0, 0, 12), parent=g, n=6, smooth=0)
    bpy.context.view_layer.update()
    glow(o.matrix_world.translation, 0.33 * big, color, 0.6, 2.4, back=-0.12)


# With the lantern in its left hand. Says where the flame is.
def seeker(x, y, z, big, lantern):
    g = group((x, y, z), scale=(-big, big, big))
    shape, light = shapes()['seeker'], shapes()['lantern']
    triangles(shape, wearing(os.path.join(PICTURES, 'seeker-sheet.webp')), g)
    a, b, c = shape['hand']
    l = group((a, -c, b - light['ring'] * lantern + 0.03), (0, 0, 6), lantern, parent=g)
    triangles(light, wearing(os.path.join(PICTURES, 'lantern-sheet.webp')), l, smooth=20)
    lathe([(0.004, -0.06), (0.03, -0.045), (0.042, -0.015), (0.034, 0.025), (0.016, 0.07), (0.002, 0.105)], m=mat('#ffdf8a', emit=9, glow='#ffc04a'), parent=l, n=16)
    m, N, L, b = nodes('glass'); b.inputs['Alpha'].default_value = 0.36; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = lin('#ffb84f'); b.inputs['Emission Strength'].default_value = 1.5
    triangles(shapes()['glass'], m, l, smooth=0).visible_shadow = False
    bpy.context.view_layer.update()
    at = l.matrix_world.translation.copy()
    warm = bpy.data.lights.new('flame', 'POINT'); warm.energy = 75; warm.color = lin('#ffae55')[:3]; warm.shadow_soft_size = 0.2
    o = _add(bpy.data.objects.new('flame', warm), loc=at); o.visible_camera = False
    return at


# The floor of the forest, with moss. hill: how high it goes up towards the back, so that whoever stands there is seen too.
# Gives how high it is at a spot.
def forest_floor(hill=0.0):
    stand('#173a34', '#23402c')
    def high(x, y): return 0.022 + hill * max(0.0, 1 - (x / 1.42) ** 2 - ((y - 0.55) / 1.05) ** 2) ** 1.1
    m, N, L, b = nodes('floor')
    b.inputs['Roughness'].default_value = 0.9; b.inputs['Specular IOR Level'].default_value = 0.1
    where = N('ShaderNodeTexCoord').outputs['Object']
    turned = N('ShaderNodeMapping'); turned.inputs['Scale'].default_value = (1 / 1.7,) * 3; turned.inputs['Rotation'].default_value = (0, 0, R(20)); L(where, turned.inputs[0])
    earth = N('ShaderNodeTexImage'); earth.image = bpy.data.images.load(tile('floor')[0]); earth.interpolation = 'Cubic'; L(turned.outputs[0], earth.inputs[0])
    bright = N('ShaderNodeHueSaturation'); bright.inputs['Value'].default_value = 1.7; L(earth.outputs[0], bright.inputs['Color'])
    spots = N('ShaderNodeTexNoise'); spots.inputs['Scale'].default_value = 1.55; spots.inputs['Detail'].default_value = 5; L(where, spots.inputs[0])
    edge = N('ShaderNodeValToRGB'); edge.color_ramp.elements[0].position = 0.44; edge.color_ramp.elements[1].position = 0.53; L(spots.outputs[0], edge.inputs[0])
    tufts = N('ShaderNodeTexNoise'); tufts.inputs['Scale'].default_value = 13; tufts.inputs['Detail'].default_value = 9; tufts.inputs['Roughness'].default_value = 0.68; L(where, tufts.inputs[0])
    moss = N('ShaderNodeValToRGB'); moss.color_ramp.elements.new(0.5); L(tufts.outputs[0], moss.inputs[0])
    for e, at, color in zip(moss.color_ramp.elements, (0.34, 0.5, 0.68), ('#26340f', '#566f20', '#93a63f')): e.position = at; e.color = lin(color)
    mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; L(edge.outputs[0], mix.inputs[0]); L(bright.outputs[0], mix.inputs[6]); L(moss.outputs[0], mix.inputs[7]); L(mix.outputs[2], b.inputs['Base Color'])
    bump = N('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.6; bump.inputs['Distance'].default_value = 0.04; L(mix.outputs[2], bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    n, rings, r = 96, 40, 1.525
    v = [(0, 0, high(0, 0))]
    for j in range(1, rings + 1):
        flat = min(1.0, r * (1 - j / rings) / 0.12)  # down to the gold ring at the edge
        v += [(x, y, 0.022 + (high(x, y) - 0.022) * flat) for x, y in arc(0, 0, r * j / rings, 0, 360, n)[:-1]]
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + (j - 1) * n + i, 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j - 1) * n + (i + 1) % n) for j in range(1, rings) for i in range(n)]
    me = bpy.data.meshes.new('floor'); me.from_pydata(v, [], f); me.shade_smooth()
    _add(bpy.data.objects.new('floor', me), m)
    # Some of what's here is see-through many times over.
    cycles = bpy.context.scene.cycles; cycles.transparent_max_bounces = cycles.min_transparent_bounces = 24
    return high


# Flat pictures of a plant that stand through each other, as in the game
def plant(name, x, y, z, high, n=3):
    path, wide = tile(name)
    w = high * wide / 2
    for i in range(n):
        me = bpy.data.meshes.new('plant'); me.from_pydata([(-w, 0, 0), (w, 0, 0), (w, 0, high), (-w, 0, high)], [], [(0, 1, 2, 3)])
        for c, at in zip(me.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))): c.uv = at
        _add(bpy.data.objects.new('plant', me), wearing(path, (1.7, 2.1, 1.0)), (x, y, z - 0.01), (0, 0, 180 / n * i))


def mushrooms(x, y, z, big):
    g = group((x, y, z), scale=big)
    for part in shapes()['mushrooms']: triangles(part, wearing(tile(part['tile'])[0], (1.6, 1.5, 1.4), repeat=True), g)


def night():
    on = forest_floor(hill=0.26)
    for name, x, y, turn, big, color in (('marrow', -0.58, 0.1, -10, 0.76, RED), ('cinder', 0.64, 0.05, 8, 0.76, None), ('mire', -1.06, -0.55, -14, 0.72, YELLOW), ('pip', 1.02, -0.6, 12, 0.76, SKY), ('bramble', 0.0, -0.92, 2, 0.79, GREEN)):
        child(name, x, y, on(x, y), turn, big, color)
    child('vesper', -1.2, 0.35, 1.72, -8, 0.61, PURPLE)
    flame = seeker(0.04, 0.66, on(0, 0.66) - 0.02, 0.9, 1.7)
    glow(flame, 0.82, '#ffc45c', 0.9, 2.2, back=0.35); glow(flame, 0.36, '#ffe2a0', 0.6, 2.0, back=-0.35)
    for x, y, z, big in ((-0.52, -1.25, 0.42, 1.0), (1.74, -0.5, 1.42, 1.15), (-1.8, -0.4, 1.3, 1.0), (0.3, -1.32, 0.26, 0.8), (1.66, 0.2, 0.72, 0.8)): firefly(x, y, z, big)
    for x, y in ((-1.3, 0.35), (1.32, 0.3), (0.1, 0.35)): plant('fern', x, y, on(x, y), 0.6)
    for x, y, high in ((-0.6, -1.2, 0.24), (1.4, -0.2, 0.3), (-1.42, -0.12, 0.28)): plant('grass', x, y, 0.02, high)
    mushrooms(0.62, -1.17, 0.02, 0.62)


def night_small():
    on = forest_floor()
    child('pip', -0.5, -0.62, 0.02, 6, 1.5, SKY)
    flame = seeker(0.36, 0.55, 0.02, 0.93, 2.35)
    glow(flame, 0.62, '#ffc45c', 0.95, 2.0, back=0.35); glow(flame, 0.4, '#ffe2a0', 0.7, 2.0, back=-0.35)
    for x, y, z, big in ((-1.4, -0.2, 2.75, 1.9), (0.8, -1.0, 0.5, 1.8)): firefly(x, y, z, big)
