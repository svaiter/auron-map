# Working on Auron

This repository is a static Vite application. The browser loads terrain and ski data from `public/` without API keys or a map service. Use the checked-in assets for ordinary development.

## Development and verification

- Install dependencies with `npm ci`. Start the site with `npm run dev`.
- Run `npm test` for routing checks and `npm run build` for the production bundle after application or data changes. Keep build output in `dist/` out of commits.
- For visual or interaction changes, run `npm run check` with Vite serving `http://localhost:5173/`. Install the browser with `npx playwright install chromium` if needed. The check uses a fixed port, so confirm Vite did not select another one.
- Inspect the screenshots in `/tmp/` after the browser check. Review `desktop.jpg`, `flat.jpg`, `mobile.jpg`, `plan.jpg`, `plan2.jpg` and `nowebgl.jpg` for missing terrain, overlapping labels and controls obscuring route endpoints. The automated assertions do not catch these visual issues.

## Map and routing

- `main.js` handles Three.js terrain, the canvas overlay, picking and UI state. Keep the terrain, labels and hit targets aligned when changing projection, zoom or panel layout. Check both 2D and 3D on laptop and phone layouts. Preserve the 2D fallback for devices without WebGL.
- `index.html` and `style.css` define the page and responsive controls. Keep the planner usable with touch and mouse input.
- Keep graph logic in `routing.js` independent of rendering. Add regression cases to `routing.test.js` when changing connectivity, difficulty limits or route selection.
- In `public/map.json`, feature kinds 0–3 are green through black pistes, 4 is a lift and higher values are places. Pistes follow their stored downhill point order. Lifts connect base to summit only. The difficulty limit applies to pistes independently of layer visibility.
- Keep estimated transfers bidirectional and visibly distinct from mapped travel. Preserve the distinction between an unreachable route (`null`) and identical endpoints (`[]`). The bundled data has no live operating status.

## Geographic data

- Read [README.md](README.md) before refreshing assets. It documents the source datasets, official piste plan, Python dependencies, temporary files and script order. Make reproducible corrections in `scripts/` and regenerate the affected outputs.
- Local coordinates are metres east and south of the Lambert-93 origin documented in the README. Elevations in `public/heights.bin` are little-endian unsigned 16-bit decimetres. Apply vertical exaggeration only to the 3D display.
- Compare network updates against the official plan and review OSM ID overrides in `scripts/network.py`. Keep source credits, licence links and data dates accurate. Document unresolved gaps instead of inventing connections.
