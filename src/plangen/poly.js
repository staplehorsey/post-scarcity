// plangen: small 2D geometry kit on top of the homes toolkit's geom.js. Pure functions, no DOM.
// Conventions as in src/homes/geom.js: metres, x east, y south, polygons are arrays of [x, y], not closed.
// Loops are normalised so signedArea > 0; then for an edge a -> b the INWARD normal is (-dy, dx).
import { signedArea, polyArea, dist, bbox, pointInPoly, fastIn } from '../homes/geom.js';

export { signedArea, polyArea, dist, bbox, pointInPoly, fastIn };

/** Deterministic PRNG (mulberry32) from an integer seed. */
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Hash a string or number list to a 32-bit seed (FNV-1a). */
export function hashSeed(...parts) {
  let h = 0x811c9dc5;
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/** Drop repeated and collinear points; orient so signedArea has the wanted sign. */
export function cleanLoop(poly, positive = true, tol = 1e-6) {
  let p = poly.filter((q, i) => dist(q, poly[(i + 1) % poly.length]) > 1e-6);
  let changed = true;
  while (changed && p.length > 3) {
    changed = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
      const u = unit(sub(b, a)), v = unit(sub(c, b));
      if (Math.abs(cross(u, v)) < tol * 1000 && dot(u, v) > 0) { p.splice(i, 1); changed = true; break; }
    }
  }
  if ((signedArea(p) > 0) !== positive) p = p.slice().reverse();
  return p.map((q) => [q[0], q[1]]);
}

/** Intersection of lines p + s d and q + t e, or null when parallel. */
export function lineX(p, d, q, e) {
  const den = cross(d, e);
  if (Math.abs(den) < 1e-9) return null;
  const s = cross(sub(q, p), e) / den;
  return [p[0] + d[0] * s, p[1] + d[1] * s];
}

/** Proper intersection of segments ab and cd (touching end points do not count). */
export function segX(a, b, c, d, eps = 1e-7) {
  const d1 = cross(sub(b, a), sub(c, a)), d2 = cross(sub(b, a), sub(d, a));
  const d3 = cross(sub(d, c), sub(a, c)), d4 = cross(sub(d, c), sub(b, c));
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps));
}

export function isSimple(poly) {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
    if (segX(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return false;
  }
  return true;
}

export function segDistPt(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Smallest distance between two edges of one loop that do not share a vertex (a cheap width measure). */
export function minWidth(poly) {
  const n = poly.length;
  let m = Infinity;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (j === i || (j + 1) % n === i || j === (i + 1) % n) continue;
    m = Math.min(m, segDistPt(poly[i], poly[j], poly[(j + 1) % n]));
  }
  return m;
}

/** Distance from a point to the boundary of a loop. */
export function distToLoop(p, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) m = Math.min(m, segDistPt(p, poly[i], poly[(i + 1) % poly.length]));
  return m;
}

/** Is the polygon a rectangle (four right angles, any rotation)? Returns { o, ex, ey, a, b } or null. */
export function asRect(poly) {
  if (poly.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const u = unit(sub(poly[(i + 1) % 4], poly[i])), v = unit(sub(poly[(i + 2) % 4], poly[(i + 1) % 4]));
    if (Math.abs(dot(u, v)) > 1e-4) return null;
  }
  // start at the corner that makes ex the long side
  let k = dist(poly[0], poly[1]) >= dist(poly[1], poly[2]) ? 0 : 1;
  const o = poly[k], p1 = poly[(k + 1) % 4], p3 = poly[(k + 3) % 4];
  return { o, ex: unit(sub(p1, o)), ey: unit(sub(p3, o)), a: dist(o, p1), b: dist(o, p3) };
}

/** A rectangle in a local frame { o, ex, ey } as a world polygon. */
export const frameRect = (fr, x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([px, py]) => [fr.o[0] + fr.ex[0] * px + fr.ey[0] * py, fr.o[1] + fr.ex[1] * px + fr.ey[1] * py]);
export const toFrame = (fr, p) => { const d = sub(p, fr.o); return [dot(d, fr.ex), dot(d, fr.ey)]; };
export const fromFrame = (fr, p) => [fr.o[0] + fr.ex[0] * p[0] + fr.ey[0] * p[1], fr.o[1] + fr.ex[1] * p[0] + fr.ey[1] * p[1]];
/** The SVG-order matrix [a, b, c, d, e, f] of a frame (local -> world). */
export const frameMatrix = (fr) => [fr.ex[0], fr.ex[1], fr.ey[0], fr.ey[1], fr.o[0], fr.o[1]];

/**
 * The largest rectangle, aligned with frame `fr`, that fits inside `poly`. Sampled on a grid of `step` metres
 * (largest rectangle in a histogram, row by row), then shrunk by `inset`. Returns { x, y, w, h } in frame coordinates.
 */
export function largestRect(poly, fr, step = 0.15, inset = 0) {
  const loc = poly.map((p) => toFrame(fr, p));
  const b = bbox(loc);
  // a rectangle already square to the frame is its own answer
  if (loc.length === 4 && loc.every(([x, y]) => (Math.abs(x - b.x0) < 1e-6 || Math.abs(x - b.x1) < 1e-6) && (Math.abs(y - b.y0) < 1e-6 || Math.abs(y - b.y1) < 1e-6))) {
    return { x: b.x0 + inset, y: b.y0 + inset, w: Math.max(0, b.w - 2 * inset), h: Math.max(0, b.h - 2 * inset) };
  }
  const nx = Math.max(1, Math.floor(b.w / step + 1e-6)), ny = Math.max(1, Math.floor(b.h / step + 1e-6));
  const sx = b.w / nx, sy = b.h / ny;
  const h = new Int32Array(nx);
  let best = { area: 0, x: b.x0, y: b.y0, w: 0, h: 0 };
  // the inside intervals of a horizontal scan line
  const n = loc.length;
  const spans = (y) => {
    const xs = [];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = loc[i][1], yj = loc[j][1];
      if ((yi > y) !== (yj > y)) xs.push(loc[i][0] + ((y - yi) / (yj - yi)) * (loc[j][0] - loc[i][0]));
    }
    return xs.sort((p, q) => p - q);
  };
  const row = new Uint8Array(nx), tmp = new Uint8Array(nx);
  const mark = (xs, out) => {
    out.fill(0);
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.ceil((xs[q] - b.x0) / sx - 1e-9), i1 = Math.floor((xs[q + 1] - b.x0) / sx + 1e-9);
      for (let i = Math.max(0, i0); i < Math.min(nx, i1); i++) out[i] = 1;
    }
  };
  const stack = [];
  for (let j = 0; j < ny; j++) {
    // a cell counts when it lies inside on the scan lines through its top and its bottom
    const y0 = b.y0 + j * sy;
    mark(spans(y0 + 0.01), row); mark(spans(y0 + sy - 0.01), tmp);
    for (let i = 0; i < nx; i++) h[i] = row[i] && tmp[i] ? h[i] + 1 : 0;
    stack.length = 0;
    for (let i = 0; i <= nx; i++) {
      const cur = i < nx ? h[i] : 0;
      let start = i;
      while (stack.length && stack[stack.length - 1][1] > cur) {
        const [si, sh] = stack.pop();
        const area = sh * (i - si) * sx * sy;
        // prefer squarer rectangles a little, so a room's furniture rectangle is not a sliver
        const w = (i - si) * sx, hh = sh * sy, score = area * (0.85 + 0.15 * Math.min(w, hh) / Math.max(w, hh));
        if (score > best.area) best = { area: score, x: b.x0 + si * sx, y: b.y0 + (j - sh + 1) * sy, w, h: hh };
        start = si;
      }
      if (cur > 0) stack.push([start, cur]);
    }
  }
  return { x: best.x + inset, y: best.y + inset, w: Math.max(0, best.w - 2 * inset), h: Math.max(0, best.h - 2 * inset) };
}

/** Split an annulus (outer loop, one hole) into two simple polygons along two bridges. Both loops any orientation. */
export function annulusSplit(outer0, hole0) {
  const outer = cleanLoop(outer0, true), hole = cleanLoop(hole0, true);
  const no = outer.length, nh = hole.length;
  // bridge 1: the closest outer/hole vertex pair; bridge 2: the closest pair among vertices far from bridge 1
  let b1 = null;
  for (let i = 0; i < no; i++) for (let j = 0; j < nh; j++) { const d = dist(outer[i], hole[j]); if (!b1 || d < b1.d) b1 = { i, j, d }; }
  let b2 = null;
  const visible = (i, j) => {
    const a = outer[i], c = hole[j];
    for (let k = 0; k < no; k++) if (segX(a, c, outer[k], outer[(k + 1) % no])) return false;
    for (let k = 0; k < nh; k++) if (segX(a, c, hole[k], hole[(k + 1) % nh])) return false;
    return true;
  };
  for (let i = 0; i < no; i++) for (let j = 0; j < nh; j++) {
    if (i === b1.i || j === b1.j || !visible(i, j)) continue;
    if (segX(outer[i], hole[j], outer[b1.i], hole[b1.j])) continue;
    const far = dist(outer[i], outer[b1.i]) + dist(hole[j], hole[b1.j]);
    const score = far - 2 * dist(outer[i], hole[j]);
    if (!b2 || score > b2.score) b2 = { i, j, score };
  }
  if (!b2) return null;
  const walk = (loop, from, to) => { const out = []; for (let k = from; ; k = (k + 1) % loop.length) { out.push(loop[k]); if (k === to) break; } return out; };
  // outer runs forward from b1 to b2, the hole runs backward from b2 to b1 (both loops have the same orientation)
  const back = (loop, from, to) => { const out = []; for (let k = from; ; k = (k + loop.length - 1) % loop.length) { out.push(loop[k]); if (k === to) break; } return out; };
  const A = [...walk(outer, b1.i, b2.i), ...back(hole, b2.j, b1.j)];
  const B = [...walk(outer, b2.i, b1.i), ...back(hole, b1.j, b2.j)];
  if (!isSimple(A) || !isSimple(B)) return null;
  return [A, B];
}

export const round3 = (v) => Math.round(v * 1000) / 1000;
export const roundPoly = (p) => p.map(([x, y]) => [round3(x), round3(y)]);
