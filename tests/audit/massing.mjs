#!/usr/bin/env node
// Massing study for the young people's tower (building `single`): seven candidate forms and the rejected Pinwheel as a control.
// Pure JS, no toolkit imports. Usage:
//   node tests/audit/massing.mjs            metrics table + SVGs in tests/out/massing-*.svg + tests/out/massing.json
//   node tests/audit/massing.mjs --png      also rasterise the SVGs with Playwright (serves the repo on port 8181)
//   node tests/audit/massing.mjs --brief    print the coordinates of the recommended plate
// Conventions: metres; x east, y NORTH (the plan toolkit uses y south: flip y when porting); bearings clockwise from north.
// Every number in docs/homes/massing-study.md comes from this file.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(root, 'tests', 'out');
mkdirSync(out, { recursive: true });
const ARGS = process.argv.slice(2);

const HOME = 418.06, COMMONS = 185.81, N_HOMES = 120, FTF = 3.6, LAT = 40.7;
const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
const r1 = (v) => Math.round(v * 10) / 10, r0 = (v) => Math.round(v);

// ------------------------------------------------------------------ geometry
const sh = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
const area = (p) => Math.abs(sh(p));
const ccw = (p) => (sh(p) < 0 ? [...p].reverse() : p);
const bbox = (ps) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of ps) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, diag: Math.hypot(x1 - x0, y1 - y0) }; };
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const centroid = (p) => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; const k = x1 * y2 - x2 * y1; a += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k; } return [cx / (3 * a), cy / (3 * a)]; };
const hull = (pts) => { const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of s) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); } for (const p of s.reverse()) { while (up.length > 1 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
// least width of a set of polygons (rotating calipers by brute force over hull edges)
const leastWidth = (ps) => { const h = hull(ps.flat()); let best = 1e9; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; const L = dist(a, b); if (L < 1e-6) continue; const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; let w = 0; for (const p of h) w = Math.max(w, Math.abs((p[0] - a[0]) * nx + (p[1] - a[1]) * ny)); best = Math.min(best, w); } return best; };
const dir = (b) => [Math.sin(rad(b)), Math.cos(rad(b))];           // unit vector for a compass bearing
const polar = (r, b, o = [0, 0]) => [o[0] + r * Math.sin(rad(b)), o[1] + r * Math.cos(rad(b))];
// a frame with u along bearing b and v to the right of it (clockwise side)
const fr = (b, o = [0, 0]) => (u, v) => { const [dx, dy] = dir(b), [rx, ry] = dir(b + 90); return [o[0] + u * dx + v * rx, o[1] + u * dy + v * ry]; };
const rectUV = (F, u0, u1, v0, v1) => [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)];
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const mirrorX = (p) => p.map(([x, y]) => [-x, y]);

// ------------------------------------------------------------------ level stacks
// podium levels, then neighbourhoods of [k home floors, club, k home floors], then an open roof
function stack(podium, hoods, half) {
  const L = []; for (let i = 0; i < podium; i++) L.push('podium');
  for (let n = 0; n < hoods; n++) { for (let i = 0; i < half; i++) L.push('home'); L.push('club'); for (let i = 0; i < half; i++) L.push('home'); }
  L.push('roof'); return L;
}

// ------------------------------------------------------------------ the candidates
// Each returns { id, name, note, stack, floor(level) -> { homes:[{id,poly,terrace}], enclosed:[{kind,poly}], open:[{kind,poly}], nodes, edges, doors, lifts, stairs },
//               club:[polys], podium:[polys], terraceSides, types, arcs, ... }
function wedge(F, rA, rB, half) { const t = Math.tan(rad(half)); return [F(rA, -rA * t), F(rB, -rB * t), F(rB, rB * t), F(rA, rA * t)]; }
const ngon = (r, n, rot = 0) => Array.from({ length: n }, (_, i) => polar(r, rot + i * 360 / n));

// --- A. Trefoil: three straight wings at 120 degrees round a six-sided hub (Lake Point Tower, Burj Khalifa)
function trefoilPlate(o = [0, 0], tag = '') {
  const W = 14.4, LEN = HOME / W, TER = 33.6 - LEN, AP = 38.4 / (2 * Math.sqrt(3)); // hub: 14.4 m wing faces alternate with 12 m glazed faces
  const bear = [0, 120, 240], slots = [60, 300];
  const homes = bear.map((b, i) => { const F = fr(b, o); return { id: tag + 'w' + i, poly: rectUV(F, AP, AP + LEN, -W / 2, W / 2), terrace: [rectUV(F, AP + LEN, AP + LEN + TER, -W / 2, W / 2)], door: F(AP, 0) }; });
  const hub = bear.flatMap((b) => { const F = fr(b, o); return [F(AP, -W / 2), F(AP, W / 2)]; });
  const freeAp = 38.4 / Math.sqrt(3) - 12 * Math.sqrt(3) / 2;
  const stairs = slots.map((b) => rectUV(fr(b, o), 22.5, 28.5, -1.5, 1.5));
  const bridges = slots.map((b) => rectUV(fr(b, o), freeAp, 22.5, -1.2, 1.2));
  const nodes = { [tag + 'C']: o, ...Object.fromEntries(homes.map((h) => [h.id, h.door])), [tag + 'F0']: polar(freeAp, 60, o), [tag + 'F1']: polar(freeAp, 300, o), [tag + 'S0']: polar(22.5, 60, o), [tag + 'S1']: polar(22.5, 300, o) };
  const edges = [...homes.map((h) => [tag + 'C', h.id]), [tag + 'C', tag + 'F0'], [tag + 'F0', tag + 'S0'], [tag + 'C', tag + 'F1'], [tag + 'F1', tag + 'S1']];
  const all = [...homes.flatMap((h) => [h.poly, ...h.terrace]), hub];
  return { homes, hub, all, tip: (b) => { const F = fr(b, o); return [F(AP + 33.6, -W / 2), F(AP + 33.6, W / 2)]; }, enclosed: [{ kind: 'hub', poly: hub }, { kind: 'lift', poly: ngon(4.6, 6, 30).map(([x, y]) => [x + o[0], y + o[1]]), inHub: true }, ...stairs.map((poly) => ({ kind: 'stair', poly }))], open: bridges.map((poly) => ({ kind: 'bridge', poly })), nodes, edges, lifts: [tag + 'C'], stairs: [tag + 'S0', tag + 'S1'] };
}
function trefoil() {
  const t = trefoilPlate(), fl = { ...t };
  return {
    id: 'trefoil', letter: 'A', name: 'Trefoil', sub: 'three wings at 120°, buttressed six-sided hub',
    stack: stack(3, 5, 4), floor: () => fl, club: t.all, podium: [ngon(50, 6, 0)],
    terrace: { sides: 3, factor: 1.0, what: 'prow at each wing tip, open on three sides' }, arcs: false,
    stairNote: 'two glazed stair towers stand in the north-east and north-west notches, 22.5 m out, on 10.7 m bridges; with both stairs inside the hub they are 16 m apart and fail both rules',
  };
}
// --- G. Twin Trefoil (hybrid from round two): two trefoils of 60 homes, one sky-garden bridge between facing wing tips at each club floor
function twin() {
  const DX = 54, a = trefoilPlate([-DX, 0], 'a'), b = trefoilPlate([DX, 0], 'b');
  const ta = a.tip(120), tb = b.tip(240), bridge = [ta[0], ta[1], tb[0], tb[1]];
  const fl = { homes: [...a.homes, ...b.homes], enclosed: [...a.enclosed, ...b.enclosed], open: [...a.open, ...b.open], nodes: { ...a.nodes, ...b.nodes }, edges: [...a.edges, ...b.edges], lifts: ['aC', 'bC'], stairs: [...a.stairs, ...b.stairs],
    groups: [{ st: a.stairs, polys: [...a.all, ...a.enclosed.map((e) => e.poly)] }, { st: b.stairs, polys: [...b.all, ...b.enclosed.map((e) => e.poly)] }] };
  return {
    id: 'twin', letter: 'G', name: 'Twin Trefoil', sub: 'hybrid: two trefoils of 60, bridged at the club floors',
    stack: stack(3, 5, 2), floor: () => fl, club: [...a.all, ...b.all, bridge], bridges: [bridge], podium: [[[-DX - 46, -34], [DX + 46, -34], [DX + 46, 30], [DX, 52], [-DX, 52], [-DX - 46, 30]]],
    terrace: { sides: 3, factor: 1.0, what: 'prow at each wing tip, open on three sides' }, arcs: false,
    stairNote: 'as the Trefoil, in each tower; the bridge at the club floors gives a third way out',
  };
}

// --- E. Six Petals: six 40-degree wedges round a hexagonal hub, 20-degree slots between (Marina City's petals, opened up)
function petals() {
  const HALF = 20, R1 = 13, t = Math.tan(rad(HALF)), R2 = Math.sqrt(HOME / t + R1 * R1), R3 = R2 + 2.4;
  const bear = [30, 90, 150, 210, 270, 330];
  const homes = bear.map((b, i) => { const F = fr(b); return { id: 'p' + i, poly: wedge(F, R1, R2, HALF), terrace: [wedge(F, R2, R3, HALF)], door: F(R1, 0) }; });
  const hub = ngon(R1 / Math.cos(rad(30)), 6, 0);
  const sb = [0, 180], RS = 19.5;
  const stairs = sb.map((b) => rectUV(fr(b), RS, RS + 6, -1.4, 1.4)), bridges = sb.map((b) => rectUV(fr(b), 15, RS, -1.0, 1.0));
  const nodes = { C: [0, 0], ...Object.fromEntries(homes.map((h) => [h.id, h.door])), F0: polar(15, 0), F1: polar(15, 180), S0: polar(RS, 0), S1: polar(RS, 180) };
  const edges = [...homes.map((h) => ['C', h.id]), ['C', 'F0'], ['F0', 'S0'], ['C', 'F1'], ['F1', 'S1']];
  const fl = { homes, enclosed: [{ kind: 'hub', poly: hub }, { kind: 'lift', poly: ngon(5, 6, 30), inHub: true }, ...stairs.map((poly) => ({ kind: 'stair', poly }))], open: bridges.map((poly) => ({ kind: 'bridge', poly })), nodes, edges, lifts: ['C'], stairs: ['S0', 'S1'] };
  return {
    id: 'petals', letter: 'E', name: 'Six Petals', sub: 'hexagonal point tower, six wedge homes, open slots',
    stack: stack(3, 5, 2), floor: () => fl, club: [...homes.map((h) => h.poly), ...homes.flatMap((h) => h.terrace), hub], podium: [ngon(46, 12, 15)],
    terrace: { sides: 1, factor: 0.85, what: '2.4 m balcony along the outer wall, 29 m long' }, arcs: false,
    stairNote: 'stair towers stand in the north and south slots, 19.5 m out, and close those two slots to light; inside the hub the stairs are 30 m apart and fail',
  };
}

// --- F. Sun Fan (wildcard): five wedges fanned from east through south to west; the lifts and stairs in a bar on the north side
function fan() {
  const HALF = 17, R1 = 10, t = Math.tan(rad(HALF)), R2 = Math.sqrt(HOME / t + R1 * R1), R3 = R2 + 2.4;
  const bear = [80, 130, 180, 230, 280], BX = 21, BY0 = BX / Math.tan(rad(63)), BY1 = BY0 + 5.6;
  const homes = bear.map((b, i) => { const F = fr(b); return { id: 'f' + i, poly: wedge(F, R1, R2, HALF), terrace: [wedge(F, R2, R3, HALF)], door: F(R1, 0) }; });
  const rc = R1 / Math.cos(rad(HALF));
  const arc = bear.flatMap((b) => [polar(rc, b - HALF), polar(rc, b + HALF)]);   // clockwise from bearing 63 to 297
  const hub = [[BX, BY1], [BX, BY0], ...arc, [-BX, BY0], [-BX, BY1]];
  const stairs = [rect(BX - 3, BY0 + 0.4, BX, BY1), rect(-BX, BY0 + 0.4, -BX + 3, BY1)];
  const lifts = rect(-5.4, BY1 - 2.8, 5.4, BY1);
  const L = [0, BY1 - 4], nodes = { C: [0, 2], L, ...Object.fromEntries(homes.map((h) => [h.id, h.door])), S0: [BX - 3, BY1 - 2.6], S1: [-BX + 3, BY1 - 2.6] };
  const edges = [...homes.map((h) => ['C', h.id]), ['C', 'L'], ['L', 'S0'], ['L', 'S1'], ['f0', 'L'], ['f4', 'L'], ['f0', 'S0'], ['f4', 'S1']];
  const fl = { homes, enclosed: [{ kind: 'hub', poly: hub }, { kind: 'lift', poly: lifts, inHub: true }, ...stairs.map((poly) => ({ kind: 'stair', poly, inHub: true }))], open: [], nodes, edges, lifts: ['L'], stairs: ['S0', 'S1'] };
  const pod = [[-46, 22], ...Array.from({ length: 13 }, (_, i) => polar(46, 270 - i * 15)), [46, 22]];
  return {
    id: 'fan', letter: 'F', name: 'Sun Fan', sub: 'wildcard: five wedge homes fanned to the sun, core bar on the north',
    stack: stack(3, 6, 2), floor: () => fl, club: [...homes.map((h) => h.poly), ...homes.flatMap((h) => h.terrace), hub], podium: [pod],
    terrace: { sides: 1, factor: 0.85, what: '2.4 m balcony along the outer wall, 23 m long, none facing north' }, arcs: false,
    stairNote: 'stairs at the two ends of the north bar, 36 m apart door to door: passes the toolkit rule as drawn',
  };
}

// --- B. Three Sisters: three slim towers of two homes a floor, ringed by sky-garden bridges at the club floors (Pinnacle@Duxton, Linked Hybrid)
function trio() {
  const HW = 16.8, HD = HOME / HW, BAND = 9.6, TER = 2.65;
  function tower(tag, o, b) { // long axis along bearing b, centred on o
    const F = fr(b, o), h = BAND / 2, e = h + HW;
    const homes = [1, -1].map((s, i) => ({ id: tag + i, poly: rectUV(F, s * h, s * e, -HD / 2, HD / 2), terrace: [rectUV(F, s * e, s * (e + TER), -HD / 2, HD / 2)], door: F(s * h, 0) }));
    const band = rectUV(F, -h, h, -HD / 2, HD / 2);
    const st = [1, -1].map((s) => rectUV(F, -h, h, s * (HD / 2 - 2.7), s * HD / 2));
    const lifts = rectUV(F, -h + 0.6, -h + 3.2, -4.2, 4.2);
    const nodes = { [tag + 'C']: F(0, 0), [tag + '0']: homes[0].door, [tag + '1']: homes[1].door, [tag + 'S0']: F(0, HD / 2 - 2.7), [tag + 'S1']: F(0, -(HD / 2 - 2.7)) };
    const edges = [[tag + 'C', tag + '0'], [tag + 'C', tag + '1'], [tag + 'C', tag + 'S0'], [tag + 'C', tag + 'S1']];
    return { homes, enclosed: [{ kind: 'hub', poly: band }, { kind: 'lift', poly: lifts, inHub: true }, ...st.map((poly) => ({ kind: 'stair', poly, inHub: true }))], nodes, edges, lifts: [tag + 'C'], stairs: [tag + 'S0', tag + 'S1'], plate: rectUV(F, -e - TER, e + TER, -HD / 2, HD / 2) };
  }
  const half = BAND / 2 + HW, CX = 30 + HD / 2;
  const T = [tower('n', [0, 30 + HD / 2], 90), tower('w', [-CX, -30 + half], 0), tower('e', [CX, -30 + half], 0)];
  const fl = { homes: T.flatMap((t) => t.homes), enclosed: T.flatMap((t) => t.enclosed), open: [], nodes: Object.assign({}, ...T.map((t) => t.nodes)), edges: T.flatMap((t) => t.edges), lifts: T.flatMap((t) => t.lifts), stairs: T.flatMap((t) => t.stairs), groups: T.map((t) => ({ st: t.stairs, polys: [t.plate] })) };
  const yN = -30 + 2 * half;
  const bridges = [rect(-30, -30, 30, -21.6), [[-42, yN], [-30, yN], [-half, 30], [-half, 42]], [[42, yN], [half, 42], [half, 30], [30, yN]]];
  return {
    id: 'trio', letter: 'B', name: 'Three Sisters', sub: 'three slim towers, sky-garden bridges at the club floors',
    stack: stack(3, 5, 2), floor: () => fl, club: [...T.map((t) => t.plate), ...bridges], bridges, podium: [rect(-CX - HD / 2 - 4, -36, CX + HD / 2 + 4, 30 + HD + 4)],
    terrace: { sides: 3, factor: 0.9, what: '2.65 m balcony across each tower end, open on three sides' }, arcs: false,
    stairNote: 'each tower has its own two stairs at the ends of its core band, 19.5 m apart; the rule is applied to each tower plate',
  };
}

// --- D. Sun Crescent: a faceted arc cupped to the south, three two-home segments, skip-stop decks on the north (Unité, Park Hill)
// Six plain rectangles of 29.03 x 14.4 m stand tangent to a circle of 110 m radius. Inside a segment the two homes touch at their south
// corners and leave a wedge 4 m wide on the north: the joint, which holds the private flights to the floors without a deck. No arcs.
function crescent() {
  const RM = 110, D = 14.4, L = HOME / D, C0 = [0, -RM], PITCH = 2 * deg(Math.atan((L / 2) / (RM - D / 2))), GAP = deg(9.6 / RM);
  // centres: two round the middle, then a gap and two more each side
  const ctr = [-(2.5 * PITCH + GAP), -(1.5 * PITCH + GAP), -0.5 * PITCH, 0.5 * PITCH, 1.5 * PITCH + GAP, 2.5 * PITCH + GAP];
  const F = ctr.map((b) => fr(b, C0));
  const homes = ctr.map((b, i) => ({ id: 'c' + i, poly: rectUV(F[i], RM - D / 2, RM + D / 2, -L / 2, L / 2), terrace: [rectUV(F[i], RM - D / 2 - 2.4, RM - D / 2, -L / 2 + 0.4, L / 2 - 0.4)], door: F[i](RM + D / 2 + 1.2, 0), b }));
  const joints = [0, 2, 4].map((i) => [F[i](RM - D / 2, L / 2), F[i + 1](RM + D / 2, -L / 2), F[i](RM + D / 2, L / 2)]);
  const gapB = [-(PITCH + GAP / 2), PITCH + GAP / 2], E = 3 * PITCH + GAP;
  const cores = gapB.map((b) => rectUV(fr(b, C0), RM + 0.4, RM + D / 2 + 0.9, -3.9, 3.9));
  const endSt = [-1, 1].map((s) => rectUV(fr(s * (E + 1.9), C0), RM + 0.4, RM + D / 2 + 0.9, -2.9, 2.9));
  const deck = []; const n = 40; for (let i = 0; i <= n; i++) deck.push(polar(RM + D / 2 + 0.9, -E - 0.4 + (2 * E + 0.8) * i / n, C0)); for (let i = n; i >= 0; i--) deck.push(polar(RM + D / 2 + 3.3, -E - 0.4 + (2 * E + 0.8) * i / n, C0));
  const pts = [['X0', -(E + 1.9)], ...homes.map((h) => [h.id, h.b]), ['K0', gapB[0]], ['K1', gapB[1]], ['X1', E + 1.9]].sort((p, q) => p[1] - q[1]);
  const nodes = {}, edges = []; let prev = null;
  for (const [id, bb] of pts) { nodes[id] = polar(RM + D / 2 + 2.1, bb, C0); if (prev) { let last = prev[0]; for (let i = 1; i < 6; i++) { const k = `${prev[0]}_${id}_${i}`; nodes[k] = polar(RM + D / 2 + 2.1, prev[1] + (bb - prev[1]) * i / 6, C0); edges.push([last, k]); last = k; } edges.push([last, id]); } prev = [id, bb]; }
  const fl = (deckLevel) => ({ homes, enclosed: [...joints.map((poly) => ({ kind: 'circ', poly })), ...cores.map((poly) => ({ kind: 'lift', poly })), ...endSt.map((poly) => ({ kind: 'stair', poly }))], open: deckLevel ? [{ kind: 'gallery', poly: deck }] : [], nodes, edges, lifts: ['X0', 'K0', 'K1', 'X1'], stairs: ['X0', 'K0', 'K1', 'X1'], skip: !deckLevel });
  const st = stack(3, 5, 2);
  // decks on the two home floors that touch the club floor; the outer floor of each pair is reached by a private flight in the joint, from a door on the deck
  const deckAt = st.map((k, i) => k === 'home' && (st[i + 1] === 'club' || st[i - 1] === 'club'));
  const band = (ra, rb, e) => { const p = []; for (let i = 0; i <= 40; i++) p.push(polar(ra, -e + 2 * e * i / 40, C0)); for (let i = 40; i >= 0; i--) p.push(polar(rb, -e + 2 * e * i / 40, C0)); return p; };
  const gapFill = gapB.map((b) => rectUV(fr(b, C0), RM - D / 2 - 1.5, RM + D / 2 + 0.9, -6.5, 6.5));
  return {
    id: 'crescent', letter: 'D', name: 'Sun Crescent', sub: 'south-facing faceted arc of through homes, skip-stop decks',
    stack: st, floor: (lv) => fl(deckAt[lv] ?? true), club: [...homes.map((h) => h.poly), ...homes.flatMap((h) => h.terrace), ...joints, ...gapFill, ...endSt], podium: [band(RM - D / 2 - 12, RM + D / 2 + 12, E + 3)],
    terrace: { sides: 1, factor: 0.6, what: '2.4 m balcony along the whole south side, in the lee of the arc for north and west winds' }, arcs: false,
    stairNote: 'four stairs, each with a lift: one in each of the two cores in the gaps and one at each end of the deck',
    skipNote: 'decks on 2 of every 4 home floors; half the homes are entered by a private flight up or down in the joint, from a door on the deck (8 m added to their distances)',
  };
}

// --- C. The Hill: a south-facing terraced slab, 20 steps of six homes, each with a garden on the roof below (Mountain Dwellings, Habitat 67)
function hill() {
  const HWd = HOME / 14.4, LANE = 7.2, STEP = 4.8, NL = 20, NW = 6, Wt = NW * HWd + (NW - 1) * LANE, X0 = -Wt / 2, Y0 = -(NL * STEP + 14.4 + 10.2) / 2, BACK = 7.2;
  const floor = (lv) => {
    const y = Y0 + STEP * lv;
    const homes = Array.from({ length: NW }, (_, i) => { const x = X0 + i * (HWd + LANE); return { id: `h${lv}_${i}`, poly: rect(x, y, x + HWd, y + 14.4), terrace: [rect(x, y - STEP, x + HWd, y)], door: [x + HWd / 2, y + 15.9] }; });
    const gal = rect(X0 - 3, y + 14.4, -X0 + 3, y + 17.4), back = rect(X0 - 3, y + 17.4, -X0 + 3, y + 17.4 + BACK);
    const lanes = [X0 - 1.5, ...Array.from({ length: NW - 1 }, (_, i) => X0 + (i + 1) * HWd + i * LANE + LANE / 2), -X0 + 1.5];
    const nodes = {}, edges = []; const row = [...homes.map((h) => [h.id, h.door[0]]), ...lanes.map((x, i) => ['S' + i, x])].sort((a, b) => a[1] - b[1]);
    row.forEach(([id, x], i) => { nodes[id] = [x, y + 15.9]; if (i) edges.push([row[i - 1][0], id]); });
    const stairs = lanes.map((x, i) => ({ kind: 'stair', poly: rect(x - 0.9, y + 6, x + 0.9, y + 14.4) }));
    return { homes, enclosed: [{ kind: 'circ', poly: gal }, { kind: 'back', poly: back }], open: stairs, nodes, edges, lifts: ['S1', 'S3', 'S5'], stairs: lanes.map((_, i) => 'S' + i), lv };
  };
  return {
    id: 'hill', letter: 'C', name: 'The Hill', sub: 'terraced south slope, a garden roof for every home',
    stack: Array.from({ length: NL }, () => 'home'), floor, club: [], podium: [], hill: { NL, STEP, BACK, Wt, Y0 },
    terrace: { sides: 1, factor: 0.7, what: '4.8 × 29 m garden on the roof of the home below, the house wall at its back' }, arcs: false,
    stairNote: 'seven stair lanes run up the slope (five between the homes, one at each end); inclined lifts in two of them',
  };
}

// --- X. The Pinwheel (rejected): the current design, as a control for the metrics and a positive control for the symbol test
function pinwheel() {
  const c = 28.8, LEN = HOME / 14.4, rot = (p, k) => { let [x, y] = [p[0] - c, c - p[1]]; for (let i = 0; i < k; i++) [x, y] = [y, -x]; return [x, y]; }; // toolkit coords (y south) to ours, turned k quarter turns clockwise
  const homes = [0, 1, 2, 3].map((k) => ({ id: 'x' + k, poly: [[33.6 - LEN, 0], [33.6, 0], [33.6, 14.4], [33.6 - LEN, 14.4]].map((p) => rot(p, k)), terrace: [[[0, 0], [33.6 - LEN, 0], [33.6 - LEN, 14.4], [0, 14.4]].map((p) => rot(p, k))], door: rot([20.4, 14.4], k) }));
  const hub = rect(-14.4, -14.4, 14.4, 14.4), st = [rect(-14.4, 8.4, -8.4, 14.4), rect(8.4, -14.4, 14.4, -8.4)];
  const nodes = { C: [0, 0], ...Object.fromEntries(homes.map((h) => [h.id, h.door])), S0: [-11.1, 11.1], S1: [11.1, -11.1] };
  for (const h of homes) nodes['q' + h.id] = [h.door[0] * 0.72, h.door[1] * 0.72];
  const edges = [...homes.flatMap((h) => [[h.id, 'q' + h.id], ['q' + h.id, 'C']]), ['C', 'S0'], ['C', 'S1'], ['qx0', 'S0'], ['qx3', 'S0'], ['qx1', 'S1'], ['qx2', 'S1']];
  const fl = { homes, enclosed: [{ kind: 'hub', poly: hub }, { kind: 'lift', poly: rect(-4.8, -3, 4.8, 3), inHub: true }, ...st.map((poly) => ({ kind: 'stair', poly, inHub: true }))], open: [], nodes, edges, lifts: ['C'], stairs: ['S0', 'S1'] };
  return {
    id: 'pinwheel', letter: 'X', name: 'The Pinwheel', sub: 'rejected: the current design, shown as the control', banned: true,
    stack: stack(4, 5, 3), floor: () => fl, club: [...homes.map((h) => h.poly), ...homes.flatMap((h) => h.terrace), hub], podium: [rect(-28.8, -28.8, 28.8, 28.8)],
    terrace: { sides: 3, factor: 1.0, what: 'across each wing end, open on three sides' }, arcs: false,
    stairNote: 'stairs at opposite corners of the hub (the built design measures 31.5 m door to door)',
  };
}

const CANDS = [trefoil(), trio(), hill(), crescent(), petals(), fan(), twin(), pinwheel()];

// ------------------------------------------------------------------ massing: prisms per level
function prisms(c) {
  const P = [];
  c.stack.forEach((kind, lv) => {
    const z0 = lv * FTF, z1 = z0 + FTF;
    if (kind === 'home') {
      const f = c.floor(lv);
      for (const h of f.homes) { P.push({ poly: h.poly, z0, z1, kind: 'home', lv }); for (const t of h.terrace) P.push({ poly: t, z0, z1: z0 + 0.35, kind: 'terrace', lv, thin: true }); }
      for (const e of f.enclosed) P.push({ poly: e.poly, z0, z1, kind: e.kind === 'stair' ? 'stair' : e.kind === 'back' ? 'back' : 'hub', lv });
      for (const o of f.open) P.push({ poly: o.poly, z0, z1: z0 + 0.35, kind: 'deck', lv, thin: true });
    } else if (kind === 'club') { for (const poly of c.club) P.push({ poly, z0, z1, kind: 'club', lv }); for (const e of c.floor(lv - 1).enclosed) if (e.kind === 'stair') P.push({ poly: e.poly, z0, z1, kind: 'stair', lv }); }
    else if (kind === 'podium') for (const poly of c.podium) P.push({ poly, z0, z1, kind: 'podium', lv });
    else if (kind === 'roof') for (const poly of c.club) P.push({ poly, z0, z1: z0 + 0.5, kind: 'roof', lv, thin: true });
  });
  for (const p of P) { p.poly = ccw(p.poly); p.bb = bbox([p.poly]); }
  return P;
}
const solid = (P) => P.filter((p) => !p.thin);
// is the point (x, y, z) inside the building?
const blockedAt = (S, x, y, z) => { for (const p of S) if (z >= p.z0 && z < p.z1 && x >= p.bb.x0 && x <= p.bb.x1 && y >= p.bb.y0 && y <= p.bb.y1 && inPoly(p.poly, x, y)) return true; return false; };

// ------------------------------------------------------------------ sun (latitude 40.7 N)
function sunAt(decl, hour) { // solar time; returns [azimuth from north clockwise, altitude], degrees
  const ph = rad(LAT), d = rad(decl), h = rad(15 * (hour - 12));
  const alt = Math.asin(Math.sin(ph) * Math.sin(d) + Math.cos(ph) * Math.cos(d) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h) * Math.cos(d), Math.cos(ph) * Math.sin(d) - Math.sin(ph) * Math.cos(d) * Math.cos(h));
  return [(deg(az) + 360) % 360, deg(alt)];
}
const DAYS = { solstice: -23.44, equinox: 0 };
const STEP_H = 0.25;
const SUNS = Object.fromEntries(Object.entries(DAYS).map(([k, d]) => { const a = []; for (let t = 5; t <= 19; t += STEP_H) { const [az, alt] = sunAt(d, t); if (alt >= 5) a.push({ t, az, alt, v: dir(az), tan: Math.tan(rad(alt)) }); } return [k, a]; }));

// ------------------------------------------------------------------ per-floor analysis
function facade(f, home) { // samples every 0.5 m of the home's walls that face open air (its own terrace is open air)
  const others = [...f.homes.filter((h) => h !== home).map((h) => h.poly), ...f.enclosed.map((e) => e.poly)];
  const p = ccw(home.poly), S = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], L = dist(a, b); if (L < 1e-6) continue;
    const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; // outward for a counter-clockwise polygon
    const k = Math.max(1, Math.round(L / 0.5));
    for (let j = 0; j < k; j++) { const s = (j + 0.5) / k, x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; const ox = x + n[0] * 0.4, oy = y + n[1] * 0.4; if (!others.some((q) => inPoly(q, ox, oy))) S.push({ x, y, n, len: L / k, bearing: (deg(Math.atan2(n[0], n[1])) + 360) % 360 }); }
  }
  return S;
}
function daylightShare(home, S) {
  const bb = bbox([home.poly]); let n = 0, n6 = 0, n8 = 0, far = 0;
  for (let x = bb.x0 + 0.3; x < bb.x1; x += 0.6) for (let y = bb.y0 + 0.3; y < bb.y1; y += 0.6) { if (!inPoly(home.poly, x, y)) continue; let d = 1e9; for (const s of S) { const q = Math.hypot(s.x - x, s.y - y); if (q < d) d = q; } n++; if (d <= 6) n6++; if (d <= 8) n8++; far = Math.max(far, d); }
  return { w6: n6 / n, w8: n8 / n, far };
}
function orientations(S) { const oct = new Array(8).fill(0); for (const s of S) oct[Math.round(s.bearing / 45) % 8] += s.len; return oct.filter((l) => l >= 3).length; }
function ray(Sd, x, y, z, v, max, step = 2) { for (let d = step; d <= max; d += step) if (blockedAt(Sd, x + v[0] * d, y + v[1] * d, z)) return d; return max; }
function sunHours(Sd, S, z, zTop) { // hours with at least 3 m of this home's wall in direct sun
  const coarse = S.filter((_, i) => i % 4 === 1), res = {};
  for (const [day, suns] of Object.entries(SUNS)) {
    let hrs = 0;
    for (const sun of suns) {
      let lit = 0;
      for (const s of coarse) {
        if (s.n[0] * sun.v[0] + s.n[1] * sun.v[1] < 0.17) continue; // sun behind the wall or within 10° of grazing
        let ok = true; const x0 = s.x + s.n[0] * 0.6, y0 = s.y + s.n[1] * 0.6, maxD = Math.min(600, (zTop - z) / sun.tan);
        for (let d = 1.5; d <= maxD; d += 1.5) if (blockedAt(Sd, x0 + sun.v[0] * d, y0 + sun.v[1] * d, z + d * sun.tan)) { ok = false; break; }
        if (ok) { lit += s.len * 4; if (lit >= 3) break; }
      }
      if (lit >= 3) hrs += STEP_H;
    }
    res[day] = hrs;
  }
  return res;
}
function views(Sd, S, z) {
  const coarse = S.filter((_, i) => i % 6 === 2), seen = new Array(72).fill(false); let clear = 0, total = 0, bestFan = 0;
  for (const s of S) total += s.len;
  for (const s of coarse) {
    const x0 = s.x + s.n[0] * 0.6, y0 = s.y + s.n[1] * 0.6;
    if (ray(Sd, x0, y0, z, s.n, 18, 1) >= 18) clear += s.len * 6; // nothing opposite within 18 m
    let sum = 0, cnt = 0;
    for (let k = 0; k < 72; k++) { const v = dir(k * 5), dot = v[0] * s.n[0] + v[1] * s.n[1]; if (dot < 0.1) continue; const d = ray(Sd, x0, y0, z, v, 300, 3); if (d >= 300) seen[k] = true; if (dot > 0.5) { sum += d; cnt++; } }
    bestFan = Math.max(bestFan, sum / cnt);
  }
  return { clear: Math.min(clear, total), arc: seen.filter(Boolean).length * 5, sight: bestFan };
}
function paths(f, from) { // Dijkstra over the corridor graph
  const adj = {}; for (const [a, b] of f.edges) { const w = dist(f.nodes[a], f.nodes[b]); (adj[a] ||= []).push([b, w]); (adj[b] ||= []).push([a, w]); }
  const D = { [from]: 0 }, Q = [from], done = new Set();
  while (Q.length) { Q.sort((a, b) => D[a] - D[b]); const u = Q.shift(); if (done.has(u)) continue; done.add(u); for (const [v, w] of adj[u] || []) if (D[v] === undefined || D[u] + w < D[v]) { D[v] = D[u] + w; Q.push(v); } }
  return D;
}

function analyse(c) {
  const P = prisms(c), Sd = solid(P), zTop = Math.max(...Sd.map((p) => p.z1));
  const homeLv = c.stack.map((k, i) => (k === 'home' ? i : -1)).filter((i) => i >= 0);
  const sample = [...new Set([homeLv[0], homeLv[Math.floor(homeLv.length / 2)], homeLv.at(-1)])];
  const rows = [];
  for (const lv of sample) {
    const f = c.floor(lv), z = lv * FTF + 1.5;
    for (const h of f.homes) {
      const S = facade(f, h), fac = S.reduce((a, s) => a + s.len, 0);
      rows.push({ lv, id: h.id, area: area(h.poly), terrace: h.terrace.reduce((a, t) => a + area(t), 0), fac, ...daylightShare(h, S), orient: orientations(S), sun: sunHours(Sd, S, z, zTop), ...views(Sd, S, z) });
    }
  }
  // circulation and distances on a typical floor (and averaged over the home floors for the area)
  let circ = 0, homesAll = 0; const shapes = new Set();
  for (const lv of homeLv) { const f = c.floor(lv); homesAll += f.homes.length; for (const e of f.enclosed) if (e.kind !== 'back' && !e.inHub) circ += area(e.poly); for (const o of f.open) circ += area(o.poly); }
  const f0 = c.floor(homeLv[1] ?? homeLv[0]);
  for (const h of f0.homes) { const p = h.poly, e = p.map((a, i) => r1(dist(a, p[(i + 1) % p.length]))).filter((l) => l > 0.05); const fwd = e.join(','), k = e.length; const rots = []; for (let i = 0; i < k; i++) { rots.push([...e.slice(i), ...e.slice(0, i)].join(',')); rots.push([...e.slice(i), ...e.slice(0, i)].reverse().join(',')); } shapes.add(rots.sort()[0]); }
  let dLift = 0, dS1 = 0, dS2 = 0, dead = 0;
  for (const h of f0.homes) { const D = paths(f0, h.id); const extra = f0.skip ? 8 : 0; const l = Math.min(...f0.lifts.map((n) => D[n] ?? 1e9)) + extra; const st = f0.stairs.map((n) => D[n] ?? 1e9).sort((a, b) => a - b); dLift = Math.max(dLift, l); dS1 = Math.max(dS1, st[0] + extra); dS2 = Math.max(dS2, st[1] + extra); }
  // stair separation: the toolkit rule (straight line between the two farthest stair doors against a third of the plate's bounding-box diagonal)
  // and the IBC 1007.1.1 exception 1 reading (the same distance measured along the corridor that joins them)
  const groups = f0.groups ? f0.groups : [{ st: f0.stairs, polys: [...f0.homes.flatMap((h) => [h.poly, ...h.terrace]), ...f0.enclosed.map((e) => e.poly), ...f0.open.map((o) => o.poly)] }];
  let sep = 1e9, need = 0, walk = 1e9;
  for (const g of groups) { const bb = bbox(g.polys); let far = 0, wfar = 0; for (const a of g.st) { const D = paths(f0, a); for (const b of g.st) if (a !== b) { far = Math.max(far, dist(f0.nodes[a], f0.nodes[b])); wfar = Math.max(wfar, D[b] ?? 0); } } if (far - bb.diag / 3 < sep - need) { sep = far; need = bb.diag / 3; walk = wfar; } }
  const plateFloor = f0.homes.reduce((a, h) => a + area(h.poly) + h.terrace.reduce((x, t) => x + area(t), 0), 0) + f0.enclosed.reduce((a, e) => a + (e.inHub ? 0 : area(e.poly)), 0);
  const tower = Sd.filter((p) => p.kind !== 'podium').map((p) => p.poly), lw = leastWidth(tower), height = c.stack.length * FTF;
  const clubs = c.stack.filter((k) => k === 'club').length, pods = c.stack.filter((k) => k === 'podium').length;
  const hubA = f0.enclosed.filter((e) => e.kind !== 'back' && !e.inHub).reduce((a, e) => a + area(e.poly), 0);
  const clubNet = c.club.reduce((a, p) => a + area(p), 0) - (c.hill ? 0 : f0.enclosed.filter((e) => e.kind !== 'back' && !e.inHub).reduce((a, e) => a + area(e.poly), 0));
  const need2 = N_HOMES * COMMONS, podNeed = c.hill ? 0 : (need2 - clubs * clubNet) / pods / 0.75;
  const hillBack = c.hill ? c.hill.NL * (c.hill.Wt + 6) * c.hill.BACK : 0;
  const zs = homeLv.map((l) => l * FTF), zMean = zs.reduce((a, b) => a + b, 0) / zs.length;
  const avg = (k) => rows.reduce((a, r) => a + k(r), 0) / rows.length, min = (k) => Math.min(...rows.map(k)), max = (k) => Math.max(...rows.map(k));
  const share = (k) => rows.filter(k).length / rows.length;
  const foot = bbox(Sd.map((p) => p.poly));
  return {
    id: c.id, name: c.name, homes: homesAll, perFloor: f0.homes.length, levels: c.stack.length, height, homeFloors: homeLv.length, clubs,
    homeArea: avg((r) => r.area), terraceArea: avg((r) => r.terrace), facade: avg((r) => r.fac), facadeMin: min((r) => r.fac), clear: avg((r) => r.clear), clearMin: min((r) => r.clear),
    w6: avg((r) => r.w6), w6min: min((r) => r.w6), w8: avg((r) => r.w8), w8min: min((r) => r.w8), far: max((r) => r.far), orient: avg((r) => r.orient), orientMin: min((r) => r.orient),
    sunSol: share((r) => r.sun.solstice >= 2), sunEq: share((r) => r.sun.equinox >= 2), sunSolMin: min((r) => r.sun.solstice), sunSolAvg: avg((r) => r.sun.solstice), sunEqMin: min((r) => r.sun.equinox), sunEqAvg: avg((r) => r.sun.equinox),
    arc: avg((r) => r.arc), arcMin: min((r) => r.arc), sight: avg((r) => r.sight), sightMin: min((r) => r.sight),
    circ: circ / homesAll, dLift, dS1, dS2, sep, need, walk, passBox: sep >= need - 0.05, passWalk: walk >= need - 0.05,
    slender: height / lw, leastWidth: lw, core: hubA, plate: plateFloor, footprint: foot.w * foot.h, footW: foot.w, footH: foot.h,
    clubNet, podNeed, hillBack, wind: Math.pow(zMean / 10, 0.22) * c.terrace.factor, zMean, shapes: shapes.size, rows, sample,
  };
}

// ------------------------------------------------------------------ symbol check
// Rasterise a silhouette on a 160 x 160 grid about its centroid; compare it with itself turned by 180, 120, 90, 72 and 60 degrees and with its
// best mirror image (intersection over union); count the arms (pieces left outside 0.62 of the outer radius).
// BANNED: four-fold rotation AND no mirror axis AND at least four arms, i.e. four congruent arms hooked or offset in the same rotational sense.
// Any other rotational figure without a mirror axis (three-fold: triskelion; two-fold: S or Z; six-fold: whirl) is flagged for a human look.
function raster(polys) {
  const N = 160, pts = polys.flat(); let A = 0, cx = 0, cy = 0; const bb = bbox(polys);
  const cells = []; const g = Math.max(bb.w, bb.h) / 240;
  for (let x = bb.x0; x <= bb.x1; x += g) for (let y = bb.y0; y <= bb.y1; y += g) if (polys.some((p) => inPoly(p, x, y))) { A++; cx += x; cy += y; }
  cx /= A; cy /= A; let R = 0; for (const [x, y] of pts) R = Math.max(R, Math.hypot(x - cx, y - cy));
  const s = (2 * R * 1.02) / N, G = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = cx + (i + 0.5 - N / 2) * s, y = cy + (j + 0.5 - N / 2) * s; if (polys.some((p) => inPoly(p, x, y))) G[i * N + j] = 1; }
  return { N, G, s, R, cx, cy };
}
function symbolTest(polys) {
  const { N, G, s, R } = raster(polys);
  const at = (x, y) => { const i = Math.floor(x / s + N / 2), j = Math.floor(y / s + N / 2); return i >= 0 && j >= 0 && i < N && j < N ? G[i * N + j] : 0; };
  const iou = (T) => { let inter = 0, uni = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = (i + 0.5 - N / 2) * s, y = (j + 0.5 - N / 2) * s; const a = G[i * N + j], [tx, ty] = T(x, y), b = at(tx, ty); if (a && b) inter++; if (a || b) uni++; } return inter / uni; };
  const rotN = (n) => { const a = rad(360 / n), c = Math.cos(a), sn = Math.sin(a); return iou((x, y) => [x * c - y * sn, x * sn + y * c]); };
  let mirror = 0; for (let k = 0; k < 180; k += 1) { const a = rad(k), c = Math.cos(2 * a), sn = Math.sin(2 * a); mirror = Math.max(mirror, iou((x, y) => [x * c + y * sn, x * sn - y * c])); }
  // arms: connected pieces outside 0.62 R
  const seen = new Uint8Array(N * N); let arms = 0; const lim = 0.62 * R;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j; if (!G[k] || seen[k]) continue; const x = (i + 0.5 - N / 2) * s, y = (j + 0.5 - N / 2) * s; if (Math.hypot(x, y) < lim) continue; let size = 0; const Q = [[i, j]]; seen[k] = 1; while (Q.length) { const [a, b] = Q.pop(); size++; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = a + da, v = b + db; if (u < 0 || v < 0 || u >= N || v >= N) continue; const kk = u * N + v; if (!G[kk] || seen[kk]) continue; if (Math.hypot((u + 0.5 - N / 2) * s, (v + 0.5 - N / 2) * s) < lim) continue; seen[kk] = 1; Q.push([u, v]); } } if (size > 12) arms++; }
  const rot = { 2: rotN(2), 3: rotN(3), 4: rotN(4), 5: rotN(5), 6: rotN(6) };
  const SYM = 0.9, chiral = mirror < SYM;
  const banned = rot[4] >= SYM && chiral && arms >= 4;
  const flags = [];
  if (banned) flags.push('BANNED: four arms hooked in one rotational sense');
  else { if (rot[3] >= SYM && rot[6] < SYM && chiral && arms >= 3) flags.push('three-fold whirl (triskelion)'); if (rot[6] >= SYM && chiral && arms >= 6) flags.push('six-fold whirl'); if (rot[2] >= SYM && rot[4] < SYM && rot[6] < SYM && chiral && arms >= 2) flags.push('S or Z figure'); }
  return { rot, mirror, arms, chiral, banned, flags };
}
const silhouettes = (c) => {
  const lv = c.stack.indexOf('home'), f = c.floor(lv + 1 < c.stack.length && c.stack[lv + 1] === 'home' ? lv + 1 : lv);
  const typical = [...f.homes.flatMap((h) => [h.poly, ...h.terrace]), ...f.enclosed.map((e) => e.poly), ...f.open.map((o) => o.poly)];
  const roof = c.hill ? c.stack.flatMap((_, l) => { const g = c.floor(l); return [...g.homes.flatMap((h) => [h.poly, ...h.terrace]), ...g.enclosed.map((e) => e.poly)]; }) : [...typical, ...c.club];
  const o = { typical, roof }; if (c.club.length && c.bridges) o.club = c.club; if (c.podium.length) o.podium = c.podium; return o;
};
// two made-up figures to prove the test: a three-armed pinwheel must be flagged, a plain Greek cross must not
const CONTROLS = {
  'three-armed pinwheel': [0, 120, 240].map((b) => { const F = fr(b); return [F(-6, 6), F(34, 6), F(34, 18), F(-6, 18)]; }).concat([ngon(14, 3, 60)]),
  'Greek cross': [rect(-30, -8, 30, 8), rect(-8, -30, 8, 30)],
};

// ------------------------------------------------------------------ run
const T0 = Date.now();
const RES = CANDS.map((c) => { const a = analyse(c); const sil = silhouettes(c); a.symbols = Object.fromEntries(Object.entries(sil).map(([k, p]) => [k, symbolTest(p)])); a.stairNote = c.stairNote; a.terraceWhat = c.terrace.what; a.arcs = c.arcs; a.skipNote = c.skipNote; return a; });
const CTRL = Object.fromEntries(Object.entries(CONTROLS).map(([k, p]) => [k, symbolTest(p)]));
const pct = (v) => r0(v * 100) + '%';
if (!ARGS.includes('--quiet')) {
  const col = (s, n) => String(s).padEnd(n);
  console.log(col('', 26) + RES.map((r) => col(r.name, 15)).join(''));
  const line = (label, fn) => console.log(col(label, 26) + RES.map((r) => col(fn(r), 15)).join(''));
  line('homes / per floor', (r) => `${r.homes} / ${r.perFloor}`);
  line('levels / height m', (r) => `${r.levels} / ${r1(r.height)}`);
  line('home m2 (terrace m2)', (r) => `${r1(r.homeArea)} (${r0(r.terraceArea)})`);
  line('facade m avg (min)', (r) => `${r1(r.facade)} (${r1(r.facadeMin)})`);
  line('  clear >=18 m avg (min)', (r) => `${r1(r.clear)} (${r1(r.clearMin)})`);
  line('within 6 m avg (min)', (r) => `${pct(r.w6)} (${pct(r.w6min)})`);
  line('within 8 m avg (min)', (r) => `${pct(r.w8)} (${pct(r.w8min)})`);
  line('deepest point m', (r) => r1(r.far));
  line('orientations avg (min)', (r) => `${r1(r.orient)} (${r.orientMin})`);
  line('sun>=2h solstice', (r) => `${pct(r.sunSol)} min ${r1(r.sunSolMin)}h`);
  line('  mean hours solstice', (r) => r1(r.sunSolAvg));
  line('sun>=2h equinox', (r) => `${pct(r.sunEq)} min ${r1(r.sunEqMin)}h`);
  line('open horizon avg (min)', (r) => `${r0(r.arc)} (${r0(r.arcMin)})`);
    line('circulation m2/home', (r) => r1(r.circ));
  line('door>lift / st1 / st2', (r) => `${r0(r.dLift)}/${r0(r.dS1)}/${r0(r.dS2)}`);
  line('stairs apart / need', (r) => `${r1(r.sep)}/${r1(r.need)} ${r.passBox ? 'ok' : 'FAIL'}`);
  line('  along corridor', (r) => `${r1(r.walk)} ${r.passWalk ? 'ok' : 'FAIL'}`);
  line('slender H/w (w m)', (r) => `${r1(r.slender)} (${r1(r.leastWidth)})`);
  line('core+hub m2 / plate m2', (r) => `${r0(r.core)} / ${r0(r.plate)}`);
  line('footprint m', (r) => `${r0(r.footW)}x${r0(r.footH)}`);
  line('club net m2 / podium need', (r) => `${r0(r.clubNet)} / ${r0(r.podNeed)}`);
  line('terrace wind index', (r) => r.wind.toFixed(2));
  line('home shapes', (r) => r.shapes);
  for (const k of ['typical', 'roof', 'club', 'podium']) line('symbol ' + k, (r) => { const s = r.symbols[k]; return s ? (s.banned ? 'BANNED' : s.flags.length ? 'flag' : 'clear') + ` r4 ${s.rot[4].toFixed(2)} m ${s.mirror.toFixed(2)}` : '-'; });
  for (const [k, s] of Object.entries(CTRL)) console.log(`control ${k}: rot2 ${s.rot[2].toFixed(2)} rot3 ${s.rot[3].toFixed(2)} rot4 ${s.rot[4].toFixed(2)} mirror ${s.mirror.toFixed(2)} arms ${s.arms} -> ${s.banned ? 'BANNED' : s.flags.join('; ') || 'clear'}`);
  console.log(`(${((Date.now() - T0) / 1000).toFixed(1)} s)`);
}
writeFileSync(join(out, 'massing.json'), JSON.stringify({ candidates: RES.map(({ rows, ...r }) => r), controls: CTRL }, null, 1));

// ------------------------------------------------------------------ drawing
const INK = '#2a2723', PAPER = '#f5f0e6', CARD = '#fbf8f1', RULE = '#d8d0c0', MUTE = '#7a7266';
const COL = { home: ['#e6c9a0', '#dcb98a'], terrace: '#9dbb86', hub: '#cfc9bc', lift: '#6f6a61', stair: '#b0553a', deck: '#b9c7a8', club: '#d99a2b', podium: '#8e8778', roof: '#a9c392', back: '#bdb6a6' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const path = (p, T) => 'M' + p.map((q) => T(q).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k)))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
const FONT = `font-family="Inter, 'Inter Tight', 'DejaVu Sans', sans-serif"`, SERIF = `font-family="Fraunces, 'DejaVu Serif', Georgia, serif"`;

function planSvg(c, cx, cy, k, opts = {}) { // typical floor, north up, k px per metre, centred on (cx, cy)
  const homeLv = c.stack.map((s, i) => (s === 'home' ? i : -1)).filter((i) => i >= 0);
  const lv = c.hill ? 9 : c.id === 'crescent' ? homeLv[1] : homeLv[0], f = c.floor(lv);
  const all = c.hill ? c.stack.flatMap((_, l) => { const g = c.floor(l); return [...g.homes.flatMap((h) => [h.poly, ...h.terrace]), ...g.enclosed.map((e) => e.poly)]; }) : [...f.homes.flatMap((h) => [h.poly, ...h.terrace]), ...f.enclosed.map((e) => e.poly), ...f.open.map((o) => o.poly)];
  const bb = bbox(all), mx = (bb.x0 + bb.x1) / 2, my = (bb.y0 + bb.y1) / 2; k = Math.min((opts.w - 36) / bb.w, (opts.h - 90) / bb.h, 4.2); const T = ([x, y]) => [cx + (x - mx) * k, cy - (y - my) * k];
  let s = '';
  if (c.hill) { // the whole slope, lower steps fainter, with one level picked out
    const top = c.stack.length - 1;
    for (let l = 0; l <= top; l++) { const g = c.floor(l); for (const h of g.homes) s += `<path d="${path(h.terrace[0], T)}" fill="${shade(COL.terrace, l % 2 ? 1 : 0.93)}" stroke="${INK}" stroke-width="0.3"/>`; if (l === top) { for (const e of g.enclosed) s += `<path d="${path(e.poly, T)}" fill="${e.kind === 'back' ? COL.back : COL.hub}" stroke="${INK}" stroke-width="0.4"/>`; g.homes.forEach((h, i) => { s += `<path d="${path(h.poly, T)}" fill="${COL.home[i % 2]}" stroke="${INK}" stroke-width="0.8"/>`; }); } for (const o of g.open) s += `<path d="${path([o.poly[0], o.poly[1], [o.poly[1][0], o.poly[0][1] + 4.8], [o.poly[0][0], o.poly[0][1] + 4.8]], T)}" fill="${COL.stair}" stroke="none"/>`; }
    for (const h of c.floor(lv).homes) s += `<path d="${path(h.poly, T)}" fill="${COL.home[0]}" fill-opacity="0.55" stroke="${INK}" stroke-width="1.3" stroke-dasharray="5 3"/>`;
  } else {
    if (c.bridges) for (const b of c.bridges) s += `<path d="${path(b, T)}" fill="${COL.club}" fill-opacity="0.22" stroke="${COL.club}" stroke-width="1" stroke-dasharray="4 3"/>`;
    for (const o of f.open) s += `<path d="${path(o.poly, T)}" fill="${COL.deck}" stroke="${INK}" stroke-width="0.5" stroke-dasharray="${o.kind === 'gallery' ? '3 2' : ''}"/>`;
    for (const e of f.enclosed) if (e.kind === 'hub') s += `<path d="${path(e.poly, T)}" fill="${COL.hub}" stroke="${INK}" stroke-width="0.9"/>`;
    f.homes.forEach((h, i) => { for (const t of h.terrace) s += `<path d="${path(t, T)}" fill="${COL.terrace}" stroke="${INK}" stroke-width="0.5"/>`; s += `<path d="${path(h.poly, T)}" fill="${COL.home[i % 2]}" stroke="${INK}" stroke-width="1.1"/>`; });
    for (const e of f.enclosed) if (e.kind !== 'hub') s += `<path d="${path(e.poly, T)}" fill="${COL[e.kind] || COL.hub}" stroke="${INK}" stroke-width="0.6"/>`;
    for (const h of f.homes) { const [dx, dy] = T(h.door); s += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="3" fill="${PAPER}" stroke="${INK}" stroke-width="0.9"/>`; }
  }
  if (opts.furniture !== false) { // north point and a 20 m scale bar
    const nx = cx + opts.w / 2 - 20, ny = cy - opts.h / 2 + 26;
    s += `<g transform="translate(${nx} ${ny})"><path d="M0 -13L5 6L0 2L-5 6Z" fill="${INK}"/><text y="-17" text-anchor="middle" ${FONT} font-size="10" fill="${INK}">N</text></g>`;
    const sx = cx - opts.w / 2 + 12, sy = cy + opts.h / 2 - 12;
    s += `<path d="M${sx} ${sy}h${20 * k}" stroke="${INK}" stroke-width="2"/><path d="M${sx} ${sy - 4}v8M${sx + 20 * k} ${sy - 4}v8" stroke="${INK}" stroke-width="1"/><text x="${sx + 20 * k + 6}" y="${sy + 4}" ${FONT} font-size="10" fill="${MUTE}">20 m</text>`;
  }
  return s;
}

function axoSvg(c, cx, baseY, k, boxW) { // seen from the south-south-east, floors banded, club floors in ochre
  const A = rad(28), EL = rad(30), ca = Math.cos(A), sa = Math.sin(A), se = Math.sin(EL), ce = Math.cos(EL);
  const P = prisms(c), bb = bbox(P.map((p) => p.poly)), mx = (bb.x0 + bb.x1) / 2, my = (bb.y0 + bb.y1) / 2;
  let ox = 0, oy = 0;
  const proj = (x, y, z) => { const X = x - mx, Y = y - my, u = X * ca + Y * sa, d = -X * sa + Y * ca; return [cx + u * k + ox, baseY - (d * se + z * ce) * k + oy, d]; };
  { let u0 = 1e9, u1 = -1e9, v1 = -1e9; for (const p of P) for (const [x, y] of p.poly) for (const z of [p.z0, p.z1]) { const q = proj(x, y, z); u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v1 = Math.max(v1, q[1]); } ox = cx - (u0 + u1) / 2; oy = baseY - v1; }
  const faces = [];
  for (const p of P) {
    const col = p.kind === 'home' ? COL.home[p.lv % 2] : COL[p.kind] || COL.hub, n = p.poly.length;
    for (let i = 0; i < n; i++) { const a = p.poly[i], b = p.poly[(i + 1) % n], L = dist(a, b); if (L < 1e-6) continue; const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; const facing = -(-nx * sa + ny * ca); if (facing <= 0.02) continue; const q = [proj(a[0], a[1], p.z0), proj(b[0], b[1], p.z0), proj(b[0], b[1], p.z1), proj(a[0], a[1], p.z1)]; const lit = 0.72 + 0.26 * Math.max(0, nx * -0.5 + ny * -0.86); faces.push({ z: p.z0, d: (q[0][2] + q[1][2]) / 2, pts: q, fill: shade(col, lit), sw: p.thin ? 0 : 0.25 }); }
    const top = p.poly.map(([x, y]) => proj(x, y, p.z1)); faces.push({ z: p.z1 - 0.01, d: top.reduce((s, q) => s + q[2], 0) / n, pts: top, fill: shade(p.kind === 'home' || p.kind === 'hub' || p.kind === 'stair' ? '#efe8da' : col, 1.06), sw: 0.25, top: true });
  }
  faces.sort((a, b) => a.z - b.z || b.d - a.d);
  let s = ''; for (const f of faces) s += `<path d="M${f.pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L')}Z" fill="${f.fill}" stroke="${INK}" stroke-opacity="0.45" stroke-width="${f.sw}"/>`;
  return s;
}

const CW = 1280, CH = 640;
function card(c, r, x, y) {
  const PW = 430, AW = 470, K = 1.9, KA = 1.72; let s = `<g transform="translate(${x} ${y})">`;
  s += `<rect width="${CW}" height="${CH}" rx="6" fill="${CARD}" stroke="${RULE}"/>`;
  s += `<text x="24" y="44" ${SERIF} font-size="30" font-weight="600" fill="${c.banned ? '#9a3b2b' : INK}">${c.letter}  ${esc(c.name)}</text><text x="26" y="68" ${FONT} font-size="14" fill="${MUTE}">${esc(c.sub)}</text>`;
  s += `<text x="24" y="100" ${FONT} font-size="11" letter-spacing="1.2" fill="${MUTE}">${c.hill ? 'ROOF PLAN; ONE STEP OF HOMES DASHED' : 'TYPICAL HOME FLOOR'}</text><text x="${24 + PW + 10}" y="100" ${FONT} font-size="11" letter-spacing="1.2" fill="${MUTE}">MASSING FROM THE SOUTH-EAST, ONE SCALE FOR ALL</text>`;
  s += `<clipPath id="cp-${c.id}"><rect x="20" y="108" width="${PW}" height="${CH - 128}"/></clipPath><g clip-path="url(#cp-${c.id})">${planSvg(c, 20 + PW / 2, 108 + (CH - 128) / 2, K, { w: PW, h: CH - 128 })}</g>`;
  s += axoSvg(c, 24 + PW + 10 + AW / 2, CH - 44, KA, AW);
  // a 1.75 m figure would be invisible; give a height tick instead
  s += `<text x="${24 + PW + 10}" y="${CH - 18}" ${FONT} font-size="11" fill="${MUTE}">${r.levels} levels, ${r0(r.height)} m; ${c.hill ? 'club rooms fill the band behind the homes' : 'ochre bands are club floors, grey is the podium'}</text>`;
  const X = 24 + PW + 10 + AW + 14, rows = [
    ['Homes a floor', `${r.perFloor} × ${r.homeFloors} floors`],
    ['Outside wall per home', `${r0(r.facade)} m (least ${r0(r.facadeMin)})`],
    ['…with 18 m clear in front', `${r0(r.clear)} m`],
    ['Floor within 6 m / 8 m of a window wall', `${pct(r.w6)} / ${pct(r.w8)}`],
    ['Compass sides per home', `${r1(r.orient)} (least ${r.orientMin})`],
    ['2 h of sun, 21 Dec / equinox', `${pct(r.sunSol)} / ${pct(r.sunEq)}`],
    ['Mean hours of sun, 21 Dec', `${r1(r.sunSolAvg)} h (least ${r1(r.sunSolMin)})`],
    ['Open horizon from a home', `${r0(r.arc)}° (least ${r0(r.arcMin)}°)`],
    ['Hub, stairs, decks per home', `${r0(r.circ)} m²`],
    ['Door to lift / stair / 2nd stair', `${r0(r.dLift)} / ${r0(r.dS1)} / ${r0(r.dS2)} m`],
    ['Stairs apart (need ⅓ diagonal)', `${r1(r.sep)} of ${r1(r.need)} m ${r.passBox ? '✓' : '✗'}`],
    ['Slenderness, height ÷ least width', `${r1(r.slender)}`],
    ['Terrace wind index', `${(r.wind).toFixed(2)}`],
    ['Home shapes; arcs needed', `${r.shapes}; ${c.arcs ? 'yes' : 'no'}`],
    ['Symbol test', r.symbols.typical.banned || r.symbols.roof.banned ? 'BANNED' : Object.values(r.symbols).some((q) => q.flags.length) ? 'flagged' : 'clear'],
  ];
  rows.forEach(([a, b], i) => { const yy = 122 + i * 33; s += `<text x="${X}" y="${yy}" ${FONT} font-size="11.5" fill="${MUTE}">${esc(a)}</text><text x="${X}" y="${yy + 16}" ${FONT} font-size="15" font-weight="600" fill="${/✗|BANNED/.test(b) ? '#9a3b2b' : INK}">${esc(b)}</text>`; });
  return s + '</g>';
}
function svgDoc(w, h, body) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${PAPER}"/>${body}</svg>`; }

const files = [];
CANDS.forEach((c, i) => { const svg = svgDoc(CW + 40, CH + 40, card(c, RES[i], 20, 20)); writeFileSync(join(out, `massing-${c.id}.svg`), svg); files.push(`massing-${c.id}`); });
{ // the contact sheet: title, nine cells (eight cards and a key)
  const cols = 3, G = 24, HEAD = 120, W = cols * CW + (cols + 1) * G, rowsN = Math.ceil((CANDS.length + 1) / cols), H = HEAD + rowsN * (CH + G) + 10;
  let s = `<text x="${G}" y="62" ${SERIF} font-size="44" font-weight="600" fill="${INK}">A tower for 120 young people: seven forms and the one they replace</text>`;
  s += `<text x="${G}" y="96" ${FONT} font-size="17" fill="${MUTE}">120 homes of 418 m², one person each. Every plan is north-up with its own 20 m bar; all eight massings are drawn at one scale. Latitude 40.7° N. Numbers from tests/audit/massing.mjs.</text>`;
  CANDS.forEach((c, i) => { s += card(c, RES[i], G + (i % cols) * (CW + G), HEAD + Math.floor(i / cols) * (CH + G)); });
  const kx = G + (CANDS.length % cols) * (CW + G), ky = HEAD + Math.floor(CANDS.length / cols) * (CH + G);
  s += `<g transform="translate(${kx} ${ky})"><rect width="${CW}" height="${CH}" rx="6" fill="${CARD}" stroke="${RULE}"/><text x="24" y="44" ${SERIF} font-size="30" font-weight="600" fill="${INK}">Key and method</text>`;
  const key = [[COL.home[0], 'A home, 418 m² enclosed'], [COL.terrace, 'Its terrace or garden roof'], [COL.hub, 'Hub: landing, lifts, robot docks'], [COL.stair, 'Escape stair'], [COL.deck, 'Open deck or bridge'], [COL.club, 'Club floor (sky-garden bridges dashed in plan)'], [COL.podium, 'Podium']];
  key.forEach(([col, t], i) => { s += `<rect x="26" y="${72 + i * 30}" width="26" height="18" fill="${col}" stroke="${INK}" stroke-width="0.6"/><text x="64" y="${86 + i * 30}" ${FONT} font-size="15" fill="${INK}">${esc(t)}</text>`; });
  s += `<circle cx="39" cy="${72 + 7 * 30 + 9}" r="4" fill="${PAPER}" stroke="${INK}"/><text x="64" y="${86 + 7 * 30}" ${FONT} font-size="15" fill="${INK}">Front door</text>`;
  const notes = ['Outside wall: every wall of the home that faces open air, by sampling each wall at 0.5 m.', '18 m clear: the part of it with no other wall of the building within 18 m straight ahead.', 'Within 6 m / 8 m: share of the floor that near to an outside wall (0.6 m grid).', 'Sun: 15-minute steps; a home counts when 3 m of its wall is in direct sun, the sun more than', '  5° up and 10° off the wall; shade from the building itself only. Lowest, middle and top home floors.', 'Open horizon: compass directions clear for 300 m from some wall of the home, in 5° steps.', 'Stairs apart: straight line between stair doors against a third of the plate’s bounding-box', '  diagonal, the toolkit’s stair-separation rule.', 'Wind index: (mean terrace height ÷ 10 m)^0.22 × 1.0 for a prow, 0.85–0.9 for a balcony band,', '  0.7 for a garden with a wall at its back, 0.6 in the lee of an arc.', 'Symbol test: the silhouette against itself turned 180°, 120°, 90° and 60°, and against its best', '  mirror image. Four-fold, no mirror axis, four arms: banned.'];
  notes.forEach((t, i) => { s += `<text x="470" y="${86 + i * 24}" ${FONT} font-size="14" fill="${t.startsWith('  ') ? MUTE : INK}">${esc(t)}</text>`; });
  s += `</g>`;
  writeFileSync(join(out, 'massing-sheet.svg'), svgDoc(W, H, s)); files.push('massing-sheet');
}
{ // the symbol sheet: black figures, typical plan and roof plan (and the club ring where it differs), with the test's numbers
  const items = []; CANDS.forEach((c, i) => { const sil = silhouettes(c); for (const [k, p] of Object.entries(sil)) if (k !== 'podium') items.push({ label: `${c.letter} ${c.name}`, kind: k, polys: p, t: RES[i].symbols[k] }); });
  for (const [k, p] of Object.entries(CONTROLS)) items.push({ label: 'test figure', kind: k, polys: p, t: CTRL[k] });
  const cols = 6, cw = 300, ch = 330, G = 16, HEAD = 100, W = cols * cw + (cols + 1) * G, H = HEAD + Math.ceil(items.length / cols) * (ch + G) + 6;
  let s = `<text x="${G}" y="52" ${SERIF} font-size="34" font-weight="600" fill="${INK}">Symbol check: every plan as a black figure</text><text x="${G}" y="80" ${FONT} font-size="15" fill="${MUTE}">Each figure fills its box (not to a common scale). r2, r3, r4, r6: overlap with itself turned 180°, 120°, 90°, 60° (1.00 is identical). m: overlap with its best mirror image; under 0.90 the figure has a handedness.</text>`;
  items.forEach((it, i) => {
    const x = G + (i % cols) * (cw + G), y = HEAD + Math.floor(i / cols) * (ch + G), bb = bbox(it.polys), k = Math.min(236 / bb.w, 216 / bb.h), mx = (bb.x0 + bb.x1) / 2, my = (bb.y0 + bb.y1) / 2, T = ([px, py]) => [x + cw / 2 + (px - mx) * k, y + 124 - (py - my) * k];
    const bad = it.t.banned, warn = it.t.flags.length && !bad;
    s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="5" fill="#fff" stroke="${bad ? '#9a3b2b' : RULE}" stroke-width="${bad ? 2.5 : 1}"/>`;
    for (const p of it.polys) s += `<path d="${path(p, T)}" fill="#111" stroke="#111" stroke-width="0.6"/>`;
    s += `<text x="${x + 12}" y="${y + 262}" ${FONT} font-size="15" font-weight="600" fill="${INK}">${esc(it.label)}: ${esc(it.kind === 'typical' ? 'home floor' : it.kind === 'roof' ? 'roof plan' : it.kind === 'club' ? 'club floor' : it.kind)}</text>`;
    s += `<text x="${x + 12}" y="${y + 284}" ${FONT} font-size="12.5" fill="${MUTE}">r2 ${it.t.rot[2].toFixed(2)}  r3 ${it.t.rot[3].toFixed(2)}  r4 ${it.t.rot[4].toFixed(2)}  r6 ${it.t.rot[6].toFixed(2)}  m ${it.t.mirror.toFixed(2)}  arms ${it.t.arms}</text>`;
    s += `<text x="${x + 12}" y="${y + 310}" ${FONT} font-size="15" font-weight="700" fill="${bad ? '#9a3b2b' : warn ? '#a0660a' : '#3d6b35'}">${bad ? 'BANNED: four arms hooked one way' : warn ? 'FLAG: ' + esc(it.t.flags.join('; ')) : 'clear: has a mirror axis'}</text>`;
  });
  writeFileSync(join(out, 'massing-symbols.svg'), svgDoc(W, H, s)); files.push('massing-symbols');
}

if (ARGS.includes('--brief')) {
  const id = ARGS[ARGS.indexOf('--brief') + 1] || 'crescent', c = CANDS.find((q) => q.id === id), f = c.floor(c.stack.indexOf('home'));
  const P = (p) => p.map(([x, y]) => `[${r1(x)}, ${r1(y)}]`).join(' ');
  console.log(`\n${c.name}: typical home floor, metres, x east, y NORTH, origin as drawn`);
  for (const h of f.homes) console.log(` home ${h.id}: ${P(h.poly)}  area ${r1(area(h.poly))}\n   terrace: ${P(h.terrace[0])}  area ${r1(area(h.terrace[0]))}\n   door: ${P([h.door])}`);
  for (const e of f.enclosed) console.log(` ${e.kind}: ${P(e.poly)}  area ${r1(area(e.poly))}`);
  for (const o of f.open) console.log(` open ${o.kind}: ${P(o.poly)}`);
  console.log(' nodes:', Object.entries(f.nodes).filter(([k]) => !k.includes('_')).map(([k, v]) => `${k} ${P([v])}`).join('; '));
  console.log(' podium:', c.podium.map(P).join(' | '));
}

if (ARGS.includes('--png')) {
  const { createRequire } = await import('node:module'); const { spawn, execSync } = await import('node:child_process');
  const require = createRequire(import.meta.url); let pw; for (const p of ['playwright', join(root, 'tests', 'vendor', 'node_modules', 'playwright')]) { try { pw = require(p); break; } catch {} }
  if (!pw) pw = require(join(execSync('npm root -g').toString().trim(), 'playwright'));
  const PORT = Number(process.env.PORT || 8181); let server = null;
  const probe = async () => (await fetch(`http://localhost:${PORT}/tests/out/massing-sheet.svg`)).ok;
  try { await probe(); } catch { server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' }); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 100)); try { if (await probe()) break; } catch {} } }
  const browser = await pw.chromium.launch();
  for (const name of files) { const page = await browser.newPage({ deviceScaleFactor: 1 }); await page.goto(`http://localhost:${PORT}/tests/out/${name}.svg`); const box = await page.evaluate(() => { const s = document.documentElement; return { w: s.width.baseVal.value, h: s.height.baseVal.value }; }); await page.setViewportSize({ width: Math.ceil(box.w), height: Math.ceil(box.h) }); await page.screenshot({ path: join(out, `${name}.png`) }); await page.close(); console.log('wrote', `tests/out/${name}.png`); }
  await browser.close(); if (server) server.kill();
}
