// plangen: the public entry points.
//   generate(spec, { repair })      a building for a footprint, validated, with a cheap repair loop
//   generateForCity(rec, opts)      the same for one building record of the city map (deterministic from its id)
//   classifyHomes(result)           the honest split: would live there / awkward but valid / broken
// Everything here is a pure function of its arguments; nothing touches the DOM, so it runs in a Web Worker.
import { validateBuilding, validateUnit } from '../homes/validate.js';
import { livability, livabilityLegacy, fitArchetype, chooseHome, plotKind, plotShape, setScoreMode } from './archetypes/engine.js';
import { ARCHETYPES, archetypeById } from './archetypes/index.js';
import { generateBuilding } from './building.js';
import { footprintFromCity, makeFootprint, SHAPES, SHAPE_IDS, BASE_SIZE } from './footprints.js';
import { hashSeed } from './poly.js';
import { HOUSEHOLDS, HOUSEHOLD_IDS, MIXES } from './programme.js';

export { generateBuilding, makeFootprint, footprintFromCity, SHAPES, SHAPE_IDS, BASE_SIZE, HOUSEHOLDS, HOUSEHOLD_IDS, MIXES };

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const tally = (list) => { const m = {}; for (const e of list) m[e.rule] = (m[e.rule] || 0) + 1; return m; };

/** Which home a validator message is about: 'H3' from "unit H3", or from "unit Home 3:" in a floor message. */
export function homeOf(msg) {
  let m = /^unit (H\d+)/.exec(msg.where || '');
  if (m) return m[1];
  m = /unit Home (\d+)/.exec(msg.msg || '') || /^Home (\d+)/.exec(msg.msg || '');
  return m ? `H${m[1]}` : null;
}

/** Things tried, in order, on a home whose plan has validator errors. Each is an option set for layoutHome(). */
const HOME_VARIANTS = (h) => [
  ...(h.archetype && h.archetype !== 'generic' ? [{ skip: [h.archetype] }, { arch: 'generic' }] : []),
  { xArm: 1 - h.xArm }, { lean: true }, { lean: true, xArm: 1 - h.xArm }, { noSuite: true }, { anchor: 'mid' }, { anchor: 'mid', lean: true },
  { hh: h.hh.id === 'couple' ? 'single' : 'couple', lean: true }, { hh: 'single', lean: true, noSuite: true },
];
/** Things tried on a building whose floors have validator errors (escape distances, stair spacing, the commons budget). */
const ZONING_VARIANTS = [{ reachMax: 22 }, { reachMax: 38 }, { depths: [13.5, 12.9, 14.1, 12.3, 14.7] }, { depths: [11.7, 12.3, 12.9], reachMax: 24 }, { c: 2.1 }, { depths: [14.1, 14.7, 15.3], reachMax: 24 }];

/**
 * Generate a building and (by default) repair it, using the toolkit validator's rules as the fitness function:
 *  1. each home with errors is laid out again with other options (arms swapped, a leaner programme, no suite, the
 *     living room in the middle instead of the corner, another household) and the first clean variant is kept;
 *  2. if the floors still have errors, the zoning is tried again with other stair spacing and depths.
 * Returns { ok, building, meta, zone, homes, validation: { before, after }, repairs, ms: { generate, validate, repair } }.
 */
export function generate(spec, { repair = true, maxZoning = 3, validate = true, ignore = null } = {}) {
  // `ignore`: rules the caller does not ask the repair loop to chase (src/plangen/city.js: see TOLERATED there)
  const nErr = (v) => (ignore ? v.errors.filter((e) => !ignore.has(e.rule)).length : v.errors.length);
  const t0 = now();
  let res = generateBuilding(spec);
  const ms = { generate: now() - t0, validate: 0, repair: 0 };
  if (!res.ok) return { ...res, ms };
  if (!validate) return { ...res, ms };
  let t = now();
  const before = validateBuilding(res.building);
  ms.validate = now() - t;
  const summary = (v) => ({ errors: v.errors.length, warnings: v.warnings.length, byRule: tally(v.errors), warnByRule: tally(v.warnings) });
  const out = { validation: { before: summary(before) }, repairs: [] };
  let cur = before;
  if (repair && nErr(before)) {
    t = now();
    // ---- 1. homes
    const fixHomes = (r, v) => {
      // only errors on the unit itself can be mended by planning the home again; floor-level ones are for the zoning
      const bad = new Set(v.errors.filter((e) => /^unit /.test(e.where || '')).map(homeOf).filter(Boolean));
      if (!bad.size) return null;
      const homeOpts = { ...(r.spec.homeOpts || {}) };
      let changed = false;
      for (const h of r.res.homes[0]) {
        if (!bad.has(h.id.replace(/t\d+$/, ''))) continue;
        const unitErrs = (hOpts) => {
          const g = generateBuilding({ ...r.spec, reuse: r.res.reuse, homeOpts: { ...homeOpts, [h.index]: hOpts } });
          if (!g.ok) return null;
          const u = g.building.units[h.id] || Object.values(g.building.units)[h.index];
          return { n: validateUnit(u, { minOutdoorDepth: 2.4 }).errors.length, issues: g.homes[0][h.index].issues.length };
        };
        let best = null;
        for (const vopt of HOME_VARIANTS(h)) {
          const e = unitErrs(vopt);
          if (!e) continue;
          if (!best || e.n < best.n) best = { ...e, opt: vopt };
          if (e.n === 0) break;
        }
        if (best) { homeOpts[h.index] = best.opt; changed = true; out.repairs.push({ home: h.id, with: best.opt, unitErrorsLeft: best.n }); }
      }
      return changed ? homeOpts : null;
    };
    let state = { spec, res };
    const ho = fixHomes(state, cur);
    if (ho) {
      const spec2 = { ...spec, reuse: res.reuse, homeOpts: ho };
      const r2 = generateBuilding(spec2);
      if (r2.ok) { const v2 = validateBuilding(r2.building); if (nErr(v2) <= nErr(cur)) { res = r2; cur = v2; state = { spec: spec2, res }; } }
    }
    // ---- 2. zoning
    if (nErr(cur)) {
      let tries = 0;
      for (const zv of ZONING_VARIANTS) {
        if (tries++ >= maxZoning || !nErr(cur)) break;
        const spec3 = { ...spec, zoning: { ...(spec.zoning || {}), ...zv }, homeOpts: undefined, reuse: undefined };
        let r3 = generateBuilding(spec3);
        if (!r3.ok) continue;
        let v3 = validateBuilding(r3.building);
        const ho3 = nErr(v3) ? fixHomes({ spec: spec3, res: r3 }, v3) : null;
        if (ho3) { const r4 = generateBuilding({ ...spec3, reuse: r3.reuse, homeOpts: ho3 }); if (r4.ok) { const v4 = validateBuilding(r4.building); if (nErr(v4) <= nErr(v3)) { r3 = r4; v3 = v4; } } }
        // fewer errors wins, but not at the price of homes; at equal errors keep the plan with more homes
        if ((nErr(v3) < nErr(cur) && r3.meta.households >= res.meta.households * 0.85) || (nErr(v3) === nErr(cur) && r3.meta.households > res.meta.households)) { res = r3; cur = v3; out.repairs.push({ zoning: zv, errorsLeft: nErr(v3) }); }
      }
    }
    ms.repair = now() - t;
  }
  out.validation.after = summary(cur);
  return { ...res, ...out, report: cur, ms };
}

// ---------------------------------------------------------------- the honest split

/**
 * Sort every home of a generated building into one of three classes, with reasons. The middle class is defined by how
 * the home would be to live in (the livability measures of archetypes/engine.js), not only by what the validator allows.
 *  broken            the validator has an error on the home or on its place on the floor (no window, a room that cannot
 *                    be reached, area off by more than 1%, no escape, no outdoor room ...), or no bathroom or front door.
 *  awkward but valid no errors, but at least one of:
 *                      reads as an office: corridor over 12% of the home, or more than 12 doors off the halls;
 *                      no real open-plan living (under 22% of the home) or nothing but (over 55%);
 *                      the longest view inside under 11 m; the main living space lit from one side with no glass to the loggia;
 *                      the main bedroom less than a door and a half from the front door; the kitchen not open to the table;
 *                      fewer than two rooms with a door that shuts; fewer bedrooms than the household needs;
 *                      a livability score under 70 of 100;
 *                      and the practical ones kept from before: a blocked room or bed, a kitchen with no working triangle,
 *                      a habitable room under 2.4 m wide, storage under 8%, a loggia over 64 m2, three or more pieces of
 *                      furniture that cannot be walked up to.
 *  would live there  none of the above.
 */
export function classifyHomes(result) {
  const v = result.report;
  const errBy = new Map(), warnBy = new Map();
  for (const e of v.errors) { const h = homeOf(e); if (h) (errBy.get(h) || errBy.set(h, []).get(h)).push(e.rule); }
  for (const w of v.warnings) { const h = homeOf(w); if (h) (warnBy.get(h) || warnBy.set(h, []).get(h)).push(w); }
  const out = [];
  for (const h of result.homes[result.homes.length - 1]) {
    const id = h.id.replace(/t\d+$/, '');
    const m = v.metrics.units[h.id] || {};
    const errs = errBy.get(id) || [], warns = warnBy.get(id) || [];
    const L = h.livability || livability(h);
    const LL = h.livabilityLegacy || livabilityLegacy(h);
    const judge = (L, honest) => {
      const reasons = [];
      if (errs.length || h.issues.some((q) => /no bathroom|front door|no arrangement/.test(q))) return { cls: 'broken', reasons: [...new Set(errs), ...h.issues.filter((q) => /no bathroom|front door|no arrangement/.test(q))] };
      const beds = h.rooms.filter((r) => r.type === 'bedroom' || r.type === 'guest').length;
      const needBeds = 1 + (h.hh.children || 0);
      const count = (r) => warns.filter((q) => q.rule === r).length;
      const A = (cond, why) => { if (cond) reasons.push(why); };
      A(L.corridorShare > 0.12, 'corridor is over 12% of the home');
      A(L.hallDoors > 12, 'more than 12 doors off the halls');
      if (honest) A(L.longestRun > 12, 'a corridor run over 12 m past closed doors');
      A(L.openShare < 0.22, 'under 22% of the home is open-plan living');
      A(L.openShare > 0.55, 'over 55% of the home is one open room');
      A(L.prospect < 11, 'longest view inside under 11 m');
      A(L.dualAspect === 0, 'main living space lit from one side, no glass to the loggia');
      A(L.privacyDepth < 1.5, 'main bedroom close behind the front door');
      A(L.kitchenTableOutdoor === 0 || !h.rooms.some((r) => r.type === 'dining'), 'kitchen not open to a table');
      A(L.closed < 2, 'fewer than two rooms with a door that shuts');
      A(beds < needBeds, 'fewer bedrooms than the household needs');
      A(L.score < 70, 'livability score under 70');
      A(count('room-blocked') > 0 || count('bed-access') > 0, 'a blocked room or bed');
      A(count('work-triangle') > 0, 'kitchen work triangle missing or out of range');
      A(warns.some((q) => q.rule === 'room-proportion' && /narrower/.test(q.msg)), 'a habitable room under 2.4 m wide');
      A(count('storage') > 0, 'storage under 8%');
      A(h.rooms.filter((r) => r.type === 'terrace' && r.strip !== 'deck').reduce((q, r) => q + r.area, 0) > 64, 'loggia over 64 m2');
      A(count('blocked-furniture') + count('window-blocked') >= 3, 'several pieces of furniture or windows cannot be walked up to');
      return { cls: reasons.length ? 'awkward' : 'good', reasons };
    };
    const { cls, reasons } = judge(L, true);
    const old = judge(LL, false);
    const r1 = (x) => Math.round(x * 1000) / 1000;
    out.push({ id: h.id, hh: h.hh.id, cls, reasons, archetype: h.archetype || 'generic', plot: h.plot || null, corner: h.corner, dualAspect: (m.dualAspect || []).length > 0, livingDual: !warns.some((q) => q.rule === 'living-one-side'), privateDeviation: m.privateDeviation ?? null, storageShare: m.storageShare ?? null, litShare: m.litShare ?? null, noWindow: (m.noWindow || []).length,
      livability: L.score, openShare: r1(L.openShare), corridorShare: r1(L.corridorShare), hallDoors: L.hallDoors, longestRun: Math.round((L.longestRun || 0) * 10) / 10, sizeFaults: L.sizeFaults || 0, legacy: { cls: old.cls, reasons: old.reasons, livability: LL.score, openShare: r1(LL.openShare), corridorShare: r1(LL.corridorShare), hallDoors: LL.hallDoors }, prospect: Math.round(L.prospect * 10) / 10, refuge: !!L.refuge, privacyDepth: L.privacyDepth, kitchenTableOutdoor: L.kitchenTableOutdoor, groups: L.groups });
  }
  return out;
}

// ---------------------------------------------------------------- the city

/**
 * Generate the building behind one record of the city map. rec: { id (the map's stable building id), form, hu, hv, angle,
 * wing, floors, households (optional), mix (optional) }. The seed is the hash of the id, so a building is the same every time.
 */
export function generateForCity(rec, opts = {}) {
  const fp = footprintFromCity(rec);
  const seed = hashSeed('city', rec.id);
  const mixes = Object.keys(MIXES);
  const mix = rec.mix || mixes[seed % mixes.length];
  return generate({ id: `city-${String(rec.id).replace(/[^a-z0-9]+/gi, '-')}`, name: rec.name || `Building ${rec.id}`, footprint: fp, storeys: Math.max(3, Math.min(rec.floors || 12, opts.maxStoreys || 220)), mix, seed, north: 0 }, opts);
}

export { livability, livabilityLegacy, setScoreMode, fitArchetype, chooseHome, plotKind, plotShape, ARCHETYPES, archetypeById };
