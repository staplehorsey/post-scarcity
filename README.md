# Megacity

Drop a pin anywhere on Earth and grow one garden city big enough for everyone in the United
States. The city is procedural and organic, not a grid. It reaches for the coast, the lakes
and the views of nearby mountains, steps around cliffs and high ground, and grows streets the
way old cities did: along the paths people actually took. Drop several pins and watch the
population split between them, or spill into one another and merge.

It is a picture of scale, not a plan: what 341.8 million people look like in terraced towers
among parks, on real terrain, at a density people might actually want to live in.

![A single-pin city on the coast, by day](docs/overview.jpg)

| Downtown, zoom 16 | Waterfront, zoom 15 |
|---|---|
| ![Terraced towers, planted roofs and tree-lined boulevards](docs/downtown-z16.jpg) | ![Promenade, canals and mid-rise blocks on the shore](docs/waterfront-z15.jpg) |
| **A low-rise village, zoom 16** | **The edge of a forest park, zoom 15** |
| ![Courtyard blocks, tile and solar roofs, garden walks](docs/village-z16.jpg) | ![Homes beside a metropolitan park](docs/park-edge-z15.jpg) |
| **A botanical garden under glass** | **Its card** |
| ![Glass domes in a formal garden](docs/attraction-glasshouse.jpg) | ![Attraction card with references and footprint](docs/attraction-card.jpg) |
| **The same downtown at night** | **Two pins that merge** |
| ![Night look, zoom 15](docs/night-downtown-z15.jpg) | ![Two cities grown together into one](docs/merge-two-pins.jpg) |

More: [downtown at zoom 15](docs/downtown-z15.jpg), [waterfront at zoom 14](docs/waterfront-z14.jpg),
[hot-spring baths](docs/attraction-hot-springs.jpg), [the night overview](docs/night-overview.jpg),
[a phone](docs/mobile-waterfront.jpg), [three pins, three cities](docs/split-three-pins.jpg).
The screenshots use the offline synthetic terrain (see below). On the live site the city sits
on real elevation data over satellite imagery.

## What is in it

- **Two looks.** A daylight view (the default): limestone, timber and white towers that step
  back into planted terraces, green and solar roofs, sky bridges, tree-lined lanes, pocket
  parks, orchards and allotments at the edges, canals near the shore, soft shadows from one
  low sun. And a night view: the city as lights from orbit. The switch is in the panel header
  and in the link (`t=night`).
- **Parks at Madrid's density.** No central park. About 14% of city land is green, split
  into pocket gardens, neighborhood, district, urban and metropolitan parks in the proportions
  and spacings measured in Madrid, plus stream greenways and waterfront promenades. The stats
  card lists parks by size and estimates how many homes are within a 200 m walk of one.
- **Grand recreation.** Fourteen kinds of large public recreation that hardly any city can
  afford today (open-range safari parks, botanical gardens under glass, surf lagoons, hot-spring
  baths, an underground ski resort and more), each sized from real places. Markers open a
  card with the footprint, the real references and why it does not exist now; a legend filters
  them by kind. The underground ski resort opens a full-screen explorer.
- **Three scenarios.** 4,500 or 1,500 sq ft per person, or 6,500 sq ft per household (4,500
  private + 2,000 shared, the budget of the [reference homes](homes.html)), or your own figure.
- **Land against height.** Towers average 30 floors by default; the stats card shows how much
  land the same floor area needs at 15, 30, 60 and 120 floors.
- Pins, presets, merging cities, shareable links, a phone layout, and an offline mode.

## How it works

Everything runs in the browser. There is no server and no build step.

1. **Terrain.** Elevation tiles (AWS Terrain Tiles, Terrarium encoding) are fetched for a square
   around the pins and stitched into a grid, one cell per tile pixel (about 75 to 300 m,
   depending on how big the city needs to be). From it we derive slope, distance to water,
   local relief ("is there a mountain to look at") and a sea-view score. Water is the sea
   (cells at or below 0 m that connect to the edge of the map, or are huge, like the Caspian)
   plus flat lake surfaces. Basins below sea level such as Death Valley stay land.
2. **Desirability.** Each land cell gets a score from closeness to water, mountain views,
   sea views and flatness, minus penalties for thin air and cliff edges. The "growth
   personality" sliders weight these.
3. **Multi-source growth.** A Dijkstra flood fill starts from every pin at once. Moving into a
   cell costs more on steep ground and less on desirable land, with low-frequency noise so the
   city grows lobes and fingers instead of circles. Every cell goes to the pin that reaches it
   first; a pin stops when it has enough land for its share of floor area. Growth can bridge
   up to three cells of water, never builds on water, slopes steeper than 35% or land above
   3,200 m. Pins close together grow into each other and merge; pins far apart get their own
   terrain and become separate cities.
4. **Parks.** A share of the land (14% by default, Madrid's figure with one forest park of
   Casa de Campo's scale) goes to parks of five sizes placed on valleys, hilltops and
   waterfronts and spaced so every home is near green, plus greenways along streams and a
   waterfront promenade. Parks smaller than a map cell are carried as a green share of each
   block. See `src/data/madrid.js` and `docs/research/madrid-parks.md`.
5. **Recreation.** Each kind of attraction in `src/data/attractions.js` gets its count, its
   land (on top of the parks) and a place that suits it: lagoons on the shore, observatories on
   hills at the edge. Notes in `docs/research/attractions.md`.
6. **Heights.** A skyline, not a dome: one or two narrow tall peaks per downtown, mid-rise
   shoulders, secondary town centers, and low-rise village pockets. The heights are then
   scaled so the total floor area matches the demand exactly, with towers between 4 and 220
   floors.
7. **Roads.** The growth tree is the street network. Links that carry the most growth become
   boulevards, then avenues, then streets, smoothed into curves. Districts and parks get
   generated names.
8. **Rendering.** Zoomed out, the city is a raster at grid resolution: a weave of roof and
   garden with parks graded by size, the road network on top, and a small marker for each
   attraction. From zoom 13 a canvas layer draws what is in view: land with a crisp, rounded
   edge; canals; lanes with their street trees (700 per km², as in Madrid); pocket parks,
   squares with market awnings, orchards and allotments; each attraction's landmark; and every
   tower as a 2.5D extrusion with stepped terraces, a roof (planted, solar, white or tile) and
   a shadow. Tower layouts are cached per 16 x 16-cell chunk and fills are batched per style.
   The land, floor area and counts are the engine's; the terraces, trees and awnings are an
   illustration of that land use, placed by rule.

The growth engine (`src/growth.js`) runs in a Web Worker and handles grids up to about
2,000 x 2,000 cells (4 million).

## The numbers

Every number the page shows comes from the engine's statistics or from the data modules
(`src/presets.js`, `src/data/*.js`); none is typed into the markup.

| | 4,500 sq ft per person | 1,500 sq ft per person | 6,500 sq ft per household |
|---|---|---|---|
| People | 341.8 million | 341.8 million | 341.8 million (137.1 million households) |
| Floor area | 1.54 trillion sq ft | 513 billion sq ft | 891 billion sq ft |
| Towers at 30 floors avg. | about 2.1 million | about 680,000 | about 1.2 million |

- **Population:** 341.8 million, the US Census Bureau's estimate for July 1, 2025.
- **Households:** 137.1 million in 2026 (2.49 people each), from the Census Bureau's
  [Historical Households Tables](https://www.census.gov/data/tables/time-series/demo/families/households.html),
  Table HH-1 (Current Population Survey, 2026 Annual Social and Economic Supplement). The
  figure was read from the [FRED series TTLHH](https://fred.stlouisfed.org/series/TTLHH), which
  republishes that table, and is consistent with the Bureau's
  [release of November 17, 2026](https://www.census.gov/newsroom/press-releases/2026/new-estimates-on-families-and-living-arrangements.html)
  (40.5 million one-person households, 30% of all households).
- **Towers:** every building has a 25,000 sq ft floor plate (2,322.6 m²) and sits on
  100,000 sq ft of land including the space around it (9,290 m², about 2.3 acres).
- **Average height:** 30 floors by default, adjustable from 15 to 150.
- **Parks, street trees, access to green:** Madrid's municipal figures, with sources and
  caveats in `src/data/madrid.js`. The "homes within a 200 m walk of a park" figure is an
  estimate by the engine and is labelled as one.

Towers = floor area / (average floors x 25,000 sq ft); city land = (tower land + recreation
land) / (1 - park share).

## Data sources and attribution

- **Elevation:** [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen /
  Tilezen, Terrarium encoding), which combine SRTM, GMTED, ETOPO1, NED, EU-DEM, ArcticDEM and
  others. See the [full source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- **Satellite imagery:** Esri World Imagery (Esri, Maxar, Earthstar Geographics, and the GIS
  User Community).
- **Dark map:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors,
  © [CARTO](https://carto.com/attributions).
- **Topographic map:** © OpenStreetMap contributors, SRTM; style ©
  [OpenTopoMap](https://opentopomap.org) (CC-BY-SA).
- **Map library:** [Leaflet](https://leafletjs.com) 1.9.4 from cdnjs. Fonts: Fraunces and
  Inter Tight from Google Fonts.

The attributions are shown in the map's corner and in the panel footer. If you fork this for
heavy traffic, check each tile provider's usage policy (the Esri and CARTO basemaps have terms
for high-volume use).

## Run it locally

It is a static site. Any static file server works; ES modules need `http://`, not `file://`.

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

**Offline / synthetic mode:** open `http://localhost:8000/?synthetic=1`. The app then uses
procedurally generated terrain (coast, bay, river, mountains, a lake and two islands) centered
on each pin, and a shaded-relief background instead of remote tiles. Everything else works the
same. Leaflet and the fonts still come from their CDNs; for a fully offline page see
`tests/local.html` below.

**Shareable links:** the URL hash holds the pins and scenario, e.g.
`#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=30`
(`p` = `lat,lon,share,name` per pin; `s` sq ft per person, or `hh` for the per-household
scenario; `f` average floors; optional `pop`, `k` park %, `wp` water pull, `vp` view pull,
`t=night` for the night look). Opening such a link grows the city.

## Tests

```sh
node tests/terrain.test.mjs   # terrain decoding, georeferencing, derived fields, sea vs basins, mocked tile loader
node tests/growth.test.mjs    # demand met within 0.5%, no water / steep cells, roads, merging, skyline shape, timing
node tests/ui.spec.mjs        # Playwright, synthetic mode, 1280x800 + 390x844 + 360x740; screenshots to tests/out/
node tests/shots.mjs          # a screenshot tour for visual review (DOCS=1 rewrites docs/*.jpg)
```

The terrain and growth tests need only Node 20+. The UI test needs Playwright with Chromium,
plus a local copy of Leaflet and the fonts (the sandbox the tests were written for had no
internet):

```sh
cd tests/vendor && npm install && cd ../..
npx playwright install chromium   # if Playwright is not installed yet
node tests/ui.spec.mjs            # QUICK=1 skips the preset runs; serves on port 8091 (PORT=...)
```

`tests/make-local.mjs` writes `tests/local.html`, a copy of `index.html` wired to those local
files; the UI test runs it on every start.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/` after a minute.

All paths in the site are relative (`src/app.js`, the worker via `import.meta.url`, the
`?synthetic=1` link), so it works from a sub-path like that without changes. `.nojekyll`
tells Pages to serve the files as they are. Any other static host (Netlify, Vercel,
Cloudflare Pages, S3) works the same way.

## Limitations

- **Not a plan.** No farms, water supply, ports, airports, power, transit or jobs. Every
  building is a residential tower with the same plate, and the streets are the growth tree,
  not traffic engineering.
- **The close-up is an illustration.** Terraces, roofs, trees, canals, orchards, squares and
  attraction landmarks are drawn by rule from the land use in each cell. Their totals are not
  measured (only street trees follow a stated density), and the detail view bends the street
  fabric gently so lanes curve, so a building can sit a few tens of meters from the cell the
  inspector reports.
- **Resolution.** Terrain is sampled at 75 to 300 m per cell (about 250 m at full US scale),
  and the grid is capped at 100 tiles and about 4 million cells. Fine coastline detail, small
  rivers and narrow ridges can be lost; the street and tower layout inside a cell is a
  deterministic, plausible arrangement, not a real survey.
- **Sea level.** Land below 0 m that connects to the ocean at this resolution counts as sea,
  so polders such as much of the Netherlands are treated as water. Enclosed basins smaller
  than 2% of the map are land.
- **Real tiles are not tested offline.** The tests run on synthetic terrain and on a mocked
  tile loader. The live path depends on the tile hosts being reachable and serving CORS
  headers. If elevation tiles fail, those areas are off limits (and generation stops with a
  message if more than half fail). If satellite tiles fail, the app switches to the dark map and the night look.
- **Merging is per map.** Pins only merge if they are close enough to share one terrain grid
  (within about 1.8 city radii); otherwise they become separate cities even if their edges
  would have touched.
- **Performance.** The 2.5D view draws tens of thousands of towers on a 2D canvas (a full
  redraw at zoom 14 takes roughly 60 to 80 ms in headless Chromium on two shared cores); on slow
  phones zooming at 13 to 14 can stutter. Huge grids need a few hundred MB of memory.
- **Synthetic mode** builds its terrain on the main thread, so the page pauses for a second
  or two before growing.
