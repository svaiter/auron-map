import osmium, json, pyproj

tr = pyproj.Transformer.from_crs(4326, 2154, always_xy=True)


def xy(l):
    x, y = tr.transform(l.lon, l.lat)
    return [round(x - 1012000), round(6355000 - y)]


a = []
for o in (
    osmium.FileProcessor("/tmp/paca.pbf")
    .with_locations()
    .with_filter(
        osmium.filter.KeyFilter(
            "aerialway",
            "piste:type",
            "natural",
            "amenity",
            "tourism",
            "shop",
            "building",
            "highway",
            "emergency",
        )
    )
):
    if o.is_relation():
        continue
    p = o.location if o.is_node() else o.nodes[0].location
    if not p.valid() or not (6.83 < p.lon < 6.97 and 44.175 < p.lat < 44.28):
        continue
    ps = (
        [xy(p)]
        if o.is_node()
        else [xy(n.location) for n in o.nodes if n.location.valid()]
    )
    a.append([o.id, dict(o.tags), ps])
json.dump(a, open("/tmp/a.json", "w"))
