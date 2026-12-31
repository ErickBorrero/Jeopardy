"""Cuts the pictures of the forest: the surfaces that the game wears (public/night/forest-….webp, used by games/night/world.js
and scenery.js), and one small sheet for the pictures on the home screen (art/night-forest.webp, with art/night-forest.json that
says where everything is in it, used by art/night.py).

  python3 art/night-forest.py <folder with pine.jpg, oak.jpg, boulder.jpg, stump.jpg, shrooms.jpg, trail.jpg, pond.jpg,
                               plants.jpg, litter.jpg, far.jpg, t-*.jpg, title-*.jpg, win-*.jpg and off-*.jpg>

In the sheet a round thing (a rock, a mushroom, a trunk) is unrolled:
each row of it, from edge to edge, fills the whole width, so it can go around a 3D shape and its other half is the mirror image."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

SRC, ROOT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
pic = lambda n: np.asarray(Image.open(SRC / f"{n}.jpg").convert("RGB")).astype(float)
out = {}


def keyed(n, far=22, foot=True):
    """The picture with its plain gray background cut away. foot: there's background at the bottom too."""
    a = pic(n)
    h, w, _ = a.shape
    y, x = np.mgrid[0:h, 0:w]
    edge = np.zeros((h, w), bool)
    edge[:24], edge[-24:], edge[:, :24], edge[:, -24:] = True, foot, True, True
    edge &= foot | (y < h * 0.3)
    m = np.stack([np.ones(edge.sum()), x[edge], y[edge]], 1)
    bg = np.stack([(lambda c: c[0] + c[1] * x + c[2] * y)(np.linalg.lstsq(m, a[..., k][edge], rcond=None)[0]) for k in range(3)], 2)
    return np.dstack([a, (np.abs(a - bg).max(2) > far) * 255.0])


def put(name, a, w, h):
    """Small, without mixing the background into the edges."""
    a = np.asarray(a, float)
    if a.shape[2] == 3:
        im = Image.fromarray(a.clip(0, 255).astype("uint8")).resize((w, h), Image.BOX)
        out[name] = np.dstack([np.asarray(im), np.full((h, w), 255, "uint8")])
        return
    al = a[..., 3:] / 255
    small = lambda v: np.asarray(Image.fromarray(v.astype("float32")).resize((w, h), Image.BOX))
    k = small(al[..., 0])
    c = np.stack([small(a[..., i] * al[..., 0]) for i in range(3)], 2) / np.maximum(k, 1e-3)[..., None]
    # Under the edges goes the nearest color, so nothing gray shines through
    solid = k > 0.4
    near = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    out[name] = np.dstack([c[near[0], near[1]], solid * 255]).clip(0, 255).astype("uint8")


def parts(a, least=900):
    """Everything that stands apart in a picture, from the top left on: rows first."""
    lab, n = nd.label(nd.binary_dilation(a[..., 3] > 0, iterations=5))
    boxes = [b for i, b in enumerate(nd.find_objects(lab)) if (a[b][..., 3] > 0).sum() > least]
    mid = a.shape[0] / 2
    boxes.sort(key=lambda b: ((b[0].start + b[0].stop) / 2 > mid, b[1].start))
    r = []
    for b in boxes:
        p = a[b]
        ys, xs = np.where(p[..., 3] > 0)
        r.append(p[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])
    return r


def unroll(a, y0, y1, x0, x1, w, h):
    """Rows y0 to y1. Each row runs from the thing's left edge to its right edge, the way it goes around."""
    t = np.sin(np.linspace(-1.2, 1.2, w * 4))
    rows = []
    last = None
    for y in range(y0, y1):
        on = np.where(a[y, x0:x1, 3] > 0)[0]
        if len(on) > 8:
            last = (x0 + on[0] + 2, x0 + on[-1] - 2)
        c, r = (last[0] + last[1]) / 2, (last[1] - last[0]) / 2
        rows.append(a[y, (c + t * r).round().astype(int), :3])
    return np.array(rows), w, h



# ---- what the game wears. The surfaces are seamless, so each one repeats.
def save(name, im, quality=82):
    im.save(ROOT / f"public/night/forest-{name}.webp", quality=quality, method=6, exact=True)


for n, w in dict(floor=1024, dirt=512, moss=512, stone=1024, oak=1024, pine=1024, water=512).items():
    save(n, Image.open(SRC / f"t-{n}.jpg").convert("RGB").resize((w, w), Image.LANCZOS))
save("far", Image.open(SRC / "far.jpg").convert("RGB").resize((1024, 576), Image.LANCZOS), 78)
# Leaves, a cone, an acorn and a stick: four in a row, each in the middle of its square. Without the picture's big pixels.
C = 192
some = Image.new("RGBA", (C * 4, C * 2), (90, 70, 40, 0))
for k, p in enumerate(parts(keyed("litter"))):
    al = nd.gaussian_filter((p[..., 3] > 0).astype(float), 0.8)
    near = nd.distance_transform_edt(~nd.binary_erosion(p[..., 3] > 0, iterations=2), return_distances=False, return_indices=True)
    im = Image.fromarray(np.dstack([p[near[0], near[1], :3], np.clip((al - 0.35) * 2.2, 0, 1) * 255]).astype("uint8"))
    s = min((C - 10) / im.width, (C - 10) / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    some.paste(im, ((k % 4) * C + (C - im.width) // 2, (k // 4) * C + (C - im.height) // 2))
soft = some.convert("RGB").filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.6))
soft.putalpha(some.getchannel("A").filter(ImageFilter.GaussianBlur(2)).point(lambda v: max(0, min(255, int((v - 90) * 3)))))
save("litter", soft, 85)
a = keyed("stump")
X, Y = np.meshgrid(np.linspace(-1, 1, 384), np.linspace(-1, 1, 384))
save("rings", Image.fromarray(a[(250 + Y * 70).round().astype(int), (577 + X * 200).round().astype(int), :3].astype("uint8")).filter(ImageFilter.GaussianBlur(1)))

# ---- the sheet for the home screen's pictures
for n, w in dict(floor=192, dirt=128, moss=64, pine=64, oak=64, leaves=64, stone=64, water=96).items():
    put(n, pic("t-" + n), w, w)

# Pine: the hanging edge of its lowest branches, straightened out
a = keyed("pine")
cols = range(120, 392)
low = np.array([np.where(a[560:880, x, 3] > 0)[0][-1] + 560 if x < 385 else 830 for x in cols], float)
low = nd.gaussian_filter1d(nd.maximum_filter1d(low, 31), 14)
put("branch", np.stack([a[int(b) - 92 : int(b) + 4, x] for x, b in zip(cols, low)], 1), 132, 48)

# Oak: the trunk with its hollow, and bunches of leaves
a = keyed("oak")
light = (a[..., :3].min(2) > 105) & (np.ptp(a[..., :3], axis=2) < 26)  # the background between the leaves
a[light, 3] = 0
put("trunk", *unroll(keyed("oak"), 668, 925, 300, 560, 72, 64))
for i, (x0, y0, x1, y1) in enumerate([(44, 470, 338, 655), (560, 495, 785, 668), (258, 78, 432, 200), (425, 62, 580, 200)]):
    put(f"bunch{i}", a[y0:y1, x0:x1], round((x1 - x0) / 3.4), round((y1 - y0) / 3.4))

a = keyed("boulder")
b = a.copy()
b[622:, 604:] = 0
put("boulder", *unroll(b, 372, 772, 60, 790, 96, 56))
put("rock", *unroll(a, 632, 782, 612, 800, 32, 20))

a = keyed("stump")
put("stump", a[330:488, 382:620, :3], 40, 28)
turn = np.linspace(-1, 1, 160)
X, Y = np.meshgrid(turn, turn)
disc = lambda a, cx, cy, rx, ry: a[(cy + Y * ry).round().astype(int), (cx + X * rx).round().astype(int), :3]
put("rings", disc(a, 577, 250, 200, 70), 40, 40)
put("shelf", disc(a, 740, 393, 60, 18), 16, 16)

a = keyed("shrooms")
b = a.copy()
yy, xx = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
b[(xx < 688 - (yy - 526) * 2.02) | (xx > 688 + (yy - 526) * 1.7)] = 0  # only the smallest one's cap
put("cap", *unroll(b, 534, 606, 530, 840, 64, 24))
put("stem", a[332:764, 388:570, :3], 24, 40)
put("gills", a[288:316, 380:560, :3], 48, 8)

# The three stones of the trail, without the ground around them
a = pic("trail")
for n, x in zip(("way", "crossing", "start"), (236, 671, 1107)):
    put(n, a[375 - 118 : 375 + 118, x - 118 : x + 118], 36, 36)

for n, p in zip(("fern", "curl", "tall", "grass", "bush", "reeds"), parts(keyed("plants"))):
    put(n, p, round(p.shape[1] / 6.2), round(p.shape[0] / 6.2))
for n, p in zip(("leaf0", "leaf1", "leaf2", "cone", "acorn", "stick", "pad", "pebble"), parts(keyed("litter"))):
    k = 5 if n == "pad" else 9
    put(n, p, round(p.shape[1] / k), round(p.shape[0] / k))
a = keyed("pond")
put("rim", *unroll(a, 604, 768, 564, 732, 40, 24))
put("far", pic("far"), 480, 270)

# On shelves, the tallest first, with room between them
W = 640
x = y = tall = 0
at = {}
for n in sorted(out, key=lambda n: -out[n].shape[0]):
    h, w, _ = out[n].shape
    if x + w > W:
        x, y, tall = 0, y + tall + 2, 0
    at[n] = [x, y, w, h]
    x, tall = x + w + 2, max(tall, h)
sheet = np.zeros((y + tall, W, 4), "uint8")
for n, (x, y, w, h) in at.items():
    sheet[y : y + h, x : x + w] = out[n]
Image.fromarray(sheet).save(ROOT / "art/night-forest.webp", quality=90, method=6, exact=True)
(ROOT / "art/night-forest.json").write_text(json.dumps(at, separators=(",", ":")) + "\n")
print(sheet.shape, (ROOT / "art/night-forest.webp").stat().st_size)

# Whole pictures: the title for the TV and for a phone, and the two endings
wide = lambda t, w: t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)
save = lambda t, n: t.save(ROOT / f"public/night/{n}.webp", quality=80, method=6)
whole = lambda n: Image.open(SRC / f"{n}.jpg").convert("RGB")
save(wide(whole("title-tv"), 1600), "title")
save(wide(whole("win-kids"), 1600), "win-children")
save(wide(whole("win-seeker"), 1600), "win-seeker")
# The frog on the phone's title holds a lantern too, half behind the roots. Only the Seeker has one, so the dark goes over it.
t = whole("title-phone")
a = np.asarray(t).astype(float)
x0, y0 = 170, 1720
over = Image.new("L", t.size)
ImageDraw.Draw(over).polygon([(x0 + x / 6, y0 + y / 6) for x, y in [(330, 610), (430, 590), (492, 560), (505, 500), (560, 480), (585, 566), (655, 562), (690, 620), (640, 660), (600, 745), (575, 770), (330, 850)]], fill=255)
k = np.asarray(over.filter(ImageFilter.GaussianBlur(1.2))).astype(float)[..., None] / 255
rnd = np.random.default_rng(4)
grain = np.kron(rnd.normal(0, 3.5, (t.height // 3 + 1, t.width // 3 + 1)), np.ones((3, 3)))[: t.height, : t.width, None]
a = a * (1 - k) + (np.array([27, 30, 22]) + grain) * k
save(wide(Image.fromarray(a.clip(0, 255).astype("uint8")), 900), "title-phone")

# The faces behind the masks, and the masks: both cut out, at the same size
for who in ("wood", "raven", "stone", "frog", "fox", "bat"):
    a = keyed(f"off-{who}", 16, foot=False)
    if who == "bat":
        a[:, 1088:1098, 3] = 0  # its capes touch
    lab, n = nd.label(nd.binary_closing(a[..., 3] > 0, iterations=2))
    big = sorted(nd.find_objects(lab), key=lambda b: -(b[0].stop - b[0].start) * (b[1].stop - b[1].start))[:3]
    big.sort(key=lambda b: b[1].start)
    for name, b in (("face", big[0]), ("mask", big[2])):
        h, w = b[0].stop - b[0].start, b[1].stop - b[1].start
        # The face is what counts, not the clothes: as much of it as it's wide
        cut = a[b][: round(w * (1 if name == "face" else 9))]
        # Nothing of the background shines through inside
        inside = nd.binary_fill_holes(cut[..., 3] > 0)
        if name == "mask":
            holes, m = nd.label(inside & (cut[..., 3] == 0))
            size = nd.sum(np.ones_like(holes), holes, range(1, m + 1))
            inside &= ~np.isin(holes, 1 + np.where(size > 450)[0])  # the eyes, and not a pale spot
        pieces, m = nd.label(inside)
        inside &= pieces == 1 + np.argmax(nd.sum(inside, pieces, range(1, m + 1)))
        cut[..., 3] = nd.gaussian_filter(inside.astype(float), 1.2) * 255
        t = Image.fromarray(cut.clip(0, 255).astype("uint8"))
        t.thumbnail((300, 300), Image.LANCZOS)
        t.save(ROOT / f"public/night/{who}-{'face' if name == 'face' else 'off'}.webp", quality=84, method=6)
