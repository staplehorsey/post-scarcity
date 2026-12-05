// plangen stage (b): lay a home out inside its plot.
//
// A plot is a stretch [g0, g1] of the home band (see zoning.js): window wall on one side, the corridor on the other.
// It is planned as three strips parallel to the facade:
//   0 .. df        the window strip: every habitable room, and the loggia (the private outdoor room)
//   df .. df + h   the hall, one continuous room
//   df + h .. D    the service strip on the corridor side: entry, WC, pantry, utility, baths, stores, the back door
// The living room is the ANCHOR: at the plot's corner when it has one (light from two sides), else in the middle.
// Two arms run out from it: the kitchen arm (dining, kitchen, children's rooms) and the quiet arm (loggia, study,
// main bedroom with its dressing room and bathroom across the full depth at the far end). The front door is behind
// the living room, so the walk is entry -> hall -> social rooms -> bedrooms (the intimacy gradient), and a back hall
// at the end of the longer arm gives a second way out.
import { sharedEdges, polyArea, bbox, centroid } from '../homes/geom.js';
import { bandPoly, bandArea, snapCut, cornersBetween, validRanges, pointAt, locate, PRIVATE } from './zoning.js';
import { EXTRAS } from './programme.js';
import { dist, lerp } from './poly.js';

const SERVICE = {
  wc: { type: 'wc', name: 'WC', w: 1.5 }, pantry: { type: 'pantry', name: 'Pantry', w: 2.1 }, utility: { type: 'utility', name: 'Laundry and utility', w: 2.7 },
  bath: { type: 'bath', name: 'Bathroom', w: 2.9 }, coats: { type: 'storage', name: 'Coats, boots and bikes', w: 2.4 }, store: { type: 'storage', name: 'Store', w: 3.0, flex: 1 },
  linen: { type: 'storage', name: 'Linen and luggage', w: 2.4, flex: 1 }, nook: { type: 'nook', name: 'Reading nook', w: 2.7, flex: 1 }, larder: { type: 'storage', name: 'Cellar store', w: 2.7, flex: 1 },
  backhall: { type: 'hall', name: 'Back hall', w: 1.8 },
  drying: { type: 'utility', name: 'Drying room', w: 2.4, flex: 1 }, shower: { type: 'bath', name: 'Shower room', w: 2.4, flex: 1 },
};

export function hallWidth(D, hh) {
  const base = hh.accessible ? 1.8 : 1.5;
  return Math.round(Math.min(2.7, base + Math.max(0, D - 12.6) * 0.35) * 100) / 100;
}

/**
 * Lay out one home. zone: from zoning.js. cell: { run, g0, g1, area }. hh: a household from programme.js.
 * opts: { id, rnd, liftPts: [[x, y]], deck: metres of garden deck outside the facade (stepped tiers) }.
 * Returns { id, hh, outline, rooms, doors, opens, windows, privateArea, outdoorArea, issues, anchor, frames... }.
 */
export function layoutHome(zone, cell, hh, opts = {}) {
  const { run, g0, g1 } = cell;
  const { D, df } = zone;
  const rnd = opts.rnd || Math.random;
  const h = hallWidth(D, hh), tS = df + h;
  const issues = [];
  const rooms = [], doors = [], opens = [], windows = [];
  const acc = !!hh.accessible;
  const doorW = acc ? 0.95 : 0.9;
  const outlineB = bandPoly(run, g0, g1, opts.deck ? -opts.deck : 0, D);
  const plotArea = bandArea(run, g0, g1, 0, D);
  const needOut = plotArea - PRIVATE;

  const addRoom = (id, type, name, a, b, t0, t1, extra = {}) => {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const bp = bandPoly(run, lo, hi, t0, t1);
    const r = { id, type, name, poly: bp.poly, nOuter: bp.nOuter, g0: lo, g1: hi, t0, t1, area: polyArea(bp.poly), ...extra };
    rooms.push(r);
    return r;
  };

  /** The longest straight stretch of a band room's wall at depth t0 (which = 'outer') or t1 ('inner'). */
  const wallLen = (a, b, t0, t1, which) => {
    const bp = bandPoly(run, Math.min(a, b), Math.max(a, b), t0, t1);
    let m = 0;
    if (which === 'outer') for (let i = 0; i < bp.nOuter - 1; i++) m = Math.max(m, dist(bp.poly[i], bp.poly[i + 1]));
    else for (let i = bp.nOuter; i < bp.poly.length - 1; i++) m = Math.max(m, dist(bp.poly[i], bp.poly[i + 1]));
    return m;
  };
  const needDoor = doorW + 0.35;

  // ---------------- the anchor
  const cs = cornersBetween(run, g0, g1, 0, df);
  const mid = (g0 + g1) / 2;
  let aL, aR, corner = null;
  const living = hh.rooms.find((r) => r.id === 'living');
  if (cs.length && opts.anchor !== 'mid') {
    corner = cs.slice().sort((p, q) => Math.abs(p.g - mid) - Math.abs(q.g - mid))[0];
    aL = corner.g - corner.zl; aR = corner.g + corner.zr;
    // a small kite (an obtuse corner) is widened along both walls to a decent living room
    const kite = bandArea(run, aL, aR, 0, df);
    if (kite < 44) { const e = (44 - kite) / df / 2; aL = snapCut(run, aL - e, g0 + 3, aL, 0, df, 0) ?? aL; aR = snapCut(run, aR + e, aR, g1 - 3, 0, df, 0) ?? aR; }
    // a kite meets the hall only at its inside corner: run the room on along the longer arm so it has a wall on the hall for a wide opening
    if (wallLen(aL, aR, 0, df, 'inner') < 2.2) {
      const ext = kite > 60 ? 1.8 : 2.4;
      if (g1 - aR >= aL - g0) aR = snapCut(run, aR + ext, aR, g1 - 3, 0, df, 0) ?? aR; else aL = snapCut(run, aL - ext, g0 + 3, aL, 0, df, 0) ?? aL;
    }
  } else {
    const w = Math.min(living.w, (g1 - g0) * 0.24);
    aL = snapCut(run, mid - w / 2, g0 + 3, g1 - 3, 0, df) ?? mid - w / 2;
    aR = snapCut(run, aL + w, aL + 3.6, g1 - 3, 0, df) ?? aL + w;
  }
  if (aL - g0 < 0 || g1 - aR < 0) { aL = Math.max(aL, g0); aR = Math.min(aR, g1); }
  const armLen = [aL - g0, g1 - aR]; // arm 0 runs down to g0, arm 1 up to g1
  const terrW0 = Math.max(2.6, needOut / df);

  // ---------------- which rooms, on which arm
  let list = hh.rooms.filter((r) => r.id !== 'living' && !(opts.lean && r.opt)).map((r) => ({ ...r }));
  const avail = armLen[0] + armLen[1] - terrW0 - cs.filter((q) => q !== corner).reduce((a, q) => a + Math.max(0, q.zl + q.zr + 1.4 - 4.2), 0);
  const sumW = () => list.reduce((s, r) => s + r.w, 0);
  const extras = opts.lean ? [] : EXTRAS.slice();
  while (avail / sumW() > 1.28 && extras.length) list.push({ ...extras.shift() });
  while (avail / sumW() < 0.86 && list.some((r) => r.opt)) { const drop = list.filter((r) => r.opt).sort((p, q) => q.opt - p.opt)[0]; list = list.filter((r) => r !== drop); }
  // dining folds into the kitchen when there is no room for both
  if (avail / sumW() < 0.8) { const dn = list.find((r) => r.id === 'dining'), kt = list.find((r) => r.id === 'kitchen'); if (dn && kt) { kt.w += 1.5; kt.name = 'Kitchen and dining'; list = list.filter((r) => r !== dn); } }
  const fixedX = list.filter((r) => r.id === 'dining' || r.id === 'kitchen');
  const main = list.find((r) => r.main);
  const floating = list.filter((r) => !fixedX.includes(r) && r !== main);
  const terrSpec = { id: 'terrace', type: 'terrace', name: 'Loggia', w: terrW0, terrace: true, rank: 0.5, min: 2.4 };
  let bestPlan = null;
  // what each arm really offers: a second corner on an arm is one big room, not three; and a suite needs strip beyond the corner pocket
  const eat = [0, 1].map((k) => cs.filter((q) => q !== corner && (k === 0 ? q.g < aL : q.g > aR)).reduce((a, q) => a + Math.max(0, q.zl + q.zr - 4.5), 0));
  const cD = corner ? cornersBetween(run, g0, g1, df, D).find((q) => Math.abs(q.g - corner.g) < 1e-6) : null;
  const suiteRoom = [cD ? corner.g - cD.zl - g0 : aL - g0, cD ? g1 - corner.g - cD.zr : g1 - aR];
  for (const xArm of [0, 1]) for (const tArm of [0, 1]) for (const mainArm of [0, 1]) for (let mask = 0; mask < 1 << floating.length; mask++) {
    const arms = [[], []];
    arms[xArm].push(...fixedX);
    floating.forEach((r, i) => arms[(mask >> i) & 1].push(r));
    if (main) arms[mainArm].push(main);
    let cost = 0, ok = true;
    for (const k of [0, 1]) {
      const L = armLen[k] - (tArm === k ? terrW0 : 0) - eat[k];
      const w = arms[k].reduce((s, r) => s + r.w, 0), mn = arms[k].reduce((s, r) => s + r.min, 0);
      if (L < mn - 1e-6 || (tArm === k && armLen[k] < terrW0 + 0.01)) { ok = false; break; }
      if (!arms[k].length) { if (L > 3.3) { ok = false; break; } cost += L * 0.5; continue; } // an empty arm is taken by the living room (or the loggia's slack)
      const st = L / w;
      cost += (st - 1) ** 2 * Math.max(w, 3) + (st > 1.5 ? (st - 1.5) * 6 : 0);
    }
    if (!ok) continue;
    if (opts.xArm != null && xArm !== opts.xArm) cost += 50;
    if (tArm === xArm && fixedX.length) cost += 1.2; // the loggia then sits beyond the kitchen, not beside the living room
    if (main && mainArm === xArm && arms[1 - xArm].length) cost += 0.4;
    if (main && suiteRoom[mainArm] < 4.3) cost += 2.5;
    if (cost < (bestPlan ? bestPlan.cost : Infinity) - 1e-9) bestPlan = { cost, xArm, tArm, arms };
  }
  if (!bestPlan) {
    issues.push('no arrangement fits the window wall');
    const k = armLen[0] >= armLen[1] ? 0 : 1;
    const arms = [[], []]; arms[k] = list.filter((r) => !r.opt || r.main);
    bestPlan = { xArm: k, tArm: k, arms };
  }
  const order = (arr) => arr.slice().sort((p, q) => (p.main ? 99 : p.rank) - (q.main ? 99 : q.rank));
  const armRooms = [0, 1].map((k) => {
    const o = order(bestPlan.arms[k]);
    if (bestPlan.tArm !== k) return o;
    // the loggia: next to the living room, or (on the kitchen arm) just beyond the kitchen
    const at = k === bestPlan.xArm ? o.filter((r) => r.id === 'dining' || r.id === 'kitchen').length : 0;
    return [...o.slice(0, at), terrSpec, ...o.slice(at)];
  });
  const yArm = 1 - bestPlan.xArm;

  // ---------------- the window strip
  const living0 = { ...living };
  const facade = []; // rooms in facade order, for doors between neighbours
  const placeArm = (k) => {
    const dir = k === 0 ? -1 : 1, far = k === 0 ? g0 : g1;
    let at = k === 0 ? aL : aR; // the boundary nearest the anchor
    const rs = armRooms[k].slice();
    const out = [];
    if (!rs.length) return null;
    const lo2 = (x, y) => Math.min(x, y), hi2 = (x, y) => Math.max(x, y);
    const cutIn = (want, a, b) => (hi2(a, b) - lo2(a, b) < -1e-9 ? null : snapCut(run, want, lo2(a, b), hi2(a, b), 0, df));
    while (rs.length) {
      const r = rs.shift();
      const minNext = rs.reduce((s, q) => s + (q.terrace ? terrW0 : q.min), 0);
      if (r.terrace) {
        // the loggia, sized exactly: plot area less 418.06 m2. If its far wall would land in a corner zone, slide its
        // near wall (the room before it, or the living room, grows a little) until both walls are legal.
        let done = false;
        const areaAt = (s0, w) => bandArea(run, lo2(s0, s0 + dir * w), hi2(s0, s0 + dir * w), 0, df);
        for (let shift = 0; shift <= 3.01 && !done; shift += 0.3) {
          const s0 = at + dir * shift;
          if (shift > 0 && cutIn(s0, s0, s0) !== s0) continue;
          let lo = 1.5, hi = Math.abs(far - s0) - (rs.length ? minNext : 0);
          if (hi < lo || areaAt(s0, hi) < needOut - 1e-6) break;
          if (areaAt(s0, lo) > needOut) break;
          for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (areaAt(s0, m) < needOut) lo = m; else hi = m; }
          const e1 = s0 + dir * (lo + hi) / 2;
          const rest = Math.abs(far - e1);
          const legal = rest < 0.02 || (cutIn(e1, e1, e1) === e1 && (rs.length ? rest >= minNext - 1e-6 : rest >= 1.5 && rest <= 3.3));
          if (!legal) continue;
          if (shift > 0) { if (out.length) out[out.length - 1].b = s0; else if (k === 0) aL = s0; else aR = s0; }
          out.push({ spec: r, a: s0, b: e1 });
          at = e1; done = true;
        }
        if (!done && !rs.length) {
          // the last thing on its arm: size it back from the end of the arm; the room before it (or the living room) takes up the slack
          let lo = 1.5, hi = Math.abs(far - at);
          const areaEnd = (w) => bandArea(run, lo2(far, far - dir * w), hi2(far, far - dir * w), 0, df);
          if (hi > lo && areaEnd(hi) >= needOut - 1e-6 && areaEnd(lo) <= needOut) {
            for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (areaEnd(m) < needOut) lo = m; else hi = m; }
            const s0 = far - dir * (lo + hi) / 2;
            if (Math.abs(s0 - at) < 1e-6 || cutIn(s0, s0, s0) === s0) {
              if (Math.abs(s0 - at) > 1e-6) { if (out.length) out[out.length - 1].b = s0; else if (k === 0) aL = s0; else aR = s0; }
              out.push({ spec: r, a: s0, b: far });
              at = far; done = true;
            }
          }
        }
        if (!done) {
          const e1 = cutIn(at + dir * terrW0, at + dir * 2.4, far - dir * minNext) ?? far;
          out.push({ spec: r, a: at, b: e1 });
          at = e1;
          issues.push('loggia could not be sized exactly');
        }
        if (!rs.length && Math.abs(far - at) > 0.02) {
          // slack beyond a loggia at the end of an arm: a small garden store closes the arm
          if (Math.abs(far - at) >= 1.5) out.push({ spec: { id: `gstore${k}`, type: 'storage', name: 'Garden store', w: 2, rank: 8, min: 1.5 }, a: at, b: far }); else { out[out.length - 1].b = far; issues.push('loggia could not be sized exactly'); }
          at = far;
        }
        continue;
      }
      if (!rs.length) { out.push({ spec: r, a: at, b: far }); at = far; break; }
      const terrAhead = rs.some((q) => q.terrace) ? terrW0 : 0;
      const tot = r.w + rs.reduce((s, q) => s + (q.terrace ? 0 : q.w), 0);
      const want = at + dir * ((Math.abs(far - at) - terrAhead) * r.w) / tot;
      let b = Math.abs(far - at) - minNext >= r.min - 1e-6 ? cutIn(want, at + dir * r.min, far - dir * minNext) : null;
      // a room that is all corner has no wall on the hall for its door: run it on past the corner
      for (let tries = 0; b != null && tries < 6 && wallLen(at, b, 0, df, 'inner') < needDoor; tries++) {
        const nb = Math.abs(far - b) - minNext >= 1.2 ? cutIn(b + dir * 1.5, b + dir * 1.2, far - dir * minNext) : null;
        if (nb == null || Math.abs(nb - b) < 1e-6) { b = null; break; }
        b = nb;
      }
      if (b == null) {
        // no legal wall: this room and the next merge (the main bedroom, the kitchen and the loggia survive)
        const nx = rs[0];
        const isBed = (q) => q.type === 'bedroom' || q.type === 'guest';
        const keepR = r.main || ((r.id === 'kitchen' || r.id === 'dining') && !nx.main && !nx.terrace) || (isBed(r) && !isBed(nx) && nx.id !== 'kitchen' && nx.id !== 'dining');
        if (nx.terrace) { issues.push(`dropped ${r.id}: no legal wall position`); continue; }
        rs[0] = keepR ? { ...r, w: r.w + nx.w * 0.5, min: Math.max(r.min, nx.min) } : { ...nx, w: nx.w + r.w * 0.5 };
        issues.push(`merged ${keepR ? nx.id : r.id} into its neighbour: no legal wall position`);
        continue;
      }
      out.push({ spec: r, a: at, b });
      at = b;
    }
    return out;
  };
  const placed = [placeArm(0), placeArm(1)];
  if (!placed[0]) { aL = g0; placed[0] = []; }
  if (!placed[1]) { aR = g1; placed[1] = []; }
  const livingR = addRoom('living', 'living', living0.name, aL, aR, 0, df, { strip: 'facade', spec: living0, corner: !!corner, note: corner ? 'Light from two sides' : 'The long view' });
  const made = [[], []];
  for (const k of [0, 1]) for (const p of placed[k]) {
    const r = addRoom(p.spec.id, p.spec.type, p.spec.name, p.a, p.b, 0, df, { strip: 'facade', spec: p.spec, arm: k, main: !!p.spec.main, note: p.spec.note || null });
    made[k].push(r);
  }
  facade.push(...made[0].slice().reverse(), livingR, ...made[1]);
  // a loud room at the end of the plot stands against the neighbour's wall: it declares the party wall's build-up
  for (const r of [facade[0], facade[facade.length - 1]]) if (r && ['workshop', 'playroom', 'studio'].includes(r.type)) r.buffer = 'Party wall: two 150 mm concrete leaves with a 50 mm void between them';

  // ---------------- the main bedroom's suite: dressing room and bathroom across the full depth at the far end
  let hA = g0, hB = g1, suite = null;
  const mainR = rooms.find((r) => r.main);
  if (mainR && !opts.noSuite && (Math.abs(mainR.g0 - g0) < 1e-6 || Math.abs(mainR.g1 - g1) < 1e-6)) {
    const atStart = Math.abs(mainR.g0 - g0) < 1e-6;
    const w = mainR.g1 - mainR.g0;
    const len = Math.min(w - 1.35, acc ? 6.2 : 5.6);
    if (len >= 2.7) {
      const want = atStart ? g0 + len : g1 - len;
      const gs = atStart ? snapCut(run, want, g0 + 2.7, mainR.g1 - 1.3, df, D) : snapCut(run, want, mainR.g0 + 1.3, g1 - 2.7, df, D);
      if (gs != null) {
        const a = atStart ? g0 : gs, b = atStart ? gs : g1;
        // dressing next to the hall, bathroom at the very end
        const gm = b - a >= 4.6 ? snapCut(run, atStart ? a + (b - a) * 0.58 : b - (b - a) * 0.58, a + 1.9, b - 1.9, df, D) : null;
        if (gm != null) {
          const bathSide = atStart ? [a, gm] : [gm, b], dressSide = atStart ? [gm, b] : [a, gm];
          const ens = addRoom('ensuite', 'bath', 'Bathroom', bathSide[0], bathSide[1], df, D, { strip: 'suite', wet: true, ensuite: true });
          const dr = addRoom('dressing', 'dressing', 'Dressing room', dressSide[0], dressSide[1], df, D, { strip: 'suite' });
          suite = { ens, dr };
        } else if (D - df >= 4.6) {
          // too short to stand side by side: the dressing room is walked through to the bathroom behind it
          const dd = Math.min(2.4, (D - df) * 0.42);
          const dr = addRoom('dressing', 'dressing', 'Dressing room', a, b, df, df + dd, { strip: 'suite' });
          const ens = addRoom('ensuite', 'bath', 'Bathroom', a, b, df + dd, D, { strip: 'suite', wet: true, ensuite: true });
          suite = { ens, dr, through: true };
        } else {
          const ens = addRoom('ensuite', 'bath', 'Bathroom', a, b, df, D, { strip: 'suite', wet: true, ensuite: true });
          suite = { ens, dr: null };
        }
        if (atStart) hA = gs; else hB = gs;
      }
    }
  }
  if (!suite) issues.push('main bedroom has no suite');

  // ---------------- hall
  const hall = addRoom('hall', 'hall', 'Hall', hA, hB, df, tS, { strip: 'hall' });

  // ---------------- the service strip
  let bathMade = 0;
  let storeSoFar = rooms.filter((r) => r.type === 'dressing').reduce((a, r) => a + r.area, 0) + (corner ? (D - tS) * (D - tS) : 0);
  const cS = cornersBetween(run, hA, hB, tS, D);
  let eL = null, eR = null, fixLo, fixHi;
  const ew = acc ? 3.6 : 3.3;
  const cc = corner ? cS.find((q) => Math.abs(q.g - corner.g) < 1e-6) : null;
  // an entry bay needs a wall on the corridor for the front door and a wall on the hall
  const bayOK = (a, b) => b - a >= 2.2 && wallLen(a, b, tS, D, 'inner') >= 1.35 && wallLen(a, b, tS, D, 'outer') >= 1.5;
  const sCut = (want, lo, hi) => (hi < lo - 1e-9 ? null : snapCut(run, want, lo, hi, tS, D));
  if (cc) {
    // the pocket in the inside corner touches the corridor only at a point: it is the cloakroom; the entry is the next bay along
    const sqL = Math.max(hA, cc.g - cc.zl), sqR = Math.min(hB, cc.g + cc.zr);
    const tryBay = (side) => {
      for (const w of [ew, ew + 0.6, ew + 1.2, ew + 2.4, ew + 3.6]) {
        const a = side === 1 ? sqR : sCut(sqL - w, hA, sqL - 2.2), b2 = side === 1 ? sCut(sqR + w, sqR + 2.2, hB) : sqL;
        if (a != null && b2 != null && bayOK(a, b2)) return [a, b2];
      }
      return null;
    };
    const bay = tryBay(bestPlan.xArm) || tryBay(1 - bestPlan.xArm);
    if (bay) {
      [eL, eR] = bay;
      if (eL < sqL && eL - hA < 2.3) eL = hA;
      if (eR > sqR && hB - eR < 2.3) eR = hB;
    }
    let pL = sqL, pR = sqR;
    if (bay && eL >= sqR - 1e-6 && sqL - hA < 2.3) pL = hA;
    if (bay && eR <= sqL + 1e-6 && hB - sqR < 2.3) pR = hB;
    if (bay) { fixLo = Math.min(eL, pL); fixHi = Math.max(eR, pR); if (pR - pL > 0.5) addRoom('cloaks', 'storage', 'Cloaks, boots and bikes', pL, pR, tS, D, { strip: 'service', role: 'cloaks', pocket: true }); }
  }
  if (eL == null) {
    // behind the living room, or the nearest place along the corridor wall where a bay works
    const em = (aL + aR) / 2;
    let best = null;
    for (const [ra, rb] of validRanges(run, hA, hB, tS, D)) for (const w of [ew, ew + 0.9]) {
      if (rb - ra < 2.2) continue;
      for (const a of [Math.max(ra, Math.min(rb - w, em - w / 2)), ra, rb - w]) {
        if (a < ra - 1e-9) continue;
        const b2 = Math.min(rb, a + w);
        if (!bayOK(a, b2)) continue;
        const d = Math.abs((a + b2) / 2 - em);
        if (!best || d < best.d) best = { a, b: b2, d };
      }
    }
    if (best) { eL = best.a; eR = best.b; if (eL - hA < 2.3) eL = hA; if (hB - eR < 2.3) eR = hB; } else { eL = sCut(em - ew / 2, hA, hB - 2.2) ?? hA; eR = sCut(eL + ew, eL + 2.2, hB) ?? hB; issues.push('entry bay has no good wall on the corridor'); }
    fixLo = eL; fixHi = eR;
    // a pocket of another corner inside the strip is simply a store (the walk below makes it one)
  }
  const entryR = addRoom('entry', 'entry', 'Entry', eL, eR, tS, D, { strip: 'service', note: 'Bench, coats, somewhere to put the shopping down' });
  const sLen = [fixLo - hA, hB - fixHi];
  const escArm = sLen[0] >= sLen[1] ? 0 : 1;
  const hasBeds = (k) => made[k].some((r) => r.type === 'bedroom' || r.type === 'guest');
  let bathsLeft = Math.max(1, hh.baths - (suite ? 1 : 0));
  const serviceMade = [[], []];
  for (const k of [0, 1]) {
    if (sLen[k] < 1.4) { if (sLen[k] > 0.05) issues.push('a sliver of service strip is left over'); continue; }
    const kitchenArm = k === bestPlan.xArm;
    let seq = [];
    if (!kitchenArm || sLen[1 - k] < 1.4) seq.push('wc');
    if (kitchenArm) seq.push('pantry', 'utility'); else if (!cc) seq.push('coats');
    if (sLen[1 - k] < 1.4 && !kitchenArm) seq.push('pantry', 'utility');
    if (sLen[1 - k] < 1.4 && kitchenArm && !cc) seq.push('coats');
    const nb = hasBeds(k) || sLen[1 - k] < 1.4 || (k === 1 && bathsLeft > 0 && !hasBeds(0)) ? Math.min(bathsLeft, made[k].filter((r) => r.type === 'bedroom').length >= 3 ? 2 : 1) : 0;
    const tail = [];
    for (let i = 0; i < nb; i++) { tail.push('bath'); bathsLeft--; }
    if (k === escArm && sLen[k] >= 7) tail.push('backhall');
    // drop until the fixed rooms fit; then add stores to soak up the rest
    const wOf = (id) => (id === 'bath' && acc ? 3.2 : id === 'wc' && acc ? 2.2 : SERVICE[id].w);
    const fixedSum = () => [...seq, ...tail].reduce((s2, id) => s2 + wOf(id), 0);
    for (const drop of ['coats', 'pantry', 'utility', 'wc']) if (fixedSum() > sLen[k] && seq.includes(drop)) seq = seq.filter((q) => q !== drop);
    while (fixedSum() > sLen[k] && tail.length > 1) tail.shift();
    const R = sLen[k] - fixedSum();
    const flex = [];
    // stores up to about 12% of the home; after that the spare strip is a nook, a drying room, a shower room
    const ds = D - tS;
    const flexPool = [];
    { let est = storeSoFar; const A = ['store', 'linen', 'larder'], B = ['nook', 'drying', 'shower', 'nook', 'drying']; let ia = 0, ib = 0;
      for (let q = 0; q < 6; q++) { if (est < 46 && ia < A.length) { flexPool.push(A[ia++]); est += ds * Math.min(4.2, R / (q + 1)); } else flexPool.push(B[ib++ % B.length]); } }
    while (R >= 1.6 && (flex.length === 0 || R / flex.length > 4.2) && flex.length < flexPool.length) flex.push(flexPool[flex.length]);
    storeSoFar += flex.filter((q) => ['store', 'linen', 'larder'].includes(q)).length * ds * (R / Math.max(1, flex.length));
    const items = [...seq.map((id) => ({ id, w: wOf(id) })), ...flex.map((id) => ({ id, w: R / flex.length, flex: true })), ...tail.map((id) => ({ id, w: wOf(id) }))];
    if (!flex.length && items.length) { const sc = sLen[k] / items.reduce((s2, q) => s2 + q.w, 0); for (const q of items) q.w *= sc; }
    // walk outward from the entry. Every room needs a straight wall on the hall for its door (the back hall one on
    // the corridor too); a room that would have none is run on to the next legal cut, or folded into the one before.
    const dir = k === 0 ? -1 : 1, far = k === 0 ? hA : hB;
    let at = k === 0 ? fixLo : fixHi, n = 0;
    const plan = [];
    while (items.length) {
      const it = items.shift();
      let b2 = null;
      if (!items.length) b2 = far;
      else {
        const minNext = items.length * 1.4;
        const lo = dir > 0 ? at + 1.4 : far + minNext, hi = dir > 0 ? far - minNext : at - 1.4;
        b2 = sCut(at + dir * it.w, lo, hi);
        for (let tries = 0; b2 != null && tries < 5 && wallLen(at, b2, tS, D, 'outer') < needDoor; tries++) {
          const nb2 = dir > 0 ? sCut(b2 + 1.2, b2 + 0.9, hi) : sCut(b2 - 1.2, lo, b2 - 0.9);
          if (nb2 == null || Math.abs(nb2 - b2) < 1e-6) { b2 = null; break; }
          b2 = nb2;
        }
        if (b2 == null) { // no legal place for this wall: this item gives way to the next (baths and the back hall are kept)
          if (it.id === 'backhall' || (it.id === 'bath' && items[0].id !== 'bath' && items[0].id !== 'backhall')) items[0] = it;
          continue;
        }
      }
      plan.push({ it, a: at, b: b2 });
      at = b2;
    }
    if (!plan.length) plan.push({ it: { id: 'store', w: 0 }, a: k === 0 ? fixLo : fixHi, b: far });
    // the last room runs to the end of the strip: if it has no wall on the hall it joins the one before
    for (let q = plan.length - 1; q > 0; q--) {
      const p = plan[q];
      const ok = wallLen(p.a, p.b, tS, D, 'outer') >= needDoor && (p.it.id !== 'backhall' || wallLen(p.a, p.b, tS, D, 'inner') >= 1.25);
      if (ok) continue;
      const prevP = plan[q - 1];
      const keep = p.it.id === 'bath' && prevP.it.id !== 'bath' ? p.it : prevP.it;
      plan.splice(q - 1, 2, { it: keep.id === 'backhall' ? { id: 'store', w: 0 } : keep, a: prevP.a, b: p.b });
    }
    // a bathroom squeezed under 2.1 m takes what it needs from the store beside it
    for (let q = 1; q < plan.length; q++) {
      const p = plan[q], pv = plan[q - 1], w = Math.abs(p.b - p.a);
      if (!(p.it.id === 'bath' || p.it.id === 'shower') || w >= 2.1 || !pv.it.flex) continue;
      const want = p.a - dir * (2.4 - w);
      const na = dir > 0 ? sCut(want, pv.a + 1.4, p.a) : sCut(want, p.a, pv.a - 1.4);
      if (na != null && wallLen(pv.a, na, tS, D, 'outer') >= needDoor) { pv.b = na; p.a = na; }
    }
    for (const p of plan) {
      const S = SERVICE[p.it.id];
      const id = `${p.it.id}${k}${n++}`;
      const r = addRoom(id, S.type, S.name, p.a, p.b, tS, D, { strip: 'service', role: p.it.id, arm: k, wet: S.type === 'bath' || S.type === 'wc' });
      if (r.role === 'bath' || r.role === 'shower') bathMade++;
      serviceMade[k].push(r);
    }
  }
  if (!bathMade && !(suite && !acc)) {
    // every home has a bathroom off the hall: a store becomes one (else the WC grows into one, else the utility room)
    const prio = ['store', 'linen', 'larder', 'nook', 'coats', 'drying', 'wc', 'utility', 'pantry'];
    const cand = [...serviceMade[0], ...serviceMade[1]].filter((r) => prio.includes(r.role) && r.area >= 5.5 && wallLen(r.g0, r.g1, tS, D, 'outer') >= needDoor - 0.2);
    const pick = cand.sort((p, q) => prio.indexOf(p.role) - prio.indexOf(q.role) || q.area - p.area)[0];
    if (pick) { pick.type = 'bath'; pick.name = 'Bathroom'; pick.role = 'bath'; pick.wet = true; bathMade++; }
  }
  if (!rooms.some((r) => r.type === 'bath')) issues.push('no bathroom fitted');
  {
    // at least 8.5% of the home is storage rooms: nooks and drying rooms turn into stores until it is
    const stored = () => rooms.filter((r) => ['storage', 'dressing', 'pantry'].includes(r.type)).reduce((a, r) => a + r.area, 0);
    for (const r of [...serviceMade[0], ...serviceMade[1]].filter((q) => q.role === 'nook' || q.role === 'drying').sort((p, q) => q.area - p.area)) {
      if (stored() >= 0.085 * PRIVATE) break;
      r.type = 'storage'; r.name = 'Store'; r.role = 'store';
    }
  }

  // ---------------- a garden deck outside the facade (stepped tiers)
  const deckR = opts.deck ? addRoom('deck', 'terrace', 'Garden terrace', g0, g1, -opts.deck, 0, { strip: 'deck', note: 'The roof of the floor below, planted' }) : null;

  // ---------------- doors
  const wall = (ra, rb, min = 0.3) => {
    const e = sharedEdges(ra.poly, rb.poly, 1e-5, min).sort((p, q) => q.len - p.len)[0];
    return e || null;
  };
  const doorOn = (ra, rb, o = {}) => {
    // the door narrows to fit a short wall, but never below its minimum (the clear width the validator asks for)
    const minW = o.minW ?? (o.kind === 'opening' || o.kind === 'glazed' ? doorW : o.w ?? doorW);
    const e = wall(ra, rb, minW + 0.2);
    if (!e) return null;
    const w = Math.max(minW, Math.min(o.w ?? doorW, e.len - 0.3));
    const along = o.along ?? 0.5; // 0..1 along the shared wall; or metres from its start when o.offset is set
    const t = o.offset != null ? Math.min(e.len - w / 2 - 0.1, Math.max(w / 2 + 0.1, o.offset)) / e.len : along;
    const at = lerp(e.a, e.b, t);
    const d = { a: ra.id, b: rb.id, at, w, kind: o.kind || 'hinged', dir: [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len] };
    if (o.into) d.into = o.into;
    if (o.hinge) d.hinge = o.hinge;
    if (o.glazed) d.glazed = true;
    doors.push(d);
    return d;
  };
  const terrace = rooms.find((r) => r.id === 'terrace');
  const backhall = rooms.find((r) => r.role === 'backhall');
  // exits: the front door on the entry's corridor side, the back door on the back hall's
  const corridorEdge = (r) => {
    // the edges of r that lie on depth D: the chain at t1 (indices nOuter .. n-2)
    const out = [];
    for (let i = r.nOuter; i < r.poly.length - 1; i++) out.push([r.poly[i], r.poly[i + 1]]);
    return out.filter(([a, b]) => dist(a, b) >= 1.3);
  };
  const lifts = opts.liftPts && opts.liftPts.length ? opts.liftPts : null;
  const ce = corridorEdge(entryR).sort((p, q) => {
    if (!lifts) return dist(q[0], q[1]) - dist(p[0], p[1]);
    const dm = (e) => Math.min(...lifts.map((l) => dist(l, lerp(e[0], e[1], 0.5))));
    return dm(p) - dm(q);
  })[0];
  let frontAt = null, backAt = null;
  if (ce) { frontAt = lerp(ce[0], ce[1], 0.5); doors.push({ a: 'entry', b: 'out', at: frontAt, w: 1.0, entry: true, hinge: 'end' }); } else issues.push('entry has no corridor wall for the front door');
  if (backhall) {
    const be = corridorEdge(backhall)[0];
    if (be) { backAt = lerp(be[0], be[1], 0.5); doors.push({ a: backhall.id, b: 'out', at: backAt, w: doorW, escape: true }); }
  }
  const twoExits = !!(frontAt && backAt);
  const protectedHall = !twoExits;
  // entry and back hall open to the hall
  if (!doorOn(entryR, hall, { kind: 'opening', w: 2.4 })) issues.push('entry does not meet the hall');
  if (backhall && !doorOn(backhall, hall, { kind: 'opening', w: 1.2 })) issues.push('back hall does not meet the hall');
  // social rooms: one daylight zone
  const byId = (id) => rooms.find((r) => r.id === id);
  const kitchen = byId('kitchen'), dining = byId('dining');
  const social = [kitchen, dining, livingR].filter(Boolean);
  const idx = (r) => facade.indexOf(r);
  const adjacent = (p, q) => p && q && Math.abs(idx(p) - idx(q)) === 1;
  if (adjacent(kitchen, dining)) opens.push([kitchen.id, dining.id]);
  if (adjacent(dining, livingR)) { if (protectedHall) opens.push([dining.id, 'living']); else doorOn(dining, livingR, { kind: 'opening', w: 2.4 }); } else if (adjacent(kitchen, livingR)) { if (protectedHall) opens.push([kitchen.id, 'living']); else doorOn(kitchen, livingR, { kind: 'opening', w: 2.4 }); }
  if (protectedHall) {
    doorOn(hall, livingR, { kind: 'double', w: 1.6, into: 'living' });
    for (const r of social) if (r !== livingR && !opens.some((o) => o.includes(r.id))) doorOn(hall, r, { w: doorW, into: r.id });
    if (kitchen && opens.some((o) => o.includes(kitchen.id))) doorOn(hall, kitchen, { w: doorW, into: kitchen.id, offset: 0.7 });
  } else {
    doorOn(hall, livingR, { kind: 'opening', w: 3.0 });
    if (dining) doorOn(hall, dining, { kind: 'opening', w: 1.5 });
    if (kitchen) doorOn(hall, kitchen, { w: doorW, into: kitchen.id, offset: 0.7 });
  }
  // every other window-strip room: a door from the hall, set to one side so the wall beside it takes furniture
  for (const r of facade) {
    if (social.includes(r)) continue;
    if (r === terrace) { doorOn(hall, r, { kind: 'glazed', w: 2.4 }); continue; }
    const e = wall(hall, r, doorW + 0.25);
    if (!e) { issues.push(`${r.id} does not meet the hall`); continue; }
    // the hinge side nearest the anchor, so the door opens against the cross wall
    doorOn(hall, r, { w: doorW, into: r.id, offset: 0.6 });
  }
  // the loggia: glass doors from the living room and from its other neighbour
  if (terrace) {
    if (adjacent(terrace, livingR)) doorOn(livingR, terrace, { kind: 'glazed', w: 2.4 });
    const other = facade[idx(terrace) + (idx(terrace) > idx(livingR) ? 1 : -1)];
    if (other && other !== livingR) doorOn(other, terrace, { kind: 'glazed', w: 1.5 });
  }
  if (deckR) { doorOn(livingR, deckR, { kind: 'glazed', w: 2.4 }); if (terrace) doorOn(terrace, deckR, { kind: 'opening', w: 1.8 }); }
  // the suite
  if (suite) {
    if (suite.dr) { doorOn(mainR, suite.dr, { kind: 'sliding', w: doorW }); (suite.through ? null : doorOn(mainR, suite.ens, { kind: 'sliding', w: doorW })) || doorOn(suite.dr, suite.ens, { kind: 'sliding', w: doorW }); } else doorOn(mainR, suite.ens, { kind: 'sliding', w: doorW });
  }
  // service rooms off the hall
  for (const k of [0, 1]) for (const r of serviceMade[k]) {
    if (r.role === 'backhall') continue;
    if (!doorOn(hall, r, { kind: r.role === 'nook' && !protectedHall ? 'opening' : 'pocket', w: r.role === 'nook' && !protectedHall ? 1.8 : doorW })) issues.push(`${r.id} has no wall on the hall wide enough for a door`);
  }
  { const cl = rooms.find((r) => r.role === 'cloaks'); if (cl && !doorOn(hall, cl, protectedHall ? { kind: 'pocket', w: doorW } : { kind: 'opening', w: 1.5 })) issues.push('cloakroom does not meet the hall'); }

  // ---------------- windows: on every facade edge of every window-strip room
  for (const r of facade) {
    if (r.type === 'terrace') continue;
    for (let i = 0; i < r.nOuter - 1; i++) {
      const a = r.poly[i], b = r.poly[i + 1], len = dist(a, b);
      if (len < 1.3) continue;
      const big = r.type === 'living' || r.type === 'dining';
      const w = len < 2.2 ? len - 0.5 : big ? Math.min(len - 0.9, 5.4) : Math.min(len - 1.0, r.type === 'kitchen' ? 3.0 : 2.4);
      if (w < 0.75) continue;
      windows.push({ room: r.id, edge: i, at: lerp(a, b, 0.5), w: Math.round(w * 20) / 20, kind: big ? 'full' : 'window' });
    }
  }
  // an end wall that is a facade too (the plot ends at an access gallery or an open end): a second window wall
  const endOpen = (atStart) => !run.cyclic && ((atStart && Math.abs(g0) < 1e-6 && run.joints[0].type === 'end') || (!atStart && Math.abs(g1 - run.G) < 1e-6 && run.endJoint.type === 'end'));
  for (const atStart of [true, false]) {
    if (!endOpen(atStart)) continue;
    const r = atStart ? facade[0] : facade[facade.length - 1];
    if (!r || r.type === 'terrace') continue;
    const i = atStart ? r.poly.length - 1 : r.nOuter - 1;
    const a = r.poly[i], b = r.poly[(i + 1) % r.poly.length], len = dist(a, b);
    if (len >= 2.2) windows.push({ room: r.id, edge: i, at: lerp(a, b, 0.5), w: Math.min(2.4, len - 1.2), kind: 'window', end: true });
  }
  // light for the corridor-side rooms when the corridor is an open gallery: high windows
  if (zone.corridor.open) for (const r of [...serviceMade[0], ...serviceMade[1], entryR]) {
    if (!(r.type === 'bath' || r.type === 'utility' || r.type === 'entry')) continue;
    const e = corridorEdge(r)[0];
    if (!e || dist(e[0], e[1]) < 2.2) continue;
    const i = r.poly.indexOf(e[0]);
    if (r.type === 'entry' && frontAt) continue;
    windows.push({ room: r.id, edge: i, at: lerp(e[0], e[1], 0.5), w: 0.9, kind: 'high', gallery: true });
  }

  if (protectedHall) for (const r of rooms) if (r.type === 'hall' || r.type === 'entry') r.protected = true;
  const outdoorArea = rooms.filter((r) => r.type === 'terrace').reduce((s, r) => s + r.area, 0);
  const outlineArea = polyArea(outlineB.poly);
  return {
    id: opts.id || 'H', hh, run, g0, g1, outline: outlineB.poly, rooms, doors, opens, windows, issues, corner: !!corner, corners: cs.length,
    privateArea: outlineArea - outdoorArea, outdoorArea, plotArea, twoExits, protectedHall, frontAt, backAt, hallW: h, D, df, tS,
    bbox: bbox(outlineB.poly), centroid: centroid(outlineB.poly), facade: facade.map((r) => r.id), endOpen: [endOpen(true), endOpen(false)],
    xArm: bestPlan.xArm, yArm, tArm: bestPlan.tArm,
  };
}
export { validRanges as _validRanges, pointAt as _pointAt, locate as _locate };
