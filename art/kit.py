# Building blocks for the home screen's pictures: rounded toy shapes, materials, and one camera and one set of lamps for
# every game, so that they look like they belong together. How to make a picture: README.md.
# x goes to the right, y away from you, z up. Sizes are in Blender's meters: the stand is 3.2 wide.
import bpy, math, os
from mathutils import Vector

R = math.radians
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')
_mats, _fonts = {}, {}

def lin(h, a=1.0):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (a,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear(); _fonts.clear()

def mat(color='#ffffff', rough=0.36, metal=0.0, coat=0.35, emit=0.0, glow=None, trans=0.0, sss=0.0, bump=None, spec=0.5):
    key = (color, rough, metal, coat, emit, glow, trans, sss, bump, spec)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.12
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = lin(glow or color)
        b.inputs['Emission Strength'].default_value = emit
    if trans: b.inputs['Transmission Weight'].default_value = trans
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Scale'].default_value = 0.08
    if bump:
        scale, strength = bump
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4
        c = t.nodes.new('ShaderNodeTexCoord'); u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = 0.05
        t.links.new(c.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    _mats[key] = m
    return m

def gold(rough=0.2): return mat('#ffc23a', rough=rough, metal=1.0, coat=0.0)
def wood(color='#a86f3a', dark='#7c4a20', scale=2.2, axis='Z', rough=0.45, coat=0.2):
    key = ('wood', color, dark, scale, axis, rough, coat)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new('wood'); m.use_nodes = True
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    c = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping')
    s = {'X': (0.12, 1, 1), 'Y': (1, 0.12, 1), 'Z': (1, 1, 0.12)}[axis]
    mp.inputs['Scale'].default_value = tuple(v * scale for v in s)
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = 0.6
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.34; r.color_ramp.elements[1].position = 0.66
    r.color_ramp.elements[0].color = lin(dark); r.color_ramp.elements[1].color = lin(color)
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = 0.12; u.inputs['Distance'].default_value = 0.02
    t.links.new(c.outputs['Object'], mp.inputs['Vector']); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], r.inputs[0])
    t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    _mats[key] = m
    return m

def _add(ob, m=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = [R(a) for a in rot]
    if m is not None: ob.data.materials.append(m)
    if parent: ob.parent = parent
    return ob

def group(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    e = bpy.data.objects.new('g', None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc; e.rotation_euler = [R(a) for a in rot]; e.scale = (scale,) * 3 if not isinstance(scale, tuple) else scale
    if parent: e.parent = parent
    return e

def _mesh(verts, faces, smooth=40):
    me = bpy.data.meshes.new('x'); me.from_pydata(verts, [], faces); me.update()
    if smooth:
        me.shade_smooth(); me.set_sharp_from_angle(angle=R(smooth))
    return me

def _bevel(ob, w, seg=4):
    if w:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(35); b.harden_normals = True
    return ob

def box(size, loc=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.04, seg=4, parent=None):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return _bevel(_add(bpy.data.objects.new('box', _mesh(v, f)), m, loc, rot, parent), min(bevel, min(size) * 0.49), seg)

def cyl(r, h, loc=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.03, n=96, r2=None, parent=None, seg=4):
    r2 = r if r2 is None else r2
    v = [(math.cos(2 * math.pi * i / n) * q, math.sin(2 * math.pi * i / n) * q, z) for q, z in ((r, -h / 2), (r2, h / 2)) for i in range(n)]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    return _bevel(_add(bpy.data.objects.new('cyl', _mesh(v, f, 35)), m, loc, rot, parent), bevel, seg)

def lathe(profile, loc=(0, 0, 0), m=None, rot=(0, 0, 0), n=64, parent=None, smooth=50):
    v = [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, z) for r, z in profile for i in range(n)]
    k = len(profile)
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)]
    f += [tuple(range(n - 1, -1, -1)), tuple(range((k - 1) * n, k * n))]
    return _add(bpy.data.objects.new('lathe', _mesh(v, f, smooth)), m, loc, rot, parent)

def ball(r, loc=(0, 0, 0), m=None, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, n=48):
    v, f, k = [], [], n // 2
    for j in range(k + 1):
        a = math.pi * j / k
        v += [(math.sin(a) * math.cos(2 * math.pi * i / n) * r, math.sin(a) * math.sin(2 * math.pi * i / n) * r, math.cos(a) * r) for i in range(n)]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(k) for i in range(n)]
    ob = _add(bpy.data.objects.new('ball', _mesh(v, f, 180)), m, loc, rot, parent); ob.scale = scale
    return ob

def torus(big, small, loc=(0, 0, 0), m=None, rot=(0, 0, 0), parent=None, n=96, k=20):
    v = [((big + small * math.cos(b)) * math.cos(a), (big + small * math.cos(b)) * math.sin(a), small * math.sin(b))
         for a in [2 * math.pi * i / n for i in range(n)] for b in [2 * math.pi * j / k for j in range(k)]]
    f = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)]
    return _add(bpy.data.objects.new('torus', _mesh(v, f, 180)), m, loc, rot, parent)

# A flat outline (x, z), standing up and facing the camera, `depth` thick.
def slab(points, depth, loc=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.02, parent=None):
    cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(0.0005, depth / 2 - bevel); cu.bevel_depth = bevel; cu.bevel_resolution = 3
    sp = cu.splines.new('POLY'); sp.points.add(len(points) - 1); sp.use_cyclic_u = True
    for p, (x, y) in zip(sp.points, points): p.co = (x, y, 0, 1)
    g = _add(bpy.data.objects.new('slab', cu), m, loc, (90 + rot[0], rot[1], rot[2]), parent)
    return g

def tube(points, r, m=None, loc=(0, 0, 0), rot=(0, 0, 0), closed=False, parent=None, smooth=True):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 10; cu.use_fill_caps = True; cu.resolution_u = 16
    sp = cu.splines.new('NURBS' if smooth else 'POLY'); sp.points.add(len(points) - 1); sp.use_cyclic_u = closed
    if smooth: sp.use_endpoint_u = not closed; sp.order_u = 3
    for p, q in zip(sp.points, points): p.co = (*q, 1)
    return _add(bpy.data.objects.new('tube', cu), m, loc, rot, parent)

# Raised lettering that faces the camera (rot turns it from there).
def text(s, size, loc=(0, 0, 0), m=None, rot=(0, 0, 0), depth=0.04, bevel=0.008, font='Anton-Regular.ttf', parent=None, flat=False):
    if font not in _fonts: _fonts[font] = bpy.data.fonts.load(os.path.join(FONTS, font))
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.font = _fonts[font]; cu.align_x = 'CENTER'
    cu.extrude = depth / 2; cu.bevel_depth = bevel; cu.bevel_resolution = 2
    ob = _add(bpy.data.objects.new('txt', cu), m, loc, (rot[0] if flat else 90 + rot[0], rot[1], rot[2]), parent)
    bpy.context.view_layer.update()
    ys = [c[1] for c in ob.bound_box]                        # `size` is how high the letters really are
    cu.size = size * size / max(1e-6, (max(ys) - min(ys)) - 2 * bevel)
    bpy.context.view_layer.update()
    ys = [c[1] for c in ob.bound_box]
    cu.offset_y = -(min(ys) + max(ys)) / 2
    return ob

def arc(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(R(a0 + (a1 - a0) * i / n)), cy + r * math.sin(R(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def rrect(w, h, r, cx=0, cy=0, n=8):
    x, y = w / 2 - r, h / 2 - r
    return arc(cx + x, cy + y, r, 0, 90, n) + arc(cx - x, cy + y, r, 90, 180, n) + arc(cx - x, cy - y, r, 180, 270, n) + arc(cx + x, cy - y, r, 270, 360, n)

# The round stand every game is on. Its top is at z = 0.
def stand(color, top=None, trim=True):
    cyl(1.62, 0.26, (0, 0, -0.135), mat(color, rough=0.3, coat=0.6), bevel=0.06, n=160, seg=5)
    cyl(1.47, 0.03, (0, 0, 0.0), mat(top or color, rough=0.42, coat=0.3), bevel=0.012, n=160)
    if trim: torus(1.545, 0.022, (0, 0, 0.0), gold(), n=200)

def lamp(loc, energy, size, color, at=(0, 0, 0.9)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = energy; l.shape = 'DISK'; l.size = size; l.color = lin(color)[:3]
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o

# flat: without perspective, this wide.
def camera(loc, at, lens=50, flat=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.sensor_fit = 'HORIZONTAL'; c.clip_end = 300
    if flat: c.type = 'ORTHO'; c.ortho_scale = flat
    o = bpy.data.objects.new('c', c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o
    o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

# Every lamp off and the camera gone, for a scene that brings its own.
def dark():
    for o in list(bpy.context.scene.objects):
        if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)

# How every game is lit and looked at.
def studio(size=1000, samples=64, elev=17, dist=12, target=(0, 0, 1.2), lens=105, azim=0, key=1.0):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 6; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = size; s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.compression = 15
    for v in ('Khronos PBR Neutral', 'Standard'):
        try: s.view_settings.view_transform = v; break
        except TypeError: pass
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = lin('#e6e8f6'); bg.inputs[1].default_value = 0.5
    # Shiny things see a brighter, warmer room than the light it gives, so gold looks like gold.
    nt = w.node_tree; lp = nt.nodes.new('ShaderNodeLightPath'); b2 = nt.nodes.new('ShaderNodeBackground'); mx = nt.nodes.new('ShaderNodeMixShader')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].position = 0.42; cr.color_ramp.elements[0].color = lin('#6a4a2c'); cr.color_ramp.elements[1].position = 0.62; cr.color_ramp.elements[1].color = lin('#fff4dc')
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY_ADD'; mr.inputs[1].default_value = 0.5; mr.inputs[2].default_value = 0.5
    nt.links.new(sx.outputs['Z'], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], b2.inputs[0]); b2.inputs[1].default_value = 0.95
    ow = next(n for n in nt.nodes if n.type == 'OUTPUT_WORLD')
    nt.links.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); nt.links.new(bg.outputs[0], mx.inputs[1]); nt.links.new(b2.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], ow.inputs[0])
    lamp((-4.2, -5.0, 6.4), 620 * key, 2.6, '#fff1dc')
    lamp((5.5, -4.5, 2.6), 170 * key, 4.5, '#cfe0ff')
    lamp((-4.6, 4.6, 4.6), 480 * key, 2.2, '#ffe2b8')
    lamp((4.8, 4.2, 5.0), 520 * key, 2.2, '#d6e4ff')
    t, a, e = Vector(target), R(azim), R(elev)
    camera(t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist, t, lens)

def shoot(path):
    s = bpy.context.scene; s.render.filepath = path
    bpy.ops.render.render(write_still=True)
