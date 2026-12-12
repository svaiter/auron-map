import requests, concurrent.futures, os


def get(t):
    i, j, k = t
    x, y = 1002000 + i * 5000, 6365000 - j * 5000
    f = f"/tmp/{k}{i}{j}.tif"
    if os.path.exists(f):
        return
    layer, fmt = (
        ("ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES", "geotiff")
        if k == "h"
        else ("ORTHOIMAGERY.ORTHOPHOTOS", "jpeg")
    )
    u = f"https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&STYLES=&CRS=EPSG:2154&BBOX={x},{y-5000},{x+5000},{y}&WIDTH=2000&HEIGHT=2000&FORMAT=image/{fmt}"
    r = requests.get(u, timeout=90)
    if len(r.content) < 10000:
        print(f, r.text[:200])
        return
    open(f, "wb").write(r.content)


with concurrent.futures.ThreadPoolExecutor(4) as e:
    list(e.map(get, [(i, j, k) for k in "ho" for i in range(4) for j in range(4)]))
