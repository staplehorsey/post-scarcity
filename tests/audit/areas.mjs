#!/usr/bin/env node
// Independent numbers audit for the Reference Homes track (phase H3).
// Recomputes every area from the raw building modules WITHOUT the toolkit's schedule/area code:
// own shoelace, own level counting, own placement transform, own category table (written from the
// prose of HOMES_SPEC.md / SCHEMA.md), own polygon clipping for overlap checks.
// The toolkit (validate.js) is imported only at the end, to compare.
// Usage: node tests/audit/areas.mjs [single|family|elder] [--spaces] [--json]
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith('--'));
const WANT = ids.length ? ids : ['single', 'family', 'elder'];
const SHOW_SPACES = args.includes('--spaces');
const JSON_OUT = args.includes('--json');

export const PRIV = 418.06, COMM = 185.81, SQFT = 10.7639;
export const SIM_PLATE = 2322.6, SIM_HH_SQFT = 6500;

// ------------------------------------------------------------------ geometry (own)
export const shoelace = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
export const area = (p) => Math.abs(shoelace(p));
const isPoly = (s) => Array.isArray(s) && Array.isArray(s[0]) && typeof s[0][0] === 'number';
const polys = (s) => (s == null ? [] : isPoly(s) ? [s] : s);
const flat = (a) => (a || []).flat(Infinity).filter(Boolean);
const bb = (p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; };

// Overlap of two rectilinear-or-not simple polygons, by coordinate-compressed cell sampling when both are
// axis-aligned (exact), else by a fine raster. Independent of geom.js (which triangulates and clips).
const axisAligned = (p) => p.every((q, i) => { const r = p[(i + 1) % p.length]; return Math.abs(q[0] - r[0]) < 1e-9 || Math.abs(q[1] - r[1]) < 1e-9; });
function inside(pt, poly) { // even-odd, strict interior sample points only
  let c = false; const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}
/** area of A∩(union of Bs) for axis-aligned polygons, exact by cell decomposition; raster fallback otherwise */
export function interArea(A, Bs) {
  Bs = Bs.filter((B) => { const a = bb(A), b = bb(B); return !(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0); });
  if (!Bs.length) return 0;
  const all = [A, ...Bs];
  let xs, ys;
  if (all.every(axisAligned)) {
    xs = [...new Set(all.flat().map((p) => +p[0].toFixed(6)))].sort((a, b) => a - b);
    ys = [...new Set(all.flat().map((p) => +p[1].toFixed(6)))].sort((a, b) => a - b);
  } else {
    const b = bb(A), n = 400; xs = []; ys = [];
    for (let i = 0; i <= n; i++) { xs.push(b.x0 + ((b.x1 - b.x0) * i) / n); ys.push(b.y0 + ((b.y1 - b.y0) * i) / n); }
  }
  let s = 0;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const c = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
    if (inside(c, A) && Bs.some((B) => inside(c, B))) s += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
  }
  return s;
}

// placement: mirror in own frame, rotate clockwise (y down), move bbox top-left to `at`
function placePoly(outline, pl) {
  const mx = pl.mirror === 'x' || pl.mirror === 'xy', my = pl.mirror === 'y' || pl.mirror === 'xy';
  const rot = ((pl.rot || 0) % 360 + 360) % 360;
  const T = ([x, y]) => {
    if (mx) x = -x; if (my) y = -y;
    if (rot === 90) [x, y] = [-y, x]; else if (rot === 180) [x, y] = [-x, -y]; else if (rot === 270) [x, y] = [y, -x];
    else if (rot !== 0) { const r = (rot * Math.PI) / 180; [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; }
    return [x, y];
  };
  const b = bb(outline.map(T)); const at = pl.at || [0, 0];
  return (p) => p.map((q) => { const [x, y] = T(q); return [x - b.x0 + at[0], y - b.y0 + at[1]]; });
}

// ------------------------------------------------------------------ categories (own table, from the spec prose)
const OUTDOOR_ROOM = new Set(['terrace', 'balcony', 'patio', 'garden']);
const CIRC = new Set(['lobby', 'corridor', 'gallery', 'bridge', 'circulation', 'stair', 'lift', 'entry', 'hall']);
const OVER = new Set(['riser', 'plant', 'service', 'refuse', 'bikestore', 'store', 'storage', 'utility']);
const SHOUT = new Set(['court', 'roofgarden', 'skypark', 'pv', ...OUTDOOR_ROOM]);
function catOf(s) {
  if (s.cat) return s.cat;
  if (s.outdoor === true) return 'shared-outdoor';
  if (s.type === 'void') return 'void';
  if (SHOUT.has(s.type) && s.outdoor !== false) return 'shared-outdoor';
  if (CIRC.has(s.type)) return 'circulation';
  if (OVER.has(s.type)) return 'overhead';
  return 'commons';
}
const lv = (l) => (Array.isArray(l) ? [l[0], l[1] ?? l[0]] : [l ?? 0, l ?? 0]);

// strict reading of "usable commons": a room with a named use. Excluded: landings, cloisters, corridors,
// lobbies, forecourts, anything typed as a walk-through, anything on an open roof, anything whose name says it is passage.
// Decided by hand after reading every commons row and its doors (see docs/homes/audit-numbers.md):
// EXCLUDE = not a room with a named use and a door; BORDERLINE = kept in the strict total but itemised.
const STRICT_EXCLUDE = {
  single: [[/^(ne|sw)$/, 'hub corner alcove typed landing, joined to the landing gallery by two 3.6 m openings, no door']],
  family: [[/^ld-/, 'landing room: lift lobby opens straight into it (open(), no wall) and both front doors and the park door are on it; it is the only way home'],
    [/^mud-/, 'boot-wash vestibule typed utility, forced to commons with cat:; doors to both gate and lobby, i.e. a through route']],
  elder: [[/^cloister$/, 'walk:true ring 3.6 m wide; the only access to nearly every ground-floor room and from all four lift lobbies'],
    [/^spa$/, '"Bath house door": the vestibule between the south lift lobby, changing and lounge']],
};
const BORDERLINE = {
  single: [[/^back-/, 'theatre back-of-house in the hub (green room, dressing, stage management, props, company office, physio)'], [/^post$/, 'post and parcels room'], [/^box$/, 'box office'], [/^change$/, 'changing and showers']],
  family: [[/^park-/, 'sky park hall, three storeys high; counted once (floor area), volume of three'], [/^loft$/, 'room on the roof level'], [/^guest\db$/, 'guest-suite showers']],
  elder: [[/^cons-/, 'conservatory beside each lift lobby: a dead-end room with a door, so kept'], [/^(top-|guest-)/, 'enclosed rooms on the roof level'], [/^changing$/, 'changing room'], [/^carewc-/, 'care wet rooms']],
};

// ------------------------------------------------------------------ recompute one building
export function recompute(b) {
  const out = { id: b.id, name: b.name, problems: [] };
  const P = (where, msg) => out.problems.push({ where, msg });

  // --- unit types
  const units = {};
  for (const [key, u0] of Object.entries(b.units || {})) {
    let u = u0, mirrored = false;
    while (u.base) { u = u.base; mirrored = true; } // mirrored variants keep areas
    const rooms = flat(u.rooms);
    const roomRows = rooms.map((r) => ({ id: r.id, type: r.type, name: r.name || r.type, area: area(r.shape), outdoor: r.outdoor ?? OUTDOOR_ROOM.has(r.type), poly: r.shape }));
    const outline = u.outline || (() => { const q = bb(rooms.flatMap((r) => r.shape)); return [[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]]; })();
    const outlineArea = area(outline);
    const outdoor = roomRows.filter((r) => r.outdoor).reduce((s, r) => s + r.area, 0);
    const indoorRooms = roomRows.filter((r) => !r.outdoor).reduce((s, r) => s + r.area, 0);
    // rooms inside outline, tiling, overlaps (own check)
    let outside = 0, overlap = 0;
    for (const r of roomRows) outside += r.area - interArea(r.poly, [outline]);
    for (let i = 0; i < roomRows.length; i++) for (let j = i + 1; j < roomRows.length; j++) overlap += interArea(roomRows[i].poly, [roomRows[j].poly]);
    const sumRooms = roomRows.reduce((s, r) => s + r.area, 0);
    const gap = outlineArea - (sumRooms - overlap - outside);
    const id = u0.id || key;
    units[id] = {
      id, name: u0.name || u.name, occupants: u0.occupants ?? u.occupants ?? 1, households: u0.households ?? u.households ?? 1, mirrored,
      outline, outlineArea, outdoor, privateByOutline: outlineArea - outdoor, privateByRooms: indoorRooms, gap, outside, overlap, rooms: roomRows, count: 0,
    };
    if (outside > 0.01) P(`unit ${id}`, `rooms extend ${outside.toFixed(2)} m² outside the outline`);
    if (overlap > 0.01) P(`unit ${id}`, `rooms overlap each other by ${overlap.toFixed(2)} m²`);
    if (Math.abs(gap) > 0.01) P(`unit ${id}`, `outline area not claimed by any room: ${gap.toFixed(2)} m² (counted as private by the outline rule)`);
  }
  out.units = units;

  // --- floors
  const defaultPlate = polys(b.plate);
  const floors = []; const spaceRows = [];
  let households = 0, residents = 0;
  const T = { private: 0, 'private-outdoor': 0, commons: 0, 'shared-outdoor': 0, circulation: 0, overhead: 0, void: 0, plate: 0, unassigned: 0, giaToolkitRule: 0, enclosed: 0 };
  const levelSeen = new Map();
  for (const fl of flat(b.floors)) {
    const [from, to] = lv(fl.levels); const n = to - from + 1;
    for (let l = from; l <= to; l++) { if (levelSeen.has(l)) P(`floor ${fl.id}`, `level ${l} also claimed by ${levelSeen.get(l)}`); levelSeen.set(l, fl.id); }
    const plate = fl.plate ? polys(fl.plate) : defaultPlate;
    const plateArea = plate.reduce((s, p) => s + area(p), 0);
    const a = { private: 0, 'private-outdoor': 0, commons: 0, 'shared-outdoor': 0, circulation: 0, overhead: 0, void: 0 };
    const regions = []; // everything that claims plate, for overlap / outside checks
    // cores
    const cores = flat(fl.cores || b.cores).filter((c) => { if (!c.levels) return true; const [f, t] = lv(c.levels); return f <= to && t >= from; });
    for (const c of cores) {
      const cat = c.kind === 'stair' || c.kind === 'lift' ? 'circulation' : 'overhead';
      const ar = area(c.shape); a[cat] += ar;
      regions.push({ id: `core ${c.id}`, kind: 'core', polys: [c.shape], cat });
      spaceRows.push({ floor: fl.id, from, to, n, id: c.id, name: c.name || c.kind, type: c.kind, cat, declaredCat: null, area: ar, core: true, roof: !!fl.roof, height: fl.height ?? 3.6 });
    }
    // spaces
    for (const s of flat(fl.spaces)) {
      const cat = catOf(s); const ar = s.parts.reduce((q, p) => q + area(p), 0);
      a[cat] = (a[cat] ?? 0) + ar;
      regions.push({ id: `space ${s.id}`, kind: 'space', polys: s.parts, cat });
      spaceRows.push({ floor: fl.id, from, to, n, id: s.id, name: s.name || s.type, type: s.type, cat, declaredCat: s.cat || null, outdoorFlag: s.outdoor, area: ar, roof: !!fl.roof, height: fl.height ?? 3.6, note: s.note || '', host: s.host || '', walk: s.walk, parts: s.parts.length });
    }
    // units placed
    let nUnits = 0;
    for (const pl of flat(fl.units)) {
      const u = units[pl.unit] || units[(b.units[pl.unit] || {}).id];
      if (!u) { P(`floor ${fl.id}`, `unknown unit ${pl.unit}`); continue; }
      nUnits++;
      a.private += u.privateByOutline; a['private-outdoor'] += u.outdoor;
      u.count += n * u.households; households += n * u.households; residents += n * u.occupants;
      const tr = placePoly(u.outline, pl);
      regions.push({ id: `unit ${u.id}@${(pl.at || [0, 0]).join(',')}`, kind: 'unit', polys: [tr(u.outline)], cat: 'private' });
    }
    // own overlap / outside-plate checks
    for (const r of regions) for (const p of r.polys) {
      const o = area(p) - interArea(p, plate);
      if (o > 0.05) P(`floor ${fl.id}`, `${r.id} lies ${o.toFixed(2)} m² outside the plate`);
    }
    let overlapTotal = 0;
    for (let i = 0; i < regions.length; i++) for (let j = i + 1; j < regions.length; j++) {
      let o = 0; for (const p of regions[i].polys) o += interArea(p, regions[j].polys);
      if (o > 0.05) { overlapTotal += o; P(`floor ${fl.id}`, `${regions[i].id} overlaps ${regions[j].id} by ${o.toFixed(2)} m²`); }
    }
    for (const r of regions) if (r.polys.length > 1) for (let i = 0; i < r.polys.length; i++) { const o = interArea(r.polys[i], r.polys.slice(i + 1)); if (o > 0.05) P(`floor ${fl.id}`, `${r.id}: its own parts overlap by ${o.toFixed(2)} m² (double counted)`); }
    const claimed = Object.values(a).reduce((s, v) => s + v, 0);
    const open = a['private-outdoor'] + a['shared-outdoor'] + a.void;
    const assigned = a.private + a.commons + a.circulation + a.overhead;
    const giaToolkitRule = fl.roof ? assigned : Math.max(0, plateArea - open);
    const unassigned = fl.roof ? 0 : giaToolkitRule - assigned;
    if (claimed - overlapTotal > plateArea + 0.05) P(`floor ${fl.id}`, `claims ${claimed.toFixed(1)} m² on a ${plateArea.toFixed(1)} m² plate`);
    floors.push({ id: fl.id, name: fl.name, from, to, n, height: fl.height ?? 3.6, roof: !!fl.roof, plateArea, units: nUnits, ...a, claimed, assigned, unassigned, gia: giaToolkitRule });
    for (const k of Object.keys(a)) T[k] += a[k] * n;
    T.plate += plateArea * n; T.unassigned += unassigned * n; T.giaToolkitRule += giaToolkitRule * n;
  }
  // levels contiguous, storeys, height
  const lvls = [...levelSeen.keys()].sort((p, q) => p - q);
  for (let i = 1; i < lvls.length; i++) if (lvls[i] !== lvls[i - 1] + 1) P('levels', `gap between level ${lvls[i - 1]} and ${lvls[i]}`);
  const byLevel = (l) => floors.find((f) => f.from <= l && l <= f.to);
  const storeysAll = lvls.length;
  const storeysEnclosed = lvls.filter((l) => !byLevel(l).roof).length;
  const heightAll = lvls.filter((l) => l >= 0).reduce((s, l) => s + byLevel(l).height, 0);
  const heightToRoofDeck = lvls.filter((l) => l >= 0 && !byLevel(l).roof).reduce((s, l) => s + byLevel(l).height, 0);
  let topDwellingZ = 0, z = 0; let hhAbove = 0;
  for (const l of lvls.filter((q) => q >= 0)) { const f = byLevel(l); if (f.units) { topDwellingZ = z; if (l > 0) hhAbove += 0; } z += f.height; }
  // site
  const site = flat(b.outdoor).map((s) => ({ floor: 'site', from: 0, to: 0, n: 1, id: s.id, name: s.name || s.type, type: s.type, cat: 'shared-outdoor', area: s.parts.reduce((q, p) => q + area(p), 0) }));
  const siteArea = site.reduce((s, r) => s + r.area, 0);
  T['shared-outdoor'] += siteArea;
  spaceRows.push(...site);
  // lifts
  const liftCars = flat(b.cores).filter((c) => c.kind === 'lift').map((c) => ({ id: c.id, cars: c.cars ?? 1, levels: c.levels || null }));

  const H = households;
  const grossEnclosed = T.private + T.commons + T.circulation + T.overhead + T.unassigned; // == toolkit gia
  Object.assign(out, {
    floors, spaceRows, households, residents, total: T, siteArea, storeysAll, storeysEnclosed, heightAll, heightToRoofDeck, topDwellingZ, liftCars,
    per: {
      private: T.private / H, commons: T.commons / H, privateOutdoor: T['private-outdoor'] / H, sharedOutdoor: T['shared-outdoor'] / H,
      circulation: T.circulation / H, overhead: T.overhead / H, unassigned: T.unassigned / H, gross: grossEnclosed / H, grossPerPerson: grossEnclosed / residents,
    },
    grossEnclosed, netToGross: (T.private + T.commons) / grossEnclosed,
  });
  return out;
}

// ------------------------------------------------------------------ commons readings
export function commonsReadings(r) {
  const ex = STRICT_EXCLUDE[r.id] || [], bl = BORDERLINE[r.id] || [];
  const rows = r.spaceRows.filter((s) => s.cat === 'commons').map((s) => {
    const base = String(s.id).replace(/-\d+$/, (m) => m); // array() suffixes kept
    let why = null, border = null;
    if (s.type === 'landing') why = 'type landing';
    if (s.walk) why = 'walk:true (people walk through it)';
    if (CIRC.has(s.type)) why = 'circulation type forced to commons';
    for (const [re, reason] of ex) if (re.test(base)) why = reason;
    for (const [re, reason] of bl) if (re.test(base)) border = reason;
    const flags = [];
    if (s.declaredCat) flags.push('cat override: ' + s.declaredCat);
    if (OVER.has(s.type)) flags.push('overhead type');
    if (s.roof) flags.push('on a roof:true floor');
    if (s.n > 1) flags.push('repeats on ' + s.n + ' levels');
    return { ...s, total: s.area * s.n, excludedStrict: why, borderline: border, flags };
  });
  const sum = (f) => rows.filter(f).reduce((q, s) => q + s.total, 0);
  // group identical rows (same floor type, type, name) for printing
  const groups = new Map();
  for (const s of rows) { const k = [s.floor, s.type, s.name, s.excludedStrict || '', s.borderline || ''].join('|'); const g = groups.get(k) || { ...s, count: 0, area: 0, total: 0, ids: [] }; g.count++; g.area += s.area; g.total += s.total; g.ids.push(s.id); groups.set(k, g); }
  return { rows, groups: [...groups.values()], generous: sum(() => true), strict: sum((s) => !s.excludedStrict), excluded: sum((s) => s.excludedStrict), borderline: sum((s) => !s.excludedStrict && s.borderline) };
}

// ------------------------------------------------------------------ what the megacity sim needs
// The sim divides total floor area by (floors x 2,322.6 m² plate), i.e. it treats the whole plate as usable.
// enclosed = private + commons + circulation + overhead (the toolkit's gross internal area).
// slab     = every floor deck that has to be built: for each level below the top, plate less voids (so loggias, terraces,
//            open access galleries and porches count; double-height voids and the open court do not), less ground-level
//            gardens that sit on the earth inside the plate; for the top level only what is enclosed.
export function simNumbers(r) {
  const top = Math.max(...r.floors.map((f) => f.to));
  let slab = 0;
  for (const f of r.floors) {
    for (let l = f.from; l <= f.to; l++) {
      if (l === top) { slab += f.private + f.commons + f.circulation + f.overhead; continue; }
      let a = f.plateArea - f.void;
      if (l === 0) a -= f['shared-outdoor']; // courts and gardens on the ground inside the plate
      slab += a;
    }
  }
  const H = r.households, P = r.residents, simHH = SIM_HH_SQFT / SQFT;
  return {
    enclosed: r.grossEnclosed, enclosedPerHH: r.grossEnclosed / H, enclosedPerPerson: r.grossEnclosed / P, slab, slabPerHH: slab / H, slabPerPerson: slab / P,
    simPerHH: simHH, enclosedOverSim: r.grossEnclosed / H / simHH, slabOverSim: slab / H / simHH,
    plates: r.floors.map((f) => ({ id: f.id, levels: [f.from, f.to], plate: f.plateArea, footprint: f.plateArea - f.void, overSim: f.plateArea / SIM_PLATE })),
    simPlateFloorsEnclosed: r.grossEnclosed / SIM_PLATE, simPlateFloorsSlab: slab / SIM_PLATE,
  };
}

// ------------------------------------------------------------------ figures quoted in the rationales (docs/homes/*.md), typed in by the auditor
// [label, claimed, function of (r, c) giving the recomputed value]
const T_ = (r, k) => r.total[k];
const FL = (r, id, k) => r.floors.find((f) => f.id === id)[k];
const CS = (c, re, fl) => c.rows.filter((s) => re.test(s.id) && (!fl || fl.test(s.floor))).reduce((q, s) => q + s.total, 0);
export const CLAIMS = {
  single: [
    ['tower plate m²', 2764.8, (r) => FL(r, 'homes-low', 'plateArea')], ['tower plate sq ft', 29760, (r) => FL(r, 'homes-low', 'plateArea') * SQFT],
    ['tower plate over sim plate (19%)', 1.19, (r) => FL(r, 'homes-low', 'plateArea') / SIM_PLATE], ['podium plate m²', 3686.4, (r) => FL(r, 'ground', 'plateArea')],
    ['levels', 40, (r) => r.storeysAll], ['height m', 156, (r) => r.heightAll], ['households', 120, (r) => r.households],
    ['private total', 50112, (r) => T_(r, 'private')], ['private /hh', 417.60, (r) => r.per.private], ['private /hh sq ft', 4495, (r) => r.per.private * SQFT], ['private deviation %', -0.11, (r) => pct(r.per.private, PRIV)],
    ['commons total', 22418, (r) => T_(r, 'commons')], ['commons /hh', 186.82, (r) => r.per.commons], ['commons /hh sq ft', 2011, (r) => r.per.commons * SQFT], ['commons deviation %', 0.54, (r) => pct(r.per.commons, COMM)],
    ['private terraces total', 7949, (r) => T_(r, 'private-outdoor')], ['terrace /hh', 66.24, (r) => r.per.privateOutdoor],
    ['shared outdoor total', 12413, (r) => T_(r, 'shared-outdoor')], ['shared outdoor /hh', 103.44, (r) => r.per.sharedOutdoor],
    ['circulation total', 25439, (r) => T_(r, 'circulation')], ['circulation /hh', 211.99, (r) => r.per.circulation],
    ['overhead total', 3793, (r) => T_(r, 'overhead')], ['overhead /hh', 31.6, (r) => r.per.overhead],
    ['loft outline', 483.84, (r) => r.units.A.outlineArea], ['loft terrace', 66.24, (r) => r.units.A.outdoor],
    ['commons: street', 1722, (r) => FL(r, 'ground', 'commons')], ['commons: Eat Street', 2491, (r) => FL(r, 'eat', 'commons')], ['commons: theatre L2', 2923, (r) => FL(r, 'theatre-hotel', 'commons')],
    ['commons: theatre L3', 2604, (r) => FL(r, 'theatre-town', 'commons')], ['commons: theatre L4', 2719, (r) => FL(r, 'theatre-edge', 'commons')], ['commons: the Works', 2517, (r) => FL(r, 'works', 'commons')],
    ['commons: library', 1878, (r) => FL(r, 'library', 'commons')], ['commons: baths', 1555, (r) => FL(r, 'baths', 'commons')], ['commons: sky garden', 899, (r) => FL(r, 'skygarden', 'commons')],
    ['commons: landing rooms x30', 3110, (r) => 30 * FL(r, 'homes-low', 'commons')], ['net to gross', 0.71, (r) => r.netToGross],
    ['theatre floors commons (8,245)', 8245, (r) => FL(r, 'theatre-hotel', 'commons') + FL(r, 'theatre-town', 'commons') + FL(r, 'theatre-edge', 'commons')],
    ['theatre incl. scenery shop, rehearsal, costume, props on L5 ("about 9,300")', 9300, (r, c) => FL(r, 'theatre-hotel', 'commons') + FL(r, 'theatre-town', 'commons') + FL(r, 'theatre-edge', 'commons') + CS(c, /^(scenic|reh1|reh2|costume|props)$/)],
    ['theatre share of commons ("about 40%")', 0.40, (r, c) => (FL(r, 'theatre-hotel', 'commons') + FL(r, 'theatre-town', 'commons') + FL(r, 'theatre-edge', 'commons') + CS(c, /^(scenic|reh1|reh2|costume|props)$/)) / T_(r, 'commons')],
    ['McKittrick 100,000 sq ft in households of commons (50)', 50, () => 100000 / 2000],
    ['audience rooms on L2-4 (74)', 74, (r, c) => c.rows.filter((s) => /^theatre-/.test(s.floor) && !/^back-/.test(s.id) && s.id !== 'sBL').length],
    ['A workshop m²', 72, (r) => r.units.A.rooms.find((q) => q.id === 'workshop').area], ['B kitchen + dining hall m²', 141, (r) => r.units.B.rooms.filter((q) => /^(kitchen|living)$/.test(q.id)).reduce((s, q) => s + q.area, 0)],
    ['C library gallery m²', 52, (r) => r.units.C.rooms.find((q) => q.id === 'gallery').area], ['D library m²', 50, (r) => r.units.D.rooms.find((q) => q.id === 'library').area],
    ['hall kitchen m²', 207, (r, c) => CS(c, /^hallkitchen$/)], ['facade per home m (2 x 33.6 + 14.4)', 81.6, () => 2 * 33.6 + 14.4],
    ['lift cars to homes (5)', 5, (r) => r.liftCars.filter((q) => !q.levels).reduce((s, q) => s + q.cars, 0)],
  ],
  family: [
    ['households', 54, (r) => r.households], ['people', 246, (r) => r.residents], ['children (A 2, B 2, C 4, D 1 per home)', 129, (r) => 2 * r.units.A.count + 2 * r.units.B.count + 4 * r.units.C.count + 1 * r.units.D.count],
    ['unit counts A/B/C/D = 21/9/15/9 (A)', 21, (r) => r.units.A.count], ['(B)', 9, (r) => r.units.B.count], ['(C)', 15, (r) => r.units.C.count], ['(D)', 9, (r) => r.units.D.count],
    ['storeys', 11, (r) => r.storeysAll], ['height ("40 m")', 40, (r) => r.heightAll], ['court width over height (1.5)', 1.5, (r) => 62.4 / r.heightAll],
    ['private total', 22576, (r) => T_(r, 'private')], ['private /hh', 418.08, (r) => r.per.private], ['private sq ft', 4500, (r) => r.per.private * SQFT], ['private deviation %', 0.005, (r) => pct(r.per.private, PRIV)],
    ['commons total', 10094, (r) => T_(r, 'commons')], ['commons /hh', 186.93, (r) => r.per.commons], ['commons sq ft', 2012, (r) => r.per.commons * SQFT], ['commons deviation %', 0.60, (r) => pct(r.per.commons, COMM)],
    ['private outdoor total', 1685, (r) => T_(r, 'private-outdoor')], ['private outdoor /hh', 31.2, (r) => r.per.privateOutdoor],
    ['shared outdoor total', 8047, (r) => T_(r, 'shared-outdoor')], ['court', 3894, (r) => r.siteArea], ['roof outdoor', 4154, (r) => FL(r, 'roof', 'shared-outdoor')], ['shared outdoor /hh', 149, (r) => r.per.sharedOutdoor],
    ['circulation total', 4172, (r) => T_(r, 'circulation')], ['circulation /hh', 77, (r) => r.per.circulation], ['overhead total', 588, (r) => T_(r, 'overhead')], ['overhead /hh', 11, (r) => r.per.overhead],
    ['plate', 4423.7, (r) => FL(r, 'ground', 'plateArea')], ['unit outline', 449.28, (r) => r.units.A.outlineArea],
    ['landing rooms (36)', 4355, (r, c) => CS(c, /^ld-/)], ['number of landing rooms', 36, (r, c) => c.rows.filter((s) => /^ld-/.test(s.id)).reduce((q, s) => q + s.n, 0)],
    ['sky parks (6)', 2696, (r, c) => CS(c, /^park-/)], ['ground rooms', 2975, (r) => FL(r, 'ground', 'commons')], ['the Loft', 69, (r, c) => CS(c, /^loft$/)],
    ['commons /hh without parks (137)', 137, (r, c) => (T_(r, 'commons') - CS(c, /^park-/)) / r.households],
    ['landing room m²', 121, (r, c) => c.rows.find((s) => /^ld-/.test(s.id)).area], ['play space per child, parks + court (51)', 51, (r, c) => (CS(c, /^park-/) + r.siteArea) / 129],
    ['lifts (8)', 8, (r) => r.liftCars.reduce((s, q) => s + q.cars, 0)], ['children over Alexander\'s 54 ("more than twice")', 2, () => 129 / 54],
  ],
  elder: [
    ['households', 32, (r) => r.households], ['people', 72, (r) => r.residents], ['levels', 6, (r) => r.storeysAll], ['height', 22.8, (r) => r.heightAll], ['top front door height', 15.6, (r) => r.topDwellingZ],
    ['private total', 13378.6, (r) => T_(r, 'private')], ['private /hh', 418.08, (r) => r.per.private],
    ['commons total', 5993.3, (r) => T_(r, 'commons')], ['commons ground', 4481.3, (r) => FL(r, 'ground', 'commons')], ['commons per home floor', 276.5, (r) => FL(r, 'home', 'commons')], ['commons roof', 406.1, (r) => FL(r, 'roof', 'commons')],
    ['commons /hh', 187.29, (r) => r.per.commons], ['commons deviation %', 0.80, (r) => pct(r.per.commons, COMM)],
    ['circulation total', 1598.4, (r) => T_(r, 'circulation')], ['circulation /hh', 49.95, (r) => r.per.circulation], ['overhead total', 639.4, (r) => T_(r, 'overhead')], ['overhead /hh', 19.98, (r) => r.per.overhead],
    ['loggias total', 998.4, (r) => T_(r, 'private-outdoor')], ['loggia /hh', 31.2, (r) => r.per.privateOutdoor], ['shared outdoor total', 11139.8, (r) => T_(r, 'shared-outdoor')], ['shared outdoor /hh', 348.1, (r) => r.per.sharedOutdoor],
    ['plate gross', 7465, (r) => FL(r, 'ground', 'plateArea')], ['open court', 2540, (r) => FL(r, 'home', 'void')],
    ['enclosed on a home floor (3,898)', 3898, (r) => { const f = r.floors.find((q) => q.id === 'home'); return f.private + f.commons + f.circulation + f.overhead; }],
    ['unit counts A/B/C = 8/8/16 (A)', 8, (r) => r.units.A.count], ['(B)', 8, (r) => r.units.B.count], ['(C)', 16, (r) => r.units.C.count],
    ['C suite m² ("85 m²")', 85, (r) => r.units.C.rooms.filter((q) => /^s[A-Z]/.test(q.id)).reduce((s, q) => s + q.area, 0)],
    ['cloister m²', 777.6, (r, c) => CS(c, /^cloister$/)], ['commons /hh without cloister (163)', 163, (r, c) => (T_(r, 'commons') - CS(c, /^cloister$/)) / r.households],
    ['conservatories (16)', 16, (r, c) => c.rows.filter((s) => /^cons-/.test(s.id)).reduce((q, s) => q + s.n, 0)], ['lifts (4)', 4, (r) => r.liftCars.reduce((s, q) => s + q.cars, 0)],
    ['cloister length round, m (216)', 216, (r, c) => CS(c, /^cloister$/) / 3.6],
  ],
};

// ------------------------------------------------------------------ main
const fmt = (v, d = 2) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { validateBuilding } = await import(pathToFileURL(join(root, 'src/homes/validate.js')).href);
  const { resolveBuilding } = await import(pathToFileURL(join(root, 'src/homes/schema.js')).href);
  const result = {};
  for (const id of WANT) {
    const b = (await import(pathToFileURL(join(root, `src/homes/buildings/${id}.js`)).href)).default;
    const r = recompute(b); const c = commonsReadings(r);
    const tk = resolveBuilding(b).schedule; const vm = validateBuilding(b).metrics;
    result[id] = { r, c, tk, vm };
    if (JSON_OUT) continue;
    console.log(`\n================ ${b.name} (${id})`);
    console.log(`households ${r.households}  residents ${r.residents}  storeys ${r.storeysAll} (enclosed ${r.storeysEnclosed})  height ${fmt(r.heightAll, 1)} m (roof deck at ${fmt(r.heightToRoofDeck, 1)} m)  top dwelling floor at ${fmt(r.topDwellingZ, 1)} m`);
    console.log('unit types:');
    for (const u of Object.values(r.units)) console.log(`  ${u.id.padEnd(4)} x${String(u.count).padStart(3)}  occ ${u.occupants}  outline ${fmt(u.outlineArea)}  outdoor ${fmt(u.outdoor)}  private(outline-outdoor) ${fmt(u.privateByOutline)} (${pct(u.privateByOutline, PRIV).toFixed(3)}%)  private(sum of indoor rooms) ${fmt(u.privateByRooms)}  gap ${fmt(u.gap)}  = ${fmt(u.privateByOutline * SQFT, 0)} sq ft`);
    console.log('floors:');
    for (const f of r.floors) console.log(`  ${f.id.padEnd(12)} L${f.from}-${f.to} x${f.n} h${f.height}${f.roof ? ' ROOF' : ''}  plate ${fmt(f.plateArea, 1)}  units ${f.units}  priv ${fmt(f.private, 1)}  privOut ${fmt(f['private-outdoor'], 1)}  commons ${fmt(f.commons, 1)}  shOut ${fmt(f['shared-outdoor'], 1)}  circ ${fmt(f.circulation, 1)}  over ${fmt(f.overhead, 1)}  void ${fmt(f.void, 1)}  unassigned ${fmt(f.unassigned, 1)}`);
    const rows = [
      ['households', r.households, tk.households], ['residents', r.residents, tk.residents],
      ['private total', r.total.private, tk.total.private], ['private / hh', r.per.private, tk.perHousehold.private],
      ['commons total', r.total.commons, tk.total.commons], ['commons / hh', r.per.commons, tk.perHousehold.commons],
      ['private outdoor total', r.total['private-outdoor'], tk.total['private-outdoor']],
      ['shared outdoor total (incl site)', r.total['shared-outdoor'], tk.total['shared-outdoor']],
      ['circulation total', r.total.circulation, tk.total.circulation], ['overhead total (declared)', r.total.overhead, tk.total.overhead],
      ['unassigned plate', r.total.unassigned, tk.total.unassigned], ['void', r.total.void, tk.total.void],
      ['plate x levels', r.total.plate, tk.total.plate], ['gross internal (enclosed)', r.grossEnclosed, tk.total.gia],
      ['net to gross', r.netToGross, tk.netToGross], ['storeys', r.storeysAll, vm.storeys], ['height', r.heightAll, vm.height],
    ];
    console.log('audit vs toolkit:');
    for (const [k, a, t] of rows) console.log(`  ${k.padEnd(34)} ${fmt(a, 3).padStart(14)} ${fmt(t, 3).padStart(14)}  ${Math.abs(pct(a, t)) > 0.1 ? 'DIFF ' + pct(a, t).toFixed(3) + '%' : 'ok'}`);
    const hh = r.households;
    console.log('commons readings:');
    console.log('  generous (as declared) ' + fmt(c.generous, 1) + ' = ' + fmt(c.generous / hh) + ' /hh (' + pct(c.generous / hh, COMM).toFixed(2) + '%) ' + (Math.abs(pct(c.generous / hh, COMM)) <= 2 ? 'PASS' : 'FAIL'));
    console.log('  strict (rooms with a named use and a door) ' + fmt(c.strict, 1) + ' = ' + fmt(c.strict / hh) + ' /hh (' + pct(c.strict / hh, COMM).toFixed(2) + '%) ' + (Math.abs(pct(c.strict / hh, COMM)) <= 2 ? 'PASS' : 'FAIL') + '   excluded ' + fmt(c.excluded, 1) + '; borderline kept ' + fmt(c.borderline, 1));
    for (const g of c.groups.filter((q) => q.excludedStrict)) console.log('    EXCLUDED  ' + g.floor + ' L' + g.from + '-' + g.to + ' ' + g.type + ' "' + g.name + '" x' + g.count + ' rooms x' + g.n + ' levels = ' + fmt(g.total, 1) + '  [' + g.ids.join(',') + ']  ' + g.excludedStrict);
    const bord = new Map(); for (const g of c.groups.filter((q) => !q.excludedStrict && q.borderline)) { const k = g.borderline; bord.set(k, (bord.get(k) || 0) + g.total); }
    for (const [k, v] of bord) console.log('    borderline ' + fmt(v, 1) + '  ' + k);
    const sn = simNumbers(r);
    console.log('for the sim: enclosed gross ' + fmt(sn.enclosed, 1) + ' = ' + fmt(sn.enclosedPerHH) + ' m²/hh = ' + fmt(sn.enclosedPerHH * SQFT, 0) + ' sq ft/hh (' + sn.enclosedOverSim.toFixed(3) + ' x 6,500); ' + fmt(sn.enclosedPerPerson) + ' m²/person');
    console.log('             of which private ' + fmt(r.per.private) + ' commons ' + fmt(r.per.commons) + ' circulation ' + fmt(r.per.circulation) + ' overhead ' + fmt(r.per.overhead) + ' unassigned ' + fmt(r.per.unassigned));
    console.log('             built slab ' + fmt(sn.slab, 1) + ' = ' + fmt(sn.slabPerHH) + ' m²/hh = ' + fmt(sn.slabPerHH * SQFT, 0) + ' sq ft/hh (' + sn.slabOverSim.toFixed(3) + ' x 6,500); ' + fmt(sn.slabPerPerson) + ' m²/person; = ' + fmt(sn.simPlateFloorsSlab, 1) + ' sim plates');
    console.log('             plates: ' + sn.plates.map((q) => q.id + ' ' + fmt(q.plate, 1) + ' (' + q.overSim.toFixed(2) + 'x)').join(', '));
    console.log('rationale claims (claimed / recomputed / difference):');
    for (const [label, claimed, fnc] of CLAIMS[id] || []) { const v = fnc(r, c); const d = pct(claimed, v); console.log('  ' + (Math.abs(d) > 0.1 ? 'DIFF ' : 'ok   ') + label.padEnd(72) + String(claimed).padStart(10) + fmt(v, 3).padStart(14) + (Math.abs(d) > 0.1 ? '  ' + d.toFixed(2) + '%' : '')); }
    console.log(`problems found by own geometry checks: ${r.problems.length}`);
    for (const p of r.problems) console.log(`  [${p.where}] ${p.msg}`);
    if (SHOW_SPACES) {
      console.log('all floor spaces:');
      for (const s of r.spaceRows) console.log(`  ${String(s.floor).padEnd(12)} L${s.from}-${s.to} x${s.n}  ${s.cat.padEnd(14)} ${String(s.type).padEnd(13)} ${fmt(s.area, 1).padStart(9)}  tot ${fmt(s.area * s.n, 1).padStart(10)}  ${s.id}  "${s.name}"${s.declaredCat ? ' [cat:' + s.declaredCat + ']' : ''}${s.outdoorFlag != null ? ' [outdoor:' + s.outdoorFlag + ']' : ''}${s.walk ? ' [walk]' : ''}${s.roof ? ' [roof floor]' : ''}`);
    }
  }
  if (JSON_OUT) console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k, v]) => [k, { r: { ...v.r, units: Object.fromEntries(Object.entries(v.r.units).map(([i, u]) => [i, { ...u, rooms: u.rooms.map(({ poly, ...q }) => q), outline: undefined }])) }, c: v.c, sim: simNumbers(v.r) }]))));
}

// ------------------------------------------------------------------ front doors: where they are, how far to stairs and lifts
// Straight-line and Manhattan distance from each placed front door to the nearest stair / lift core rectangle.
// Straight-line is a hard lower bound on the walking distance, so the toolkit's maxTravel must not be below it.
export function frontDoors(b) {
  const rows = [];
  const dRect = (p, poly, manhattan) => { const q = bb(poly); const dx = Math.max(q.x0 - p[0], 0, p[0] - q.x1), dy = Math.max(q.y0 - p[1], 0, p[1] - q.y1); return manhattan ? dx + dy : Math.hypot(dx, dy); };
  for (const fl of flat(b.floors)) {
    const [from, to] = lv(fl.levels);
    const cores = flat(fl.cores || b.cores).filter((c) => { if (!c.levels) return true; const [f, t] = lv(c.levels); return f <= to && t >= from; });
    const spaces = flat(fl.spaces);
    for (const pl of flat(fl.units)) {
      let u = b.units[pl.unit] || Object.values(b.units).find((q) => q.id === pl.unit); while (u.base) u = u.base;
      const outline = u.outline; const tr = placePoly(outline, pl);
      for (const d of flat(u.doors).filter((q) => q.entry && q.at)) {
        const [p] = tr([d.at]);
        const near = (kind, man) => Math.min(...cores.filter((c) => c.kind === kind).map((c) => dRect(p, c.shape, man)));
        // which floor space touches the door (the space whose polygon the point lies on or within 0.05 m of)
        const touching = spaces.filter((s) => s.parts.some((q) => { const r = bb(q); return p[0] >= r.x0 - 0.05 && p[0] <= r.x1 + 0.05 && p[1] >= r.y0 - 0.05 && p[1] <= r.y1 + 0.05; })).map((s) => `${s.id}:${s.type}`);
        rows.push({ floor: fl.id, unit: u.id, label: pl.label || '', door: d.a, at: p.map((v) => +v.toFixed(2)), stairLine: near('stair', false), stairManhattan: near('stair', true), liftLine: near('lift', false), liftManhattan: near('lift', true), opensOnto: touching });
      }
    }
  }
  return rows;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && args.includes('--doors')) {
  for (const id of WANT) {
    const b = (await import(pathToFileURL(join(root, `src/homes/buildings/${id}.js`)).href)).default;
    console.log(`\n== front doors, ${id}`);
    const seen = new Set();
    for (const r of frontDoors(b)) { const k = r.unit + r.at.join(); if (seen.has(k)) continue; seen.add(k);
      console.log(`  ${r.floor.padEnd(10)} ${r.unit} ${r.door.padEnd(7)} at ${String(r.at).padEnd(13)} stair: line ${r.stairLine.toFixed(1)} manh ${r.stairManhattan.toFixed(1)}  lift: line ${r.liftLine.toFixed(1)} manh ${r.liftManhattan.toFixed(1)}  onto ${r.opensOnto.join(', ')}`); }
  }
}
