// Reference Homes: the symbol check. A plan is also a figure seen from the air and on every wayfinding sign, so the validator
// tests each floor's silhouette for the one figure that must never be built (four arms hooked in one rotational sense, the
// reason the Pinwheel was rejected) and flags the others a person should look at.
// Ported from the massing study's automated test (tests/audit/massing.mjs, symbolTest; docs/homes/massing-study.md, "Symbol check").
//
//   symbolTest(polys, holes)  -> { rot: {2,3,4,5,6}, mirror, arms, chiral, banned, hooked3, flags }
//   floorSilhouette(fl)       -> { polys, holes } of a resolved floor: its plate, less voids and open courts cut into it
//
// The silhouette is rasterised on a 160 x 160 grid about its centroid and compared (intersection over union) with itself turned
// by 180, 120, 90, 72 and 60 degrees and with its best mirror image (180 axes tried, one per degree). Arms are the connected
// pieces left outside 0.62 of the outer radius.
//   BANNED   four-fold rotation (IoU >= 0.9 at 90 degrees) AND no mirror axis (best mirror IoU < 0.9) AND four or more arms
//   flagged  a three-armed hooked figure (three-fold, no mirror axis, three or more arms: a triskelion); a six-fold whirl; an S or Z figure

export const SYMBOL = { grid: 160, symmetric: 0.9, armRadius: 0.62, armMinCells: 12 };

const inPoly = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

function raster(polys, holes) {
  const N = SYMBOL.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const boxes = (list) => list.map((p) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return { p, a, b, c, d }; });
  const P = boxes(polys), Hh = boxes(holes);
  const hit = (list, x, y) => { for (const q of list) if (x >= q.a && x <= q.c && y >= q.b && y <= q.d && inPoly(q.p, x, y)) return true; return false; };
  const inside = (x, y) => hit(P, x, y) && !hit(Hh, x, y);
  // centroid of the figure, sampled
  const g = Math.max(x1 - x0, y1 - y0) / 240;
  let A = 0, cx = 0, cy = 0;
  if (g > 0) for (let x = x0; x <= x1; x += g) for (let y = y0; y <= y1; y += g) if (inside(x, y)) { A++; cx += x; cy += y; }
  if (!A) return null;
  cx /= A; cy /= A;
  let R = 0;
  for (const p of polys) for (const [x, y] of p) R = Math.max(R, Math.hypot(x - cx, y - cy));
  const s = (2 * R * 1.02) / N, G = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (inside(cx + (i + 0.5 - N / 2) * s, cy + (j + 0.5 - N / 2) * s)) G[i * N + j] = 1;
  return { N, G, s, R, cx, cy };
}

/**
 * Test a silhouette. polys: the solid polygons (their union is the figure); holes: polygons cut out of it.
 * Returns { rot: { 2, 3, 4, 5, 6 } (IoU with itself turned by 360/n), mirror (best IoU over 180 axes), arms, chiral, banned, hooked3, flags: [text] }.
 */
const _cache = new Map();
export function symbolTest(polys, holes = []) {
  // the same outline is tested once: floors of a building share plates, and so do the copies of a building the tests make
  const key = JSON.stringify([polys, holes]);
  if (_cache.has(key)) return _cache.get(key);
  const res = symbolTestRaw(polys, holes);
  if (_cache.size > 400) _cache.clear();
  _cache.set(key, res);
  return res;
}
function symbolTestRaw(polys, holes) {
  const ras = raster(polys, holes);
  if (!ras) return { rot: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, mirror: 1, arms: 0, chiral: false, banned: false, hooked3: false, flags: [] };
  const { N, G, s, R } = ras;
  // the cells of the figure, once: every comparison walks these and the cells they map to
  const xs = new Float64Array(N), on = [];
  for (let i = 0; i < N; i++) xs[i] = (i + 0.5 - N / 2) * s;
  let area = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (G[i * N + j]) { on.push(i, j); area++; }
  // IoU of the figure with its image under the linear map (a b; c d) about the centre. The map is an isometry, so the image has the
  // same area: union = 2 area - intersection. (No allocation in here: it runs 185 times over every cell of the figure.)
  const half = N / 2, inv = 1 / s, nOn = on.length;
  const iou = (a, b, c, d) => {
    let inter = 0;
    for (let k = 0; k < nOn; k += 2) {
      const x = xs[on[k]], y = xs[on[k + 1]];
      const i = Math.floor((a * x + b * y) * inv + half), j = Math.floor((c * x + d * y) * inv + half);
      if (i >= 0 && j >= 0 && i < N && j < N && G[i * N + j]) inter++;
    }
    return inter / (2 * area - inter);
  };
  const rotN = (n) => { const t = (2 * Math.PI) / n, c = Math.cos(t), sn = Math.sin(t); return iou(c, -sn, sn, c); };
  let mirror = 0;
  for (let k = 0; k < 180; k += 1) { const t = (k * Math.PI) / 180, c = Math.cos(2 * t), sn = Math.sin(2 * t); const v = iou(c, sn, sn, -c); if (v > mirror) mirror = v; }
  // arms: connected pieces outside 0.62 R
  const seen = new Uint8Array(N * N), lim = SYMBOL.armRadius * R;
  let arms = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const k = i * N + j;
    if (!G[k] || seen[k] || Math.hypot(xs[i], xs[j]) < lim) continue;
    let size = 0;
    const Q = [i, j]; seen[k] = 1;
    while (Q.length) {
      const b = Q.pop(), a = Q.pop(); size++;
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = a + da, v = b + db;
        if (u < 0 || v < 0 || u >= N || v >= N) continue;
        const kk = u * N + v;
        if (!G[kk] || seen[kk] || Math.hypot(xs[u], xs[v]) < lim) continue;
        seen[kk] = 1; Q.push(u, v);
      }
    }
    if (size > SYMBOL.armMinCells) arms++;
  }
  const rot = { 2: rotN(2), 3: rotN(3), 4: rotN(4), 5: rotN(5), 6: rotN(6) };
  const SYM = SYMBOL.symmetric, chiral = mirror < SYM;
  const banned = rot[4] >= SYM && chiral && arms >= 4;
  const hooked3 = !banned && rot[3] >= SYM && rot[6] < SYM && chiral && arms >= 3;
  const flags = [];
  if (banned) flags.push('four arms hooked in one rotational sense');
  else {
    if (hooked3) flags.push('a three-armed hooked figure (a triskelion)');
    if (rot[6] >= SYM && chiral && arms >= 6) flags.push('a six-fold whirl');
    if (rot[2] >= SYM && rot[4] < SYM && rot[6] < SYM && chiral && arms >= 2) flags.push('an S or Z figure');
  }
  return { rot, mirror, arms, chiral, banned, hooked3, flags };
}

/** The outline a floor makes from the air: its plate polygons, less voids (not atria inside the building's skin count the same) and open-air courts cut into it. */
export function floorSilhouette(fl) {
  const holes = fl.roof ? [] : fl.spaces.filter((s) => s.cat === 'void').flatMap((s) => s.parts);
  return { polys: fl.plate, holes };
}
