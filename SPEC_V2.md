# Megacity Sim v2 — Madrid parks, solarpunk, grand recreation

Adds to SPEC.md (still the base contract). User's ask, paraphrased: instead of one central park, copy the park density of a city like Madrid; make it look solarpunk — a nicer place people can see themselves living, not a hive; add a smattering of large recreation that can hardly exist now (zoos, theme parks, underground ski resorts). Numbers accurate, aesthetic immaculate.

Research inputs (read them; do not edit): `src/data/madrid.js` + `docs/research/madrid-parks.md`, `src/data/attractions.js` + `docs/research/attractions.md`, and (arriving later) `src/data/breckenridge.js`.

## Ownership

| Files | Owner |
|---|---|
| `src/growth.js`, `src/worker.js`, `tests/growth.test.mjs`, `tests/growth_preview.mjs` | growth agent |
| `src/render.js`, `src/app.js`, `src/style.css`, `index.html`, `src/presets.js`, `tests/ui.spec.mjs` | render/UI agent |
| `src/ski.js`, `src/ski.css`, `tests/breck.test.mjs` | ski-explorer agent (later) |
| `homes.html`, `src/homes/**` | homes track — nobody here touches these |

## Growth changes

1. **Remove the giant central park.** Parks follow `MADRID.targets`: default `parkFraction` 0.14 of city land, split by class as in `MADRID.classes` (pocket, neighborhood, district, urban, metropolitan), with the class counts per km² and spacings from the data. Roughly one metropolitan (Casa de Campo scale, ~1,000+ ha) park per ~400 km², urban parks (~84 ha) ~6.8 km apart, district (~18 ha) ~2.5 km apart. Keep waterfront promenades and stream greenways (they count toward the park budget; Madrid Río is the model for river parks). Shapes organic, placed where terrain suggests (valleys, hilltops, waterfront), blue-noise spaced so every home is near green.
2. **Sub-cell parks.** Grid cells are ~60–250 m, bigger than pocket (0.16 ha) and most neighborhood (1.6 ha) parks. Represent these as a per-cell green fraction: new `greenFrac: Uint8Array` (0–255 → 0–1 share of an urban cell given to pocket/neighborhood parks and squares). Tower land in a cell = cell area × (1 − greenFrac) . Land accounting must stay exact: stats report park area by class including sub-cell green, and demand is still met within 0.5%.
3. **New outputs** (additions; rename nothing): `parkClass: Uint8Array` (0 none, 1 pocket-dominant n/a, 2 neighborhood, 3 district, 4 urban, 5 metropolitan, 6 greenway, 7 promenade) for kind=park cells; `greenFrac`; `attrId: Int16Array` (−1 or index into `attractions`); `kind` gains 5 = attraction land; `attractions: [{ idx, type /* ATTRACTIONS id */, name /* generated, pleasant */, gx, gy, areaHa, cells, source, underground }]`; `stats.total.parksByClass: [{id, count, areaKm2}]`, `stats.total.greenAccess200m` (share of homes within 200 m of ≥0.1 ha green — estimate from greenFrac and park adjacency; document the method), `stats.total.attractionKm2`, `stats.total.streetTreesEst` (700 per km² of urban land per MADRID.targets).
4. **Attractions.** Place each catalog type per its `simCount`, `footprintHa`, `placement` weights and `minSpacingKm`, scaled when a cluster/pin holds only part of the population (count ∝ people, at least the larger types once per city above some size; document the rule). Attraction land is claimed, holds no homes, and is extra to the park budget. `underground: true` types claim only their surface portal footprint. Organic footprints (not circles or squares). Boulevards should reach each one.
5. `estimateDemand` must account for park fraction + attraction land so terrain fetch radius is right. Add support for a household scenario: `params.floorM2Total` may be passed directly (UI computes it), with `people` reported from `params.population`.
6. Performance target unchanged (US scale < 8 s; currently ~1.1 s).

## Render / UI changes

1. **Solarpunk daylight look as the default**, night glow kept as a toggle. Overview: the city should read as a garden city from orbit — warm stone, timber and white towers threaded with a lot of green, water kept bright, parks legible by class, attractions as small tasteful glyph markers (inline SVG, from `ATTRACTIONS[].glyph`) with labels at mid zoom. Detail (zoom ≥ 13): terraced towers with planted setbacks and green roofs, PV canopies, sky bridges between some neighbors, street trees along the lanes (density from `streetTreesEst`), pocket parks and squares drawn from `greenFrac`, canals or rills where streets meet water, people-scale texture at the highest zoom (paths, courts, market awnings). Variation in tower form and height within a block; nothing that reads as a uniform carpet. Keep redraws fast (zoom 14 full redraw ≲ 80 ms headless).
2. **Attractions UI.** Hover/click a marker → card with name, type, footprint (ha and acres), the real references from the catalog with areas, the `blurb`, the `whyNotNow` note, and the US-today count. A legend/filter list of attraction types with counts. For `underground-ski`, the card has an "Open the mountain" button: `import('./ski.js')` and call `openSki({ attraction, container })` if the module exists; fail quietly to the plain card if not.
3. **Scenario.** Add a third chip: "6,500 sq ft per household" (4,500 private + 2,000 shared, the Reference Homes budget; link to `homes.html`). Floor area = households × 6,500 sq ft; look up the latest Census count of US households (cite it in About the numbers) — do not guess. Keep 4,500 and 1,500 per person. Default average floors 30 (was 60) with the slider intact; the stats card should make the trade-off visible (land vs. height).
4. Stats card: parks by class (count and area), green access within 200 m, street trees, attraction land, and a "Madrid's pattern" note linking the research doc. About the numbers updated with sources from the data modules.
5. Everything from v1 keeps working: pins, presets, merge, hash state (add theme and scenario), synthetic mode, mobile.

## Accuracy rules

Every number shown in the UI comes from the engine's stats or the data modules, never typed into markup. Units always shown. Where the research marks a figure as estimated, the UI says "est.".
