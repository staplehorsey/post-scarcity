// plangen stage (d): a whole building from a footprint, as a toolkit building (src/homes/SCHEMA.md) and as a compact
// record for the map. generateBuilding(spec) is a pure function of its arguments: same spec, same building.
//
// spec: { id, name, footprint: { outer, holes, tiers }, storeys, mix, seed, households: [ids] (optional, per plot),
//         north, latitude, zoning: { depths, c, ... } }
// Storeys are levels 0 .. storeys-1; the roof is one more. Level 0 is the ground floor (entrances and shared rooms),
// then as many club floors as the 185.81 m2 of shared rooms per household needs, then the dwelling floors.
import { building, floor, unit, room, space, core, door, entry, open, win, place, note, TYPES, resolveBuilding } from '../homes/schema.js';
import { liftsRequired } from '../homes/validate.js';
import { polyArea, bbox, sharedEdges, centroid } from '../homes/geom.js';
import { rng, hashSeed, dist, lerp, roundPoly } from './poly.js';
import { chooseZoning, bandPoly, bandArea, runArea, cutForArea, snapCut, validRanges, PRIVATE } from './zoning.js';
import { emitUnit } from './emit.js';
import { chooseHome } from './archetypes/engine.js';
import { ARCHETYPES } from './archetypes/index.js';
import { furnishHome, furnishShared, furnishVenue, roomRect } from './furnish.js';
import { HOUSEHOLDS, pickHousehold, residentsProgramme } from './programme.js';
import { venueProgramme, nextRoom, placedRoom, levelsFor, floorTitle, venueList, FLOOR_H as FLOOR_H_ } from './venues.js';

export const COMMONS = 185.81;
const FLOOR_H = 3.6;
const SMALL_ROOMS = [['lounge', 'Landing room'], ['library', 'Book room'], ['cowork', 'Work room'], ['toylibrary', 'Toy cupboard'], ['sharedlaundry', 'Laundry'], ['lounge', 'Tea room']];

/** Shared rooms cut out of a stretch of band. takeNext(remainingArea) -> { type, name, area, ... } | null. */
function fillInterval(zone, fr, takeNext, idp, onRoom = null) {
  const { run } = fr;
  const D = zone.D;
  let gA = fr.g0, gB = fr.g1;
  if (fr.cyclic) { const st = validRanges(run, 0, run.G, 0, D)[0]; gA = st ? st[0] : 0; gB = gA + run.G; }
  const out = [];
  let g = gA, n = 0;
  while (gB - g > 0.6 && n < 40) {
    const rem = bandArea(run, g, Math.min(gB, g + run.G * 0.98), 0, D);
    // a stretch too narrow to be a room (between a core and a corner, say) is a store
    const spec = gB - g < 3.0 && n === 0 ? { type: 'store', name: 'Store', area: rem, overhead: 1 } : takeNext(rem, n);
    if (!spec) break;
    let g1;
    const capped = spec.maxArea && rem > spec.maxArea;
    if (spec.area >= rem - 24 && !(fr.cyclic && n === 0) && !capped) g1 = gB;
    else {
      g1 = cutForArea(run, g, spec.area, 0, D, gB) ?? gB;
      if (g1 < gB) g1 = snapCut(run, g1, Math.min(g + 3.3, gB), gB, 0, D) ?? gB;
      if (gB - g1 < 3.0 && !capped) g1 = gB;
    }
    // a ring may not be one room: keep it to less than the whole loop
    if (fr.cyclic && g1 - g > run.G * 0.9) g1 = snapCut(run, g + run.G / 2, g + 3, gB - 3, 0, D) ?? g1;
    let bp = bandPoly(run, g, g1, 0, D);
    // it must have some wall on the corridor for a door
    const cEdges = (b) => { const e = []; for (let i = b.nOuter; i < b.poly.length - 1; i++) if (dist(b.poly[i], b.poly[i + 1]) >= 1.5) e.push([b.poly[i], b.poly[i + 1], i]); return e; };
    if (!cEdges(bp).length && g1 < gB) { g1 = snapCut(run, g1 + 3.5, Math.min(g1 + 2.5, gB), gB, 0, D) ?? gB; bp = bandPoly(run, g, g1, 0, D); }
    // a stretch that came out too small to be the room it was cut for is a store (the room is offered again)
    let spec2 = spec;
    if ((polyArea(bp.poly) < 28 || !cEdges(bp).length) && !spec.lobby && !spec.overhead && !spec.filler) { spec2 = { type: 'store', name: 'Store', area: polyArea(bp.poly), overhead: 1 }; if (spec.requeue) spec.requeue(); }
    out.push({ id: `${idp}${n}`, spec: spec2, run, g0: g, g1, poly: bp.poly, nOuter: bp.nOuter, area: polyArea(bp.poly), corridorEdges: cEdges(bp), t0: 0, t1: D });
    if (onRoom) onRoom(out[out.length - 1]);
    g = g1; n++;
  }
  return out;
}

/** Turn a shared band room into toolkit pieces: the space, its doors to the corridor, windows, furniture. */
function emitSharedRoom(r, zone, rnd, into) {
  const sp = r.spec;
  const o = { name: sp.name };
  if (sp.note) o.note = sp.note;
  if (sp.host) o.host = sp.host;
  if (sp.buffer) o.buffer = sp.buffer;
  if (sp.covered) o.covered = true;
  if (sp.access && !['skypark', 'store', 'bikestore', 'plant'].includes(sp.type)) {
    o.access = sp.access; if (sp.serves) o.serves = sp.serves; if (sp.access === 'open') o.zone = 'public'; if (sp.use) o.use = sp.use; if (sp.programmeWhy) o.programmeWhy = sp.programmeWhy;
    // phase H6: an open room is a whole standard venue of the city model, or a long-tail venue for a stated capacity
    if (sp.basis) { o.basis = sp.basis; o.venue = sp.venue; if (sp.count != null) o.count = sp.count; if (sp.capacity != null) o.capacity = sp.capacity; if (sp.compartment) o.compartment = true; }
  }
  into.spaces.push(space(r.id, sp.type, roundP(r.poly), o));
  const doorPts = [];
  const big = r.area > 55;
  const edges = r.corridorEdges.slice().sort((p, q) => dist(q[0], q[1]) - dist(p[0], p[1]));
  const outdoor = sp.type === 'skypark' || sp.type === 'roofgarden';
  if (edges.length) {
    const w = big ? 1.6 : 1.0, kind = outdoor ? 'glazed' : big ? 'double' : 'hinged';
    const [a, b] = edges[0], L = dist(a, b);
    // a room for more than 49 people needs two exits a third of its diagonal apart: the two farthest points of its corridor wall
    const load = (TYPES[sp.type] && TYPES[sp.type].load) || 0;
    const crowd = load ? r.area / load > 49 : r.area > 150;
    let pair = null, capOcc = false;
    if (crowd || big) {
      const pts = [];
      for (const [ea, eb] of edges) { const l = dist(ea, eb); if (l >= w + 0.5) { pts.push(lerp(ea, eb, Math.min(0.5, (w / 2 + 0.3) / l)), lerp(ea, eb, Math.max(0.5, 1 - (w / 2 + 0.3) / l))); } }
      for (const p of pts) for (const q2 of pts) if (!pair || dist(p, q2) > dist(pair[0], pair[1])) pair = [p, q2];
      const bb = bbox(r.poly), need = Math.hypot(bb.w, bb.h) / 3 + 0.1;
      // far corner to a single door: over about 21 m the room wants a second way out wherever it can be
      const farOne = Math.max(...r.poly.map((p) => dist(p, lerp(a, b, 0.5))));
      if (pair && dist(pair[0], pair[1]) < Math.max(need, w + 1.2)) { if (crowd && dist(pair[0], pair[1]) >= w + 1.2) capOcc = true; if (farOne <= 21 || dist(pair[0], pair[1]) < w + 1.2) pair = null; else if (crowd) capOcc = true; }
    }
    if (capOcc) { into.spaces[into.spaces.length - 1].occupancy = 49; into.capped = (into.capped || 0) + 1; }
    if (pair) {
      // exits by head count: more than 500 people three, more than 1,000 four, and 5.1 mm of door a person
      const people = load ? r.area / load : 0;
      let nEx = people > 1000 ? 4 : people > 500 ? 3 : 2;
      // every place a door can stand along the corridor walls, 3 m apart
      const spots = [];
      for (const [ea, eb] of edges) { const l = dist(ea, eb); const k = Math.max(1, Math.floor((l - 2.6) / 3) + 1); if (l < 2.9) continue; for (let q = 0; q < k; q++) spots.push(lerp(ea, eb, k === 1 ? 0.5 : (1.3 + (q * (l - 2.6)) / (k - 1)) / l)); }
      let w3 = Math.min(2.4, Math.max(w, (people * 0.0051) / nEx + 0.05));
      while (w3 * nEx < people * 0.0051 && nEx < spots.length) { nEx++; w3 = Math.min(2.4, Math.max(w, (people * 0.0051) / nEx + 0.05)); }
      let pts3 = pair;
      if (nEx > 2 && spots.length >= nEx) {
        // the two farthest points of the corridor wall, and the others spread between (the exits must stay a third of the diagonal apart)
        const rest = spots.filter((p) => dist(p, pair[0]) > w3 + 0.6 && dist(p, pair[1]) > w3 + 0.6).sort((p, q) => Math.min(dist(q, pair[0]), dist(q, pair[1])) - Math.min(dist(p, pair[0]), dist(p, pair[1])));
        pts3 = rest.length >= nEx - 2 ? [pair[0], ...rest.slice(0, nEx - 2), pair[1]] : Array.from({ length: nEx }, (_, q) => spots[Math.round((q * (spots.length - 1)) / (nEx - 1))]);
      }
      else if (!capOcc && (nEx > 2 || w3 * pts3.length < people * 0.0051)) { into.spaces[into.spaces.length - 1].occupancy = Math.min(Math.floor((w3 * pts3.length) / 0.0051), 500); into.capped = (into.capped || 0) + 1; }
      w3 = Math.round(w3 * 20) / 20;
      for (const p of pts3) { into.doors.push(door(r.id, 'corr', { at: p, w: w3, kind, into: 'corr' })); doorPts.push({ at: p, w: w3 }); }
    } else {
      // one door only: the room is posted for no more than 49 people
      if (crowd && !capOcc) { into.spaces[into.spaces.length - 1].occupancy = 49; into.capped = (into.capped || 0) + 1; }
      const p = lerp(a, b, 0.5);
      into.doors.push(door(r.id, 'corr', { at: p, w: Math.min(w, L - 0.3), kind, into: big ? 'corr' : undefined }));
      doorPts.push({ at: p, w });
    }
  }
  if (!outdoor) for (let i = 0; i < r.nOuter - 1; i++) {
    const a = r.poly[i], b = r.poly[i + 1], len = dist(a, b);
    if (len < 1.3) continue;
    const n = Math.max(1, Math.round(len / 7.2));
    for (let q = 0; q < n; q++) into.windows.push(win(r.id, i, { at: lerp(a, b, (q + 0.5) / n), w: Math.max(0.8, Math.min(3.6, len / n - (len < 2.6 ? 0.5 : 1.2))) }));
  }
  const rc = r.rc || roomRect(r.run, r);
  const items = sp.basis ? furnishVenue(sp, rc, doorPts, rnd) : furnishShared(sp.type, rc, doorPts, rnd);
  into.furniture.push(...items);
  // kept so that a room retyped later (the trim makes some a store) loses its venue's furniture
  if (into.furnOf) into.furnOf.set(r.id, items);
}
const roundP = (p) => p.map(([x, y]) => [x, y]);

/** Generate one building. Returns { ok, building, compact, meta } or { ok: false, reason, tried }. */
export function generateBuilding(spec) {
  const t0 = now();
  const { mix = 'mixed', seed = 1, id = 'gen' } = spec;
  // plan in the footprint's own axes (its longest walls square to the sheet) and carry the turn as `north`
  const canon = spec.canonical === false ? { fp: spec.footprint, deg: 0 } : canonical(spec.footprint);
  const footprint = canon.fp;
  const S = Math.max(3, spec.storeys || 12);
  const rnd = rng(hashSeed(seed, id, 'b'));
  // ---- zoning, with the lift count it needs (the lifts take room, so two passes)
  let cars = Math.max(2, spec.cars || 2), zr = spec.reuse ? spec.reuse.zr : null, n = 0, k = 1;
  if (zr) { cars = spec.reuse.cars; n = zr.zone.cells.filter((q) => q.kind === 'home').length; }
  for (let pass = 0; pass < 3 && !spec.reuse; pass++) {
    zr = chooseZoning(footprint, { ...(spec.zoning || {}), cars, deckMax: footprint.tiers ? Math.max(...footprint.tiers.map((t) => t.deck)) : 0 });
    if (!zr.ok) return { ok: false, reason: zr.reason, tried: zr.tried, ms: now() - t0 };
    n = zr.zone.cells.filter((q) => q.kind === 'home').length;
    if (!n) return { ok: false, reason: 'no home plot of 418 m2 fits this footprint at any depth', tried: zr.tried, ms: now() - t0 };
    const m0 = Math.max(1, S - 2);
    const need = liftsRequired({ householdsAbove: n * m0, topHeight: (S - 1) * FLOOR_H, storeys: S + 1 });
    if (need <= cars) break;
    cars = need;
  }
  const zone = zr.zone, D = zone.D;
  const homeCells = zone.cells.filter((q) => q.kind === 'home'), sharedCells = zone.cells.filter((q) => q.kind === 'shared');
  const liftPts = zone.cores.filter((c) => c.kind === 'lift').map((c) => centroid(c.shape));
  const tiers = footprint.tiers && zone.coreMode === 'centre' && zone.band.runs.length === 1 && zone.band.runs[0].cyclic ? footprint.tiers : null;
  const meta = { id, seed, D, config: zone.config, coreMode: zone.coreMode, homesPerFloor: n, issues: [], tried: zr.tried, tiersIgnored: !!(footprint.tiers && !tiers) };

  // ---- the homes of the typical floor (one unit type per plot; per tier when decks differ)
  // households drawn from the mix, then matched to plots: the plot with the most free window wall gets the biggest programme
  let hhOf = homeCells.map((_, i) => (spec.households && spec.households[i] ? HOUSEHOLDS[spec.households[i]] : pickHousehold(mix, rnd)));
  if (!spec.households || spec.city) { // (the map passes its households as a list: they are matched to plots the same way)
    const cap = homeCells.map((c, i) => ({ i, free: c.g1 - c.g0 - c.corners.reduce((s, q) => s + Math.min(q.zl, zone.df) + Math.min(q.zr, zone.df) - 5, 0) })).sort((p, q) => q.free - p.free);
    const need = hhOf.slice().sort((p, q) => q.rooms.reduce((s, r) => s + r.w, 0) - p.rooms.reduce((s, r) => s + r.w, 0));
    const out = [];
    cap.forEach((c, k) => { out[c.i] = need[k]; });
    hhOf = out;
  }
  const decks = tiers ? tiers.map((t) => t.deck) : [0];
  const usedArch = [];
  const homesByTier = decks.map((deck, ti) => homeCells.map((cell, i) => {
    const hr = rng(hashSeed(seed, id, 'home', i));
    const ho = (spec.homeOpts && spec.homeOpts[i]) || {};
    const hh = ho.hh ? HOUSEHOLDS[ho.hh] : hhOf[i];
    const generic = spec.archetypes === false || ho.arch === 'generic' || ['xArm', 'lean', 'noSuite', 'anchor'].some((q) => q in ho);
    const home = chooseHome(zone, cell, hh, spec.archetypes || ARCHETYPES, { id: `H${i + 1}${decks.length > 1 ? 't' + ti : ''}`, rnd: hr, liftPts, deck, ...ho, arch: generic ? 'generic' : ho.arch, used: usedArch[ti] || (usedArch[ti] = new Map()), validate: spec.validateHomes !== false });
    usedArch[ti].set(home.archetype, (usedArch[ti].get(home.archetype) || 0) + 1);
    home.index = i; home.tier = ti;
    for (const is of home.issues) meta.issues.push(`${home.id}: ${is}`);
    return home;
  }));

  // ---- how many club floors: enough band for 185.81 m2 per household
  const slotRoom = (sl, which) => sl.rooms.find((q) => q.id.endsWith(which));
  const dwSharedRooms = [];
  // leftover band on a dwelling floor: shared rooms up to about a third of the budget; beyond that, covered sky gardens
  {
    let allow = 0.3 * COMMONS * n - zone.slots.reduce((s, sl) => { const b = slotRoom(sl, 'b'); return s + (b && !b.small ? polyArea(b.shape) : 0); }, 0);
    sharedCells.filter((cl) => !cl.small).sort((p, q) => p.area - q.area).forEach((cl, i) => {
      if (cl.area <= allow) { allow -= cl.area; dwSharedRooms.push({ cell: cl, pick: SMALL_ROOMS[i % SMALL_ROOMS.length] }); } else dwSharedRooms.push({ cell: cl, pick: ['skypark', 'Sky garden'], garden: true });
    });
  }
  const dwCommons = 0;
  let built = null;
  const tryK = (kk) => { const mm = S - 1 - kk, HH = n * mm; return buildFloors({ residentsPerFloor: hhOf.reduce((s, h) => s + h.occupants, 0), zone, k: kk, m: mm, H: HH, S, mix, seed, id, rnd: rng(hashSeed(seed, id, 'floors', kk)), dwCommons, dwSharedRooms, homesByTier, decks, tiers, footprint, slotRoom, meta, spread: !!spec.city }); };
  if (spec.city && S > 6) {
    // the map's buildings (opt-in): the fewest club floors that hold the shared rooms. Each extra club floor adds a
    // floor of shared rooms and takes away a floor of homes, so the shortfall falls about linearly with k: two tries
    // give the slope, and the scan starts just below the estimate (a 60-storey tower took 45 tries one floor at a
    // time). The residents' rooms may also stack over more than one club floor.
    const fits = (b) => b.budgetLeft <= COMMONS * b.H * 0.015;
    const b1 = tryK(1);
    if (fits(b1)) built = b1;
    else {
      const b2 = tryK(2);
      const slope = b1.budgetLeft - b2.budgetLeft;
      const est = slope > 1 ? 1 + b1.budgetLeft / slope : 2;
      let from = fits(b2) ? 2 : Math.max(3, Math.floor(est));
      for (k = from; k <= S - 2; k++) { built = tryK(k); if (fits(built)) break; }
    }
    k = built.k;
  } else for (k = 1; k <= Math.max(1, S - 2); k++) {
    const m = S - 1 - k;
    if (m < 1) break;
    built = tryK(k);
    if (built.budgetLeft <= COMMONS * built.H * 0.015) break;
  }
  if (!built) return { ok: false, reason: 'too few storeys for a ground floor, a club floor and a dwelling floor', ms: now() - t0 };
  const m = S - 1 - Math.min(k, Math.max(1, S - 2));
  meta.tiers = { open: Math.round(built.tierArea.open), residents: Math.round(built.tierArea.residents), openShare: Math.round((built.tierArea.open / Math.max(1, built.tierArea.open + built.tierArea.residents)) * 100) / 100 };
  meta.clubFloors = built.k; meta.dwellingFloors = built.m; meta.households = built.H; meta.cars = zone.cars; meta.carsNeeded = cars;
  if (built.budgetLeft > COMMONS * built.H * 0.02) meta.issues.push(`shared rooms fall ${Math.round(built.budgetLeft)} m2 short of the budget: not enough floors`);
  void m;

  // ---- the toolkit building
  const units = {};
  for (const tier of homesByTier) for (const h of tier) if (built.usedUnits.has(h.id)) units[h.id] = emitUnit(h);
  const b = building({
    id, name: spec.name || `Generated ${footprint.name || 'building'}`, phase: 'Generated',
    tagline: `${built.H} homes on ${built.m} floors, ${n} to a floor, from seed ${seed}`,
    description: `Generated by plangen from a ${footprint.name || 'footprint'} of ${Math.round(zone.plateArea)} m2: home band ${D} m deep (${zone.config}), cores ${zone.coreMode === 'centre' ? 'in the centre' : 'in the band'}.`,
    household: null, north: (((spec.north ?? 0) - canon.deg) % 360 + 360) % 360, latitude: spec.latitude ?? 40, storeys: S + 1, sprinklered: true, generated: true,
    plate: built.plate, cores: zone.cores.map((c) => core(c.id, c.kind, roundP(c.shape), { ...(c.cars ? { cars: c.cars } : {}), ...(c.evac ? { evac: true } : {}), ...(c.lobby ? { lobby: true } : {}), ...(c.refuge ? { refuge: true } : {}) })),
    units, floors: built.floors,
  });
  meta.venues = built.venues; meta.openVenues = built.venues.length; meta.venueSwaps = built.swaps; meta.venueExtra = built.extra; meta.unfinished = built.unfinished; meta.padding = built.padding;
  meta.ms = now() - t0;
  meta.turn = canon.deg;
  meta.plateArea = zone.plateArea;
  meta.homes = homesByTier[homesByTier.length - 1].map((h) => ({ id: h.id, hh: h.hh.id, private: h.privateArea, outdoor: h.outdoorArea, corner: h.corner, corners: h.corners, twoExits: h.twoExits, rooms: h.rooms.length, issues: h.issues, archetype: h.archetype, archetypeName: h.archetypeName, plot: h.plot, livability: h.livability ? { ...h.livability, openShare: Math.round(h.livability.openShare * 1000) / 1000, corridorShare: Math.round(h.livability.corridorShare * 1000) / 1000, prospect: Math.round(h.livability.prospect * 10) / 10 } : null }));
  return { ok: true, building: b, meta, zone, homes: homesByTier, reuse: { zr, cars }, hhIds: hhOf.map((h) => h.id), emitUnit, compact: () => compactBuilding(b, zone, homesByTier, built, meta) };
}
/**
 * Turn a footprint so its dominant wall direction lies along x (the validator and the furniture grids work in sheet axes),
 * and move it to positive coordinates. Returns { fp, deg }: deg is the clockwise turn that was taken OUT.
 */
export function canonical(fp) {
  let sx = 0, sy = 0;
  const o = fp.outer;
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const an = Math.atan2(b[1] - a[1], b[0] - a[0]); sx += L * L * Math.cos(4 * an); sy += L * L * Math.sin(4 * an); }
  const th = Math.atan2(sy, sx) / 4;
  const deg = (th * 180) / Math.PI;
  if (Math.abs(deg) < 0.05) return { fp, deg: 0 };
  const ca = Math.cos(-th), sa = Math.sin(-th);
  const R = (p) => [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca];
  let outer = o.map(R), holes = (fp.holes || []).map((h) => h.map(R));
  let x0 = Infinity, y0 = Infinity;
  for (const p of outer) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; }
  const sh = (p) => [Math.round((p[0] - x0) * 1e4) / 1e4, Math.round((p[1] - y0) * 1e4) / 1e4];
  return { fp: { ...fp, outer: outer.map(sh), holes: holes.map((h) => h.map(sh)) }, deg, origin: [x0, y0] };
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function buildFloors(ctx) {
  const { zone, k, m, H, S, mix, seed, id, rnd, dwSharedRooms, homesByTier, decks, tiers, footprint, slotRoom, meta } = ctx;
  const D = zone.D;
  const corrType = zone.corridor.open ? 'gallery' : 'corridor';
  const outer = zone.band.loops[0].pts;
  const basePlate = zone.band.loops.length > 1 ? zone.plateParts : [outer];
  // two tiers: the residents' own rooms (sized by the demand model, never under one bay of 40 m2) and open rooms for the rest
  const residentsN = ctx.residentsPerFloor * m;
  // shared floors are a few generous rooms, not a row of cells: no room under one 6.6 m bay of the band
  const GEN = Math.round(6.6 * D);
  const resRooms = residentsProgramme({ households: H, residents: residentsN, mix }).map((q) => ({ ...q, area: Math.max(GEN, q.area) }));
  const WHY = 'Generated plan: shared rooms are generous on purpose: a whole 6.6 m bay of the band at the least, whatever the demand model asks';
  let budget = COMMONS * H;
  const tierArea = { open: 0, residents: 0 };
  const usedUnits = new Set();

  /** The things every floor has: corridor, core rooms, fans, doors and windows of the cores. */
  const common = (kind) => {
    const f = { spaces: [], doors: [], windows: [], furniture: [], notes: [] };
    f.spaces.push(space('corr', kind === 'ground' && !zone.corridor.open ? 'lobby' : corrType, zone.corridor.parts.map(roundP), { name: kind === 'ground' ? 'Entrance hall' : zone.corridor.open ? 'Garden gallery' : 'Landing', ...(zone.corridor.open ? { open: true } : {}), walk: true }));
    for (const s of zone.coreSpaces) {
      let type = s.type, name = s.name;
      const o = {};
      if (s.atrium && kind === 'ground') { type = 'wintergarden'; name = 'Atrium garden'; o.access = 'residents'; o.serves = 'building'; o.programmeWhy = WHY; o.note = `Under the rooflight, ${S - 1} floors up`; }
      if (s.passage && kind === 'ground') { type = 'lobby'; name = 'Entrance'; }
      if (s.id === 'cstore2' && (kind === 'ground' || kind === 'club')) { type = 'toilets'; name = 'WCs'; }
      f.spaces.push(space(s.id, type, roundP(s.shape), { name, ...o, ...(s.passage ? { walk: true } : {}) }));
      if (s.fan) { const e = s.fan.corridorEdges.slice().sort((p, q) => dist(q[0], q[1]) - dist(p[0], p[1]))[0]; f.doors.push(door(s.id, 'corr', { at: lerp(e[0], e[1], 0.5), w: 0.9, kind: 'sliding' })); }
      if (s.atrium && kind === 'ground') { for (const p of zone.corridor.parts) for (const e of sharedEdges(p, s.shape, 1e-4, 2.4).slice(0, 1)) f.doors.push(door(s.id, 'corr', { at: lerp(e.a, e.b, 0.5), w: 1.8, kind: 'double' })); tierArea.residents += polyArea(s.shape); budget -= polyArea(s.shape); f.furniture.push(...furnishShared('wintergarden', rectOf(s), [], rnd)); }
      if (type === 'toilets') f.furniture.push(...furnishShared('toilets', rectOf(s), [], rnd));
      if (s.id === 'centre' && !s.atrium) { const e = sharedEdges(s.shape, zone.corridor.parts[0], 1e-4, 1.2)[0]; if (e) f.doors.push(door(s.id, 'corr', { at: lerp(e.a, e.b, 0.5), w: 0.9, kind: 'sliding' })); }
    }
    for (const d of zone.coreDoors) {
      if (d.a === 'atrium' || d.b === 'atrium') continue;
      f.doors.push(door(d.a, d.b, { at: d.at, w: d.w, kind: d.kind || 'hinged', ...(d.fire ? { fire: true } : {}) }));
    }
    for (const w of zone.coreWindows) f.windows.push(win(w.room, w.edge, { at: w.at, w: w.w }));
    // light for the landing from the atrium: a glazed screen on each side that faces it
    const at = zone.coreSpaces.find((s) => s.atrium);
    if (at && kind !== 'ground') zone.corridor.parts.forEach((p) => {
      for (const e of sharedEdges(p, at.shape, 1e-4, 2.0)) {
        const i = p.findIndex((a, q) => { const b2 = p[(q + 1) % p.length]; return Math.abs(dist(a, e.a) + dist(e.a, b2) - dist(a, b2)) < 1e-4 && Math.abs(dist(a, e.b) + dist(e.b, b2) - dist(a, b2)) < 1e-4; });
        if (i >= 0) f.windows.push(win('corr', i, { at: lerp(e.a, e.b, 0.5), w: Math.min(4.2, e.len - 1.0), kind: 'full' }));
      }
    });
    // slot rooms: the small rooms either side of each daylit landing
    for (const sl of zone.slots) {
      const a = slotRoom(sl, 'a'), b2 = slotRoom(sl, 'b');
      const mk = (q, type, name, opts = {}) => {
        f.spaces.push(space(q.id, type, roundP(q.shape), { name, ...opts }));
        f.doors.push(door(q.id, sl.passage, { at: q.doorAt, w: 0.9, kind: 'sliding' }));
        if (TYPE_WINDOW.has(type)) f.windows.push(win(q.id, 0, { at: q.winAt, w: Math.min(1.8, q.rect[2] - 0.9) }));
        f.furniture.push(...furnishShared(type, rectOf(q), [{ at: q.doorAt, w: 0.9 }], rnd));
      };
      if (a) { if (kind === 'home') mk(a, 'store', 'Floor store'); else mk(a, 'toilets', 'WCs'); }
      if (b2) {
        if (kind === 'ground') mk(b2, 'bikestore', 'Bikes and prams');
        else if (b2.small) mk(b2, 'store', 'Robot dock');
        else { const pk = SMALL_ROOMS[(sl.idx + (kind === 'club' ? 2 : 0)) % SMALL_ROOMS.length]; mk(b2, pk[0], pk[1], { access: 'residents', serves: kind === 'home' ? 'floor' : 'building', programmeWhy: WHY }); budget -= polyArea(b2.shape); tierArea.residents += polyArea(b2.shape); }
      }
      if (kind === 'ground') f.doors.push(door(sl.passage, 'out', { at: sl.outPt, w: 1.6, kind: 'double' }));
      f.furniture.push({ kind: 'bench', x: 0, y: 0, rot: 270, T: [sl.frame.ex[0], sl.frame.ex[1], sl.frame.ey[0], sl.frame.ey[1], ...addv(sl.frame.o, sl.frame.ex, (sl.spaces[0].rect[0]) + 0.1, sl.frame.ey, 1.2)] });
    }
    return f;
  };

  // ---- dwelling floors: counted first, their small shared rooms are fixed
  const homeFloors = [];
  const perTier = decks.length;
  const tierLevels = [];
  { // split the dwelling levels between the tiers, bottom tier first (the deepest deck)
    let from = k + 1;
    for (let t = 0; t < perTier; t++) { const cnt = t === perTier - 1 ? S - from : Math.max(1, Math.round(m / perTier)); if (from > S - 1) break; tierLevels.push([from, Math.min(S - 1, from + cnt - 1), t]); from += cnt; }
  }
  for (const [from, to, t] of tierLevels) {
    const f = common('home');
    const levels = to - from + 1;
    for (const q of dwSharedRooms) {
      const r = fillInterval(zone, { run: q.cell.run, g0: q.cell.g0, g1: q.cell.g1 }, () => ({ type: q.pick[0], name: q.pick[1], area: 1e9, access: 'residents', serves: 'floor', programmeWhy: WHY, ...(q.garden ? { covered: true, note: 'A planted room open to the air, a floor high' } : {}) }), `sh${dwSharedRooms.indexOf(q)}_`);
      for (const rr of r) { emitSharedRoom(rr, zone, rnd, f); if (!q.garden) { budget -= rr.area * levels; tierArea.residents += rr.area * levels; } }
    }
    // small leftovers that are no use as rooms: stores
    zone.cells.filter((c) => c.kind === 'shared' && c.small).forEach((c, i) => {
      const bp = bandPoly(c.run, c.g0, c.g1, 0, D);
      f.spaces.push(space(`left${i}`, 'store', roundP(bp.poly), { name: 'Store' }));
      const e = []; for (let q = bp.nOuter; q < bp.poly.length - 1; q++) e.push([bp.poly[q], bp.poly[q + 1]]);
      const ee = e.sort((p, q) => dist(q[0], q[1]) - dist(p[0], p[1]))[0];
      if (ee && dist(ee[0], ee[1]) > 1.2) f.doors.push(door(`left${i}`, 'corr', { at: lerp(ee[0], ee[1], 0.5), w: 0.9, kind: 'sliding' }));
    });
    // the slot rooms counted for every level of this floor type (common() counted one)
    const slotCommons = zone.slots.reduce((s, sl) => { const b2 = slotRoom(sl, 'b'); return s + (b2 && !b2.small ? polyArea(b2.shape) : 0); }, 0);
    budget -= slotCommons * (levels - 1); tierArea.residents += slotCommons * (levels - 1);
    const homes = homesByTier[t];
    for (const h of homes) usedUnits.add(h.id);
    const deck = decks[t];
    // on a stepped tier the roof of the floor below is a garden deck: in front of a shared room it is a shared garden
    if (deck) zone.cells.filter((c) => c.kind === 'shared').forEach((c, i) => {
      const bp = bandPoly(c.run, c.g0, c.g1, -deck, 0);
      f.spaces.push(space(`deck${i}`, 'skypark', roundP(bp.poly), { name: 'Garden deck', covered: levels > 1 }));
    });
    const plate = deck ? [zone.band.loops[0].pts.map((_, j) => zone.band.loops[0].off(j, -deck))] : basePlate;
    homeFloors.push(floor({
      serves: 'floor', id: perTier > 1 ? `home${t + 1}` : 'home', name: perTier > 1 ? `Dwelling floors, tier ${t + 1}${deck ? ` (decks ${deck} m)` : ''}` : 'Dwelling floors', levels: [from, to], height: FLOOR_H, plate: plate.map(roundP),
      description: `${homes.length} homes round ${zone.coreMode === 'centre' ? 'a central core' : `${zone.slots.length} daylit landings`}.`,
      units: homes.map((h) => place(h.id, { at: [h.bbox.x0, h.bbox.y0], label: `Home ${h.index + 1}` })),
      spaces: f.spaces, doors: f.doors, windows: f.windows, furniture: f.furniture, notes: f.notes,
    }));
  }

  // ---- ground and club floors (phase H6, src/plangen/venues.js): the residents' rooms, whole standard venues of the city
  // model and a seeded assortment of long-tail venues, each floor a type of its own and named by what is on it
  const bandOf = (fr) => (fr.cyclic ? runArea(fr.run, 0, D) : bandArea(fr.run, fr.g0, fr.g1, 0, D));
  const capClub = zone.free.reduce((s, fr) => s + bandOf(fr), 0);
  const capGround = Math.max(0, capClub - (zone.slots.length ? 0 : D * 6.6) - D * 5.4);
  const slotA = zone.slots.reduce((q, sl) => { const b2 = slotRoom(sl, 'b'); return q + (b2 && !b2.small ? polyArea(b2.shape) : 0); }, 0);
  const atriumA = zone.coreSpaces.filter((s) => s.atrium).reduce((q, s) => q + polyArea(s.shape), 0);
  const levelsV = levelsFor(k, capGround, capClub);
  const pbb = bbox(outer);
  const straight = Math.min(Math.max(...zone.free.map((fr) => (fr.cyclic ? fr.run.G / 4 : fr.g1 - fr.g0))), Math.max(pbb.w, pbb.h));
  const minRoom = Math.max(40, Math.round(3.4 * D));
  const P = venueProgramme({ seed, id, budget: budget - k * slotA - atriumA, residents: resRooms, levels: levelsV, minRoom, footprint: [straight, D] });
  const counted = [], fillers = [];
  const mkShared = (L) => {
    const kind = L.ground ? 'ground' : 'club';
    const fid = L.ground ? 'ground' : k > 1 ? `club${L.level}` : 'club';
    const f = common(kind);
    f.furnOf = new Map();
    let lobbyDone = kind !== 'ground' || zone.slots.length > 0, storeDone = kind !== 'ground', n = 0;
    const filler = kind === 'ground' ? { type: 'store', name: 'Stores and plant', filler: 1 } : { type: 'skypark', name: 'Sky garden', filler: 1, covered: true, note: 'Open to the air' };
    for (const fr of zone.free) {
      const rooms = fillInterval(zone, fr, (rem) => {
        if (!lobbyDone) { lobbyDone = true; return { type: 'lobby', name: 'Entrance hall', area: Math.min(rem, D * 6.6), lobby: 1 }; }
        if (!storeDone) { storeDone = true; return { type: 'bikestore', name: 'Bikes, prams and deliveries', area: Math.min(rem, D * 5.4), overhead: 1 }; }
        // what is left: a sky garden, or a store if it is too small to be a garden anyone would sit in (a scrap of
        // sky garden would be read as the building's only play space)
        return nextRoom(P, L, rem, budget) || (rem < 60 && kind !== 'ground' ? { type: 'store', name: 'Store', filler: 1, area: rem } : { ...filler, area: rem });
      }, `${fid}_${n++}_`, (r) => {
        const sp = r.spec;
        if (sp.item) {
          r.rc = roomRect(r.run, r);
          const fin = placedRoom(P, L, sp, r.area, [r.rc.W, r.rc.H]);
          const { item: _i, maxArea: _m, ...rest } = sp;
          if (!fin) r.spec = { ...rest, type: 'lounge', name: 'Common room', access: 'residents', serves: 'building', programmeWhy: WHY };
          else if (fin.access === 'residents') r.spec = { ...rest, access: 'residents', serves: 'building', programmeWhy: WHY };
          else r.spec = { ...rest, ...fin };
        }
        if (!r.spec.filler && !r.spec.overhead && !r.spec.lobby) { budget -= r.area; tierArea[r.spec.access === 'open' ? 'open' : 'residents'] += r.area; }
      });
      // a sleeping room that still ends up beside a loud one declares its wall
      rooms.forEach((r, i) => {
        const nb = [rooms[i - 1], rooms[i + 1], fr.cyclic && i === 0 ? rooms[rooms.length - 1] : null, fr.cyclic && i === rooms.length - 1 ? rooms[0] : null].filter((q) => q && q !== r);
        if (isSleep(r.spec.type) && nb.some((q) => isLoud(q.spec.type))) r.spec = { ...r.spec, buffer: 'Twin-leaf party wall: two 100 mm blockwork leaves, 75 mm cavity, no ties' };
      });
      for (const r of rooms) {
        if (r.spec.lobby) {
          f.spaces.push(space(r.id, 'lobby', roundP(r.poly), { name: r.spec.name, walk: true }));
          // the front door in the middle of its longest facade edge
          let best = null;
          for (let i = 0; i < r.nOuter - 1; i++) { const Lx = dist(r.poly[i], r.poly[i + 1]); if (!best || Lx > best.L) best = { L: Lx, at: lerp(r.poly[i], r.poly[i + 1], 0.5) }; }
          f.doors.push(door(r.id, 'out', { at: best.at, w: 1.8, kind: 'double' }));
          f.furniture.push(...furnishShared('lobby', roomRect(r.run, r), [{ at: best.at, w: 1.8 }], rnd));
          continue;
        }
        emitSharedRoom(r, zone, rnd, f);
        const spObj = f.spaces.find((q) => q.id === r.id);
        if (r.spec.filler) fillers.push({ sp: spObj, area: r.area }); else if (!r.spec.overhead) counted.push({ sp: spObj, area: r.area, f, rec: r.spec.rec || null });
        if (r.spec.rec) r.spec.rec.sp = spObj;
      }
    }
    // what this level did not take goes on to the next one built
    P.spill.unshift(...L.items.splice(0));
    const height = L.ground ? FLOOR_H_.ground : L.double ? FLOOR_H_.double : FLOOR_H_.club;
    return floor({ id: fid, name: fid, levels: L.level, serves: 'building', height, plate: basePlate.map(roundP), description: '', spaces: f.spaces, doors: f.doors, windows: f.windows, furniture: f.furniture, notes: f.notes,
      acoustic: 'Floating floors and a 400 mm service void over every shared room; the floors above sit on resilient bearings' });
  };
  // the top shared floor first (the residents' rooms), then the ground floor, then upwards: what is left over is a sky garden
  // on the last floor built, just under the residents' floor
  const buildOrder = [levelsV[levelsV.length - 1], ...levelsV.slice(0, -1)];
  const sharedFloors = new Map();
  for (const L of buildOrder) { sharedFloors.set(L.level, mkShared(L)); L.built = true; }
  const floors = levelsV.map((L) => sharedFloors.get(L.level));
  floors.push(...homeFloors);
  // ---- trim: walls land on legal positions, not on the budget, so the last room can leave the total a few per cent out.
  // Retype whole rooms (a shared room becomes a store, or a sky garden becomes a lounge) until the total is within 1%.
  // A room of a city-model venue is never trimmed (the venue is whole).
  {
    const tol = COMMONS * H * 0.012;
    for (let it = 0; it < 6 && Math.abs(budget) > tol; it++) {
      if (budget < 0) {
        const X = -budget;
        const c = counted.filter((q) => !q.done && q.area <= X + tol && !(q.rec && q.rec.kind === 'demand')).sort((p, q) => Math.abs(p.area - X) - Math.abs(q.area - X))[0];
        if (!c) break;
        tierArea[c.sp.access === 'open' ? 'open' : 'residents'] -= c.area;
        c.done = true; c.sp.type = 'store'; c.sp.name = 'Store rooms';
        for (const key of ['access', 'serves', 'zone', 'note', 'host', 'occupancy', 'basis', 'venue', 'capacity', 'count', 'compartment', 'programmeWhy']) delete c.sp[key];
        if (c.rec) c.rec.trimmed = true;
        const gone = new Set((c.f.furnOf && c.f.furnOf.get(c.sp.id)) || []);
        if (gone.size) { const keep = c.f.furniture.filter((it) => !gone.has(it)); c.f.furniture.length = 0; c.f.furniture.push(...keep); }
        budget += c.area;
      } else {
        const c = fillers.filter((q) => !q.done && q.area <= Math.min(250, budget + tol)).sort((p, q) => Math.abs(p.area - budget) - Math.abs(q.area - budget))[0];
        if (!c) break;
        tierArea.residents += c.area; c.sp.access = 'residents'; c.sp.serves = 'building'; c.sp.programmeWhy = WHY;
        c.done = true; c.sp.type = 'lounge'; c.sp.name = 'Garden room'; delete c.sp.covered; c.sp.note = 'Glazed in: a winter room';
        budget -= c.area;
      }
    }
  }
  P.rooms = P.rooms.filter((r) => !r.trimmed);
  // ---- the city-model venues are whole: the count of standard venues is what was drawn
  for (const it of P.demand.values()) {
    const recs = P.rooms.filter((r) => r.kind === 'demand' && r.it === it);
    const drawn = recs.reduce((s, r) => s + r.area, 0), std = it.b.standardM2;
    if (!recs.length) continue;
    let c = it.count;
    if (drawn < c * std * 0.85 || drawn > c * std * 1.25) c = Math.max(1, Math.round(drawn / std));
    if (drawn >= c * std * 0.85 && drawn <= c * std * 1.25) { it.count = c; for (const r of recs) if (r.sp) r.sp.count = c; continue; }
    // too little of it was drawn to be a whole venue: its rooms become the residents'
    P.unfinished = (P.unfinished || 0) + 1;
    for (const r of recs) { if (!r.sp) continue; tierArea.open -= r.area; tierArea.residents += r.area; r.sp.access = 'residents'; r.sp.serves = 'building'; r.sp.programmeWhy = WHY; for (const key of ['basis', 'venue', 'count', 'zone']) delete r.sp[key]; r.kind = 'residents'; }
  }
  // ---- each shared floor is named by what is on it
  for (const L of levelsV) {
    const fl = sharedFloors.get(L.level), here = P.rooms.filter((r) => r.level === L.level);
    fl.name = floorTitle(here, L.ground) + (L.double ? ' (double height)' : '');
    const v = venueList({ rooms: here });
    fl.description = v.length ? `${v.map((q) => `${q.name}: ${q.holds}`).join('; ')}.` : 'The residents’ own rooms, chosen by their vote.';
  }
  const venues = venueList(P);
  // ---- roof
  {
    const sp = [];
    zone.cells.forEach((c, i) => { const bp = bandPoly(c.run, c.g0, c.g1, 0, D); sp.push(space(`roof${i}`, 'roofgarden', roundP(bp.poly), { name: i % 2 ? 'Roof orchard' : 'Roof garden' })); });
    sp.push(space('roofwalk', 'roofgarden', zone.corridor.parts.map(roundP), { name: 'Roof walk', walk: true }));
    for (const s of zone.coreSpaces) if (!s.passage && !s.atrium) sp.push(space(s.id, 'plant', roundP(s.shape), { name: 'Plant' }));
    for (const s of zone.coreSpaces) if (s.passage) sp.push(space(s.id, 'roofgarden', roundP(s.shape), { name: 'Roof landing', walk: true }));
    for (const s of zone.coreSpaces) if (s.atrium) sp.push(space(s.id, 'atrium', roundP(s.shape), { name: 'Rooflight' }));
    for (const sl of zone.slots) for (const q of sl.rooms) sp.push(space(q.id, 'pv', roundP(q.shape), { name: 'Solar roof' }));
    const fu = [];
    zone.cells.forEach((c) => { const bp = bandPoly(c.run, c.g0, c.g1, 0, D); fu.push(...furnishShared('roofgarden', roomRect(c.run, { poly: bp.poly, g0: c.g0, g1: c.g1 }), [], rnd)); });
    floors.push(floor({ id: 'roof', name: 'Roof', levels: S, height: 3.0, roof: true, plate: basePlate.map(roundP), description: 'Gardens, growing beds and solar roof.', spaces: sp, doors: [], windows: [], furniture: fu }));
  }
  return { floors, budgetLeft: budget, k, m, H, usedUnits, plate: basePlate.map(roundP), tierArea, venues, swaps: P.swaps, extra: P.extra || 0, unfinished: P.unfinished || 0, padding: Math.round(P.padding) };
}
/** Shared rooms other communities come to (HOMES_SPEC, "Two kinds of shared space"); everything else is the residents' own. */
export const OPEN_TYPES = new Set(['restaurant', 'cafe', 'bar', 'spa', 'pool', 'sauna', 'makerspace', 'rehearsal', 'hallroom', 'library', 'clinic', 'playground', 'nursery', 'growing', 'gym', 'climbing', 'cinema', 'shop', 'market', 'theatre', 'classroom']);
const CATCHMENT = 3000; // people within a five-minute walk that an open room is declared for (a placeholder until src/services.js sizes it)
const loudOf = (t) => (TYPES[t] && TYPES[t].loud) || 0;
const isLoud = (t) => loudOf(t) >= 1;
const isSleep = (t) => !!(TYPES[t] && TYPES[t].sleep);
const TYPE_WINDOW = new Set(['lounge', 'library', 'cowork', 'toylibrary', 'sharedlaundry', 'bikestore']);
const addv = (o, ex, x, ey, y) => [o[0] + ex[0] * x + ey[0] * y, o[1] + ex[1] * x + ey[1] * y];
/** The furnishing rectangle of a core-zone space that carries { frame, rect: [x, y, w, h] }. */
function rectOf(s) {
  if (!s.frame || !s.rect) return { fr: { o: [0, 0], ex: [1, 0], ey: [0, 1] }, W: 0, H: 0, m: [1, 0, 0, 1, 0, 0] };
  const [x, y, w, h] = s.rect, ins = 0.1;
  const o = addv(s.frame.o, s.frame.ex, x + ins, s.frame.ey, y + ins);
  const fr = { o, ex: s.frame.ex, ey: s.frame.ey };
  return { fr, W: w - 2 * ins, H: h - 2 * ins, m: [fr.ex[0], fr.ex[1], fr.ey[0], fr.ey[1], o[0], o[1]] };
}

// ---------------------------------------------------------------- the compact form for the map

/**
 * A small record the map can draw a cutaway from without the toolkit: integer centimetres, flat arrays.
 * { v, id, seed, h (floor height cm), outline: [x, y, ...], floors: [{ id, from, to, kind, spaces: [[typeCode, x, y, ...]], homes: [{ o: [...], r: [[typeCode, x, y, ...]] }], cores: [[kindCode, x, y, ...]] }], types: [...] }
 */
export function compactBuilding(b, zone, homesByTier, built, meta) {
  const types = [], tix = new Map();
  const T = (t) => { if (!tix.has(t)) { tix.set(t, types.length); types.push(t); } return tix.get(t); };
  const q = (poly) => poly.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]);
  const unitRooms = new Map();
  for (const tier of homesByTier) for (const h of tier) unitRooms.set(h.id, { o: q(h.outline), hh: h.hh.id, r: h.rooms.map((r) => [T(r.type), ...q(r.poly)]) });
  const floors = b.floors.map((fl) => {
    const lv = Array.isArray(fl.levels) ? fl.levels : [fl.levels, fl.levels];
    return {
      id: fl.id, from: lv[0], to: lv[1], kind: fl.roof ? 'roof' : fl.units && fl.units.length ? 'home' : 'shared', hcm: Math.round((fl.height || 3.6) * 100),
      plate: (fl.plate || b.plate).map(q),
      spaces: (fl.spaces || []).flatMap((s) => s.parts.map((p) => [T(s.type), ...q(p)])),
      homes: (fl.units || []).map((pl) => pl.unit),
    };
  });
  return {
    v: 1, id: b.id, seed: meta.seed, households: meta.households, storeys: b.storeys, outline: q(zone.band.loops[0].pts), holes: zone.band.loops.slice(1).map((l) => q(l.pts)),
    cores: b.cores.map((c) => [c.kind === 'stair' ? 0 : c.kind === 'lift' ? 1 : 2, ...q(c.shape)]), types, units: Object.fromEntries(unitRooms), floors,
  };
}

/** Pack a compact record into one Int16Array-backed buffer plus a small JSON header (for transfer from a worker). */
export function packCompact(c) {
  const nums = [];
  const refs = (arr) => { const at = nums.length; nums.push(...arr); return [at, arr.length]; };
  const head = {
    v: c.v, id: c.id, seed: c.seed, households: c.households, storeys: c.storeys, types: c.types, outline: refs(c.outline), holes: c.holes.map(refs), cores: c.cores.map((k) => [k[0], ...refs(k.slice(1))]),
    units: Object.fromEntries(Object.entries(c.units).map(([id, u]) => [id, { hh: u.hh, o: refs(u.o), r: u.r.map((r) => [r[0], ...refs(r.slice(1))]) }])),
    floors: c.floors.map((f) => ({ id: f.id, from: f.from, to: f.to, kind: f.kind, hcm: f.hcm, plate: f.plate.map(refs), spaces: f.spaces.map((s) => [s[0], ...refs(s.slice(1))]), homes: f.homes })),
  };
  return { head, data: Int16Array.from(nums) };
}
export { PRIVATE, bbox as _bbox };
