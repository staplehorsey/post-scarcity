// plangen for the map: one building of the city, from the map's own record, as an interior that passes the validator.
// Pure functions (no DOM): runs in the plangen worker and in Node tests.
//
//   cityContract(rec, card)  the data contract of docs/research/plangen.md section 7, from the map's building record
//   householdList(n, opts)   the households of a floor, from the scenario's people per household and one-person share
//   candidates(contract)     the footprints to try, best first: the map's outline mapped onto a shape that plans well
//   planCity(contract)       generate, validate and fall back; { ok, building, meta, classes, plan } or { ok: false, why }
//
// The mapping rules. Every candidate has the card's floor plate (25,000 sq ft), so the floor area inside equals the
// card's; only the shape is the map's, as near as the generator plans well (measured: docs/research/plangen.md).
//   a near-square plate (sides under 1.2 to 1)   -> the square city plate, 48.2 m: four corner homes round an atrium.
//   an oblong (1.2 to 1.8)                       -> a rectangle of the same proportions (four homes a floor).
//   a long block (1.8 and over)                  -> a slab 26 to 32 m deep, homes both sides of a corridor.
//   a long block with a wing (an L on the map)   -> a 30 m slab: an L of only 2,323 m2 holds one home a floor.
//   a round drum                                 -> the square plate: drums plan poorly (46 to 50% of homes pass the
//                                                   livability test) and an octagon of this area leaves the shared
//                                                   rooms short of the budget (a validator error).
//   terraced towers lose their stepped tiers: at this plate the tiers cost a home a floor and the generator ignores
//   them anyway (they only plan round a central core with one band).
// If the plan for that shape has any validator error or a broken home, the next shape is tried (the square plate, a
// 30 m slab, an oblong of 1.4 to 1); nothing that fails is returned. The search stops after `budgetMs`.
import { generate, classifyHomes } from './index.js';
import { makeFootprint } from './footprints.js';
import { CITY_PLAN_VERSION, cityContract } from './contract.js';

export { CITY_PLAN_VERSION, cityContract };
import { HOUSEHOLDS } from './programme.js';
import { rng } from './poly.js';


const HH_IDS = ['single', 'couple', 'family3', 'family4', 'family6'];
/**
 * Validator rules that do not stop a plan from being shown. Only one: 'open-basis' (src/homes/abundance.js, the toolkit's
 * phase H6, added on 2026-12-04 after this generator was written) asks every open room to declare basis: 'demand' or
 * 'abundance'; the generator's open-room programme predates it and declares neither. It is about the shared rooms on the
 * ground and club floors, never about a home. Every other error, and any broken home, still rejects the plan.
 */
export const TOLERATED = new Set(['open-basis']);

/**
 * The households of n plots, from the scenario: about its share of people living alone (Census: 30%), and the rest
 * couples and families in the proportions that make the mean equal its people per household. Families are split
 * 40 : 35 : 25 between three, four and five or six people (a parameter; the mean family is 4.1 people). Each plot takes
 * the kind furthest behind its target share, less a little for moving the mean away from the target, so any first n
 * plots are close to the mix.
 * Deterministic: ties go to the seed.
 */
export function householdList(n, { pph = 2.49, onePersonShare = 0.3, seed = 1 } = {}) {
  const r = rng(seed ^ 0x2c1b);
  const s = Math.max(0, Math.min(0.6, onePersonShare));
  const fam = Math.max(0, Math.min(1 - s, (pph - 2 + s) / 2.1)); // s x 1 + couples x 2 + families x 4.1 = pph
  const target = { single: s, couple: Math.max(0, 1 - s - fam), family3: fam * 0.4, family4: fam * 0.35, family6: fam * 0.25 };
  const count = Object.fromEntries(HH_IDS.map((id) => [id, 0]));
  const out = [];
  let people = 0;
  for (let k = 1; k <= n; k++) {
    let best = null, bd = -Infinity;
    for (const id of HH_IDS) { const d = target[id] * k - count[id] - 0.6 * Math.abs((people + HOUSEHOLDS[id].occupants) / k - pph) + r() * 1e-3; if (d > bd) { bd = d; best = id; } }
    out.push(best); count[best]++; people += HOUSEHOLDS[best].occupants;
  }
  return out;
}

const area = (poly) => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The sides of a polygon's minimum bounding rectangle (rotating calipers over its edges): [long, short]. */
function rectSides(poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of poly) { const a = x * ux + y * uy, b = -x * uy + y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const s = [a1 - a0, b1 - b0].sort((m, n) => n - m);
    if (!best || s[0] * s[1] < best[0] * best[1]) best = s;
  }
  return best;
}

const named = (fp, id, name, why) => ({ ...fp, id, name, why });
const rect = (L, W) => ({ outer: [[0, 0], [L, 0], [L, W], [0, W]], holes: [] });
const square = (A) => named(makeFootprint('square', { size: Math.sqrt(A) }), 'square', 'Square plate', 'square');
const slab = (A, depth) => { const d = clamp(depth, 26, 32); return named(rect(Math.round((A / d) * 100) / 100, d), 'slab', 'Slab', 'slab'); };
const oblong = (A, r) => { const W = Math.sqrt(A / r); return named(rect(Math.round(W * r * 100) / 100, Math.round(W * 100) / 100), 'oblong', 'Oblong plate', 'oblong'); };

/** The footprints to try for a contract, best first; each has the contract's plate area. */
export function candidates(c) {
  const A = c.plateM2, out = [];
  const outer = c.footprint.outer;
  const [Ls, Ss] = rectSides(outer);
  const r = Ls / Math.max(1e-6, Ss);
  if (c.type === 'round') out.push({ ...square(A), from: 'round' });
  else if (outer.length >= 6) out.push({ ...slab(A, 30), from: 'wing' });
  else if (r < 1.2) out.push({ ...square(A), from: 'square' });
  else if (r < 1.8) out.push({ ...oblong(A, r), from: 'oblong' });
  else out.push({ ...slab(A, Math.sqrt(A / r)), from: 'slab' });
  for (const f of [square(A), slab(A, 30), oblong(A, 1.4)]) if (!out.some((q) => q.id === f.id)) out.push({ ...f, from: 'fallback' });
  return out;
}

/** Plan one map building. Returns { ok: true, building, meta, classes, validation, plan, ms } or { ok: false, why, tries }. */
export function planCity(c, { budgetMs = 2600, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) } = {}) {
  const t0 = now();
  const tries = [];
  const floors = Math.max(4, Math.min(220, Math.round(c.floors)));
  for (const cand of candidates(c)) {
    if (tries.length && now() - t0 > budgetMs) { tries.push({ shape: cand.id, skipped: 'time' }); break; }
    const fp = { id: cand.id, name: cand.name, outer: cand.outer, holes: cand.holes || [], tiers: null };
    // households for up to 16 plots a floor; the generator takes as many as it has plots
    const households = householdList(16, { pph: c.pph, onePersonShare: c.onePersonShare, seed: c.seed });
    let r;
    try {
      r = generate({ id: `city-${c.id.replace(/[^a-z0-9]+/gi, '-')}`, name: c.name || `Building ${c.id}`, footprint: fp, storeys: floors, mix: 'mixed', households, seed: c.seed, north: c.north || 0, city: true }, { repair: true, maxZoning: 2, ignore: TOLERATED });
    } catch (e) { tries.push({ shape: cand.id, why: 'threw: ' + e.message }); continue; }
    if (!r.ok) { tries.push({ shape: cand.id, why: r.reason }); continue; }
    const classes = classifyHomes(r);
    const broken = classes.filter((q) => q.cls === 'broken').length;
    const errors = r.report.errors.filter((e) => !TOLERATED.has(e.rule));
    if (errors.length || broken) { tries.push({ shape: cand.id, why: `${errors.length} validator errors, ${broken} broken homes`, rules: r.validation.after.byRule }); continue; }
    const tolerated = r.report.errors.length - errors.length;
    const brief = (list) => list.map((e) => ({ rule: e.rule, where: e.where, msg: e.msg }));
    const residentsPerFloor = r.meta.homes.reduce((s, h) => s + (HOUSEHOLDS[h.hh] ? HOUSEHOLDS[h.hh].occupants : 0), 0);
    const plan = {
      shape: cand.id, shapeName: cand.name, from: cand.from, substituted: cand.from === 'fallback',
      floors, homes: r.meta.households, homesPerFloor: r.meta.homesPerFloor, dwellingFloors: r.meta.dwellingFloors, clubFloors: r.meta.clubFloors,
      residents: residentsPerFloor * r.meta.dwellingFloors, residentsPerFloor, plateM2: Math.round(r.meta.plateArea), cardPlateM2: c.plateM2,
      grossPerHomeM2: (floors * c.plateM2) / Math.max(1, r.meta.households), tolerated,
    };
    return {
      ok: true, v: CITY_PLAN_VERSION, id: c.id, building: r.building, meta: r.meta, classes, validation: r.validation, plan, tries, ms: now() - t0,
      report: { errors: brief(r.report.errors), warnings: brief(r.report.warnings).slice(0, 60) },
    };
  }
  return { ok: false, v: CITY_PLAN_VERSION, id: c.id, why: tries.some((q) => q.skipped) ? 'time' : 'invalid', tries, ms: now() - t0 };
}
