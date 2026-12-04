// Underground Breckenridge: numbers and true-scale geometry, with no DOM and no WebGL.
// recompute() mirrors tests/breck.test.mjs line for line (tests/ski.spec.mjs checks they agree).
// layout() turns those numbers into the metres the 3D scene and the 2D fallback both draw, so one
// description of the hole feeds both renderers and the tests can check it without a GPU.
import { BRECK } from '../data/breckenridge.js';
import { CITY_LAND_KM2, CITY_POPULATION } from '../data/attractions.js';

export const FT = 0.3048;
const ACRE = 4046.8564224, YEAR_S = 365.25 * 86400, HP = 745.7, GAL = 3.785411784e-3;
/** Years bracketing the cooling-rock design point, as in tests/breck.test.mjs (flux(1), flux(30)). */
export const FLUX_RANGE_YEARS = [1, 30];

/** Same derivation as tests/breck.test.mjs recompute(), with optional assumption overrides. */
export function recompute(B = BRECK, overrides = {}) {
  const a = Object.fromEntries(Object.entries(B.underground.assumptions).map(([k, v]) => [k, v.value]));
  Object.assign(a, overrides);
  const s = B.stats;
  const out = {};
  const verticalM = (s.summitElevFt - s.baseElevFt) * FT;
  const skiableM2 = s.skiableAcres * ACRE;
  out.verticalM = verticalM;
  out.skiableKm2 = skiableM2 / 1e6;
  const summitFloorM = a.rockCoverM + a.clearHeightM;
  out.summitFloorM = summitFloorM;
  out.toBaseFloorM = summitFloorM + verticalM;
  out.totalM = out.toBaseFloorM + a.sumpM;
  const openM2 = skiableM2 * a.openAreaFactor;
  const meanCrownDepthM = a.rockCoverM + verticalM / 2;
  const maxCrownDepthM = a.rockCoverM + verticalM;
  const sigmaV = (z) => a.rockDensityKgM3 * a.gMS2 * z / 1e6;
  const share = Math.max(a.minPillarShare, sigmaV(meanCrownDepthM) / a.pillarAllowMPa);
  out.pillarShare = share;
  out.pillarShareAtBase = Math.max(a.minPillarShare, sigmaV(maxCrownDepthM) / a.pillarAllowMPa);
  const r = Math.sqrt(share);
  const pillarW = a.clearSpanM * r / (1 - r);
  out.pillarWidthM = pillarW;
  out.pillarSpacingM = pillarW + a.clearSpanM;
  const grossM2 = openM2 / (1 - share);
  out.openKm2 = openM2 / 1e6;
  out.planKm2 = grossM2 / 1e6;
  const nPillars = grossM2 / out.pillarSpacingM ** 2;
  out.pillarCount = nPillars;
  const inclineM = Math.hypot(B.envelope.ewKm * 1000, out.toBaseFloorM);
  const accessM3 = a.funicularTunnels * inclineM * a.funicularTunnelM2
    + a.shafts * out.totalM * Math.PI * a.shaftRadiusM ** 2;
  out.accessM3 = accessM3;
  out.hallM3 = openM2 * a.clearHeightM;
  out.volumeM3 = out.hallM3 + accessM3;
  out.rockTonnes = out.volumeM3 * a.rockDensityKgM3 / 1000;
  out.excavLow = out.rockTonnes / a.excavationFastTPerYr;
  out.excavHigh = out.rockTonnes / a.excavationSlowTPerYr;
  out.galleryM3 = s.pisteKm * 1000 * a.galleryWidthM * a.galleryHeightM;
  out.galleryKm2 = s.pisteKm * 1000 * a.galleryWidthM / 1e6;
  out.rockTempAtBaseC = a.surfaceGroundTempC + a.gradientCPerKm * out.toBaseFloorM / 1000;
  const meanFloorDepthM = summitFloorM + verticalM / 2;
  out.rockTempMeanC = a.surfaceGroundTempC + a.gradientCPerKm * meanFloorDepthM / 1000;
  const alpha = a.rockConductivityWmK / (a.rockDensityKgM3 * a.rockHeatCapJkgK);
  const dT = out.rockTempMeanC - a.hallTempC;
  const wallM2 = 2 * openM2 + nPillars * 4 * pillarW * a.clearHeightM;
  out.rockSurfaceKm2 = wallM2 / 1e6;
  const flux = (yr) => a.rockConductivityWmK * dT / Math.sqrt(Math.PI * alpha * yr * YEAR_S) * wallM2 / 1e6;
  out.heatFluxMW = flux(a.fluxYear);
  out.heatFluxYear1MW = flux(FLUX_RANGE_YEARS[0]);
  out.heatFluxYear30MW = flux(FLUX_RANGE_YEARS[1]);
  out.steadyGeothermalMW = a.crustHeatFlowWm2 * grossM2 / 1e6;
  out.lightingMW = a.lux * openM2 / (a.ledLmPerW * a.lightUtilisation) / 1e6;
  out.peopleMW = a.cccSkiers * a.metabolicW / 1e6;
  const liftHp = B.lifts.reduce((t, l) => t + (l.hp || 0), 0);
  out.liftInstalledMW = liftHp * HP / 1e6;
  out.liftMW = out.liftInstalledMW * a.liftLoadFactor;
  out.ventM3s = a.cccSkiers * a.ventLPerSPerson / 1000;
  out.ventMW = out.ventM3s * a.airDensityKgM3 * a.ventEnthalpyKJkg / 1000;
  out.fanMW = out.ventM3s * a.fanPressurePa / a.fanEfficiency / 1e6;
  out.transportPph = a.cccSkiers / a.arrivalHours;
  out.transportMW = out.transportPph * a.personKg * a.gMS2 * out.toBaseFloorM / 3600 / a.hoistEfficiency / 1e6;
  out.snowInitialT = skiableM2 * a.snowDepthM * a.snowDensityKgM3 / 1000;
  out.snowWaterM3 = out.snowInitialT;
  out.snowTopUpT = skiableM2 * a.snowTopUpKgM2Night * 365 / 1000;
  out.snowMW = out.snowTopUpT * 1000 * a.snowEnergyKJkg * 1000 / YEAR_S / 1e6;
  out.heatLoadMW = out.heatFluxMW + out.snowMW
    + a.dutyFraction * (out.lightingMW + out.peopleMW + out.liftMW + out.ventMW);
  out.refrigerationMW = out.heatLoadMW / a.cop;
  out.totalPowerMW = out.lightingMW + out.refrigerationMW + out.liftMW + out.transportMW + out.fanMW;
  out.annualGWh = (a.dutyFraction * (out.lightingMW + out.liftMW + out.transportMW + out.fanMW) + out.refrigerationMW) * 8760 / 1000;
  out.skiersAtOnce = a.cccSkiers;
  out.perYear = s.skierVisits.value / a.realSeasonDays * 365;
  out.perYearAtCCC = a.cccSkiers * 365;
  out.kWhPerVisit = out.annualGWh * 1e6 / out.perYear;
  out.megacityCount = a.usSkierVisits / out.perYear;
  out.megacityCountAtCCC = a.usSkierVisits / out.perYearAtCCC;
  out.liftCapacityPph = B.lifts.reduce((t, l) => t + (l.capacityPph || 0), 0);
  out.breckSnowmakingM3 = a.breckSnowmakingGalPerYr * GAL;
  // Extras used only by the drawings (not in the test's recompute).
  out.meanFloorDepthM = meanFloorDepthM;
  out.inclineM = inclineM;
  return out;
}

/** The three assumptions the reader can move.  Bounds are control limits, not findings. */
export const DIALS = [
  { key: 'lux', label: 'Light on the snow', min: 500, max: 20000, log: true, step: 0.01 },
  { key: 'clearHeightM', label: 'Clear height, floor to roof', min: 25, max: 115, step: 1 },
  { key: 'rockCoverM', label: 'Rock cover above the summit end', min: 25, max: 200, step: 1 },
];

export const assumptionValues = (B = BRECK, overrides = {}) =>
  ({ ...Object.fromEntries(Object.entries(B.underground.assumptions).map(([k, v]) => [k, v.value])), ...overrides });

// ------------------------------------------------------------------ reference objects
// Dimensions that are not in src/data/breckenridge.js were checked online on 2026-12-04; each
// carries its own source and is listed in the explorer's Sources tab and on-screen note.
export const EXTRA_SOURCES = [
  { id: 'pyramidDims', title: 'Wikipedia: Great Pyramid of Giza (base about 230.3 m a side; 138.5 m high today, 146.6 m as built)', url: 'https://en.wikipedia.org/wiki/Great_Pyramid_of_Giza', accessed: '2026-12-04' },
  { id: 'empire', title: 'Wikipedia: Empire State Building (443.2 m to the tip, 381.0 m roof; 129.2 m by 57.0 m)', url: 'https://en.wikipedia.org/wiki/Empire_State_Building', accessed: '2026-12-04' },
  { id: 'ford', title: 'Wikipedia: USS Gerald R. Ford (337 m long, 78 m across the flight deck, 76 m high)', url: 'https://en.wikipedia.org/wiki/USS_Gerald_R._Ford', accessed: '2026-12-04' },
  { id: 'eiaGen', title: 'US EIA FAQ: US utility-scale electricity generation, about 4,178 billion kWh in 2023', url: 'https://www.eia.gov/tools/faqs/faq.php?id=427&t=2', accessed: '2026-12-04' },
];
export const US_GENERATION_TWH = { value: 4178, year: 2023, src: 'eiaGen' };
const burj = BRECK.underground.comparisons.find((k) => k.src === 'burj' && k.unit === 'm');
export const REFS = [
  { id: 'burj', name: 'Burj Khalifa', heightM: burj.value, widthM: 150, depthM: 150, src: 'burj', note: 'Height from the data module; the drawn base width is schematic.' },
  { id: 'empire', name: 'Empire State Building', heightM: 443.2, widthM: 129.2, depthM: 57.0, src: 'empire', note: 'To the tip of the mast; roof at 381.0 m.' },
  { id: 'pyramid', name: 'Great Pyramid of Giza', heightM: 138.5, widthM: 230.3, depthM: 230.3, src: 'pyramidDims', note: 'Height today; 146.6 m when built.' },
  { id: 'carrier', name: 'Aircraft carrier (USS Gerald R. Ford)', heightM: 76, widthM: 337, depthM: 78, src: 'ford', note: 'Length, flight-deck beam and height.' },
  { id: 'person', name: 'A person', heightM: 1.7, widthM: 0.5, depthM: 0.3, src: null, note: '1.7 m tall: a dot at this scale (assumed height).' },
];

// ------------------------------------------------------------------------ the rule
/** The city always has enough underground resorts for this multiple of today's US skier visits. */
export const DEMAND_MULTIPLE = 10;
/** Assumed angle of repose of the loose rock heap (broken hard rock sits at roughly 35 to 40 degrees). */
export const REPOSE_DEG = 37;

/** A cone and a cube holding `volumeM3` (in-place rock volume; loose spoil would bulk up further). */
export function heapFor(volumeM3, reposeDeg = REPOSE_DEG) {
  const tan = Math.tan(reposeDeg * Math.PI / 180);
  const radiusM = Math.cbrt(3 * volumeM3 / (Math.PI * tan));
  return { volumeM3, reposeDeg, radiusM, heightM: radiusM * tan, cubeM: Math.cbrt(volumeM3) };
}

/** Everything the "all of them" view states, from the recomputed single resort `c`. */
export function allOfThem(c, B = BRECK, crews = null) {
  const a = assumptionValues(B);
  const exact = DEMAND_MULTIPLE * a.usSkierVisits / c.perYear;
  const count = Math.ceil(exact - 1e-9);
  const n = crews == null ? count : crews;
  const rockTonnes = count * c.rockTonnes, volumeM3 = count * c.volumeM3;
  const annualTWh = count * c.annualGWh / 1000;
  return {
    multiple: DEMAND_MULTIPLE, exact, count,
    visitsPerYear: DEMAND_MULTIPLE * a.usSkierVisits,
    visitsPerPerson: DEMAND_MULTIPLE * a.usSkierVisits / CITY_POPULATION,
    capacityPerYear: count * c.perYear,
    skiersAtOnce: count * c.skiersAtOnce,
    rockTonnes, rockGt: rockTonnes / 1e9, volumeM3, volumeKm3: volumeM3 / 1e9,
    planKm2: count * c.planKm2, cityKm2: CITY_LAND_KM2, areaShare: count * c.planKm2 / CITY_LAND_KM2,
    powerGW: count * c.totalPowerMW / 1000, annualTWh,
    usGenerationTWh: US_GENERATION_TWH.value, generationShare: annualTWh / US_GENERATION_TWH.value,
    crews: n,
    yearsFast: rockTonnes / (n * a.excavationFastTPerYr),
    yearsSlow: rockTonnes / (n * a.excavationSlowTPerYr),
    heap: heapFor(volumeM3),
  };
}

// ------------------------------------------------------------------------ geometry
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const PEAK_ORDER = ['peak6', 'peak7', 'peak8', 'peak9', 'peak10'];   // north to south, as on the real ridge
/** Shape of the fall line: steep bowls at the top, flat run-outs at the base.  Schematic. */
const PROFILE_K = 0.22;
const prof = (t) => t + PROFILE_K * Math.sin(Math.PI * t);
export const LIFT_CLEARANCE_M = 12;   // drawn rope height above the snow (towers are 10-20 m)
export const TREE_HEIGHT_M = 25;      // mature spruce, 20-30 m (see clearHeightM in the data)

/**
 * True-scale layout in metres.  x runs east from the summit end (0) to the base end (W);
 * z runs south from the north wall (0) to the south wall (D); y is up, ground level = 0.
 */
export function layout(c, a, B = BRECK) {
  const W = B.envelope.ewKm * 1000;                 // real east-west extent
  const D = c.planKm2 * 1e6 / W;                    // rectangle with the same gross footprint
  const floorDepth = (x) => c.summitFloorM + c.verticalM * prof(Math.min(1, Math.max(0, x / W)));
  const roofDepth = (x) => floorDepth(x) - a.clearHeightM;
  const floorY = (x) => -floorDepth(x), roofY = (x) => -roofDepth(x);
  /** x at which the floor has dropped `dropM` below the summit station. */
  const xAtDrop = (dropM) => {
    let lo = 0, hi = W;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (floorDepth(mid) - c.summitFloorM < dropM) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const margin = { west: 700, north: 650, south: 650, east: 0 };   // east face is the second cut
  const slab = { x0: -margin.west, x1: W + margin.east, z0: -margin.north, z1: D + margin.south, bottomY: -(c.totalM + 250) };

  // pillars: true width and true centre spacing, centred in the footprint
  const sp = c.pillarSpacingM, pw = c.pillarWidthM;
  const nx = Math.max(1, Math.floor(W / sp)), nz = Math.max(1, Math.floor(D / sp));
  const ox = (W - nx * sp) / 2 + sp / 2, oz = (D - nz * sp) / 2 + sp / 2;
  const pillars = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = ox + i * sp, z = oz + j * sp;
    pillars.push({ x, z, y0: floorY(Math.min(W, x + pw / 2)) - 1, y1: roofY(Math.max(0, x - pw / 2)) });
  }
  const inPillar = (x, z, pad = 0) => {
    const dx = Math.abs(((x - ox + sp / 2) % sp + sp) % sp - sp / 2), dz = Math.abs(((z - oz + sp / 2) % sp + sp) % sp - sp / 2);
    return dx < pw / 2 + pad && dz < pw / 2 + pad && x > ox - sp / 2 && x < ox + (nx - 0.5) * sp && z > oz - sp / 2 && z < oz + (nz - 0.5) * sp;
  };

  // pods: one band per peak, north to south, as wide as its share of the named runs (schematic)
  const named = B.runs.filter((r) => r.difficulty !== 'terrain-park');
  let zAcc = 0;
  const pods = PEAK_ORDER.map((id) => {
    const peak = B.peaks.find((p) => p.id === id);
    const runs = named.filter((r) => r.peak === id).length;
    const lifts = B.lifts.filter((l) => l.peak === id).length;
    const depth = D * runs / named.length;
    const pod = { id, name: peak.name, summitElevM: peak.summitElevM, runs, lifts, z0: zAcc, z1: zAcc + depth };
    zAcc += depth;
    return pod;
  });

  // lifts: real slope length and vertical, both stations on the snow.  Where on the fall line a
  // lift sits follows from its gradient (steep lifts high, gentle lifts low); which lane it takes
  // inside its peak's band is schematic, because the data has no lift coordinates.
  const lifts = [];
  const usedAisles = new Set();
  for (const pod of pods) {
    const mine = B.lifts.filter((l) => l.peak === pod.id && l.lengthM != null && l.verticalM != null);
    mine.forEach((l, k) => {
      const run = Math.sqrt(l.lengthM ** 2 - l.verticalM ** 2);      // horizontal run
      const dropOver = (xt, dx) => floorDepth(xt + dx) - floorDepth(xt);
      let xt, dx = Math.min(run, W - 40), dz = 0;
      if (dropOver(W - dx - 20, dx) >= l.verticalM) {
        // gentler than the fall line everywhere: start at the base and run diagonally
        const xb = W - 20;
        let lo = 0, hi = dx;
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (floorDepth(xb) - floorDepth(xb - mid) < l.verticalM) lo = mid; else hi = mid; }
        dx = (lo + hi) / 2; xt = xb - dx; dz = Math.sqrt(Math.max(0, run * run - dx * dx));
      } else {
        let lo = 20, hi = W - dx - 20;                               // the drop over `dx` shrinks as xt grows
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (dropOver(mid, dx) > l.verticalM) lo = mid; else hi = mid; }
        xt = (lo + hi) / 2;
      }
      // lane: the aisle between two pillar rows nearest to an even spread across the pod
      let aisle = Math.round((pod.z0 + (pod.z1 - pod.z0) * (k + 0.5) / mine.length - oz) / sp - 0.5);
      aisle = Math.min(nz - 2, Math.max(0, aisle));
      while (usedAisles.has(aisle) && aisle < nz - 2) aisle++;
      usedAisles.add(aisle);
      const lane = oz + (aisle + 0.5) * sp;
      let zt = lane, zb = lane;
      if (dz > 0) { const dir = lane + dz / 2 > D - 60 || (lane - dz / 2 > 60 && lane > D / 2) ? -1 : 1; zb = Math.min(D - 40, Math.max(40, lane)); zt = zb + dir * dz; if (zt < 40 || zt > D - 40) zt = zb - dir * dz; }
      const n = Math.max(2, Math.ceil(run / 60));
      const pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = xt + dx * t; pts.push([x, floorY(x) + LIFT_CLEARANCE_M, zt + (zb - zt) * t]); }
      let pathM = 0;
      for (let i = 1; i < pts.length; i++) pathM += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      lifts.push({ lift: l, pod: pod.id, top: pts[0], bottom: pts[n], pts, runM: run, pathM, laneZ: lane, diagonal: dz > 0,
        drawnVerticalM: pts[0][1] - pts[n][1], drawnRunM: Math.hypot(dx, zb - zt) });
    });
  }

  // trees: clusters below the treeline (the top `aboveTreelinePct` of the drop is bare)
  const treeLineX = xAtDrop(c.verticalM * B.stats.aboveTreelinePct / 100);
  const rand = rng(8128);
  const trees = [];
  const clusters = 420;
  for (let k = 0; k < clusters; k++) {
    const cx = treeLineX + rand() * (W - treeLineX - 60), cz = 30 + rand() * (D - 60), rad = 30 + rand() * 70;
    const n = 6 + Math.floor(rand() * 16);
    for (let i = 0; i < n; i++) {
      const ang = rand() * Math.PI * 2, r = Math.sqrt(rand()) * rad;
      const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r * 0.6;
      if (x < treeLineX || x > W - 20 || z < 10 || z > D - 10 || inPillar(x, z, 6)) continue;
      trees.push({ x, z, y: floorY(x), h: TREE_HEIGHT_M * (0.75 + rand() * 0.45) });
    }
  }

  // access: vertical shafts (ground to the bottom of the dig) and inclined funicular tunnels
  // (ground at the summit end to the base floor), as counted in accessM3
  const shafts = [];
  for (let i = 0; i < a.shafts; i++) {
    const row = i % 2, col = Math.floor(i / 2), cols = Math.ceil(a.shafts / 2);
    const x = ox + Math.round((nx - 1) * (col + 0.5) / cols) * sp + sp / 2;   // between pillars
    const z = oz + Math.round((nz - 1) * (row ? 0.72 : 0.28)) * sp + sp / 2;
    shafts.push({ x: Math.min(W - 30, x), z, y0: -c.totalM, y1: 0, radiusM: a.shaftRadiusM });
  }
  const tunnels = [];
  for (let i = 0; i < a.funicularTunnels; i++) {
    const z = D * (i + 0.5) / a.funicularTunnels;
    tunnels.push({ from: [0, 0, z], to: [W, -c.toBaseFloorM, z], lengthM: c.inclineM, radiusM: Math.sqrt(a.funicularTunnelM2 / Math.PI) });
  }

  const heap = heapFor(c.volumeM3);
  // the yard sits north-east of the block, clear of every sight line onto the two cut faces
  const yard = { x0: slab.x1 + 450, x1: slab.x1 + 450 + 2 * heap.radiusM + 900, z0: 150 - 2 * heap.radiusM - 450, z1: 1050 };
  heap.x = yard.x0 + heap.radiusM + 450; heap.z = 150 - heap.radiusM;

  // the megacity: a square of the city's land area, with one cell per resort; ours is a middle cell
  const all = allOfThem(c, B);
  const side = Math.sqrt(CITY_LAND_KM2) * 1000;
  const cols = Math.ceil(Math.sqrt(all.count)), rowsN = Math.ceil(all.count / cols);
  const pitchX = side / cols, pitchZ = side / rowsN;
  const home = { col: Math.floor(cols / 2), row: Math.floor(rowsN / 2) };
  const cityX0 = W / 2 - (home.col + 0.5) * pitchX, cityZ0 = D / 2 - (home.row + 0.5) * pitchZ;
  const cells = [];
  for (let k = 0; k < all.count; k++) {
    const col = k % cols, row = Math.floor(k / cols);
    cells.push({ k, col, row, home: col === home.col && row === home.row, x: cityX0 + col * pitchX + (pitchX - W) / 2, z: cityZ0 + row * pitchZ + (pitchZ - D) / 2 });
  }
  if (!cells.some((q) => q.home)) cells[cells.length - 1].home = true;
  const megaHeap = { ...all.heap };
  megaHeap.x = cityX0 + side + megaHeap.radiusM + 4000; megaHeap.z = cityZ0 + side / 2;
  const city = { x0: cityX0, z0: cityZ0, side, cols, rows: rowsN, pitchX, pitchZ, cells, fits: pitchX >= W && pitchZ >= D };

  return { W, D, floorDepth, roofDepth, floorY, roofY, xAtDrop, slab, margin, pillars, pillarGrid: { nx, nz, ox, oz, sp, pw }, inPillar,
    pods, lifts, treeLineX, trees, shafts, tunnels, heap, yard, city, megaHeap, all,
    clearHeightM: a.clearHeightM, rockCoverM: a.rockCoverM, sumpM: a.sumpM,
    lodge: { x: W - 190, z: D / 2, w: 150, d: 46, h: 22 }, portal: { x: 60, z: D / 2, w: 90, d: 60, h: 18 } };
}

/** Polyline of the hall section (x, y) pairs along the fall line, used by caps, walls and the 2D view. */
export function sectionProfile(L, n = 64) {
  const floor = [], roof = [];
  for (let i = 0; i <= n; i++) { const x = L.W * i / n; floor.push([x, L.floorY(x)]); roof.push([x, L.roofY(x)]); }
  return { floor, roof };
}
