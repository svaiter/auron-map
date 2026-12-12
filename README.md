# Auron

Run `npm ci` and `npm run dev`. Use `npm run build` for the static site in dist.
Run `npm test` for network checks. With the dev server on port 5173 and Playwright Chromium installed, `node check.mjs` exercises both viewports and saves screenshots to /tmp.

## Data

* [IGN Géoplateforme](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities) RGE ALTI high-resolution elevation and BD ORTHO imagery, retrieved December 2026 under the [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). The 20 km square is centered at Lambert-93 (1012000, 6355000). Local horizontal coordinates are metres east and south. The elevation grid is little-endian uint16 decimetres, north to south, sampled every 12.5 m. The 3D view exaggerates height by 1.32. The texture is simulated snow, hillshade and vegetation derived from aerial imagery.
* © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Geofabrik PACA extract](https://download.geofabrik.de/europe/france/provence-alpes-cote-d-azur.html), 11 December 2026. The derived database in public/map.json is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It contains features and estimated transfers. Facility coordinates for buildings and areas use average vertex positions.
* Compared with [Auron's winter 2026–27 plan](https://hiver.auron.com/wp-content/uploads/2026/11/auron-plan-pistes-2026-2027-v10.png). The plan is schematic. We used its Chalvet and Télécorde labels, Las Donnas and Chavalet summit elevations and resort elevations. The Colombier drag lift absent from the plan, carpets, freeride tracks and Nordic trails are excluded. Mapped downhill segments can differ from official trail names, extents and counts. No inferred run is drawn to bridge the gap at the bottom of Le Puy. The plan shows Stade 2B rejoining Colombier, but OSM way 148762522 stops 67 m short, so `scripts/network.py` adds that estimated transfer explicitly.

Route search follows downhill linework and uphill lifts, minimizing weighted horizontal distance with penalties for lifts and estimated transfers. It assumes intersecting pistes connect. Transfers join piste endpoints to lines within 32 m and lift endpoints to pistes within 60 m when the elevation difference is under 14 m, and lift stations within 80 m of each other when it is under 15 m. These estimates do not account for barriers, grooming or closures. Distances are planimetric. Search uses the longest individual segment for duplicate piste names of one grade. Tap the map to choose a specific point.

## Regenerating the bundled data

The frontend runs without API keys or remote map requests. The optional Python scripts require osmium, pyproj, numpy, scipy, shapely 2, requests, Pillow and rasterio. Use a clean temporary directory environment with several GB of RAM. Place the regional PBF at /tmp/paca.pbf. Run scripts/extract.py, scripts/tiles.py, scripts/terrain.py and scripts/network.py in that order from the project root. Tiles are cached under /tmp. Updated upstream datasets may require revisiting the OSM ID mappings.
