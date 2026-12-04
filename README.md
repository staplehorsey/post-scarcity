# Post Scarcity Sim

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

More: [street level](docs/street-level.jpg), [one building's card](docs/building-card.jpg), [downtown at zoom 15](docs/downtown-z15.jpg), [waterfront at zoom 14](docs/waterfront-z14.jpg),
[hot-spring baths](docs/attraction-hot-springs.jpg), [the night overview](docs/night-overview.jpg),
[a phone](docs/mobile-waterfront.jpg), [three pins, three cities](docs/split-three-pins.jpg).
The screenshots use the offline synthetic terrain (see below). On the live site the city sits
on a shaded relief map drawn from real elevation data: terrain and water only, with no
imagery, place names or existing cities.

## What is in it

- **A relief map of the bare Earth.** The base map is drawn by the page itself from elevation
  tiles: land tinted by height and shaded by one low sun, sea from bathymetry, lakes from flat
  water surfaces. No satellite imagery, no roads, no place names.
- **Two looks.** A daylight view (the default): limestone, timber and white towers that step
  back into planted terraces, green and solar roofs, sky bridges, tree-lined lanes, pocket
  parks, orchards and allotments at the edges, canals near the shore, soft shadows from one
  low sun. And a night view of the same garden city by moonlight: the same roofs, terraces
  and trees in cool blue-greens, warm light in a minority of windows, lantern-lit lanes, and
  dark skies. Day is always the default; only the toggle in the panel header (or `t=night` in
  a link) changes the look.
- **A gentle skyline by default.** The tallest blocks average about twice the city's mean
  height (60 floors at a mean of 30) and most homes are in 8 to 40 floor buildings; "varied"
  and "dramatic" (supertall cores) are under Advanced. The floor area and the land are the
  same either way. Buildings keep visible ground between them: the gap to the next building is
  at least 0.3 x its height (never under 14 m, at most 45% of its slot), so tall towers are
  drawn slender, and every block keeps at least one open court, square or pocket park.
- **One continuous zoom, down to single buildings.** From orbit the city is a warm weave with
  a crisp edge, boulevards and parks graded by size. Buildings appear as tiny massing from
  about zoom 11, the close-up fades in at 13.5, and at street level (zoom 17 to 19) there are
  doorsteps, benches, people, bicycles and delivery robots. Hover outlines a building; a click
  opens that building's own card: form, floors, height, households and people, ground floor,
  and its neighborhood. "Walk around" flies down to street level.
- **An organic street fabric.** Boulevards and avenues follow the paths the city took as it
  grew. Between them the lanes are a web of irregular blocks: they curve, branch, meet at
  small squares and vary in spacing, and every building stands inside a block, off the lanes.
- **Parks you can change.** No central park. A share of the land (14% by default, 5 to 40%)
  is split into pocket gardens, neighborhood, district, large urban and forest parks, plus
  stream greenways and waterfront promenades. The share, the mix of sizes (four named mixes,
  or your own under Advanced) and the seed are live controls: change one and the city
  regrows. The defaults are measured from Madrid (see the data notes).
- **Grand recreation.** Fourteen kinds of large public recreation that hardly any city can
  afford today (open-range safari parks, botanical gardens under glass, surf lagoons, hot-spring
  baths, an underground ski resort and more), each sized from real places. Glyph markers in
  four colour families are thinned by zoom; each opens a card with the footprint, the real
  references and why it does not exist now; a legend filters them by kind. The underground ski
  resort opens a full-screen explorer.
- **Scenarios.** The default is 6,500 sq ft per household (4,500 private + 2,000 shared, the
  budget of the [reference homes](homes.html)) plus 21% for lifts, stairs and structure. The
  alternatives are 4,500 or 1,500 sq ft of gross floor area per person, or your own figure.
- **Land against height.** Towers average 30 floors by default; the stats card shows how much
  land the same floor area needs at 15, 30, 60 and 120 floors.
- **"About the size of".** The total, and each pin's own city, is compared with the nearest of
  68 reference areas (states, large cities, a few countries).
- **City search.** Type a city into the box at the top of "Where it grows" (or on the opening
  card) and pick a suggestion to fly there and drop a pin named after it. The matching is done
  in the page, with no geocoding service: about 9,700 places (the 10,000 most populous, every US
  place of 50,000 people or more, and national capitals) in `src/data/cities.js`, fetched the
  first time the box is used. It forgives typos, missing accents and missing spaces ("sanfransisco",
  "sao paolo", "munchen", "new yrok"), takes a state or country after the name ("portland, me"),
  and accepts pasted coordinates ("37.77, -122.42"). The opening card's default is San Francisco.
  City names appear only in the search box and as the pin's name; the map itself stays unlabelled.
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
7. **Roads.** The growth tree gives the arterial network. Links that carry the most growth
   become boulevards, then avenues, then streets, smoothed into curves. Districts and parks
   get generated names.
8. **Blocks and buildings.** The local fabric is not the growth tree (its eight directions
   drew long ruled parallels). Block seeds sit on a jittered lattice about 190 m apart; each
   block is the Voronoi cell of its seed; lanes run along the cell edges, some edges are only
   footpaths, some are left open, and some junctions widen into squares. A two-scale warp
   bends the whole fabric, arterials included. Each block packs its buildings on a small grid
   aligned with its longest side, set back from the lanes and off the arterials; spare slots
   become pocket parks, courts, orchards and squares. A block's buildings hold exactly the
   floor area the engine counts on that land (heights are scaled to it in whole floors), so
   people summed over buildings match the engine's people. Every building has a stable id
   (block x, block y, slot) and its attributes come from the same cached record the picture
   is drawn from.
9. **Rendering.** One canvas, one continuous zoom. From orbit: a raster of roof and garden at
   grid resolution, drawn with smoothing (and from a pre-smoothed copy when a cell is smaller
   than a pixel), the city's edge with a soft shadow, roads with widths in screen pixels,
   district names thinned by zoom, and attraction markers thinned by zoom.
   From zoom 11.25: tiny massing. From 13.5, fading in over half a zoom level: land with a crisp,
   rounded edge; canals; lanes with their street trees (700 per km²); pocket parks, squares
   with market awnings, orchards and allotments; each attraction's landmark; and every tower
   as a 2.5D extrusion with stepped terraces, a roof (planted, solar, white or tile) and a
   shadow. From 16.5: doorsteps, benches, people, bicycles, robots. Layouts are cached per
   chunk of blocks and fills are batched per style. The land, floor area and counts are the
   engine's; the terraces, trees, awnings and people are an illustration placed by rule.
10. **The base map** (`src/relief.js`) is a Leaflet grid layer that shades Terrarium tiles on a
   canvas: tiles up to zoom 11 are fetched, decoded and cached; closer zooms resample them
   with a smooth kernel, so the coastline follows the zero contour instead of source pixels.

The growth engine (`src/growth.js`) runs in a Web Worker and handles grids up to about
2,000 x 2,000 cells (4 million).

## The numbers

Every number the page shows comes from the engine's statistics or from the data modules
(`src/presets.js`, `src/data/*.js`); none is typed into the markup.

| | 6,500 sq ft per household (default) | 4,500 sq ft per person | 1,500 sq ft per person |
|---|---|---|---|
| People | 341.8 million (137.1 million households) | 341.8 million | 341.8 million |
| Gross floor area | 1.08 trillion sq ft (891 billion × 1.21) | 1.54 trillion sq ft | 513 billion sq ft |
| Towers at 30 floors avg. | about 1.44 million | about 2.05 million | about 680,000 |
| City land at 14% parks | about 16,200 km² | about 22,800 km² | about 7,900 km² |

- **Population:** 341.8 million, the US Census Bureau's estimate for July 1, 2025.
- **Households:** 137.1 million in 2026 (2.49 people each), from the Census Bureau's
  [Historical Households Tables](https://www.census.gov/data/tables/time-series/demo/families/households.html),
  Table HH-1 (Current Population Survey, 2026 Annual Social and Economic Supplement). The
  figure was read from the [FRED series TTLHH](https://fred.stlouisfed.org/series/TTLHH), which
  republishes that table, and is consistent with the Bureau's
  [release of November 17, 2026](https://www.census.gov/newsroom/press-releases/2026/new-estimates-on-families-and-living-arrangements.html)
  (40.5 million one-person households, 30% of all households).
- **Allowance for lifts, stairs and structure:** the per-household budget is private plus
  shared space. Real buildings need about 21% more enclosed floor area (net to gross about
  0.82), an estimate from the reference homes audit (`docs/homes/audit-numbers.md`). The
  household scenario multiplies by 1.21 (adjustable, 1.0 to 1.5); the per-person figures are
  gross floor area already.
- **Towers:** every building has a 25,000 sq ft floor plate (2,322.6 m²) and by default sits on
  100,000 sq ft of land including the space around it (9,290 m², about 2.3 acres).
- **Average height:** 30 floors by default, adjustable from 15 to 150.
- **Parks, street trees, access to green:** Madrid's municipal figures, with sources and
  caveats in `src/data/madrid.js`. The interface shows them as targets without naming the
  city, and credits it in the sources list of "About the numbers". The "homes within a 200 m
  walk of a park" figure is an estimate by the engine and is labelled as one.
- **Reference areas:** the 50 states and DC by total area, from the US Census Bureau's
  [State Area Measurements](https://www.census.gov/geographies/reference-files/2010/geo/state-area.html)
  (2010 Census); ten large US cities by land area (Census 2020 Gazetteer Files, read from
  Wikipedia's list of US cities by population); seven countries (UN Statistics Division, read
  from Wikipedia's list of countries by area). See `src/data/regions.js`. The nearest
  reference by ratio is used, and a fraction or multiple is only named when the ratio is
  within about 12% of it (`src/compare.js`, `tests/compare.test.mjs`).

Towers = floor area / (average floors x 25,000 sq ft); city land = (tower land + recreation
land) / (1 - park share). By hand, for the default: 137.1 M x 6,500 x 1.21 = 1,078.3 billion
sq ft; / (30 x 25,000) = 1,437,720 towers; x 9,290.3 m² = 13,357 km²; + 557 km² of recreation;
/ 0.86 = 16,180 km².

## What is procedural, what is a parameter, what is data

Nothing about the city is drawn by hand or typed into drawing code. Three kinds of thing shape
it, and `src/config.js` gathers the second and third in one documented object that the engine,
the renderer and the interface all read.

**Procedural** (computed for each city from the terrain, the pins and the seed): the city's
outline, which pin owns which land, parks of every size and where they sit, stream greenways
and promenades, attraction sites and footprints, the skyline, the road network, district and
park names, the block fabric, every building's place, form, height, material and roof, trees,
canals, squares, street life. Change the seed and all of it changes; the totals do not.

**Parameters** (choices; "ui" means there is a control for it):

| Parameter | Default | Where |
|---|---|---|
| Scenario (floor area budget) | 6,500 sq ft per household | ui, chips |
| Population | 341.8 million | ui |
| Allowance for lifts, stairs, structure | 1.21 (est.) | ui, Advanced |
| Average tower height | 30 floors (15 to 150) | ui |
| Skyline (gentle / varied / dramatic) | gentle: tallest cell 2 x the average | ui, Advanced, live |
| Gap between buildings | 0.3 x height, 14 m min, 45% of the slot max | config |
| Tower height limits | 4 to 220 floors | config |
| Floor plate | 25,000 sq ft | config (the brief) |
| Land per tower | 100,000 sq ft (60,000 to 200,000) | ui, Advanced |
| Storey height (drawing) | 3.3 m | config |
| Park share of land | 14% (5 to 40%) | ui, live |
| Park mix (shares by size class, linear share) | reference mix | ui, live; sliders under Advanced |
| Seed | 1 | ui, live, with Reroll |
| Attraction density | reference (none / reference / double) | ui, Advanced |
| First attraction of a kind | at a third of the people one serves | config |
| Pull toward water, toward views | 1.0, 0.7 | ui, Growth personality |
| Sea-view pull, flatness, noise | 0.8, 0.5, 0.35 | config |
| Steepest and highest buildable ground | 35% slope, 3,200 m | config |
| Longest bridge | 3 grid cells | config |
| Pins merge within | 1.8 city radii | config |
| Walking detour factor (green access) | 1.3 | config |
| Block pitch, jitter, lane width, footpath and open-edge shares, square share | 190 m, 0.4, 9 m, 22%, 8%, 20% | config |
| Road widths (boulevard, avenue, street) | 46, 26, 14 m | config |
| Fabric warp | 1.25 and 0.62 cells | config |
| Sun direction, shadow length, roof lift | (0.86, 0.5), 0.36, 0.3 | config |
| Zoom levels (massing, close-up, fade, pick, street, max) | 11.25, 13.5, 0.5, 14, 17.5, 19 | config |
| Marker thinning from orbit | grounds of 500 ha or more | config |
| Relief map: deepest tiles, cache, exaggeration | zoom 11, 72 tiles, 3 | config |
| Building types (forms, floors range, footprint, site, plans) | 4 procedural forms | config `buildings.types` |

**Data** (measured or cited, in data modules with their sources): population and households
(`src/presets.js`, Census Bureau); park share, the five size classes with counts, typical
sizes and shares, street trees per km², the 200 m access figure (`src/data/madrid.js`); the
attraction catalog with counts, footprints, placement and references
(`src/data/attractions.js`); the ski mountain (`src/data/breckenridge.js`); reference areas
(`src/data/regions.js`); elevation (AWS Terrain Tiles).

Still fixed in code, and listed here so they are not mistaken for data: the palettes of the
two looks, the glyphs, the name syllables for districts and parks, the tree and roof drawing
rules, the skyline's shape parameters inside the engine (peak widths, cluster counts) and the
size bins within the two smallest park classes.

## Roadmap: settlement patterns

The long-term aim is a simulator of ways to live, where a population can be split between
patterns: a garden city here, rural communities there. The groundwork is in place:

- Every pin has a `pattern` (today only `garden-city`). It is kept in app state, in the link
  (`pt=garden-city;garden-city`, written only when a pin differs from the default), in the
  generation pipeline, and in the stats. Pins of different patterns never merge into one grid.
- A pattern is a module with a small interface (`src/patterns.js`):

  | Member | Purpose |
  |---|---|
  | `id`, `label`, `blurb` | identity |
  | `estimate(scn)` | land and terrain-fetch radius for a share of the population |
  | `engine` | the worker module that takes `{ grid, sources, params }` and posts progress and a result |
  | `params(scn, ui)` | the engine's parameters from the scenario and the controls |
  | `summarize(result)` | totals for the stats card (people, land, parks, towers, ...) |
  | `createView(map, opts)` | the map layers: `add()`, `remove()`, `setTheme()`, `setOpacity()`, `bounds`, `attractions` |

  `generate()` in `src/app.js` runs each cluster through its pattern in that order:
  estimate land, fetch terrain, generate, summarize, add layers.

**First candidate: 5-acre homesteads.** One household on 5 acres, dotted across open country
with shared village centers. The headline arithmetic, from the data: 137.1 million households
x 5 acres = 685.5 million acres = 2,774,000 km² = 1,071,000 sq mi. That is about 11 times
Wyoming (97,813 sq mi, Census), about 28% of the whole United States (3,796,742 sq mi), or
about the size of Argentina, against about 16,200 km² (the size of Connecticut and a bit) for
the same households in the garden city. A homestead pattern would need its own `estimate`
(households x lot size, plus roads and commons), an engine that scatters lots over buildable
land at low density instead of flood-filling, and a view that draws lots, tracks and village
greens. `tests/compare.test.mjs` checks the arithmetic.

## Data sources and attribution

- **Elevation:** [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen /
  Tilezen, Terrarium encoding), which combine SRTM, GMTED, ETOPO1, NED, EU-DEM, ArcticDEM and
  others. See the [full source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- **Reference areas:** US Census Bureau (states, cities), UN Statistics Division (countries);
  see "The numbers".
- **City names and locations:** [GeoNames](https://www.geonames.org/),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `src/data/cities.js` is built by
  `tests/tools/build-cities.mjs` from two npm packages of GeoNames data: `@gadicc/geonames-cities`
  1.0.1 (CC-BY-4.0; GeoNames cities15000 and admin1 codes of 10 November 2026: names, regions,
  coordinates, ranking) and `all-the-cities` 3.1.0 (MIT package of GeoNames cities1000, about
  2019; used only for approximate populations and to mark capitals). The data is modified: a
  subset of places and columns, coordinates to 3 decimals, populations rounded. A short list of
  other names people type ("NYC", "Munchen", "Bombay") is kept in the build script. The credit
  is shown in the panel footer and under Sources in "About the numbers".
- **Map library:** [Leaflet](https://leafletjs.com) 1.9.4 from cdnjs. Fonts: Fraunces and
  Inter Tight from Google Fonts.

No satellite imagery and no third-party base maps are used.

The elevation credit is shown in the map's corner and in the panel footer. The base map
requests elevation tiles as you pan (cached in memory, never deeper than zoom 11); if you fork
this for heavy traffic, check the AWS Open Data terms.

## Run it locally

It is a static site. Any static file server works; ES modules need `http://`, not `file://`.

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

**Offline / synthetic mode:** open `http://localhost:8000/?synthetic=1`. The app then uses
procedurally generated terrain (coast, bay, river, mountains, a lake and two islands) centered
on each pin, with the same shaded relief drawn from it and no remote tiles at all. Everything
else works the same. Leaflet and the fonts still come from their CDNs; for a fully offline page see
`tests/local.html` below.

**Shareable links:** the URL hash holds the pins and scenario, e.g.
`#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=30`
(`p` = `lat,lon,share,name` per pin; `s` sq ft per person, or `hh` for the per-household
scenario, which is also the default when `s` is absent; `f` average floors; optional `pop`,
`k` park %, `m` park mix (`small`, `grand`, `greenway`, or `c:` and six weights), `sd` seed,
`ad` attraction density, `lt` land per tower in sq ft, `ca` the allowance, `pt` pattern per
pin, `wp` water pull, `vp` view pull, `t=night` for the night look). Opening such a link grows
the city.

## Tests

```sh
node tests/terrain.test.mjs   # terrain decoding, georeferencing, derived fields, sea vs basins, mocked tile loader
node tests/growth.test.mjs    # demand met within 0.5%, no water / steep cells, roads, merging, skyline shape, timing,
                              # park share / mix / seed / density / spacing, the full catalog on a coarse grid
node tests/compare.test.mjs   # reference areas, "about the size of" phrasing, config, hand arithmetic, patterns
node tests/ui.spec.mjs        # Playwright: synthetic mode at 1280x800 + 390x844, the real ski explorer at three
                              # sizes, the relief map on mocked tiles, live controls, presets; screenshots to tests/out/
                              # ONLY=desktop|mobile|ski|relief|live|preset runs one part
node tests/search.test.mjs    # city search: the gazetteer, ranking, accents, typos, coordinates, speed per keystroke
node tests/search.spec.mjs    # Playwright (port 8211): the search box by keyboard and touch at 1280x800 + 390x844,
                              # pasted coordinates, the pin limit, the San Francisco default; ONLY=desktop|mobile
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

## Releases and caching

There is no build step, so a browser could mix a new page with cached modules of an older
release. To prevent that, `index.html` carries one version string, `BUILD` (shown at the foot
of "About the numbers"). **Bump it with every release.** The loader in `index.html` appends
`?v=BUILD` to the stylesheet and the entry module and writes an import map that adds it to
every module the page imports (the list of modules is in the loader; add new modules there).
Module workers cannot use import maps, so the worker is started from a versioned URL and, once
per build and browser, the page re-fetches the worker's modules past the HTTP cache
(`src/version.js`). The page itself asks not to be cached. `tests/ui.spec.mjs` (part `build`)
checks that changing `BUILD` changes every URL. Not covered: `src/ski.css` (loaded by the ski
explorer itself) and the files of `homes.html`.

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
- **The close-up is an illustration.** Terraces, roofs, trees, canals, orchards, squares,
  street life and attraction landmarks are drawn by rule from the land use. Their totals are
  not measured (only street trees follow a stated density). Buildings are counted: a block's
  buildings hold the engine's floor area for that land, but a block straddles map cells, so a
  single cell's buildings need not add up to that cell's figure; over a few dozen cells they
  agree within 2% (tested). The drawn outline of a building varies in size; its card counts the
  25,000 sq ft plate.
- **Zoom transitions.** The overview-to-close-up change is a cross-fade and massing fades in,
  but inside the close-up some details still switch on at a zoom level (terraces at 14, street
  trees at 14 and 15, street life at 16.5). At zooms 18 and 19 the facades are a repeating
  window texture; balconies and entrances are not modelled per building.
- **The base map's lakes** are flat patches of the elevation model, found per tile, so a lake
  can differ slightly from the water the city engine found; over the city's own grid the
  engine's water is drawn on top. A graticule and natural labels were left out: the map has no
  labels at all.
- **Resolution.** Terrain is sampled at 75 to 500 m per cell (about 250 m at full US scale, about
  490 m when two pins at full scale share a wider map; small recreation grounds are then rounded
  to whole cells),
  and the grid is capped at 100 tiles and about 4 million cells. Fine coastline detail, small
  rivers and narrow ridges can be lost; the street and tower layout inside a cell is a
  deterministic, plausible arrangement, not a real survey.
- **Sea level.** Land below 0 m that connects to the ocean at this resolution counts as sea,
  so polders such as much of the Netherlands are treated as water. Enclosed basins smaller
  than 2% of the map are land.
- **Real tiles are not tested offline.** The tests run on synthetic terrain and on a mocked
  tile loader. The live path depends on the tile hosts being reachable and serving CORS
  headers; the UI test exercises it against mocked tiles. If elevation tiles fail, those areas
  are off limits (and generation stops with a message if more than half fail), and the base map
  stays open-water blue with a spoken notice.
- **Merging is per map.** Pins only merge if they are close enough to share one terrain grid
  (within about 1.8 city radii); otherwise they become separate cities even if their edges
  would have touched.
- **Performance.** The 2.5D view draws tens of thousands of towers on a 2D canvas (a full
  redraw at zoom 14 takes roughly 60 to 90 ms in headless Chromium on two shared cores, more
  when the machine is busy). The close-up starts at zoom 13.5 so that the heaviest frame holds
  about 30,000 small buildings, not 57,000.
  On slow phones zooming at 13 to 14 can stutter. Huge grids need a few hundred MB of memory.
- **Synthetic mode** builds its terrain on the main thread, so the page pauses for a second
  or two before growing.
