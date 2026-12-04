# Megacity

Drop a pin anywhere on Earth and grow one city big enough for everyone in the United States.
The city is procedural and organic, not a grid. It reaches for the coast, the lakes and the
views of nearby mountains, steps around cliffs and high ground, and grows streets the way old
cities did: along the paths people actually took. Drop several pins and watch the population
split between them, or spill into one another and merge.

It is a picture of scale, not a plan: what 341.8 million people look like in towers, on real
terrain, at a density people might actually want.

![Overview of a single-pin city on the coast at night](docs/overview.jpg)

| Downtown, zoom 15 | Waterfront, zoom 14 |
|---|---|
| ![Glass supertalls downtown](docs/downtown-z15.jpg) | ![Towers, promenade and park on the shore](docs/waterfront-z14.jpg) |
| **Two pins that merge** | **Three pins, three cities** |
| ![Two cities grown together into one](docs/merge-two-pins.jpg) | ![Population split across three separate cities](docs/split-three-pins.jpg) |

More: [downtown at zoom 16](docs/downtown-z16.jpg), [a low-rise village at zoom 16](docs/village-z16.jpg).
The screenshots use the offline synthetic terrain (see below). On the live site the city sits
on real elevation data over satellite imagery.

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
4. **Parks.** About 18% of the land (adjustable): a central park near each downtown, a
   waterfront promenade, green fingers along stream valleys and steep hillsides, and organic
   blobs of parkland.
5. **Heights.** A skyline, not a dome: one or two narrow supertall peaks per downtown (think
   Midtown and Lower Manhattan), more supertall nodes in big cities, mid-rise shoulders around
   them, secondary high-rise town centers, and low-rise village pockets. The heights are then
   scaled so the total floor area matches the demand exactly, with towers between 4 and 220
   floors. Each cell also carries a height spread, so towers inside it vary around the cell's
   mean, with the mean preserved.
6. **Roads.** The growth tree is the street network. Links that carry the most growth become
   boulevards, then avenues, then streets, smoothed into curves. That is why they follow
   valleys and coastlines and fan out from old centers like a river delta. Districts get
   generated names.
7. **Rendering.** Zoomed out, the city is a glowing night-lights raster with the road network
   on top. From zoom 13 a canvas layer draws every tower in view as a 2.5D extrusion: slender
   towers on podiums, square towers and mid-rise slabs, lit windows, shadows, plazas and
   pocket greens, the lanes between blocks, trees in parks and city light on the water.
   Colors are graded by height so tall clusters stand out. Tower layouts are cached per
   16 × 16-cell chunk and fills are batched per style.

The growth engine (`src/growth.js`) runs in a Web Worker and handles grids up to about
2,000 × 2,000 cells (4 million) in one to two seconds on a laptop.

## The numbers

| | 4,500 sq ft per person | 1,500 sq ft per person |
|---|---|---|
| People | 341.8 million | 341.8 million |
| Floor area | 1.54 trillion sq ft | 513 billion sq ft |
| Towers at 60 floors avg. | about 1.03 million | about 342,000 |
| Tower land | about 9,500 km² | about 3,200 km² |
| City land incl. 18% parks | about 11,600 km² (4,485 sq mi) | about 3,900 km² (1,495 sq mi) |
| About the size of | a little smaller than Connecticut | about Rhode Island |

- **Population:** 341.8 million, the US Census Bureau's estimate for July 1, 2025.
- **Floor area per person:** 4,500 sq ft (scenario A) or 1,500 sq ft (scenario B, a generous
  house share), or your own figure.
- **Towers:** every building has a 25,000 sq ft floor plate (2,322.6 m²) and sits on
  100,000 sq ft of land including the space around it (9,290 m², about 2.3 acres).
- **Average height:** 60 floors by default, adjustable from 15 to 150.

Towers = floor area / (average floors × 25,000 sq ft); land = towers × 2.3 acres, plus parks.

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
`#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=60`
(`p` = `lat,lon,share,name` per pin; `s` sq ft per person; `f` average floors; optional
`pop`, `k` park %, `wp` water pull, `vp` view pull). Opening such a link grows the city.

## Tests

```sh
node tests/terrain.test.mjs   # terrain decoding, georeferencing, derived fields, sea vs basins, mocked tile loader
node tests/growth.test.mjs    # demand met within 0.5%, no water / steep cells, roads, merging, skyline shape, timing
node tests/ui.spec.mjs        # Playwright, synthetic mode, desktop + mobile; screenshots to tests/out/
```

The terrain and growth tests need only Node 20+. The UI test needs Playwright with Chromium,
plus a local copy of Leaflet and the fonts (the sandbox the tests were written for had no
internet):

```sh
cd tests/vendor && npm install && cd ../..
npx playwright install chromium   # if Playwright is not installed yet
node tests/ui.spec.mjs            # QUICK=1 skips the preset runs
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
  message if more than half fail). If satellite tiles fail, the app switches to the dark map.
- **Merging is per map.** Pins only merge if they are close enough to share one terrain grid
  (within about 1.8 city radii); otherwise they become separate cities even if their edges
  would have touched.
- **Performance.** The 2.5D view draws tens of thousands of towers on a 2D canvas; on slow
  phones zooming at 13 to 14 can stutter. Huge grids need a few hundred MB of memory.
- **Synthetic mode** builds its terrain on the main thread, so the page pauses for a second
  or two before growing.
