# Children of the Night: cuts a picture of the wooden mask child (front, side and back in one) into the sheet that the 3D
# figure wears, and works out the triangles of its mask. All numbers are pixels of the picture at 1125 x 2000, like in
# games/night/sheet-child.js. Run it from the repo's folder: python3 art/night-sheet.py <the picture>
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy.ndimage import binary_dilation, distance_transform_edt, binary_opening, binary_propagation
from scipy.spatial import Delaunay
im = ImageEnhance.Color(Image.open(sys.argv[1]).convert('RGB').resize((1125, 2000), Image.LANCZOS)).enhance(1.25)  # the game's film look takes some color away
a = np.asarray(im).astype(float)
H, W, _ = a.shape
yy, xx = np.mgrid[0:H, 0:W]
lum = a.mean(2); sat = a.max(2) - a.min(2)
bg = (lum > 185) & (sat < 18)                      # the gray behind the figures
bgsolid = binary_opening(bg, iterations=2)
def bleed(rgb, bad):                               # colors run on into what's cut away
    i = distance_transform_edt(bad, return_distances=False, return_indices=True)
    return rgb[i[0], i[1]]
def poly(x, pts): return np.interp(x, [p[0] for p in pts], [p[1] for p in pts])
F_EDGE = [(0, 0), (20, 1006), (40, 1026), (80, 1041), (120, 1049), (180, 1056)]   # where the shoulder cape ends in front, from the middle
B_EDGE = [(0, 1086), (40, 1081), (90, 1064), (130, 1050), (178, 1057)]            # and in the back
F_EDGE[0] = (0, 996)
rgb = a.copy()
alpha = ~bg
f = poly(abs(xx - 219), F_EDGE); front = xx < 420
cut = front & (yy > f - 13) & (yy < 1066) & ((lum < 92) | (yy > f + 5))
alpha &= ~binary_propagation(cut & (yy > f + 5), mask=cut)   # only the dark that comes in from below, between the teeth
b = poly(abs(xx - 910), B_EDGE); back = xx > 700
cut = back & (yy > b - 12) & (yy < b + 40) & ((lum < 108) | (yy > b + 4))
alpha &= ~binary_propagation(cut & (yy > b + 4), mask=cut)
alpha[1066:, :420] = True
def tile(box, k, al=None, rgbs=rgb):
    x0, y0, x1, y1 = box
    c = Image.fromarray(rgbs[y0:y1, x0:x1].astype('uint8')).resize((round((x1-x0)*k), round((y1-y0)*k)), Image.BOX)
    m = Image.new('L', c.size, 255) if al is None else Image.fromarray((al[y0:y1, x0:x1]*255).astype('uint8')).resize(c.size, Image.BOX).point(lambda v: 255 if v > 110 else 0)
    c.putalpha(m); return c
K = .5
fill = bleed(rgb, binary_dilation(bg, iterations=2))
# the left wing alone
wing = Image.new('L', (W, H), 0)
ImageDraw.Draw(wing).polygon([(770, 1040), (898, 1040), (899, 1150), (893, 1168), (872, 1192), (842, 1212), (812, 1222), (770, 1236), (722, 1236), (720, 1195), (733, 1150), (749, 1100)], fill=255)
w = np.asarray(wing) > 0
core = Image.new('L', (W, H), 0)
ImageDraw.Draw(core).polygon([(775, 1040), (892, 1040), (892, 1146), (880, 1165), (860, 1185), (830, 1200), (790, 1213), (728, 1218), (724, 1195), (737, 1150), (752, 1100)], fill=255)
wa = w & ((np.asarray(core) > 0) | ((lum > 100) & ~bg))
wfill = bleed(rgb, ~wa)
# the top of the wing is under the shoulder cape: carry on what's right below it
edge = poly(abs(xx - 910), B_EDGE) + 5
for x in range(720, 900):
    e = int(edge[0, x]) + 1
    for y in range(1036, e): wfill[y, x] = wfill[min(2 * e - y, 1230), x]
wa[1036:1100, 775:893] = True
# front | back, with the wing and pieces of the side view under them
tiles = {'front': (tile((35, 680, 405, 1330), K, alpha, fill), (35, 680)), 'back': (tile((720, 680, 1100, 1330), K, alpha, fill), (720, 680)),
         'wing': (tile((716, 1036, 900, 1240), K, wa, wfill), (716, 1036)), 'side': (tile((430, 680, 680, 1330), K, None, fill), (430, 680))}
S = Image.new('RGBA', (512, 512)); at = {}
for n, xy in {'front': (0, 0), 'back': (186, 0), 'side': (378, 0), 'wing': (0, 330)}.items():
    t, o = tiles[n]; S.paste(t, xy); at[n] = [*o, *xy]
S.save('public/night/wood-sheet.webp', lossless=True, exact=True)
# ---- the mask: corners with a depth, read from the front and the side view. Right half, mirrored.
P = dict(T0=(0,797,.24),T1=(22,797,.235),T2=(38,802,.21),C1=(0,832,.29),C3=(0,911,.342),C4=(0,952,.318),R1=(20,815,.262),R2=(25,850,.288),R3=(14,868,.318),R4=(12,905,.336),
 B0=(40,822,.225),B1=(42,850,.262),B2=(60,858,.215),O1=(67,838,.165),O2=(70,870,.16),O3=(66,892,.165),O4=(62,908,.185),O5=(40,920,.235),O6=(32,940,.27),
 E1=(20,877,.292),E2=(27,865,.272),E3=(42,865,.245),E4=(54,868,.215),E5=(44,881,.24),E6=(31,886,.26),EC=(36,874,.236),K1=(38,890,.272),K2=(41,906,.262),L1=(20,938,.308),N1=(20,908,.312))
pts = [(x, y, z) for x, y, z in P.values()]; pts += [(-x, y, z) for x, y, z in P.values() if x]
out = [(0,797),(22,797),(38,802),(67,838),(70,870),(66,892),(62,908),(40,920),(32,940),(0,952)]
O = Image.new('1', (400, 400)); ImageDraw.Draw(O).polygon([((x+100)*2, (y-780)*2) for x, y in out + [(-x, y) for x, y in out[::-1]]], fill=1)
O = np.asarray(O)
T = []
for t in Delaunay([p[:2] for p in pts]).simplices:
    c = np.mean([pts[i][:2] for i in t], 0)
    if O[int((c[1]-780)*2), int((c[0]+100)*2)]:
        q = [pts[i] for i in t]; area = (q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1])
        if abs(area) > 1: T.append([int(i) for i in (t if area < 0 else t[::-1])])
json.dump(dict(at=at, scale=K, size=512, mask=dict(points=[[x, y, round(z, 3)] for x, y, z in pts], triangles=T, outline=out)), open('games/night/wood-sheet.json', 'w'), separators=(',', ':'))
