"""The cover of Children of the Night's box in the closet: the game's forest in the fog, with the light of a lantern between the
trees. It goes to public/home/night-box.webp, and shared/home/games.js puts it on the box.

  python3 art/night-box.py <folder with far.jpg>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

# Each: from the darkest to the lightest. In the fog, at the edge of the light, and next to the lantern.
FOG, EDGE, LIT = [[[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in s.split()] for s in ("#06131a #143a42 #2f6a6c", "#170f06 #7a4d14 #c08a3a", "#7a3f10 #bd6f1e #f0b862")]
a = np.asarray(Image.open(Path(sys.argv[1]) / "far.jpg").convert("RGB")).astype(float)[215:746, 250:1194]
h, w, _ = a.shape
k = a @ [0.3, 0.59, 0.11]
low, high = np.percentile(k, (1, 99.5))
colored = lambda colors: np.stack([np.interp((k - low) / (high - low), (0, 0.5, 1), [c[i] for c in colors]) for i in range(3)], 2)
# The little toy on the box stands in the light, and the name to the left of it in the dark. The box's right end is dark too, or
# you couldn't tell it from the wood of the closet.
y, x = np.mgrid[0:h, 0:w]
near = (1 - np.hypot((x / w - 0.9) / 0.19, (y / h - 0.63) / 0.4)).clip(0, 1) ** 0.9 * 2
near = (near * ((1 - x / w) / 0.05).clip(0.25, 1))[..., None]
fog, edge, lit = map(colored, (FOG, EDGE, LIT))
out = np.where(near < 1, fog + (edge - fog) * near, edge + (lit - edge) * (near - 1))
to = Path(__file__).resolve().parent.parent / "public/home/night-box.webp"
Image.fromarray(out.clip(0, 255).astype("uint8")).resize((960, 540), Image.LANCZOS).save(to, quality=80, method=6)
print(to.stat().st_size)
