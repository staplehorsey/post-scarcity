// plangen: a library of building footprints (floor plate outlines) for the gallery and the quality harness,
// and footprints rebuilt from the city map's building records. Each returns { id, name, outer, holes, tiers? }.
// `size` scales the shape; `w` is the wing width for shapes made of wings. Metres, y down.
import { rng } from './poly.js';

const R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const rot = (pts, deg, c = [0, 0]) => { const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a); return pts.map(([x, y]) => [c[0] + (x - c[0]) * ca - (y - c[1]) * sa, c[1] + (x - c[0]) * sa + (y - c[1]) * ca]); };
const regular = (n, r, phase = 0) => Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a)]; });

export const SHAPES = {
  square: { name: 'Square tower (the city plate)', make: ({ size = 48.2 }) => ({ outer: R(0, 0, size, size) }) },
  slab: { name: 'Slab', make: ({ size = 72, w = 26.4 }) => ({ outer: R(0, 0, size, w) }) },
  thin: { name: 'Thin slab (single-loaded)', make: ({ size = 84, w = 17.4 }) => ({ outer: R(0, 0, size, w) }) },
  L: { name: 'L block', make: ({ size = 66, w = 27 }) => ({ outer: [[0, 0], [size, 0], [size, w], [w, w], [w, size * 0.85], [0, size * 0.85]] }) },
  T: { name: 'T block', make: ({ size = 84, w = 27 }) => ({ outer: [[0, 0], [size, 0], [size, w], [(size + w) / 2, w], [(size + w) / 2, w + size * 0.5], [(size - w) / 2, w + size * 0.5], [(size - w) / 2, w], [0, w]] }) },
  U: { name: 'U block', make: ({ size = 84, w = 27 }) => ({ outer: [[0, 0], [w, 0], [w, size * 0.55], [size - w, size * 0.55], [size - w, 0], [size, 0], [size, size * 0.55 + w], [0, size * 0.55 + w]] }) },
  Y: {
    name: 'Y / tri-lobe',
    make: ({ size = 44, w = 27 }) => {
      // three wings of width w and length `size` at 120 degrees round a hub
      const pts = [];
      const h = w / 2, q = h / Math.tan(Math.PI / 3); // where neighbouring wings' sides meet
      for (let k = 0; k < 3; k++) {
        const a = -90 + 120 * k;
        pts.push(...rot([[q, -h], [size, -h], [size, h], [q, h]], a).slice(0, 4));
      }
      // each wing contributes: inner corner (shared with the previous wing), tip corner, tip corner; drop duplicate inner corners
      const out = [];
      for (let k = 0; k < 3; k++) { out.push(pts[k * 4 + 1], pts[k * 4 + 2], pts[k * 4 + 3]); }
      return { outer: out };
    },
  },
  trefoil: { name: 'Trefoil (three short wings)', make: ({ size = 38, w = 27.6 }) => SHAPES.Y.make({ size, w }) },
  fan: {
    name: 'Sun fan (a wide quarter ring)',
    make: ({ size = 78, w = 27, sweep = 96, n = 6 }) => SHAPES.crescent.make({ size, w, sweep, n }),
  },
  honeycomb: { name: 'Honeycomb block (a six-sided street block with a court)', make: ({ size = 46, w = 17.4 }) => { const o = regular(6, size, 0), k = (size - w / Math.cos(Math.PI / 6)) / size; return { outer: o, holes: [o.map(([x, y]) => [x * k, y * k])] }; } },
  crescent: {
    name: 'Crescent',
    make: ({ size = 70, w = 27, sweep = 150, n = 9 }) => {
      const ro = size, ri = size - w, pts = [];
      for (let i = 0; i <= n; i++) { const a = ((-90 - sweep / 2 + (sweep * i) / n) * Math.PI) / 180; pts.push([ro * Math.cos(a), ro * Math.sin(a)]); }
      for (let i = n; i >= 0; i--) { const a = ((-90 - sweep / 2 + (sweep * i) / n) * Math.PI) / 180; pts.push([ri * Math.cos(a), ri * Math.sin(a)]); }
      return { outer: pts };
    },
  },
  ring: { name: 'Courtyard ring', make: ({ size = 78, w = 17.4 }) => ({ outer: R(0, 0, size, size), holes: [R(w, w, size - 2 * w, size - 2 * w)] }) },
  hexagon: { name: 'Hexagon', make: ({ size = 30 }) => ({ outer: regular(6, size, Math.PI / 6) }) },
  round: { name: 'Round tower (16 sides)', make: ({ size = 27.6 }) => ({ outer: regular(16, size, Math.PI / 16) }) },
  octagon: { name: 'Octagon', make: ({ size = 29 }) => ({ outer: regular(8, size, Math.PI / 8) }) },
  trapezoid: { name: 'Trapezoid', make: ({ size = 60 }) => ({ outer: [[6, 0], [size - 4, 0], [size + 6, size * 0.72], [0, size * 0.72]] }) },
  wedge: { name: 'Wedge (flatiron)', make: ({ size = 80 }) => ({ outer: [[0, 0], [size, size * 0.18], [size, size * 0.58], [0, size * 0.62]] }) },
  terrace: {
    name: 'Stepped terrace tower',
    make: ({ size = 48.2, steps = 3, setback = 3.6 }) => {
      // the indoor plate stays the same on every level; each tier below the top adds a deck `setback` deeper on the
      // south and west sides, so the building steps back as it rises and each step is a planted terrace
      const tiers = [];
      for (let k = steps - 1; k >= 0; k--) tiers.push({ deck: k * setback });
      return { outer: R(0, 0, size, size), tiers };
    },
  },
  blob: {
    name: 'Irregular blob',
    make: ({ size = 34, seed = 7, n = 9 }) => {
      const r = rng(seed * 7919 + 13);
      const ph = r() * 6.28;
      return { outer: Array.from({ length: n }, (_, i) => { const a = ph + (i / n) * 2 * Math.PI + (r() - 0.5) * 0.25; const rr = size * (0.78 + 0.44 * r()); return [rr * Math.cos(a), rr * 0.9 * Math.sin(a)]; }) };
    },
  },
  cityRect: { name: 'City: tower plate, rotated', make: ({ size = 48.2, w = 48.2, angle = 17 }) => ({ outer: rot(R(-size / 2, -w / 2, size, w), angle) }) },
  cityWing: { name: 'City: court block with a wing', make: ({ size = 70, w = 27, wing = 34, angle = -11 }) => ({ outer: rot([[0, 0], [size, 0], [size, w], [w, w], [w, w + wing], [0, w + wing]], angle) }) },
  cityRound: { name: 'City: round tower', make: ({ size = 27.2 }) => ({ outer: regular(24, size, 0.13) }) },
};

export const SHAPE_IDS = Object.keys(SHAPES);
/** The default `size` of each shape (metres; what 100% means in the gallery and the harness). */
export const BASE_SIZE = { square: 48.2, slab: 72, thin: 84, L: 66, T: 84, U: 84, Y: 44, crescent: 70, trefoil: 38, fan: 78, honeycomb: 46, ring: 78, hexagon: 30, round: 27.6, octagon: 29, trapezoid: 60, wedge: 80, terrace: 48.2, blob: 34, cityRect: 48.2, cityWing: 70, cityRound: 27.2 };

/** Build a footprint by id. opts: size, w, seed and shape-specific options. */
export function makeFootprint(id, opts = {}) {
  const S = SHAPES[id];
  if (!S) throw new Error(`plangen: unknown footprint "${id}"`);
  const o = {};
  for (const [k, v] of Object.entries(opts)) if (v != null) o[k] = v;
  const fp = S.make(o);
  // move to positive coordinates with a small margin so drawings start near the origin
  let x0 = Infinity, y0 = Infinity;
  for (const p of [fp.outer, ...(fp.holes || [])].flat()) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; }
  const sh = (poly) => poly.map(([x, y]) => [Math.round((x - x0) * 1000) / 1000, Math.round((y - y0) * 1000) / 1000]);
  return { id, name: S.name, outer: sh(fp.outer), holes: (fp.holes || []).map(sh), tiers: fp.tiers || null };
}

/**
 * The footprint of a building as the city map draws it (src/render.js keeps, per building: half sizes hu x hv, a turn
 * `angle`, a form 0..3 and an optional wing). This rebuilds that outline in metres about the building's centre.
 * rec: { form: 0 terraced | 1 podium tower | 2 court block | 3 round, hu, hv, angle (radians), wing: { hu, hv, du, dv } | null }
 */
export function footprintFromCity(rec) {
  const deg = ((rec.angle || 0) * 180) / Math.PI;
  if (rec.form === 3) return makeFootprint('cityRound', { size: rec.hu });
  if (rec.wing) {
    // main bar plus a wing at one end: an L
    const W = 2 * rec.hu, H = 2 * rec.hv, ww = 2 * rec.wing.hu, wh = 2 * rec.wing.hv;
    const outer = rot([[0, 0], [W, 0], [W, H], [ww, H], [ww, H + wh], [0, H + wh]], deg);
    return shiftTo({ id: 'city', name: 'City building with a wing', outer, holes: [] });
  }
  const outer = rot(R(-rec.hu, -rec.hv, 2 * rec.hu, 2 * rec.hv), deg);
  const fp = shiftTo({ id: 'city', name: 'City building', outer, holes: [] });
  if (rec.form === 0) fp.tiers = [{ deck: 7.2 }, { deck: 3.6 }, { deck: 0 }];
  return fp;
}
function shiftTo(fp) {
  let x0 = Infinity, y0 = Infinity;
  for (const p of fp.outer) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; }
  fp.outer = fp.outer.map(([x, y]) => [Math.round((x - x0) * 1000) / 1000, Math.round((y - y0) * 1000) / 1000]);
  fp.tiers = fp.tiers || null;
  return fp;
}
