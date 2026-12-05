// plangen archetypes: the fitting engine. An archetype is a designed home described relationally (see FORMAT below
// and docs/research/plangen.md, "Archetypes"); fitArchetype() stretches it onto a concrete plot of the home band,
// rejects it when a limit is broken, and livability() scores the result. chooseHome() fits every archetype that suits
// the household and the plot, both ways round, and keeps the best; the generic strip planner (home.js) is the fallback.
//
// FORMAT
//   { id, name, idea, households: ['family4', ...], plots: ['single' | 'corner' | 'gallery'],
//     bays: [ { id, w: [min, ideal, max], when: (hh) => bool, corner: true,   // bays in order ALONG the window wall
//               rows: [ { id, type, name, till: metres from the facade | 'D', note, main, cols: [{ id, type, name, share }] },
//                       { terrace: true, id, name, min: 2.4, max: 7 } ] } ],  // rows from the facade IN to the corridor
//     links: [ [a, b, 'open' | 'opening' | 'door' | 'sliding' | 'double' | 'glazed', { w, optional }] ],
//     entry: room id (must reach the corridor), back: room id (second way out, optional) }
// A bay is a slice of the plot from facade to corridor. Its rows stack inward; a row may be split into cols along the
// facade. Rows with the same id at the same depths in neighbouring bays are one room (a hall, a gallery). One terrace
// row takes up the plot's slack so the private area is exactly 418.06 m2. In a corner bay (corner: true, plots:
// ['corner']) the bay is the whole corner of the building; a row with `cols` there has three: arm, corner, arm.
import { sharedEdges, polyArea, bbox, centroid } from '../../homes/geom.js';
import { bandPoly, bandArea, snapCut, cornersBetween, PRIVATE } from '../zoning.js';
import { dist, lerp } from '../poly.js';
import { layoutHome } from '../home.js';
import { furnishHome } from '../furnish.js';
import { TYPES } from '../../homes/schema.js';
import { validateUnit } from '../../homes/validate.js';
import { emitUnit } from '../emit.js';

const SOCIAL = new Set(['living', 'dining', 'kitchen', 'playroom', 'studio', 'wintergarden', 'nook']);

export function plotKind(zone, cell) {
  const n = cornersBetween(cell.run, cell.g0, cell.g1, 0, zone.D).length;
  return n === 0 ? (zone.corridor.open ? 'gallery' : 'single') : n === 1 ? 'corner' : 'end';
}

/** The numbers an archetype's `fits` test sees: length of window wall, depth, and for each corner the arm before it, its zone and the arm after. */
export function plotShape(zone, cell, deck = 0) {
  const cs = cornersBetween(cell.run, cell.g0, cell.g1, 0, zone.D);
  return { kind: plotKind(zone, cell), deck, length: cell.g1 - cell.g0, depth: zone.D, corners: cs.map((c) => ({ before: c.g - c.zl - cell.g0, zone: c.zl + c.zr, after: cell.g1 - c.g - c.zr })), arms: cs.length ? [cs[0].g - cs[0].zl - cell.g0, ...cs.slice(1).map((c, i) => c.g - c.zl - cs[i].g - cs[i].zr), cell.g1 - cs[cs.length - 1].g - cs[cs.length - 1].zr] : [cell.g1 - cell.g0] };
}

/** Fit one archetype to one plot. Returns a home (same shape as layoutHome's) or { reject: reason }. */
export function fitArchetype(zone, cell, hh, arch, opts = {}) {
  const { run, g0, g1 } = cell, D = zone.D;
  const kind = plotKind(zone, cell);
  const deck = opts.deck > 0 ? opts.deck : 0;
  if (!arch.plots.includes(kind) && !(kind === 'gallery' && arch.plots.includes('single'))) return { reject: `not for a ${kind} plot` };
  // a stepped tier (a roof garden in front of the window wall) takes only an archetype that says what opens on to it
  if (deck && !arch.deck) return { reject: 'no roof garden in this design (stepped tier)' };
  if (arch.fits && !arch.fits(plotShape(zone, cell, deck))) return { reject: 'not this shape of plot' };
  if (arch.households && !arch.households.includes(hh.id)) return { reject: `not for ${hh.id}` };
  const acc = !!hh.accessible, doorW = acc ? 0.95 : 0.9;
  let bays = arch.bays.filter((b) => !b.when || b.when(hh)).map((b) => ({ ...b }));
  // one archetype, more than one kind of plot: on a plot with fewer corners than the archetype has corner bays, the
  // corner bays that say how (flat: { w, rows }) become ordinary bays, the last declared first
  { const nc = cornersBetween(run, g0, g1, 0, D).length;
    for (let i = bays.length - 1, extra = bays.filter((b) => b.corner).length - nc; i >= 0 && extra > 0; i--) if (bays[i].corner && bays[i].flat) { bays[i] = { ...bays[i], corner: false, w: bays[i].flat.w, rows: bays[i].flat.rows || bays[i].rows, flattened: true }; extra--; } }
  if (opts.mirror) bays = bays.slice().reverse();
  const plotArea = bandArea(run, g0, g1, 0, D), need = plotArea - PRIVATE;
  const L = g1 - g0;
  // ---- widths along the window wall
  const terrBay = bays.find((b) => b.rows.some((r) => r.terrace));
  if (!terrBay) return { reject: 'archetype has no terrace row' };
  const cut = (g, lo, hi, t0 = 0, t1 = D) => (hi < lo - 1e-9 ? null : snapCut(run, g, lo, hi, t0, t1));
  const spread = (list, len) => {
    // distribute `len` over bays within [min, max], as near the ideals as it can; up to a fifth over the maxima when the plot is long
    const mn = list.reduce((s, b) => s + b.w[0], 0), id = list.reduce((s, b) => s + b.w[1], 0), mx = list.reduce((s, b) => s + b.w[2], 0);
    if (len < mn - 0.4 || len > mx * 1.2 + 0.8) return null;
    if (len > mx) return list.map((b) => (b.w[2] * len) / mx);
    return list.map((b) => (len >= id ? b.w[1] + ((len - id) * (b.w[2] - b.w[1])) / Math.max(1e-9, mx - id) : b.w[1] - ((id - len) * (b.w[1] - b.w[0])) / Math.max(1e-9, id - mn)));
  };
  const order = new Map(arch.bays.map((b, i) => [b.id, i]));
  // optional bays go in reverse order of declaration; `optional: n` (a number) goes before those with a smaller one
  const rankOf = (x) => (typeof x.optional === 'number' ? x.optional : 0);
  const lastOptional = (list) => list.filter((x) => x.optional).sort((p, q) => rankOf(q) - rankOf(p) || order.get(q.id) - order.get(p.id))[0];
  // the terrace bay is as wide as gives a loggia about 3.6 m deep
  { const tr = terrBay.rows.find((r) => r.terrace); const deep = Math.min(tr.max ?? 7.5, D - 3); const want = need / (tr.ideal || 3.6);
    terrBay.w = [Math.max(terrBay.w[0], need / deep + 0.15), 0, Math.max(terrBay.w[2], need / 4.4)]; terrBay.w[1] = Math.max(terrBay.w[0], Math.min(terrBay.w[2], want)); }
  const cs = cornersBetween(run, g0, g1, 0, D);
  let wrapIdx = bays.map((b, i) => (b.corner ? i : -1)).filter((i) => i >= 0);
  if (wrapIdx.length !== cs.length) return { reject: cs.length ? `needs ${cs.length} corner bay(s), has ${wrapIdx.length}` : 'corner archetype on a straight plot' };
  let bounds = [g0];
  if (cs.length) {
    // segments of ordinary bays between the corner bays; each corner bay takes its corner zone and whatever its neighbours leave
    const segs = []; let prev = 0;
    for (const wi of [...wrapIdx, bays.length]) { segs.push(bays.slice(prev, wi)); prev = wi + 1; }
    const avail = segs.map((_, k) => (k === 0 ? cs[0].g - cs[0].zl - g0 : k === cs.length ? g1 - cs[k - 1].g - cs[k - 1].zr : cs[k].g - cs[k].zl - cs[k - 1].g - cs[k - 1].zr));
    const out = [];
    for (let k = 0; k < segs.length; k++) {
      let list = segs[k];
      const mn = () => list.reduce((q, x) => q + x.w[0], 0), mx = () => list.reduce((q, x) => q + x.w[2], 0);
      // too short for its bays: optional bays go, the farthest from the corner first
      while (list.length && avail[k] < mn() - 0.4) { const drop = lastOptional(list); if (!drop) return { reject: `arm of ${Math.max(0, avail[k]).toFixed(1)} m is too short for ${list.map((x) => x.id).join('+')}` }; list = list.filter((x) => x !== drop); }
      const len = list.length ? Math.min(avail[k], mx() * 1.15) : 0;
      const spare = avail[k] - len;                       // goes to the corner bay next door
      if (spare > (k > 0 && k < cs.length ? 9 : 4.6)) return { reject: `arm of ${avail[k].toFixed(1)} m is too long for ${list.map((x) => x.id).join('+') || 'nothing'}` };
      out.push({ list, len, spare, w: list.length ? spread(list, len) : [] });
      if (!list.includes(terrBay) && segs[k].includes(terrBay)) return { reject: 'no room for the loggia bay' };
      if (list.length && !out[k].w) return { reject: 'arms do not fit' };
    }
    const nb = [];
    bounds = [];
    for (let k = 0; k < segs.length; k++) {
      const o = out[k];
      let g = k === 0 ? g0 : k === cs.length ? g1 - o.len : cs[k - 1].g + cs[k - 1].zr + o.spare / 2;
      bounds.push(g);
      for (let q = 0; q < o.list.length; q++) { nb.push(o.list[q]); g += o.w[q]; bounds.push(g); }
      if (k < cs.length) nb.push({ ...bays[wrapIdx[k]], cz: cs[k] });
    }
    bounds[bounds.length - 1] = g1;
    bays = nb;
    wrapIdx = bays.map((b, i) => (b.corner ? i : -1)).filter((i) => i >= 0);
  } else {
    while (L < bays.reduce((q, x) => q + x.w[0], 0) - 0.4) { const drop = lastOptional(bays); if (!drop) break; bays = bays.filter((x) => x !== drop); }
    const w = spread(bays, L);
    if (!w) return { reject: `plot of ${L.toFixed(1)} m does not fit the bays` };
    let g = g0;
    for (const x of w) { g += x; bounds.push(g); }
    bounds[bounds.length - 1] = g1;
  }
  // snap inner cuts to legal positions (bends in the facade)
  for (let i = 1; i < bounds.length - 1; i++) {
    if (wrapIdx.includes(i) || wrapIdx.includes(i - 1)) { const cz = bays[wrapIdx.includes(i) ? i : i - 1].cz; if (bounds[i] > cz.g - cz.zl + 1e-6 && bounds[i] < cz.g + cz.zr - 1e-6) return { reject: 'a wall falls in the corner' }; continue; }
    const s = cut(bounds[i], bounds[i - 1] + 1.8, bounds[i + 1] - 1.8);
    if (s == null) return { reject: 'no legal wall position for a bay' };
    bounds[i] = s;
  }
  // ---- rooms
  const rooms = [], issues = [];
  const add = (id, spec, a, b, t0, t1) => {
    const prev = rooms.find((r) => r.id === id);
    if (prev && Math.abs(prev.t0 - t0) < 1e-6 && Math.abs(prev.t1 - t1) < 1e-6 && Math.abs(prev.g1 - a) < 1e-6) { const bp = bandPoly(run, prev.g0, b, t0, t1); Object.assign(prev, { g1: b, poly: bp.poly, nOuter: bp.nOuter, area: polyArea(bp.poly) }); return prev; }
    const bp = bandPoly(run, a, b, t0, t1);
    const T = TYPES[spec.type];
    if (!T) throw new Error(`archetype ${arch.id}: unknown room type "${spec.type}" for ${id}`);
    const r = { id: prev ? `${id}_${rooms.length}` : id, base: id, type: spec.type, name: spec.name || T.label, poly: bp.poly, nOuter: bp.nOuter, g0: a, g1: b, t0, t1, area: polyArea(bp.poly), strip: spec.type === 'terrace' ? 'facade' : t0 < 1e-6 ? 'facade' : t1 > D - 1e-6 ? 'service' : 'hall', note: spec.note || null, main: !!spec.main, role: spec.role || null, wet: spec.type === 'bath' || spec.type === 'wc', ensuite: !!spec.ensuite, buffer: spec.buffer || null, flex: !!spec.flex };
    rooms.push(r);
    return r;
  };
  for (let i = 0; i < bays.length; i++) {
    const b = bays[i], a = bounds[i], e = bounds[i + 1];
    if (e - a < 1.2) return { reject: `bay ${b.id} has no width` };
    let t = 0;
    for (const row of b.rows) {
      let t1;
      if (row.terrace) {
        let lo = 0.5, hi = Math.min(row.max ?? 7.5, D - 3);
        const A = (d) => bandArea(run, a, e, 0, d);
        if (A(hi) < need - 1e-6) return { reject: 'terrace bay too narrow for the slack' };
        for (let q = 0; q < 40; q++) { const m = (lo + hi) / 2; if (A(m) < need) lo = m; else hi = m; }
        t1 = (lo + hi) / 2;
        if (t1 < (row.min ?? 2.4) - 1e-6) return { reject: `loggia only ${t1.toFixed(1)} m deep` };
        add(row.id || 'terrace', { type: 'terrace', name: row.name || 'Loggia', note: row.note }, a, e, 0, t1);
        t = t1; continue;
      }
      t1 = row.till === 'D' || row.till == null ? D : Math.min(row.till, D);
      if (t1 - t < (row.min ?? 1.4) - 1e-6) { if (row.optional) continue; return { reject: `row ${row.id} has only ${(t1 - t).toFixed(1)} m of depth` }; }
      if (row.max && t1 - t > row.max + 1e-6) return { reject: `row ${row.id} is ${(t1 - t).toFixed(1)} m deep (max ${row.max})` };
      const cols = (row.cols || []).filter((c) => !c.when || c.when(hh));
      if (cols.length > 1) {
        const list = opts.mirror ? cols.slice().reverse() : cols;
        let x = a;
        if (b.corner) {
          // three cells: the arm before the corner, the corner itself, the arm after (zone edges for this depth)
          const cz = cornersBetween(run, a - 1e-6, e + 1e-6, t, t1)[0];
          if (!cz || list.length !== 3) return { reject: 'a corner row needs three cols' };
          const xs = [a, cz.g - cz.zl, cz.g + cz.zr, e];
          for (let q = 0; q < 3; q++) { const wq = xs[q + 1] - xs[q]; if (wq < 0.3) continue; if (wq < 2.3 && q !== 1) return { reject: `the corner is too blunt: ${list[q].id} would be ${wq.toFixed(1)} m wide` }; add(list[q].id, list[q], xs[q], xs[q + 1], t, t1); }
        } else {
          // side by side: each wall at its share of the width, snapped to a legal position; a wall with no legal place
          // rejects the fit (it used to let the first room take the whole width and the others vanish)
          const tot = list.reduce((s, c) => s + (c.share || 1), 0);
          let lost = null;
          for (let q = 0; q < list.length; q++) {
            const c = list[q];
            const x1 = q === list.length - 1 ? e : cut(x + ((e - a) * (c.share || 1)) / tot, x + 1.3, e - 1.3 * (list.length - 1 - q), t, t1);
            if (x1 == null) { lost = `no legal wall between ${c.id} and ${list[q + 1].id} in bay ${b.id}`; break; }
            if (x1 - x > 0.3) add(c.id, c, x, x1, t, t1);
            x = x1;
          }
          if (lost) return { reject: lost };
        }
      } else add(row.id, cols[0] ? { ...row, ...cols[0] } : row, a, e, t, t1);
      t = t1;
    }
    if (D - t > 0.05) return { reject: `bay ${b.id} does not reach the corridor` };
  }
  // a household short of bedrooms (a bay had to go) takes over the rooms marked flex: the study becomes a child's room
  { let short = 1 + (hh.children || 0) - rooms.filter((r) => r.type === 'bedroom').length;
    for (const r of rooms) { if (short <= 0) break; if (r.flex && r.type !== 'bedroom' && r.t0 < 1e-6 && r.area >= 9) { r.was = r.name; r.type = 'bedroom'; r.name = 'Child\u2019s room'; r.note = null; short--; } } }
  // ---- doors
  const doors = [], opens = [], windows = [];
  const declared = new Set(arch.bays.flatMap((x) => [...x.rows, ...((x.flat && x.flat.rows) || [])].flatMap((r) => [r.id || (r.terrace ? 'terrace' : null), ...(r.cols || []).map((c) => c.id)])));
  const byId = (id) => rooms.find((r) => r.id === id);
  const wall = (ra, rb, min) => sharedEdges(ra.poly, rb.poly, 1e-5, min).sort((p, q) => q.len - p.len)[0] || null;
  // a room made of pieces of different depth (a hall that widens behind the loggia) is one space: its pieces are open to each other
  for (const r of rooms) if (r.id !== r.base) { const mate = rooms.filter((q) => q.base === r.base && q !== r).map((q) => [q, wall(q, r, 0.9)]).filter((x) => x[1]).sort((p, q) => q[1].len - p[1].len)[0]; if (mate) opens.push([mate[0].id, r.id]); r.name = mate ? mate[0].name : r.name; }
  const pieces = (id) => rooms.filter((r) => r.base === id);
  const pair = (a, b) => { let best = null; for (const ra of pieces(a)) for (const rb of pieces(b)) { const w = wall(ra, rb, 0.5); const len = w ? w.len : -1; if (!best || len > best.len) best = { ra, rb, len }; } return best || {}; };
  for (const [a, b, kindL = 'door', o = {}] of arch.links) {
    const { ra, rb } = pair(a, b);
    if (!ra || !rb) {
      // a room left out by `when`, or an optional row that had no depth, takes its links with it; an unknown id is an author's slip
      const missing = !ra ? a : b;
      if (!declared.has(missing)) throw new Error(`archetype ${arch.id}: link ${a}-${b} names a room "${missing}" that no bay declares`);
      continue;
    }
    if (kindL === 'open') { if (!wall(ra, rb, 0.9)) { if (o.optional) continue; return { reject: `${a} and ${b} share no wall to open` }; } opens.push([ra.id, rb.id]); continue; }
    const want = o.w ?? (kindL === 'opening' ? 2.4 : kindL === 'glazed' ? 2.4 : kindL === 'double' ? 1.6 : doorW);
    const minW = kindL === 'opening' || kindL === 'glazed' || kindL === 'double' ? Math.max(doorW, 1.2) : doorW;
    const e = wall(ra, rb, minW + 0.2);
    if (!e) { if (o.optional) continue; return { reject: `${a} and ${b} share no wall for a door` }; }
    const w = Math.max(minW, Math.min(want, e.len - 0.3));
    const tpos = o.at != null ? o.at : kindL === 'door' ? Math.min(0.5, (w / 2 + 0.45) / e.len) : 0.5;
    doors.push({ a: ra.id, b: rb.id, at: lerp(e.a, e.b, tpos), w, kind: kindL === 'door' ? 'hinged' : kindL === 'sliding' ? 'sliding' : kindL, dir: [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len], ...(kindL === 'door' ? { into: TYPES[rb.type].habitable || rb.type === 'bath' ? rb.id : ra.id } : {}) });
  }
  const corridorEdge = (r) => { const out = []; if (r.t1 < D - 1e-6) return out; for (let i = r.nOuter; i < r.poly.length - 1; i++) if (dist(r.poly[i], r.poly[i + 1]) >= 1.3) out.push([r.poly[i], r.poly[i + 1]]); return out.sort((p, q) => dist(q[0], q[1]) - dist(p[0], p[1])); };
  const entryR = pieces(arch.entry).find((r) => corridorEdge(r).length) || byId(arch.entry);
  if (!entryR) return { reject: 'no entry room' };
  const ce = corridorEdge(entryR)[0];
  if (!ce) return { reject: 'the entry has no wall on the corridor' };
  let backR = null, be = null;
  for (const bid of [].concat(arch.back || [])) { const br = pieces(bid).find((r) => r !== entryR && corridorEdge(r).length); if (br && !backR) { backR = br; be = corridorEdge(br)[0]; } }
  // the two doors as far apart as their walls allow (an escape route is worth more the farther it is from the first)
  const along = (edge, w) => { const len = dist(edge[0], edge[1]); const m = Math.min(0.5, (w / 2 + 0.45) / len); return [m, 0.5, 1 - m].map((t) => lerp(edge[0], edge[1], t)); };
  let frontAt = lerp(ce[0], ce[1], 0.5), backAt = null;
  if (be) { let far = -1; for (const p of along(ce, 1.0)) for (const q of along(be, doorW)) { const d = dist(p, q); if (d > far) { far = d; frontAt = p; backAt = q; } } }
  doors.push({ a: entryR.id, b: 'out', at: frontAt, w: 1.0, entry: true, hinge: 'end' });
  if (backAt) doors.push({ a: backR.id, b: 'out', at: backAt, w: doorW, escape: true });
  // every room reachable from the entry
  { const adj = new Map(rooms.map((r) => [r.id, []])); for (const d of doors) if (d.b !== 'out') { adj.get(d.a).push(d.b); adj.get(d.b).push(d.a); } for (const [a, b] of opens) { adj.get(a).push(b); adj.get(b).push(a); }
    const seen = new Set([entryR.id]), q = [entryR.id]; while (q.length) for (const n of adj.get(q.pop())) if (!seen.has(n)) { seen.add(n); q.push(n); }
    const lost = rooms.filter((r) => !seen.has(r.id)); if (lost.length) return { reject: `no way into ${lost.map((r) => r.id).join(', ')}` }; }
  if (!backAt) for (const r of rooms) if (r.type === 'hall' || r.type === 'entry') r.protected = true;
  // ---- windows on every facade edge
  for (const r of rooms) {
    if (r.t0 > 1e-6 || r.type === 'terrace') continue;
    for (let i = 0; i < r.nOuter - 1; i++) {
      const a = r.poly[i], b = r.poly[i + 1], len = dist(a, b);
      if (len < 1.3) continue;
      const big = SOCIAL.has(r.type);
      const w = len < 2.2 ? len - 0.5 : big ? Math.min(len - 0.8, 6.0) : Math.min(len - 1.0, 2.6);
      if (w >= 0.75) windows.push({ room: r.id, edge: i, at: lerp(a, b, 0.5), w: Math.round(w * 20) / 20, kind: big ? 'full' : 'window' });
    }
  }
  // an open access gallery (deck access): the rooms that reach it get windows on it, ordinary ones for rooms you live
  // in, high ones for wet and service rooms, none within reach of the front or back door
  if (zone.corridor.open) {
    const doorsOut = [frontAt, backAt].filter(Boolean);
    for (const r of rooms) {
      if (r.t1 < D - 1e-6 || r.type === 'terrace') continue;
      const live = !!TYPES[r.type]?.habitable || SOCIAL.has(r.type);
      const high = ['bath', 'wc', 'utility', 'pantry', 'storage', 'dressing', 'entry', 'hall'].includes(r.type);
      if (!live && !high) continue;
      for (let i = r.nOuter; i < r.poly.length - 1; i++) {
        const a = r.poly[i], b = r.poly[i + 1], len = dist(a, b);
        if (len < 1.6) continue;
        const w = live ? Math.min(len - 1.0, SOCIAL.has(r.type) ? 3.0 : 1.8) : Math.min(0.9, len - 0.7);
        if (w < 0.7) continue;
        // keep the window 0.6 m clear of a door in the same wall: the free stretch either side of the door
        let lo = 0, hi = len;
        const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        const spots = [[lo, hi]];
        for (const p of doorsOut) {
          const s1 = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], off = Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]);
          if (off > 0.05 || s1 < -0.6 || s1 > len + 0.6) continue;
          const half = 0.55 + 0.6;
          for (let k = spots.length - 1; k >= 0; k--) { const [x0, x1] = spots[k]; if (s1 + half <= x0 || s1 - half >= x1) continue; spots.splice(k, 1, ...[[x0, s1 - half], [s1 + half, x1]].filter(([y0, y1]) => y1 - y0 > 0.1)); }
        }
        const best = spots.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
        if (!best) continue;
        const ww = Math.min(w, best[1] - best[0] - 0.3);
        if (ww < 0.7) continue;
        const mid = (best[0] + best[1]) / 2;
        windows.push({ room: r.id, edge: i, at: [a[0] + u[0] * mid, a[1] + u[1] * mid], w: Math.round(ww * 20) / 20, kind: live ? 'window' : 'high', gallery: true });
      }
    }
  }
  // a stepped tier: the roof of the floor below is a garden in front of the window wall, glass doors to it from the rooms
  // the archetype names (arch.deck.from), and an opening from the loggia
  let deckR = null;
  if (deck) {
    const bp = bandPoly(run, g0, g1, -deck, 0);
    deckR = { id: 'deck', base: 'deck', type: 'terrace', name: arch.deck.name || 'Roof garden', note: arch.deck.note || 'The roof of the floor below, planted', poly: bp.poly, nOuter: bp.nOuter, g0, g1, t0: -deck, t1: 0, area: polyArea(bp.poly), strip: 'deck', main: false, role: null, wet: false, ensuite: false, buffer: null, flex: false };
    rooms.push(deckR);
    let n = 0;
    for (const id of [...(arch.deck.from || []), ...rooms.filter((r) => r.type === 'terrace' && r !== deckR).map((r) => r.base)]) {
      for (const r of pieces(id)) {
        if (r === deckR || r.t0 > 1e-6) continue;
        const e = wall(r, deckR, 1.6);
        if (!e) continue;
        const loggia = r.type === 'terrace';
        const w = loggia ? Math.min(2.4, e.len - 0.3) : Math.min(r.type === 'bedroom' ? 1.5 : 2.4, e.len - 0.6);
        // the glass door near one end of the wall, and the window of that wall moved into the rest of it
        const sd = loggia ? e.len / 2 : Math.min(e.len / 2, w / 2 + 0.6);
        doors.push({ a: r.id, b: deckR.id, at: lerp(e.a, e.b, sd / e.len), w, kind: loggia ? 'opening' : 'glazed', dir: [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len] });
        if (!loggia) for (let k = windows.length - 1; k >= 0; k--) {
          const win = windows[k]; if (win.room !== r.id) continue;
          const u = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len], d = [win.at[0] - e.a[0], win.at[1] - e.a[1]];
          if (Math.abs(d[0] * u[1] - d[1] * u[0]) > 0.05) continue;
          const lo = sd + w / 2 + 0.3, free = e.len - lo - 0.3;
          if (free < 0.9) { windows.splice(k, 1); continue; }
          const ww = Math.min(win.w, free);
          win.at = lerp(e.a, e.b, (lo + free / 2) / e.len); win.w = Math.round(ww * 20) / 20;
        }
        n++;
      }
    }
    if (!n) return { reject: 'nothing opens on to the roof garden' };
  }
  // an end wall on an open gallery or a free end: a second window wall for the room there
  const endOpen = (atStart) => !run.cyclic && ((atStart && Math.abs(g0) < 1e-6 && run.joints[0].type === 'end') || (!atStart && Math.abs(g1 - run.G) < 1e-6 && run.endJoint.type === 'end'));
  const outdoorArea = rooms.filter((r) => r.type === 'terrace').reduce((s, r) => s + r.area, 0);
  const outline = bandPoly(run, g0, g1, deck ? -deck : 0, D).poly;
  const privateArea = polyArea(outline) - outdoorArea;
  if (Math.abs(privateArea - PRIVATE) > PRIVATE * 0.008) return { reject: `private area ${privateArea.toFixed(1)}` };
  const facade = rooms.filter((r) => r.t0 < 1e-6 && r !== deckR).sort((p, q) => p.g0 - q.g0).map((r) => r.id);
  return {
    id: opts.id || 'H', hh, run, g0, g1, outline, rooms, doors, opens, windows, issues, corner: kind === 'corner', corners: cs.length, privateArea, outdoorArea, plotArea,
    twoExits: !!backAt, protectedHall: !backAt, frontAt, backAt, hallW: 1.5, D, df: zone.df, tS: 9, bbox: bbox(outline), centroid: centroid(outline), facade, endOpen: [endOpen(true), endOpen(false)],
    xArm: 0, yArm: 1, tArm: 0, archetype: arch.id, archetypeName: arch.name, idea: arch.idea, mirrored: !!opts.mirror, plot: kind, deck,
  };
}
// ---------------------------------------------------------------- livability

// ---- the honest corridor test (see docs/research/plangen.md, "Livability"): a space is circulation by its shape and its
// use, not by its name or its width. A space (the pieces of one room id taken together) is circulation when it is
//   elongated   length over width above 2.4, or under 1.6 m wide and over 2.4 m long;
//   access      it has doors, openings or open sides to at least three other rooms (two, if nothing in it is furniture
//               you would sit, eat, sleep or work at);
//   unfurnished at most one piece of dwelling furniture (sofa, armchair, chair, table, desk, bed, island);
//   unlit       no window of its own (a glass door to the loggia is not a window wall).
// A circulation space open along its side to a living room (open wall, or an opening of 1.2 m or more) is part of that
// room for the open length only (open length x its width); the rest is corridor. The longest stretch of it not open to a
// living room is a "run"; a run over 9 m costs points. Rooms whose size is not sane for their use also cost points.
const NOT_ACCESS = new Set(['terrace', 'bath', 'wc', 'storage', 'pantry', 'utility', 'dressing', 'kitchen']);
const DWELL = /^(sofa|armchair|chair|table|desk|bed|daybed|island|cot|bunk|stool|workbench)/;
export const ROOM_SIZE = { bedroom: [12, 45], guest: [12, 45], bath: [4, 16], dressing: [0, 15], storage: [0, 12], pantry: [0, 12], wc: [2, 7] };
export const RUN_MAX = 9;

/** The circulation spaces of a home: [{ id, ids, area, length, width, corridor (m2 counted as corridor), living (m2 open to living), run (m), accesses, dwell }]. */
export function circulation(home) {
  const rooms = home.rooms, by = new Map(rooms.map((r) => [r.id, r]));
  // one space = the pieces of one room id that are open to each other (two landings of the same name apart are two spaces)
  const groups = new Map();
  { const par = new Map(rooms.map((r) => [r.id, r.id])); const f = (x) => (par.get(x) === x ? x : (par.set(x, f(par.get(x))), par.get(x)));
    for (const [a, b] of home.opens) { const ra = by.get(a), rb = by.get(b); if (ra && rb && (ra.base || ra.id) === (rb.base || rb.id)) par.set(f(a), f(b)); }
    for (const r of rooms) { if (NOT_ACCESS.has(r.type)) continue; const k = f(r.id); (groups.get(k) || groups.set(k, []).get(k)).push(r); } }
  const furn = home.furnByRoom || {};
  const out = [];
  for (const [key, ps] of groups) {
    const ids = new Set(ps.map((p) => p.id));
    const A = ps.reduce((s, p) => s + p.area, 0);
    const deep = (p) => Math.max(0.3, (p.t1 ?? 0) - (p.t0 ?? 0));
    const La = ps.reduce((s, p) => s + p.area / deep(p), 0), Dm = Math.max(...ps.map(deep));
    const L = Math.max(La, Dm), W = A / L;
    const elongated = L / W > 2.4 || (W < 1.6 && L > 2.4);
    if (!elongated) continue;
    if ((home.windows || []).some((w) => ids.has(w.room))) continue;
    const dwell = ps.reduce((s, p) => s + (furn[p.id] || []).filter((k) => DWELL.test(k)).length, 0);
    const others = new Set();
    for (const d of home.doors) { const ia = ids.has(d.a), ib = ids.has(d.b); if (ia !== ib) others.add(ia ? (d.b === 'out' ? 'out' + others.size : d.b) : d.a); }
    for (const [a, b] of home.opens) { const ia = ids.has(a), ib = ids.has(b); if (ia !== ib) others.add(ia ? b : a); }
    const accesses = others.size;
    if (dwell > 1 || accesses < (dwell ? 3 : 2)) continue;
    // the open length to living rooms, and the stretch of the space's length it covers (in band position g)
    let O = 0; const cover = [];
    const stacked = (p, q) => Math.abs(q.t1 - p.t0) < 0.05 || Math.abs(q.t0 - p.t1) < 0.05;
    const ov = (p, q) => [Math.max(p.g0, q.g0), Math.min(p.g1, q.g1)];
    for (const [a, b] of home.opens) {
      const ia = ids.has(a), ib = ids.has(b); if (ia === ib) continue;
      const p = by.get(ia ? a : b), q = by.get(ia ? b : a); if (!q || !SOCIAL.has(q.type)) continue;
      const len = sharedEdges(p.poly, q.poly, 1e-5, 0.6).reduce((s, x) => s + x.len, 0); O += len;
      if (p.g0 != null && q.g0 != null && stacked(p, q)) { const [x0, x1] = ov(p, q); if (x1 > x0) cover.push([x0, x1]); }
    }
    for (const d of home.doors) {
      if (d.kind !== 'opening' || d.w < 1.2 || d.b === 'out') continue;
      const ia = ids.has(d.a), ib = ids.has(d.b); if (ia === ib) continue;
      const p = by.get(ia ? d.a : d.b), q = by.get(ia ? d.b : d.a); if (!q || !SOCIAL.has(q.type)) continue;
      O += d.w;
      if (p.g0 != null && q.g0 != null && stacked(p, q)) { const [x0, x1] = ov(p, q); const m = (x0 + x1) / 2; if (x1 > x0) cover.push([m - d.w / 2, m + d.w / 2]); }
    }
    const living = Math.min(A, O * W), corridor = A - living;
    // the run: the longest stretch along the space not open to a living room
    let run = L;
    if (ps.every((p) => p.g0 != null)) {
      const gLen = ps.reduce((s, p) => s + (p.g1 - p.g0), 0), scale = gLen > 0 ? La / gLen : 1;
      // pieces touching end to end are one run
      const span = [];
      for (const [x0, x1] of ps.map((p) => [p.g0, p.g1]).sort((x, y) => x[0] - y[0])) { const l = span[span.length - 1]; if (l && x0 <= l[1] + 0.05) l[1] = Math.max(l[1], x1); else span.push([x0, x1]); }
      cover.sort((x, y) => x[0] - y[0]);
      run = 0;
      for (const [s0, s1] of span) {
        let g = s0;
        for (const [c0, c1] of cover) { if (c1 <= g || c0 >= s1) continue; run = Math.max(run, (Math.max(g, c0) - g) * scale); g = Math.max(g, c1); }
        run = Math.max(run, (s1 - g) * scale);
      }
      if (Dm > run && Dm > La) run = Dm;
    }
    out.push({ id: ps[0].base || key, ids: [...ids], name: ps[0].name, type: ps[0].type, area: A, length: L, width: W, corridor, living, run, accesses, dwell });
  }
  return out;
}

/** Rooms whose size is not sane for what they are: [{ id, type, area, lo, hi, k (0..1, how far outside) }]. */
export function roomSizeFaults(home) {
  const out = [];
  const seen = new Map();
  for (const r of home.rooms) { const k = r.base || r.id; seen.set(k, { r, area: (seen.get(k)?.area || 0) + r.area }); }
  for (const { r, area } of seen.values()) {
    const lim = ROOM_SIZE[r.type]; if (!lim) continue;
    const [lo, hi] = lim;
    const k = area < lo ? Math.min(1, (lo - area) / (0.5 * lo)) : area > hi ? Math.min(1, (area - hi) / (0.5 * hi)) : 0;
    if (k > 0) out.push({ id: r.id, type: r.type, name: r.name, area, lo, hi, k });
  }
  return out;
}

/**
 * How a home would be to live in, beyond being valid. Works on any home (archetype or generic). Returns
 * { score 0..100, openShare, corridorShare, hallDoors, prospect (m), refuge, dualAspect, privacyDepth, kitchenTableOutdoor, groups, longestRun (m),
 * sizeFaults, circulation: [...], notes: [] }.
 */
export function livability(home) {
  const A = home.privateArea || PRIVATE;
  const rooms = home.rooms, by = new Map(rooms.map((r) => [r.id, r]));
  const circ = circulation(home);
  const circOf = new Map(); for (const c of circ) for (const id of c.ids) circOf.set(id, c);
  // open-plan zones: rooms joined by open() or by an opening 1.8 m wide or more
  const parent = new Map(rooms.map((r) => [r.id, r.id]));
  const find = (x) => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x)));
  for (const [a, b] of home.opens) parent.set(find(a), find(b));
  for (const d of home.doors) if (d.kind === 'opening' && d.w >= 1.8 && d.b !== 'out') parent.set(find(d.a), find(d.b));
  const zones = new Map();
  for (const r of rooms) { if (r.type === 'terrace') continue; const z = find(r.id); (zones.get(z) || zones.set(z, []).get(z)).push(r); }
  // in an open zone: living rooms count whole; a hall or entry that is not circulation counts whole (an entry court);
  // a circulation space counts only for the length it is open to a living room
  let openA = 0, mainZone = [];
  for (const z of zones.values()) {
    const soc = z.filter((r) => SOCIAL.has(r.type) && !circOf.has(r.id));
    if (!(z.length >= 2 && soc.length >= 2)) continue;
    let a = 0; const part = [];
    const counted = new Set();
    for (const r of z) {
      const c = circOf.get(r.id);
      if (c) { if (counted.has(c)) continue; counted.add(c); a += c.living; if (c.living >= 0.6 * c.area) part.push(...c.ids.map((id) => by.get(id))); continue; }
      if (SOCIAL.has(r.type) || r.type === 'hall' || r.type === 'entry') { a += r.area; part.push(r); }
    }
    openA += a;
    if (a > mainZone.reduce((s, r) => s + r.area, 0)) mainZone = part;
  }
  if (!mainZone.length) mainZone = rooms.filter((r) => r.type === 'living');
  const hallA = circ.reduce((s, c) => s + c.corridor, 0);
  const longestRun = circ.reduce((m, c) => Math.max(m, c.corridor > 0.5 ? c.run : 0), 0);
  // doors off the halls: hinged and sliding doors with a hall-type room or a circulation space on one side
  const hallish = (id) => by.get(id)?.type === 'hall' || circOf.has(id);
  const hallDoors = home.doors.filter((d) => d.b !== 'out' && d.kind !== 'opening' && d.kind !== 'glazed' && hallish(d.a) !== hallish(d.b)).length;
  // prospect: the longest straight line between two corners of the main open zone
  let prospect = 0; const pts = mainZone.flatMap((r) => r.poly);
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) prospect = Math.max(prospect, dist(pts[i], pts[j]));
  const refuge = rooms.some((r) => (r.type === 'nook' || r.type === 'study') && r.area <= 16 && !circOf.has(r.id)) || rooms.some((r) => r.type === 'nook' && !circOf.has(r.id));
  const dirs = new Set();
  for (const r of mainZone) { if (r.t0 < 1e-6) for (let i = 0; i < r.nOuter - 1; i++) { const a = r.poly[i], b = r.poly[i + 1]; if (dist(a, b) > 1.5) dirs.add(Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4))); } }
  const mainIds = new Set(mainZone.map((r) => r.id));
  const glassToLoggia = home.doors.some((d) => d.kind === 'glazed' && (mainIds.has(d.a) || mainIds.has(d.b)));
  const dualAspect = dirs.size >= 2 ? 2 : glassToLoggia ? 1 : 0;
  const adj = new Map(rooms.map((r) => [r.id, []]));
  for (const d of home.doors) if (d.b !== 'out') { adj.get(d.a)?.push([d.b, d.kind === 'opening' ? 0.5 : 1]); adj.get(d.b)?.push([d.a, d.kind === 'opening' ? 0.5 : 1]); }
  for (const [a, b] of home.opens) { adj.get(a)?.push([b, 0]); adj.get(b)?.push([a, 0]); }
  const entry = home.doors.find((d) => d.entry), mainBed = rooms.find((r) => r.main) || rooms.find((r) => r.type === 'bedroom');
  let privacyDepth = 0;
  if (entry && mainBed) { const dd = new Map([[entry.a, 0]]); const q = [entry.a]; while (q.length) { const n = q.shift(); for (const [m, w] of adj.get(n) || []) if (!dd.has(m) || dd.get(m) > dd.get(n) + w) { dd.set(m, dd.get(n) + w); q.push(m); } } privacyDepth = dd.get(mainBed.id) ?? 0; }
  const linked = (ta, tb) => rooms.some((ra) => ra.type === ta && (adj.get(ra.id) || []).some(([m]) => by.get(m)?.type === tb)) || (ta !== tb && rooms.some((ra) => ra.type === ta && rooms.some((rb) => rb.type === tb && find(ra.id) === find(rb.id))));
  const kitchenTableOutdoor = (linked('kitchen', 'dining') ? 1 : 0) + (rooms.some((r) => r.type === 'terrace' && (adj.get(r.id) || []).some(([m]) => mainIds.has(m))) ? 1 : 0);
  const fk = (home.furniture || []).map((f) => f.kind);
  const groups = (fk.some((k) => k.startsWith('sofa')) && fk.includes('table.coffee') ? 1 : 0) + (fk.some((k) => k.startsWith('table.dining') || k === 'table.round' || k === 'table.long') ? 1 : 0) + (fk.some((k) => k.startsWith('island')) ? 1 : 0);
  const closed = rooms.filter((r) => ['bedroom', 'guest', 'study', 'bath'].includes(r.type)).length;
  const sizeFaults = roomSizeFaults(home);
  const openShare = openA / A, corridorShare = hallA / A;
  // ---- the score
  const notes = [];
  let s = 0;
  const band = (v, lo, hi, w, what) => { const ok = v >= lo && v <= hi; const k = ok ? 1 : Math.max(0, 1 - Math.min(Math.abs(v - lo), Math.abs(v - hi)) / (0.5 * (hi - lo))); s += w * k; if (!ok) notes.push(what); };
  band(openShare, 0.26, 0.5, 20, openShare < 0.26 ? `only ${Math.round(openShare * 100)}% of the home is open-plan living` : `${Math.round(openShare * 100)}% of the home is one open room`);
  s += 16 * Math.max(0, 1 - Math.max(0, corridorShare - 0.06) / 0.08); if (corridorShare > 0.09) notes.push(`corridor is ${Math.round(corridorShare * 100)}% of the home`);
  s += 8 * Math.max(0, 1 - Math.max(0, hallDoors - 6) / 6); if (hallDoors > 9) notes.push(`${hallDoors} doors off the hall`);
  s += 12 * Math.min(1, prospect / 16); if (prospect < 11) notes.push(`longest view inside is ${prospect.toFixed(0)} m`);
  s += refuge ? 6 : 0; if (!refuge) notes.push('no small enclosed nook');
  s += dualAspect === 2 ? 12 : dualAspect === 1 ? 8 : 0; if (!dualAspect) notes.push('main room lit from one side');
  s += 10 * Math.min(1, privacyDepth / 2.5); if (privacyDepth < 1.5) notes.push('bedroom close behind the front door');
  s += 5 * kitchenTableOutdoor; if (kitchenTableOutdoor < 2) notes.push('kitchen, table and outdoor room are not together');
  s += 2 * groups;
  if (closed < 2) notes.push('fewer than two closed rooms');
  // penalties: a long corridor run, and rooms of silly sizes
  if (longestRun > RUN_MAX) { s -= 10 * Math.min(1, (longestRun - RUN_MAX) / 6); notes.push(`a corridor run of ${longestRun.toFixed(0)} m past closed doors`); }
  if (sizeFaults.length) { s -= Math.min(14, sizeFaults.reduce((q, f) => q + 5 * f.k, 0)); notes.push(...sizeFaults.map((f) => `${f.name.toLowerCase()} is ${Math.round(f.area)} m2 (sane: ${f.lo ? f.lo + ' to ' : 'up to '}${f.hi})`)); }
  return { score: Math.max(0, Math.round(s)), openShare, corridorShare, hallDoors, prospect, refuge, dualAspect, privacyDepth, kitchenTableOutdoor, groups, closed, longestRun, sizeFaults: sizeFaults.length, sizeWorst: sizeFaults.reduce((m, f) => Math.max(m, f.k), 0), circulation: circ.map((c) => ({ id: c.id, name: c.name, area: Math.round(c.area * 10) / 10, corridor: Math.round(c.corridor * 10) / 10, run: Math.round(c.run * 10) / 10, width: Math.round(c.width * 100) / 100 })), notes };
}

/** The score as it was before the honest corridor test (a hall under 2.2 m wide was corridor, a wider one was not), kept to compare. */
export function livabilityLegacy(home) {
  const A = home.privateArea || PRIVATE;
  const rooms = home.rooms, by = new Map(rooms.map((r) => [r.id, r]));
  // open-plan zones: rooms joined by open() or by an opening 1.8 m wide or more
  const parent = new Map(rooms.map((r) => [r.id, r.id]));
  const find = (x) => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x)));
  for (const [a, b] of home.opens) parent.set(find(a), find(b));
  for (const d of home.doors) if (d.kind === 'opening' && d.w >= 1.8 && d.b !== 'out') parent.set(find(d.a), find(d.b));
  const zones = new Map();
  for (const r of rooms) { if (r.type === 'terrace') continue; const z = find(r.id); (zones.get(z) || zones.set(z, []).get(z)).push(r); }
  // a hall under 2.2 m wide is a corridor whatever it is open to; a wider one that is open to the living rooms is part of them
  // (unless it has no wall on its long side: the walking zone along the back of an open room is part of that room)
  const openLen = (r) => home.opens.reduce((s, [a, b]) => { const o = a === r.id ? b : b === r.id ? a : null; const other = o && by.get(o); if (!other || !SOCIAL.has(other.type)) return s; return s + sharedEdges(r.poly, other.poly, 1e-5, 0.6).reduce((q, x) => q + x.len, 0); }, 0);
  const narrow = (r) => r.type === 'hall' && Math.min(r.t1 - r.t0, r.g1 - r.g0) < 2.2 && openLen(r) < 0.55 * (r.area / Math.max(0.5, Math.min(r.t1 - r.t0, r.g1 - r.g0)));
  let openA = 0, mainZone = [];
  for (const z of zones.values()) { const soc = z.filter((r) => SOCIAL.has(r.type)); if (z.length >= 2 && soc.length >= 2) { const part = z.filter((r) => SOCIAL.has(r.type) || ((r.type === 'hall' || r.type === 'entry') && !narrow(r))); const a = part.reduce((s, r) => s + r.area, 0); openA += a; if (a > mainZone.reduce((s, r) => s + r.area, 0)) mainZone = part; } }
  if (!mainZone.length) mainZone = rooms.filter((r) => r.type === 'living');
  const hallA = rooms.filter(narrow).reduce((s, r) => s + r.area, 0);
  const hallIds = new Set(rooms.filter((r) => r.type === 'hall').map((r) => r.id));
  const hallDoors = home.doors.filter((d) => d.b !== 'out' && d.kind !== 'opening' && d.kind !== 'glazed' && (hallIds.has(d.a) || hallIds.has(d.b)) && !(hallIds.has(d.a) && hallIds.has(d.b))).length;
  // prospect: the longest straight line between two corners of the main open zone
  let prospect = 0; const pts = mainZone.flatMap((r) => r.poly);
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) prospect = Math.max(prospect, dist(pts[i], pts[j]));
  const refuge = rooms.some((r) => (r.type === 'nook' || r.type === 'study') && r.area <= 16) || rooms.some((r) => r.type === 'nook');
  // light from two sides in the main zone: facade edges facing different ways, or glass onto the loggia
  const dirs = new Set();
  for (const r of mainZone) { if (r.t0 < 1e-6) for (let i = 0; i < r.nOuter - 1; i++) { const a = r.poly[i], b = r.poly[i + 1]; if (dist(a, b) > 1.5) dirs.add(Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4))); } }
  const mainIds = new Set(mainZone.map((r) => r.id));
  const glassToLoggia = home.doors.some((d) => d.kind === 'glazed' && (mainIds.has(d.a) || mainIds.has(d.b)));
  const dualAspect = dirs.size >= 2 ? 2 : glassToLoggia ? 1 : 0;
  // privacy: doors between the front door and the main bedroom
  const adj = new Map(rooms.map((r) => [r.id, []]));
  for (const d of home.doors) if (d.b !== 'out') { adj.get(d.a)?.push([d.b, d.kind === 'opening' ? 0.5 : 1]); adj.get(d.b)?.push([d.a, d.kind === 'opening' ? 0.5 : 1]); }
  for (const [a, b] of home.opens) { adj.get(a)?.push([b, 0]); adj.get(b)?.push([a, 0]); }
  const entry = home.doors.find((d) => d.entry), mainBed = rooms.find((r) => r.main) || rooms.find((r) => r.type === 'bedroom');
  let privacyDepth = 0;
  if (entry && mainBed) { const dd = new Map([[entry.a, 0]]); const q = [entry.a]; while (q.length) { const n = q.shift(); for (const [m, w] of adj.get(n) || []) if (!dd.has(m) || dd.get(m) > dd.get(n) + w) { dd.set(m, dd.get(n) + w); q.push(m); } } privacyDepth = dd.get(mainBed.id) ?? 0; }
  const linked = (ta, tb) => rooms.some((ra) => ra.type === ta && (adj.get(ra.id) || []).some(([m]) => by.get(m)?.type === tb)) || (ta !== tb && rooms.some((ra) => ra.type === ta && rooms.some((rb) => rb.type === tb && find(ra.id) === find(rb.id))));
  const kitchenTableOutdoor = (linked('kitchen', 'dining') ? 1 : 0) + (rooms.some((r) => r.type === 'terrace' && (adj.get(r.id) || []).some(([m]) => mainIds.has(m))) ? 1 : 0);
  const fk = (home.furniture || []).map((f) => f.kind);
  const groups = (fk.some((k) => k.startsWith('sofa')) && fk.includes('table.coffee') ? 1 : 0) + (fk.some((k) => k.startsWith('table.dining') || k === 'table.round' || k === 'table.long') ? 1 : 0) + (fk.some((k) => k.startsWith('island')) ? 1 : 0);
  const closed = rooms.filter((r) => ['bedroom', 'guest', 'study', 'bath'].includes(r.type)).length;
  const openShare = openA / A, corridorShare = hallA / A;
  // ---- the score
  const notes = [];
  let s = 0;
  const band = (v, lo, hi, w, what) => { const ok = v >= lo && v <= hi; const k = ok ? 1 : Math.max(0, 1 - Math.min(Math.abs(v - lo), Math.abs(v - hi)) / (0.5 * (hi - lo))); s += w * k; if (!ok) notes.push(what); };
  band(openShare, 0.26, 0.5, 20, openShare < 0.26 ? `only ${Math.round(openShare * 100)}% of the home is open-plan living` : `${Math.round(openShare * 100)}% of the home is one open room`);
  s += 16 * Math.max(0, 1 - Math.max(0, corridorShare - 0.06) / 0.08); if (corridorShare > 0.09) notes.push(`corridor is ${Math.round(corridorShare * 100)}% of the home`);
  s += 8 * Math.max(0, 1 - Math.max(0, hallDoors - 6) / 6); if (hallDoors > 9) notes.push(`${hallDoors} doors off the hall`);
  s += 12 * Math.min(1, prospect / 16); if (prospect < 11) notes.push(`longest view inside is ${prospect.toFixed(0)} m`);
  s += refuge ? 6 : 0; if (!refuge) notes.push('no small enclosed nook');
  s += dualAspect === 2 ? 12 : dualAspect === 1 ? 8 : 0; if (!dualAspect) notes.push('main room lit from one side');
  s += 10 * Math.min(1, privacyDepth / 2.5); if (privacyDepth < 1.5) notes.push('bedroom close behind the front door');
  s += 5 * kitchenTableOutdoor; if (kitchenTableOutdoor < 2) notes.push('kitchen, table and outdoor room are not together');
  s += 2 * groups;
  if (closed < 2) notes.push('fewer than two closed rooms');
  return { score: Math.round(s), openShare, corridorShare, hallDoors, prospect, refuge, dualAspect, privacyDepth, kitchenTableOutdoor, groups, closed, notes };
}

/**
 * Choose the home for a plot: every archetype that suits the household and plot, fitted both ways round and furnished,
 * scored by livability (less a penalty for an archetype already used on this floor, so neighbours differ), best first.
 * opts.arch forces one ('generic' for the strip planner). Returns the home with .livability and .candidates.
 */
let SCORE_MODE = 'honest';
/** Which livability the chooser uses: 'honest' (default) or 'legacy' (to regenerate the old plans for comparison). */
export function setScoreMode(m) { SCORE_MODE = m === 'legacy' ? 'legacy' : 'honest'; }
export function chooseHome(zone, cell, hh, archetypes, opts = {}) {
  const used = opts.used || new Map();
  const rnd = opts.rnd || Math.random;
  const cands = [];
  const consider = (home, label, bonus = 0) => {
    const fu = furnishHome(home, rnd);
    home.furniture = fu.furniture; home.notes = fu.notes; home.rects = fu.rects;
    home.livability = livability(home);
    home.livabilityLegacy = livabilityLegacy(home);
    const L = SCORE_MODE === 'legacy' ? home.livabilityLegacy : home.livability;
    const beds = home.rooms.filter((r) => r.type === 'bedroom' || r.type === 'guest').length;
    const short = Math.max(0, 1 + (hh.children || 0) - beds);
    home.bedsShort = short;
    cands.push({ home, label, checked: false, errors: 0, rules: [], score: L.score + bonus - short * 12 - (home.rooms.some((r) => r.type === 'bath') ? 0 : 40) - (home.issues || []).length * 3 });
  };
  const generic = () => {
    if (cands.some((c) => c.label === 'generic')) return;
    const g = layoutHome(zone, cell, hh, opts);
    g.archetype = 'generic'; g.archetypeName = 'Strip plan (generic)'; g.plot = plotKind(zone, cell);
    consider(g, 'generic', opts.arch === 'generic' ? 100 : -14);
  };
  const rejects = [];
  // an access-gallery plot goes first to the archetypes drawn for it (plots: ['gallery']); the single-front ones only if none fits
  const kind = plotKind(zone, cell);
  const drawnFor = kind === 'gallery' && !opts.arch ? archetypes.filter((a) => a.plots.includes('gallery')) : [];
  const tryArch = (list) => { if (opts.arch !== 'generic') for (const arch of list) {
    if (opts.arch && arch.id !== opts.arch) continue;
    if (opts.skip && opts.skip.includes(arch.id)) continue;
    for (const mirror of [false, true]) {
      let h;
      try { h = fitArchetype(zone, cell, hh, arch, { ...opts, mirror }); } catch (e) { h = { reject: 'threw: ' + e.message }; }
      if (h.reject) { rejects.push({ arch: arch.id + (mirror ? '~' : ''), reject: h.reject }); continue; }
      // suited first: the households an archetype lists first are the ones it was drawn for; one made for step-free living goes to those who need it
      const rank = (arch.households || []).indexOf(hh.id);
      consider(h, arch.id + (mirror ? '~' : ''), (rank === 0 ? 5 : rank === 1 ? 2 : 0) + (arch.accessible ? (hh.accessible ? 8 : -8) : 0) - 9 * (used.get(arch.id) || 0));
    }
  } };
  if (drawnFor.length) tryArch(drawnFor);
  if (!cands.length) tryArch(drawnFor.length ? archetypes.filter((a) => !drawnFor.includes(a)) : archetypes);
  if (!cands.length || opts.arch === 'generic') generic();
  // choose among the near-best (so a floor is not five copies of the top scorer), then check the choice with the validator
  let chosen = null;
  for (let guard = 0; guard < 40 && !chosen; guard++) {
    cands.sort((p, q) => q.score - p.score);
    const top = cands[0].score;
    if (top < 38) generic();
    // a candidate the validator has already failed is out of the draw (it used to be chosen if drawn a second time)
    const live = cands.filter((c) => !(c.checked && c.errors));
    if (!live.length) break;
    const top2 = live[0].score;
    const seen = new Set(), pool = [];
    for (const c of live) { if (c.score < top2 - (opts.spread ?? 7)) break; const k = c.home.archetype; if (seen.has(k)) continue; seen.add(k); pool.push(c); }
    const pick = pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
    if (pick.checked || opts.validate === false) { chosen = pick; break; }
    const v = validateUnit(emitUnit(pick.home), { minOutdoorDepth: 2.4 });
    pick.checked = true; pick.errors = v.errors.length; pick.rules = [...new Set(v.errors.map((x) => x.rule))];
    pick.score -= Math.min(60, pick.errors * 30);
    if (pick.errors) generic(); else chosen = pick;
  }
  if (!chosen) chosen = cands.sort((p, q) => (p.errors - q.errors) || (q.score - p.score))[0];
  chosen.home.unitErrors = chosen.errors;
  chosen.home.candidates = [...cands.map((c) => ({ arch: c.label, score: Math.round(c.score), livability: c.home.livability.score, ...(c.checked ? { errors: c.errors } : {}), ...(c.rules.length ? { rules: c.rules } : {}) })), ...rejects];
  return chosen.home;
}
