// Reference Homes: line drawings for the furniture library. Each function draws in a local frame
// of w x d metres with the back (wall side, headboard) along the top edge, and returns SVG markup.
// Classes: fu (outline + paper fill), fl (line only), fs (soft tone), fd (dashed), pl/pl2 (planting), wa (water), ac (accent).
import { FURNITURE } from './schema.js';

export const n = (v) => (Math.round(v * 1000) / 1000).toString();
const R = (x, y, w, h, r = 0, c = 'fu') => `<rect class="${c}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ''}/>`;
const L = (x1, y1, x2, y2, c = 'fl') => `<line class="${c}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
const C = (cx, cy, r, c = 'fu') => `<circle class="${c}" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`;
const E = (cx, cy, rx, ry, c = 'fu') => `<ellipse class="${c}" cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"/>`;
const P = (d, c = 'fl') => `<path class="${c}" d="${d}"/>`;
const rep = (k, fn) => Array.from({ length: Math.max(0, k) }, (_, i) => fn(i, { length: k }));
const G = (t, s) => `<g transform="${t}">${s}</g>`;

/** Small deterministic random generator so planting looks the same on every render. */
export function rng(seed) {
  let s = (Math.abs(Math.round(seed * 1000)) % 2147483646) + 1;
  return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
}

/** A soft closed blob around (cx, cy). */
export function blob(cx, cy, r, rnd, irr = 0.22, k = 9) {
  const pts = [];
  const a0 = rnd() * Math.PI * 2;
  for (let i = 0; i < k; i++) {
    const a = a0 + (i / k) * Math.PI * 2, rr = r * (1 - irr + rnd() * irr * 2);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  let d = '';
  for (let i = 0; i < k; i++) {
    const p0 = pts[(i + k - 1) % k], p1 = pts[i], p2 = pts[(i + 1) % k], p3 = pts[(i + 2) % k];
    if (!i) d += `M${n(p1[0])} ${n(p1[1])}`;
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d + 'Z';
}

/** A planting clump: a few overlapping soft blobs with a hint of leaf structure. */
export function clump(cx, cy, r, rnd, dense = 3) {
  let s = P(blob(cx, cy, r, rnd, 0.2, 10), 'pl');
  for (let i = 0; i < dense; i++) {
    const a = rnd() * 6.283, q = r * (0.25 + rnd() * 0.35), rr = r * (0.3 + rnd() * 0.3);
    s += P(blob(cx + Math.cos(a) * q, cy + Math.sin(a) * q, rr, rnd, 0.25, 7), 'pl2');
  }
  return s;
}

/** A tree in plan: canopy, inner canopy, a few branch strokes and the trunk. */
export function tree(cx, cy, r, rnd) {
  let s = P(blob(cx, cy, r, rnd, 0.16, 13), 'pl tree');
  s += P(blob(cx + (rnd() - 0.5) * r * 0.3, cy + (rnd() - 0.5) * r * 0.3, r * 0.62, rnd, 0.22, 9), 'pl2');
  const k = 5 + Math.floor(rnd() * 3);
  let d = '';
  for (let i = 0; i < k; i++) { const a = (i / k) * 6.283 + rnd() * 0.5, l = r * (0.45 + rnd() * 0.35); d += `M${n(cx)} ${n(cy)}L${n(cx + Math.cos(a) * l)} ${n(cy + Math.sin(a) * l)}`; }
  return s + P(d, 'pll') + C(cx, cy, Math.max(0.05, r * 0.07), 'pld');
}

const chair = (cx, cy, deg = 0, s = 0.42) => G(`translate(${n(cx)} ${n(cy)}) rotate(${deg})`, R(-s / 2, -s / 2, s, s, 0.08) + L(-s / 2 + 0.03, -s / 2 + 0.07, s / 2 - 0.03, -s / 2 + 0.07));
const setting = (cx, cy) => C(cx, cy, 0.115, 'fl') + C(cx, cy, 0.07, 'fl') + C(cx + 0.17, cy - 0.12, 0.035, 'fl');
const pillow = (x, y, w, h) => R(x, y, w, h, 0.09);

function bed(w, d, pillows) {
  let s = R(0, 0, w, d, 0.04) + R(0, 0, w, 0.07, 0, 'fs');
  const pw = pillows === 1 ? Math.min(0.6, w - 0.2) : (w - 0.3) / 2;
  if (pillows === 1) s += pillow((w - pw) / 2, 0.14, pw, 0.36);
  else s += pillow(0.1, 0.14, pw, 0.36) + pillow(w - 0.1 - pw, 0.14, pw, 0.36);
  // turned-down duvet
  s += L(0, 0.62, w, 0.62) + P(`M0 ${n(0.62)}L${n(w * 0.34)} ${n(0.62)}L0 ${n(0.62 + w * 0.2)}`, 'fl') + L(0.04, d - 0.05, w - 0.04, d - 0.05);
  return s;
}

function tableSet(w, d, { ends = false, seats = null } = {}) {
  const tw = w - 0.1, td = d - 1.0, tx = 0.05, ty = 0.5;
  // chairs along each long side: one per 0.6 m, or the number the piece is named for (a table for four has two a side)
  const k = seats || Math.max(1, Math.floor(tw / 0.6));
  let s = '';
  for (let i = 0; i < k; i++) {
    const cx = tx + ((i + 0.5) / k) * tw;
    s += chair(cx, ty - 0.2, 0) + chair(cx, ty + td + 0.2, 180);
  }
  s += R(tx, ty, tw, td, 0.03);
  for (let i = 0; i < k; i++) { const cx = tx + ((i + 0.5) / k) * tw; s += setting(cx, ty + 0.2) + setting(cx, ty + td - 0.2); }
  if (tw > 1.5) s += E(tx + tw / 2, ty + td / 2, 0.16, 0.1, 'fl') + C(tx + tw / 2 - 0.5, ty + td / 2, 0.05, 'fl');
  void ends;
  return s;
}

function sofa(w, d, seats) {
  let s = R(0, 0, w, d, 0.1) + R(0.06, 0.06, w - 0.12, 0.2, 0.08, 'fl');
  s += R(0, 0.1, 0.16, d - 0.1, 0.07, 'fl') + R(w - 0.16, 0.1, 0.16, d - 0.1, 0.07, 'fl');
  const sw = (w - 0.32) / seats;
  for (let i = 0; i < seats; i++) s += R(0.16 + i * sw + 0.02, 0.28, sw - 0.04, d - 0.34, 0.08, 'fl');
  return s;
}

const counter = (w, d) => R(0, 0, w, d) + L(0, d - 0.04, w, d - 0.04);

const DRAW = {
  'bed.single': (w, d) => bed(w, d, 1), 'bed.double': (w, d) => bed(w, d, 2), 'bed.queen': (w, d) => bed(w, d, 2), 'bed.king': (w, d) => bed(w, d, 2),
  'bed.cot': (w, d) => R(0, 0, w, d, 0.05) + R(0.06, 0.06, w - 0.12, d - 0.12, 0.04, 'fl') + pillow(0.14, 0.12, w - 0.28, 0.22),
  cot: (w, d) => DRAW['bed.cot'](w, d),
  'bed.bunk': (w, d) => bed(w, d, 1) + L(0, d * 0.5, w, d * 0.5, 'fd') + R(w - 0.12, d - 0.5, 0.12, 0.5, 0, 'fl'),
  bedside: (w, d) => R(0, 0, w, d, 0.03) + C(w / 2, d / 2, 0.1, 'fl'),
  'sofa.2': (w, d) => sofa(w, d, 2), 'sofa.3': (w, d) => sofa(w, d, 3),
  'sofa.corner': (w, d) => P(`M0.1 0H${n(w - 0.1)}Q${n(w)} 0 ${n(w)} 0.1V${n(d - 0.1)}Q${n(w)} ${n(d)} ${n(w - 0.1)} ${n(d)}H${n(w - 0.95)}V0.95H0.1Q0 0.95 0 0.85V0.1Q0 0 0.1 0Z`, 'fu')
    + P(`M0.08 0.26H${n(w - 0.26)}V${n(d - 0.08)}`, 'fl') + L(w * 0.36, 0.26, w * 0.36, 0.95) + L(w - 0.95, 0.95, w - 0.26, 0.95) + L(w - 0.95, 0.26, w - 0.95, 0.95),
  armchair: (w, d) => R(0, 0, w, d, 0.12) + R(0.14, 0.2, w - 0.28, d - 0.26, 0.08, 'fl') + R(0.05, 0.05, w - 0.1, 0.16, 0.07, 'fl'),
  rocker: (w, d) => R(0.05, 0.1, w - 0.1, d - 0.25, 0.1) + R(0.05, 0.1, w - 0.1, 0.14, 0.06, 'fl') + P(`M0 0Q${n(-0.04)} ${n(d / 2)} 0 ${n(d)}M${n(w)} 0Q${n(w + 0.04)} ${n(d / 2)} ${n(w)} ${n(d)}`, 'fl'),
  chair: (w, d) => chair(w / 2, d / 2, 0, Math.min(w, d)),
  stool: (w, d) => C(w / 2, d / 2, Math.min(w, d) / 2),
  bench: (w, d) => R(0, 0, w, d, 0.04) + L(0.06, d / 2, w - 0.06, d / 2),
  'bench.park': (w, d) => R(0, 0.12, w, d - 0.12, 0.03) + R(0, 0, w, 0.12, 0.03, 'fs') + L(0.05, 0.3, w - 0.05, 0.3) + L(0.05, 0.44, w - 0.05, 0.44),
  windowseat: (w, d) => R(0, 0, w, d, 0.04) + R(0.06, 0.06, 0.4, d - 0.12, 0.08, 'fl') + R(w - 0.46, 0.06, 0.4, d - 0.12, 0.08, 'fl'),
  lounger: (w, d) => R(0, 0, w, d, 0.1) + L(0, d * 0.34, w, d * 0.34) + pillow(0.1, 0.08, w - 0.2, 0.26),
  beanbag: (w, d, it, rnd) => P(blob(w / 2, d / 2, w / 2, rnd, 0.1, 8), 'fu') + P(blob(w / 2, d / 2, w / 5, rnd, 0.2, 6), 'fl'),
  'table.dining4': tableSet, 'table.dining6': tableSet, 'table.dining8': tableSet, 'table.dining10': tableSet, 'table.long': tableSet, 'table.rest4': (w, d) => tableSet(w, d, { seats: 2 }),
  'table.rest2': (w, d) => chair(w / 2, 0.24, 0) + chair(w / 2, d - 0.24, 180) + R(0.03, 0.45, w - 0.06, d - 0.9, 0.02) + setting(w / 2 - 0.05, 0.62) + setting(w / 2 - 0.05, d - 0.62),
  'table.cafe': (w, d) => chair(w / 2, 0.24, 0) + chair(w / 2, d - 0.24, 180) + C(w / 2, d / 2, 0.32) + C(w / 2 - 0.1, d / 2 - 0.1, 0.05, 'fl') + C(w / 2 + 0.1, d / 2 + 0.08, 0.05, 'fl'),
  'table.round': (w, d) => {
    const cx = w / 2, cy = d / 2, r = Math.min(w, d) / 2 - 0.45;
    let s = '';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; s += chair(cx + Math.sin(a) * (r + 0.2), cy - Math.cos(a) * (r + 0.2), (a * 180) / Math.PI); }
    s += C(cx, cy, r);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; s += C(cx + Math.sin(a) * (r - 0.2), cy - Math.cos(a) * (r - 0.2), 0.105, 'fl'); }
    return s + C(cx, cy, 0.09, 'fl');
  },
  'table.coffee': (w, d) => R(0, 0, w, d, 0.05) + R(w * 0.15, d * 0.25, 0.28, 0.2, 0, 'fl') + C(w * 0.75, d * 0.5, 0.07, 'fl'),
  'table.side': (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 5, 'fl'),
  desk: (w, d) => R(0, 0, w, 0.7, 0.02) + chair(w / 2, 0.98, 180) + R(w / 2 - 0.22, 0.2, 0.44, 0.3, 0.02, 'fl') + C(0.2, 0.2, 0.1, 'fl') + R(w - 0.42, 0.14, 0.26, 0.36, 0, 'fl'),
  'desk.homework': (w, d) => R(0, 0, w, 0.6, 0.02) + chair(w / 2, 0.88, 180) + R(w / 2 - 0.15, 0.15, 0.3, 0.22, 0, 'fl') + C(w - 0.18, 0.18, 0.08, 'fl'),
  wardrobe: (w, d) => R(0, 0, w, d) + L(0, d / 2, w, d / 2, 'fd') + rep(Math.max(2, Math.round(w / 0.25)), (i, a) => L(((i + 0.5) / a.length) * w - 0.05, d * 0.2, ((i + 0.5) / a.length) * w + 0.05, d * 0.8)).join(''),
  bookshelf: (w, d) => R(0, 0, w, d) + rep(Math.max(3, Math.round(w / 0.11)), (i, a) => L(((i + 0.5) / a.length) * w, i % 5 === 3 ? d * 0.35 : 0.03, ((i + 0.5) / a.length) * w + (i % 7 === 5 ? 0.04 : 0), d - 0.03)).join(''),
  shelves: (w, d) => R(0, 0, w, d) + L(0, 0, w, d) + rep(Math.max(1, Math.round(w / 0.9) - 1), (i, a) => L(((i + 1) / (a.length + 1)) * w, 0, ((i + 1) / (a.length + 1)) * w, d)).join(''),
  cupboard: (w, d) => R(0, 0, w, d) + rep(Math.max(1, Math.round(w / 0.6) - 1), (i, a) => L(((i + 1) / (a.length + 1)) * w, 0, ((i + 1) / (a.length + 1)) * w, d)).join('') + L(0, d - 0.04, w, d - 0.04),
  locker: (w, d) => DRAW.cupboard(w, d),
  bootbench: (w, d) => R(0, 0, w, d, 0.03) + L(0, 0.08, w, 0.08) + Array.from({ length: Math.floor(w / 0.35) }, (_, i) => E(0.2 + i * 0.35, d * 0.6, 0.06, 0.12, 'fl') + E(0.33 + i * 0.35, d * 0.6, 0.06, 0.12, 'fl')).join(''),
  coats: (w, d) => R(0, 0, w, 0.05, 0, 'fs') + Array.from({ length: Math.floor(w / 0.2) }, (_, i) => L(0.1 + i * 0.2, 0.05, 0.1 + i * 0.2 + (i % 2 ? 0.05 : -0.04), d)).join(''),
  bike: (w, d) => C(w / 2, 0.33, 0.31, 'fl') + C(w / 2, d - 0.33, 0.31, 'fl') + L(w / 2, 0.33, w / 2, d - 0.33) + L(w / 2 - 0.24, 0.42, w / 2 + 0.24, 0.42) + R(w / 2 - 0.06, d - 0.75, 0.12, 0.24, 0.05),
  bikerack: (w, d) => Array.from({ length: Math.floor(w / 0.6) }, (_, i) => G(`translate(${n(i * 0.6)} ${i % 2 ? 0.1 : 0})`, DRAW.bike(0.6, 1.8))).join('') + L(0, 0.02, w, 0.02),
  pram: (w, d) => R(0.04, 0.2, w - 0.08, d - 0.3, 0.2) + P(`M0.04 ${n(d * 0.55)}H${n(w - 0.04)}`, 'fl') + L(0.1, 0.2, 0.1, 0) + L(w - 0.1, 0.2, w - 0.1, 0) + L(0.1, 0, w - 0.1, 0),
  toybox: (w, d) => R(0, 0, w, d, 0.04) + C(w * 0.3, d / 2, 0.1, 'fl') + R(w * 0.55, d * 0.3, 0.2, 0.2, 0, 'fl'),
  counter, island: (w, d) => R(0, 0, w, d, 0.02) + L(0.05, 0.05, w - 0.05, 0.05) + C(w * 0.2, d / 2, 0.12, 'fl') + R(w * 0.55, d * 0.3, 0.4, 0.26, 0, 'fl'),
  'island.stools': (w, d) => R(0, 0, w, 1.0, 0.02) + C(w * 0.2, 0.5, 0.12, 'fl') + R(w * 0.55, 0.3, 0.4, 0.26, 0, 'fl') + rep(Math.floor(w / 0.6), (i, a) => C(((i + 0.5) / a.length) * w, 1.27, 0.18)).join(''),
  sink: (w, d) => R(0.08, 0.1, w * 0.5, d - 0.22, 0.05, 'fl') + L(w * 0.62, 0.14, w - 0.08, 0.14) + L(w * 0.62, 0.24, w - 0.08, 0.24) + L(w * 0.62, 0.34, w - 0.08, 0.34) + C(0.08 + w * 0.25, 0.07, 0.03, 'fl') + L(0.08 + w * 0.25, 0.07, 0.08 + w * 0.25, 0.22),
  hob: (w, d) => C(w * 0.3, d * 0.3, 0.09, 'fl') + C(w * 0.7, d * 0.3, 0.07, 'fl') + C(w * 0.3, d * 0.68, 0.07, 'fl') + C(w * 0.7, d * 0.68, 0.09, 'fl'),
  range: (w, d) => R(0, 0, w, d) + [0.2, 0.5, 0.8].map((x) => C(w * x, d * 0.3, 0.09, 'fl') + C(w * x, d * 0.7, 0.09, 'fl')).join(''),
  fridge: (w, d) => R(0, 0, w, d) + L(0, 0, w, d) + L(0, d - 0.05, w, d - 0.05),
  oven: (w, d) => R(0, 0, w, d) + L(0, d, w, 0) + L(0, 0, w, d),
  dishwasher: (w, d) => R(0.04, 0.04, w - 0.08, d - 0.1, 0, 'fd'),
  'kitchen.pass': (w, d) => R(0, 0, w, d) + L(0, d / 2, w, d / 2, 'fd'),
  bath: (w, d) => R(0, 0, w, d, 0.04) + R(0.07, 0.07, w - 0.14, d - 0.14, 0.26, 'fl') + C(w / 2, 0.22, 0.03, 'fl'),
  shower: (w, d) => R(0, 0, w, d) + L(0, 0, w, d) + L(w, 0, 0, d) + C(w / 2, d / 2, 0.05, 'fl'),
  'shower.level': (w, d) => R(0, 0, w, d, 0, 'fd') + C(w / 2, d / 2, 0.06, 'fl') + P(`M0 ${n(d)}L${n(w / 2)} ${n(d / 2)}L${n(w)} ${n(d)}M0 0L${n(w / 2)} ${n(d / 2)}L${n(w)} 0`, 'fd') + C(0.15, 0.15, 0.09, 'fl'),
  wc: (w, d) => R(0, 0, w, 0.18, 0.03) + P(`M${n(0.03)} 0.22H${n(w - 0.03)}V${n(d - w / 2)}A${n(w / 2 - 0.03)} ${n(w / 2 - 0.03)} 0 0 1 ${n(0.03)} ${n(d - w / 2)}Z`, 'fu') + E(w / 2, d * 0.62, w * 0.26, d * 0.2, 'fl'),
  basin: (w, d) => R(0, 0, w, d, 0.05) + E(w / 2, d * 0.55, w * 0.34, d * 0.28, 'fl') + C(w / 2, 0.08, 0.03, 'fl'),
  'basin.double': (w, d) => R(0, 0, w, d, 0.04) + E(w * 0.27, d * 0.55, w * 0.17, d * 0.28, 'fl') + E(w * 0.73, d * 0.55, w * 0.17, d * 0.28, 'fl'),
  washer: (w, d) => R(0, 0, w, d, 0.03) + C(w / 2, d / 2, 0.2, 'fl'), dryer: (w, d) => R(0, 0, w, d, 0.03) + C(w / 2, d / 2, 0.2, 'fl') + C(w / 2, d / 2, 0.1, 'fl'),
  'sink.utility': (w, d) => R(0, 0, w, d) + R(0.07, 0.1, w - 0.14, d - 0.2, 0.04, 'fl'),
  airer: (w, d) => R(0, 0, w, d, 0, 'fd') + Array.from({ length: 5 }, (_, i) => L(0.05, 0.08 + i * (d - 0.16) / 4, w - 0.05, 0.08 + i * (d - 0.16) / 4)).join(''),
  workbench: (w, d) => R(0, 0, w, d) + R(0.1, 0.08, 0.3, 0.2, 0, 'fs') + L(0.6, 0.15, 1.1, 0.25) + C(w - 0.3, d / 2, 0.12, 'fl') + R(w - 0.9, 0.12, 0.34, 0.5, 0, 'fl') + L(0, d - 0.06, w, d - 0.06),
  easel: (w, d) => P(`M${n(w / 2)} 0L0 ${n(d)}M${n(w / 2)} 0L${n(w)} ${n(d)}M${n(w / 2)} 0V${n(d * 0.8)}`, 'fl') + R(0.05, d * 0.42, w - 0.1, 0.07, 0, 'fu'),
  'piano.upright': (w, d) => R(0, 0, w, 0.62) + R(0.06, 0.42, w - 0.12, 0.2, 0, 'fl') + Array.from({ length: Math.floor((w - 0.12) / 0.09) }, (_, i) => L(0.06 + (i + 1) * 0.09, 0.42, 0.06 + (i + 1) * 0.09, 0.62)).join('') + R(w / 2 - 0.35, 0.76, 0.7, 0.3, 0.04),
  'piano.grand': (w, d) => P(`M0 ${n(d - 0.6)}V0.5C0 0.1 0.5 0 0.75 0C1.1 0 1.2 0.5 1.3 0.8C1.4 1.1 ${n(w)} 1.2 ${n(w)} ${n(d - 0.6)}Z`, 'fu') + R(0, d - 0.6, w, 0.22, 0, 'fu') + Array.from({ length: 15 }, (_, i) => L(0.05 + i * (w - 0.1) / 15, d - 0.6, 0.05 + i * (w - 0.1) / 15, d - 0.38)).join('') + R(w / 2 - 0.35, d - 0.3, 0.7, 0.3, 0.04),
  loom: (w, d) => R(0, 0, w, d) + Array.from({ length: 9 }, (_, i) => L(0.1 + i * (w - 0.2) / 8, 0.1, 0.1 + i * (w - 0.2) / 8, d - 0.1)).join('') + L(0, d * 0.6, w, d * 0.6),
  wheel: (w, d) => R(0, 0, w, d, 0.06) + C(w / 2, d / 2, 0.26, 'fl') + C(w / 2, d / 2, 0.08, 'fl'),
  kiln: (w, d) => R(0, 0, w, d) + C(w / 2, d / 2, w * 0.36, 'fl'),
  drawingtable: (w, d) => R(0, 0, w, 0.9) + R(0.15, 0.12, w - 0.5, 0.62, 0, 'fl') + L(0.05, 0.3, w - 0.05, 0.3) + C(w / 2, 1.1, 0.18),
  sewing: (w, d) => R(0, 0, w, 0.6) + R(w * 0.55, 0.12, 0.42, 0.2, 0.03, 'fl') + chair(w / 2, 0.86, 180),
  toolwall: (w, d) => R(0, 0, w, Math.max(d, 0.08), 0, 'fs') + Array.from({ length: Math.floor(w / 0.3) }, (_, i) => L(0.15 + i * 0.3, d, 0.15 + i * 0.3, d + 0.12 + (i % 3) * 0.05)).join(''),
  drums: (w, d) => C(w / 2, d * 0.42, 0.3) + C(w * 0.2, d * 0.3, 0.17) + C(w * 0.8, d * 0.3, 0.17) + C(w * 0.15, d * 0.7, 0.2) + C(w * 0.87, d * 0.72, 0.22, 'fl') + C(w / 2, d * 0.86, 0.15),
  tv: (w, d) => R(0, 0, w, d, 0, 'fs'),
  fireplace: (w, d) => R(0, 0, w, d) + R(w * 0.2, d * 0.2, w * 0.6, d * 0.8, 0, 'fs'),
  stove: (w, d) => R(0, 0, w, d, 0.05) + C(w / 2, d / 2, 0.14, 'ac') + C(w / 2, 0.08, 0.05, 'fl'),
  turn: (w, d) => C(w / 2, d / 2, w / 2, 'turn') + P(`M${n(w / 2 - 0.12)} ${n(d / 2)}H${n(w / 2 + 0.12)}M${n(w / 2)} ${n(d / 2 - 0.12)}V${n(d / 2 + 0.12)}`, 'turn'),
  rug: (w, d) => R(0, 0, w, d, 0, 'rug') + R(0.12, 0.12, w - 0.24, d - 0.24, 0, 'rug'),
  plant: (w, d, it, rnd) => C(w / 2, d / 2, Math.min(w, d) * 0.3, 'fu') + clump(w / 2, d / 2, Math.min(w, d) * 0.5, rnd, 2),
  planter: (w, d, it, rnd) => { let s = R(0, 0, w, d, 0.03); const k = Math.max(1, Math.round(w / (d * 0.95))); for (let i = 0; i < k; i++) s += clump(((i + 0.5) / k) * w + (rnd() - 0.5) * 0.1, d / 2, d * (0.5 + rnd() * 0.18), rnd, 2); return s; },
  hedge: (w, d, it, rnd) => { let s = ''; const k = Math.max(1, Math.round(w / (d * 0.8))); for (let i = 0; i < k; i++) s += clump(((i + 0.5) / k) * w, d / 2, d * 0.62, rnd, 2); return s; },
  herbbed: (w, d, it, rnd) => { let s = R(0, 0, w, d, 0.02) + R(0.07, 0.07, w - 0.14, d - 0.14, 0, 'soil'); const rows = Math.max(2, Math.round(d / 0.45)); for (let j = 0; j < rows; j++) { const y = 0.07 + ((j + 0.5) / rows) * (d - 0.14); const k = Math.max(2, Math.round(w / 0.3)); for (let i = 0; i < k; i++) s += P(blob(0.07 + ((i + 0.5) / k) * (w - 0.14), y, 0.08 + rnd() * 0.07, rnd, 0.3, 6), j % 2 ? 'pl2' : 'pl'); } return s; },
  'herbbed.high': (w, d, it, rnd) => DRAW.herbbed(w, d, it, rnd) + R(-0.03, -0.03, w + 0.06, d + 0.06, 0.03, 'fl'),
  tree: (w, d, it, rnd) => tree(w / 2, d / 2, Math.min(w, d) / 2, rnd), 'tree.small': (w, d, it, rnd) => tree(w / 2, d / 2, Math.min(w, d) / 2, rnd),
  lawn: (w, d) => R(0, 0, w, d, 0.3, 'lawn'),
  greenhouse: (w, d, it, rnd) => R(0, 0, w, d, 0, 'glass') + L(w / 2, 0, w / 2, d) + Array.from({ length: Math.floor(d / 0.8) }, (_, i) => L(0, (i + 1) * 0.8, w, (i + 1) * 0.8)).join('') + clump(w * 0.25, d * 0.3, 0.35, rnd, 2) + clump(w * 0.75, d * 0.65, 0.4, rnd, 2),
  compost: (w, d) => R(0, 0, w, d) + L(w / 2, 0, w / 2, d) + L(0, 0, w / 2, d, 'fl'),
  beehive: (w, d) => R(0, 0, w, d) + R(0.06, 0.06, w - 0.12, d - 0.12, 0, 'fl'),
  raintank: (w, d) => C(w / 2, d / 2, w / 2, 'wa') + C(w / 2, d / 2, w / 2 - 0.12, 'wal') + C(w / 2, d / 2, 0.1, 'fl'),
  pergola: (w, d) => R(0, 0, w, d, 0, 'fd') + Array.from({ length: Math.floor(w / 0.6) + 1 }, (_, i) => L(Math.min(w, i * 0.6), -0.15, Math.min(w, i * 0.6), d + 0.15, 'fd')).join('') + [[0, 0], [w, 0], [0, d], [w, d]].map(([x, y]) => R(x - 0.07, y - 0.07, 0.14, 0.14, 0, 'fs')).join(''),
  pv: (w, d) => R(0, 0, w, d, 0, 'pv') + L(0, d / 2, w, d / 2) + L(w / 2, 0, w / 2, d),
  sandpit: (w, d, it, rnd) => R(0, 0, w, d, 0.3) + R(0.15, 0.15, w - 0.3, d - 0.3, 0.2, 'sand') + C(w * 0.3, d * 0.4, 0.14, 'fl') + R(w * 0.6, d * 0.55, 0.3, 0.2, 0.03, 'fl') + C(w * 0.7, d * 0.3, 0.08, 'fl'),
  swing: (w, d) => L(0, d / 2, w, d / 2) + P(`M0 0.2L0 ${n(d - 0.2)}M${n(w)} 0.2L${n(w)} ${n(d - 0.2)}`, 'fl') + R(w * 0.22, d / 2 - 0.1, 0.45, 0.2, 0.03) + R(w * 0.62, d / 2 - 0.1, 0.45, 0.2, 0.03) + R(w * 0.18, 0.1, w * 0.64, d - 0.2, 0.3, 'fd'),
  slide: (w, d) => R(0.1, 0, w - 0.2, 0.9) + L(0.1, 0.3, w - 0.1, 0.3) + L(0.1, 0.6, w - 0.1, 0.6) + P(`M0.15 0.9V${n(d - 0.3)}Q0.15 ${n(d)} ${n(w / 2)} ${n(d)}Q${n(w - 0.15)} ${n(d)} ${n(w - 0.15)} ${n(d - 0.3)}V0.9`, 'fu'),
  climber: (w, d) => R(0, 0, w, d, 0.3, 'fd') + C(w / 2, d / 2, w * 0.38, 'fl') + C(w / 2, d / 2, w * 0.22, 'fl') + Array.from({ length: 6 }, (_, i) => L(w / 2, d / 2, w / 2 + Math.cos(i * 1.047) * w * 0.38, d / 2 + Math.sin(i * 1.047) * w * 0.38)).join(''),
  playhouse: (w, d) => R(0, 0, w, d) + L(0, 0, w, d) + L(w, 0, 0, d) + R(w * 0.35, d - 0.08, w * 0.3, 0.08, 0, 'fs'),
  den: (w, d) => C(w / 2, d / 2, w / 2, 'fd') + P(`M${n(w / 2)} ${n(d / 2)}L${n(w * 0.15)} ${n(d * 0.85)}M${n(w / 2)} ${n(d / 2)}L${n(w * 0.85)} ${n(d * 0.85)}M${n(w / 2)} ${n(d / 2)}L${n(w / 2)} 0`, 'fl'),
  trampoline: (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.25, 'fl'),
  hopscotch: (w, d) => Array.from({ length: 6 }, (_, i) => (i % 3 === 2 ? R(0, i * d / 6, w / 2, d / 6, 0, 'fl') + R(w / 2, i * d / 6, w / 2, d / 6, 0, 'fl') : R(w / 4, i * d / 6, w / 2, d / 6, 0, 'fl'))).join(''),
  seesaw: (w, d) => R(0.1, 0, w - 0.2, d, 0.06) + C(w / 2, d / 2, 0.14, 'fl') + L(0, 0.35, w, 0.35) + L(0, d - 0.35, w, d - 0.35),
  playmat: (w, d) => R(0, 0, w, d, 0.1, 'rug') + L(w / 2, 0, w / 2, d, 'fd') + L(0, d / 2, w, d / 2, 'fd'),
  'bar.counter': (w, d) => R(0, 0, w, 0.7, 0.03) + L(0, 0.12, w, 0.12) + rep(Math.floor(w / 0.65), (i, a) => C(((i + 0.5) / a.length) * w, 1.02, 0.18)).join('') + C(0.3, 0.38, 0.1, 'fl') + R(w - 0.7, 0.24, 0.4, 0.3, 0, 'fl'),
  stage: (w, d) => R(0, 0, w, d, 0, 'stage') + Array.from({ length: Math.floor(d / 0.45) }, (_, i) => L(0, (i + 1) * 0.45, w, (i + 1) * 0.45, 'fh')).join(''),
  seats: (w, d) => { let s = ''; const rows = Math.max(1, Math.floor(d / 0.9)), k = Math.floor(w / 0.55); for (let j = 0; j < rows; j++) for (let i = 0; i < k; i++) s += chair((i + 0.5) * (w / k), d - (j + 0.5) * (d / rows), 180, 0.42); return s; },
  'set.flat': (w, d) => R(0, 0, w, 0.08, 0, 'ac2') + P(`M0.2 0.08L0.5 ${n(d + 0.4)}M${n(w - 0.2)} 0.08L${n(w - 0.5)} ${n(d + 0.4)}`, 'fl'),
  'set.door': (w, d) => R(0, 0, 0.12, 0.12, 0, 'ac2') + R(w - 0.12, 0, 0.12, 0.12, 0, 'ac2') + P(`M0.12 0.06L${n(w * 0.7)} ${n(w * 0.6)}`, 'fl') + P(`M${n(w * 0.7)} ${n(w * 0.6)}A${n(w - 0.24)} ${n(w - 0.24)} 0 0 0 ${n(w - 0.12)} 0.06`, 'fd'),
  'set.bed': (w, d) => bed(w, d - 0.1, 2) + R(-0.1, -0.1, w + 0.2, d + 0.1, 0, 'fd'),
  'set.table': (w, d) => C(w / 2, d / 2, 0.5) + chair(w / 2, 0.16, 0, 0.36) + chair(w / 2, d - 0.16, 180, 0.36) + chair(0.16, d / 2, 270, 0.36) + C(w / 2, d / 2, 0.12, 'ac'),
  screen: (w, d) => R(0, 0, w, d, 0, 'fs'), mirrorwall: (w, d) => R(0, 0, w, d, 0, 'glass') + L(0, d + 0.06, w, d + 0.06, 'fd'), barre: (w, d) => L(0, d, w, d) + L(0, 0, 0, d) + L(w, 0, w, d) + L(w / 2, 0, w / 2, d),
  pool: (w, d) => R(0, 0, w, d, 0.5, 'wa') + R(0.25, 0.25, w - 0.5, d - 0.5, 0.35, 'wal') + P(wave(w, d), 'wal') + Array.from({ length: 4 }, (_, i) => L(w - 1.6 + i * 0.3, 0, w - 1.6 + i * 0.3, 0.25)).join(''),
  'pool.lap': (w, d) => R(0, 0, w, d, 0.1, 'wa') + P(wave(w, d), 'wal') + L(w / 2, 0.4, w / 2, d - 0.4, 'wal'),
  hottub: (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.18, 'wa') + C(w / 2, d / 2, w / 2 - 0.5, 'wal'),
  plunge: (w, d) => R(0, 0, w, d, 0.15) + R(0.14, 0.14, w - 0.28, d - 0.28, 0.1, 'wa'),
  fountain: (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.15, 'wa') + C(w / 2, d / 2, w * 0.2, 'wal') + C(w / 2, d / 2, 0.06, 'fl'),
  'sauna.bench': (w, d) => R(0, 0, w, d) + Array.from({ length: 5 }, (_, i) => L(0, (i + 1) * d / 6, w, (i + 1) * d / 6)).join('') + R(w + 0.1, 0.1, 0.45, 0.45, 0.04, 'ac'),
  massage: (w, d) => R(0, 0, w, d, 0.12) + C(w / 2, 0.2, 0.09, 'fl'), 'couch.exam': (w, d) => R(0, 0, w, d, 0.06) + L(0, d * 0.3, w, d * 0.3),
  schooldesk: (w, d) => R(0, 0, w, 0.55, 0.02) + chair(w * 0.27, 0.82, 180, 0.36) + chair(w * 0.73, 0.82, 180, 0.36) + R(w * 0.14, 0.14, 0.26, 0.2, 0, 'fl') + R(w * 0.6, 0.14, 0.26, 0.2, 0, 'fl'),
  blackboard: (w, d) => R(0, 0, w, Math.max(d, 0.08), 0, 'fs'),
  reception: (w, d) => P(`M0 0H${n(w)}V${n(d)}H${n(w - 0.5)}V0.5H0Z`, 'fu') + chair(w * 0.4, 0.75, 180),
  mailboxes: (w, d) => R(0, 0, w, d) + Array.from({ length: Math.floor(w / 0.3) }, (_, i) => L((i + 1) * 0.3, 0, (i + 1) * 0.3, d)).join(''),
  firepit: (w, d, it, rnd) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.2, 'ac') + P(blob(w / 2, d / 2, w * 0.14, rnd, 0.4, 6), 'fl'),
  treadmill: (w, d) => R(0, 0, w, d, 0.05) + R(0.1, 0.4, w - 0.2, d - 0.5, 0, 'fl') + L(0, 0.3, w, 0.3),
  weights: (w, d) => R(0, 0, w, 0.4) + Array.from({ length: 5 }, (_, i) => C(0.2 + i * (w - 0.4) / 4, 0.2, 0.11, 'fl')).join('') + R(w * 0.2, 0.6, w * 0.6, 0.5, 0.04),
  mat: (w, d) => R(0, 0, w, d, 0.05, 'rug'),
  pingpong: (w, d) => R(0, 0, w, d) + L(0, d / 2, w, d / 2) + L(w / 2, 0, w / 2, d, 'fd'),
  pooltable: (w, d) => R(0, 0, w, d, 0.06) + R(0.12, 0.12, w - 0.24, d - 0.24, 0, 'lawn') + C(w / 2, d * 0.3, 0.04, 'fl') + C(w / 2 + 0.1, d * 0.6, 0.04, 'fl'),
  printer: (w, d) => R(0, 0, w, d) + R(0.1, 0.1, w - 0.2, d - 0.2, 0, 'fl'), lathe: (w, d) => R(0, 0, w, d) + R(0.1, 0.15, 0.4, d - 0.3, 0, 'fs') + L(0.5, d / 2, w - 0.1, d / 2),
  tablesaw: (w, d) => R(0, 0, w, d) + L(w / 2, 0.2, w / 2, d - 0.2) + C(w / 2, d / 2, 0.14, 'fl'),
  // ---------------- phase H4a additions
  // a robot at rest on its dock: a small rounded body, two eyes and a charging contact
  'robot.dock': (w, d) => R(0, 0, w, d, 0.06, 'fs') + R(w * 0.12, 0.05, w * 0.76, 0.1, 0.03, 'ac') + robotBody(w / 2, d * 0.58, Math.min(w, d) * 0.36) + P(`M${n(w * 0.3)} 0.15V0.24M${n(w * 0.7)} 0.15V0.24`, 'fl'),
  robot: (w, d) => robotBody(w / 2, d / 2, Math.min(w, d) * 0.46),
  'parcel.hatch': (w, d) => R(0, 0, w, d, 0.03) + R(0.08, 0.08, w - 0.16, d - 0.16, 0.02, 'fl') + L(0.08, d / 2, w - 0.08, d / 2) + R(w / 2 - 0.12, d - 0.07, 0.24, 0.07, 0.02, 'ac') + P(`M${n(w / 2 - 0.12)} ${n(d * 0.3)}h0.24M${n(w / 2)} ${n(d * 0.18)}v0.24`, 'fl'),
  // a gate leaf: posts, the leaf standing open at 30 degrees and its swing
  gate: (w, d) => C(0, d / 2, 0.07, 'fs') + C(w, d / 2, 0.07, 'fs') + P(`M0 ${n(d / 2)}L${n(w * 0.866)} ${n(d / 2 + w * 0.5)}`, 'fl') + P(`M${n(w * 0.866)} ${n(d / 2 + w * 0.5)}A${n(w)} ${n(w)} 0 0 0 ${n(w)} ${n(d / 2)}`, 'fd')
    + P(`M${n(w * 0.29)} ${n(d / 2 + w * 0.17)}l0.06 -0.1M${n(w * 0.58)} ${n(d / 2 + w * 0.335)}l0.06 -0.1`, 'fl'),
  guardrail: (w, d) => L(0, d / 2 - 0.03, w, d / 2 - 0.03) + L(0, d / 2 + 0.03, w, d / 2 + 0.03) + rep(Math.floor(w / 1.2) + 1, (i, a) => C(a.length > 1 ? (i / (a.length - 1)) * w : w / 2, d / 2, 0.045, 'fs')).join(''),
  bollard: (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w * 0.2, 'fs'),
  hood: (w, d) => R(0, 0, w, d, 0.03, 'fd') + L(0, 0, w, d, 'fd') + L(w, 0, 0, d, 'fd'),
  'cubicle.partition': (w, d) => R(0, -0.02, w, Math.max(d, 0.05), 0, 'fs') + C(0, 0, 0.035, 'fs') + C(w, 0, 0.035, 'fs'),
  'wc.cubicle': (w, d) => cubicle(0, w, d),
  'wc.row': (w, d) => { const k = Math.max(1, Math.round(w / 0.9)); return rep(k, (i) => cubicle((i * w) / k, w / k, d)).join(''); },
  // accessible WC: corner pan with transfer space beside it (hatched), drop-down rail, basin, outward door, 1.5 m turning circle
  'wc.accessible': (w, d) => R(0, 0, w, d, 0, 'fl') + pan(w - 0.75, 0.02, 0.4, 0.7) + R(0.08, 0.05, 0.36, 0.3, 0.05) + R(w - 0.28, 0.02, 0.05, 0.6, 0, 'ac2') + R(w - 1.0, 0.02, 0.05, 0.6, 0, 'fs')
    + R(0.5, 0.02, Math.max(0.1, w - 1.55), 0.72, 0, 'fd') + C(w / 2, d - 0.78, 0.74, 'turn') + P(`M0.1 ${n(d)}h0.9`, 'fs') + P(`M0.1 ${n(d)}L${n(0.1 + 0.78)} ${n(d + 0.45)}`, 'fl'),
  nappy: (w, d) => R(0, 0, w, d, 0.04) + R(0.08, 0.08, w - 0.16, d - 0.16, 0.12, 'fl') + L(0.08, d - 0.05, w - 0.08, d - 0.05, 'fd'),
  'bench.changing': (w, d) => R(0, 0, w, d, 0.08) + R(0.1, 0.1, 0.36, d - 0.2, 0.08, 'fl') + L(0, d + 0.06, w, d + 0.06, 'fd') + P(`M${n(w - 0.2)} 0.1v${n(d - 0.2)}`, 'fl'),
  'crib.bedside': (w, d) => R(0, 0, w, d, 0.08) + R(0.05, 0.05, w - 0.1, d - 0.1, 0.06, 'fl') + R(0.1, 0.1, w - 0.2, 0.2, 0.06, 'fl') + L(0, 0, 0, d, 'ac2'),
  // profiling bed: mattress in three sections, head and foot boards, side rails, castors
  'bed.hospital': (w, d) => R(0.04, 0.06, w - 0.08, d - 0.12, 0.05) + R(0, 0, w, 0.07, 0.02, 'fs') + R(0.06, d - 0.07, w - 0.12, 0.07, 0.02, 'fs') + pillow(0.2, 0.16, w - 0.4, 0.34)
    + L(0.04, d * 0.38, w - 0.04, d * 0.38) + L(0.04, d * 0.6, w - 0.04, d * 0.6) + P(`M0 ${n(d * 0.3)}V${n(d * 0.72)}M${n(w)} ${n(d * 0.3)}V${n(d * 0.72)}`, 'fl') + [[0.04, 0.1], [w - 0.04, 0.1], [0.04, d - 0.1], [w - 0.04, d - 0.1]].map(([x, y]) => C(x, y, 0.04, 'fs')).join(''),
  'hoist.track': (w, d) => L(0, d / 2, w, d / 2, 'fd') + L(0, d / 2 - 0.05, w, d / 2 - 0.05, 'fh') + L(0, d / 2 + 0.05, w, d / 2 + 0.05, 'fh') + R(w * 0.45, d / 2 - 0.1, 0.24, 0.2, 0.03, 'ac') + L(0, 0, 0, d) + L(w, 0, w, d),
  'hoist.pool': (w, d) => C(w / 2, d * 0.28, 0.2) + C(w / 2, d * 0.28, 0.07, 'fs') + P(`M${n(w / 2)} ${n(d * 0.28)}L${n(w / 2)} ${n(d * 0.72)}`, 'fl') + R(w / 2 - 0.24, d * 0.62, 0.48, 0.44, 0.1) + R(w / 2 - 0.24, d * 0.62, 0.48, 0.1, 0.04, 'fl') + P(`M${n(w / 2 - 0.5)} ${n(d * 0.28)}A0.5 0.5 0 0 1 ${n(w / 2)} ${n(d * 0.28 - 0.5)}`, 'fd'),
  'pool.ramp': (w, d) => R(0, 0, w, d, 0, 'wa') + L(0.06, 0, 0.06, d) + L(w - 0.06, 0, w - 0.06, d) + chevrons(w, d, 5) + L(0, d - 0.02, w, d - 0.02, 'wal'),
  'pool.steps': (w, d) => R(0, 0, w, d, 0, 'wa') + rep(Math.max(2, Math.round(d / 0.3)), (i, a) => L(0, ((i + 1) / (a.length + 1)) * d, w, ((i + 1) / (a.length + 1)) * d, 'wal')).join('') + L(0.06, 0, 0.06, d) + L(w - 0.06, 0, w - 0.06, d),
  scooter: (w, d) => R(w * 0.18, d * 0.3, w * 0.64, d * 0.6, 0.12) + R(w * 0.24, d * 0.52, w * 0.52, d * 0.34, 0.1, 'fl') + P(`M${n(w / 2)} ${n(d * 0.3)}V${n(d * 0.1)}M${n(w * 0.2)} ${n(d * 0.1)}H${n(w * 0.8)}`, 'fl')
    + R(w * 0.4, 0, w * 0.2, d * 0.12, 0.03, 'fs') + R(0.02, d * 0.72, 0.1, d * 0.2, 0.03, 'fs') + R(w - 0.12, d * 0.72, 0.1, d * 0.2, 0.03, 'fs') + R(w * 0.3, d * 0.2, w * 0.4, 0.12, 0.04, 'fl'),
  'scooter.bay': (w, d) => R(0, 0, w, d, 0, 'fd') + R(w / 2 - 0.12, 0.02, 0.24, 0.12, 0.02, 'ac') + P(`M${n(w / 2 - 0.03)} 0.2l-0.07 0.14h0.1l-0.05 0.13`, 'fl'),
  wheelchair: (w, d) => R(w * 0.2, d * 0.22, w * 0.6, d * 0.5, 0.06) + R(w * 0.2, d * 0.22, w * 0.6, 0.09, 0.03, 'fl') + R(0.02, d * 0.2, 0.08, d * 0.52, 0.04, 'fs') + R(w - 0.1, d * 0.2, 0.08, d * 0.52, 0.04, 'fs')
    + R(w * 0.24, d * 0.8, w * 0.2, d * 0.14, 0.02, 'fl') + R(w * 0.56, d * 0.8, w * 0.2, d * 0.14, 0.02, 'fl') + P(`M${n(w * 0.2)} ${n(d * 0.16)}H${n(w * 0.06)}M${n(w * 0.8)} ${n(d * 0.16)}H${n(w * 0.94)}`, 'fl'),
  walker: (w, d) => P(`M0.06 ${n(d - 0.05)}V0.1Q0.06 0.04 0.12 0.04H${n(w - 0.12)}Q${n(w - 0.06)} 0.04 ${n(w - 0.06)} 0.1V${n(d - 0.05)}`, 'fl') + [[0.06, d - 0.05], [w - 0.06, d - 0.05], [0.06, 0.08], [w - 0.06, 0.08]].map(([x, y]) => C(x, y, 0.045, 'fs')).join('') + R(w * 0.25, 0.1, w * 0.5, 0.2, 0.04, 'fl'),
  'grab.rail': (w, d) => R(0, 0, w, d, 0.03, 'ac2') + C(0.04, d / 2, 0.05, 'fs') + C(w - 0.04, d / 2, 0.05, 'fs'),
  'call.point': (w, d) => R(0, 0, w, d, 0.02, 'ac2') + C(w / 2, d + 0.12, 0.07, 'ac'),
  'couch.treatment': (w, d) => R(0, 0, w, d, 0.1) + L(0, d * 0.32, w, d * 0.32) + E(w / 2, 0.16, 0.1, 0.07, 'fl') + R(w / 2 - 0.2, d - 0.3, 0.4, 0.22, 0.05, 'fl'),
  // ground
  path: (w, d) => R(0, 0, w, d, 0, 'fs') + L(0, 0, w, 0) + L(0, d, w, d) + rep(Math.floor(w / 1.2), (i) => L((i + 1) * 1.2, 0.04, (i + 1) * 1.2, d - 0.04, 'fh')).join(''),
  ramp: (w, d, it) => R(0, 0, w, d, 0, 'fs') + L(0.05, 0, 0.05, d) + L(w - 0.05, 0, w - 0.05, d) + chevrons(w, d, Math.max(2, Math.round(d / 1.4)))
    + (it && it.rise && (it.m[0] * it.m[3] - it.m[1] * it.m[2]) > 0 ? `<text class="ft" x="${n(w / 2)}" y="${n(d - 0.18)}" font-size="0.26" text-anchor="middle">1:${Math.round(d / it.rise)}</text>` : ''),
  steps: (w, d) => R(0, 0, w, d) + rep(Math.max(1, Math.round(d / 0.3) - 1), (i, a) => L(0, ((i + 1) / (a.length + 1)) * d, w, ((i + 1) / (a.length + 1)) * d)).join('') + P(`M${n(w / 2)} ${n(d - 0.08)}V0.14M${n(w / 2 - 0.1)} 0.28L${n(w / 2)} 0.12L${n(w / 2 + 0.1)} 0.28`, 'fl'),
  'stair.flight': (w, d) => DRAW.steps(w, d),
  // a grassed mound drawn as contours
  hill: (w, d, it, rnd) => [1, 0.74, 0.5, 0.27].map((k, i) => P(blob(w / 2 + (i * w) / 40, d / 2 - (i * d) / 50, (Math.min(w, d) / 2) * k, rnd, 0.1, 11), i ? 'pll' : 'pl2')).join('') + C(w / 2 + w / 12, d / 2 - d / 16, 0.05, 'pld'),
  'water.play': (w, d, it, rnd) => P(blob(w / 2, d / 2, Math.min(w, d) / 2, rnd, 0.14, 10), 'wa') + P(`M${n(w * 0.2)} ${n(d * 0.5)}Q${n(w * 0.4)} ${n(d * 0.3)} ${n(w * 0.55)} ${n(d * 0.5)}T${n(w * 0.85)} ${n(d * 0.48)}`, 'wal')
    + C(w * 0.3, d * 0.36, 0.09, 'fu') + C(w * 0.62, d * 0.64, 0.09, 'fu') + C(w * 0.74, d * 0.34, 0.07, 'fu') + P(`M${n(w * 0.3)} ${n(d * 0.36)}m-0.22 0a0.22 0.22 0 1 0 0.44 0a0.22 0.22 0 1 0 -0.44 0`, 'wal'),
  // growing beds: seated height has a knee recess both long sides; standing height is a solid trough
  'growbed.seated': (w, d, it, rnd) => R(0, 0, w, d, 0.03) + R(0.22, 0.06, w - 0.44, d - 0.12, 0.02, 'soil') + L(0.22, 0.06, 0.22, d - 0.06, 'fd') + L(w - 0.22, 0.06, w - 0.22, d - 0.06, 'fd') + rows(0.3, w - 0.3, d, rnd),
  'growbed.standing': (w, d, it, rnd) => R(0, 0, w, d, 0.03) + R(0.07, 0.07, w - 0.14, d - 0.14, 0.02, 'soil') + rows(0.14, w - 0.14, d, rnd) + L(0, 0, 0.12, 0.12) + L(w, 0, w - 0.12, 0.12) + L(0, d, 0.12, d - 0.12) + L(w, d, w - 0.12, d - 0.12),
  // sport: FA mini-soccer 5v5 pitch (37 x 27 m at the default size), goals 3.66 m, penalty areas, centre circle
  'pitch.5v5': (w, d) => pitch(w, d, 3.66),
  'court.multi': (w, d) => pitch(w, d, Math.min(3.0, w * 0.3)) + C(w / 2, 1.6, 0.23, 'fl') + C(w / 2, d - 1.6, 0.23, 'fl') + P(`M${n(w / 2 - 0.9)} 1.2h1.8M${n(w / 2 - 0.9)} ${n(d - 1.2)}h1.8`, 'fl'),
  goal: (w, d) => P(`M0 ${n(d)}V0.1Q0 0 0.1 0H${n(w - 0.1)}Q${n(w)} 0 ${n(w)} 0.1V${n(d)}`, 'fl') + rep(Math.floor(w / 0.3), (i) => L((i + 0.5) * 0.3, 0.03, (i + 0.5) * 0.3, d, 'fh')).join('') + L(0, d * 0.5, w, d * 0.5, 'fh') + C(0, d, 0.06, 'fs') + C(w, d, 0.06, 'fs') + L(0, d, w, d),
  'climbing.wall': (w, d, it, rnd) => P(`M0 0H${n(w)}V0.22L${n(w * 0.8)} 0.34L${n(w * 0.62)} 0.2L${n(w * 0.4)} 0.38L${n(w * 0.2)} 0.24L0 0.3Z`, 'fs') + rep(Math.round(w * 3), () => C(0.1 + rnd() * (w - 0.2), 0.05 + rnd() * 0.2, 0.025, 'ac2')).join('') + R(0, 0.4, w, Math.max(0.3, d - 0.4), 0.1, 'rug'),
  // shared life
  'market.stall': (w, d) => R(0, 0, w, d, 0, 'fd') + R(0.1, d * 0.45, w - 0.2, d * 0.4, 0.02) + rep(4, (i) => R(0.18 + (i * (w - 0.36)) / 4, d * 0.5, (w - 0.36) / 4 - 0.08, d * 0.3, 0.02, 'fl')).join('') + rep(Math.floor(w / 0.4), (i) => L((i + 0.5) * 0.4, 0, (i + 0.5) * 0.4, d * 0.3, 'fh')).join('') + [[0, 0], [w, 0], [0, d], [w, d]].map(([x, y]) => C(x, y, 0.05, 'fs')).join(''),
  'oven.deck': (w, d) => R(0, 0, w, d, 0.04) + P(`M0.12 ${n(d)}V${n(d * 0.5)}A${n(w / 2 - 0.12)} ${n(d * 0.38)} 0 0 1 ${n(w - 0.12)} ${n(d * 0.5)}V${n(d)}`, 'fl') + R(w * 0.3, d - 0.08, w * 0.4, 0.08, 0, 'ac2') + C(w * 0.82, 0.16, 0.08, 'fs'),
  'costume.rail': (w, d) => L(0, d / 2, w, d / 2) + C(0, d / 2, 0.05, 'fs') + C(w, d / 2, 0.05, 'fs') + rep(Math.floor(w / 0.14), (i, a) => L(0.08 + (i / a.length) * (w - 0.16), d * (0.12 + (i % 3) * 0.04), 0.12 + (i / a.length) * (w - 0.16), d * (0.88 - (i % 2) * 0.06), 'fl')).join(''),
  'piano.baby': (w, d) => grand(w, d), 'piano.concert': (w, d) => grand(w, d),
  'piano.digital': (w, d) => R(0, 0, w, d, 0.03) + L(0.04, d * 0.55, w - 0.04, d * 0.55) + rep(Math.floor(w / 0.12), (i) => L(0.06 + i * 0.12, d * 0.55, 0.06 + i * 0.12, d - 0.03, 'fh')).join('') + R(w / 2 - 0.22, d + 0.2, 0.44, 0.3, 0.06),
  // a raked seating bank: rows step up toward the back (the wall side), aisles each end
  'seats.bank': (w, d) => { const rws = Math.max(2, Math.floor(d / 0.9)), k = Math.max(2, Math.floor((w - 1.8) / 0.55)); let s = R(0, 0, w, d, 0, 'fs'); for (let j = 0; j < rws; j++) { s += L(0, (j / rws) * d, w, (j / rws) * d); for (let i = 0; i < k; i++) s += chair(0.9 + (i + 0.5) * ((w - 1.8) / k), (j + 0.5) * (d / rws), 180, 0.42); } return s + chevronsX(0.45, d) + chevronsX(w - 0.45, d); },
  'gym.rack': (w, d) => R(0, 0, w, d, 0, 'fd') + [[0.1, 0.1], [w - 0.1, 0.1], [0.1, d * 0.5], [w - 0.1, d * 0.5]].map(([x, y]) => R(x - 0.06, y - 0.06, 0.12, 0.12, 0, 'fs')).join('') + L(-0.2, d * 0.3, w + 0.2, d * 0.3) + R(-0.24, d * 0.3 - 0.16, 0.08, 0.32, 0.02) + R(w + 0.16, d * 0.3 - 0.16, 0.08, 0.32, 0.02) + R(w / 2 - 0.15, d * 0.4, 0.3, d * 0.55, 0.04),
  'gym.bike': (w, d) => R(w * 0.3, d * 0.2, w * 0.4, d * 0.7, 0.08) + L(0, d * 0.16, w, d * 0.16) + L(0.05, d * 0.92, w - 0.05, d * 0.92) + C(w / 2, d * 0.68, 0.12, 'fl') + R(w * 0.36, d * 0.3, w * 0.28, 0.2, 0.05, 'fl'),
  'gym.rower': (w, d) => R(w * 0.3, 0, w * 0.4, d, 0.04) + C(w / 2, 0.3, w * 0.42) + R(w * 0.2, d * 0.6, w * 0.6, 0.34, 0.06) + L(w * 0.1, d * 0.4, w * 0.9, d * 0.4),
  'gym.bench': (w, d) => R(w * 0.15, 0, w * 0.7, d, 0.08) + L(w * 0.15, d * 0.3, w * 0.85, d * 0.3) + L(0, d * 0.1, w, d * 0.1) + L(0, d * 0.9, w, d * 0.9),
  // sauna: two tiers of slatted bench against the wall, footrest line
  'sauna.tier': (w, d) => R(0, 0, w, d * 0.5) + R(0, d * 0.5, w, d * 0.36) + rep(Math.floor(w / 0.12), (i) => L((i + 0.5) * 0.12, 0.03, (i + 0.5) * 0.12, d * 0.86 - 0.03, 'fh')).join('') + L(0, d * 0.5, w, d * 0.5) + L(0, d - 0.02, w, d - 0.02, 'fd'),
  'sauna.stove': (w, d, it, rnd) => R(0, 0, w, d, 0.05) + R(0.07, 0.07, w - 0.14, d - 0.14, 0.03, 'ac') + rep(7, () => C(0.16 + rnd() * (w - 0.32), 0.16 + rnd() * (d - 0.32), 0.07, 'fl')).join('') + R(-0.08, -0.08, w + 0.16, d + 0.16, 0.06, 'fd'),
  hearth: (w, d, it, rnd) => R(0, 0, w, d * 0.55, 0.02) + R(w * 0.2, 0.06, w * 0.6, d * 0.42, 0.02, 'ac') + P(blob(w / 2, d * 0.28, d * 0.13, rnd, 0.45, 6), 'fl') + R(-0.15, d * 0.55, w + 0.3, d * 0.45, 0.02, 'fs') + L(w * 0.2, d * 0.5, w * 0.8, d * 0.5),
  'table.shared': tableSet, 'table.refectory': tableSet,
  lockers: (w, d) => R(0, 0, w, d) + rep(Math.floor(w / 0.3), (i) => L((i + 1) * 0.3, 0, (i + 1) * 0.3, d) + C((i + 0.82) * 0.3, d - 0.08, 0.02, 'fs')).join(''),
  'rack.cargo': (w, d) => rep(2, (i) => G(`translate(${n(0.2 + i * (w / 2))} 0.1)`, cargoBike(0.9, d - 0.2))).join('') + L(0, 0.05, w, 0.05) + rep(3, (i) => C((i * w) / 2, 0.05, 0.05, 'fs')).join(''),
  'bike.cargo': (w, d) => cargoBike(w, d),
  'pram.park': (w, d) => R(0, 0, w, d, 0, 'fd') + rep(Math.max(1, Math.floor(w / 0.75)), (i, a) => G(`translate(${n(((i + 0.5) / a.length) * w - 0.3)} ${n(d - 1.05)})`, DRAW.pram ? DRAW.pram(0.6, 1.0) : R(0, 0, 0.6, 1.0, 0.1))).join('') + L(0, 0.06, w, 0.06),
  // ---------------- phase H6 venue symbols (SCHEMA.md, "Venue symbols")
  // bowling lane: pinsetter box at the back, pin deck with the ten pins, gutters, the target arrows and dots, the foul line, the approach
  'bowling.lane': (w, d) => {
    const ps = Math.min(2.6, d * 0.1), deck = ps + 0.9, foul = d - Math.min(4.6, d * 0.18), g = Math.min(0.24, w * 0.14);
    let s = R(0, 0, w, d, 0, 'fl') + R(0, 0, w, ps, 0, 'fs') + L(0.15, ps * 0.5, w - 0.15, ps * 0.5, 'fd') + R(g, ps, w - 2 * g, foul - ps, 0, 'fu') + L(g, deck, w - g, deck, 'fl');
    const sp = (w - 2 * g) / 5, cx = w / 2;
    for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) s += C(cx + (k - r / 2) * sp, deck - 0.12 - (3 - r) * sp * 0.866, Math.min(0.06, sp * 0.3), 'fs');
    const arr = foul - 4.6;
    for (let k = 0; k < 7; k++) { const x = g + ((k + 0.5) / 7) * (w - 2 * g); s += P(`M${n(x)} ${n(arr - Math.abs(k - 3) * 0.3)}l-0.05 0.12h0.1Z`, 'fl'); }
    s += L(0, foul, w, foul, 'ac2') + R(0, foul, w, d - foul, 0, 'fs') + rep(4, (k) => C(w * (0.2 + 0.2 * k), foul + 0.6, 0.025, 'fl')).join('');
    return s;
  },
  // lab bench: worktops both sides of a service spine with taps, a sink at one end, stools along the long sides
  'lab.bench': (w, d) => R(0, 0.35, w, d - 0.7, 0.02) + L(0.05, d / 2, w - 0.05, d / 2, 'fd') + R(w - 0.8, d / 2 - 0.25, 0.6, 0.5, 0.05, 'fl') + C(w - 0.5, d / 2, 0.04, 'fl')
    + rep(Math.max(1, Math.floor((w - 0.9) / 0.75)), (i) => C(0.4 + i * 0.75, d / 2, 0.035, 'fs')).join('')
    + rep(Math.max(1, Math.floor(w / 0.75)), (i) => C(0.38 + i * 0.75, 0.17, 0.15) + C(0.38 + i * 0.75, d - 0.17, 0.15)).join(''),
  // fume cupboard: carcass, the sash (dashed: it slides), the work surface and the duct rising from the top
  'fume.cupboard': (w, d) => R(0, 0, w, d) + R(0.08, 0.08, w - 0.16, d - 0.28, 0, 'fl') + L(0.04, d - 0.12, w - 0.04, d - 0.12, 'fd') + C(w / 2, 0.25, 0.14, 'fs') + L(w / 2 - 0.1, 0.15, w / 2 + 0.1, 0.35, 'fl'),
  // microscope bench: a bench with microscopes (stage, eyepieces) and a stool at each
  'microscope.bench': (w, d) => { const k = Math.max(1, Math.floor(w / 0.8)); let s = R(0, 0, w, Math.min(d, 0.75), 0.02); for (let i = 0; i < k; i++) { const x = (i + 0.5) * (w / k); s += R(x - 0.12, 0.1, 0.24, 0.22, 0.02, 'fl') + C(x, 0.42, 0.07, 'fl') + C(x - 0.05, 0.55, 0.03, 'fs') + C(x + 0.05, 0.55, 0.03, 'fs'); } return s; },
  // milling machine: base, the table with T-slots and its handwheels, the head over it
  mill: (w, d) => R(0, 0, w, d) + R(0.1, d * 0.45, w - 0.2, d * 0.3, 0, 'fl') + rep(3, (i) => L(0.15, d * (0.52 + i * 0.08), w - 0.15, d * (0.52 + i * 0.08), 'fh')).join('') + C(w / 2, d * 0.28, Math.min(w, d) * 0.18, 'fs')
    + C(0.06, d * 0.6, 0.08, 'fl') + C(w - 0.06, d * 0.6, 0.08, 'fl'),
  // CNC and robot-arm cell: the fence (dashed), an interlocked gate in front, the robot base and arm, the machine bed it tends
  'robot.cell': (w, d) => R(0, 0, w, d, 0, 'fd') + R(0.3, 0.3, w * 0.55, d * 0.35, 0.03) + rep(4, (i) => L(0.4, 0.45 + i * d * 0.07, 0.2 + w * 0.55, 0.45 + i * d * 0.07, 'fh')).join('')
    + C(w * 0.66, d * 0.62, 0.32, 'fs') + P(`M${n(w * 0.66)} ${n(d * 0.62)}L${n(w * 0.5)} ${n(d * 0.42)}L${n(w * 0.4)} ${n(d * 0.38)}`, 'fl') + C(w * 0.4, d * 0.38, 0.08, 'fl')
    + L(w * 0.35, d, w * 0.65, d, 'ac2') + P(`M${n(w * 0.35)} ${n(d)}A${n(w * 0.3)} ${n(w * 0.3)} 0 0 1 ${n(w * 0.65)} ${n(d - w * 0.3)}`, 'fd'),
  // letterpress: the bed and the inking disc of a platen, the cylinder across a proofing press
  'press.print': (w, d) => R(0, 0, w, d, 0.03) + R(0.12, 0.12, w * 0.55, d - 0.24, 0, 'fl') + rep(4, (i) => L(0.16, 0.2 + i * (d - 0.4) / 3, w * 0.55 + 0.08, 0.2 + i * (d - 0.4) / 3, 'fh')).join('')
    + R(w * 0.72, 0.06, 0.16, d - 0.12, 0.06, 'fs') + C(w * 0.8, d / 2, 0.06, 'fl'),
  // enlarger: baseboard, the column at the back, the head (a lens circle), the easel on the board
  enlarger: (w, d) => R(0, 0, w, d) + R(w / 2 - 0.06, 0.04, 0.12, 0.12, 0, 'fs') + C(w / 2, d * 0.42, 0.13, 'fl') + C(w / 2, d * 0.42, 0.05, 'fs') + R(0.15, d * 0.5, w - 0.3, d * 0.4, 0, 'fd'),
  // brewing vessel (mash tun, kettle or fermenter): the shell, the manway, the agitator and the outlet
  'brew.tun': (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.06, 'fl') + C(w / 2, d * 0.3, 0.14, 'fl') + L(w / 2 - 0.2, d / 2, w / 2 + 0.2, d / 2, 'fl') + C(w / 2, d / 2, 0.04, 'fs') + R(w / 2 - 0.05, d - 0.02, 0.1, 0.16, 0.02, 'fs'),
  // archery lane: the shooting line in front, metre ticks, the target boss 3 m from the back (the netting)
  'archery.lane': (w, d) => { const t = Math.min(3, d * 0.15); let s = R(0, 0, w, d, 0, 'fd') + L(0, 0.05, w, 0.05, 'fh') + L(0, d, w, d, 'ac2') + L(w / 2, t + 0.6, w / 2, d - 0.2, 'fh');
    for (let m = 5; m < d - t; m += 5) s += L(0.1, d - m, 0.3, d - m, 'fl') + L(w - 0.3, d - m, w - 0.1, d - m, 'fl');
    return s + G(`translate(0 ${n(t)})`, DRAW['archery.target'](w, 0.6)); },
  // archery target: the stand and the boss seen from above, the face toward the front with its rings
  'archery.target': (w, d) => R(0.1, 0, w - 0.2, d * 0.5, 0.04) + P(`M0.1 ${n(d * 0.5)}L${n(w / 2)} ${n(d)}L${n(w - 0.1)} ${n(d * 0.5)}`, 'fl') + rep(3, (i) => L(0.2 + i * 0.05, d * 0.5 - 0.02 - i * 0.04, w - 0.2 - i * 0.05, d * 0.5 - 0.02 - i * 0.04, 'ac2')).join(''),
  // competition trampoline: the frame, the bed with its cross, padded end decks
  'trampoline.bed': (w, d) => R(0, d * 0.12, w, d * 0.76, 0.06) + R(0.35, d * 0.12 + 0.35, w - 0.7, d * 0.76 - 0.7, 0.04, 'fl') + L(w / 2, d * 0.5 - 0.3, w / 2, d * 0.5 + 0.3, 'fl') + L(w / 2 - 0.3, d * 0.5, w / 2 + 0.3, d * 0.5, 'fl')
    + R(0, 0, w, d * 0.12, 0, 'fs') + R(0, d * 0.88, w, d * 0.12, 0, 'fs'),
  // squash court markings: the front wall at the back (and its tin), the short line, the half-court line and the two service boxes
  'court.squash': (w, d) => { const sh = d * (5.44 / 9.75), bx = w * (1.6 / 6.4); return R(0, 0, w, d, 0, 'fl') + R(0, 0, w, 0.12, 0, 'fs') + L(0, sh, w, sh, 'ac2') + L(w / 2, sh, w / 2, d, 'ac2') + R(0, sh, bx, bx, 0, 'fl') + R(w - bx, sh, bx, bx, 0, 'fl') + L(0, d - 0.04, w, d - 0.04, 'fd'); },
  // billiard table: cushion rail, cloth, six pockets, the baulk line and the D
  'billiard.table': (w, d) => { const r = 0.09; let s = R(0, 0, w, d, 0.07) + R(0.12, 0.12, w - 0.24, d - 0.24, 0, 'lawn'); for (const [x, y] of [[0.12, 0.12], [w - 0.12, 0.12], [0.12, d / 2], [w - 0.12, d / 2], [0.12, d - 0.12], [w - 0.12, d - 0.12]]) s += C(x, y, r, 'fs');
    const by = d - 0.12 - (d - 0.24) * 0.21; return s + L(0.12, by, w - 0.12, by, 'fl') + P(`M${n(w / 2 - 0.3)} ${n(by)}A0.3 0.3 0 0 0 ${n(w / 2 + 0.3)} ${n(by)}`, 'fl') + C(w / 2, (d) * 0.25, 0.03, 'fl'); },
  // climbing wall line: the wall (a heavy line with holds and its volumes), the impact matting in front of it (dashed)
  'climbing.line': (w, d, it, rnd) => R(0, 0.2, w, d - 0.2, 0, 'rug') + R(0, 0.2, w, d - 0.2, 0, 'fd') + R(0, 0, w, 0.2, 0, 'fs')
    + rep(Math.round(w * 1.5), () => C(0.1 + rnd() * (w - 0.2), 0.06 + rnd() * 0.1, 0.035, 'fl')).join('') + rep(Math.max(1, Math.round(w / 3)), (i) => P(`M${n(0.8 + i * 3)} 0.2l0.4 0.35l0.4 -0.35`, 'fl')).join(''),
  // telescope: the pier, the tube, the counterweight
  telescope: (w, d) => C(w / 2, d / 2, Math.min(w, d) * 0.22, 'fs') + R(w / 2 - 0.08, 0.06, 0.16, d * 0.62, 0.06) + L(w / 2, d / 2, w / 2, d - 0.08, 'fl') + C(w / 2, d - 0.12, 0.07, 'fl'),
  // observatory dome: the ring, the shutter slit, the pier at the centre
  dome: (w, d) => C(w / 2, d / 2, w / 2) + C(w / 2, d / 2, w / 2 - 0.12, 'fl') + R(w / 2 - 0.45, 0.1, 0.9, d / 2 - 0.1, 0, 'fd') + G(`translate(${n(w / 2 - 0.6)} ${n(d / 2 - 0.6)})`, DRAW.telescope(1.2, 1.2)),
  // cinema seats: stepped rows of wide seats with arms; the screen is at the back (north), the aisle at one side
  'seats.cinema': (w, d) => { const rows = Math.max(1, Math.floor(d / 1.1)), k = Math.max(1, Math.floor((w - 1.2) / 0.6)); let s = '';
    for (let j = 0; j < rows; j++) { const y = j * (d / rows); s += L(0, y, w, y, 'fh'); for (let i = 0; i < k; i++) { const x = 1.2 + i * 0.6; s += R(x + 0.05, y + 0.35, 0.5, 0.5, 0.06) + R(x + 0.05, y + 0.75, 0.5, 0.1, 0.03, 'fs') + L(x, y + 0.35, x, y + 0.85, 'fl'); } }
    return s + chevronsX(0.6, d); },
  // simulator rig: the seat, the wheel and pedals, three screens in an arc at the back
  'sim.rig': (w, d) => R(0.05, 0.05, w - 0.1, d - 0.1, 0.06, 'fd') + P(`M0.05 0.4Q${n(w / 2)} -0.05 ${n(w - 0.05)} 0.4`, 'fs') + R(w / 2 - 0.22, d * 0.55, 0.44, 0.7, 0.14) + R(w / 2 - 0.18, d * 0.58, 0.36, 0.18, 0.06, 'fl')
    + E(w / 2, d * 0.42, 0.17, 0.05, 'fl') + R(w / 2 - 0.15, d * 0.22, 0.3, 0.12, 0.02, 'fl'),
  // golf simulator bay: the impact screen at the back, the projector, the hitting mat and tee, the safety line
  'sim.golf': (w, d) => R(0, 0, w, d, 0, 'fd') + R(0.2, 0.25, w - 0.4, 0.08, 0, 'fs') + L(0.2, 0.55, w - 0.2, 0.55, 'fh') + R(w / 2 - 0.75, d * 0.55, 1.5, 1.5, 0, 'lawn') + C(w / 2 + 0.3, d * 0.55 + 0.75, 0.04, 'fl')
    + R(w / 2 - 0.15, d - 0.9, 0.3, 0.2, 0.03, 'fl') + L(0.2, d * 0.55 + 1.9, w - 0.2, d * 0.55 + 1.9, 'ac2'),
};
function robotBody(cx, cy, r) {
  return R(cx - r, cy - r * 0.85, r * 2, r * 1.7, r * 0.55) + R(cx - r * 0.7, cy - r * 0.5, r * 1.4, r * 0.62, r * 0.3, 'fl') + C(cx - r * 0.34, cy - r * 0.2, r * 0.13, 'ac2') + C(cx + r * 0.34, cy - r * 0.2, r * 0.13, 'ac2')
    + P(`M${n(cx - r * 0.25)} ${n(cy + r * 0.42)}Q${n(cx)} ${n(cy + r * 0.62)} ${n(cx + r * 0.25)} ${n(cy + r * 0.42)}`, 'fl') + R(cx - r * 1.12, cy - r * 0.3, r * 0.14, r * 0.7, r * 0.06, 'fs') + R(cx + r * 0.98, cy - r * 0.3, r * 0.14, r * 0.7, r * 0.06, 'fs');
}
function pan(x, y, w, d) {
  return R(x, y, w, 0.18, 0.03) + P(`M${n(x + 0.03)} ${n(y + 0.22)}H${n(x + w - 0.03)}V${n(y + d - w / 2)}A${n(w / 2 - 0.03)} ${n(w / 2 - 0.03)} 0 0 1 ${n(x + 0.03)} ${n(y + d - w / 2)}Z`, 'fu') + E(x + w / 2, y + d * 0.62, w * 0.26, d * 0.2, 'fl');
}
// one WC cubicle: partitions, pan against the back wall, inward door with its swing
function cubicle(x, w, d) {
  const dw = Math.min(0.7, w - 0.16);
  return R(x, 0, w, d, 0, 'fl') + pan(x + w / 2 - 0.19, 0.03, 0.38, 0.66) + P(`M${n(x + 0.08)} ${n(d)}L${n(x + 0.08 + dw * 0.5)} ${n(d - dw * 0.866)}`, 'fl') + P(`M${n(x + 0.08 + dw * 0.5)} ${n(d - dw * 0.866)}A${n(dw)} ${n(dw)} 0 0 1 ${n(x + 0.08 + dw)} ${n(d)}`, 'fd')
    + R(x - 0.02, 0, 0.04, d, 0, 'fs') + R(x + w - 0.02, 0, 0.04, d, 0, 'fs');
}
function chevrons(w, d, k) {
  let s = '';
  for (let i = 0; i < k; i++) { const y = ((i + 0.5) / k) * d; s += `M${n(w * 0.32)} ${n(y + 0.14)}L${n(w / 2)} ${n(y - 0.1)}L${n(w * 0.68)} ${n(y + 0.14)}`; }
  return P(s, 'fl');
}
function chevronsX(x, d) {
  let s = '';
  for (let i = 0; i < Math.max(2, Math.floor(d / 0.9)); i++) { const y = (i + 0.5) * 0.9; if (y < d) s += `M${n(x - 0.2)} ${n(y + 0.12)}L${n(x)} ${n(y - 0.1)}L${n(x + 0.2)} ${n(y + 0.12)}`; }
  return P(s, 'fl');
}
function rows(x0, x1, d, rnd) {
  let s = '';
  const k = Math.max(1, Math.floor((x1 - x0) / 0.3));
  for (let i = 0; i < k; i++) { const x = x0 + ((i + 0.5) / k) * (x1 - x0); for (let y = 0.3; y < d - 0.2; y += 0.38) s += P(blob(x, y + (i % 2) * 0.12, 0.09 + rnd() * 0.05, rnd, 0.3, 6), 'pl'); }
  return s;
}
function pitch(w, d, goalW) {
  const bw = Math.min(w * 0.6, goalW + 8), bd = Math.min(d * 0.2, 5.5), r = Math.min(w, d) * 0.12;
  return R(0, 0, w, d, 0, 'lawn') + R(0, 0, w, d, 0, 'fl') + L(0, d / 2, w, d / 2) + C(w / 2, d / 2, r, 'fl') + C(w / 2, d / 2, 0.08, 'fs')
    + R((w - bw) / 2, 0, bw, bd, 0, 'fl') + R((w - bw) / 2, d - bd, bw, bd, 0, 'fl') + C(w / 2, bd * 0.72, 0.07, 'fs') + C(w / 2, d - bd * 0.72, 0.07, 'fs')
    + G(`translate(${n((w - goalW) / 2)} -1)`, DRAW.goal(goalW, 1)) + G(`translate(${n((w + goalW) / 2)} ${n(d + 1)}) rotate(180)`, DRAW.goal(goalW, 1))
    + [[0, 0, 0], [w, 0, 90], [w, d, 180], [0, d, 270]].map(([x, y, a]) => G(`translate(${n(x)} ${n(y)}) rotate(${a})`, P('M0.6 0A0.6 0.6 0 0 1 0 0.6', 'fl'))).join('');
}
function grand(w, d) {
  return P(`M0 0H${n(w)}V${n(d * 0.42)}C${n(w)} ${n(d * 0.7)} ${n(w * 0.55)} ${n(d * 0.62)} ${n(w * 0.5)} ${n(d * 0.86)}C${n(w * 0.46)} ${n(d)} 0 ${n(d)} 0 ${n(d * 0.8)}Z`, 'fu') + L(0, 0.3, w, 0.3) + L(0.04, 0.2, w - 0.04, 0.2, 'fh')
    + rep(Math.floor(w / 0.1), (i) => L(0.05 + i * 0.1, 0.02, 0.05 + i * 0.1, 0.2, 'fh')).join('') + R(w / 2 - 0.3, -0.5, 0.6, 0.3, 0.05) + P(`M${n(w * 0.12)} 0.42C${n(w * 0.2)} ${n(d * 0.7)} ${n(w * 0.3)} ${n(d * 0.8)} ${n(w * 0.34)} ${n(d * 0.86)}`, 'fl');
}
function cargoBike(w, d) {
  return R(w * 0.14, d * 0.08, w * 0.72, d * 0.42, 0.08) + R(w * 0.2, d * 0.12, w * 0.6, d * 0.34, 0.05, 'fl') + L(w / 2, d * 0.5, w / 2, d * 0.95) + R(w / 2 - 0.035, 0, 0.07, d * 0.1, 0.02, 'fs') + R(w / 2 - 0.035, d * 0.82, 0.07, d * 0.18, 0.02, 'fs')
    + L(w * 0.18, d * 0.56, w * 0.82, d * 0.56) + R(w / 2 - 0.1, d * 0.68, 0.2, 0.26, 0.06);
}
function wave(w, d) {
  let s = '';
  const rows = Math.max(1, Math.floor(d / 1.3));
  for (let j = 0; j < rows; j++) {
    const y = ((j + 0.5) / rows) * d, x0 = 0.7 + (j % 2) * 0.5;
    for (let x = x0; x < w - 1.2; x += 1.9) s += `M${n(x)} ${n(y)}q0.15 -0.12 0.3 0t0.3 0`;
  }
  return s;
}

/** SVG for one resolved furniture item (in metres; wrap in a scaled group). */
export function drawFurniture(it) {
  const fn = DRAW[it.kind];
  const m = it.m;
  const seed = it.seed ?? m[4] * 7.13 + m[5] * 3.31 + it.w;
  const body = fn ? fn(it.w, it.d, it, rng(seed)) : R(0, 0, it.w, it.d);
  const cls = it.kind === 'turn' ? 'f f-turn' : it.lib.plant ? 'f f-plant' : 'f';
  return `<g class="${cls}" transform="matrix(${m.map(n).join(' ')})">${body}</g>`;
}
export const drawnKinds = () => Object.keys(DRAW);
export const missingDrawings = () => Object.keys(FURNITURE).filter((k) => !DRAW[k]);
