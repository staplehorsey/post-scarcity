// Reference Homes: 2D geometry helpers. Metres. x east (right), y south (down), like SVG.
// A polygon is an array of [x, y] points, not closed (the last point joins the first).

export const TOL = 0.01; // 1 cm

export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function signedArea(p) {
  let a = 0;
  for (let i = 0, n = p.length; i < n; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
export const polyArea = (p) => Math.abs(signedArea(p));

export function perimeter(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) s += dist(p[i], p[(i + 1) % p.length]);
  return s;
}

export function centroid(p) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = p.length; i < n; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n];
    const k = x1 * y2 - x2 * y1;
    a += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k;
  }
  if (Math.abs(a) < 1e-12) return [p[0][0], p[0][1]];
  return [cx / (3 * a), cy / (3 * a)];
}

export function bbox(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function bboxOfMany(polys) {
  return bbox(polys.flat());
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Distance from point p to segment ab. */
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function onBoundary(pt, poly, tol = TOL) {
  for (let i = 0; i < poly.length; i++) if (segDist(pt, poly[i], poly[(i + 1) % poly.length]) <= tol) return true;
  return false;
}

/** Point in polygon. Points on the boundary (within tol) count as inside unless strict. */
export function pointInPoly(pt, poly, { strict = false, tol = TOL } = {}) {
  if (onBoundary(pt, poly, tol)) return !strict;
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Point in polygon by ray casting alone: no boundary handling, for rasterising cell centres quickly. */
export function fastIn(pt, poly) {
  let inside = false;
  const x = pt[0], y = pt[1];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i][1], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((poly[j][0] - poly[i][0]) * (y - yi)) / (yj - yi) + poly[i][0]) inside = !inside;
  }
  return inside;
}

export const isRectPoly = (p) => {
  if (p.length !== 4) return false;
  const b = bbox(p);
  return p.every(([x, y]) => (Math.abs(x - b.x0) < 1e-6 || Math.abs(x - b.x1) < 1e-6) && (Math.abs(y - b.y0) < 1e-6 || Math.abs(y - b.y1) < 1e-6));
};

// ---------------------------------------------------------------- triangulation and overlap

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function inTri(p, a, b, c) {
  const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p);
  const neg = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12;
  const pos = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
  return !(neg && pos);
}

/** Ear-clipping triangulation of a simple polygon. Returns triangles (arrays of 3 points), positively oriented. */
export function triangulate(poly) {
  let p = poly.slice();
  if (signedArea(p) < 0) p.reverse();
  // drop repeated points
  p = p.filter((q, i) => dist(q, p[(i + 1) % p.length]) > 1e-9);
  const tris = [];
  let guard = p.length * p.length + 10;
  while (p.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
      const cr = cross(a, b, c);
      if (cr < -1e-12) continue; // reflex
      if (Math.abs(cr) <= 1e-12) { p.splice(i, 1); clipped = true; break; } // collinear point
      let ear = true;
      for (let k = 0; k < p.length; k++) {
        const q = p[k];
        if (q === a || q === b || q === c) continue;
        if (dist(q, a) < 1e-9 || dist(q, b) < 1e-9 || dist(q, c) < 1e-9) continue;
        if (inTri(q, a, b, c)) { ear = false; break; }
      }
      if (!ear) continue;
      tris.push([a, b, c]);
      p.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (p.length === 3 && Math.abs(cross(p[0], p[1], p[2])) > 1e-12) tris.push([p[0], p[1], p[2]]);
  return tris;
}

/** Sutherland-Hodgman: clip subject polygon by a convex, positively oriented clip polygon. */
function clipConvex(subject, clip) {
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length];
      const sp = cross(a, b, p), sq = cross(a, b, q);
      if (sp >= 0) out.push(p);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
        const t = sp / (sp - sq);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
  }
  return out;
}

/** Area shared by two simple polygons (any shape, concave allowed). */
export function overlapArea(A, B) {
  const ba = bbox(A), bb = bbox(B);
  if (ba.x1 <= bb.x0 || bb.x1 <= ba.x0 || ba.y1 <= bb.y0 || bb.y1 <= ba.y0) return 0;
  const ta = triangulate(A), tb = triangulate(B);
  let s = 0;
  for (const t1 of ta) for (const t2 of tb) {
    const c = clipConvex(t1, t2);
    if (c.length >= 3) s += polyArea(c);
  }
  return s;
}

/** True when the interiors overlap by more than a sliver (a strip `tol` wide along the shorter outline). */
export function polysOverlap(A, B, tol = TOL) {
  const a = overlapArea(A, B);
  return a > tol * Math.min(perimeter(A), perimeter(B)) / 2 + 1e-6;
}

/** True when `inner` lies inside `outer` (within tol). */
export function polyInside(inner, outer, tol = TOL) {
  const out = polyArea(inner) - overlapArea(inner, outer);
  return out <= tol * perimeter(inner) / 2 + 1e-6;
}

/** Area of `inner` that falls outside all of `outers`. */
export function areaOutside(inner, outers) {
  let inside = 0;
  for (const o of outers) inside += overlapArea(inner, o);
  return Math.max(0, polyArea(inner) - inside);
}

// ---------------------------------------------------------------- edges

export function edges(poly) {
  return poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
}

/**
 * Collinear overlapping stretches of the outlines of A and B: walls they share.
 * gap: how far apart two parallel edges may be and still count as one wall (0 for exactly coincident).
 * Returns [{a, b, len}] with a and b on A's edge.
 */
export function sharedEdges(A, B, gap = TOL, minLen = 0.05) {
  const out = [];
  for (const [a1, a2] of edges(A)) {
    const la = dist(a1, a2);
    if (la < 1e-9) continue;
    const ux = (a2[0] - a1[0]) / la, uy = (a2[1] - a1[1]) / la;
    for (const [b1, b2] of edges(B)) {
      const lb = dist(b1, b2);
      if (lb < 1e-9) continue;
      // parallel?
      const cr = ux * (b2[1] - b1[1]) - uy * (b2[0] - b1[0]);
      if (Math.abs(cr) > 1e-6 * lb) continue;
      // perpendicular offset of b1 from line a
      const off = Math.abs((b1[0] - a1[0]) * uy - (b1[1] - a1[1]) * ux);
      if (off > gap + 1e-9) continue;
      const t1 = (b1[0] - a1[0]) * ux + (b1[1] - a1[1]) * uy;
      const t2 = (b2[0] - a1[0]) * ux + (b2[1] - a1[1]) * uy;
      const lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(la, Math.max(t1, t2));
      if (hi - lo >= minLen) out.push({ a: [a1[0] + ux * lo, a1[1] + uy * lo], b: [a1[0] + ux * hi, a1[1] + uy * hi], len: hi - lo });
    }
  }
  return out;
}

/** Outward unit normal of edge a->b of polygon poly. */
export function outwardNormal(poly, a, b) {
  const l = dist(a, b) || 1;
  let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (pointInPoly([m[0] + nx * 0.02, m[1] + ny * 0.02], poly, { strict: true, tol: 1e-6 })) { nx = -nx; ny = -ny; }
  return [nx, ny];
}

// ---------------------------------------------------------------- transforms
// A transform is [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f (the SVG matrix order).

export const IDENT = [1, 0, 0, 1, 0, 0];
export const applyT = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const applyTv = (m, [x, y]) => [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
export const polyT = (m, poly) => poly.map((p) => applyT(m, p));
/** compose(m2, m1): apply m1 first, then m2. */
export const compose = (m2, m1) => [
  m2[0] * m1[0] + m2[2] * m1[1], m2[1] * m1[0] + m2[3] * m1[1],
  m2[0] * m1[2] + m2[2] * m1[3], m2[1] * m1[2] + m2[3] * m1[3],
  m2[0] * m1[4] + m2[2] * m1[5] + m2[4], m2[1] * m1[4] + m2[3] * m1[5] + m2[5],
];
export const translateT = (dx, dy) => [1, 0, 0, 1, dx, dy];
export function rotateT(deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.round(Math.cos(r) * 1e12) / 1e12, s = Math.round(Math.sin(r) * 1e12) / 1e12;
  return [c, s, -s, c, 0, 0]; // clockwise on screen (y down)
}
export const mirrorXT = () => [-1, 0, 0, 1, 0, 0]; // flips left-right
export const mirrorYT = () => [1, 0, 0, -1, 0, 0]; // flips top-bottom
export const detT = (m) => m[0] * m[3] - m[1] * m[2];

/**
 * Placement transform: mirror in the local frame, rotate clockwise, then move so the
 * bounding box of `outline` lands with its top-left corner at `at`.
 */
export function placementT(outline, { at = [0, 0], rot = 0, mirror = null } = {}) {
  let m = IDENT;
  if (mirror === 'x' || mirror === 'xy') m = compose(mirrorXT(), m);
  if (mirror === 'y' || mirror === 'xy') m = compose(mirrorYT(), m);
  if (rot) m = compose(rotateT(rot), m);
  const b = bbox(polyT(m, outline));
  return compose(translateT(at[0] - b.x0, at[1] - b.y0), m);
}

export const round = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k) / k; };
export const SQFT = 10.7639;
