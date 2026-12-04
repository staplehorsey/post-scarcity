# Megacity Sim — Project Spec

A static website (no build step, ES modules, hostable on GitHub Pages/Netlify/Vercel). Drop one or more pins anywhere on Earth. The app procedurally grows ONE organic megacity (or several that can merge) big enough to house the entire US population at a chosen floor area per person, in towers. It grows toward the places people find nicest: near water, with views of striking terrain, off steep slopes and out of the sea. You then zoom in to see the city.

Context numbers (from the user's "Atoms of the Max Life" doc):
- US population 341.8M (Census, July 2025).
- Scenario A: 4,500 sq ft per person → 1.538 trillion sq ft. Scenario B: 1,500 sq ft per person (max-life house share). Custom allowed.
- Reference tower: 25,000 sq ft floor plate; land per tower incl. spacing 100,000 sq ft (≈9,290 m², 2.3 acres). Avg floors is a slider (default 60, range 15–150).
- Expected scale at 4,500 sq ft / 60 floors ≈ 1.03M towers, ≈9,500 km² of tower land + parks.

Design principle from the user: organic, NOT a grid — think "Seeing Like a State" (James C. Scott) vs. legible grids, and Lower Manhattan's irregular streets. Neighborhoods, villages, parks, waterfronts, winding arterials that follow terrain.

## Files and ownership

| File | Owner | Purpose |
|---|---|---|
| `index.html` | UI agent | Page shell; loads Leaflet 1.9.4 from cdnjs + Google Fonts; `<script type="module" src="src/app.js">` |
| `src/geo.js` | lead (done) | Mercator helpers, hash, fbm noise, constants. Import, don't modify (ask lead in notes if needed). |
| `src/terrain.js` | terrain agent | Fetch + decode elevation tiles, build TerrainGrid, derived fields |
| `src/synthetic.js` | terrain agent | Synthetic TerrainGrid (coast + mountains + bay + river) for offline tests |
| `src/growth.js` | growth agent | Pure city-growth engine (no DOM). Works in a Worker and in Node. |
| `src/worker.js` | growth agent | Web Worker wrapper around growth.js |
| `src/render.js` | UI agent | Leaflet layers: overview raster + detail 2.5D tower layer + roads |
| `src/app.js` | UI agent | Wiring: pins, presets, panel, params, progress, stats, URL hash state |
| `src/presets.js` | UI agent | Preset pin sets |
| `src/style.css` | UI agent | Styles |
| `tests/*.mjs` | each agent | Node tests for own modules (`node tests/x.mjs`) |
| `README.md` | integration agent | Run locally + deploy instructions |

Everything is plain ES modules, relative imports with `.js` extensions, no bundler, no npm runtime deps. Leaflet is the only library (global `L`, from `https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js` + css).

## Data sources (browser, CORS-enabled)

- Elevation: AWS Terrain Tiles, Terrarium encoding: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`. elevation_m = (R*256 + G + B/256) − 32768. Includes bathymetry (ocean < 0). Use `fetch` → `createImageBitmap` → OffscreenCanvas/canvas `getImageData` (img.crossOrigin='anonymous' fallback). Max zoom 15; we use 9–11.
- Base maps (Leaflet tile layers, selectable): Esri World Imagery `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` (default, attribution "Esri, Maxar, Earthstar Geographics"), CARTO Dark `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`, OpenTopoMap `https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png`. Include proper attributions.
- NOTE: the dev sandbox has NO internet access to these hosts. All automated tests must run on synthetic terrain (`?synthetic=1` in the browser, or `synthetic.js` in Node). Real-network code must be written carefully and defensively (timeouts, retries, failed tile → treat as nodata/land at 0 m? No: failed tile → fill with NaN and mark `nodata`; growth treats nodata as impassable).

## TerrainGrid (produced by terrain.js / synthetic.js, consumed by growth.js and render.js)

```js
{
  z,                    // tile zoom the grid is sampled at; 1 grid cell == 1 global pixel at zoom z
  originPx: {x, y},     // integer global-pixel coords (zoom z) of the grid's top-left cell corner
  w, h,                 // grid width/height in cells
  bbox: {west, south, east, north},  // lon/lat of grid outer edges (from originPx and originPx+w/h)
  elev:   Float32Array(w*h),  // meters; row-major, index = y*w + x, y grows southward
  water:  Uint8Array(w*h),    // 1 = sea/ocean (elev <= 0) OR detected flat lake; 0 = land
  nodata: Uint8Array(w*h),    // 1 = tile failed to load
  cellSizeM: Float32Array(h), // ground edge length (m) of a cell in row y (metersPerPixel at row center lat)
  // derived — computed by terrain.computeDerived(grid) (synthetic.js must call it too):
  slope:    Float32Array(w*h), // rise/run (unitless), central differences using cellSizeM
  distWater:Float32Array(w*h), // meters to nearest water cell (two-pass chamfer distance transform); 0 on water
  relief:   Float32Array(w*h), // meters: (max elev within ~6 km radius) − elev, >= 0  → "mountain view" potential
  seaView:  Float32Array(w*h), // 0..1: elevated land overlooking water nearby: clamp(elev/120,0,1)*exp(-distWater/3000), 0 on water
}
```

Helper exports from terrain.js:
- `chooseZoom(radiusKm)` → 11 if r < 35, 10 if r < 90, else 9.
- `async loadTerrain({lon, lat, radiusKm, z?, onProgress})` → TerrainGrid covering the square of ±radiusKm around the center (tile-aligned is fine; crop to exact pixel square). Cap tiles at 100; if over, drop one zoom level. onProgress({phase:'tiles', done, total}).
- `async loadTerrainBBox({west,south,east,north, z, onProgress})` same but for a bbox (used for pin clusters).
- `computeDerived(grid)`.
- `gridToLonLat(grid, gx, gy)` and `lonLatToGrid(grid, lon, lat)` (float grid coords; cell centers at +0.5).
- Lake detection (nice-to-have): connected regions ≥ 40 cells where elevation is exactly flat (range < 0.5 m) and slope ≈ 0 → water. Terrarium encodes lakes as flat surfaces.

## Growth engine — `growCity(grid, sources, params, onProgress)` (growth.js)

Inputs:
```js
sources = [{ id, name, gx, gy, demandM2 }]   // pin positions in grid coords; demandM2 = floor area this pin must house
params = {
  avgFloors: 60, platefM2: 2322.6 /*25,000 sq ft*/, landPerTowerM2: 9290.3,
  parkFraction: 0.18,      // target share of claimed land that becomes park (organic blobs + valleys + waterfront)
  maxSlope: 0.35,          // cells steeper than this are impassable/unbuildable
  maxElev: 3200,           // m; above is unbuildable
  bridgeCells: 3,          // growth may cross up to N consecutive water cells (bridges over bays/rivers), never claiming water
  seed: 1,
  weights: { water: 1.0, view: 0.7, seaView: 0.8, flat: 0.5, noise: 0.35 },
}
```
Algorithm (required behavior; implementation details up to growth agent):
1. Desirability D per land cell from distWater (closer is better, e.g. exp(-d/2500)), relief (clamp(relief/900)), seaView, flatness, minus penalties for high elevation and slope. Exposed so the renderer can show a "desirability" debug layer.
2. Multi-source Dijkstra (binary heap on typed arrays). Edge cost = cellSizeM × (1 + 10·slope²) × exp(−k·D) × noise(0.6–1.4 from low-freq fbm) ; 8-neighborhood with √2 diagonals. Each popped cell is assigned to the source that reached it. A source stops claiming when its demand is met (its remaining frontier is ignored). Water: may be traversed (bridges) up to `bridgeCells` consecutively at high cost but not claimed. Nodata/too steep/too high: impassable.
3. Parks: low-frequency noise blobs, valley floors / stream lines (cells with high flow accumulation proxy or lowest local elevation), and a waterfront promenade strip (land cells with distWater < 1.5 cells) → kind=park/promenade, claimed but zero floor area. Aim for `parkFraction` of claimed land. Keep a few big central parks near each core (Central Park effect).
4. Heights: pass 2 over claimed urban cells in claim order rank r∈[0,1] per source: floors ∝ (core boost exp(−r/0.18)·2.2 + 0.35) × (1 + 0.35·D_local) × village noise (mid-rise pockets, Lower-Manhattan-style clusters, e.g. secondary peaks at random sub-centers). Then normalize so total floor area per source == demand exactly; clamp floors to [4, 220]. towersPerCell = cellAreaM2 / landPerTowerM2 (fractional ok). floorM2(cell) = towers × floors × plate.
5. If a source cannot meet demand because the grid edge or impassable terrain stops it, return `unmet[i] > 0` and flag `hitEdge: true` so the app can re-fetch a larger grid.
6. Roads: the Dijkstra parent tree. flow[cell] = number of claimed descendant cells (accumulate in reverse claim order). Extract polylines of the tree for cells with flow above thresholds: rank 1 (boulevards, top ~0.5% flow), rank 2 (avenues), rank 3 (streets, flow ≥ ~25). Chain parent links into long polylines, simplify, Chaikin-smooth 2 iterations. Output grid coords (floats). This naturally yields organic, terrain-following, delta-like street networks.
7. District names: procedurally generated pleasant names per neighborhood cluster (e.g. Voronoi on ~1 sub-center per 400 cells; syllable generator seeded) with label positions.

Output CityResult:
```js
{
  w, h,
  owner:  Int16Array(w*h),   // −1 none, else source index
  kind:   Uint8Array(w*h),   // 0 none, 1 urban, 2 park, 3 promenade/waterfront, 4 bridge (water crossed by growth)
  floors: Uint16Array(w*h),  // mean tower floors in cell (urban only)
  towers: Float32Array(w*h), // towers in cell (urban only)
  desir:  Float32Array(w*h), // desirability D
  order:  Int32Array(w*h),   // claim order (−1 unclaimed)
  parent: Int32Array(w*h),
  flow:   Float32Array(w*h),
  roads: [{ rank: 1|2|3, pts: Float32Array /* x0,y0,x1,y1,... grid coords */ }],
  districts: [{ name, gx, gy, source }],
  stats: {
    perSource: [{ id, name, demandM2, builtM2, unmetM2, cells, landKm2, parkKm2, towers, people, meanFloors, maxFloors, waterfrontKm }],
    total: { landKm2, parkKm2, towers, people, meanFloors, maxFloors, waterfrontKm },
  },
  hitEdge: boolean,
}
```
Performance: must handle grids up to 2,000×2,000 (4M cells) in < 8 s in a Worker on a laptop. No per-cell object allocation.

`src/worker.js`: `onmessage = ({data:{grid, sources, params}})` → posts `{type:'progress', phase, pct}` and finally `{type:'done', result}` with transferables.

## Rendering (render.js) — Leaflet

- Overview layer: draw the CityResult into a canvas at grid resolution (urban: color by floors on a night-glow ramp, deep amber → warm white for tallest; parks deep green; promenade teal; bridges light line) and a second canvas at 3× for roads (rank widths 2.2/1.2/0.6 px at 3×). Put both on the map as `L.imageOverlay` with bounds = grid bbox (Leaflet image overlays are linear in Web Mercator, which matches the grid). Opacity control.
- Detail layer (zoom ≥ 13): custom `L.Layer` with a viewport canvas, redrawn on move/zoom (throttled with rAF). For visible urban cells, place `towers` towers deterministically (hash-jittered within the cell, rotated to align with the local parent-edge direction so blocks follow streets). Footprint ≈ 48 m square (25,000 sq ft), varied ±25%. Draw 2.5D extrusions: roof offset up by height·k px (height = floors × 3.3 m), sides shaded, lit windows speckle. Parks: soft green with tree dots. Roads at all detail levels from the polylines, plus fine local lanes. Sort by screen y for overlap. Keep to < 30 ms per frame for ~20k towers in view.
- Click on map (when not in pin mode) → small panel: district name, floors, towers in cell, people in cell, distance to water, elevation.
- Respect `prefers-reduced-motion`. Night/day look toggle optional.

## App / UI (app.js, index.html, style.css, presets.js)

- Full-screen map with a left control panel (collapsible; bottom sheet on phones < 700 px).
- Scenario: sq ft per person chips 4,500 / 1,500 / custom; population (default 341,800,000); avg floors slider; park share slider; "growth personality" sliders: water pull, mountain-view pull.
- Pins: "Drop pin" mode — click map to add; each pin has an editable name, a share slider (shares auto-normalize to 100%), delete. Up to 6 pins. Drag markers to move (use L.divIcon markers — remote marker images are NOT allowed; build SVG/CSS pins).
- Presets (presets.js): San Francisco (37.7749,-122.4194; the default, first in the list; it replaced "California coast" at Big Sur), Baja (La Paz 24.14,-110.31), Front Range Rockies (Boulder 40.01,-105.27), Jackson Hole (43.48,-110.76), Puget Sound (47.6,-122.4), Hawaii Big Island Kona (19.64,-155.99), Lake Tahoe, Split presets: "Coast + Rockies + Baja" 3 pins, "Bay Area spillover" (2 close pins that merge). Anywhere-on-earth extras: Amalfi coast, Cape Town, Rio, Queenstown NZ.
- Generate: clusters pins (pins within ~1.8× estimated city radius of each other share one grid; otherwise separate grids). For each cluster: estimate radius from demand (land needed / π, ×2.4 for water + organic slack, +20 km), fetch terrain, run worker; if `hitEdge` with unmet demand, retry with radius ×1.6 (max 2 retries), then report unmet.
- Progress UI: phase list with real progress (tiles n/N, analyzing terrain, growing city %, rendering).
- Stats card: total towers, people housed, land km² and sq mi, "about the size of <state>" using STATE_AREAS_SQMI, parks share, waterfront km, mean/max floors; per-pin breakdown (people, land, share).
- URL hash holds state (pins, shares, scenario, floors) so links are shareable; parse on load.
- `?synthetic=1` → use synthetic.js terrain centered on the pin, and a plain dark background instead of remote tiles (for offline testing). Synthetic mode must be fully functional.
- Visual design: night satellite feel — the city glows like city lights from orbit. Fonts via Google Fonts (e.g. "Inter Tight" for UI, "Fraunces" or similar for the title). Accessible controls (44px targets, focus rings, labels). No emoji.
- An "About the numbers" disclosure: the doc's figures and assumptions (towers, plate, land per tower, sources: Census population 341.8M).

## Quality bar

- No uncaught errors in the console in synthetic mode.
- Works at 360 px wide and on desktop.
- Each module has a Node test in `tests/` that can run offline. Growth must be tested on synthetic terrain for: demand met exactly (±0.5%), no claimed water cells, no claimed cells steeper than maxSlope, roads non-empty, merge behavior for two close pins, runtime numbers printed.
