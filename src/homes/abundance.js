// Reference Homes, phase H6: supply-led abundance (HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance").
//
// An open room (access: 'open') now says what it is:
//   basis: 'demand'     a whole standard venue of the services model, from the block's list (venues the city needs at least once per
//                       5-minute walk). The catchment comes from the model; a declared head count is rejected.
//                       space(..., { access: 'open', basis: 'demand', venue: 'restaurants', count: 1 })
//   basis: 'abundance'  a venue from the long-tail catalogue (src/data/venues-abundance.js), sized for a stated capacity.
//                       No catchment and no utilisation is shown or accepted.
//                       space(..., { access: 'open', basis: 'abundance', venue: 'bowling', capacity: 8 })
// An open room with no basis is an error (it is still reported the H5 way so the old figures can be seen).
//
//   blockVenues()                         the block's list: services types and levels with at least one venue per 5-minute walk
//   checkOpen(model)                      { demand, abundance, findings } for a resolved building (tiers.js calls it)
//   pickVenues(seed, areaBudget, c)       a varied, seeded assortment of catalogue venues to fill an area
//   variety(list)                         the variety rule on a list of { id, family }
//
// Plain data and pure functions; no DOM.
import { SERVICES, REF, catchmentRadiusKm } from '../data/services.js';
import { venuesNeeded } from '../services.js';
import { VENUES, VENUE_BY_ID, FAMILIES, HAZARDS, SEPARATIONS, areaFor, bandFor, holdsText, SIZE_BAND } from '../data/venues-abundance.js';
import { overlapArea, polyArea, obb } from './geom.js';

export { VENUES, VENUE_BY_ID, FAMILIES, areaFor, bandFor, holdsText, SIZE_BAND };
export const BASES = ['demand', 'abundance'];
/** Floor-to-floor less this is the clear height of a room, unless the room declares clearHeight (slab, ceiling and services). */
export const CLEAR_ALLOWANCE = 0.6;
/** The variety rule: one venue of each kind per building; a building with this many long-tail venues or more needs this many families. */
export const VARIETY = { familiesAt: 6, families: 4, maxOfKind: 2 };
/** The cross-building check (check.mjs --set): neighbours sharing more than this share of the smaller one's long-tail venue ids are warned. */
export const SIMILARITY_WARN = 0.5;
const byId = Object.fromEntries(SERVICES.map((s) => [s.id, s]));
const r1 = (x) => Math.round(x * 10) / 10;

// ------------------------------------------------------------------ the block's list (demand)

let _block = null;
/**
 * The services venues a block hosts: every type and level whose people per venue (the reference city, central demand) is no more than
 * the people within a 5-minute walk (5,522 at 21,125 per km2), as docs/homes/audit-open-rooms.md (Part 5, classes A and B) lists them.
 * Each: { service, level, name, base, perVenue, perBlock, standardM2 (indoor floor of one venue), wholeM2, capPerDay, unitWord }.
 */
export function blockVenues() {
  if (_block) return _block;
  const r = catchmentRadiusKm(5, 'walk'), within = Math.PI * r * r * REF.densityPerKm2;
  const need = venuesNeeded(REF.population, { exact: true });
  const out = [];
  for (const S of SERVICES) for (const h of S.hierarchy) {
    const l = need.byId[S.id]?.levels.find((q) => q.level === h.level);
    if (!l || !(l.count > 0)) continue;
    const perVenue = REF.population / l.count;
    if (perVenue > within * 1.05) continue;
    const whole = h.areaHa * 1e4, indoor = h.landHa > 0 && h.landHa < h.areaHa ? (h.areaHa - h.landHa) * 1e4 : whole;
    out.push({ service: S.id, level: h.level, name: h.name, base: baseName(h.name), perVenue, perBlock: within / perVenue, standardM2: indoor, wholeM2: whole, capPerDay: h.capPerDay, unitWord: capacityWord(h.name) });
  }
  out.sort((a, b) => a.perVenue - b.perVenue);
  return (_block = out);
}
/** "Primary school, 450 pupils" -> "Primary school"; "District conservatory (about ...)" -> "District conservatory". */
export function baseName(name) { return String(name).replace(/\s*\(.*\)\s*$/, '').replace(/,\s*[\d,]+\s+[a-z]+.*$/i, '').trim(); }
/** "Primary school, 450 pupils" -> { n: 450, unit: 'pupils' }; null when the standard name gives no capacity. */
export function capacityWord(name) {
  const m = /,\s*([\d,]+)\s+([a-z]+)/i.exec(String(name));
  return m ? { n: Number(m[1].replace(/,/g, '')), unit: m[2] } : null;
}
/**
 * What a drawn area of a standard venue holds, for a label: "Primary school: 118 pupils (0.26 of a standard 450-pupil school)" or
 * "Restaurant or cafe: 1.25 standard venues (300 m2 each)". Replaces the bare standard name (tiers.js printed "Primary school, 450 pupils"
 * whatever was drawn).
 */
export function drawnLabel(h, drawn) {
  const base = baseName(h.name), whole = h.areaHa * 1e4, share = whole > 0 ? drawn / whole : 0, cw = capacityWord(h.name);
  const sh = share >= 10 ? String(Math.round(share)) : share.toFixed(2);
  if (cw) {
    const n = share * cw.n, one = cw.unit === 'children' ? 'child' : cw.unit.replace(/s$/, '');
    return `${base}: ${n >= 10 ? Math.round(n) : r1(n)} ${cw.unit} (${sh} of a standard ${cw.n.toLocaleString('en-US')}-${one} ${base.split(' ').pop().toLowerCase()})`;
  }
  return share >= 0.995 ? `${base}: ${sh} standard venues (${Math.round(whole).toLocaleString('en-US')} m² each)` : `${base}: ${sh} of a standard venue (${Math.round(whole).toLocaleString('en-US')} m²)`;
}

// ------------------------------------------------------------------ geometry helpers

/** Rooms people sleep in, and every room of a home, on the levels directly above and below the levels a floor type stands on. */
function neighbours(model, fl) {
  const lv = model.levels.filter((l) => l.floor === fl || l.floor.id === fl.id).map((l) => l.level);
  const near = model.levels.filter((l) => lv.some((v) => Math.abs(l.level - v) === 1));
  const sleep = [], home = [];
  for (const l of near) {
    const f = l.floor, rel = lv.some((v) => l.level === v + 1) ? 'below' : 'above'; // where the venue stands relative to the room
    for (const p of f.units) for (const r of p.unit.rooms) {
      const q = { poly: r.poly, name: `${r.name ? r.name.toLowerCase() : r.id} of ${p.label}`, floor: f, rel, level: l.level };
      home.push(q); if (r.sleep) sleep.push(q);
    }
    for (const s of f.spaces) if (s.sleep) for (const poly of s.parts) sleep.push({ poly, name: s.name, floor: f, rel, level: l.level, buffer: s.buffer });
  }
  return { sleep, home, levels: lv };
}
const hits = (parts, list) => list.filter((q) => parts.some((p) => overlapArea(p, q.poly) >= 1.0));
const uniq = (list) => [...new Map(list.map((q) => [`${q.rel}|${q.floor.id}|${q.name}`, q])).values()];

// ------------------------------------------------------------------ the checks

/**
 * The H6 rules on the open rooms of a resolved building. Returns
 *   { demand: [...venue rows], abundance: [...venue rows], legacy: [{ fl, sp }] (open rooms with no basis), findings: [{ rule, level, floor, msg }] }
 * demand rows:    { service, level, label, holds, rooms, drawn, count, standard, band, ratio, perVenue, catchment, verdict }
 * abundance rows: { id, name, family, rooms, drawn, capacity, holds, standard, band, ratio, clear, source, basis, sourceTitle, sourceUrl, checks }
 */
export function checkOpen(model, { open } = {}) {
  const findings = [], F = (rule, level, floor, msg) => findings.push({ rule, level, floor, msg });
  const rooms = open || [];
  const demandPools = new Map(), abundPools = new Map(), legacy = [];
  const block = new Map(blockVenues().map((b) => [b.service + '/' + b.level, b]));
  const blockByService = new Map(); for (const b of blockVenues()) if (!blockByService.has(b.service)) blockByService.set(b.service, b);
  for (const { fl, sp } of rooms) {
    const where = fl.id;
    if (sp.basis == null || !BASES.includes(sp.basis)) {
      legacy.push({ fl, sp });
      F('open-basis', 'error', where, sp.basis == null
        ? `${sp.name} (${sp.id}) is an open room with no basis. HOMES_SPEC.md, "supply-led abundance": say basis: 'demand' (a whole standard venue from the block's list in the services model: ${[...new Set(blockVenues().map((b) => b.service))].join(', ')}) or basis: 'abundance' (a venue from the long-tail catalogue, src/data/venues-abundance.js, with a capacity)`
        : `${sp.name} (${sp.id}): basis: '${sp.basis}' is not one of 'demand' | 'abundance'`);
      continue;
    }
    if (sp.basis === 'demand') {
      // a head count is the architect's, not the model's: rejected
      const s = sp.servesOwn;
      if (s != null && (typeof s === 'object' ? s.people != null || s.catchment != null || s.walkMinutes != null : s !== 'neighbourhood'))
        F('demand-headcount', 'error', where, `${sp.name} (${sp.id}) declares serves: ${JSON.stringify(s)}. A demand venue's catchment is the services model's, never the architect's: remove serves and say count (whole standard venues)`);
      const svc = sp.venue || null;
      const b = svc ? block.get(svc + '/' + (sp.level || 'neighbourhood')) || blockByService.get(svc) : null;
      if (!svc || !b) {
        F('demand-venue', 'error', where, `${sp.name} (${sp.id}): ${svc ? `"${svc}" is not on the block's list` : 'no venue'}: a demand venue names one of ${blockVenues().map((q) => `'${q.service}'${q.level !== 'neighbourhood' ? ` (${q.level})` : ''}`).join(', ')}, the venues the city needs at least once per 5-minute walk; anything else is a civic building's, or a long-tail venue (basis: 'abundance')`);
        continue;
      }
      // rooms of one venue are pooled across the building; instance: separates two venues of the same type (two restaurants, each whole)
      const k = b.service + '/' + b.level + (sp.instance ? '#' + sp.instance : '');
      const pool = demandPools.get(k) || demandPools.set(k, { b, key: k, instance: sp.instance || null, rows: [], counts: [], drawn: 0, floors: new Set() }).get(k);
      pool.rows.push({ floor: fl.id, id: sp.id, name: sp.name, drawn: sp.area, n: fl.n }); pool.drawn += sp.area * fl.n; pool.floors.add(fl.id);
      if (sp.count != null) pool.counts.push({ count: sp.count, sp, where });
      continue;
    }
    // abundance
    const v = VENUE_BY_ID[sp.venue];
    if (!v) { F('abundance-venue', 'error', where, `${sp.name} (${sp.id}): ${sp.venue ? `"${sp.venue}" is not in the catalogue` : 'no venue'}: name a catalogue venue (src/data/venues-abundance.js), e.g. ${VENUES.slice(0, 6).map((q) => `'${q.id}'`).join(', ')}`); continue; }
    if (sp.servesOwn != null) F('abundance-catchment', 'error', where, `${sp.name} (${sp.id}) is a long-tail venue (${v.name}) and declares serves: ${JSON.stringify(sp.servesOwn)}. No catchment and no utilisation is claimed for supply beyond measured demand: remove serves and state its capacity`);
    const key = sp.instance ? `${v.id}#${sp.instance}` : `${v.id}@${fl.id}`;
    const pool = abundPools.get(key) || abundPools.set(key, { v, key, fl, instance: sp.instance || null, segment: null, rows: [], caps: [], drawn: 0, n: fl.n }).get(key);
    if (pool.segment == null) pool.segment = segmentOf(model, fl, sp);
    pool.rows.push({ floor: fl.id, id: sp.id, name: sp.name, drawn: sp.area, n: fl.n, sp, fl }); pool.drawn += sp.area;
    if (sp.capacity != null) pool.caps.push(sp.capacity);
  }

  // ---- demand venues: whole standard venues of the block's list
  const demand = [];
  for (const pool of demandPools.values()) {
    const { b } = pool, where = pool.rows.length === 1 ? pool.rows[0].floor : [...pool.floors].join(', ');
    const counts = [...new Set(pool.counts.map((c) => c.count))];
    let count = counts.length ? counts[0] : 1;
    if (counts.length > 1) F('demand-count', 'error', where, `the rooms of one ${b.base.toLowerCase()} say different counts (${counts.join(', ')}): say count once`);
    if (!Number.isInteger(count) || count < 1) { F('demand-count', 'error', where, `${pool.rows[0].name}: count: ${JSON.stringify(count)} is not a whole number of standard venues (1, 2, ...)`); count = Math.max(1, Math.round(Number(count) || 1)); }
    const standard = count * b.standardM2, band = [standard * SIZE_BAND[0], standard * SIZE_BAND[1]], ratio = pool.drawn / standard;
    const verdict = ratio < SIZE_BAND[0] ? 'too small' : ratio > SIZE_BAND[1] ? 'too large' : 'whole';
    const names = pool.rows.map((r) => r.name);
    if (verdict !== 'whole') F('demand-size', 'error', where, `${names.join(', ')}: ${r1(pool.drawn)} m2 drawn as ${count} standard ${b.base.toLowerCase()}${count > 1 ? 's' : ''} of ${Math.round(b.standardM2)} m2 (indoor floor, the services model): ${r1(ratio)} times; a demand venue is whole, ${Math.round(band[0])} to ${Math.round(band[1])} m2. Draw it whole, change count, or make the rest a long-tail venue`);
    const holds = b.unitWord ? `${count * b.unitWord.n} ${b.unitWord.unit}` : `${count} standard venue${count > 1 ? 's' : ''}`;
    demand.push({ key: pool.key, instance: pool.instance, service: b.service, level: b.level, label: b.base, name: b.name, holds, rooms: pool.rows, drawn: pool.drawn, count, standard, band, ratio, verdict,
      perVenue: b.perVenue, catchment: count * b.perVenue, perBlock: b.perBlock });
  }
  demand.sort((a, b) => b.drawn - a.drawn);

  // ---- abundance venues: the catalogue's standard for the stated capacity, and the safety rules
  const abundance = [];
  for (const pool of abundPools.values()) {
    const { v, fl } = pool, where = fl.id, first = pool.rows[0], label = pool.rows.length > 1 ? `${v.name} (${pool.rows.map((r) => r.id).join(', ')})` : `${first.name} (${first.id})`;
    const caps = [...new Set(pool.caps)];
    let capacity = caps[0];
    const checks = [];
    if (caps.length > 1) F('abundance-venue', 'error', where, `${label}: its rooms say different capacities (${caps.join(', ')}): say capacity once`);
    if (capacity == null) { F('abundance-venue', 'error', where, `${label} (${v.name.toLowerCase()}) has no capacity: say capacity in ${v.unit} (${v.cap.min} to ${v.cap.max}; typically ${v.cap.typical})`); capacity = v.cap.typical; }
    else if (!Number.isInteger(capacity) || capacity < v.cap.min || capacity > v.cap.max) F('abundance-venue', 'error', where, `${label}: capacity ${capacity} ${v.unit} is outside the catalogue's range for ${v.name.toLowerCase()} (${v.cap.min} to ${v.cap.max} whole ${v.unit})`);
    const standard = areaFor(v, capacity), band = bandFor(v, capacity), ratio = pool.drawn / standard;
    if (ratio < SIZE_BAND[0] || ratio > SIZE_BAND[1]) F('abundance-size', 'error', where, `${label}: ${r1(pool.drawn)} m2 drawn for ${holdsText(v, capacity)}; the catalogue's standard is ${standard} m2 (${v.fixed} m2 of support + ${v.perUnit} m2 a ${v.one}${v.source ? `, from ${v.source.title}` : ', an estimate'}): ${r1(ratio)} times, outside ${band[0]} to ${band[1]} m2. Change the capacity or the room`);
    else checks.push('size');
    // a floor type repeated on several levels is several venues: allowed only as a second of a kind, each level in its own neighbourhood
    let levelSegs = null;
    if (pool.n > 1) {
      const lvs = model.levels.filter((l) => l.floor.id === fl.id).map((l) => l.level);
      const segs = pool.rows.some((r) => r.sp.segment != null) || (fl.spec || {}).segment != null ? null
        : lvs.map((l) => { const nb = (model.neighbourhoods || []).find((q) => q.levels && l >= q.levels[0] && l <= q.levels[1]); return nb ? String(nb.id ?? nb.name) : null; });
      if (pool.n <= VARIETY.maxOfKind && segs && segs.every((q) => q != null) && new Set(segs).size === segs.length) levelSegs = segs;
      else F('abundance-variety', 'error', where, `${label} stands on a floor type repeated on ${pool.n} levels: that is ${pool.n} ${v.name.toLowerCase()}s. One of each kind per building (a second only in another neighbourhood, at most twice): put it on a floor of its own`);
    }
    pool.levelSegs = levelSegs;
    // clear height
    const clear = Math.min(...pool.rows.map((r) => r.sp.clearHeight ?? fl.height - CLEAR_ALLOWANCE));
    if (clear + 1e-9 < v.clear) F('abundance-height', 'error', where, `${label}: about ${r1(clear)} m clear (floor-to-floor ${fl.height} m less ${CLEAR_ALLOWANCE} m${pool.rows.some((r) => r.sp.clearHeight != null) ? ', or as declared' : ''}); the catalogue asks ${v.clear} m for ${v.name.toLowerCase()}. Put it on a taller floor, or under a double-height void (declare clearHeight on the room)`);
    else checks.push('height');
    // minimum footprint of the main room
    if (v.minDims) {
      const big = pool.rows.flatMap((r) => r.sp.parts).map((p) => ({ p, a: polyArea(p), o: obb(p) })).sort((a, b) => b.a - a.a)[0];
      if (!big || big.o.w + 0.05 < v.minDims[0] || big.o.h + 0.05 < v.minDims[1]) F('abundance-dims', 'error', where, `${label}: its largest room is about ${big ? `${r1(big.o.w)} x ${r1(big.o.h)}` : '0 x 0'} m; the catalogue asks at least ${v.minDims[0]} x ${v.minDims[1]} m for ${v.name.toLowerCase()} (${v.source ? v.source.title : 'the catalogue'})`);
      else checks.push('footprint');
    }
    // scale and placement
    if (v.scale === 'civic' && !model.civic) F('abundance-scale', 'error', where, `${label}: the catalogue puts ${v.name.toLowerCase()} in a civic building (or a podium of its own); no honest size fits a home building`);
    const lv = model.levels.filter((l) => l.floor.id === fl.id).map((l) => l.level), lowest = Math.min(...model.levels.map((l) => l.level)), top = Math.max(...model.levels.map((l) => l.level));
    if (v.placement === 'ground' && !lv.some((l) => l <= Math.max(0, lowest))) F('abundance-placement', 'error', where, `${label}: the catalogue puts ${v.name.toLowerCase()} on the ground floor (open to the street for ${v.goods === 'ground' ? 'goods and materials' : 'its plant'}); it is on level ${lv.join(', ')}`);
    if (v.placement === 'roof' && !(fl.roof || lv.includes(top))) F('abundance-placement', 'error', where, `${label}: the catalogue puts ${v.name.toLowerCase()} on the roof; it is on level ${lv.join(', ')}`);
    // goods access: a goods lift on the floor, or the ground floor
    const onGround = lv.some((l) => l <= Math.max(0, lowest));
    const goodsLift = fl.cores.some((c) => c.kind === 'lift' && c.use === 'goods');
    if ((v.goods === 'goods' && !onGround && !goodsLift) || (v.goods === 'ground' && !onGround)) F('abundance-goods', 'error', where, `${label}: the catalogue asks ${v.goods === 'ground' ? 'a door straight to the street' : 'goods access'} for ${v.name.toLowerCase()}; it is on level ${lv.join(', ')} with no goods lift on the floor (core with use: 'goods')`);
    else if (v.goods === 'goods' || v.goods === 'ground') checks.push('goods');
    // hazard and noise against the homes above and below
    const nb = neighbours(model, fl), parts = pool.rows.flatMap((r) => r.sp.parts);
    const hz = HAZARDS.indexOf(v.hazard);
    if (hz >= 2) {
      const bad = uniq(hits(parts, v.hazard === 'high' ? nb.home : nb.sleep));
      if (bad.length) F('abundance-hazard', 'error', where, `${label} (${v.name.toLowerCase()}, ${v.hazard} hazard: ${v.safety[0] || 'hot work or chemicals'}) stands directly ${[...new Set(bad.map((q) => q.rel))].join(' and ')} ${bad.length > 2 ? `${bad.length} ${v.hazard === 'high' ? 'rooms of homes' : 'bedrooms'}` : bad.map((q) => q.name).join(' and ')} (${bad[0].floor.name}). No hazardous lab, hot work or ${v.hazard === 'high' ? 'furnace' : 'machine shop'} goes directly under or over ${v.hazard === 'high' ? 'a home' : 'a bedroom'}: move it under rooms that are not slept in, or to a floor with no homes above or below`);
      else checks.push('hazard');
      if (!pool.rows.every((r) => r.sp.compartment)) F('abundance-compartment', 'error', where, `${label}: a ${v.hazard}-hazard venue is its own fire compartment: say compartment: true on ${pool.rows.filter((r) => !r.sp.compartment).map((r) => r.id).join(', ')} (fire-resisting walls and floor, self-closing doors)`);
    }
    const sepI = SEPARATIONS.indexOf(v.separation);
    if (sepI >= 1) {
      const bad = uniq(hits(parts, nb.sleep));
      const isolated = !!(fl.acoustic || pool.rows.some((r) => r.sp.buffer) || bad.every((q) => q.floor.acoustic || q.buffer));
      if (bad.length && (sepI === 2 || !isolated)) F('abundance-noise', 'error', where, `${label} (${v.name.toLowerCase()}, about ${v.noise} dB(A)) stands directly ${[...new Set(bad.map((q) => q.rel))].join(' and ')} ${bad.length > 2 ? `${bad.length} bedrooms` : bad.map((q) => q.name).join(' and ')} (${bad[0].floor.name}). ${sepI === 2 ? 'Its impact and low-frequency noise need a buffer floor: no bedroom directly above or below at all' : 'Declare an isolating floor (acoustic: on the floor, or buffer: on the room), or move it'}`);
      else checks.push('noise');
    }
    abundance.push({ id: v.id, key: pool.key, instance: pool.instance, segment: pool.segment, levelSegs: pool.levelSegs, name: v.name, family: v.family, familyName: FAMILIES[v.family], rooms: pool.rows.map(({ sp: _s, fl: _f, ...r }) => r), drawn: pool.drawn, capacity, holds: holdsText(v, capacity),
      standard, band, ratio, clear, need: { clear: v.clear, hazard: v.hazard, separation: v.separation, goods: v.goods, noise: v.noise }, basis: v.basis,
      source: v.source ? { title: v.source.title, url: v.source.url } : null, safety: v.safety, robots: v.robots, checks });
  }
  abundance.sort((a, b) => b.drawn - a.drawn);

  // ---- variety
  const vlist = [];
  for (const a of abundance) {
    const where = [...new Set(a.rooms.map((r) => r.floor))].join(', ');
    if (a.levelSegs) for (const seg of a.levelSegs) vlist.push({ id: a.id, family: a.family, segment: seg, where });
    else vlist.push({ id: a.id, family: a.family, segment: a.segment, where });
  }
  for (const f of variety(vlist)) F('abundance-variety', 'error', null, f);
  return { demand, abundance, legacy, findings };
}

/**
 * The part of a building a venue stands in, for the second-of-a-kind rule: the room's own segment, else its floor's (floor({ segment })),
 * else the declared neighbourhood (building.neighbourhoods) that holds every level of its floor; null when none is declared.
 */
export function segmentOf(model, fl, sp) {
  if (sp && sp.segment != null) return String(sp.segment);
  const spec = fl.spec || fl;
  if (spec.segment != null) return String(spec.segment);
  const lv = model.levels ? model.levels.filter((l) => l.floor === fl || l.floor.id === fl.id).map((l) => l.level) : (fl.levelList || []);
  const nb = (model.neighbourhoods || []).find((n) => n.levels && lv.length && lv.every((l) => l >= n.levels[0] && l <= n.levels[1]));
  return nb ? String(nb.id ?? nb.name) : null;
}

/**
 * The variety rule on a building's long-tail venues (items { id, family, segment?, where? }): one of each kind; a second of a kind is allowed
 * (HOMES_SPEC.md, lead ruling on filling the long tail, point 3) only in a different neighbourhood or segment of the building, and at most
 * twice (VARIETY.maxOfKind); and at least VARIETY.families families once there are VARIETY.familiesAt venues.
 */
export function variety(list) {
  const out = [], seen = new Map();
  for (const a of list) (seen.get(a.id) || seen.set(a.id, []).get(a.id)).push(a);
  for (const [id, items] of seen) {
    const n = items.length;
    if (n < 2) continue;
    const nm = VENUE_BY_ID[id]?.name.toLowerCase() || id, segs = items.map((a) => (a.segment == null ? null : String(a.segment)));
    const apart = segs.every((q) => q != null) && new Set(segs).size === n;
    if (n > VARIETY.maxOfKind) out.push(`${n} ${nm}s in one building: one of each kind, so buildings differ and there is a reason to visit the neighbours; a second is allowed in a different neighbourhood or segment, never a ${n === 3 ? 'third' : `${n}th`}`);
    else if (!apart) out.push(`${n} ${nm}s in one building: one of each kind, so buildings differ and there is a reason to visit the neighbours. A second is allowed only in a different neighbourhood or segment (${segs.every((q) => q == null) ? 'neither says which: declare building.neighbourhoods, or segment: on the floor or the rooms' : segs.some((q) => q == null) ? `one says ${segs.find((q) => q != null)}, the other nothing` : `both are in ${segs[0]}`}${items.some((a) => a.where) ? `; floors ${items.map((a) => a.where).join(' and ')}` : ''})`);
  }
  const fams = new Set(list.map((a) => a.family));
  if (list.length >= VARIETY.familiesAt && fams.size < VARIETY.families) out.push(`${list.length} long-tail venues from only ${fams.size} famil${fams.size === 1 ? 'y' : 'ies'} (${[...fams].map((f) => FAMILIES[f] || f).join(', ')}): a building with ${VARIETY.familiesAt} or more needs at least ${VARIETY.families} of ${Object.keys(FAMILIES).length} (${Object.values(FAMILIES).join(', ')})`);
  return out;
}

// ------------------------------------------------------------------ pickVenues

/** A small seeded generator (mulberry32 over a string hash): the same seed gives the same assortment. */
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, rand) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * A varied, seeded assortment of catalogue venues for an area, so that buildings differ.
 *   seed          any string or number (a building id works)
 *   areaBudget    m2 to fill
 *   constraints   { clearHeight (m, the tallest clear height available; default 4.2), maxHazard ('none'|'low'|'moderate'|'high'; default 'low':
 *                   homes above and below), maxSeparation ('none'|'acoustic'|'buffer-floor'; default 'acoustic'), goods (a goods lift or ground
 *                   floor is available; default true), ground (a street door; default false), roof (a roof floor; default false),
 *                   civic (default false), exclude: [ids] (the neighbours' venues), families: [keys] (limit), maxVenues, maxFootprint: [L, W],
 *                   prefer: 'many' (default: seeded capacities between min and typical, then grown) | 'few' (largest venues first, at their largest) }
 * Returns { venues: [{ id, name, family, capacity, holds, area, band, source }], total, left, families, constraints }.
 * Greedy, one family at a time in a seeded order; capacities are seeded between min and typical, then grown to absorb what is left.
 */
export function pickVenues(seed, areaBudget, constraints = {}) {
  const c = { clearHeight: 4.2, maxHazard: 'low', maxSeparation: 'acoustic', goods: true, ground: false, roof: false, civic: false, exclude: [], families: null, maxVenues: Infinity, maxFootprint: null, prefer: 'many', ...constraints };
  const rand = rng(seed);
  const ok = (v) => v.clear <= c.clearHeight + 1e-9 && HAZARDS.indexOf(v.hazard) <= HAZARDS.indexOf(c.maxHazard) && SEPARATIONS.indexOf(v.separation) <= SEPARATIONS.indexOf(c.maxSeparation)
    && (v.goods !== 'goods' || c.goods || c.ground) && (v.goods !== 'ground' || c.ground) && (v.placement !== 'ground' || c.ground) && (v.placement !== 'roof' || c.roof)
    && (v.scale !== 'civic' || c.civic) && !c.exclude.includes(v.id) && (!c.families || c.families.includes(v.family))
    && (!v.minDims || !c.maxFootprint || (v.minDims[0] <= Math.max(...c.maxFootprint) && v.minDims[1] <= Math.min(...c.maxFootprint)));
  const pool = new Map();
  const cands = shuffle(VENUES.filter(ok), rand);
  // prefer: 'few' takes the largest venues first, at their largest capacity (fewer, bigger venues for a big budget)
  if (c.prefer === 'few') cands.sort((p, q) => areaFor(q, q.cap.max) - areaFor(p, p.cap.max));
  for (const v of cands) (pool.get(v.family) || pool.set(v.family, []).get(v.family)).push(v);
  const order = shuffle([...pool.keys()], rand);
  const picked = [];
  let left = areaBudget;
  for (let round = 0; picked.length < c.maxVenues; round++) {
    let any = false;
    for (const fam of order) {
      if (picked.length >= c.maxVenues) break;
      const list = pool.get(fam);
      const i = list.findIndex((v) => areaFor(v, v.cap.min) <= left);
      if (i < 0) continue;
      const v = list.splice(i, 1)[0];
      let cap = c.prefer === 'few' ? v.cap.max : v.cap.min + Math.round(rand() * (v.cap.typical - v.cap.min));
      while (cap > v.cap.min && areaFor(v, cap) > left) cap--;
      picked.push({ v, cap }); left -= areaFor(v, cap); any = true;
    }
    if (!any) break;
  }
  // grow capacities, one unit at a time round the list, to take up what is left
  for (let grew = true; grew;) {
    grew = false;
    for (const p of picked) {
      if (p.cap >= p.v.cap.max) continue;
      const d = areaFor(p.v, p.cap + 1) - areaFor(p.v, p.cap);
      if (d <= left + 1e-9) { p.cap++; left -= d; grew = true; }
    }
  }
  const venues = picked.map(({ v, cap }) => ({ id: v.id, name: v.name, family: v.family, capacity: cap, holds: holdsText(v, cap), area: areaFor(v, cap), band: bandFor(v, cap),
    clear: v.clear, hazard: v.hazard, separation: v.separation, source: v.source ? v.source.title : null, basis: v.basis }));
  const total = r1(venues.reduce((a, q) => a + q.area, 0));
  return { venues, total, left: r1(areaBudget - total), families: [...new Set(venues.map((q) => q.family))], constraints: c };
}


// ------------------------------------------------------------------ across buildings

/**
 * Neighbours should not repeat (HOMES_SPEC.md, supply-led abundance, ruling 3). entries: [{ id, venues: [catalogue ids] }] (each building's
 * long-tail venues; demand venues are expected everywhere and are left out). Returns
 *   { ids, pairs: [{ a, b, shared: [ids], score, jaccard, warn }], repeated: [{ venue, buildings: [ids] }], matrix: { [a]: { [b]: score } } }
 * score = shared ids / the smaller building's distinct ids (1 when one building's list is inside the other's); warn when score > SIMILARITY_WARN.
 */
export function similarity(entries, { warnAbove = SIMILARITY_WARN } = {}) {
  const list = entries.map((e) => ({ id: e.id, set: new Set(e.venues) }));
  const pairs = [], matrix = {};
  for (const e of list) matrix[e.id] = { [e.id]: e.set.size ? 1 : null };
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const A = list[i], B = list[j], shared = [...A.set].filter((x) => B.set.has(x)).sort();
    const small = Math.min(A.set.size, B.set.size), union = new Set([...A.set, ...B.set]).size;
    const score = small ? shared.length / small : null, jaccard = union ? shared.length / union : null;
    pairs.push({ a: A.id, b: B.id, shared, score, jaccard, warn: score != null && score > warnAbove });
    matrix[A.id][B.id] = matrix[B.id][A.id] = score;
  }
  const by = new Map();
  for (const e of list) for (const v of e.set) (by.get(v) || by.set(v, []).get(v)).push(e.id);
  const repeated = [...by].filter(([, b]) => b.length > 1).map(([venue, buildings]) => ({ venue, buildings })).sort((p, q) => q.buildings.length - p.buildings.length || p.venue.localeCompare(q.venue));
  return { ids: list.map((e) => e.id), pairs, repeated, matrix, warnAbove };
}
/** The similarity as text: the matrix, then each pair above the line with what it shares, then the venues in more than one building. */
export function similarityText(sim) {
  const L = [], w = Math.max(9, ...sim.ids.map((i) => i.length)) + 1, pc = (x) => (x == null ? '-' : `${Math.round(x * 100)}%`);
  L.push(`Shared long-tail venue ids between neighbours (shared / the smaller building's list; warn above ${Math.round(sim.warnAbove * 100)}%)`);
  L.push(`  ${''.padEnd(w)}${sim.ids.map((i) => i.padStart(w)).join('')}`);
  for (const a of sim.ids) L.push(`  ${a.padEnd(w)}${sim.ids.map((b) => (a === b ? '·' : pc(sim.matrix[a][b])).padStart(w)).join('')}`);
  for (const p of sim.pairs) if (p.shared.length) L.push(`  ${p.warn ? 'WARN' : '    '} ${p.a} / ${p.b}: ${pc(p.score)} (Jaccard ${pc(p.jaccard)}), ${p.shared.length} shared: ${p.shared.join(', ')}`);
  if (sim.repeated.length) L.push(`  repeated across buildings: ${sim.repeated.map((r) => `${r.venue} (${r.buildings.join(', ')})`).join('; ')}`);
  return L.join('\n');
}
