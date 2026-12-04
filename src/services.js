// Services and mobility model: how many venues a city needs, how full they are, how many trips
// people make, what transit that takes, and a fast flow model for the engine's grid.
// Pure functions, no DOM, no I/O.  Data and sources: src/data/services.js.
// Write-up: docs/research/services-mobility.md.  Check: node tests/services.test.mjs.
import {
  SERVICES, REF, CATCHMENT_MODES, catchmentRadiusKm, TRIP_PURPOSES, LENGTH_BANDS, MODES, GRAVITY,
  PEAK, TRANSIT, YARDSTICKS, STREET, FREIGHT, SURGE,
} from './data/services.js';

const SCENARIOS = ['low', 'central', 'high'];
const scen = (opts) => (opts && SCENARIOS.includes(opts.scenario) ? opts.scenario : 'central');
const byId = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

/** City land for a population, by the README rule: (tower land + recreation and service land) / (1 - park share). */
export function cityLandKm2(population, { serviceLandKm2 = null, parkShare = REF.parkShare, towerLandKm2 = null } = {}) {
  const k = population / REF.population;
  const towers = towerLandKm2 ?? REF.towerLandKm2 * k;
  const rec = serviceLandKm2 ?? REF.recreationKm2Now * k;
  return (towers + rec) / (1 - parkShare);
}

/** Demand multiplier of a service type for a scenario (opts.multipliers[id] overrides). */
export function multiplierOf(type, opts = {}) {
  const o = opts.multipliers && opts.multipliers[type.id];
  return Number.isFinite(o) ? o : type.multiplier[scen(opts)];
}

/** Visits (or use-days) a year a population makes to one service type. */
export function annualVisits(type, population, opts = {}) {
  return population * type.perCapitaVisits * multiplierOf(type, opts);
}

/** Round a raw venue count: a city gets its first of a kind at `firstAt` of the people one serves. */
function roundCount(raw, firstAt) {
  if (!(raw > 0)) return 0;
  if (raw < 1) return raw >= firstAt ? 1 : 0;
  return Math.round(raw);
}

/**
 * Venues needed by a population.
 *   opts.scenario      'low' | 'central' | 'high' demand (default central)
 *   opts.cityLandKm2   city land, for coverage counts and spacing (default: population at the reference density)
 *   opts.parkShare     share of city land in parks (default 0.14); sizes the `parks` type
 *   opts.multipliers   { typeId: multiplier } overrides, e.g. from a HUD slider
 *   opts.exact         true = do not round counts
 * Each level: count = max(demand count, coverage count).
 *   demand   = visits x share / (capPerDay x openDays x util)
 *   coverage = 1.209 x city land / (pi x r^2) for levels with coverage:true (r = catchment radius)
 * Returns { types: [{ id, name, group, visitsPerYear, levels: [...], landKm2 }], byId, totals }.
 */
export function venuesNeeded(population, opts = {}) {
  const land = opts.cityLandKm2 ?? population / REF.densityPerKm2;
  const parkShare = opts.parkShare ?? REF.parkShare;
  const firstAt = opts.firstAt ?? 1 / 3;
  const types = [];
  let landKm2 = 0, attractionLandKm2 = 0, everydayLandKm2 = 0, venues = 0, visits = 0;
  for (const s of SERVICES) {
    const v = annualVisits(s, population, opts);
    const levels = [];
    let tLand = 0;
    for (const h of s.hierarchy) {
      let demand, coverage = 0;
      const r = catchmentRadiusKm(h.catchmentMin, h.mode);
      if (s.sizing === 'land') {
        demand = land * parkShare * 0.9 * h.share * 100 / h.areaHa;       // 10% of park land is linear (CONFIG.parks.linearShare)
      } else {
        demand = v * h.share / (h.capPerDay * h.openDays * h.util);
        if (h.coverage && r > 0) coverage = REF.hexCover * land / (Math.PI * r * r);
      }
      const raw = Math.max(demand, coverage);
      const count = opts.exact ? raw : roundCount(raw, firstAt);
      const u = levelUtilisation(s, h, count, v * h.share);
      const lk = count * h.landHa / 100;
      tLand += lk;
      levels.push({
        level: h.level, name: h.name, count, demandCount: demand, coverageCount: coverage,
        binding: coverage > demand ? 'coverage' : 'demand', per100k: raw / population * 1e5,
        areaHa: h.areaHa, landKm2: lk, catchmentMin: h.catchmentMin, mode: h.mode, catchmentRadiusKm: r,
        spacingKm: count > 0 ? Math.sqrt(land / count) : null, peoplePerVenue: count > 0 ? population / count : null,
        visitsPerYear: v * h.share, ...u,
      });
      venues += count;
    }
    landKm2 += tLand; visits += s.id === 'hospitals' ? 0 : v;
    if (s.group === 'attraction') attractionLandKm2 += tLand; else everydayLandKm2 += tLand;
    types.push({ id: s.id, name: s.name, group: s.group, visitsPerYear: v, visitsPerPersonYear: v / population, multiplier: multiplierOf(s, opts), levels, landKm2: tLand });
  }
  return { population, cityLandKm2: land, scenario: scen(opts), types, byId: Object.fromEntries(types.map((t) => [t.id, t])),
    totals: { venues, landKm2, attractionLandKm2, everydayLandKm2, visitsPerYear: visits, visitsPerPersonDay: visits / population / 365 } };
}

function levelUtilisation(s, h, count, visitsPerYear) {
  const perOpenDay = visitsPerYear / h.openDays;
  const cap = count * h.capPerDay;
  const avg = cap > 0 ? perOpenDay / cap : (perOpenDay > 0 ? Infinity : 0);
  const peak = avg * s.capacity.peakDayFactor;
  return { visitsPerOpenDay: perOpenDay, capacityPerDay: cap, utilAvg: avg, utilPeak: peak, utilPeakOfCrush: peak / s.capacity.crushFactor };
}

/**
 * Supply against demand for one type, for the HUD meter.
 *   counts   { level: venues } (levels left out count as zero), or one number spread over the levels
 *            in the proportions venuesNeeded would use
 * Demand that a missing level would have taken is moved to the levels that exist.
 * Returns { visitsPerDay, capacityPerDay, crushPerDay, avg, peak, peakOfCrush, needed, supplyRatio, status }.
 * status: 'empty' (< 25% on an average day), 'comfortable', 'busy' (peak day above comfortable),
 * 'crush' (peak day above crush capacity), 'turned-away' (average day above crush capacity).
 */
export function utilisation(typeId, counts, population, opts = {}) {
  const s = byId[typeId];
  if (!s) throw new Error('unknown service type: ' + typeId);
  const need = venuesNeeded(population, { ...opts, exact: true }).byId[typeId];
  const v = annualVisits(s, population, opts);
  let c = counts;
  if (typeof counts === 'number') {
    const tot = need.levels.reduce((a, l) => a + l.count, 0) || 1;
    c = Object.fromEntries(need.levels.map((l) => [l.level, counts * l.count / tot]));
  }
  let capDay = 0, capYear = 0, neededCapYear = 0;
  for (let i = 0; i < s.hierarchy.length; i++) {
    const h = s.hierarchy[i];
    const n = +c[h.level] || 0;
    capDay += n * h.capPerDay; capYear += n * h.capPerDay * h.openDays;
    neededCapYear += need.levels[i].count * h.capPerDay * h.openDays;
  }
  const avg = capYear > 0 ? v / capYear : (v > 0 ? Infinity : 0);
  const peak = avg * s.capacity.peakDayFactor;
  const peakOfCrush = peak / s.capacity.crushFactor;
  const status = avg > s.capacity.crushFactor ? 'turned-away' : peakOfCrush > 1 ? 'crush' : peak > 1 ? 'busy' : avg < 0.25 ? 'empty' : 'comfortable';
  return { visitsPerDay: v / 365, capacityPerDay: capDay, crushPerDay: capDay * s.capacity.crushFactor, avg, peak, peakOfCrush,
    needed: Object.fromEntries(need.levels.map((l) => [l.level, l.count])), supplyRatio: neededCapYear > 0 ? capYear / neededCapYear : 0, status };
}

/** City land once the services it needs are counted: a fixed point, because coverage counts grow with the land. */
export function cityWithServices(population, opts = {}) {
  let land = opts.cityLandKm2 ?? cityLandKm2(population), need = null;
  for (let i = 0; i < 6; i++) {
    need = venuesNeeded(population, { ...opts, cityLandKm2: land });
    land = cityLandKm2(population, { serviceLandKm2: need.totals.landKm2, parkShare: opts.parkShare });
  }
  need = venuesNeeded(population, { ...opts, cityLandKm2: land });
  return { cityLandKm2: land, serviceLandKm2: need.totals.landKm2, densityPerKm2: population / land, venues: need };
}

// ---------------------------------------------------------------- trips

/**
 * Trips a day by purpose, length band and mode.
 *   opts.scenario   'low' | 'central' | 'high' trip rates
 *   opts.acrossKm   city width; bands longer than the city fold into the longest band that fits
 *   opts.bandShares optional override of LENGTH_BANDS shares
 * Returns { tripsPerPersonDay, trips, byPurpose, byBand, byMode, pkmPerDay, kmPerPersonDay, meanTripKm }.
 */
export function tripTable(population, opts = {}) {
  const sc = scen(opts);
  const byPurpose = TRIP_PURPOSES.map((p) => {
    const rate = p.nhts2017 * p.factor[sc];
    return { id: p.id, label: p.label, nhts2017: p.nhts2017, factor: p.factor[sc], tripsPerPersonDay: rate, trips: rate * population };
  });
  const rate = byPurpose.reduce((a, p) => a + p.tripsPerPersonDay, 0);
  const trips = rate * population;
  for (const p of byPurpose) p.share = p.tripsPerPersonDay / rate;
  // bands: fold what does not fit in the city into the last band that does
  const across = opts.acrossKm ?? Infinity;
  const shares = LENGTH_BANDS.map((b, i) => (opts.bandShares ? opts.bandShares[i] : b.share));
  const tot = shares.reduce((a, b) => a + b, 0);
  for (let i = shares.length - 1; i > 0; i--) if (LENGTH_BANDS[i].minKm >= across) { shares[i - 1] += shares[i]; shares[i] = 0; }
  const byBand = LENGTH_BANDS.map((b, i) => {
    const share = shares[i] / tot;
    const meanKm = Math.min(b.meanKm, Math.max(b.minKm, (b.minKm + Math.min(b.maxKm, across)) / 2, b.minKm === 0 ? b.meanKm : 0));
    return { id: b.id, label: b.label, level: b.level, share, meanKm, trips: trips * share, pkm: trips * share * meanKm };
  });
  const byMode = Object.fromEntries(MODES.map((m) => [m.id, { id: m.id, label: m.label, trips: 0, pkm: 0 }]));
  LENGTH_BANDS.forEach((b, i) => {
    for (const m of MODES) { const f = b.modes[m.id] || 0; byMode[m.id].trips += byBand[i].trips * f; byMode[m.id].pkm += byBand[i].pkm * f; }
  });
  const pkm = byBand.reduce((a, b) => a + b.pkm, 0);
  for (const m of MODES) { byMode[m.id].share = byMode[m.id].trips / trips; byMode[m.id].pkmShare = byMode[m.id].pkm / pkm; }
  return { population, scenario: sc, tripsPerPersonDay: rate, trips, byPurpose, byBand, byMode, pkmPerDay: pkm, kmPerPersonDay: pkm / population, meanTripKm: pkm / trips };
}

/** Round trips a day that end at the catalog's venues, by purpose: a check on the trip table (venue trips must fit inside it). */
export function venueTrips(population, opts = {}) {
  const out = {};
  let total = 0;
  for (const s of SERVICES) {
    if (s.id === 'hospitals') continue;                       // unit is bed-days, not visits
    const t = 2 * annualVisits(s, population, opts) / 365;    // there and back
    out[s.purpose] = (out[s.purpose] || 0) + t; total += t;
  }
  return { byPurpose: out, trips: total, tripsPerPersonDay: total / population };
}

// ---------------------------------------------------------------- transit

/** Commercial speed (km/h) of a line: cruise at vmax between stops stopKm apart, accelerate and brake at accel, dwell at each stop. */
export function commercialSpeedKmh({ vmaxKmh, stopKm, dwellS }, accelMs2 = TRANSIT.accelMs2) {
  const v = vmaxKmh / 3.6, d = stopKm * 1000;
  const dAcc = v * v / accelMs2;                               // distance used to accelerate and brake
  const t = d >= dAcc ? d / v + v / accelMs2 : 2 * Math.sqrt(d / accelMs2);
  return d / (t + dwellS) * 3.6;
}

/** Door-to-door minutes for a trip of distKm (straight line) on the best of the three tiers. */
export function doorToDoorMin(distKm, { tiers = TRANSIT.tiers, trunkDetour = 1.0, gridDetour = 1.27, useTrunk = true } = {}) {
  const dd = TRANSIT.doorToDoor;
  const sp = Object.fromEntries(tiers.map((t) => [t.id, commercialSpeedKmh(t)]));
  const local = 2 * dd.accessMin + distKm * gridDetour / sp.local * 60;
  const express = 2 * dd.accessMin + 2 * dd.transferMin + 2 * 1.5 / sp.local * 60 + distKm * gridDetour / sp.express * 60;
  const tr = tiers.find((t) => t.id === 'trunk');
  const trunk = useTrunk && tr && distKm >= Math.min(tr.stopKm, 25) ? 2 * dd.accessMin + 2 * dd.transferMin + 2 * dd.feederKm / sp.express * 60 + distKm * trunkDetour / sp.trunk * 60 : Infinity;
  const best = Math.min(local, express, trunk);
  return { local, express, trunk, best, via: best === local ? 'local' : best === express ? 'express' : 'trunk' };
}

/** Lowest trunk top speed (km/h, in steps of 10) that brings a trip of distKm door to door within targetMin, with the
 *  trunk train stopping `stops` times on the way (stops = 1 is a non-stop run); null if none up to 600. */
export function requiredTopSpeedKmh(distKm, targetMin, { stops = 2 } = {}) {
  const trunk0 = TRANSIT.tiers.find((t) => t.id === 'trunk');
  for (let v = 100; v <= 600; v += 10) {
    const tiers = TRANSIT.tiers.map((t) => (t.id === 'trunk' ? { ...trunk0, vmaxKmh: v, stopKm: Math.max(trunk0.stopKm, distKm / stops) } : t));
    if (doorToDoorMin(distKm, { tiers }).trunk <= targetMin) return v;
  }
  return null;
}

/**
 * Rail network for one city.
 *   opts.cityLandKm2   default: population at the reference density
 *   opts.scenario      trip-rate scenario
 * Each tier's route length is the larger of what coverage needs (a grid at tier.gridKm) and what the
 * peak-hour load needs (passenger-km in the peak hour and direction / (pphpd x load diversity)).
 */
export function networkSizing(population, opts = {}) {
  const A = opts.cityLandKm2 ?? population / REF.densityPerKm2;
  const R = Math.sqrt(A / Math.PI), across = 2 * R;
  const tt = tripTable(population, { ...opts, acrossKm: across });
  const hour = opts.hourShare ?? PEAK.hourShare, dir = opts.directionSplit ?? PEAK.directionSplit;
  const tiers = TRANSIT.tiers.map((t) => {
    const m = tt.byMode[t.id];
    const peakPkm = m.pkm * hour * dir;                                   // passenger-km in the peak hour, heavier direction
    const div = t.loadDiversity ?? TRANSIT.loadDiversity;
    const capacityKm = peakPkm / (t.pphpd * div);
    const coverageKm = across > 2 * t.stopKm && m.trips > 0 ? 2 * A / t.gridKm : 0;
    const routeKm = Math.max(capacityKm, coverageKm);
    const lineKm = Math.min(t.lineKm ?? Infinity, Math.PI * R / 2);        // mean chord of a disc
    const meanLoad = routeKm > 0 ? peakPkm / routeKm : 0;
    return { id: t.id, label: t.label, tripsPerDay: m.trips, pkmPerDay: m.pkm, peakPkmPerHourDir: peakPkm,
      capacityKm, coverageKm, routeKm, binding: capacityKm > coverageKm ? 'capacity' : 'coverage',
      spacingKm: routeKm > 0 ? 2 * A / routeKm : null, lineKm, lines: routeKm > 0 ? Math.ceil(routeKm / lineKm) : 0,
      stations: routeKm > 0 ? Math.round(routeKm / t.stopKm) : 0, stopKm: t.stopKm, vmaxKmh: t.vmaxKmh,
      avgSpeedKmh: commercialSpeedKmh(t), pphpd: t.pphpd, meanLoadPphpd: meanLoad, peakPointPphpd: meanLoad / div,
      vc: meanLoad / div / t.pphpd };
  });
  const routeKm = tiers.reduce((a, t) => a + t.routeKm, 0), stations = tiers.reduce((a, t) => a + t.stations, 0);
  const railTrips = tiers.reduce((a, t) => a + t.tripsPerDay, 0), railPkm = tiers.reduce((a, t) => a + t.pkmPerDay, 0);
  // Screenline through the centre: trips of length L in random directions cross a line of length D at a rate (pkm / area) x 2/pi x D.
  const crossings = railPkm / A * (2 / Math.PI) * across;
  const hasTrunk = tiers[2].routeKm > 0;
  const toCentre = doorToDoorMin(R, { useTrunk: hasTrunk }), cross = doorToDoorMin(across, { useTrunk: hasTrunk });
  const y = (k) => ({ label: YARDSTICKS[k].label, routeKmPerMillion: YARDSTICKS[k].routeKm / YARDSTICKS[k].population * 1e6,
    stationsPerMillion: YARDSTICKS[k].stations / YARDSTICKS[k].population * 1e6, ridersPerRouteKmDay: YARDSTICKS[k].dailyRiders / YARDSTICKS[k].routeKm,
    ridesPerPersonDay: YARDSTICKS[k].dailyRiders / YARDSTICKS[k].population });
  return {
    population, cityLandKm2: A, radiusKm: R, acrossKm: across, densityPerKm2: population / A, trips: tt, tiers,
    byId: Object.fromEntries(tiers.map((t) => [t.id, t])),
    totals: { routeKm, stations, lines: tiers.reduce((a, t) => a + t.lines, 0), railTripsPerDay: railTrips, railPkmPerDay: railPkm,
      routeKmPerMillion: routeKm / population * 1e6, stationsPerMillion: stations / population * 1e6, stationsPerKm2: stations / A,
      ridersPerRouteKmDay: railTrips / routeKm, ridesPerPersonDay: railTrips / population },
    screenline: { crossingsPerDay: crossings, peakPphpdPerKm: crossings * hour * dir / across },
    times: { edgeToCentreMin: toCentre, crossCityMin: cross, expressOnly: { edgeToCentreMin: doorToDoorMin(R, { useTrunk: false }).best, crossCityMin: doorToDoorMin(across, { useTrunk: false }).best },
      topSpeedFor: { edgeToCentre45NonStop: requiredTopSpeedKmh(R, 45, { stops: 1 }), crossCity60: requiredTopSpeedKmh(across, 60), crossCity60FourStops: requiredTopSpeedKmh(across, 60, { stops: 4 }) } },
    yardsticks: { tokyo: y('tokyo'), nyc: y('nyc') },
  };
}

/** The same sizing for a country split between cities: shares are relative weights (as in src/presets.js). */
export function splitSizing(shares, opts = {}) {
  const tot = shares.reduce((a, b) => a + b, 0);
  return shares.map((s) => networkSizing((opts.population ?? REF.population) * s / tot, { scenario: opts.scenario }));
}

// ---------------------------------------------------------------- streets, surges, goods

/** People per hour per direction a street of the given rank carries comfortably, by mode. */
export function streetCapacity(rank) {
  const x = STREET.sections.find((s) => s.rank === rank);
  if (!x) throw new Error('unknown road rank: ' + rank);
  const walk = x.walkM / 2 * STREET.walk.losC_pPerMinPerM * 60;
  const walkMax = x.walkM / 2 * STREET.walk.capacity_pPerMinPerM * 60;
  const bike = x.bikeM / 2 * STREET.bike.comfortPerHourPerM;
  const shuttle = x.shuttleLanes / 2 * STREET.shuttle.perHourPerLane;
  const tram = x.tramM > 0 ? STREET.tram.pphpd : 0;
  const used = x.walkM + x.bikeM + x.tramM + x.shuttleM + x.robotM + x.treesM;
  return { rank, label: x.label, widthM: x.widthM, usedM: used, walk, walkMax, bike, shuttle, tram, total: walk + bike + shuttle + tram,
    robotsPerHour: x.robotM > 0 ? x.robotM / 2 / 1.5 * STREET.robot.perHourPerLane : STREET.robot.perHourPerLane / 2 };
}

/** A venue emptying: what it takes to clear `people` in opts.clearMinutes. */
export function surge(people, opts = {}) {
  const minutes = opts.clearMinutes ?? SURGE.clearMinutes, share = opts.transitShare ?? SURGE.transitShare;
  const perHour = people * 60 / minutes, transit = perHour * share, walkers = perHour - transit;
  const t = Object.fromEntries(TRANSIT.tiers.map((x) => [x.id, x]));
  return { people, minutes, perHour, transitPerHour: transit, walkBikePerHour: walkers,
    localLineDirections: transit / t.local.pphpd, expressLineDirections: transit / t.express.pphpd,
    // lines through the station, each taking people away in both directions
    localLines: Math.ceil(transit / (2 * t.local.pphpd)), expressLines: Math.ceil(transit / (2 * t.express.pphpd)),
    localLinesAtCrush: Math.ceil(transit / (2 * TRANSIT.crushPphpd.local)),
    concourseWidthM: { comfortable: perHour / 60 / STREET.walk.losC_pPerMinPerM, capacity: perHour / 60 / STREET.walk.capacity_pPerMinPerM },
    boulevardsOnFoot: walkers / streetCapacity(1).walk };
}

/** Parcels, deliveries and delivery robots a day. */
export function freightFlows(population, opts = {}) {
  const sc = scen(opts);
  const hh = population * REF.households / REF.population;
  const A = opts.cityLandKm2 ?? population / REF.densityPerKm2;
  const parcels = hh * FREIGHT.parcelsPerHouseholdDay * FREIGHT.multiplier[sc];
  const grocery = hh * FREIGHT.groceryDropsPerHouseholdDay;
  const deliveries = parcels + grocery;
  const runs = deliveries / FREIGHT.parcelsPerRobotRun;
  const streetKm = A * 2 / (STREET.blockPitchM / 1000);
  const tonnes = population * FREIGHT.kgPerPersonDay / 1000;
  return { households: hh, parcelsPerDay: parcels, groceryDropsPerDay: grocery, deliveriesPerDay: deliveries, deliveriesPerHouseholdDay: deliveries / hh,
    robotRunsPerDay: runs, robots: runs / FREIGHT.runsPerRobotDay, robotKmPerDay: runs * FREIGHT.runKm, streetKm,
    robotPassesPerStreetKmDay: runs * FREIGHT.runKm / streetKm, tonnesPerDay: tonnes, freightTrainsPerDay: tonnes / FREIGHT.trainTonnes };
}

// ---------------------------------------------------------------- the grid flow model

/**
 * Collapse the engine's cell grid into square zones of block x block cells, keeping the growth tree.
 *   grid = { w, h, cellKm, pop: Float32Array(w*h), parent: Int32Array(w*h) }   parent = -1 at a root and off the city
 * A zone drains into the zones its cells' parents lie in; breadth-first from the zones that hold a root, each zone
 * hangs from the shallowest of those (the one most of its cells drain into on a tie), so the zone graph is a
 * forest with one tree per root zone.  O(cells).
 * Returns { zones: { n, zw, zh, x, y, pop }, network: { parent, lenKm }, cellZone(c) }.
 */
export function aggregateZones(grid, block = 40) {
  const { w, h, cellKm, pop, parent } = grid;
  const zw = Math.ceil(w / block), zh = Math.ceil(h / block), n = zw * zh;
  const zx = new Uint16Array(w), zy = new Uint16Array(h);
  for (let i = 0; i < w; i++) zx[i] = (i / block) | 0;
  for (let j = 0; j < h; j++) zy[j] = (j / block) | 0;
  const zpop = new Float32Array(n), sx = new Float64Array(n), sy = new Float64Array(n), cnt = new Uint32Array(n), isRoot = new Uint8Array(n);
  const exits = new Map();                                   // zone * n + target zone -> cells whose parent lies in the target
  for (let j = 0, c = 0; j < h; j++) {
    const zr = zy[j] * zw;
    for (let i = 0; i < w; i++, c++) {
      const p = pop[c], pa = parent[c];
      if (pa < 0 && !(p > 0)) continue;                      // not part of the city
      const z = zr + zx[i], wgt = p > 0 ? p : 1e-6;
      zpop[z] += p > 0 ? p : 0; sx[z] += (i + 0.5) * wgt; sy[z] += (j + 0.5) * wgt; cnt[z]++;
      if (pa < 0) { isRoot[z] = 1; continue; }
      const pj = (pa / w) | 0, pz = zy[pj] * zw + zx[pa - pj * w];
      if (pz !== z) { const key = z * n + pz; exits.set(key, (exits.get(key) || 0) + 1); }
    }
  }
  const x = new Float32Array(n), y = new Float32Array(n), zparent = new Int32Array(n).fill(-1), lenKm = new Float32Array(n);
  for (let z = 0; z < n; z++) {
    const wsum = zpop[z] > 0 ? zpop[z] : cnt[z] * 1e-6;
    if (cnt[z] > 0) { x[z] = sx[z] / wsum * cellKm; y[z] = sy[z] / wsum * cellKm; }
    else { x[z] = ((z % zw) + 0.5) * block * cellKm; y[z] = (((z / zw) | 0) + 0.5) * block * cellKm; }
  }
  // breadth-first from the root zones over reversed exits: a zone hangs from the shallowest zone it drains into
  const into = new Map();
  for (const [key, c] of exits) { const z = (key / n) | 0, pz = key - z * n; if (!into.has(pz)) into.set(pz, []); into.get(pz).push(z, c); }
  const lvl = new Int32Array(n).fill(-1), best = new Uint32Array(n);
  let frontier = [];
  for (let z = 0; z < n; z++) if (isRoot[z]) { lvl[z] = 0; frontier.push(z); }
  for (let d = 1; frontier.length; d++) {
    const nextF = [];
    for (const pz of frontier) {
      const list = into.get(pz);
      if (!list) continue;
      for (let q = 0; q < list.length; q += 2) {
        const z = list[q], c = list[q + 1];
        if (lvl[z] === -1) { lvl[z] = d; zparent[z] = pz; best[z] = c; nextF.push(z); }
        else if (lvl[z] === d && !isRoot[z] && c > best[z]) { zparent[z] = pz; best[z] = c; }
      }
    }
    frontier = nextF;
  }
  for (let z = 0; z < n; z++) if (zparent[z] >= 0) lenKm[z] = Math.hypot(x[z] - x[zparent[z]], y[z] - y[zparent[z]]);
  return { zones: { n, zw, zh, zoneKm: block * cellKm, x, y, pop: zpop }, network: { parent: zparent, lenKm },
    cellZone: (c) => zy[(c / w) | 0] * zw + zx[c % w] };
}

/**
 * Trips between zones by a production-constrained gravity model, assigned to the tree.
 *
 *   zones    { n, x, y (km, Float32Array), pop (Float32Array) }
 *   venues   { n, zone (Int32Array), level (Uint8Array, 1-4), cap (Float32Array, comfortable visits a day),
 *              weight (optional Float32Array; attraction, default = cap) }
 *   network  { parent (Int32Array, -1 = root), lenKm (optional Float32Array, length of the link from a zone to
 *              its parent; default straight line x detour), capPphpd (optional Float32Array, capacity of that link
 *              in people per hour per direction) }
 *   params   { tripsPerPersonDay, levelShare[5], lambdaKm[5], homeShare, hourShare, directionSplit, detour, top,
 *              bins (distance bins for the decay table, default 16,383; 65,534 for the finest), grid, gridLevels, zoneKm }
 *
 * Model.  A level is a rung of the destination hierarchy (LENGTH_BANDS[].level): 0 stays inside its zone,
 * 1-4 choose a destination zone j with probability A_l[j] f_l(d_ij) / sum_j A_l[j] f_l(d_ij), f_l(d) = exp(-d / lambda_l).
 * A_l[j] = venue weight of level l in zone j, scaled so venues draw (1 - homeShare) of the level's trips and the
 * rest go to homes (visiting) in proportion to population.  Every outbound trip has a return, so a link carries
 * 2 x the outbound trips with exactly one end below it in the tree.
 * Assignment.  If the zones form a lattice (zones.zw x zones.zh = n, as aggregateZones returns) the long levels
 * (params.gridLevels, default [3, 4]: metro and express trips) ride the rail grid: half go along the origin's row
 * and then the destination's column, half the other way round.  Everything else, or all levels when there is no
 * lattice or params.grid === false, uses the tree: the one path between two zones through network.parent.
 * A pure tree has no cross links, so it overstates trunk loads; that is why the long trips are kept off it.
 * Cost: O(levels x n^2) for the trips, O(n^2) for the tree (2D prefix sums over zones in tree order), O(n x (zw + zh))
 * for the lattice.
 *
 * Returns { produced, attracted, intrazonal, outboundTrips, pkm, pkmTree, pkmGrid, meanTripKm, linkVol (people a day,
 * both directions, on the link above each zone), linkPeak (pphpd), linkVC, gridVolX (edge between zone columns c and
 * c+1 in row r at [r x (zw - 1) + c]), gridVolY (edge between rows r and r+1 in column c at [r x zw + c]), gridVCX,
 * gridVCY (against network.gridCapPphpd), zoneAttracted, venueLoad, venueUtil, busiestVenues, busiestLinks,
 * busiestGridEdges, ms }.
 */
export function assignFlows(zones, venues, network, params = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = zones.n;
  const rate = params.tripsPerPersonDay ?? TRIP_PURPOSES.reduce((a, p) => a + p.nhts2017 * p.factor.central, 0);
  const levelShare = params.levelShare ?? bandLevelShares();
  const lambda = params.lambdaKm ?? GRAVITY.lambdaKm;
  const detour = params.detour ?? GRAVITY.detour;
  const homeShare = params.homeShare ?? 0.35;
  const hour = params.hourShare ?? PEAK.hourShare, dirSplit = params.directionSplit ?? PEAK.directionSplit;
  const NL = levelShare.length;

  // --- tree order: preorder index and subtree size (a virtual root joins the forest)
  const parent = network.parent;
  const head = new Int32Array(n + 1).fill(-1), next = new Int32Array(n).fill(-1);
  for (let z = n - 1; z >= 0; z--) { const p = parent[z] >= 0 ? parent[z] : n; next[z] = head[p]; head[p] = z; }
  const order = new Int32Array(n), tin = new Int32Array(n), size = new Int32Array(n).fill(1);
  { const st = new Int32Array(n + 1); let sp = 0, k = 0;
    for (let c = head[n]; c >= 0; c = next[c]) st[sp++] = c;
    while (sp > 0) { const z = st[--sp]; tin[z] = k; order[k++] = z; for (let c = head[z]; c >= 0; c = next[c]) st[sp++] = c; }
    if (k !== n) throw new Error('network.parent is not a forest (cycle found)');
    for (let i = n - 1; i >= 0; i--) { const z = order[i]; if (parent[z] >= 0) size[parent[z]] += size[z]; } }

  // --- active zones (people or venues), kept in tree order so a subtree is one index range
  const wv = venues.weight || venues.cap;
  const hasVenue = new Uint8Array(n);
  for (let v = 0; v < venues.n; v++) hasVenue[venues.zone[v]] = 1;
  const actPre = new Int32Array(n + 1), aOf = new Int32Array(n).fill(-1);
  let na = 0;
  for (let k = 0; k < n; k++) { const z = order[k]; actPre[k] = na; if (zones.pop[z] > 0 || hasVenue[z]) aOf[z] = na++; }
  actPre[n] = na;
  const zw = zones.zw | 0, zh = zones.zh | 0;
  const lattice = params.grid !== false && zw > 0 && zh > 0 && zw * zh === n;
  const zoneSide = lattice ? (params.zoneKm ?? zones.zoneKm ?? 0) : 0;
  const gridLevels = lattice ? (params.gridLevels ?? [3, 4]) : [];
  const X = new Float32Array(na), Y = new Float32Array(na), Pp = new Float64Array(na), colK = new Uint16Array(na), rowK = new Uint16Array(na), zoneOf = new Int32Array(na);
  let popTot = 0, xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (let z = 0; z < n; z++) { const k = aOf[z]; if (k < 0) continue;
    zoneOf[k] = z; X[k] = zones.x[z]; Y[k] = zones.y[z]; Pp[k] = zones.pop[z]; popTot += Pp[k];
    if (lattice) { colK[k] = z % zw; rowK[k] = (z / zw) | 0; }
    if (X[k] < xmin) xmin = X[k]; if (X[k] > xmax) xmax = X[k]; if (Y[k] < ymin) ymin = Y[k]; if (Y[k] > ymax) ymax = Y[k]; }
  // quantised network distances, shared by all levels
  const dmax = (na ? Math.hypot(xmax - xmin, ymax - ymin) : 0) * detour + 1e-6;
  const BINS = Math.min(65534, Math.max(1023, (params.bins ?? 16383) | 0)), scale = BINS / dmax;
  const D = new Uint16Array(na * na);
  for (let i = 0; i < na; i++) { const xi = X[i], yi = Y[i], row = i * na;
    for (let j = 0; j < na; j++) { const dx = X[j] - xi, dy = Y[j] - yi; D[row + j] = (Math.sqrt(dx * dx + dy * dy) * detour * scale) | 0; } }

  // --- attraction by level and zone: venues draw (1 - homeShare) of a level's trips, homes the rest
  const A = [], venueW = [], venueTot = new Float64Array(NL);
  for (let l = 0; l < NL; l++) { A.push(new Float64Array(na)); venueW.push(new Float64Array(na)); }
  for (let v = 0; v < venues.n; v++) { const l = venues.level[v]; if (l > 0 && l < NL) { venueW[l][aOf[venues.zone[v]]] += wv[v]; venueTot[l] += wv[v]; } }
  for (let l = 1; l < NL; l++) {
    const vw = venueTot[l], hs = vw > 0 ? homeShare : 1;
    for (let k = 0; k < na; k++) A[l][k] = (vw > 0 ? (1 - hs) * venueW[l][k] / vw : 0) + (popTot > 0 ? hs * Pp[k] / popTot : 0);
  }

  // --- trips (outbound).  Tree levels accumulate in S (which becomes a 2D prefix sum); lattice levels go straight to edges.
  let S = null;
  const zoneAttr = []; for (let l = 0; l < NL; l++) zoneAttr.push(new Float64Array(na));
  const edgeX = new Float64Array(lattice ? Math.max(0, zw - 1) * zh : 0), edgeY = new Float64Array(lattice ? zw * Math.max(0, zh - 1) : 0);
  let Vrow = null, Vcol = null;                               // lattice trips by origin row / column and destination zone
  const tmpCol = new Float64Array(zw + 1), tmpRow = new Float64Array(zh + 1), W = new Float64Array(na);
  const lut = new Float64Array(BINS + 2), cand = new Int32Array(na), all = new Int32Array(na);
  for (let k = 0; k < na; k++) all[k] = k;
  const half0 = popTot * rate * levelShare[0] / 2;
  let produced = half0, attracted = half0, intrazonal = half0, dSum = 0, tSum = 0;
  for (let k = 0; k < na; k++) zoneAttr[0][k] = Pp[k] * rate * levelShare[0] / 2;
  for (let l = 1; l < NL; l++) {
    if (!(levelShare[l] > 0)) continue;
    const Al = A[l], za = zoneAttr[l], k0 = rate * levelShare[l] / 2, onGrid = gridLevels.includes(l);
    // zones far larger than the decay length: every trip of this level stays in its zone
    if (lattice && zoneSide > 0 && zoneSide * detour > 14 * lambda[l]) {
      for (let i = 0; i < na; i++) { const prod = Pp[i] * k0; if (!(prod > 0) || !(Al[i] > 0)) continue; za[i] += prod; produced += prod; intrazonal += prod; }
      continue;
    }
    for (let b = 0; b <= BINS + 1; b++) lut[b] = Math.exp(-((b + 0.5) / scale) / lambda[l]);
    // short levels on a lattice only look at the zones within 16 decay lengths
    const rad = lattice && zoneSide > 0 ? Math.ceil(16 * lambda[l] / (zoneSide * detour)) + 1 : Infinity;
    const windowed = (2 * rad + 1) * (2 * rad + 1) < 0.6 * na;
    if (onGrid && !Vrow) { Vrow = new Float64Array(zh * na); Vcol = new Float64Array(zw * na); }
    if (!onGrid && !S) S = new Float64Array(na * na);
    for (let i = 0; i < na; i++) {
      const prod = Pp[i] * k0;
      if (!(prod > 0)) continue;
      const row = i * na;
      let list = all, m = na;
      if (windowed) {
        m = 0; list = cand;
        const ci = colK[i], ri = rowK[i], r0 = Math.max(0, ri - rad), r1 = Math.min(zh - 1, ri + rad), c0 = Math.max(0, ci - rad), c1 = Math.min(zw - 1, ci + rad);
        for (let r = r0; r <= r1; r++) for (let c = c0, z = r * zw + c0; c <= c1; c++, z++) { const k = aOf[z]; if (k >= 0) cand[m++] = k; }
      }
      let s = 0;
      for (let q = 0; q < m; q++) { const j = list[q], wj = Al[j] * lut[D[row + j]]; W[q] = wj; s += wj; }
      if (!(s > 0)) continue;
      const f = prod / s;
      produced += prod;
      if (!onGrid) {
        for (let q = 0; q < m; q++) {
          const t = f * W[q];
          if (t === 0) continue;
          const j = list[q];
          S[row + j] += t; za[j] += t; dSum += t * D[row + j]; tSum += t;
        }
        continue;
      }
      // lattice level: collect this origin's trips by destination column and row, then lay the origin-side legs
      const ci = colK[i], ri = rowK[i], vr = ri * na, vc = ci * na;
      tmpCol.fill(0); tmpRow.fill(0);
      for (let q = 0; q < m; q++) {
        const t = f * W[q];
        if (t === 0) continue;
        const j = list[q];
        za[j] += t; dSum += t * D[row + j]; tSum += t;
        tmpCol[colK[j]] += t; tmpRow[rowK[j]] += t; Vrow[vr + j] += t; Vcol[vc + j] += t;
        if (j === i) intrazonal += t;
      }
      let run = 0;
      const e = ri * (zw - 1);
      for (let c = zw - 1; c > ci; c--) { run += tmpCol[c]; edgeX[e + c - 1] += 0.5 * run; }                  // x first, eastbound
      run = 0; for (let c = 0; c < ci; c++) { run += tmpCol[c]; edgeX[e + c] += 0.5 * run; }                    // x first, westbound
      run = 0; for (let r = zh - 1; r > ri; r--) { run += tmpRow[r]; edgeY[(r - 1) * zw + ci] += 0.5 * run; }   // y first, southbound
      run = 0; for (let r = 0; r < ri; r++) { run += tmpRow[r]; edgeY[r * zw + ci] += 0.5 * run; }              // y first, northbound
    }
  }
  if (Vrow) {
    // destination-side legs: along the destination's column (x-first trips) and row (y-first trips)
    for (let j = 0; j < na; j++) {
      const cj = colK[j], rj = rowK[j];
      let run = 0;
      for (let r = 0; r < rj; r++) { run += Vrow[r * na + j]; edgeY[r * zw + cj] += 0.5 * run; }
      run = 0; for (let r = zh - 1; r > rj; r--) { run += Vrow[r * na + j]; edgeY[(r - 1) * zw + cj] += 0.5 * run; }
      const e = rj * (zw - 1);
      run = 0; for (let c = 0; c < cj; c++) { run += Vcol[c * na + j]; edgeX[e + c] += 0.5 * run; }
      run = 0; for (let c = zw - 1; c > cj; c--) { run += Vcol[c * na + j]; edgeX[e + c - 1] += 0.5 * run; }
    }
  }
  const pkm = (dSum + 0.5 * tSum) / scale;
  for (let l = 1; l < NL; l++) { const za = zoneAttr[l]; for (let k = 0; k < na; k++) attracted += za[k]; }

  // --- tree assignment: trips with exactly one end in the subtree of v use the link above v
  const linkVol = new Float64Array(n), linkPeak = new Float32Array(n), linkVC = new Float32Array(n);
  let pkmTree = 0;
  if (S) {
    const O = new Float64Array(na), Dn = new Float64Array(na);
    for (let i = 0; i < na; i++) { const row = i * na; let o = 0; for (let j = 0; j < na; j++) { const t = S[row + j]; o += t; Dn[j] += t; } O[i] = o; intrazonal += S[row + i]; }
    for (let i = 0; i < na; i++) { const row = i * na, up = row - na; let run = 0;
      for (let j = 0; j < na; j++) { run += S[row + j]; S[row + j] = run + (i > 0 ? S[up + j] : 0); } }
    const pre = new Float64Array(na + 1);
    for (let k = 0; k < na; k++) pre[k + 1] = pre[k] + O[k] + Dn[k];
    const block = (a, b) => {                                  // trips with both ends in the active range [a, b)
      if (b <= a) return 0;
      const q = b - 1; let s = S[q * na + q];
      if (a > 0) s += S[(a - 1) * na + (a - 1)] - S[(a - 1) * na + q] - S[q * na + (a - 1)];
      return s; };
    for (let z = 0; z < n; z++) {
      if (parent[z] < 0) continue;
      const a = actPre[tin[z]], b = actPre[tin[z] + size[z]];
      const oneWay = Math.max(0, pre[b] - pre[a] - 2 * block(a, b));
      const len = network.lenKm ? network.lenKm[z] : Math.hypot(zones.x[z] - zones.x[parent[z]], zones.y[z] - zones.y[parent[z]]) * detour;
      linkVol[z] = 2 * oneWay; pkmTree += 2 * oneWay * len;
      linkPeak[z] = linkVol[z] * hour * dirSplit;
      linkVC[z] = network.capPphpd && network.capPphpd[z] > 0 ? linkPeak[z] / network.capPphpd[z] : 0;
    }
  }

  // --- venue loads: a zone's venue-bound arrivals at a level, shared by weight
  const venueLoad = new Float32Array(venues.n), venueUtil = new Float32Array(venues.n);
  for (let v = 0; v < venues.n; v++) {
    const l = venues.level[v], k = aOf[venues.zone[v]];
    if (!(l > 0 && l < NL) || !(A[l][k] > 0) || !(venueW[l][k] > 0)) continue;
    const venuePart = (1 - homeShare) * venueW[l][k] / venueTot[l] / A[l][k];     // share of the zone's arrivals bound for venues
    venueLoad[v] = zoneAttr[l][k] * venuePart * wv[v] / venueW[l][k];
    venueUtil[v] = venues.cap[v] > 0 ? venueLoad[v] / venues.cap[v] : 0;
  }
  const zoneAttracted = new Float64Array(n);
  for (let l = 0; l < NL; l++) for (let k = 0; k < na; k++) zoneAttracted[zoneOf[k]] += zoneAttr[l][k];
  // --- lattice volumes, both directions, and v/c
  const gridVolX = new Float64Array(edgeX.length), gridVolY = new Float64Array(edgeY.length);
  const gridVCX = new Float32Array(edgeX.length), gridVCY = new Float32Array(edgeY.length);
  const zoneKm = zoneSide || (zw > 1 ? (xmax - xmin) / (zw - 1) : 0);
  const gcap = network.gridCapPphpd > 0 ? network.gridCapPphpd : 0;
  let pkmGrid = 0;
  for (let e = 0; e < edgeX.length; e++) { gridVolX[e] = 2 * edgeX[e]; pkmGrid += gridVolX[e] * zoneKm; if (gcap) gridVCX[e] = gridVolX[e] * hour * dirSplit / gcap; }
  for (let e = 0; e < edgeY.length; e++) { gridVolY[e] = 2 * edgeY[e]; pkmGrid += gridVolY[e] * zoneKm; if (gcap) gridVCY[e] = gridVolY[e] * hour * dirSplit / gcap; }
  const top = params.top ?? 10;
  const pick = (arr, len) => { const idx = []; for (let i = 0; i < len; i++) if (arr[i] > 0) idx.push(i); return idx.sort((p, q) => arr[q] - arr[p]).slice(0, top); };
  const busiestVenues = pick(venueUtil, venues.n).map((v) => ({ venue: v, zone: venues.zone[v], level: venues.level[v], load: venueLoad[v], util: venueUtil[v] }));
  const busiestLinks = pick(linkVol, n).map((z) => ({ zone: z, parent: parent[z], peoplePerDay: linkVol[z], peakPphpd: linkPeak[z], vc: linkVC[z] }));
  const gx = pick(gridVolX, gridVolX.length).map((e) => ({ axis: 'x', row: (e / Math.max(1, zw - 1)) | 0, col: e % Math.max(1, zw - 1), peoplePerDay: gridVolX[e], peakPphpd: gridVolX[e] * hour * dirSplit, vc: gridVCX[e] }));
  const gy = pick(gridVolY, gridVolY.length).map((e) => ({ axis: 'y', row: (e / zw) | 0, col: e % zw, peoplePerDay: gridVolY[e], peakPphpd: gridVolY[e] * hour * dirSplit, vc: gridVCY[e] }));
  const busiestGridEdges = gx.concat(gy).sort((p, q) => q.peoplePerDay - p.peoplePerDay).slice(0, top);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { produced, attracted, intrazonal, outboundTrips: produced, trips: 2 * produced, pkm: 2 * pkm, pkmTree, pkmGrid, zw, zh, activeZones: na,
    gridVolX, gridVolY, gridVCX, gridVCY, busiestGridEdges,
    meanTripKm: produced > intrazonal ? pkm / (produced - intrazonal) : 0, linkVol, linkPeak, linkVC, zoneAttracted,
    venueLoad, venueUtil, busiestVenues, busiestLinks, ms: t1 - t0 };
}

/** Rail capacity (people per hour per direction) across one face of a square zone zoneKm wide, from a networkSizing result:
 *  each tier contributes its line capacity x the number of its parallel lines that cross the face (zoneKm / grid spacing). */
export function gridFaceCapacityPphpd(zoneKm, net) {
  let cap = 0;
  for (const t of net.tiers) if (t.routeKm > 0) cap += t.pphpd * zoneKm / t.spacingKm;
  return cap;
}

/** Share of trips at each gravity level, from LENGTH_BANDS. */
export function bandLevelShares() {
  const out = [0, 0, 0, 0, 0];
  for (const b of LENGTH_BANDS) out[b.level] += b.share;
  return out;
}

export { SERVICES, REF, CATCHMENT_MODES, catchmentRadiusKm };
