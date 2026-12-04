// One place for every constant that shapes the city. Nothing here is a measurement of the
// drawn city: each entry is either DATA (copied from a data module, with its source there),
// or a PARAMETER (a choice; the ones marked "ui" can be changed live in the panel, the rest
// by editing this file or by passing params to growCity). Drawing and growth code read from
// here; the README section "What is procedural, what is a parameter, what is data" lists the
// same entries in prose.
//
// Pure data: safe to import from the page, the worker and Node tests.
import { MADRID } from './data/madrid.js';
import { ATTRACTIONS, CITY_POPULATION } from './data/attractions.js';
import { US, TOWER, SCENARIOS, DEFAULTS as SCN } from './presets.js';

const classShare = Object.fromEntries(MADRID.classes.map((c) => [c.id, c.shareOfGreenArea]));
const norm = (o) => { const t = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / t])); };

export const CONFIG = {
  // ---- people and floor area (data: src/presets.js, US Census Bureau)
  people: {
    population: US.population,          // data. ui: "Population"
    households: US.households,          // data
    scenarios: SCENARIOS,               // data + parameter: the floor-area budgets. ui: chips
    defaultScenario: 'hh',              // parameter: the per-household budget is the default; the per-person budgets are alternatives
    // est., from the reference homes audit (docs/homes/audit-numbers.md, "Gross floor area per household
    // for the sim"): enclosed gross area / (private + shared) = 1.21, i.e. net to gross about 0.82.
    // Applied to the per-household scenario only; the per-person budgets are already gross. ui (Advanced), 1.0 to 1.5
    circulationAllowance: 1.21,
  },

  // ---- the reference tower (parameters from the brief; src/presets.js)
  tower: {
    plateSqft: TOWER.plateSqft, plateM2: TOWER.plateM2, // parameter: 25,000 sq ft floor plate
    landSqft: TOWER.landSqft, landM2: TOWER.landM2,     // parameter, ui: "Land per tower" (tower spacing)
    landSqftMin: 60000, landSqftMax: 200000, landSqftStep: 5000,
    avgFloors: SCN.floors, avgFloorsMin: SCN.floorsMin, avgFloorsMax: SCN.floorsMax, // parameter, ui: "Average tower height"
    minFloors: 4, maxFloors: 220,       // parameter: the engine clamps every cell's height to this range
    floorHeightM: 3.3,                  // parameter: storey height used to draw tower heights and shadows
    tradeoffFloors: [15, 30, 60, 120],  // parameter: rows of the "Land against height" table
  },

  // ---- buildings: the forms the close-up draws. Each drawn building is one reference tower
  // (the plate above, on its share of land); its form is picked by rule from its height.
  // This table is where real building types can be swapped in later: the reference homes'
  // buildings would be entries with their own footprint, floors, households and plans.
  buildings: {
    plans: 'homes.html',               // link to the reference homes (plans of real building types)
    types: [
      { form: 0, id: 'terraced', label: 'Terraced tower', blurb: 'Steps back as it rises; every setback is a planted terrace.', floors: [9, 220], footprintM2: TOWER.plateM2, siteM2: TOWER.landM2, plans: null },
      { form: 1, id: 'podium', label: 'Slender tower on a garden podium', blurb: 'A tall, slim shaft above a broad base with a roof garden.', floors: [20, 220], footprintM2: TOWER.plateM2, siteM2: TOWER.landM2, plans: null },
      { form: 2, id: 'court', label: 'Low courtyard block', blurb: 'A long low block, often with a wing around a shared court.', floors: [4, 19], footprintM2: TOWER.plateM2, siteM2: TOWER.landM2, plans: null },
      { form: 3, id: 'round', label: 'Round tower', blurb: 'A drum of homes with a ring of balconies.', floors: [9, 69], footprintM2: TOWER.plateM2, siteM2: TOWER.landM2, plans: null },
    ],
    materials: ['limestone', 'timber', 'white render'],
    roofs: ['planted roof', 'solar roof', 'white roof with a garden', 'tile roof'],
    // what the ground floor holds (picked by rule from the building's seed; an illustration)
    groundFloors: ['a bakery and a bike workshop', 'a nursery school', 'a grocer and a cafe', 'workshops and a tool library', 'a clinic', 'a library branch', 'a shared kitchen and dining hall', 'studios and a small theatre', 'a market hall', 'a gym and a pool', 'a repair cafe and a parcel room', 'a greenhouse and a seed store'],
  },

  // ---- parks (data: src/data/madrid.js; the reference city is credited in "About the numbers")
  parks: {
    share: MADRID.targets.parkShareOfCity_withForestPark, // data. ui: "Share of land for parks"
    shareMinPct: 5, shareMaxPct: 40,
    linearShare: 0.10,                  // parameter, ui (Advanced): share of park land in promenades and greenways
    classShares: norm(classShare),      // data: split of the rest between the five size classes. ui: park mix
    classes: MADRID.classes.map((c) => ({ id: c.id, label: c.label, typicalHa: c.typicalHa, minHa: c.minHa, maxHa: c.maxHa })), // data
    // Named mixes for the "Park mix" control: linear share + weights per size class (normalised by the engine).
    mixes: [
      { id: 'reference', label: 'Reference mix', note: 'The measured mix of sizes: a forest park, a few large parks, many small ones.', linear: 0.10, shares: norm(classShare) },
      { id: 'small', label: 'Many small parks', note: 'Pocket gardens and neighborhood parks on every block; no forest park.', linear: 0.08, shares: norm({ pocket: 0.22, neighborhood: 0.46, district: 0.24, urban: 0.08, metropolitan: 0 }) },
      { id: 'grand', label: 'Few grand parks', note: 'Most of the green in forest parks and large urban parks.', linear: 0.06, shares: norm({ pocket: 0.03, neighborhood: 0.09, district: 0.1, urban: 0.23, metropolitan: 0.55 }) },
      { id: 'greenway', label: 'Greenway city', note: 'Green threaded along streams and the shore, with smaller parks between.', linear: 0.45, shares: norm({ pocket: 0.1, neighborhood: 0.3, district: 0.3, urban: 0.2, metropolitan: 0.1 }) },
    ],
    streetTreesPerKm2: MADRID.targets.streetTreesPerKm2,   // data: street trees per km2 of urban land
    accessTarget: MADRID.access.within200mOf0_1ha,         // data: share of homes within a 200 m walk of 0.1 ha of green
    anyParkSpacingKm: MADRID.targets.anyParkSpacingKm,     // data (est.)
    walkDetour: 1.3,                    // parameter: walking distance / straight-line distance in the access estimate
  },

  // ---- grand recreation (data: src/data/attractions.js)
  attractions: {
    types: ATTRACTIONS.length,          // data: catalog size; counts and footprints are in the catalog
    cityPopulation: CITY_POPULATION,    // data: the population the catalog's counts are for
    firstAt: 1 / 3,                     // parameter: a city gets its first of a kind at a third of the people one serves
    densities: [{ id: 'none', label: 'None', k: 0 }, { id: 'reference', label: 'Reference', k: 1 }, { id: 'double', label: 'Double', k: 2 }], // parameter, ui (Advanced)
    defaultDensity: 'reference',
  },

  // ---- growth (parameters; engine defaults live in growth.js DEFAULT_PARAMS and are overridden from here)
  growth: {
    seed: 1, seedMax: 9999,             // parameter, ui: "Seed" and "Reroll"
    // parameter, ui (Advanced): how far the tallest cells rise above the average. See growth.js skylineLimits().
    skyline: 'gentle',
    skylines: [{ id: 'gentle', label: 'Gentle', note: 'Tallest about twice the average' }, { id: 'varied', label: 'Varied', note: 'Up to four times the average' }, { id: 'dramatic', label: 'Dramatic', note: 'Supertall cores, up to 220 floors' }],
    maxSlope: 0.35,                     // parameter: steepest buildable ground (rise / run)
    maxElevM: 3200,                     // parameter: highest buildable ground
    bridgeCells: 3,                     // parameter: longest water crossing, in grid cells
    waterPull: 1, viewPull: 0.7,        // parameters, ui: "Growth personality"
    seaViewPull: 0.8, flatPull: 0.5, noise: 0.35, // parameters
    mergeRadii: 1.8,                    // parameter: pins closer than this many city radii share a terrain grid and may merge
    maxPins: 6, maxRetries: 2, retryGrow: 1.6, // parameters: UI limits; widening of the terrain when a city hits the map edge
  },

  // ---- the base map: shaded relief from the elevation tiles (src/relief.js). No imagery, no place names.
  relief: {
    nativeZoom: 11,                     // deepest elevation tiles fetched for the base map; closer zooms resample them smoothly
    cacheTiles: 72,                     // decoded elevation tiles kept (about 1 MB each)
    exaggeration: 3,                    // hillshade strength at 250 m per pixel; grows with coarser sources
  },

  // ---- drawing (parameters; none of them changes a number in the stats)
  render: {
    massingZoom: 11.25,                 // buildings first appear, as tiny massing over the overview
    detailZoom: 13.5,                   // the close-up (blocks, lanes, every tower) starts to fade in here (13.5, not 13: half the
                                        // buildings per view, which keeps the heaviest frame and its memory in bounds on small devices)
    detailFadeZooms: 0.5,               // ... and is fully in this many zoom levels later
    pickZoom: 14,                       // a click or hover picks one building from here
    streetZoom: 17.5, maxZoom: 19,      // "Walk around" flies to streetZoom; the map zooms in to maxZoom
    zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 110, // fractional zoom: small steps, smooth wheel
    labelZoom: 11, attractionLabelZoom: 10,
    extrude: 0.3,                       // screen px of roof lift per px of real height (oblique view)
    shadowLen: 0.36,                    // shadow length per unit of real height
    sun: [0.86, 0.5],                   // screen direction the shadows fall (one low afternoon sun)
    blockPitchM: 190,                   // target spacing of the lane fabric's block seeds
    blockJitter: 0.4,                   // how far a block seed strays from its lattice point (share of the pitch)
    // Visible ground between buildings: the gap to the next building is at least towerGap x its
    // height, never less than towerGapMinM, and at most towerGapMaxShare of the slot it stands in
    // (the drawn footprint narrows to make room: tall towers are slender). Every block of two or
    // more buildings also keeps at least one slot open as a court, a square or a pocket park.
    towerGap: 0.3, towerGapMinM: 14, towerGapMaxShare: 0.45,
    laneWidthM: 9, walkShare: 0.22, openShare: 0.08, // lane width; share of block edges that are footpaths, and that are left open (two blocks share a garden)
    squareShare: 0.2,                   // share of lane junctions that open into a small square
    roadWidthsM: { 1: 46, 2: 26, 3: 14 }, // boulevard, avenue, street
    markerFarMinHa: 500, markerFarMax: 40, // whole-city zoom: only grounds this large get a marker, unless the city has few
    // The fabric warp is kept slight (at most about a tenth of a cell): lanes get their curves from
    // the block web itself, so buildings, lanes, parks, water and the relief all stay registered
    // to the same grid and nothing is bent across a park or a shoreline.
    warpCells: 0, warpMidCells: 0.16, warpFineCells: 0.07,
    reliefInCity: 0.5,                  // how strongly the terrain's own shading shows through the city (0 to 1)                    // amplitude of the gentle bend applied to the whole street fabric
  },
};

/** Park mix by id (falls back to the reference mix). */
export const parkMix = (id) => CONFIG.parks.mixes.find((m) => m.id === id) || CONFIG.parks.mixes[0];
/** Attraction density multiplier by id. */
export const attractionDensity = (id) => (CONFIG.attractions.densities.find((d) => d.id === id) || CONFIG.attractions.densities[1]).k;
