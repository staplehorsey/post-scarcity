// plangen stage 4: the cutaway. An axonometric of the whole building with one floor lifted out of the stack and
// drawn with its rooms, walls cut at 1.2 m and furniture as boxes. A pure function that returns an SVG string
// (2.5D, painter's algorithm), so it can be made in a worker and dropped into the page or onto the map.
import { resolveBuilding } from '../homes/schema.js';
import { cutWall } from '../homes/analysis.js';
import { centroid } from '../homes/geom.js';

const TONE = {
  living: '#f3e3c4', dining: '#f1ddbb', kitchen: '#efd6b0', bedroom: '#e7dfef', guest: '#e3dcec', study: '#dfe7e2', studio: '#e2e6d6', workshop: '#dcdccc', playroom: '#f6dcd0',
  bath: '#cfe2ea', wc: '#cfe2ea', laundry: '#d6e2e6', utility: '#dcdfe0', entry: '#e9e1d0', hall: '#ece5d6', storage: '#d9d4c8', dressing: '#ddd6cc', pantry: '#ddd8c6', nook: '#e6e0cf', wintergarden: '#cfe3c6',
  terrace: '#d8cfae', balcony: '#d8cfae', garden: '#c5dcb9', roofgarden: '#c2dab6', skypark: '#c2dab6', court: '#c5dcb9', pv: '#b9c3d4',
  corridor: '#e6dfcf', gallery: '#ddd6bf', landing: '#e6dfcf', lobby: '#e9dfc6', stair: '#b9b3a6', lift: '#a9a398', riser: '#c4beb1', store: '#d3cec2', robotdepot: '#d3cec2', bikestore: '#d3cec2', plant: '#c9c4b8', toilets: '#cfe2ea',
  atrium: 'none', void: 'none',
};
const COMMONS_TONE = '#f0d2bf';
const tone = (type, cat) => TONE[type] ?? (cat === 'commons' ? COMMONS_TONE : cat === 'shared-outdoor' ? '#c2dab6' : cat === 'overhead' ? '#d3cec2' : '#e9e2d2');
const HEIGHT = (it) => {
  const k = it.kind;
  if (it.lib.free) return 0;
  if (/^bed\.|^cot|lounger/.test(k)) return 0.5;
  if (/wardrobe|shelves|bookshelf|cupboard|fridge|locker|toolwall|coats|mailboxes/.test(k)) return 1.15;
  if (/sofa|armchair|rocker|beanbag|bench|bootbench|windowseat|toybox|den/.test(k)) return 0.6;
  if (/table|desk|counter|island|sink|hob|workbench|basin|washer|dryer|range|bar\.|reception|piano|drawingtable/.test(k)) return 0.8;
  if (/bath|shower|wc|hottub|pool/.test(k)) return 0.45;
  if (/plant|planter|hedge|herbbed|tree|growbed/.test(k)) return 0.7;
  return 0.6;
};
const shade = (hex, k) => {
  if (!hex || hex === 'none') return hex;
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1)}`;
};

/**
 * renderCutaway(building, { floor: id, level, turn: 0..3 (quarter turns), width, selected: unit id, gap })
 * -> { svg, levels }. The floor `floor` is lifted `gap` metres above the stack below it; the floors above it float higher
 * still, drawn as ghost slabs. Homes carry data-unit so the page can make them clickable.
 */
export function renderCutaway(b, opts = {}) {
  const model = resolveBuilding(b);
  const turn = ((opts.turn ?? 0) % 4 + 4) % 4;
  const bb = model.bbox, cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
  const rot = ([x, y]) => { let dx = x - cx, dy = y - cy; for (let i = 0; i < turn; i++) [dx, dy] = [-dy, dx]; return [dx, dy]; };
  const C = Math.cos(Math.PI / 6), S = Math.sin(Math.PI / 6);
  const P = (p, z) => { const [x, y] = rot(p); return [(x - y) * C, (x + y) * S - z]; };
  const depth = (p) => { const [x, y] = rot(p); return x + y; };
  const levels = model.levels;
  const byLevel = opts.level != null ? model.floors.find((f) => f.levelList.includes(opts.level)) : null;
  const cutFloor = byLevel || model.floors.find((f) => f.id === opts.floor) || model.floors.find((f) => f.units.length) || model.floors[0];
  const cutLevel = opts.level != null && cutFloor.levelList.includes(opts.level) ? opts.level : cutFloor.levelList[Math.floor(cutFloor.levelList.length / 2)];
  const cut = levels.find((l) => l.level === cutLevel) || levels[0];
  // walls cut at 1.2 m; a double-height floor (the tall venues) is cut twice as high, so it reads as the tall room it is
  const gap = opts.gap ?? 7, wallH = cut.floor.height > 6 ? 2.6 : 1.25;
  // the floors above float clear of the lifted floor: by the depth the plate takes on the drawing, plus a little
  const span = (Math.max(bb.w, bb.h) * 2) * S * 0.95 + 5;
  const zOf = (l) => l.z + (l.level > cut.level ? gap + span : l.level === cut.level ? gap : 0);
  const out = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const pts = (list) => list.map((q) => { if (q[0] < x0) x0 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[0] > x1) x1 = q[0]; if (q[1] > y1) y1 = q[1]; return `${q[0].toFixed(1)},${q[1].toFixed(1)}`; }).join(' ');
  const poly = (list, attrs) => `<polygon points="${pts(list)}" ${attrs}/>`;
  /** The side faces of a prism that face the viewer (edges whose outward normal looks toward +depth). */
  const sides = (shape, zb, zt, fill, stroke = 'none', sw = 0.6) => {
    let s = '';
    const n = shape.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = rot(shape[i]), c = rot(shape[(i + 1) % n]); area += a[0] * c[1] - c[0] * a[1]; }
    const sgn = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = shape[i], c = shape[(i + 1) % n];
      const ra = rot(a), rc = rot(c);
      const nx = (rc[1] - ra[1]) * sgn, ny = -(rc[0] - ra[0]) * sgn; // outward normal (rotated frame)
      if (nx + ny <= 1e-9) continue;
      const k = nx > ny ? 0.82 : 0.68;
      s += poly([P(a, zb), P(c, zb), P(c, zt), P(a, zt)], `fill="${shade(fill, k)}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"`);
    }
    return s;
  };
  const slab = (plates, zb, zt, fill, op = 1, extra = '') => {
    let s = `<g opacity="${op}" ${extra}>`;
    for (const pl of plates) s += sides(pl, zb, zt, fill, 'rgba(43,42,40,.35)', 0.5);
    for (const pl of plates) s += poly(pl.map((q) => P(q, zt)), `fill="${fill}" stroke="rgba(43,42,40,.55)" stroke-width="0.7" stroke-linejoin="round"`);
    return `${s}</g>`;
  };
  // shared floors: the ground floor, the club floors, and (darker) a double-height floor for the tall venues
const kindFill = (fl) => (fl.roof ? '#c9dcbc' : fl.units.length ? '#efe7d6' : fl.levelList.includes(0) ? '#e6cdb6' : fl.height > 6 ? '#d7ae8f' : '#ecd9c4');

  // ---- the stack below the cut
  for (const l of levels) if (l.level < cut.level) out.push(slab(l.floor.plate, zOf(l), zOf(l) + l.floor.height - 0.25, kindFill(l.floor), 1, `data-level="${l.level}"`));

  // ---- the cut floor, in detail
  {
    const fl = cut.floor, z = zOf(cut);
    let g = `<g class="cut" data-level="${cut.level}">`;
    // a thin slab with the plate's edge
    for (const pl of fl.plate) g += sides(pl, z - 0.4, z, '#d9d0bc', 'rgba(43,42,40,.5)', 0.6);
    for (const pl of fl.plate) g += poly(pl.map((q) => P(q, z)), 'fill="#f6f1e7" stroke="rgba(43,42,40,.6)" stroke-width="0.8"');
    // floors of every space and room
    for (const s of fl.spaces) { const f = tone(s.type, s.cat); if (f === 'none') { for (const p of s.parts) g += poly(p.map((q) => P(q, z)), 'fill="rgba(43,42,40,.16)" stroke="rgba(43,42,40,.4)" stroke-width="0.5" stroke-dasharray="3 2"'); continue; } for (const p of s.parts) g += poly(p.map((q) => P(q, z)), `fill="${f}" stroke="rgba(43,42,40,.18)" stroke-width="0.4"`); }
    for (const c of fl.cores) g += poly(c.poly.map((q) => P(q, z)), `fill="${tone(c.kind)}" stroke="rgba(43,42,40,.3)" stroke-width="0.4"`);
    for (const p of fl.units) {
      g += `<g class="home${opts.selected === p.base.id ? ' is-on' : ''}" data-unit="${p.base.id}"><title>${p.label}: ${p.base.name}</title>`;
      for (const r of p.unit.rooms) g += poly(r.poly.map((q) => P(q, z)), `fill="${tone(r.type, r.cat)}" stroke="rgba(43,42,40,.15)" stroke-width="0.35"`);
      if (opts.selected === p.base.id) g += poly(p.outline.map((q) => P(q, z + 0.02)), 'fill="rgba(191,91,58,.16)" stroke="#bf5b3a" stroke-width="1.6" stroke-linejoin="round"');
      g += '</g>';
    }
    // everything that stands up: wall pieces, furniture boxes, cores; sorted back to front
    const things = [];
    const addWall = (w, gaps, home) => {
      for (const pc of cutWall(w, gaps)) {
        const ext = w.type === 'ext';
        if (w.type === 'open' || w.type === 'line') continue;
        const h = w.type === 'rail' ? 0.55 : ext ? wallH + 0.15 : wallH;
        things.push({ d: (depth(pc.a) + depth(pc.b)) / 2, kind: 'wall', a: pc.a, b: pc.b, h, fill: w.type === 'rail' ? '#a09c91' : ext ? '#4b4843' : '#7b766d', home });
      }
    };
    const winGaps = (list) => list.map((w) => ({ p1: w.p1, p2: w.p2 }));
    for (const w of fl.walls) addWall(w, [...fl.doors, ...winGaps(fl.windows)], null);
    for (const p of fl.units) for (const w of p.unit.walls) addWall(w, [...p.unit.doors, ...winGaps(p.unit.windows)], p.base.id);
    const addFurn = (it) => { const h = HEIGHT(it); const green = it.lib.plant; things.push({ d: depth(centroid(it.poly)) + 0.01, kind: h ? 'box' : 'flat', poly: it.poly, h, fill: green ? '#8fb786' : /bed/.test(it.kind) ? '#fbf8f0' : /bath|wc|basin|shower|sink/.test(it.kind) ? '#f4f8f9' : /sofa|armchair/.test(it.kind) ? '#d9b9a0' : '#e9dcc2', round: it.lib.round }); };
    for (const it of fl.furniture) addFurn(it);
    for (const p of fl.units) for (const it of p.unit.furniture) addFurn(it);
    for (const c of fl.cores) things.push({ d: depth(centroid(c.poly)), kind: 'box', poly: c.poly, h: c.kind === 'riser' ? wallH : wallH + 0.5, fill: tone(c.kind), core: c.kind });
    things.sort((p, q) => p.d - q.d);
    for (const t of things) {
      if (t.kind === 'wall') {
        // a wall is drawn as its face (toward the viewer or away) plus a top line
        const face = [P(t.a, z), P(t.b, z), P(t.b, z + t.h), P(t.a, z + t.h)];
        const ra = rot(t.a), rb = rot(t.b);
        const k = Math.abs(rb[0] - ra[0]) > Math.abs(rb[1] - ra[1]) ? 0.92 : 0.72;
        g += poly(face, `fill="${shade(t.fill, k)}" stroke="${shade(t.fill, 0.7)}" stroke-width="0.6" stroke-linejoin="round"`);
        g += `<polyline points="${pts([P(t.a, z + t.h), P(t.b, z + t.h)])}" fill="none" stroke="#f6f1e7" stroke-width="${t.h > 1 ? 1.4 : 0.8}" style="vector-effect:non-scaling-stroke" opacity=".55"/>`;
      } else if (t.kind === 'flat') {
        g += poly(t.poly.map((q) => P(q, z + 0.02)), 'fill="rgba(191,91,58,.12)" stroke="rgba(43,42,40,.2)" stroke-width="0.3"');
      } else {
        g += sides(t.poly, z, z + t.h, t.fill, 'rgba(43,42,40,.35)', 0.35);
        g += poly(t.poly.map((q) => P(q, z + t.h)), `fill="${t.fill}" stroke="rgba(43,42,40,.45)" stroke-width="0.4" stroke-linejoin="round"`);
      }
    }
    out.push(`${g}</g>`);
  }
  // ---- the floors above, as ghosts
  for (const l of levels) if (l.level > cut.level) out.push(slab(l.floor.plate, zOf(l), zOf(l) + l.floor.height - 0.25, kindFill(l.floor), 0.62, `data-level="${l.level}"`));

  const pad = 6, W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad;
  const width = opts.width || 900;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="cutaway" viewBox="${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" width="${width}" height="${Math.round((width * H) / W)}" role="img" aria-label="Cutaway of ${b.name}: level ${cut.level} lifted out, showing rooms and furniture"><style>.cutaway polygon{vector-effect:non-scaling-stroke}.cutaway .home{cursor:pointer}.cutaway .home:hover polygon{filter:brightness(1.06)}</style>${out.join('')}</svg>`;
  return { svg, level: cut.level, floor: cut.floor.id, levels: levels.map((l) => ({ level: l.level, floor: l.floor.id, name: l.floor.name })) };
}
