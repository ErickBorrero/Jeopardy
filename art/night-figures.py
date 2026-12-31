# Children of the Night: cuts the pictures of the children and the Seeker (front, side and back in one, 2688 x 1512) into
# the sheets that their 3D figures wear. All numbers are pixels of the picture, like in games/night/figures.js.
# Run it from the repo's folder: python3 art/night-figures.py <folder with raven.jpg, bat.jpg, fly.jpg, …> [who …]
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy.ndimage import binary_dilation, distance_transform_edt, label

K = .36       # how much smaller the sheet is than the picture
SIZE = 1024
# tiles: name → box, and the outline of what's cut out of it (None: all of it). The capes are left halves; the other half is their mirror image.
# paint: [box, dx, dy] what's in the way (a necklace that becomes a 3D one) gets what's dx, dy further on. fold: [box, x] what's right of x becomes the mirror image of what's left of it.
F = {
 'raven': dict(middle=(2146, 540), front=(180, 150, 900, 1385), back=(1880, 220, 2420, 720), paint=[((480, 735, 600, 860), 0, 125)], cuts={
  'capeF': [(545,662),(512,690),(488,718),(470,748),(428,812),(408,768),(392,805),(372,822),(346,880),(342,805),(334,800),(334,762),(312,776),(285,776),(244,804),(262,752),(208,780),(214,750),(180,790),(128,820),(170,745),(235,660),(170,687),(230,640),(290,590),(270,570),(545,570)],
  'capeB': [(2150,900),(2120,860),(2100,822),(2085,845),(2068,803),(2050,840),(2040,862),(2020,825),(2003,768),(1985,785),(1960,800),(1937,820),(1928,780),(1925,742),(1895,765),(1870,785),(1850,795),(1852,745),(1810,775),(1795,790),(1740,818),(1775,760),(1840,672),(1785,686),(1830,640),(1900,592),(1890,570),(2150,570)],
  'long': [(2150,1272),(2120,1230),(2100,1190),(2086,1228),(2070,1190),(2050,1120),(2035,1165),(2022,1140),(2004,1050),(1990,1110),(1975,1150),(1945,1180),(1930,1220),(1915,1155),(1910,1100),(1890,1130),(1865,1160),(1845,1175),(1826,1220),(1820,1160),(1828,1040),(1833,990),(1790,1040),(1784,1005),(1755,1030),(1726,1072),(1722,1045),(1680,1120),(1710,1010),(1745,935),(1710,965),(1760,870),(1800,780),(1805,690),(2150,690)]}),
 'bat': dict(middle=(2172, 516), front=(150, 100, 880, 1420), back=(1920, 280, 2430, 770), paint=[((436, 745, 596, 925), 0, 180)], cuts={
  'capeF': [(520,702),(470,748),(455,765),(440,778),(413,808),(402,775),(398,800),(385,825),(370,815),(345,845),(322,870),(320,800),(305,800),(290,825),(262,835),(235,857),(232,800),(215,812),(168,848),(172,828),(125,885),(85,905),(150,800),(200,730),(148,742),(195,705),(265,650),(262,610),(520,610)],
  'capeB': [(2176,952),(2145,905),(2126,895),(2112,850),(2083,868),(2070,830),(2060,815),(2045,835),(2033,800),(2010,845),(1998,835),(1980,850),(1950,880),(1945,835),(1935,835),(1938,795),(1890,815),(1870,825),(1825,848),(1822,830),(1800,850),(1775,890),(1737,906),(1790,820),(1850,745),(1812,738),(1860,700),(1930,645),(1920,610),(2176,610)],
  'long': [(2176,1278),(2150,1245),(2122,1210),(2108,1235),(2085,1190),(2060,1145),(2045,1155),(2015,1198),(1998,1150),(1980,1170),(1950,1215),(1945,1170),(1935,1165),(1932,1115),(1917,1150),(1895,1165),(1890,1170),(1885,1125),(1870,1130),(1850,1165),(1810,1205),(1778,1250),(1795,1145),(1770,1138),(1790,1050),(1768,1070),(1717,1120),(1750,1000),(1790,890),(1800,740),(2176,740)]},
  wing=[(0,500),(340,500),(345,610),(410,665),(430,700),(470,770),(455,880),(440,945),(400,915),(370,925),(325,985),(0,1000)]),
 'frog': dict(middle=(2140, 550), front=(90, 190, 900, 1370), back=(1890, 200, 2400, 1110), paint=[((495, 705, 605, 850), 0, 140)], cuts={
  'capeF': [(400,655),(378,700),(370,770),(350,820),(348,765),(338,690),(345,660),(335,645),(325,660),(312,685),(300,680),(290,705),(262,752),(260,700),(245,705),(215,745),(205,740),(187,765),(190,730),(150,765),(118,812),(135,765),(175,735),(200,690),(250,605),(205,655),(150,680),(195,650),(230,598),(305,545),(320,560),(345,605)],
  'capeB': [(2145,875),(2120,840),(2110,800),(2105,740),(2090,700),(2080,740),(2068,825),(2055,790),(2040,740),(2030,720),(2010,700),(1998,740),(1985,800),(1979,845),(1962,790),(1955,710),(1935,720),(1928,675),(1900,700),(1880,725),(1865,760),(1865,705),(1850,700),(1830,730),(1812,755),(1815,700),(1775,760),(1780,730),(1740,760),(1715,797),(1730,750),(1780,720),(1840,610),(1790,660),(1742,680),(1790,640),(1820,598),(1905,545),(2145,515)]}),
 'stone': dict(middle=(2170, 518), front=(90, 180, 940, 1400), back=(1880, 190, 2460, 1140), cuts={
  'capeF': [(522,655),(480,675),(440,695),(410,715),(408,732),(402,700),(370,730),(345,740),(322,765),(305,732),(290,745),(260,755),(220,768),(218,730),(195,745),(150,777),(148,760),(118,777),(165,715),(200,640),(250,600),(245,580),(522,580)],
  'capeB': [(2174,860),(2150,870),(2128,895),(2115,880),(2100,860),(2075,848),(2065,860),(2050,830),(2032,797),(2020,810),(2005,835),(1998,848),(1980,820),(1950,805),(1940,795),(1932,760),(1930,722),(1910,740),(1895,755),(1870,765),(1855,780),(1850,735),(1820,755),(1800,772),(1772,772),(1815,725),(1852,645),(1900,605),(1890,580),(2174,580)]}),
 'fox': dict(middle=(2184, 505), front=(150, 160, 860, 1370), back=(1900, 160, 2470, 840), side=(880, 1020, 1240, 1310), fold=[((465, 730, 512, 1090), 465), ((2125, 1000, 2190, 1240), 2125)], cuts={
  'capeF': [(510,850),(500,875),(483,850),(470,880),(443,960),(435,935),(420,915),(400,940),(378,955),(372,890),(350,925),(310,945),(308,905),(270,890),(245,885),(255,840),(205,870),(195,875),(165,885),(205,830),(255,745),(285,715),(270,690),(510,690)],
  'capeB': [(2188,995),(2140,945),(2122,962),(2110,920),(2085,955),(2070,975),(2050,920),(2030,915),(2003,940),(2003,895),(1995,910),(1965,910),(1965,888),(1920,905),(1932,840),(1875,880),(1843,885),(1890,820),(1930,750),(1965,712),(1950,690),(2188,690)],
  'coatF': [(510,1225),(494,1262),(475,1200),(460,1212),(440,1145),(425,1175),(393,1150),(370,1070),(335,1120),(330,1100),(312,1130),(275,1155),(290,1080),(315,900),(300,720),(510,720)],
  'coatB': [(2190,1190),(2130,1145),(2105,1195),(2083,1230),(2060,1170),(2045,1155),(2030,1180),(2000,1195),(1980,1222),(1972,1175),(1950,1200),(1925,1237),(1950,1080),(1990,900),(1970,720),(2190,720)]}),
 'seeker': dict(middle=(2084, 604), front=(255, 80, 780, 1455), back=(1920, 80, 2250, 310), cuts={
  'capeF': [(540,345),(475,395),(465,430),(440,435),(400,440),(385,430),(395,410),(355,425),(395,360),(430,330),(385,340),(470,300),(500,280),(530,300)],
  'capeB': [(2088,450),(2030,500),(1990,460),(1950,465),(1935,420),(1910,435),(1875,435),(1880,405),(1835,425),(1875,360),(1910,335),(1860,342),(1950,295),(2000,270),(2088,265)],
  'coatF': [(500,300),(540,345),(535,480),(535,600),(528,700),(515,740),(500,830),(490,900),(480,1000),(462,1080),(445,1200),(430,1308),(405,1290),(400,1250),(385,1280),(365,1278),(390,1130),(430,900),(455,700),(460,560),(460,440),(440,300)],
  'coatB': [(2088,1230),(2075,1290),(2050,1265),(2040,1235),(2015,1235),(2010,1250),(1970,1255),(1960,1262),(1945,1260),(1935,1225),(1915,1250),(1910,1295),(1890,1290),(1865,1250),(1840,1283),(1870,1080),(1910,860),(1935,700),(1935,560),(1932,440),(1940,290),(2088,270)]}),
}

def read(path):
    im = ImageEnhance.Color(Image.open(path).convert('RGB')).enhance(1.25)  # the game's film look takes some color away
    a = np.asarray(im).astype(float)
    edge = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3)])
    near = np.abs(a - np.median(edge, 0)).max(2) < 26
    lab, n = label(near)
    big = np.bincount(lab.ravel()) > 300
    big[0] = False
    return a, big[lab]                         # the picture, and what's behind the figures
def bleed(rgb, bad):                           # colors run on into what's cut away
    i = distance_transform_edt(bad, return_distances=False, return_indices=True)
    return rgb[i[0], i[1]]
def inside(shape, pts):
    m = Image.new('L', shape[1::-1], 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.asarray(m) > 0
def tile(rgb, alpha, box):
    x0, y0, x1, y1 = box
    size = (round((x1 - x0) * K), round((y1 - y0) * K))
    c = Image.fromarray(rgb[y0:y1, x0:x1].astype('uint8')).resize(size, Image.BOX)
    if alpha is not None:
        c.putalpha(Image.fromarray((alpha[y0:y1, x0:x1] * 255).astype('uint8')).resize(size, Image.BOX).point(lambda v: 255 if v > 110 else 0))
    return c.convert('RGBA')
def box(pts):
    xs, ys = zip(*pts)
    return max(0, min(xs) - 4), min(ys) - 4, max(xs) + 1, max(ys) + 4
def lantern():                                 # one side of it, with holes for the glass (900 x 1200, like in games/night/lantern.js)
    a, bg = read(f'{folder}/lantern.jpg')
    im = Image.fromarray(bleed(a, binary_dilation(bg, iterations=3)).astype('uint8')).resize((900, 1200), Image.LANCZOS)
    m = Image.new('L', im.size, 255)
    for hole in ([(387, 536), (513, 536), (534, 850), (366, 850)], [(367, 874), (533, 874), (512, 955), (388, 955)]): ImageDraw.Draw(m).polygon(hole, fill=0)
    im.putalpha(m)
    im = im.crop((250, 60, 650, 1140)).resize((128, 346), Image.BOX)
    im.putalpha(im.getchannel('A').point(lambda v: 255 if v > 110 else 0))
    im.save('public/night/lantern-sheet.webp', quality=93, method=6, exact=True)

folder, who = sys.argv[1], sys.argv[2:] or list(F)
out = 'games/night/sheets.json'
at = json.load(open(out)) if os.path.exists(out) else {}
if 'lantern' in who or not sys.argv[2:]: lantern()
for w in [w for w in who if w in F]:
    f = F[w]
    a, bg = read(f'{folder}/{w}.jpg')
    for (x0, y0, x1, y1), dx, dy in f.get('paint', []):
        yy, xx = np.mgrid[y0:y1, x0:x1]
        k = np.clip((1 - np.hypot((xx - (x0 + x1) / 2) / ((x1 - x0) / 2), (yy - (y0 + y1) / 2) / ((y1 - y0) / 2))) * 6, 0, 1)[..., None]
        a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - k) + a[y0 + dy:y1 + dy, x0 + dx:x1 + dx].copy() * k
    whole = bleed(a, binary_dilation(bg, iterations=3))
    for (x0, y0, x1, y1), m in f.get('fold', []):
        for x in range(m, x1): whole[y0:y1, x] = whole[y0:y1, 2 * m - x]
    tiles = {n: (tile(whole, None, f[n]), f[n]) for n in ('front', 'back', 'side') if n in f}
    for n, pts in f['cuts'].items():
        al = inside(bg.shape, pts) & ~binary_dilation(bg, iterations=2)
        if 'fold' in f and n.startswith('coat'): al = inside(bg.shape, pts)
        x0, y0, _, y1 = box(pts)
        b = x0, y0, f['middle'][n[-1] == 'F'] + 6, y1      # up to the middle, also where there's nothing
        tiles[n] = (tile(bleed(whole, ~al), al, b), b)
    if 'wing' in f:
        a, bg = read(f'{folder}/fly.jpg')
        al = inside(bg.shape, f['wing']) & ~binary_dilation(bg, iterations=2)
        tiles['fly'] = (tile(bleed(a, ~al), al, (20, 530, 475, 990)), (20, 530, 475, 990))
    # Side by side, the highest first
    sheet, at[w] = Image.new('RGBA', (SIZE, SIZE)), {}
    x = y = high = 0
    for n, (t, b) in sorted(tiles.items(), key=lambda e: -e[1][0].height):
        if x + t.width > SIZE: x, y, high = 0, y + high + 2, 0
        sheet.paste(t, (x, y))
        at[w][n] = [b[0], b[1], x, y]
        x, high = x + t.width + 2, max(high, t.height)
    tall = 256 * -(-(y + high) // 256)
    at[w]['size'] = [SIZE, tall]
    sheet.crop((0, 0, SIZE, tall)).save(f'public/night/{w}-sheet.webp', quality=93, method=6, exact=True)
    print(w, tall, os.path.getsize(f'public/night/{w}-sheet.webp'))
json.dump(dict(at, scale=K), open(out, 'w'), separators=(',', ':'))
