import json, numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import substring

h = np.load("/tmp/h.npy", mmap_mode="r")


def height(x, y):
    return round(float(h[round(4000 + y * 0.4), round(4000 + x * 0.4)]))


features = []
for i, t, p in json.load(open("/tmp/a.json")):
    name = t.get("piste:name", t.get("name", ""))
    x, y = map(round, np.mean(p, axis=0))
    if not (-3500 < x < 3100 and -3990 < y < 2600):
        continue
    d = t.get("piste:difficulty")
    a = t.get("aerialway")
    if d in ["novice", "easy", "intermediate", "advanced"] or a and len(p) > 1:
        if a in ["magic_carpet"] or i == 1015028041:
            continue
        name = {
            272086481: "Chalvet",
            272098629: "Chalvet",
            148817161: "Télécorde",
            148817162: "Télécorde",
            272105679: "Ciavalet",
            148810043: "Champ Roulon",
        }.get(i, name or "Link")
        k = 4 if a else ["novice", "easy", "intermediate", "advanced"].index(d)
        delta = height(*p[-1]) - height(*p[0])
        if k != 4 and delta > 3:
            p.reverse()
        features.append(dict(id=i, n=name, k=k, t=a, p=p))
        continue
    if t.get("natural") == "peak" and t.get("ele") and name:
        k = 5
    elif t.get("amenity") in ["restaurant", "fast_food", "cafe", "bar"] and name:
        k = 6
    elif t.get("amenity") == "toilets":
        k = 7
        name = "Toilets"
    elif t.get("amenity") == "parking" and (name or len(p) > 4):
        k = 8
        name = name or "Parking"
    elif t.get("amenity") == "pharmacy":
        k = 9
    elif t.get("tourism") == "information" and name:
        k = 10
    else:
        continue
    if k == 8 and x > 2400:
        continue
    ele = {"Las Donnas": 2474, "Cime du Chavalet": 2453}.get(name, t.get("ele"))
    features.append(dict(id=i, n=name, k=k, p=[[x, y]], ele=ele))
for n, x, y, ele in [
    ("Auron", 1910, -200, 1600),
    ("Chastellarès", 1450, 300, 1650),
    ("Saint-Étienne-de-Tinée", 1300, -3520, 1150),
]:
    features.append(dict(n=n, k=11, p=[[x, y]], ele=ele))
lines = {i: LineString(f["p"]) for i, f in enumerate(features) if f["k"] < 5}
cuts = {i: {0, l.length} for i, l in lines.items()}
transfers = []
for i, l in lines.items():
    for j, m in lines.items():
        if i == j:
            continue
        if features[j]["k"] != 4:
            if features[i]["k"] != 4:
                for g in getattr(l.intersection(m), "geoms", [l.intersection(m)]):
                    if g.geom_type == "Point" and not g.is_empty:
                        cuts[i].add(l.project(g))
            for d in (0, l.length):
                pt = l.interpolate(d)
                s = m.project(pt)
                q = m.interpolate(s)
                if (
                    0 < pt.distance(q) < (60 if features[i]["k"] == 4 else 32)
                    and abs(height(pt.x, pt.y) - height(q.x, q.y)) < 14
                ):
                    cuts[j].add(s)
                    transfers.append([pt, q])
        elif features[i]["k"] == 4 and i < j:
            for a in map(Point, [l.coords[0], l.coords[-1]]):
                for b in map(Point, [m.coords[0], m.coords[-1]]):
                    if (
                        a.distance(b) < 80
                        and abs(height(a.x, a.y) - height(b.x, b.y)) < 15
                    ):
                        transfers.append([a, b])

# Joins shown on the official plan that are farther apart than the transfer
# distances above: the lower end of the first piste meets the second piste.
joins = {148762522: 30321545}  # Stade 2B -> Colombier
index = {f.get("id"): i for i, f in enumerate(features)}
for a, b in joins.items():
    i, j = index[a], index[b]
    pt = Point(lines[i].coords[-1])
    s = lines[j].project(pt)
    q = lines[j].interpolate(s)
    assert pt.distance(q) < 80, (a, b, pt.distance(q))
    cuts[j].add(s)
    transfers.append([pt, q])


def pos(q):
    return [round(q.x), round(q.y)]


for i, l in lines.items():
    if features[i]["k"] == 4:
        continue
    points = []
    for a, b in zip(sorted(cuts[i]), sorted(cuts[i])[1:]):
        if b - a < 0.01:
            continue
        for x, y in substring(l, a, b).segmentize(12).coords:
            p = [round(x), round(y)]
            if not points or p != points[-1]:
                points.append(p)
    features[i]["p"] = points
json.dump(
    [features, [[pos(a), pos(b)] for a, b in transfers]],
    open("public/map.json", "w"),
    separators=(",", ":"),
    ensure_ascii=False,
)
