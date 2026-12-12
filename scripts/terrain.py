import numpy as np, rasterio
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, zoom
import json


def mosaic(k):
    return np.vstack(
        [
            np.hstack(
                [
                    (
                        rasterio.open(f"/tmp/h{i}{j}.tif").read(1)
                        if k == "h"
                        else np.array(Image.open(f"/tmp/o{i}{j}.tif").convert("RGB"))
                    )
                    for i in range(4)
                ]
            )
            for j in range(4)
        ]
    )


h = mosaic("h")
print(h.min(), h.max(), flush=True)
np.save("/tmp/h.npy", h)
(zoom(h, (1601 / 8000), order=1) * 10).round().astype("<u2").tofile(
    "public/heights.bin"
)
rgb = mosaic("o")
r, g, b = [c.astype("float32") for c in rgb.transpose(2, 0, 1)]


def sat(a):
    return a.clip(0, 1)


trees = sat((145 - r) / 86) * sat((g - r + 14) / 22) * sat((2390 - h) / 250)
del r, g, b, rgb
z, x = np.gradient(h, 2.5)
slope = np.sqrt(x * x + z * z)
light = (0.85 + 0.82 * x - 0.32 * z) / np.sqrt(1 + 1.4 * slope**2)
# light from the east
light = 0.71 * light + 0.29 * blur(light, 6)
rocks = sat((slope - 0.65) * 1.25)
noise = np.random.default_rng(42).standard_normal(h.shape, dtype="float32")
shade = sat(
    (0.87 - light) * 0.91
    + 0.22 * rocks
    + 0.017 * noise
    + 0.15 * sat((blur(h, 11) - h) / 5)
)
trees = sat(trees**1.65 * (0.53 + 0.31 * noise + 0.19 * shade))


def color(a, b, c, d):
    return (
        ((a + (b - a) * shade) * (1 - trees) + (c + (d - c) * shade) * trees)
        .clip(0, 255)
        .astype("uint8")
    )


out = Image.fromarray(
    np.stack(
        [color(251, 77, 104, 30), color(253, 113, 150, 68), color(255, 157, 156, 84)],
        axis=2,
    )
)
draw = ImageDraw.Draw(out, "RGBA")
for i, t, p in json.load(open("/tmp/a.json")):
    pts = [(4000 + x * 0.4, 4000 + z * 0.4) for x, z in p]
    if "building" in t and len(p) > 2:
        draw.polygon(pts, (62, 89, 112, 185))
    if t.get("highway") in (
        "primary",
        "secondary",
        "tertiary",
        "residential",
        "unclassified",
    ):
        draw.line(pts, (124, 141, 161, 155), 3)
out.resize((4096, 4096), Image.Resampling.LANCZOS).save("public/alps.webp", quality=91)
