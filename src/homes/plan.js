// Reference Homes: SVG renderer. Pure functions that return SVG (or HTML table) strings;
// they run in the browser and in Node. Drawings are in metres x 100 user units, x east, y south.
//   renderUnit(building, unitId, opts)    one dwelling type
//   renderFloor(building, floorId, opts)  a whole floor plate
//   renderSection(building, opts)         the stack of levels, cut looking north
//   renderAxon(building, opts)            exploded axonometric of the floor types
//   renderSchedule(building)              the computed area schedule, as an HTML table
import { polyArea, bbox, centroid, pointInPoly, segDist, dist, polysOverlap, outwardNormal, round, rect as mkRect, obb, isOrtho, isRectAny, lineMeet } from './geom.js';
import { resolveBuilding, CATEGORY_LABEL, fmtM2, fmtSqft, PRIVATE_TARGET, COMMONS_TARGET, transformUnit, unitPart, floorView } from './schema.js';
import { validateUnit, unitWindows, unitSightline, floorSightline, compassOf, voteOf } from './validate.js';
import { sunStudy } from './analysis.js';
import { translateT } from './geom.js';
import { drawFurniture, clump, tree, rng, n as n3 } from './furniture.js';

const S = 100; // user units per metre
const u = (m) => (Math.round(m * S * 10) / 10).toString();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pts = (poly) => poly.map(([x, y]) => `${u(x)},${u(y)}`).join(' ');
const pathOf = (polys) => polys.map((p) => 'M' + p.map(([x, y]) => `${u(x)} ${u(y)}`).join('L') + 'Z').join('');
let _uid = 0;

// ---------------------------------------------------------------- theme
// The palette. homes.css carries the same variables for the page (tests check they stay in step).
export const THEME_CSS = `
:root{--paper:#f6f1e7;--paper-2:#ece5d6;--paper-3:#e2dac8;--ink:#2b2a28;--ink-2:#6a665f;--ink-3:#a8a297;--poche:#3b3936;--furn:#fcfaf4;
--green:#5f8f5b;--green-fill:rgba(111,154,107,.24);--green-wash:rgba(111,154,107,.11);--water:#5b93af;--water-fill:rgba(111,163,189,.26);
--accent:#bf5b3a;--accent-fill:rgba(191,91,58,.13);--deep:rgba(43,42,40,.13);--sun:rgba(232,178,60,.13);
--font-ui:"Inter Tight",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--font-display:"Fraunces","Iowan Old Style","Palatino Linotype",Georgia,serif}
:root[data-theme="dark"]{--paper:#1b1a18;--paper-2:#242220;--paper-3:#2e2b28;--ink:#ebe5d8;--ink-2:#aaa397;--ink-3:#6c675e;--poche:#d8d1c3;--furn:#22201e;
--green:#8dbb86;--green-fill:rgba(141,187,134,.22);--green-wash:rgba(141,187,134,.1);--water:#84b9d2;--water-fill:rgba(132,185,210,.22);
--accent:#e08a66;--accent-fill:rgba(224,138,102,.15);--deep:rgba(0,0,0,.36);--sun:rgba(240,196,90,.1)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--paper:#1b1a18;--paper-2:#242220;--paper-3:#2e2b28;--ink:#ebe5d8;--ink-2:#aaa397;--ink-3:#6c675e;--poche:#d8d1c3;--furn:#22201e;
--green:#8dbb86;--green-fill:rgba(141,187,134,.22);--green-wash:rgba(141,187,134,.1);--water:#84b9d2;--water-fill:rgba(132,185,210,.22);
--accent:#e08a66;--accent-fill:rgba(224,138,102,.15);--deep:rgba(0,0,0,.36);--sun:rgba(240,196,90,.1)}}`;

/** Styles for the drawing classes. Line weights are in screen pixels (non-scaling) times --lw. */
export const PLAN_CSS = `
svg.hp{display:block;width:100%;height:auto;background:var(--paper);color:var(--ink);font-family:var(--font-ui);--lw:1;overflow:hidden;-webkit-tap-highlight-color:transparent}
.hp *{vector-effect:non-scaling-stroke}
.hp pattern *,.hp .lb-h{vector-effect:none}
.hp .sheet{fill:var(--paper)}
.hp .plate{fill:var(--paper);stroke:none}
.hp .plate-shadow{fill:var(--paper-3);stroke:none}
.hp .poche{fill:var(--poche);stroke:var(--poche);stroke-width:calc(var(--lw)*.4px);stroke-linejoin:miter}
.hp .rail{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*.8px)}
.hp .thin{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.6px)}
.hp .hair{fill:none;stroke:var(--ink-3);stroke-width:calc(var(--lw)*.5px)}
.hp .dash{fill:none;stroke:var(--ink-3);stroke-width:calc(var(--lw)*.6px);stroke-dasharray:3 3}
.hp .rm{fill:var(--paper);stroke:none}
.hp .rm-circ{fill:var(--paper-2)}
.hp .rm-garden{fill:var(--green-wash)}
.hp .rm-commons{fill:var(--paper)}
.hp .rm-over{fill:var(--paper-3)}
.hp .tone{stroke:none}
.hp .win-bg{fill:var(--paper);stroke:none}
.hp .win{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*.7px)}
.hp .win-glass{fill:none;stroke:var(--water);stroke-width:calc(var(--lw)*1.1px)}
.hp .door{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*1px);stroke-linecap:round}
.hp .door-arc{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.55px)}
.hp .door-entry{fill:var(--accent);stroke:none}
.hp .f .fu{fill:var(--furn);stroke:var(--ink-2);stroke-width:calc(var(--lw)*.65px);stroke-linejoin:round}
.hp .f .fl{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.5px);stroke-linecap:round}
.hp .f .fh{fill:none;stroke:var(--ink-3);stroke-width:calc(var(--lw)*.4px)}
.hp .f .fs{fill:var(--paper-3);stroke:var(--ink-2);stroke-width:calc(var(--lw)*.5px)}
.hp .f .fd{fill:none;stroke:var(--ink-3);stroke-width:calc(var(--lw)*.6px);stroke-dasharray:3 2.5}
.hp .f .rug{fill:var(--accent-fill);fill-opacity:.55;stroke:var(--accent);stroke-width:calc(var(--lw)*.4px);stroke-opacity:.45}
.hp .f .ac{fill:var(--accent-fill);stroke:var(--accent);stroke-width:calc(var(--lw)*.7px)}
.hp .f .ac2{fill:var(--accent);stroke:none}
.hp .f .stage{fill:var(--accent-fill);stroke:var(--accent);stroke-width:calc(var(--lw)*.8px)}
.hp .f .turn{fill:none;stroke:var(--accent);stroke-width:calc(var(--lw)*.8px);stroke-dasharray:5 3}
.hp .f .glass{fill:var(--water-fill);stroke:var(--ink-2);stroke-width:calc(var(--lw)*.6px)}
.hp .f .pv{fill:var(--water-fill);stroke:var(--water);stroke-width:calc(var(--lw)*.5px)}
.hp .f .soil{fill:var(--paper-3);stroke:none}
.hp .f .sand{fill:var(--sun);stroke:var(--ink-3);stroke-width:calc(var(--lw)*.4px)}
.hp .f .lawn{fill:var(--green-fill);stroke:var(--green);stroke-width:calc(var(--lw)*.4px)}
.hp .pl{fill:var(--green-fill);stroke:var(--green);stroke-width:calc(var(--lw)*.7px);stroke-linejoin:round}
.hp .pl2{fill:var(--green-fill);stroke:var(--green);stroke-width:calc(var(--lw)*.4px);stroke-opacity:.7}
.hp .pll{fill:none;stroke:var(--green);stroke-width:calc(var(--lw)*.45px);stroke-opacity:.8;stroke-linecap:round}
.hp .pld{fill:var(--green);stroke:none}
.hp .wa{fill:var(--water-fill);stroke:var(--water);stroke-width:calc(var(--lw)*.8px)}
.hp .wal{fill:none;stroke:var(--water);stroke-width:calc(var(--lw)*.5px);stroke-linecap:round}
.hp .grid{fill:none;stroke:var(--accent);stroke-opacity:.38;stroke-width:calc(var(--lw)*.5px);stroke-dasharray:9 3 1.5 3}
.hp .grid-b{fill:var(--paper);stroke:var(--accent);stroke-opacity:.6;stroke-width:calc(var(--lw)*.6px)}
.hp .grid-t{fill:var(--accent);font-weight:500;text-anchor:middle;dominant-baseline:central}
.hp .col{fill:var(--poche);stroke:none}
.hp .deep{fill:var(--deep);stroke:none}
.hp .sun{fill:var(--sun);stroke:none}
.hp text{fill:var(--ink);stroke:none;font-family:var(--font-ui)}
.hp .lb{text-anchor:middle}
.hp .lb-h{stroke:var(--paper);stroke-linejoin:round;stroke-opacity:.86;fill:var(--paper)!important}
.hp .lb-name{font-weight:550;letter-spacing:.005em}
.hp .lb-area{fill:var(--ink-2);font-weight:400;font-variant-numeric:tabular-nums}
.hp .lb-note{fill:var(--accent);font-family:var(--font-display);font-style:italic;font-weight:400}
.hp .lb-unit{font-family:var(--font-display);font-weight:600}
.hp .key{fill:var(--paper);stroke:var(--ink);stroke-width:calc(var(--lw)*.7px)}
.hp .key-t{text-anchor:middle;dominant-baseline:central;font-weight:600}
.hp .leader{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.55px)}
.hp .leader-dot{fill:var(--ink);stroke:none}
.hp .dim{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.55px)}
.hp .dim-tick{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*1px)}
.hp .dim-t{fill:var(--ink-2);text-anchor:middle;font-variant-numeric:tabular-nums}
.hp .title{font-family:var(--font-display);font-weight:600;letter-spacing:-.005em}
.hp .sub{fill:var(--ink-2)}
.hp .legend{fill:var(--ink-2)}
.hp .zone{stroke-width:calc(var(--lw)*.7px);stroke-linejoin:round;pointer-events:none}
.hp .zone-public{fill:var(--accent);fill-opacity:.07;stroke:var(--accent);stroke-opacity:.75;stroke-dasharray:7 3 1.5 3}
.hp .zone-home{fill:var(--green);fill-opacity:.07;stroke:var(--green);stroke-opacity:.75;stroke-dasharray:2 3}
.hp .zone-residents{fill:none;stroke:var(--ink-3);stroke-opacity:.8;stroke-dasharray:1 3}
.hp .tier{stroke-width:calc(var(--lw)*.8px);stroke-linejoin:round;pointer-events:none}
.hp .tier-open{fill:var(--accent);fill-opacity:.13;stroke:var(--accent);stroke-opacity:.7}
.hp .tier-residents{fill:var(--water);fill-opacity:.15;stroke:var(--water);stroke-opacity:.75}
.hp .tier-undeclared{fill:none;stroke:var(--ink-3);stroke-dasharray:2 2}
.hp .vote{fill:var(--water);stroke:none}
.hp .vote-t{fill:var(--paper);font-weight:600;dominant-baseline:central}
.hp .deck-mark{fill:var(--accent);stroke:none}
.hp .deck-t{fill:var(--accent);font-weight:600}
.hp .f-label{fill:var(--ink-2);font-family:var(--font-ui);font-weight:500;text-anchor:middle;dominant-baseline:central;paint-order:stroke;stroke:var(--paper);stroke-opacity:.85;stroke-linejoin:round}
.hp .bar-a{fill:var(--ink);stroke:var(--ink);stroke-width:calc(var(--lw)*.6px)}
.hp .bar-b{fill:var(--paper);stroke:var(--ink);stroke-width:calc(var(--lw)*.6px)}
.hp .north{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*.8px)}
.hp .north-f{fill:var(--ink);stroke:none}
.hp .route{fill:none;stroke:var(--accent);stroke-width:calc(var(--lw)*1.6px);stroke-dasharray:1 5;stroke-linecap:round;stroke-linejoin:round}
.hp .route-halo{fill:none;stroke:var(--paper);stroke-width:calc(var(--lw)*4.5px);stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.75}
.hp .stop{fill:var(--accent);stroke:var(--paper);stroke-width:calc(var(--lw)*1.2px)}
.hp .stop-t{fill:var(--paper);text-anchor:middle;dominant-baseline:central;font-weight:700}
.hp .hit{fill:transparent;stroke:none;cursor:pointer;outline:none}
.hp .hit:hover,.hp .hit:focus-visible,.hp .hit.is-on{fill:var(--accent-fill);stroke:var(--accent);stroke-width:1.5px}
.hp .cat-private{fill:var(--paper)}.hp .cat-commons{fill:var(--accent-fill)}.hp .cat-circulation{fill:var(--paper-2)}.hp .cat-overhead{fill:var(--paper-3)}
.hp .cat-shared-outdoor,.hp .cat-private-outdoor{fill:var(--green-fill)}.hp .cat-void{fill:none}
.hp .slab{fill:var(--paper);stroke:var(--ink);stroke-width:calc(var(--lw)*.8px);stroke-linejoin:round}
.hp .slab-side{fill:var(--paper-3);stroke:var(--ink);stroke-width:calc(var(--lw)*.6px);stroke-linejoin:round}
.hp .ax-line{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.5px)}
.hp .ax-unit{stroke:var(--ink);stroke-width:calc(var(--lw)*.7px);fill:var(--paper)}
.hp .ax-space{stroke:var(--ink-2);stroke-width:calc(var(--lw)*.45px)}
.hp .ground{fill:none;stroke:var(--ink);stroke-width:calc(var(--lw)*1.6px)}
.hp .sec-slab{fill:var(--poche);stroke:none}
.hp .sec-lv{cursor:pointer}
.hp .sec-lv:hover .sec-bg,.hp .sec-lv:focus-visible .sec-bg{fill:var(--accent-fill)}
.hp .sec-lv.is-on .sec-bg{stroke:var(--accent);stroke-width:2px}
.hp .sec-mark{fill:var(--accent);stroke:none;display:none}.hp .sec-lv.is-on .sec-mark{display:inline}
.hp .sec-lv:focus-visible{outline:none}.hp .sec-lv:focus-visible .sec-bg{stroke:var(--accent);stroke-width:1.5px}
.hp .sec-bg{fill:transparent}
.hp .fig{fill:var(--ink);stroke:none}
.hp .f .ft{fill:var(--ink-2);stroke:none;font-family:var(--font-ui)}
.hp .ghost{fill:var(--green-wash);stroke:var(--green);stroke-width:calc(var(--lw)*.6px);stroke-dasharray:5 4;stroke-opacity:.7}
.hp .g-ghost{opacity:.6}
.hp .ghost-t{fill:var(--green);font-family:var(--font-display);font-style:italic;text-anchor:middle}
.hp .void-line{fill:none;stroke:var(--ink-2);stroke-width:calc(var(--lw)*.7px);stroke-dasharray:7 3}
.hp .sight{fill:none;stroke:var(--water);stroke-width:calc(var(--lw)*.55px);stroke-dasharray:2.5 3;stroke-opacity:.75}
.hp .sight-no{fill:none;stroke:var(--accent);stroke-width:calc(var(--lw)*.45px);stroke-dasharray:1 4;stroke-opacity:.5}
.hp .sight-fan{fill:var(--water-fill);stroke:none;fill-opacity:.35}
.hp .sight-eye{fill:var(--water);stroke:var(--paper);stroke-width:calc(var(--lw)*1px)}
.hp .sight-t{fill:var(--water);font-weight:600;text-anchor:middle}
.hp .col-ghost{fill:none;stroke:var(--ink-3);stroke-width:calc(var(--lw)*.6px)}
.hp .lv-cap{font-family:var(--font-display);font-weight:600;fill:var(--ink)}
.hp .lv-sub{fill:var(--ink-2)}
.hp .side-name{fill:var(--ink-2);text-anchor:middle;font-weight:500;letter-spacing:.08em;text-transform:uppercase}
.hp .shade-cell{fill:var(--ink);fill-opacity:.34;stroke:none}
.hp .sun-cell{fill:#e8b23c;fill-opacity:.5;stroke:none}
.hp .roof-cell{fill:var(--ink);fill-opacity:.12;stroke:none}
.hp .sun-mass{fill:var(--paper-3);stroke:var(--ink);stroke-width:calc(var(--lw)*.7px)}
.hp .sun-arrow{fill:none;stroke:#c8901a;stroke-width:calc(var(--lw)*1.3px);stroke-linecap:round}
.hp .cat-open{fill:var(--paper-2)}
.hp .cat-covered{fill:var(--green-wash)}
.hp .car{fill:var(--paper);stroke:var(--ink-2);stroke-width:calc(var(--lw)*.6px)}
`;

function hatchDefs(id, ppm) {
  const w = (px) => u(px / ppm); // a line weight in metres that reads as px on screen at the nominal scale
  const P = (name, size, body, rot = 0) => `<pattern id="${id}-${name}" width="${u(size)}" height="${u(size)}" patternUnits="userSpaceOnUse"${rot ? ` patternTransform="rotate(${rot})"` : ''}>${body}</pattern>`;
  const tile = Math.max(0.3, 5 / ppm), deck = Math.max(0.15, 3.2 / ppm), stip = Math.max(0.5, 7 / ppm);
  return `<defs>`
    + P('tile', tile, `<path d="M0 0H${u(tile)}M0 0V${u(tile)}" fill="none" stroke="var(--water)" stroke-opacity=".5" stroke-width="${w(0.5)}"/>`)
    + P('deckh', deck, `<path d="M0 0H${u(deck)}" fill="none" stroke="var(--ink-3)" stroke-width="${w(0.8)}"/>`)
    + P('deckv', deck, `<path d="M0 0V${u(deck)}" fill="none" stroke="var(--ink-3)" stroke-width="${w(0.8)}"/>`)
    + P('stip', stip, `<circle cx="${u(stip * 0.25)}" cy="${u(stip * 0.3)}" r="${w(0.55)}" fill="var(--green)" fill-opacity=".55"/><circle cx="${u(stip * 0.72)}" cy="${u(stip * 0.78)}" r="${w(0.45)}" fill="var(--green)" fill-opacity=".45"/>`)
    + P('riser', Math.max(0.2, 4 / ppm), `<path d="M0 0V${u(1)}" fill="none" stroke="var(--ink-3)" stroke-width="${w(0.7)}"/>`, 45)
    + P('earth', Math.max(0.5, 7 / ppm), `<path d="M0 0V${u(2)}" fill="none" stroke="var(--ink-2)" stroke-width="${w(0.7)}"/>`, 45)
    + P('void', Math.max(0.9, 13 / ppm), `<path d="M0 0V${u(3)}" fill="none" stroke="var(--ink-3)" stroke-width="${w(0.6)}" stroke-dasharray="${w(5)} ${w(4)}"/>`, 45)
    + P('cover', Math.max(0.5, 7 / ppm), `<path d="M0 0V${u(2)}" fill="none" stroke="var(--green)" stroke-opacity=".5" stroke-width="${w(0.6)}"/>`, -45)
    + `</defs>`;
}

// ---------------------------------------------------------------- walls and openings

const TH = { ext: 0.3, int: 0.12, cint: 0.18 };

function openingsOn(wall, openings) {
  const len = dist(wall.a, wall.b);
  const ux = (wall.b[0] - wall.a[0]) / len, uy = (wall.b[1] - wall.a[1]) / len;
  const out = [];
  for (const o of openings) {
    const off = (p) => Math.abs((p[0] - wall.a[0]) * uy - (p[1] - wall.a[1]) * ux);
    if (off(o.p1) > 0.02 || off(o.p2) > 0.02) continue;
    let t1 = (o.p1[0] - wall.a[0]) * ux + (o.p1[1] - wall.a[1]) * uy, t2 = (o.p2[0] - wall.a[0]) * ux + (o.p2[1] - wall.a[1]) * uy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t2 < 0.01 || t1 > len - 0.01) continue;
    out.push([Math.max(0, t1), Math.min(len, t2)]);
    o._th = wall.th;
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/**
 * Walls as poché. Each wall is a rectangle on its centre line. Where walls meet square (or run on in line) each is carried half a
 * thickness past the corner, as always. Where they meet at any other angle the rectangles stop at the corner and the open side of
 * the joint is filled with a mitre: the quadrilateral out to where the two outer faces meet (a bevel if that point is more than
 * 2.5 thicknesses away, as at a very sharp corner). So a 16 degree joint or a triangular room draws a clean corner.
 */
function drawWalls(walls, openings, thInt = TH.int) {
  let poche = '', rails = '', lines = '', open = '';
  const K = (q) => `${Math.round(q[0] * 500)},${Math.round(q[1] * 500)}`;
  const ends = new Map();
  for (const w of walls) {
    if (w.type !== 'ext' && w.type !== 'int') continue;
    const len = dist(w.a, w.b);
    if (len < 1e-6) continue;
    w.th = w.type === 'ext' ? TH.ext : thInt;
    const d = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len];
    for (const [key, v, dir] of [['a', w.a, d], ['b', w.b, [-d[0], -d[1]]]]) { const k = K(v); (ends.get(k) || ends.set(k, []).get(k)).push({ w, key, v, dir, th: w.th }); }
  }
  // a corner is skew when two of its walls are neither in line nor square to each other
  for (const list of ends.values()) {
    if (list.length < 2) continue;
    let skew = false;
    for (let i = 0; i < list.length && !skew; i++) for (let j = i + 1; j < list.length; j++) {
      const cr = Math.abs(list[i].dir[0] * list[j].dir[1] - list[i].dir[1] * list[j].dir[0]), dt = Math.abs(list[i].dir[0] * list[j].dir[0] + list[i].dir[1] * list[j].dir[1]);
      if (cr > 0.02 && dt > 0.02) { skew = true; break; }
    }
    if (!skew) continue;
    for (const e of list) e.w['skew_' + e.key] = true;
    const srt = list.slice().sort((p, q) => Math.atan2(p.dir[1], p.dir[0]) - Math.atan2(q.dir[1], q.dir[0]));
    for (let i = 0; i < srt.length; i++) {
      const p = srt[i], q = srt[(i + 1) % srt.length];
      let phi = Math.atan2(q.dir[1], q.dir[0]) - Math.atan2(p.dir[1], p.dir[0]);
      if (srt.length === 1 || phi <= 0) phi += 2 * Math.PI;
      if (phi <= Math.PI + 0.02) continue; // the two rectangles already meet or overlap on this side
      const V = p.v;
      const c1 = [V[0] - p.dir[1] * p.th / 2, V[1] + p.dir[0] * p.th / 2], c2 = [V[0] + q.dir[1] * q.th / 2, V[1] - q.dir[0] * q.th / 2];
      const X = lineMeet(c1, p.dir, c2, q.dir);
      const poly = X && dist(X, V) <= 2.5 * Math.max(p.th, q.th) ? [V, c1, X, c2] : [V, c1, c2];
      poche += 'M' + poly.map(([x, y]) => `${u(x)} ${u(y)}`).join('L') + 'Z';
    }
  }
  for (const w of walls) {
    const len = dist(w.a, w.b);
    if (len < 1e-6) continue;
    const ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len, nx = -uy, ny = ux;
    if (w.type === 'ext' || w.type === 'int') {
      const th = w.th;
      const gaps = openingsOn(w, openings);
      let t = w.skew_a ? 0 : -th / 2;
      const piece = (t1, t2) => {
        if (t2 - t1 < 0.01) return;
        const p = [[w.a[0] + ux * t1 + nx * th / 2, w.a[1] + uy * t1 + ny * th / 2], [w.a[0] + ux * t2 + nx * th / 2, w.a[1] + uy * t2 + ny * th / 2],
          [w.a[0] + ux * t2 - nx * th / 2, w.a[1] + uy * t2 - ny * th / 2], [w.a[0] + ux * t1 - nx * th / 2, w.a[1] + uy * t1 - ny * th / 2]];
        poche += 'M' + p.map(([x, y]) => `${u(x)} ${u(y)}`).join('L') + 'Z';
      };
      for (const [g1, g2] of gaps) { piece(t, g1); t = g2; }
      piece(t, len + (w.skew_b ? 0 : th / 2));
    } else if (w.type === 'rail') {
      w.th = 0.1;
      const gaps = openingsOn(w, openings);
      let t = 0;
      const seg = (t1, t2) => { if (t2 - t1 > 0.01) for (const o of [0, 0.09]) rails += `M${u(w.a[0] + ux * t1 + nx * o)} ${u(w.a[1] + uy * t1 + ny * o)}L${u(w.a[0] + ux * t2 + nx * o)} ${u(w.a[1] + uy * t2 + ny * o)}`; };
      for (const [g1, g2] of gaps) { seg(t, g1); t = g2; }
      seg(t, len);
    } else if (w.type === 'line') lines += `M${u(w.a[0])} ${u(w.a[1])}L${u(w.b[0])} ${u(w.b[1])}`;
    else open += `M${u(w.a[0])} ${u(w.a[1])}L${u(w.b[0])} ${u(w.b[1])}`;
  }
  return { poche: poche ? `<path class="poche" d="${poche}"/>` : '', rails: (rails ? `<path class="rail" d="${rails}"/>` : '') + (lines ? `<path class="thin" d="${lines}"/>` : ''), open: open ? `<path class="dash" d="${open}"/>` : '' };
}

function drawWindow(w) {
  const th = w._th || TH.ext, nx = w.n[0], ny = w.n[1];
  const q = (p, o) => `${u(p[0] + nx * o)} ${u(p[1] + ny * o)}`;
  const h = th / 2;
  let s = `<path class="win-bg" d="M${q(w.p1, h)}L${q(w.p2, h)}L${q(w.p2, -h)}L${q(w.p1, -h)}Z"/>`;
  s += `<path class="win" d="M${q(w.p1, h)}L${q(w.p2, h)}M${q(w.p1, -h)}L${q(w.p2, -h)}M${q(w.p1, h)}L${q(w.p1, -h)}M${q(w.p2, h)}L${q(w.p2, -h)}"/>`;
  s += `<path class="win-glass" d="M${q(w.p1, 0)}L${q(w.p2, 0)}"${w.kind === 'high' ? ' stroke-dasharray="4 3"' : ''}/>`;
  if (w.kind === 'full') s += `<path class="win" d="M${q(w.p1, h * 0.45)}L${q(w.p2, h * 0.45)}"/>`;
  return s;
}

function drawDoor(d, outline) {
  const th = d._th || TH.int, h = th / 2;
  const nx = d.n[0], ny = d.n[1];
  const H = d.hinge === 'end' ? d.p2 : d.p1, O = d.hinge === 'end' ? d.p1 : d.p2;
  const ux = (O[0] - H[0]) / d.w, uy = (O[1] - H[1]) / d.w;
  const P = (x, y) => `${u(x)} ${u(y)}`;
  const px = -uy, py = ux; // across the wall
  let s = `<path class="win-bg" d="M${P(H[0] + px * h, H[1] + py * h)}L${P(O[0] + px * h, O[1] + py * h)}L${P(O[0] - px * h, O[1] - py * h)}L${P(H[0] - px * h, H[1] - py * h)}Z"/>`;
  const jambs = `<path class="win" d="M${P(H[0] + px * h, H[1] + py * h)}L${P(H[0] - px * h, H[1] - py * h)}M${P(O[0] + px * h, O[1] + py * h)}L${P(O[0] - px * h, O[1] - py * h)}"/>`;
  const leaf = (hx, hy, vx, vy, w) => {
    const ex = hx + nx * w, ey = hy + ny * w, ox = hx + vx * w, oy = hy + vy * w;
    const sweep = vx * ny - vy * nx > 0 ? 0 : 1;
    return `<path class="door-arc" d="M${P(ex, ey)}A${u(w)} ${u(w)} 0 0 ${sweep} ${P(ox, oy)}"/><path class="door" d="M${P(hx, hy)}L${P(ex, ey)}"/>`;
  };
  if (d.kind === 'hinged') s += jambs + leaf(H[0], H[1], ux, uy, d.w);
  else if (d.kind === 'double') s += jambs + leaf(H[0], H[1], ux, uy, d.w / 2) + leaf(O[0], O[1], -ux, -uy, d.w / 2);
  else if (d.kind === 'sliding' || d.kind === 'pocket') {
    const o = h + 0.045;
    s += jambs + `<path class="door" d="M${P(H[0] - ux * d.w * 0.5 + nx * o, H[1] - uy * d.w * 0.5 + ny * o)}L${P(H[0] + ux * d.w * 0.5 + nx * o, H[1] + uy * d.w * 0.5 + ny * o)}"/>`
      + `<path class="door-arc" stroke-dasharray="2 2" d="M${P(H[0] + ux * d.w * 0.5, H[1] + uy * d.w * 0.5)}L${P(O[0], O[1])}"/>`;
  } else if (d.kind === 'glazed') {
    const m = [(H[0] + O[0]) / 2, (H[1] + O[1]) / 2];
    s += jambs + `<path class="win" d="M${P(H[0] + px * h, H[1] + py * h)}L${P(O[0] + px * h, O[1] + py * h)}M${P(H[0] - px * h, H[1] - py * h)}L${P(O[0] - px * h, O[1] - py * h)}"/>`
      + `<path class="win-glass" d="M${P(H[0] + px * 0.03, H[1] + py * 0.03)}L${P(m[0] + ux * 0.15 + px * 0.03, m[1] + uy * 0.15 + py * 0.03)}M${P(m[0] - ux * 0.15 - px * 0.03, m[1] - uy * 0.15 - py * 0.03)}L${P(O[0] - px * 0.03, O[1] - py * 0.03)}"/>`;
  } else s += `<path class="dash" d="M${P(H[0], H[1])}L${P(O[0], O[1])}"/>`;
  if (d.entry && outline) {
    // a small terracotta arrow outside the front door
    let ox = -nx, oy = -ny;
    const c = d.c;
    if (pointInPoly([c[0] + ox * 0.3, c[1] + oy * 0.3], outline, { strict: true })) { ox = -ox; oy = -oy; }
    const b = [c[0] + ox * 0.75, c[1] + oy * 0.75], t = [c[0] + ox * 0.3, c[1] + oy * 0.3];
    s += `<path class="door-entry" d="M${P(t[0], t[1])}L${P(b[0] + ux * 0.22, b[1] + uy * 0.22)}L${P(b[0] - ux * 0.22, b[1] - uy * 0.22)}Z"/>`;
  }
  return s;
}

// ---------------------------------------------------------------- room tones, cores, planting

function roomTone(r, id, polys) {
  const T = r.T || {};
  const d = pathOf(polys);
  let cls = 'rm', extra = '';
  if (T.wet) extra = `<path class="tone" d="${d}" fill="url(#${id}-tile)"/>`;
  else if (r.type === 'pv') cls = 'rm rm-over';
  else if (T.garden) { cls = 'rm rm-garden'; extra = `<path class="tone" d="${d}" fill="url(#${id}-stip)"/>`; }
  else if (r.void || r.cat === 'void') return `<path class="tone" d="${d}" fill="url(#${id}-void)"/><path class="void-line" d="${d}"/>`;
  else if (r.outdoor || r.open) { const b = r.bbox; cls = r.open ? 'rm rm-circ' : 'rm'; extra = `<path class="tone" d="${d}" fill="url(#${id}-${b.w >= b.h ? 'deckv' : 'deckh'})"/>`; }
  else if (r.cat === 'circulation' || r.type === 'hall' || r.type === 'entry') cls = 'rm rm-circ';
  else if (r.cat === 'overhead') { cls = 'rm rm-over'; }
  return `<path class="${cls}" d="${d}"/>${extra}`;
}

const rotPt = (deg, o) => { const r = (deg * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r); return ([x, y]) => [o[0] + (x - o[0]) * cs - (y - o[1]) * sn, o[1] + (x - o[0]) * sn + (y - o[1]) * cs]; };
function drawCore(c, id) {
  if (!c._local && !isOrtho(c.poly)) {
    // a core (or a home's own stair) standing at an angle: drawn in its own frame, long side level, then turned into place;
    // one that is not a rectangle (a stair in a triangular joint) is clipped to its outline
    const o = obb(c.poly), local = c.poly.map(rotPt(-o.angle, o.c));
    const lb = bbox(local), inner = drawCore({ ...c, poly: local, bbox: lb, _local: true }, id);
    const cid = `${id}-cc${++_uid}`;
    const clip = isRectAny(c.poly) ? '' : `<clipPath id="${cid}"><path d="${pathOf([local])}"/></clipPath>`;
    return `<g class="g-core-turned" transform="rotate(${round(o.angle, 3)} ${u(o.c[0])} ${u(o.c[1])})"${clip ? ` clip-path="url(#${cid})"` : ''}>${clip}${inner}</g>`;
  }
  const b = c.bbox, long = b.w >= b.h;
  let s = `<path class="rm ${c.kind === 'riser' ? 'rm-over' : 'rm-circ'}" d="${pathOf([c.poly])}"/>`;
  if (c.kind === 'stair') {
    const L = long ? b.w : b.h, k = Math.max(4, Math.round((L - 1.2) / 0.28));
    let d = '';
    for (let i = 0; i <= k; i++) {
      const t = 0.6 + (i / k) * (L - 1.2);
      d += long ? `M${u(b.x0 + t)} ${u(b.y0)}V${u(b.y1)}` : `M${u(b.x0)} ${u(b.y0 + t)}H${u(b.x1)}`;
    }
    d += long ? `M${u(b.x0 + 0.6)} ${u(b.y0 + b.h / 2)}H${u(b.x1 - 0.6)}` : `M${u(b.x0 + b.w / 2)} ${u(b.y0 + 0.6)}V${u(b.y1 - 0.6)}`;
    s += `<path class="thin" d="${d}"/>`;
    // direction arrow on one flight
    const a = long ? [[b.x0 + 0.8, b.y0 + b.h * 0.25], [b.x1 - 0.9, b.y0 + b.h * 0.25]] : [[b.x0 + b.w * 0.25, b.y1 - 0.8], [b.x0 + b.w * 0.25, b.y0 + 0.9]];
    const dx = Math.sign(a[1][0] - a[0][0]), dy = Math.sign(a[1][1] - a[0][1]);
    s += `<path class="rail" d="M${u(a[0][0])} ${u(a[0][1])}L${u(a[1][0])} ${u(a[1][1])}M${u(a[1][0] - dx * 0.25 - dy * 0.14)} ${u(a[1][1] - dy * 0.25 - dx * 0.14)}L${u(a[1][0])} ${u(a[1][1])}L${u(a[1][0] - dx * 0.25 + dy * 0.14)} ${u(a[1][1] - dy * 0.25 + dx * 0.14)}"/>`;
    if (c.refuge) { const q = long ? [b.x0 + 0.12, b.y0 + b.h / 2 + 0.1] : [b.x0 + b.w / 2 + 0.1, b.y0 + 0.12]; s += `<rect class="turn" style="fill:none;stroke:var(--accent);stroke-dasharray:3 2" x="${u(q[0])}" y="${u(q[1])}" width="${u(Math.min(0.9, b.w / 2 - 0.2))}" height="${u(Math.min(0.9, b.h / 2 - 0.2))}"/>`; }
  } else if (c.kind === 'lift') {
    // each car is drawn at its true internal size, so a bed lift reads as a bed lift
    const k = Math.max(1, c.cars || 1);
    for (let i = 0; i < k; i++) {
      const r = long ? [b.x0 + (i / k) * b.w, b.y0, b.w / k, b.h] : [b.x0, b.y0 + (i / k) * b.h, b.w, b.h / k];
      let [cw, cd] = c.car || [1.1, 1.4];
      if ((r[2] >= r[3]) !== (cw >= cd)) [cw, cd] = [cd, cw];
      cw = Math.min(cw, r[2] - 0.3); cd = Math.min(cd, r[3] - 0.3);
      const x = r[0] + (r[2] - cw) / 2, y = r[1] + (r[3] - cd) / 2;
      s += `<rect class="car" x="${u(x)}" y="${u(y)}" width="${u(cw)}" height="${u(cd)}"/>`;
      if (c.use === 'goods') s += `<path class="hair" d="M${u(x)} ${u(y)}L${u(x + cw)} ${u(y + cd)}"/><path class="thin" d="M${u(x + cw * 0.2)} ${u(y + cd * 0.5)}H${u(x + cw * 0.8)}M${u(x + cw * 0.5)} ${u(y + cd * 0.25)}V${u(y + cd * 0.75)}"/>`
        + (c.through ? `<path class="rail" d="M${u(x + cw * 0.2)} ${u(y)}H${u(x + cw * 0.8)}M${u(x + cw * 0.2)} ${u(y + cd)}H${u(x + cw * 0.8)}"/>` : '');
      else if (c.use === 'robot') s += `<g class="f" transform="translate(${u(x + cw / 2 - 0.25)} ${u(y + cd / 2 - 0.275)}) scale(${S})">${drawFurniture({ kind: 'robot', w: 0.5, d: 0.55, m: [1, 0, 0, 1, 0, 0], lib: {} }).replace(/^<g[^>]*>|<\/g>$/g, '')}</g>`;
      else s += `<path class="hair" d="M${u(x)} ${u(y)}L${u(x + cw)} ${u(y + cd)}M${u(x + cw)} ${u(y)}L${u(x)} ${u(y + cd)}"/>`;
      if (c.evac) s += `<circle cx="${u(x + cw - 0.2)}" cy="${u(y + 0.2)}" r="${u(0.1)}" fill="var(--accent)"/>`;
      if (i) s += long ? `<path class="thin" d="M${u(r[0])} ${u(b.y0)}V${u(b.y1)}"/>` : `<path class="thin" d="M${u(b.x0)} ${u(r[1])}H${u(b.x1)}"/>`;
    }
  } else s += `<path class="tone" d="${pathOf([c.poly])}" fill="url(#${id}-riser)"/>`;
  return s;
}

const hash = (str) => { let h = 7; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) % 99991; return h; };

/** Scatter soft planting through a garden space, thicker near its edges, clear of furniture. */
function autoPlanting(sp, furniture, density = 1) {
  if (sp.planting === false) return '';
  const T = sp.T || {};
  if (!T.garden && !sp.planting) return '';
  const k = typeof sp.planting === 'number' ? sp.planting : 1;
  const rnd = rng(hash(sp.id) + sp.area);
  const polys = sp.parts || [sp.poly];
  const blocks = furniture.filter((it) => !it.lib.free || it.lib.plant).map((it) => bbox(it.poly));
  const want = Math.min(70, Math.round(sp.area * 0.05 * k * density));
  let s = '', placed = [], tries = 0;
  const b = sp.bbox;
  while (placed.length < want && tries++ < want * 30) {
    const p = [b.x0 + rnd() * b.w, b.y0 + rnd() * b.h];
    const poly = polys.find((q) => pointInPoly(p, q, { strict: true }));
    if (!poly) continue;
    let edge = Infinity;
    for (let i = 0; i < poly.length; i++) edge = Math.min(edge, segDist(p, poly[i], poly[(i + 1) % poly.length]));
    const big = sp.outdoor && sp.area > 60 && rnd() < 0.22;
    const r = big ? 1.1 + rnd() * 0.9 : 0.35 + rnd() * 0.5;
    if (edge < r * 0.8 + 0.1) continue;
    if (rnd() > Math.max(0.12, 1 - edge / 3.2)) continue; // favour the edges, keep the middle open
    if (blocks.some((q) => p[0] > q.x0 - r - 0.3 && p[0] < q.x1 + r + 0.3 && p[1] > q.y0 - r - 0.3 && p[1] < q.y1 + r + 0.3)) continue;
    if (placed.some((q) => dist(q.p, p) < (q.r + r) * 0.75)) continue;
    placed.push({ p, r });
    s += big ? tree(p[0], p[1], r, rnd) : clump(p[0], p[1], r, rnd, 2);
  }
  return s ? `<g class="f f-plant" transform="scale(${S})">${s}</g>` : '';
}

// ---------------------------------------------------------------- text and labels

const CW = 0.54; // average glyph width in em for Inter Tight and its fallbacks (a little generous)
const textW = (str, fs) => str.length * fs * CW;
const areaText = (a) => `${a >= 100 ? Math.round(a) : round(a, 1).toFixed(1)} m²`;

function wrap2(name) {
  const words = name.split(' ');
  if (words.length < 2) return null;
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const m = Math.max(a.length, b.length);
    if (!best || m < best.m) best = { m, lines: [a, b] };
  }
  return best.lines;
}

const boxesHit = (a, b, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;
const interArea = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/**
 * Fit labels into rooms. reqs: [{name, area, note, polys, bbox, blocks:[bbox], edgeSide}]
 * Strategy per room: one line, then wrapped, then smaller, then name only; failing all of those a leader
 * to the margin if the room is on the edge of the drawing, else a numbered key with a legend entry.
 * Returns { svg, boxes, keys }.
 */
function fitLabels(reqs, ctx) {
  const { ppm, bounds } = ctx;
  const fs0 = (ctx.fontPx || 10.5) / ppm, placed = ctx.placed || [], keys = ctx.keys || [];
  let svg = '', halo = '';
  const order = reqs.slice().sort((a, b) => b.area - a.area);
  const layouts = (r, fs0r) => {
    const w2 = wrap2(r.name), out = [];
    const mk = (scale, lines, withArea, withNote, lim) => {
      const fs = fs0r * scale, fa = fs * 0.88;
      const rows = lines.map((t) => ({ t, fs, cls: 'lb-name' }));
      if (withArea && r.showArea !== false) rows.push({ t: areaText(r.area), fs: fa, cls: 'lb-area' });
      if (withNote && r.note) rows.push({ t: r.note, fs: fa, cls: 'lb-note' });
      const w = Math.max(...rows.map((q) => textW(q.t, q.fs))) + fs * 0.5;
      const h = rows.reduce((s, q) => s + q.fs * 1.24, 0) + fs * 0.2;
      out.push({ rows, w, h, lim, fs });
    };
    if (r.note) { mk(1, [r.name], true, true, 0.3); if (w2) mk(1, w2, true, true, 0.3); }
    mk(1, [r.name], true, false, 0.3);
    if (w2) mk(1, w2, true, false, 0.3);
    mk(0.88, [r.name], true, false, 0.4);
    if (w2) mk(0.88, w2, true, false, 0.4);
    if (w2) mk(0.78, w2, true, false, 0.55);
    mk(0.88, [r.name], false, false, 0.6);
    mk(0.78, [r.name], false, false, 1);
    if (w2) mk(0.78, w2, false, false, 1);
    return out;
  };
  const inside = (box, polys, pad) => {
    const ps = [[box.x0 - pad, box.y0 - pad], [box.x1 + pad, box.y0 - pad], [box.x1 + pad, box.y1 + pad], [box.x0 - pad, box.y1 + pad], [(box.x0 + box.x1) / 2, box.y0 - pad], [(box.x0 + box.x1) / 2, box.y1 + pad]];
    return polys.some((p) => ps.every((q) => pointInPoly(q, p)));
  };
  const emit = (L, cx, cy, ang = 0) => {
    let y = cy - L.h / 2 + L.fs * 0.1, s = '';
    for (const q of L.rows) {
      y += q.fs * 1.24;
      // a label in a room that stands at an angle is set along the room: laid out in the room's own frame, then turned with it
      const at = `x="${u(cx)}" y="${u(y - q.fs * 0.3)}" font-size="${u(q.fs)}"${ang ? ` transform="rotate(${round(ang, 3)})"` : ''}`;
      halo += `<text class="lb lb-h ${q.cls}" ${at} stroke-width="${u(q.fs * 0.36)}">${esc(q.t)}</text>`;
      s += `<text class="lb ${q.cls}" ${at}>${esc(q.t)}</text>`;
    }
    return s;
  };
  for (const r of order) {
    const fsr = fs0 * (r.scale || 1);
    let done = false;
    const c0 = r.at || centroid(r.polys.slice().sort((a, b) => polyArea(b) - polyArea(a))[0]);
    // r.angle: the room stands at that angle (degrees clockwise). The search runs in the room's own frame (turned back about the
    // origin); boxes are compared with those already placed by their bounding boxes on the sheet.
    const ang = r.angle || 0;
    const back = ang ? rotPt(-ang, [0, 0]) : null, fwd = ang ? rotPt(ang, [0, 0]) : null;
    const polysL = ang ? r.polys.map((q) => q.map(back)) : r.polys;
    const bL = ang ? bbox(polysL.flat()) : r.bbox, c0L = ang ? back(c0) : c0;
    const blocksL = ang ? (r.blockPolys || []).map((q) => bbox(q.map(back))) : r.blocks || [];
    const onSheet = (box) => (ang ? bbox([[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]].map(fwd)) : box);
    for (const L of layouts(r, fsr)) {
      const b = bL, pad = Math.min(0.12, fsr * 0.25);
      if (L.w + 2 * pad > b.w || L.h + 2 * pad > b.h) continue;
      const step = Math.max(0.2, Math.min(b.w, b.h) / 12);
      let best = null;
      for (let y = b.y0 + L.h / 2 + pad; y <= b.y1 - L.h / 2 - pad + 1e-6; y += step) {
        for (let x = b.x0 + L.w / 2 + pad; x <= b.x1 - L.w / 2 - pad + 1e-6; x += step) {
          const box = { x0: x - L.w / 2, y0: y - L.h / 2, x1: x + L.w / 2, y1: y + L.h / 2 };
          if (!inside(box, polysL, pad)) continue;
          const sheetBox = onSheet(box);
          if (placed.some((q) => boxesHit(q, sheetBox, fsr * 0.15))) continue;
          let ov = 0;
          for (const q of blocksL) ov += interArea(q, box);
          const frac = ov / (L.w * L.h);
          const score = frac * 6 + Math.hypot(x - c0L[0], y - c0L[1]) / Math.max(b.w, b.h);
          if (!best || score < best.score) best = { score, frac, x, y, box: sheetBox };
        }
      }
      if (best && best.frac <= L.lim) {
        placed.push(best.box);
        svg += emit(L, best.x, best.y, ang);
        done = true;
        break;
      }
    }
    if (done) continue;
    // an anchor point inside the room for a leader or a key
    const b = r.bbox;
    let anchor = c0, bestD = -1;
    for (let j = 1; j < 6; j++) for (let i = 1; i < 6; i++) {
      const p = [b.x0 + (i / 6) * b.w, b.y0 + (j / 6) * b.h];
      const poly = r.polys.find((q) => pointInPoly(p, q, { strict: true }));
      if (!poly) continue;
      let dd = Infinity;
      for (let e = 0; e < poly.length; e++) dd = Math.min(dd, segDist(p, poly[e], poly[(e + 1) % poly.length]));
      for (const q of r.blocks || []) if (p[0] > q.x0 && p[0] < q.x1 && p[1] > q.y0 && p[1] < q.y1) dd *= 0.3;
      if (dd > bestD) { bestD = dd; anchor = p; }
    }
    // leader to the margin when the room touches the edge of the drawing
    if (bounds && !ctx.noLeaders) {
      const sides = [['W', b.x0 - bounds.x0], ['E', bounds.x1 - b.x1], ['N', b.y0 - bounds.y0], ['S', bounds.y1 - b.y1]].filter((q) => q[1] < 0.05);
      const fs = fsr * 0.88;
      const rows = [{ t: r.name, fs, cls: 'lb-name' }, { t: areaText(r.area), fs: fs * 0.88, cls: 'lb-area' }];
      const L = { rows, w: Math.max(...rows.map((q) => textW(q.t, q.fs))) + fs * 0.4, h: fs * 2.5, fs };
      const off = (ctx.marginOffset || 0) + 14 / ppm;
      for (const [side] of sides) {
        for (const slide of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
          let cx, cy;
          if (side === 'W') { cx = bounds.x0 - off - L.w / 2; cy = anchor[1] + slide * L.h * 1.05; }
          else if (side === 'E') { cx = bounds.x1 + off + L.w / 2; cy = anchor[1] + slide * L.h * 1.05; }
          else if (side === 'N') { cx = anchor[0] + slide * L.w * 1.05; cy = bounds.y0 - off - L.h / 2; }
          else { cx = anchor[0] + slide * L.w * 1.05; cy = bounds.y1 + off + L.h / 2; }
          const box = { x0: cx - L.w / 2, y0: cy - L.h / 2, x1: cx + L.w / 2, y1: cy + L.h / 2 };
          if (placed.some((q) => boxesHit(q, box, fs * 0.2))) continue;
          placed.push(box);
          const end = side === 'W' ? [box.x1, cy] : side === 'E' ? [box.x0, cy] : side === 'N' ? [cx, box.y1] : [cx, box.y0];
          svg += `<path class="leader" d="M${u(anchor[0])} ${u(anchor[1])}L${u(end[0])} ${u(end[1])}"/><circle class="leader-dot" cx="${u(anchor[0])}" cy="${u(anchor[1])}" r="${u(1.8 / ppm)}"/>` + emit(L, cx, cy);
          done = true;
          break;
        }
        if (done) break;
      }
    }
    if (done) continue;
    // numbered key
    const num = keys.length + 1;
    const kr = 6.2 / ppm;
    let kp = anchor;
    const kbox = (p) => ({ x0: p[0] - kr, y0: p[1] - kr, x1: p[0] + kr, y1: p[1] + kr });
    if (placed.some((q) => boxesHit(q, kbox(kp), 0))) {
      // nudge off anything already placed
      outer: for (let rr = 1; rr < 8; rr++) for (let a = 0; a < 8; a++) {
        const p = [anchor[0] + Math.cos(a * 0.785) * rr * kr, anchor[1] + Math.sin(a * 0.785) * rr * kr];
        if (r.polys.some((q) => pointInPoly(p, q, { strict: true })) && !placed.some((q) => boxesHit(q, kbox(p), 0))) { kp = p; break outer; }
      }
    }
    placed.push(kbox(kp));
    keys.push({ num, name: r.name, area: r.area });
    svg += `<circle class="key" cx="${u(kp[0])}" cy="${u(kp[1])}" r="${u(kr)}"/><text class="key-t" x="${u(kp[0])}" y="${u(kp[1])}" font-size="${u(7.6 / ppm)}">${num}</text>`;
  }
  return { svg: halo + svg, boxes: placed, keys };
}

// ---------------------------------------------------------------- sheet furniture

function niceBar(ppm) {
  const target = 96 / ppm;
  const steps = [0.5, 1, 2, 5, 10, 20, 50, 100];
  let L = steps[0];
  for (const s of steps) if (s <= target) L = s;
  return L;
}

function scaleBar(x, y, ppm) {
  const L = niceBar(ppm), h = 4 / ppm, fs = 8.5 / ppm;
  const segs = L >= 5 ? 5 : 4;
  let s = '';
  for (let i = 0; i < segs; i++) s += `<rect class="${i % 2 ? 'bar-b' : 'bar-a'}" x="${u(x + (i / segs) * L)}" y="${u(y)}" width="${u(L / segs)}" height="${u(h)}"/>`;
  s += `<text class="sub" x="${u(x)}" y="${u(y - 4 / ppm)}" font-size="${u(fs)}">0</text><text class="sub" x="${u(x + L)}" y="${u(y - 4 / ppm)}" font-size="${u(fs)}" text-anchor="end">${L} m</text>`;
  return { svg: s, w: L };
}

function northArrow(cx, cy, ppm, deg = 0) {
  const r = 11 / ppm;
  return `<g transform="rotate(${deg} ${u(cx)} ${u(cy)})"><circle class="north" cx="${u(cx)}" cy="${u(cy)}" r="${u(r)}"/>`
    + `<path class="north-f" d="M${u(cx)} ${u(cy - r * 1.35)}L${u(cx + r * 0.42)} ${u(cy + r * 0.55)}L${u(cx)} ${u(cy + r * 0.2)}Z"/>`
    + `<path class="north" d="M${u(cx)} ${u(cy - r * 1.35)}L${u(cx - r * 0.42)} ${u(cy + r * 0.55)}L${u(cx)} ${u(cy + r * 0.2)}"/>`
    + `<text x="${u(cx)}" y="${u(cy - r * 1.6)}" font-size="${u(8.5 / ppm)}" text-anchor="middle" font-weight="600">N</text></g>`;
}

function dimString(points, at, horizontal, ppm, side = -1) {
  // points: sorted coordinates along the axis; at: the offset coordinate of the dimension line
  const fs = 8.5 / ppm, tick = 3.2 / ppm;
  let s = '';
  const a = points[0], b = points[points.length - 1];
  s += horizontal ? `<path class="dim" d="M${u(a)} ${u(at)}H${u(b)}"/>` : `<path class="dim" d="M${u(at)} ${u(a)}V${u(b)}"/>`;
  for (const p of points) {
    const [x, y] = horizontal ? [p, at] : [at, p];
    s += `<path class="dim-tick" d="M${u(x - tick)} ${u(y + tick)}L${u(x + tick)} ${u(y - tick)}"/>`;
    s += horizontal ? `<path class="dim" d="M${u(x)} ${u(at - tick * 1.6)}V${u(at + tick * 1.6)}"/>` : `<path class="dim" d="M${u(at - tick * 1.6)} ${u(y)}H${u(at + tick * 1.6)}"/>`;
  }
  for (let i = 0; i + 1 < points.length; i++) {
    const len = points[i + 1] - points[i], t = round(len, 2).toFixed(len % 1 ? (round(len * 10) % 1 ? 2 : 1) : 1);
    if (textW(t, fs) > len * 0.92) continue;
    const m = (points[i] + points[i + 1]) / 2;
    s += horizontal ? `<text class="dim-t" x="${u(m)}" y="${u(at + side * 4 / ppm)}" font-size="${u(fs)}">${t}</text>`
      : `<text class="dim-t" transform="translate(${u(at + side * 4 / ppm)} ${u(m)}) rotate(-90)" font-size="${u(fs)}">${t}</text>`;
  }
  return s;
}

/** A dimension along a wall at any angle: a line parallel to a-b, `off` metres out along the unit normal n, ticks at both ends, the length written along it. */
function dimAligned(a, b, n, off, ppm) {
  const fs = 8.5 / ppm, tick = 3.2 / ppm, len = dist(a, b);
  if (len < 0.3) return '';
  const p = [a[0] + n[0] * off, a[1] + n[1] * off], q = [b[0] + n[0] * off, b[1] + n[1] * off];
  const d = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  let s = `<path class="dim" d="M${u(p[0])} ${u(p[1])}L${u(q[0])} ${u(q[1])}"/>`;
  for (const v of [p, q]) {
    const t1 = [(d[0] + n[0]) * tick, (d[1] + n[1]) * tick];
    s += `<path class="dim-tick" d="M${u(v[0] - t1[0])} ${u(v[1] - t1[1])}L${u(v[0] + t1[0])} ${u(v[1] + t1[1])}"/><path class="dim" d="M${u(v[0] - n[0] * tick * 1.6)} ${u(v[1] - n[1] * tick * 1.6)}L${u(v[0] + n[0] * tick * 1.6)} ${u(v[1] + n[1] * tick * 1.6)}"/>`;
  }
  const t = round(len, 2).toFixed(len % 1 ? (round(len * 10) % 1 ? 2 : 1) : 1);
  if (textW(t, fs) > len * 0.92) return s;
  let ang = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
  if (ang > 90) ang -= 180; else if (ang <= -90) ang += 180; // never upside down
  const m = [(p[0] + q[0]) / 2 + n[0] * 4 / ppm, (p[1] + q[1]) / 2 + n[1] * 4 / ppm];
  return s + `<text class="dim-t" dominant-baseline="central" transform="translate(${u(m[0])} ${u(m[1])}) rotate(${round(ang, 2)})" font-size="${u(fs)}">${t}</text>`;
}

function uniqSorted(vals, tol = 0.05) {
  const out = [];
  for (const v of vals.slice().sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > tol) out.push(v);
  return out;
}

function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M${u(points[0][0])} ${u(points[0][1])}`;
  for (let i = 0; i + 1 < points.length; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    const k = 0.14;
    d += `C${u(p1[0] + (p2[0] - p0[0]) * k)} ${u(p1[1] + (p2[1] - p0[1]) * k)} ${u(p2[0] - (p3[0] - p1[0]) * k)} ${u(p2[1] - (p3[1] - p1[1]) * k)} ${u(p2[0])} ${u(p2[1])}`;
  }
  return d;
}

/** Route overlay: stops is [{at, via, text, num}] already filtered to this drawing. */
function drawRoute(stops, ppm, placed) {
  if (!stops.length) return '';
  let s = '';
  const runs = [];
  let cur = null;
  for (const st of stops) {
    if (!cur || st.breakBefore) { cur = []; runs.push(cur); }
    for (const v of st.via || []) cur.push(v);
    cur.push(st.at);
  }
  // a leg that retraces an earlier one is drawn a little to one side, so a walk up and down a hall does not tangle
  const seenLegs = new Map();
  const offsetRun = (r) => {
    const out = [];
    for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], c = r[i + 1], len = dist(a, c);
      if (len < 0.05) continue;
      const fwd = a[0] < c[0] - 1e-6 || (Math.abs(a[0] - c[0]) <= 1e-6 && a[1] <= c[1]);
      const p = fwd ? a : c, q = fwd ? c : a;
      const key = `${Math.round(((p[0] + q[0]) / 2) / 0.8)},${Math.round(((p[1] + q[1]) / 2) / 0.8)},${Math.round((Math.atan2(q[1] - p[1], q[0] - p[0]) * 6) / Math.PI)}`;
      const n = seenLegs.get(key) || 0;
      seenLegs.set(key, n + 1);
      const k = n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * Math.max(0.16, 5 / ppm) : 0;
      const nx = -(q[1] - p[1]) / len, ny = (q[0] - p[0]) / len;
      out.push([a[0] + nx * k, a[1] + ny * k], [c[0] + nx * k, c[1] + ny * k]);
    }
    return out.filter((pt, i) => !i || dist(pt, out[i - 1]) > 0.02);
  };
  for (const r0 of runs) { const r = offsetRun(r0); if (r.length > 1) { const d = smoothPath(r); s += `<path class="route-halo" d="${d}"/><path class="route" d="${d}"/>`; } }
  const rr = 7.5 / ppm;
  for (const st of stops) {
    s += `<g><title>${esc(`${st.num}. ${st.time ? st.time + ' ' : ''}${st.text}`)}</title><circle class="stop" cx="${u(st.at[0])}" cy="${u(st.at[1])}" r="${u(rr)}"/><text class="stop-t" x="${u(st.at[0])}" y="${u(st.at[1])}" font-size="${u(8.5 / ppm)}">${st.num}</text></g>`;
    if (placed) placed.push({ x0: st.at[0] - rr, y0: st.at[1] - rr, x1: st.at[0] + rr, y1: st.at[1] + rr, stop: true });
  }
  return `<g class="g-route">${s}</g>`;
}

/** Stops of a building route that fall on one floor, numbered across the whole route. */
export function routeStops(routeObj, floorId) {
  const out = [];
  let prevFloor = null;
  (routeObj?.stops || []).forEach((st, i) => {
    const fl = st.floor ?? null;
    if (floorId == null || fl == null || fl === floorId) out.push({ ...st, num: i + 1, breakBefore: prevFloor !== fl });
    prevFloor = fl;
  });
  return out;
}

/** The size of a room for the readout: its own length and width at whatever angle it stands (a rectangle exactly, any other shape "about"). */
function dimsText(r) {
  const poly = r.poly || (r.parts && r.parts.length === 1 ? r.parts[0] : null);
  if (poly && !isOrtho(poly)) { const o = obb(poly); return isRectAny(poly) ? `${round(o.w, 2)} × ${round(o.h, 2)} m` : `about ${round(o.w, 1)} × ${round(o.h, 1)} m`; }
  return r.isRect ? `${round(r.bbox.w, 2)} × ${round(r.bbox.h, 2)} m` : `about ${round(r.bbox.w, 1)} × ${round(r.bbox.h, 1)} m`;
}

function hitFor(polys, d) {
  const label = `${d.name}, ${round(d.area, 1)} square metres${d.dims ? ', ' + d.dims.replace('×', 'by') : ''}${d.note ? '. ' + d.note : ''}`;
  return `<path class="hit" tabindex="${d.tab ?? -1}" role="img" aria-label="${esc(label)}" data-name="${esc(d.name)}" data-area="${round(d.area, 2)}"${d.dims ? ` data-dims="${esc(d.dims)}"` : ''}${d.note ? ` data-note="${esc(d.note)}"` : ''}${d.unit ? ` data-unit="${esc(d.unit)}"` : ''}${d.kind ? ` data-kind="${esc(d.kind)}"` : ''} d="${pathOf(polys)}"/>`;
}

function svgOpen(id, vb, ppm, opts, label, cls = '') {
  const lw = ppm < 7 ? 0.62 : ppm < 13 ? 0.8 : ppm > 45 ? 1.25 : 1;
  const style = opts.standalone ? `<style>${THEME_CSS}${PLAN_CSS}</style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="hp ${cls}" id="${id}" viewBox="${u(vb.x)} ${u(vb.y)} ${u(vb.w)} ${u(vb.h)}" data-ppm="${round(ppm, 3)}" data-vb="${round(vb.x, 3)} ${round(vb.y, 3)} ${round(vb.w, 3)} ${round(vb.h, 3)}" style="--lw:${lw}" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid meet">${style}<title>${esc(label)}</title>`;
}

/** Solve for pixels per metre so a drawing `wM` metres wide plus fixed pixel margins fills `width` px. */
function solvePpm(opts, wM, hM, marginPx, def) {
  if (opts.pxPerM) return opts.pxPerM;
  if (opts.width) {
    let p = (opts.width - marginPx.x) / wM;
    if (opts.maxHeight) p = Math.min(p, (opts.maxHeight - marginPx.y) / hM);
    return Math.max(1.5, p);
  }
  return def;
}

function titleBlock(vb, ppm, title, sub, keys, north, extra = '') {
  // bottom strip: title and subtitle left; north arrow and scale bar right; key legend above if any
  let s = '';
  const padX = 18 / ppm;
  let y = vb.y + vb.h - 16 / ppm;
  const bar = scaleBar(0, 0, ppm);
  const bx = vb.x + vb.w - padX - bar.w;
  s += `<g transform="translate(${u(bx)} ${u(y - 6 / ppm)})">${bar.svg}</g>`;
  if (north != null) s += northArrow(bx - 26 / ppm, y - 12 / ppm, ppm, north);
  const maxTitle = (vb.w - bar.w - 80 / ppm - 2 * padX);
  let tfs = 17 / ppm;
  while (title.length * tfs * 0.5 > maxTitle && tfs > 11 / ppm) tfs *= 0.94;
  s += `<text class="title" x="${u(vb.x + padX)}" y="${u(y - 14 / ppm)}" font-size="${u(tfs)}">${esc(title)}</text>`;
  if (sub) {
    let sfs = 9.5 / ppm, t = sub;
    const maxCh = Math.floor(maxTitle / (sfs * 0.5));
    if (t.length > maxCh) t = t.slice(0, Math.max(8, maxCh - 1)).replace(/[\s,;·]+\S*$/, '') + '…';
    s += `<text class="sub" x="${u(vb.x + padX)}" y="${u(y)}" font-size="${u(sfs)}">${esc(t)}</text>`;
  }
  return s + extra;
}

/** The `label` of a piece of furniture (f('workbench', x, y, { label: 'Lathe' })), written on it once there is room to read it. */
function furnitureLabels(list, ppm) {
  const fs = Math.max(6.5, Math.min(9, ppm * 0.9)) / ppm;
  let s = '';
  for (const it of list) {
    if (!it.label || Math.max(it.w, it.d) * ppm < 14) continue;
    const c = centroid(it.poly);
    s += `<text class="f-label" x="${u(c[0])}" y="${u(c[1])}" font-size="${u(fs)}" stroke-width="${u(fs * 0.28)}">${esc(it.label)}</text>`;
  }
  return s ? `<g class="g-flabels">${s}</g>` : '';
}
/** Who may be where: a light tone and a broken line round the rooms of each zone, and a line of legend. Drawn only on floors that mix zones. */
const ZONE_NAME = { public: 'Open to the public', residents: 'Residents only', home: 'Part of a home' };
function zoneLayer(spaces, ppm) {
  const zs = [...new Set(spaces.filter((q) => q.cat !== 'void').map((q) => q.zone || 'residents'))];
  if (zs.length < 2 && !zs.includes('public') && !zs.includes('home')) return { svg: '', h: 0, draw: () => '' };
  let svg = '';
  for (const z of zs) { const parts = spaces.filter((q) => q.cat !== 'void' && (q.zone || 'residents') === z && (z !== 'residents' || q.cat === 'commons')).flatMap((q) => q.parts); if (parts.length) svg += `<path class="zone zone-${esc(z)}" d="${pathOf(parts)}"/>`; }
  const fs = 9 / ppm, lh = 16 / ppm;
  return { svg: `<g class="g-zones">${svg}</g>`, h: lh + 6 / ppm, draw: (x, y) => {
    let out = '', tx = x;
    for (const z of zs) { const name = ZONE_NAME[z] || z; out += `<rect class="zone zone-${esc(z)}" x="${u(tx)}" y="${u(y + 3 / ppm)}" width="${u(16 / ppm)}" height="${u(10 / ppm)}"/><text class="legend" x="${u(tx + 22 / ppm)}" y="${u(y + 12 / ppm)}" font-size="${u(fs)}">${esc(name)}</text>`; tx += 22 / ppm + textW(name, fs) + 22 / ppm; }
    return out;
  } };
}
/**
 * The two kinds of shared space: a warm tone on open rooms (the family of the public zone's tone) and a cool one on residents' rooms,
 * each with a fine outline, and a line of legend. Drawn on any floor that has a commons room with `access` declared.
 */
const TIER_NAME = { open: 'Open rooms: neighbours come and go', residents: 'Residents’ rooms: private to the house, re-fitted by vote', undeclared: 'Not yet declared' };
function tierLayer(spaces, ppm) {
  const commons = spaces.filter((q) => q.cat === 'commons');
  if (!commons.some((q) => q.access === 'open' || q.access === 'residents')) return { svg: '', h: 0, draw: () => '' };
  const ks = ['open', 'residents', 'undeclared'].filter((k) => commons.some((q) => (q.access === 'open' || q.access === 'residents' ? q.access : 'undeclared') === k));
  let svg = '';
  for (const k of ks) svg += `<path class="tier tier-${k}" d="${pathOf(commons.filter((q) => (q.access === 'open' || q.access === 'residents' ? q.access : 'undeclared') === k).flatMap((q) => q.parts))}"/>`;
  const fs = 9 / ppm, lh = 16 / ppm;
  return { svg: `<g class="g-tiers">${svg}</g>`, h: lh + 6 / ppm, draw: (x, y) => {
    let out = '', tx = x;
    for (const k of ks) { const name = TIER_NAME[k]; out += `<rect class="tier tier-${k}" x="${u(tx)}" y="${u(y + 3 / ppm)}" width="${u(16 / ppm)}" height="${u(10 / ppm)}"/><text class="legend" x="${u(tx + 22 / ppm)}" y="${u(y + 12 / ppm)}" font-size="${u(fs)}">${esc(name)}</text>`; tx += 22 / ppm + textW(name, fs) + 22 / ppm; }
    return `<g class="g-tier-legend">${out}</g>`;
  } };
}
function legendRows(keys, ppm, widthM) {
  // lay the key legend out in columns; returns {svg(x,y), h}
  if (!keys.length) return { h: 0, draw: () => '' };
  const fs = 9 / ppm, colW = Math.max(...keys.map((k) => textW(`${k.num}  ${k.name}  ${areaText(k.area)}`, fs))) + 22 / ppm;
  const cols = Math.max(1, Math.floor(widthM / colW)), rows = Math.ceil(keys.length / cols), lh = 14 / ppm;
  return {
    h: rows * lh + 10 / ppm,
    draw: (x, y) => keys.map((k, i) => {
      const c = Math.floor(i / rows), r = i % rows, tx = x + c * colW, ty = y + (r + 0.8) * lh;
      return `<circle class="key" cx="${u(tx + 6 / ppm)}" cy="${u(ty - fs * 0.34)}" r="${u(5.6 / ppm)}"/><text class="key-t" x="${u(tx + 6 / ppm)}" y="${u(ty - fs * 0.34)}" font-size="${u(7.2 / ppm)}">${k.num}</text>`
        + `<text class="legend" x="${u(tx + 16 / ppm)}" y="${u(ty)}" font-size="${u(fs)}"><tspan fill="var(--ink)" font-weight="500">${esc(k.name)}</tspan>  ${areaText(k.area)}</text>`;
    }).join(''),
  };
}

// ---------------------------------------------------------------- a unit, drawn in whatever frame it has been resolved into

function unitLayers(un, id, ppm, opts) {
  const openings = [...un.windows, ...un.doors];
  let tones = '', hits = '';
  for (const r of un.rooms) {
    tones += roomTone(r, id, [r.poly]);
    if (r.stair) tones += drawCore({ kind: 'stair', poly: r.poly, bbox: r.bbox }, id);
    if (r.type === 'wintergarden' || r.type === 'garden') tones += autoPlanting({ ...r, parts: [r.poly], planting: r.planting ?? 0.6 }, un.furniture.filter((it) => it.room === r.id));
    hits += hitFor([r.poly], { name: r.name, area: r.area, dims: dimsText(r), note: r.note, unit: opts.unitLabel || '', kind: r.type, tab: opts.tab ?? -1 });
  }
  const walls = drawWalls(un.walls.map((w) => ({ ...w })), openings);
  let op = '';
  for (const w of un.windows) op += drawWindow(w);
  for (const d of un.doors) op += drawDoor(d, un.outline);
  let furn = '';
  if (opts.furniture !== false && ppm >= 8) {
    const show = ppm >= 13 ? un.furniture : un.furniture.filter((it) => it.w * it.d > 0.8 || it.lib.plant);
    furn = `<g class="g-furn">${show.filter((it) => it.kind !== 'turn' || ppm >= 16).map((it) => drawFurniture({ ...it, m: it.m.map((v) => v * S) })).join('')}</g>` + furnitureLabels(show, ppm);
  }
  return { tones, walls, op, furn, hits };
}

function daylightOverlay(un, step = 0.15) {
  // shade everything indoors that is more than 6 m from a window; tint the first 2 m by each window
  const lv = un.part ?? null;
  const wins = unitWindows(un).filter((w) => lv == null || (w.lv ?? 0) === lv).filter((w) => {
    const probe = [w.c[0] + w.n[0] * 0.25, w.c[1] + w.n[1] * 0.25];
    const beyond = un.rooms.find((r) => r.id !== w.room && pointInPoly(probe, r.poly, { strict: true }));
    return !beyond || beyond.outdoor || beyond.type === 'wintergarden' || beyond.void;
  });
  let deep = '', sun = '';
  for (const r of un.rooms.filter((q) => !q.outdoor && !q.void)) {
    const b = r.bbox;
    for (let y = b.y0; y < b.y1 - 1e-6; y += step) {
      let run = null, runS = null;
      const flush = (which) => {
        if (which === 'd' && run) { deep += `M${u(run[0])} ${u(y)}H${u(run[1])}V${u(Math.min(b.y1, y + step))}H${u(run[0])}Z`; run = null; }
        if (which === 's' && runS) { sun += `M${u(runS[0])} ${u(y)}H${u(runS[1])}V${u(Math.min(b.y1, y + step))}H${u(runS[0])}Z`; runS = null; }
      };
      for (let x = b.x0; x < b.x1 - 1e-6; x += step) {
        const c = [x + step / 2, y + step / 2];
        let dd = Infinity;
        if (pointInPoly(c, r.poly)) for (const w of wins) dd = Math.min(dd, segDist(c, w.p1, w.p2)); else dd = NaN;
        const x1 = Math.min(b.x1, x + step);
        if (dd > 6) { if (run) run[1] = x1; else run = [x, x1]; } else flush('d');
        if (dd <= 2.2) { if (runS) runS[1] = x1; else runS = [x, x1]; } else flush('s');
      }
      flush('d'); flush('s');
    }
  }
  return `<g class="g-daylight"><path class="sun" d="${sun}"/><path class="deep" d="${deep}"/></g>`;
}

const boxPoly = (q) => [[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]];
/** The angle labels in a shape should be set at: 0 for anything square to the sheet, else the tilt of its own rectangle (-45 to 45 degrees). */
function labelAngle(poly) {
  if (isOrtho(poly)) return 0;
  const o = obb(poly);
  if (polyArea(poly) < 0.6 * o.w * o.h) return 0; // too far from a rectangle for its long side to mean much
  let a = o.angle;
  if (a > 45) a -= 90; else if (a <= -45) a += 90;
  return Math.abs(a) < 0.5 ? 0 : a;
}
function roomLabelReqs(un, opts = {}) {
  return un.rooms.filter((r) => r.label !== false).map((r) => {
    const furn = un.furniture.filter((it) => it.room === r.id && !it.lib.free);
    const swings = un.doors.filter((d) => (d.kind === 'hinged' || d.kind === 'double') && (d.into === r.id || (d.into == null && d.b === r.id))).map((d) => ({ x0: d.c[0] - d.w * 0.75, y0: d.c[1] - d.w * 0.75, x1: d.c[0] + d.w * 0.75, y1: d.c[1] + d.w * 0.75 }));
    return {
      name: r.void ? (opts.voidName ? opts.voidName(r) : 'Void') : r.label || r.name, area: r.area, note: opts.notes === false ? null : r.note, polys: [r.poly], bbox: r.bbox, showArea: !r.void && !r.stair,
      // labels keep off furniture and off door swings
      blocks: [...furn.map((it) => bbox(it.poly)), ...swings],
      // a home placed at an angle: its labels run along its own walls
      angle: opts.angle ?? labelAngle(r.poly), blockPolys: [...furn.map((it) => it.poly), ...swings.map(boxPoly)],
    };
  }).filter((r) => r.name);
}

/** Sightline overlay: a pale fan to what can be seen, fine dashed rays, an eye at the source. list: results of unitSightline / floorSightline. */
function drawSightlines(list, ppm) {
  let s = '';
  for (const r of list) {
    if (!r || r.error || !r.from) continue;
    const key = (p) => Math.atan2(p[1] - r.from[1], p[0] - r.from[0]);
    const rays = (r.rays || []).slice().sort((a, b) => key(a[1]) - key(b[1]));
    let d = '';
    const stepN = Math.max(1, Math.ceil(rays.length / 26));
    rays.forEach((ry, i) => { if (i % stepN === 0) d += `M${u(ry[0][0])} ${u(ry[0][1])}L${u(ry[1][0])} ${u(ry[1][1])}`; });
    let no = '';
    if (!rays.length) (r.blocked || []).slice(0, 6).forEach((ry) => { no += `M${u(ry[0][0])} ${u(ry[0][1])}L${u(ry[1][0])} ${u(ry[1][1])}`; });
    const title = `${r.name}: ${r.visible ? `${Math.round(r.fraction * 100)}% of ${r.toName} can be seen from ${r.fromName}, the nearest part ${r.distance} m away` : `${r.toName} cannot be seen from ${r.fromName}`}${r.below ? ` (${r.below} level${r.below > 1 ? 's' : ''} below)` : ''}`;
    s += `<g><title>${esc(title)}</title>${d ? `<path class="sight" d="${d}"/>` : ''}${no ? `<path class="sight-no" d="${no}"/>` : ''}<circle class="sight-eye" cx="${u(r.from[0])}" cy="${u(r.from[1])}" r="${u(4.2 / ppm)}"/></g>`;
  }
  return s ? `<g class="g-sight">${s}</g>` : '';
}

/**
 * One dwelling type as a sheet. A home on several levels is drawn as its level plans side by side, the internal stair aligned.
 * opts: width (px the drawing will be shown at) or pxPerM; furniture (true), dims (false), daylight (false),
 * labels (true), notes (true), route (false | true | route id), sight (false: draw the declared sightlines), title (true), standalone (embed the stylesheet).
 */
/**
 * The caption over one level of a home on several levels, counted from its front door: parts run bottom to top, and a walk-down home is
 * entered at its upper level (entryLevel 1), so its other level is the lower one. "Entry level", "Upper level" / "Lower level" for a home on
 * two levels; "Level +1", "Level -1"... beyond that.
 */
export function levelCaption(k, entry, count) {
  if (k === entry) return 'Entry level';
  const d = k - entry;
  if (count === 2) return d > 0 ? 'Upper level' : 'Lower level';
  return `Level ${d > 0 ? '+' : '−'}${Math.abs(d)}`;
}
/**
 * What a floor holds of homes whose front doors are on another floor: the upper levels of walk-up homes entered below, the lower levels of
 * walk-down homes entered above, or both.
 */
export function otherLevelsText(units) {
  const up = units.some((p) => !p.isEntry && p.part > (p.base.entryLevel ?? 0)), down = units.some((p) => !p.isEntry && p.part < (p.base.entryLevel ?? 0));
  return up && down ? 'levels of homes entered from the floors above and below' : down ? 'lower levels of the homes above' : 'upper levels of the homes below';
}
export function renderUnit(b, unitId, opts = {}) {
  const model = resolveBuilding(b);
  const un0 = model.units.get(unitId);
  if (!un0) throw new Error(`renderUnit: no unit "${unitId}"`);
  const id = opts.id || `hp${++_uid}`;
  // lay the levels out left to right, entry level first
  const gapM = 2.6;
  const offs = [];
  let run = 0;
  for (const p of un0.parts) { offs.push(run - (p.bbox.x0 - un0.parts[0].bbox.x0) * 0); run += bbox(un0.frame).w + gapM; }
  const parts = un0.parts.map((p, k) => (k === 0 && un0.parts.length === 1 ? unitPart(un0, 0) : unitPart(transformUnit(un0, translateT(offs[k], 0)), k)));
  const multi = parts.length > 1;
  const fb = bbox(un0.frame);
  const bb = multi ? { x0: fb.x0, y0: fb.y0, x1: fb.x0 + run - gapM, y1: fb.y1, w: run - gapM, h: fb.h } : parts[0].bbox;
  const dimPx = opts.dims ? 46 : 0, capPx = multi ? 22 : 0;
  const mpx = { l: 30 + dimPx, t: 26 + dimPx + capPx, r: 30, b: 76 };
  const ppm = solvePpm(opts, bb.w, bb.h, { x: mpx.l + mpx.r, y: mpx.t + mpx.b }, 30);
  const placed = [];
  let plan = '', hits = '', overlay = '', caps = '';
  const below = (r) => { const dn = un0.parts[r.lv - 1]; const c = centroid(un0.roomById.get(r.id).poly); const q = dn && dn.rooms.find((x) => pointInPoly(c, x.poly)); return q ? `Open to ${q.name.toLowerCase()} below` : 'Void'; };
  parts.forEach((un, k) => {
    const L = unitLayers(un, id, ppm, { ...opts, tab: 0, unitLabel: `Unit ${un.id}${multi ? `, level ${k}` : ''}` });
    plan += `<g class="g-plan" data-level="${k}">${L.tones}${opts.daylight ? daylightOverlay(un) : ''}${L.furn}${L.walls.open}${L.walls.rails}${L.walls.poche}${L.op}</g>`;
    hits += L.hits;
    if (multi) {
      const x = fb.x0 + offs[k];
      caps += `<text class="lv-cap" x="${u(x)}" y="${u(fb.y0 - (dimPx + 10) / ppm)}" font-size="${u(12 / ppm)}">${levelCaption(k, un0.entryLevel ?? 0, parts.length)}</text>`
        + `<text class="lv-sub" x="${u(x + 86 / ppm)}" y="${u(fb.y0 - (dimPx + 10) / ppm)}" font-size="${u(9 / ppm)}">${areaText(un0.partPrivate[k])} · the stair lines up across the two plans</text>`;
    }
  });
  // routes: stops carry lv (the level they are on) in a multi-level home
  const routeObj = opts.route ? un0.routes.find((r) => r.id === opts.route) || un0.routes[0] : null;
  if (routeObj) overlay += drawRoute(routeStops(routeObj, null).map((st) => ({ ...st, at: [st.at[0] + offs[st.lv || 0], st.at[1]], via: (st.via || []).map((v) => [v[0] + offs[st.lv || 0], v[1]]) })), ppm, placed);
  if (opts.sight) overlay += drawSightlines(un0.sightlines.map((sl) => { const r = unitSightline(un0, sl); const dx = offs[r.lv || 0] || 0; const sh = (p) => [p[0] + dx, p[1]]; return r.error ? r : { ...r, from: sh(r.from), rays: r.rays.map((q) => q.map(sh)), blocked: r.blocked.map((q) => q.map(sh)) }; }), ppm);
  let labels = { svg: '', keys: [], boxes: placed };
  if (opts.labels !== false) labels = fitLabels(parts.flatMap((un) => roomLabelReqs(un, { ...opts, voidName: below })), { ppm, bounds: bb, placed, marginOffset: dimPx / ppm, noLeaders: multi });
  let notes = '';
  if (opts.notes !== false && opts.labels !== false) {
    const fs = 9.5 / ppm;
    for (const nt of parts.flatMap((un) => un.notes)) {
      const w = textW(nt.text, fs), box = { x0: nt.at[0] - w / 2, y0: nt.at[1] - fs, x1: nt.at[0] + w / 2, y1: nt.at[1] + fs * 0.4 };
      if (placed.some((q) => boxesHit(q, box, 0))) continue;
      placed.push(box);
      notes += `<text class="lb lb-h lb-note" x="${u(nt.at[0])}" y="${u(nt.at[1])}" font-size="${u(fs)}" stroke-width="${u(fs * 0.3)}">${esc(nt.text)}</text><text class="lb lb-note" x="${u(nt.at[0])}" y="${u(nt.at[1])}" font-size="${u(fs)}">${esc(nt.text)}</text>`;
    }
  }
  let dims = '';
  if (opts.dims) {
    parts.forEach((un, k) => {
      const pb = un.bbox;
      const xs = uniqSorted(un.rooms.filter((r) => Math.abs(r.bbox.y0 - pb.y0) < 0.05).flatMap((r) => [r.bbox.x0, r.bbox.x1]).concat([pb.x0, pb.x1]));
      dims += dimString(xs, pb.y0 - 16 / ppm, true, ppm) + dimString([pb.x0, pb.x1], pb.y0 - 38 / ppm, true, ppm);
      if (k === 0) {
        const ys = uniqSorted(un.rooms.filter((r) => Math.abs(r.bbox.x0 - pb.x0) < 0.05).flatMap((r) => [r.bbox.y0, r.bbox.y1]).concat([pb.y0, pb.y1]));
        dims += dimString(ys, pb.x0 - 16 / ppm, false, ppm) + dimString([pb.y0, pb.y1], pb.x0 - 38 / ppm, false, ppm);
      }
      // walls of the outline that run at an angle get a dimension of their own, set along the wall
      if (!isOrtho(un.outline)) un.outline.forEach((a, i) => {
        const c = un.outline[(i + 1) % un.outline.length];
        if (Math.abs(a[0] - c[0]) < 1e-6 || Math.abs(a[1] - c[1]) < 1e-6) return;
        dims += dimAligned(a, c, outwardNormal(un.outline, a, c), 14 / ppm, ppm);
      });
    });
  }
  // sheet extents: the drawing, anything the labels added, margins, legend and title strip
  let x0 = bb.x0 - mpx.l / ppm, y0 = bb.y0 - mpx.t / ppm, x1 = bb.x1 + mpx.r / ppm, y1 = bb.y1 + 14 / ppm;
  for (const q of labels.boxes) { x0 = Math.min(x0, q.x0 - 8 / ppm); x1 = Math.max(x1, q.x1 + 8 / ppm); y0 = Math.min(y0, q.y0 - 8 / ppm); y1 = Math.max(y1, q.y1 + 8 / ppm); }
  if (opts.debug) Object.assign(opts.debug, { boxes: labels.boxes.filter((q) => !q.stop), keys: labels.keys.slice(), ppm });
  const leg = legendRows(labels.keys, ppm, x1 - x0 - 36 / ppm);
  const vb = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 + leg.h + 62 / ppm };
  const title = opts.title === false ? '' : titleBlock(vb, ppm, opts.titleText || `${un0.name}`, opts.subText || `Unit ${un0.id} · ${areaText(un0.privateArea)} private · ${areaText(un0.outdoorArea)} outdoor · for ${un0.occupants}${multi ? ` · ${parts.length} levels` : ''}${un0.accessible ? ' · step-free' : ''}`, labels.keys, model.north);
  const label = `Plan of unit ${un0.id}, ${un0.name}: ${un0.rooms.length} rooms${multi ? ` on ${parts.length} levels` : ''}, ${round(un0.privateArea, 1)} square metres private`;
  return svgOpen(id, vb, ppm, opts, label, 'hp-unit') + hatchDefs(id, ppm)
    + `<rect class="sheet" x="${u(vb.x)}" y="${u(vb.y)}" width="${u(vb.w)}" height="${u(vb.h)}"/>`
    + plan + `<g class="g-hits">${hits}</g>${overlay}<g class="g-labels">${labels.svg}${notes}${caps}</g><g class="g-dims">${dims}</g>`
    + leg.draw(x0 + 18 / ppm, y1) + title + `</svg>`;
}

// ---------------------------------------------------------------- a floor plate

/**
 * A whole floor. opts as renderUnit, plus: grid (true), route (id of a building route), rooms ('auto' | true | false:
 * label every room inside the units, or just the units), unit (highlight placements of this unit type).
 */
export function renderFloor(b, floorId, opts = {}) {
  const model = resolveBuilding(b);
  const fl = floorView(model, floorId, { level: opts.level ?? null, state: opts.state ?? null });
  if (!fl) throw new Error(`renderFloor: no floor "${floorId}"`);
  const id = opts.id || `hp${++_uid}`;
  const isGround = fl.levelList.includes(0);
  const site = isGround ? model.outdoor : [];
  // upper floors show the gardens of the ground below as a ghost, so a reader keeps their bearings
  const ghosts = isGround || opts.ghost === false ? [] : model.outdoor;
  let bb = fl.bbox;
  if (site.length || ghosts.length) bb = bbox([[bb.x0, bb.y0], [bb.x1, bb.y1], ...[...site, ...ghosts].flatMap((s) => s.parts.flat())]);
  const gridOn = opts.grid !== false && model.grid;
  const gpx = gridOn ? 20 : 0;
  const sideNames = opts.sides !== false && (model.sides || (((model.north % 360) + 360) % 360 !== 0));
  const spx = sideNames ? 16 : 0;
  const mpx = { l: 26 + gpx + spx, t: 24 + gpx + spx, r: 26 + spx, b: 76 };
  const ppm = solvePpm(opts, bb.w, bb.h, { x: mpx.l + mpx.r, y: mpx.t + mpx.b }, 14);
  const furnOn = opts.furniture !== false && ppm >= 5.5;
  let s = '';
  // site
  let siteS = '';
  for (const sp of site) siteS += roomTone(sp, id, sp.parts) + autoPlanting(sp, model.siteFurniture, 0.8);
  if (site.length && furnOn) siteS += `<g class="g-furn">${model.siteFurniture.map((it) => drawFurniture({ ...it, m: it.m.map((v) => v * S) })).join('')}</g>`;
  // plate
  const plate = `<path class="plate-shadow" transform="translate(${u(2.5 / ppm)} ${u(2.5 / ppm)})" d="${pathOf(fl.plate)}"/><path class="plate" d="${pathOf(fl.plate)}"/>`;
  let ghostS = '';
  for (const sp of ghosts) {
    const c = centroid(sp.parts.slice().sort((a, q) => polyArea(q) - polyArea(a))[0]);
    ghostS += `<path class="ghost" d="${pathOf(sp.parts)}"/>` + (ppm >= 3 ? `<text class="ghost-t" x="${u(c[0])}" y="${u(c[1])}" font-size="${u(9.5 / ppm)}">${esc(sp.name)}, below</text>` : '');
  }
  if (ghostS) ghostS = `<g class="g-ghost">${ghostS}</g>`;
  // what a void looks down on: the space or home on the level beneath
  const lvBelow = model.levels.find((l) => l.level === fl.from - 1);
  const voidOver = (sp) => {
    if (sp.name !== sp.T.label) return sp.name;
    const c = centroid(sp.parts[0]);
    const dn = lvBelow && (lvBelow.floor.spaces.find((q) => q.cat !== 'void' && q.parts.some((p) => pointInPoly(c, p))) || lvBelow.floor.units.find((q) => pointInPoly(c, q.outline)));
    const ground = !dn && model.outdoor.find((q) => q.parts.some((p) => pointInPoly(c, p)));
    return dn ? `Void over ${(dn.name || dn.label).toLowerCase()}` : ground ? `Open to ${ground.name.toLowerCase()} below` : sp.T.atrium ? 'Atrium' : 'Void';
  };
  // spaces and cores
  let tones = '', hits = '', plants = '';
  for (const sp of fl.spaces) {
    tones += roomTone(sp, id, sp.parts);
    if (sp.covered === true && sp.outdoor) tones += `<path class="tone" d="${pathOf(sp.parts)}" fill="url(#${id}-cover)"/>`;
    plants += autoPlanting(sp, fl.furniture.filter((it) => it.room === sp.id), ppm < 7 ? 0.6 : 1);
    hits += hitFor(sp.parts, { name: sp.cat === 'void' ? voidOver(sp) : sp.name, area: sp.area, dims: sp.isRect ? dimsText(sp) : '', note: [sp.note, sp.host ? `Host: ${sp.host}` : '', sp.open ? 'Open-air circulation' : '', sp.cat === 'commons' && sp.access === 'open' ? 'An open room: neighbours welcome' : sp.cat === 'commons' && sp.access === 'residents' ? 'A residents’ room' : '', sp._occ ? `Counted for ${sp._occ} people` : ''].filter(Boolean).join('. '), kind: sp.type });
  }
  let cores = '';
  for (const c of fl.cores) { cores += drawCore(c, id); hits += hitFor([c.poly], { name: c.name + (c.cars ? ` (${c.cars} car${c.cars > 1 ? 's' : ''})` : ''), area: c.area, dims: dimsText({ isRect: c.isRect !== false, bbox: c.bbox, poly: c.poly }), kind: c.kind }); }
  const openings = [...fl.windows, ...fl.doors];
  const walls = drawWalls(fl.walls.map((w) => ({ ...w })), openings, TH.cint);
  let op = '';
  for (const w of fl.windows) op += drawWindow(w);
  for (const d of fl.doors) op += drawDoor(d, null);
  let furn = '';
  if (furnOn) {
    // at the default zoom a piece is drawn if it is big enough to read on the sheet (5 px), not by its floor area: a row of WCs, a bench
    // and a basin stay; only what would be a speck is left out
    const show = ppm >= 11 ? fl.furniture : fl.furniture.filter((it) => it.w * it.d > 1.2 || it.lib.plant || it.label || Math.max(it.w, it.d) * ppm >= 5);
    furn = `<g class="g-furn">${show.map((it) => drawFurniture({ ...it, m: it.m.map((v) => v * S) })).join('')}</g>${furnitureLabels(show, ppm)}`;
  }
  // units
  let unitsS = '', unitHits = '';
  const roomLabels = opts.rooms === true || (opts.rooms !== false && ppm >= 12.5);
  const reqs = [];
  for (const p of fl.units) {
    const L = unitLayers(p.unit, id, ppm, { ...opts, furniture: furnOn && ppm >= 8, unitLabel: p.label + (p.base.nLevels > 1 ? ` (level ${p.part} of ${p.base.nLevels})` : '') });
    unitsS += `<g class="g-unit" data-unit="${esc(p.base.id)}">${L.tones}${opts.daylight ? daylightOverlay(p.unit, 0.4) : ''}${L.furn}${L.walls.open}${L.walls.rails}${L.walls.poche}${L.op}</g>`;
    unitHits += L.hits;
    if (roomLabels) reqs.push(...roomLabelReqs(p.unit, { notes: ppm >= 22 && opts.notes !== false, angle: p.tilt || undefined }));
    else {
      const big = p.unit.rooms.filter((r) => !r.outdoor).sort((a, c) => c.area - a.area)[0];
      reqs.push({ name: p.label + (p.base.nLevels > 1 ? (p.isEntry ? ', entry' : p.part > p.base.entryLevel ? ', upper' : ', lower') : ''), area: p.base.nLevels > 1 ? p.base.partPrivate[p.part] : p.base.privateArea, note: null, polys: [p.outline], bbox: p.unit.bbox, at: centroid(p.outline), blocks: [], scale: 1.1, big, angle: p.tilt || 0, blockPolys: [] });
    }
  }
  for (const sp of fl.spaces) {
    if (sp.label === false) continue;
    if (sp.cat === 'void') { const part = sp.parts.slice().sort((a, c) => polyArea(c) - polyArea(a))[0]; reqs.push({ name: sp.label || voidOver(sp), area: sp.area, showArea: false, note: null, polys: [part], bbox: bbox(part), blocks: [], scale: 0.9 }); continue; }
    if (sp.cat === 'circulation' && sp.parts.length > 3 && !sp.label) {
      // a corridor made of many pieces: label its biggest piece only
      const part = sp.parts.slice().sort((a, c) => polyArea(c) - polyArea(a))[0];
      reqs.push({ name: sp.name, area: sp.area, note: null, polys: [part], bbox: bbox(part), blocks: fl.furniture.filter((it) => it.room === sp.id && !it.lib.free).map((it) => bbox(it.poly)) });
      continue;
    }
    for (const part of sp.parts.length > 1 && sp.cat !== 'circulation' ? [sp.parts.slice().sort((a, c) => polyArea(c) - polyArea(a))[0]] : sp.parts.slice(0, 1)) {
      const furn = fl.furniture.filter((it) => it.room === sp.id && !it.lib.free && it.w * it.d > 0.6);
      reqs.push({ name: sp.label ?? sp.name, area: sp.area, note: ppm >= 9 && opts.notes !== false ? sp.note : null, polys: [part], bbox: bbox(part), blocks: furn.map((it) => bbox(it.poly)), angle: labelAngle(part), blockPolys: furn.map((it) => it.poly) });
    }
  }
  for (const c of fl.cores) if (ppm >= 9) reqs.push({ name: c.name, area: c.area, showArea: false, polys: [c.poly], bbox: c.bbox, blocks: [], scale: 0.85, angle: labelAngle(c.poly), blockPolys: [] });
  for (const sp of site) if (sp.label !== false) reqs.push({ name: sp.label || sp.name, area: sp.area, note: ppm >= 9 ? sp.note : null, polys: sp.parts, bbox: sp.bbox, blocks: model.siteFurniture.filter((it) => !it.lib.free).map((it) => bbox(it.poly)) });
  for (const sp of site) hits += hitFor(sp.parts, { name: sp.name, area: sp.area, dims: sp.isRect ? dimsText(sp) : '', note: sp.note, kind: sp.type });
  // structural grid
  let grid = '', cols = '';
  if (gridOn) {
    const g = model.grid, r = 7 / ppm, ext = 12 / ppm;
    const within = (v, lo, hi) => v >= lo - 1e-6 && v <= hi + 1e-6;
    (g.x || []).filter((x) => within(x, fl.bbox.x0, fl.bbox.x1)).forEach((x, i) => {
      grid += `<path class="grid" d="M${u(x)} ${u(bb.y0 - ext)}V${u(bb.y1 + 4 / ppm)}"/>`;
      if (ppm >= 4.5 || i % 2 === 0) grid += `<circle class="grid-b" cx="${u(x)}" cy="${u(bb.y0 - ext - r)}" r="${u(r)}"/><text class="grid-t" x="${u(x)}" y="${u(bb.y0 - ext - r)}" font-size="${u(7.5 / ppm)}">${i + 1}</text>`;
    });
    (g.y || []).filter((y) => within(y, fl.bbox.y0, fl.bbox.y1)).forEach((y, i) => {
      grid += `<path class="grid" d="M${u(bb.x0 - ext)} ${u(y)}H${u(bb.x1 + 4 / ppm)}"/>`;
      if (ppm >= 4.5 || i % 2 === 0) grid += `<circle class="grid-b" cx="${u(bb.x0 - ext - r)}" cy="${u(y)}" r="${u(r)}"/><text class="grid-t" x="${u(bb.x0 - ext - r)}" y="${u(y)}" font-size="${u(7.5 / ppm)}">${String.fromCharCode(65 + (i % 26))}</text>`;
    });
    // columns where the grid meets a wall (set grid.columns: 'all' to draw every intersection)
    const cw = g.column ?? 0.45;
    const wallSegs = [...fl.walls, ...fl.units.flatMap((p) => p.unit.walls)].filter((w) => w.type === 'ext' || w.type === 'int');
    if (g.columns !== false && ppm >= 4) for (const x of g.x || []) for (const y of g.y || []) {
      if (!fl.plate.some((pl) => pointInPoly([x, y], pl))) continue;
      // a column that lands on a wall is drawn solid; one that stands free in a room is drawn in outline, so off-grid plans show
      const onWall = wallSegs.some((w) => segDist([x, y], w.a, w.b) < 0.2);
      if (!onWall && g.columns !== 'all' && (g.columns === 'walls' || ppm < 7 || fl.spaces.some((q) => (q.outdoor || q.cat === 'void') && q.parts.some((pl) => pointInPoly([x, y], pl))))) continue;
      cols += `<rect class="${onWall || g.columns === 'all' ? 'col' : 'col-ghost'}" x="${u(x - cw / 2)}" y="${u(y - cw / 2)}" width="${u(cw)}" height="${u(cw)}"/>`;
    }
  }
  // route, labels, notes
  const placed = [];
  let overlay = '';
  const routeObj = opts.route ? model.routes.find((r) => r.id === opts.route) || model.routes[0] : null;
  if (routeObj) overlay = drawRoute(routeStops(routeObj, fl.id).filter((st) => st.floor === fl.id), ppm, placed);
  if (opts.sight && fl.sightlines.length) overlay += drawSightlines(fl.sightlines.map((sl) => floorSightline(model, fl, sl)), ppm);
  // which way is which: the compass name of each side of the sheet, when north is not straight up (or building.sides names them)
  let sidesS = '';
  if (sideNames) {
    const nm = (v, k) => (model.sides && model.sides[k]) || `${compassOf(v, model.north).name} side`;
    const fsS = 8 / ppm, o = (gpx + 24) / ppm;
    sidesS = `<text class="side-name" x="${u((bb.x0 + bb.x1) / 2)}" y="${u(bb.y0 - o)}" font-size="${u(fsS)}">${esc(nm([0, -1], 'top'))}</text>`
      + `<text class="side-name" x="${u((bb.x0 + bb.x1) / 2)}" y="${u(bb.y1 + 12 / ppm)}" font-size="${u(fsS)}">${esc(nm([0, 1], 'bottom'))}</text>`
      + `<text class="side-name" transform="translate(${u(bb.x0 - o)} ${u((bb.y0 + bb.y1) / 2)}) rotate(-90)" font-size="${u(fsS)}">${esc(nm([-1, 0], 'left'))}</text>`
      + `<text class="side-name" transform="translate(${u(bb.x1 + 16 / ppm)} ${u((bb.y0 + bb.y1) / 2)}) rotate(90)" font-size="${u(fsS)}">${esc(nm([1, 0], 'right'))}</text>`;
  }
  let labels = { svg: '', keys: [], boxes: placed };
  if (opts.labels !== false) labels = fitLabels(reqs, { ppm, bounds: bb, placed, marginOffset: (gpx + spx) / ppm, fontPx: ppm < 7 ? 9.5 : 10.5, noLeaders: false });
  let notes = '';
  if (opts.labels !== false && opts.notes !== false) {
    const fs = 9.5 / ppm;
    for (const nt of fl.notes) {
      const w = textW(nt.text, fs), box = { x0: nt.at[0] - w / 2, y0: nt.at[1] - fs, x1: nt.at[0] + w / 2, y1: nt.at[1] + fs * 0.4 };
      if (placed.some((q) => boxesHit(q, box, 0))) continue;
      placed.push(box);
      notes += `<text class="lb lb-h lb-note" x="${u(nt.at[0])}" y="${u(nt.at[1])}" font-size="${u(fs)}" stroke-width="${u(fs * 0.3)}">${esc(nt.text)}</text><text class="lb lb-note" x="${u(nt.at[0])}" y="${u(nt.at[1])}" font-size="${u(fs)}">${esc(nt.text)}</text>`;
    }
  }
  let x0 = bb.x0 - mpx.l / ppm, y0 = bb.y0 - mpx.t / ppm, x1 = bb.x1 + mpx.r / ppm, y1 = bb.y1 + 14 / ppm;
  for (const q of labels.boxes) { x0 = Math.min(x0, q.x0 - 8 / ppm); x1 = Math.max(x1, q.x1 + 8 / ppm); y0 = Math.min(y0, q.y0 - 8 / ppm); y1 = Math.max(y1, q.y1 + 8 / ppm); }
  if (opts.debug) Object.assign(opts.debug, { boxes: labels.boxes.filter((q) => !q.stop), keys: labels.keys.slice(), ppm });
  const leg = legendRows(labels.keys, ppm, x1 - x0 - 36 / ppm);
  const zones = opts.zones === false ? { svg: '', h: 0, draw: () => '' } : zoneLayer(fl.spaces, ppm);
  const tiersL = opts.tiers === false ? { svg: '', h: 0, draw: () => '' } : tierLayer(fl.spaces, ppm);
  // a state the residents voted in carries a small badge by the title
  const stSpec = opts.state != null ? fl.states.find((q) => q.id === opts.state) : null;
  const vote = stSpec && stSpec.voted != null ? voteOf(stSpec) : null;
  const vb = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 + leg.h + zones.h + tiersL.h + 62 / ppm };
  const lv = opts.level != null ? `Level ${opts.level}` : fl.n > 1 ? (fl.every > 1 ? `Levels ${fl.levelList.join(', ')}` : `Levels ${fl.from} to ${fl.to}`) : fl.from === 0 ? 'Ground level' : `Level ${fl.from}`;
  const row = model.schedule.floors.find((f) => f.id === fl.id);
  const nHomes = fl.units.filter((q) => q.isEntry).length;
  const sub = `${lv}${fl.variant ? ` · ${fl.variant}` : ''}${vote && vote.ok ? ` · voted in ${vote.year}` : ''} · ${nHomes ? `${nHomes} front doors · ` : fl.units.length ? `${otherLevelsText(fl.units)} · ` : ''}${fmtM2(row.plate, 0)} m² plate${row.commons ? ` · ${fmtM2(row.commons, 0)} m² commons` : ''}`;
  let title = opts.title === false ? '' : titleBlock(vb, ppm, opts.titleText || fl.name, opts.subText || sub, labels.keys, model.north);
  if (vote && vote.ok && opts.title !== false) {
    // the badge sits above the title, at the left of the title strip
    const fsV = 8.5 / ppm, txt = vote.text, wV = textW(txt, fsV) + 16 / ppm, hV = 15 / ppm, bx = vb.x + 18 / ppm, by = vb.y + vb.h - 16 / ppm - 14 / ppm - 17 / ppm - hV;
    title += `<g class="g-vote"><title>${esc(`${txt}: the residents' choice for this floor`)}</title><rect class="vote" x="${u(bx)}" y="${u(by)}" width="${u(wV)}" height="${u(hV)}" rx="${u(hV / 2)}"/><text class="vote-t" x="${u(bx + 8 / ppm)}" y="${u(by + hV / 2)}" font-size="${u(fsV)}">${esc(txt)}</text></g>`;
  }
  const label = `Floor plan: ${fl.name}, ${lv.toLowerCase()}. ${fl.units.length} homes, ${fl.spaces.length} shared spaces.${vote && vote.ok ? ' ' + vote.text + '.' : ''}`;
  s += svgOpen(id, vb, ppm, opts, label, 'hp-floor') + hatchDefs(id, ppm)
    + `<rect class="sheet" x="${u(vb.x)}" y="${u(vb.y)}" width="${u(vb.w)}" height="${u(vb.h)}"/>`
    + `<g class="g-site">${siteS}</g>${plate}${ghostS}<g class="g-plan">${tones}${cores}${plants}${furn}${walls.open}${walls.rails}${unitsS}${walls.poche}${op}${cols}</g>`
    + `<g class="g-grid">${grid}</g>${tiersL.svg}${zones.svg}<g class="g-hits">${hits}${unitHits}</g>${overlay}<g class="g-labels">${labels.svg}${notes}${sidesS}</g>`
    + leg.draw(x0 + 18 / ppm, y1) + zones.draw(x0 + 18 / ppm, y1 + leg.h) + tiersL.draw(x0 + 18 / ppm, y1 + leg.h + zones.h) + title + `</svg>`;
  return s;
}

// ---------------------------------------------------------------- section

/** What a horizontal cut at y crosses on a floor: [{x0, x1, kind, name, cat}] sorted by x. */
function cutFloor(fl, y, axis = 'y') {
  const out = [];
  const sw = (poly) => (axis === 'x' ? poly.map(([px, py]) => [py, px]) : poly);
  const span = (poly0) => {
    const poly = sw(poly0);
    const xs = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    const r = [];
    for (let i = 0; i + 1 < xs.length; i += 2) r.push([xs[i], xs[i + 1]]);
    return r;
  };
  for (const p of fl.units) for (const [x0, x1] of span(p.outline)) {
    out.push({ x0, x1, kind: 'unit', name: p.base.id, cat: 'private', rooms: p.unit.rooms.flatMap((r) => span(r.poly).map(([a, c]) => ({ x0: a, x1: c, outdoor: r.outdoor, type: r.type, void: r.void, stair: r.stair }))) });
  }
  for (const sp of fl.spaces) for (const part of sp.parts) for (const [x0, x1] of span(part)) out.push({ x0, x1, kind: 'space', name: sp.name, cat: sp.cat, garden: !!sp.T.garden, outdoor: sp.outdoor, open: sp.open, type: sp.type, tie: sp.type === 'bridge' || sp.type === 'link' });
  for (const c of fl.cores) for (const [x0, x1] of span(c.poly)) out.push({ x0, x1, kind: c.kind, name: c.name, cat: c.cat });
  return out.sort((a, b) => a.x0 - b.x0);
}

/**
 * The building in section: every level to scale, cut looking north along y = building.section.y (default mid-depth).
 * Each level is a button (data-floor, data-level). opts: width or pxPerM, maxHeight, active (floor id), standalone.
 */
export function renderSection(b, opts = {}) {
  const model = resolveBuilding(b);
  const id = opts.id || `hp${++_uid}`;
  const all = model.floors.flatMap((f) => f.plate.flat());
  const bb0 = bbox(all.length ? all : [[0, 0], [1, 1]]);
  // which cut: building.sections = [{ id, name, y }] or [{ id, name, x }]; opts.cut picks one by id (default the first)
  const cut = model.sections.find((q) => q.id === opts.cut) || model.sections[0] || {};
  const axis = cut.x != null ? 'x' : 'y';
  const bb = axis === 'x' ? { x0: bb0.y0, x1: bb0.y1, y0: bb0.x0, y1: bb0.x1, w: bb0.h, h: bb0.w } : bb0;
  const cutY = axis === 'x' ? cut.x : cut.y ?? (bb0.y0 + bb0.y1) / 2;
  const zTop = model.levels.reduce((m, l) => Math.max(m, l.z + l.floor.height), 0), zBot = model.levels.reduce((m, l) => Math.min(m, l.z), 0);
  const H = zTop - zBot;
  const labelPx = opts.labels === false ? 0 : Math.min(190, (opts.width || 900) * 0.4), leftPx = 34;
  const mpx = { x: leftPx + labelPx + 30, y: 30 + 96 };
  let ppm = solvePpm(opts, bb.w + 10, H + 4, mpx, Math.min(14, Math.max(2.4, 620 / (H + 4))));
  ppm = Math.min(ppm, 16);
  const X0 = bb.x0 - 5, X1 = bb.x1 + 5;
  const Y = (z) => -z; // metres up -> y up the sheet
  let s = '', lv = '';
  const slab = 0.3;
  // a building with homes on several levels shows which floors carry the access deck and the front doors
  const anyFlight = model.floors.some((f) => f.units.some((q) => !q.isEntry));
  for (const l of model.levels) {
    const fl = l.floor, yTop = Y(l.z + fl.height), yBot = Y(l.z);
    const cuts = cutFloor(fl, cutY, axis);
    const up = model.levels.find((q) => q.level === l.level + 1);
    const upCuts = up ? cutFloor(up.floor, cutY, axis) : [];
    const roofedOver = (c) => { const m = (c.x0 + c.x1) / 2; return upCuts.some((q) => q.x0 <= m && q.x1 >= m && q.cat !== 'void'); };
    let inner = '';
    for (const c of cuts) {
      const w = c.x1 - c.x0;
      if (c.kind === 'unit') {
        inner += `<rect class="cat-private" x="${u(c.x0)}" y="${u(yTop + slab)}" width="${u(w)}" height="${u(fl.height - slab)}"/>`;
        for (const r of c.rooms) {
          if (r.void) inner += `<rect class="cat-private" x="${u(r.x0)}" y="${u(yTop - 0.02)}" width="${u(r.x1 - r.x0)}" height="${u(slab + 0.04)}" style="fill:var(--paper)"/>`;
          else if (r.outdoor) inner += `<rect class="cat-private-outdoor" x="${u(r.x0)}" y="${u(yTop + slab)}" width="${u(r.x1 - r.x0)}" height="${u(fl.height - slab)}"/><path class="rail" d="M${u(Math.abs(r.x0 - c.x0) < 0.01 ? r.x0 : r.x1)} ${u(yBot)}v${u(-1.1)}"/>`;
          else if (ppm >= 5) inner += `<path class="hair" d="M${u(r.x1)} ${u(yTop + slab)}V${u(yBot)}"/>`;
        }
        inner += `<rect class="thin" x="${u(c.x0)}" y="${u(yTop + slab)}" width="${u(w)}" height="${u(fl.height - slab)}"/>`;
      } else if (c.kind === 'stair' || c.kind === 'lift' || c.kind === 'riser') {
        inner += `<rect class="cat-overhead" x="${u(c.x0)}" y="${u(yTop)}" width="${u(w)}" height="${u(fl.height)}"/><rect x="${u(c.x0)}" y="${u(yTop)}" width="${u(w)}" height="${u(fl.height)}" fill="url(#${id}-riser)"/>`;
      } else if (c.cat !== 'void') {
        const covered = c.outdoor && roofedOver(c);
        inner += `<rect class="${covered ? 'cat-covered' : c.open ? 'cat-open' : 'cat-' + c.cat}" x="${u(c.x0)}" y="${u(yTop + (c.outdoor && !covered ? 0 : slab))}" width="${u(w)}" height="${u(fl.height - (c.outdoor && !covered ? 0 : slab))}"/>`;
        if (covered) inner += `<rect x="${u(c.x0)}" y="${u(yTop + slab)}" width="${u(w)}" height="${u(fl.height - slab)}" fill="url(#${id}-cover)"/>`;
        if (c.open) inner += `<path class="rail" d="M${u(c.x0)} ${u(yBot)}v${u(-1.1)}M${u(c.x1)} ${u(yBot)}v${u(-1.1)}"/>`;
        if (!c.outdoor) inner += `<path class="hair" d="M${u(c.x0)} ${u(yTop + slab)}V${u(yBot)}M${u(c.x1)} ${u(yTop + slab)}V${u(yBot)}"/>`;
        if (c.garden) {
          const rnd = rng(hash(c.name) + l.level);
          let g = '';
          for (let x = c.x0 + 0.8; x < c.x1 - 0.5; x += 1.6 + rnd() * 2.2) { const r = 0.45 + rnd() * (c.outdoor ? 0.9 : 0.5); g += clump(x, yBot - r * 0.9, r, rnd, 1); }
          inner += `<g class="f f-plant" transform="scale(${S})">${g}</g>`;
        }
      }
    }
    // slabs: the floor of this level under everything that is not a void
    let slabs = '';
    for (const c of cuts) if (c.cat !== 'void') slabs += `<rect class="sec-slab" x="${u(c.x0)}" y="${u(yBot - (l.z === 0 ? 0 : 0))}" width="${u(c.x1 - c.x0)}" height="${u(slab)}"/>`;
    if (!fl.roof) for (const c of cuts) if (!c.outdoor && c.cat !== 'void') slabs += `<rect class="sec-slab" x="${u(c.x0)}" y="${u(yTop)}" width="${u(c.x1 - c.x0)}" height="${u(slab)}"/>`;
    // facade lines: one pair for each run of building the cut crosses. Several structures show as several masses; a run that is all
    // bridge or glazed link between two of them gets no facade of its own (it is drawn as the deck it is)
    if (cuts.length && !fl.roof) {
      const runs = [];
      for (const c of cuts) { if (c.cat === 'void') continue; const last = runs[runs.length - 1]; if (last && c.x0 <= last.x1 + 0.05) { last.x1 = Math.max(last.x1, c.x1); last.tie = last.tie && !!c.tie; } else runs.push({ x0: c.x0, x1: c.x1, tie: !!c.tie }); }
      for (const r of runs) if (!r.tie) slabs += `<path class="rail" d="M${u(r.x0)} ${u(yTop)}V${u(yBot)}M${u(r.x1)} ${u(yTop)}V${u(yBot)}"/>`;
    }
    // which floors have the access deck (front doors), and which are a private flight above or below one (skip-stop, maisonettes)
    const entries = fl.units.filter((q) => q.isEntry).length, others = fl.units.filter((q) => !q.isEntry);
    let mark = '', deckAttr = '';
    if (anyFlight && fl.units.length) {
      const mx = bb.x0 - 0.5 - 4 / ppm, my = (yTop + yBot) / 2, r = Math.min(3.2 / ppm, fl.height * 0.3);
      if (entries) { mark += `<rect class="deck-mark" x="${u(mx - r)}" y="${u(my - r)}" width="${u(2 * r)}" height="${u(2 * r)}"><title>${esc(`Level ${l.level}: access deck with ${entries} front door${entries > 1 ? 's' : ''}`)}</title></rect>`; deckAttr += ' data-deck="1"'; }
      if (others.length) {
        // homes whose door is on another level: the arrow points to their deck
        const up = others.some((q) => q.part < q.base.entryLevel), down = others.some((q) => q.part > q.base.entryLevel);
        const ax = entries ? mx - 3.4 * r : mx;
        if (down) mark += `<path class="deck-mark" d="M${u(ax - r)} ${u(my - r * 0.7)}h${u(2 * r)}l${u(-r)} ${u(r * 1.5)}z"><title>${esc(`Level ${l.level}: rooms of homes entered from the deck below, one private flight down`)}</title></path>`;
        if (up) mark += `<path class="deck-mark" d="M${u(ax - r - (down ? 2.6 * r : 0))} ${u(my + r * 0.7)}h${u(2 * r)}l${u(-r)} ${u(-r * 1.5)}z"><title>${esc(`Level ${l.level}: rooms of homes entered from the deck above, one private flight up`)}</title></path>`;
        deckAttr += ` data-flight="${down && up ? 'both' : down ? 'down' : 'up'}"`;
      }
    }
    const what = `${fl.name}, level ${l.level}${entries && anyFlight ? ', access deck' : ''}`;
    lv += `<g class="sec-lv${opts.active === fl.id ? ' is-on' : ''}" data-floor="${esc(fl.id)}" data-level="${l.level}"${deckAttr} tabindex="0" role="button" aria-label="${esc(`Show the plan of ${what}`)}"><title>${esc(what)}</title>${inner}${slabs}<rect class="sec-bg" x="${u(bb.x0)}" y="${u(yTop)}" width="${u(bb.w)}" height="${u(fl.height)}" style="stroke:none"/><path class="sec-mark" d="M${u(bb.x0 - 0.5)} ${u((yTop + yBot) / 2)}l${u(-7 / ppm)} ${u(-4 / ppm)}v${u(8 / ppm)}z"/>${mark}</g>`;
  }
  // ground line, earth, trees and a figure for scale
  const gy = Y(0) + slab;
  const gx0 = bb.x0 - 7 - 30 / ppm;
  s += `<rect x="${u(gx0)}" y="${u(gy)}" width="${u(X1 + 3 - gx0)}" height="${u(1.2)}" fill="url(#${id}-earth)"/><path class="ground" d="M${u(gx0)} ${u(gy)}H${u(X1 + 3)}"/>`;
  const rnd = rng(hash(model.id));
  let trees = '';
  for (const [x, r] of [[bb.x0 - 4 - 30 / ppm, 2.6 + rnd()], [X1 + 0.8, 2.2 + rnd()], [bb.x0 - 1.5 - 30 / ppm, 1.5]]) {
    trees += `<path class="pll" d="M${n3(x)} ${n3(gy)}V${n3(gy - r * 1.9)}"/>` + clump(x, gy - r * 2.2, r, rnd, 3);
  }
  s += `<g class="f f-plant" transform="scale(${S})">${trees}</g>`;
  const fx = X1 + 2.6;
  s += `<g class="fig" transform="translate(${u(fx)} ${u(gy)}) scale(${S})"><circle cx="0" cy="-1.58" r="0.12"/><path d="M-0.16 -1.4h0.32l0.06 0.7h-0.1l-0.03 0.7h-0.18l-0.03 -0.7h-0.1z"/></g>`;
  // level numbers (left) and floor-type labels (right)
  let text = '';
  const fsL = 8 / ppm;
  const everyN = Math.max(1, Math.ceil((11 / ppm) / 3.3));
  for (const l of model.levels) if (l.level % everyN === 0) text += `<text class="sub" x="${u(bb.x0 - 0.5 - (anyFlight ? 26 : 13) / ppm)}" y="${u(Y(l.z + l.floor.height / 2) + fsL * 0.35)}" font-size="${u(fsL)}" text-anchor="end">${l.level === 0 ? 'G' : l.level}</text>`;
  const right = [];
  let labelTop = Infinity;
  if (opts.labels !== false) {
    const fs = 10 / ppm, lh = fs * 1.3;
    let lastY = Infinity;
    for (const fl of model.floors.slice().sort((p, q) => p.from - q.from)) {
      const top = model.levels.find((l) => l.floor === fl && l.level === fl.levelList[fl.levelList.length - 1]), bot = model.levels.find((l) => l.floor === fl && l.level === fl.from);
      const yT = Y(top.z + fl.height), yB = Y(bot.z);
      let cy = (yT + yB) / 2;
      const hBox = lh * 2.2;
      if (cy + hBox / 2 > lastY) cy = lastY - hBox / 2 - 2 / ppm;
      lastY = cy - hBox / 2;
      const bx = bb.x1 + 7.2, tx = bx + 10 / ppm;
      const row = model.schedule.floors.find((f) => f.id === fl.id);
      const l1 = fl.name, l2 = `${fl.n > 1 ? `Levels ${fl.from}–${fl.to}${fl.every > 1 ? ', alternate' : ''}` : fl.from === 0 ? 'Ground' : `Level ${fl.from}`}${fl.units.some((q) => q.isEntry) ? ` · ${fl.units.filter((q) => q.isEntry).length * fl.n} homes${anyFlight ? ' · access deck' : ''}` : fl.units.length ? ` · a private flight ${fl.units.some((q) => q.part > q.base.entryLevel) ? 'up from' : 'down from'} the deck` : row.commons ? ` · ${fmtM2(row.commons * fl.n, 0)} m² commons` : ''} · ${round(fl.height, 1)} m`;
      text += `<path class="leader" d="M${u(bx)} ${u(yT + 0.15)}h${u(4 / ppm)}V${u(yB - 0.15)}h${u(-4 / ppm)}M${u(bx + 4 / ppm)} ${u((yT + yB) / 2)}L${u(tx - 2 / ppm)} ${u(cy)}"/>`
        + `<text class="lb-name" x="${u(tx)}" y="${u(cy - lh * 0.15)}" font-size="${u(fs)}">${esc(l1)}</text><text class="sub" x="${u(tx)}" y="${u(cy + lh * 0.85)}" font-size="${u(fs * 0.88)}">${esc(l2)}</text>`;
      right.push(tx + Math.max(textW(l1, fs), textW(l2, fs * 0.88)));
      labelTop = Math.min(labelTop, cy - lh * 1.4);
    }
  }
  const xr = Math.max(X1 + 5, ...right) + 12 / ppm;
  const vb = { x: bb.x0 - 8 - (leftPx + 30) / ppm, y: Math.min(Y(zTop) - 26 / ppm - 3, labelTop - 8 / ppm), w: 0, h: 0 };
  vb.w = xr - vb.x; vb.h = gy + 1.2 - vb.y + 74 / ppm;
  let title = opts.title === false ? '' : titleBlock(vb, ppm, opts.titleText || cut.name || 'Section', `${model.levels.length} levels · ${round(zTop, 1)} m to the top · cut at ${axis} = ${round(cutY, 1)} m, looking ${compassOf(axis === 'x' ? [-1, 0] : [0, -1], model.north).name}`, [], null);
  if (anyFlight && opts.title !== false) {
    // the key to the marks beside the level numbers
    const fsK = 8.5 / ppm, kx = vb.x + 18 / ppm, ky = vb.y + vb.h - 16 / ppm - 14 / ppm - 20 / ppm, r = 3.2 / ppm;
    title += `<g class="g-deck-key"><rect class="deck-mark" x="${u(kx)}" y="${u(ky - r)}" width="${u(2 * r)}" height="${u(2 * r)}"/><text class="legend" x="${u(kx + 3.5 * r)}" y="${u(ky + fsK * 0.35)}" font-size="${u(fsK)}">access deck and front doors</text>`
      + `<path class="deck-mark" d="M${u(kx + 150 / ppm)} ${u(ky - r * 0.7)}h${u(2 * r)}l${u(-r)} ${u(r * 1.5)}z"/><text class="legend" x="${u(kx + 150 / ppm + 3.5 * r)}" y="${u(ky + fsK * 0.35)}" font-size="${u(fsK)}">rooms a private flight from the deck</text></g>`;
  }
  const label = `Section of ${model.name}: ${model.levels.length} levels. Choose a level to see its plan.`;
  return svgOpen(id, vb, ppm, opts, label, 'hp-section') + hatchDefs(id, ppm) + `<rect class="sheet" x="${u(vb.x)}" y="${u(vb.y)}" width="${u(vb.w)}" height="${u(vb.h)}"/>` + s + lv + text + title + `</svg>`;
}

// ---------------------------------------------------------------- exploded axonometric

/**
 * The floor types as a stack of trays in plan-oblique projection, repeated levels shown as a pile of slabs.
 * Each tray is a button (data-floor). opts: width or pxPerM, active, standalone.
 */
export function renderAxon(b, opts = {}) {
  const model = resolveBuilding(b);
  const id = opts.id || `hp${++_uid}`;
  const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  const proj = (x, y, z) => [(x - y) * c30, (x + y) * s30 - z];
  const all = model.floors.flatMap((f) => f.plate.flat());
  const bb = bbox(all.length ? all : [[0, 0], [1, 1]]);
  const types = model.floors.slice().sort((p, q) => p.from - q.from);
  const gap = Math.max(4, Math.min(bb.w, bb.h) * 0.6);
  // z positions: true heights within a type, an extra gap between types, tall repeats compressed
  const trays = [];
  let z = 0;
  for (const fl of types) {
    const shown = Math.min(fl.n, 14), dz = fl.n > 14 ? (fl.n * fl.height) / 14 * 0.45 : fl.height;
    trays.push({ fl, z0: z, zTop: z + (shown - 1) * dz, shown, dz });
    z += (shown - 1) * dz + fl.height + gap;
  }
  const ext = [];
  for (const t of trays) for (const pl of t.fl.plate) for (const [x, y] of pl) { ext.push(proj(x, y, t.z0 - 0.5)); ext.push(proj(x, y, t.zTop)); }
  const eb = bbox(ext);
  const labelPx = opts.labels === false ? 0 : Math.min(200, (opts.width || 900) * 0.42);
  const ppm = solvePpm(opts, eb.w, eb.h, { x: labelPx + 50, y: 110 }, 6);
  const M = (zz) => `matrix(${n3(c30 * S)} ${n3(s30 * S)} ${n3(-c30 * S)} ${n3(s30 * S)} 0 ${n3(-zz * S)})`;
  const P = (x, y, zz) => { const p = proj(x, y, zz); return `${u(p[0])} ${u(p[1])}`; };
  const mpath = (polys) => polys.map((p) => 'M' + p.map(([x, y]) => `${n3(x)} ${n3(y)}`).join('L') + 'Z').join('');
  const sideFaces = (plate, zz, th) => {
    let s = '';
    for (const pl of plate) for (let i = 0; i < pl.length; i++) {
      const a = pl[i], c = pl[(i + 1) % pl.length];
      const nn = outwardNormal(pl, a, c);
      if (nn[0] + nn[1] <= 0.01) continue;
      s += `<path class="slab-side" d="M${P(a[0], a[1], zz)}L${P(c[0], c[1], zz)}L${P(c[0], c[1], zz - th)}L${P(a[0], a[1], zz - th)}Z"/>`;
    }
    return s;
  };
  let s = '', text = '';
  const fs = 10.5 / ppm, lh = fs * 1.32;
  const right = [];
  // faint verticals tying the trays together at the outer corners
  const corners = [[bb.x1, bb.y0], [bb.x1, bb.y1], [bb.x0, bb.y1]];
  for (let i = 0; i + 1 < trays.length; i++) for (const [x, y] of corners) s += `<path class="dash" d="M${P(x, y, trays[i].zTop)}L${P(x, y, trays[i + 1].z0 - 0.4)}"/>`;
  for (const t of trays) {
    const fl = t.fl;
    let g = '';
    for (let k = 0; k < t.shown - 1; k++) {
      const zz = t.z0 + k * t.dz;
      g += sideFaces(fl.plate, zz, 0.4) + `<path class="slab" transform="${M(zz)}" d="${mpath(fl.plate)}"/>`;
    }
    const zz = t.zTop;
    g += sideFaces(fl.plate, zz, 0.4);
    let top = `<path class="slab" d="${mpath(fl.plate)}"/>`;
    for (const sp of fl.spaces) top += `<path class="ax-space cat-${sp.cat}" d="${mpath(sp.parts)}"/>`;
    for (const c of fl.cores) top += `<path class="poche" d="${mpath([c.poly])}"/>`;
    for (const p of fl.units) {
      top += `<path class="ax-unit" d="${mpath([p.outline])}"/>`;
      for (const r of p.unit.rooms) if (r.outdoor) top += `<path class="ax-space cat-private-outdoor" d="${mpath([r.poly])}"/>`;
      top += `<path class="ax-line" d="${p.unit.walls.filter((w) => w.type === 'int').map((w) => `M${n3(w.a[0])} ${n3(w.a[1])}L${n3(w.b[0])} ${n3(w.b[1])}`).join('')}"/>`;
    }
    const green = [...fl.furniture, ...fl.units.flatMap((p) => p.unit.furniture)].filter((it) => it.lib.plant || it.lib.water);
    top += `<g class="g-furn">${green.map((it) => drawFurniture(it)).join('')}</g>`;
    let plant = '';
    for (const sp of fl.spaces) plant += autoPlanting(sp, fl.furniture.filter((it) => it.room === sp.id), 0.7).replace(` transform="scale(${S})"`, '');
    g += `<g transform="${M(zz)}">${top}${plant}<path class="rail" d="${mpath(fl.plate)}"/></g>`;
    const what = `${fl.name}, ${fl.n > 1 ? `levels ${fl.from} to ${fl.to}` : `level ${fl.from}`}`;
    s += `<g class="sec-lv${opts.active === fl.id ? ' is-on' : ''}" data-floor="${esc(fl.id)}" tabindex="0" role="button" aria-label="${esc(`Show the plan of ${what}`)}"><title>${esc(what)}</title>${g}<path class="sec-bg" transform="${M(zz)}" d="${mpath(fl.plate)}"/></g>`;
    if (opts.labels !== false) {
      const anchor = proj(bb.x1, (bb.y0 + bb.y1) / 2, (t.z0 + t.zTop) / 2);
      const tx = eb.x1 + 20 / ppm, cy = anchor[1];
      const row = model.schedule.floors.find((f) => f.id === fl.id);
      const l1 = fl.name;
      const l2 = `${fl.n > 1 ? `Levels ${fl.from}–${fl.to}` : fl.from === 0 ? 'Ground' : `Level ${fl.from}`}${fl.units.length ? ` · ${fl.units.length * fl.n} homes` : ''}`;
      const l3 = fl.roof ? `${fmtM2(row['shared-outdoor'], 0)} m² open to the sky` : row.commons ? `${fmtM2(row.commons * fl.n, 0)} m² of shared rooms` : '';
      text += `<path class="leader" d="M${u(anchor[0] + 6 / ppm)} ${u(cy)}H${u(tx - 5 / ppm)}"/><circle class="leader-dot" cx="${u(anchor[0] + 6 / ppm)}" cy="${u(cy)}" r="${u(1.8 / ppm)}"/>`
        + `<text class="lb-unit" x="${u(tx)}" y="${u(cy - lh * 0.3)}" font-size="${u(fs * 1.1)}">${esc(l1)}</text><text class="sub" x="${u(tx)}" y="${u(cy + lh * 0.75)}" font-size="${u(fs * 0.88)}">${esc(l2)}</text>`
        + (l3 ? `<text class="sub" x="${u(tx)}" y="${u(cy + lh * 1.75)}" font-size="${u(fs * 0.88)}">${esc(l3)}</text>` : '');
      right.push(tx + Math.max(textW(l1, fs * 1.1), textW(l2, fs * 0.88), textW(l3, fs * 0.88)));
    }
  }
  const x1 = Math.max(eb.x1 + 10 / ppm, ...right) + 14 / ppm;
  const vb = { x: eb.x0 - 22 / ppm, y: eb.y0 - 22 / ppm, w: 0, h: 0 };
  vb.w = x1 - vb.x; vb.h = eb.y1 - vb.y + (opts.title === false ? 16 : 76) / ppm;
  const title = opts.title === false ? '' : titleBlock(vb, ppm, opts.titleText || model.name, opts.subText || `${model.schedule.households} homes on ${model.levels.length} levels`, [], null);
  const label = `Exploded view of ${model.name}: ${types.map((f) => f.name).join(', ')}. Choose a floor to see its plan.`;
  return svgOpen(id, vb, ppm, opts, label, 'hp-axon') + `<rect class="sheet" x="${u(vb.x)}" y="${u(vb.y)}" width="${u(vb.w)}" height="${u(vb.h)}"/>` + s + text + title + `</svg>`;
}

// ---------------------------------------------------------------- sun study

/**
 * The noon sun study as a small diagram: the building in plan three times (winter solstice, equinox, midsummer),
 * each garden and court coloured by what is in sun, in shade, or roofed over. opts: width or pxPerM, standalone.
 */
export function renderSun(b, opts = {}) {
  const model = resolveBuilding(b);
  const st = sunStudy(model);
  const id = opts.id || `hp${++_uid}`;
  const pts = [...model.floors.flatMap((f) => f.plate.flat()), ...model.outdoor.flatMap((o) => o.parts.flat())];
  const bb = bbox(pts.length ? pts : [[0, 0], [1, 1]]);
  const stacked = (opts.width || 900) < 560;
  const gap = Math.max(6, bb.w * 0.12), cols = stacked ? 1 : 3, rowsN = stacked ? 3 : 1;
  const capM = 0; // captions are laid out in px below
  const totalW = cols * bb.w + (cols - 1) * gap;
  const ppm = solvePpm(opts, totalW, rowsN * bb.h, { x: 40, y: rowsN * 64 + 70 }, 4);
  const capH = 58 / ppm;
  let s = '';
  st.dates.forEach((dte, i) => {
    const ox = stacked ? 0 : i * (bb.w + gap), oy = stacked ? i * (bb.h + capH + 10 / ppm) : 0;
    let g = '';
    for (const o of model.outdoor) g += `<path class="rm rm-garden" d="${pathOf(o.parts)}"/>`;
    const seen = new Set();
    for (const fl of model.floors.slice().sort((p, q) => p.from - q.from)) { const k = JSON.stringify(fl.plate); if (seen.has(k) || fl.roof) continue; seen.add(k); g += `<path class="sun-mass" d="${pathOf(fl.plate)}"/>`; }
    for (const sp of st.spaces) {
      const [cw, ch] = sp.cell;
      const flags = sp.cells[dte.id];
      let dShade = '', dSun = '', dRoof = '';
      sp.pts.forEach((p, k) => {
        const r = `M${u(p[0] - cw / 2)} ${u(p[1] - ch / 2)}h${u(cw)}v${u(ch)}h${u(-cw)}Z`;
        if (sp.covPts[k]) dRoof += r; else if (flags[k]) dShade += r; else dSun += r;
      });
      g += `<g><title>${esc(`${sp.name}: ${Math.round(sp.shade[dte.id] * 100)}% in shade at noon, ${dte.name.toLowerCase()}`)}</title><path class="sun-cell" d="${dSun}"/><path class="shade-cell" d="${dShade}"/><path class="roof-cell" d="${dRoof}"/></g>`;
    }
    // the sun: an arrow pointing the way the light travels, as long as the shadow of one storey
    const perM = dte.alt > 0.5 ? 1 / Math.tan((dte.alt * Math.PI) / 180) : Infinity;
    const len = Math.min(bb.h * 0.22, bb.w * 0.22, Math.max(bb.w * 0.05, 3.6 * (isFinite(perM) ? perM : 8)));
    const c = [bb.x1 - bb.w * 0.1 + dte.dir[0] * len * 0.5, bb.y0 + bb.h * 0.16 + dte.dir[1] * len * 0.5];
    const e = [c[0] - dte.dir[0] * len, c[1] - dte.dir[1] * len];
    const ah = 5 / ppm, nx = -dte.dir[1], ny = dte.dir[0];
    g += `<circle cx="${u(c[0] + dte.dir[0] * 9 / ppm)}" cy="${u(c[1] + dte.dir[1] * 9 / ppm)}" r="${u(5 / ppm)}" fill="#e8b23c" stroke="#c8901a" stroke-width="${u(1 / ppm)}"/>`
      + `<path class="sun-arrow" d="M${u(c[0])} ${u(c[1])}L${u(e[0])} ${u(e[1])}M${u(e[0] + dte.dir[0] * ah + nx * ah * 0.6)} ${u(e[1] + dte.dir[1] * ah + ny * ah * 0.6)}L${u(e[0])} ${u(e[1])}L${u(e[0] + dte.dir[0] * ah - nx * ah * 0.6)} ${u(e[1] + dte.dir[1] * ah - ny * ah * 0.6)}"/>`;
    const ty = bb.y1 + 20 / ppm;
    g += `<text class="lv-cap" x="${u(bb.x0)}" y="${u(ty)}" font-size="${u(12 / ppm)}">${esc(dte.name)}</text>`
      + `<text class="sub" x="${u(bb.x0)}" y="${u(ty + 15 / ppm)}" font-size="${u(9.5 / ppm)}">Noon sun ${dte.alt > 0 ? `${round(dte.alt, 0)}° up` : 'below the horizon'}${isFinite(perM) && dte.alt > 0 ? ` · a 3.6 m storey casts ${round(3.6 * perM, 1)} m` : ''}</text>`
      + `<text class="sub" x="${u(bb.x0)}" y="${u(ty + 29 / ppm)}" font-size="${u(9.5 / ppm)}">${esc(st.spaces.slice().sort((p, q) => (p.floor === 'site' ? 0 : 1) - (q.floor === 'site' ? 0 : 1) || q.area - p.area).slice(0, 2).map((sp) => `${sp.name} ${Math.round(sp.shade[dte.id] * 100)}% shaded`).join(' · '))}</text>`;
    s += `<g transform="translate(${u(ox)} ${u(oy)})">${g}</g>`;
  });
  const W = stacked ? bb.w : totalW, Hh = stacked ? 3 * (bb.h + capH + 10 / ppm) : bb.h + capH;
  const vb = { x: bb.x0 - 20 / ppm, y: bb.y0 - 16 / ppm, w: W + 40 / ppm, h: Hh + 16 / ppm + 62 / ppm };
  const title = opts.title === false ? '' : titleBlock(vb, ppm, 'Sun at noon', `Latitude ${round(st.latitude, 1)}°${st.assumed ? ' (assumed)' : ''} · yellow in sun, dark in shade, pale grey roofed over`, [], model.north);
  void capM;
  const label = `Sun study of ${model.name}: shade on gardens and courts at noon on the winter solstice, the equinox and midsummer`;
  return svgOpen(id, vb, ppm, opts, label, 'hp-sun') + `<rect class="sheet" x="${u(vb.x)}" y="${u(vb.y)}" width="${u(vb.w)}" height="${u(vb.h)}"/>` + s + title + `</svg>`;
}

// ---------------------------------------------------------------- schedule

/**
 * The computed area schedule as HTML: the headline figures, areas by floor type (each floor opens to list its rooms),
 * the homes, the shared rooms and gardens, and any category overrides. m2 with sq ft beneath.
 */
export function renderSchedule(b) {
  const model = resolveBuilding(b);
  const sch = model.schedule;
  const cell = (v, strong) => `<td class="num">${strong ? '<strong>' : ''}${v ? fmtM2(v) : '–'}${strong ? '</strong>' : ''}${v ? `<span class="sqft">${fmtSqft(v)}</span>` : ''}</td>`;
  const H = Math.max(1, sch.households), R = Math.max(1, sch.residents);
  // per-household and per-person columns are blank when there are no households (a civic building)
  const perH = (v, strong) => cell(sch.households ? v / H : 0, strong), perR = (v, strong) => cell(sch.residents ? v / R : 0, strong);
  const t = sch.total;
  const gardens = t['private-outdoor'] + t['shared-outdoor'] - t.pv;
  const lvText = (f) => (f.n > 1 ? `${f.from}–${f.to}${f.every > 1 ? ' alt.' : ''} <span class="x">×${f.n}</span>` : f.from);
  // ---- the honest total, beside the two budgets (lead's ruling 6)
  let h = `<table class="sched sched--gross"><caption>Gross floor area: what the city has to build for each household. Private + commons + lifts, stairs and corridors + plant and structure${t.openCirculation > 0.5 ? '; roofed open-air galleries and decks are counted in it, and the enclosed figure is given without them' : ''}.</caption><thead><tr><th scope="col"></th><th scope="col" class="num">Building</th><th scope="col" class="num">Per household</th><th scope="col" class="num">Per person</th></tr></thead><tbody>`
    + `<tr><th scope="row">Private dwellings</th>${cell(t.private)}${perH(t.private, 1)}${perR(t.private)}</tr>`
    + `<tr><th scope="row">Shared commons</th>${cell(t.commons)}${perH(t.commons, 1)}${perR(t.commons)}</tr>`
    + (sch.tiered ? `<tr class="sub"><th scope="row">of which residents' rooms <span class="tag">${Math.round((t.commonsResidents / Math.max(1e-9, t.commons)) * 100)}%</span></th>${cell(t.commonsResidents)}${perH(t.commonsResidents)}${perR(t.commonsResidents)}</tr>`
      + `<tr class="sub"><th scope="row">of which open rooms <span class="tag">${Math.round((t.commonsOpen / Math.max(1e-9, t.commons)) * 100)}%</span></th>${cell(t.commonsOpen)}${perH(t.commonsOpen)}${perR(t.commonsOpen)}</tr>` : '')
    + `<tr><th scope="row">Lifts, stairs and corridors${t.openCirculation ? ` <span class="tag">of which ${fmtM2(t.openCirculation, 0)} m² open circulation</span>` : ''}</th>${cell(t.circulation)}${perH(t.circulation)}${perR(t.circulation)}</tr>`
    + `<tr><th scope="row">Plant, risers, stores and structure</th>${cell(t.overhead + t.unassigned)}${perH((t.overhead + t.unassigned))}${perR((t.overhead + t.unassigned))}</tr>`
    // gia keeps roofed open-air galleries and decks (slab the building has to build), so it is only "enclosed" when there are none
    + (t.openCirculation > 0.5
      ? `</tbody><tfoot><tr><th scope="row">Gross floor area, with roofed open-air decks</th>${cell(t.gia, 1)}${perH(t.gia, 1)}${perR(t.gia, 1)}</tr>`
        + `<tr><th scope="row">Enclosed gross, without the open-air decks</th>${cell(t.enclosed)}${perH(t.enclosed)}${perR(t.enclosed)}</tr>`
      : `</tbody><tfoot><tr><th scope="row">Enclosed gross</th>${cell(t.gia, 1)}${perH(t.gia, 1)}${perR(t.gia, 1)}</tr>`)
    + `<tr class="rule"><th scope="row">Largest floor plate</th>${cell(sch.plateMax)}<td colspan="2" class="note">Net to gross ${round(sch.netToGross * 100, 1)}%: private and commons as a share of the gross floor area.${model.civic ? ' A civic building: outside the household budgets.' : ''}</td></tr></tfoot></table>`;
  // ---- by floor type; each row opens to its rooms
  h += `<table class="sched"><caption>Area by floor type (m², with sq ft beneath). Every figure is computed from the drawings.</caption><thead><tr><th scope="col">Floor</th><th scope="col">Levels</th><th scope="col" class="num">Private</th><th scope="col" class="num">Commons</th><th scope="col" class="num">Lifts, stairs, corridors</th><th scope="col" class="num">Plant, structure</th><th scope="col" class="num">Terraces, gardens</th><th scope="col" class="num">Gross internal</th></tr></thead><tbody>`;
  for (const f of sch.floors.slice().sort((p, q) => q.from - p.from)) {
    h += `<tr><th scope="row">${esc(f.name)}</th><td>${lvText(f)}</td>${cell(f.private * f.n)}${cell(f.commons * f.n)}${cell(f.circulation * f.n)}${cell((f.overhead + f.unassigned) * f.n)}${cell((f['private-outdoor'] + f['shared-outdoor'] - f.pv) * f.n)}${cell(f.gia * f.n)}</tr>`;
  }
  if (sch.siteOutdoor) h += `<tr><th scope="row">Site gardens</th><td>ground</td>${cell(0)}${cell(0)}${cell(0)}${cell(0)}${cell(sch.siteOutdoor)}${cell(0)}</tr>`;
  h += `</tbody><tfoot><tr><th scope="row">Building</th><td>${model.levels.length}</td>${cell(t.private, 1)}${cell(t.commons, 1)}${cell(t.circulation, 1)}${cell(t.overhead + t.unassigned, 1)}${cell(gardens, 1)}${cell(t.gia, 1)}</tr>`
    + `<tr><th scope="row">Per household</th><td>${sch.households}</td>${perH(t.private, 1)}${perH(t.commons, 1)}${perH(t.circulation)}${perH((t.overhead + t.unassigned))}${perH(gardens)}${perH(t.gia)}</tr>`
    + (model.civic ? '' : `<tr class="rule"><th scope="row">The rule</th><td></td>${cell(PRIVATE_TARGET)}${cell(COMMONS_TARGET)}<td colspan="4" class="note">Lifts, stairs, corridors, plant and structure sit outside both budgets. Solar roofs (${fmtM2(t.pv, 0)} m²) are not counted as gardens; roofed open-air access galleries are counted as circulation.</td></tr>`) + `</tfoot></table>`;
  if (sch.units.length) {
    h += `<table class="sched"><caption>Homes</caption><thead><tr><th scope="col">Type</th><th scope="col" class="num">Homes</th><th scope="col" class="num">People each</th><th scope="col" class="num">Private</th><th scope="col" class="num">Against 418.06</th><th scope="col" class="num">Private outdoor</th></tr></thead><tbody>`;
    for (const r of sch.units) {
      const dev = ((r.private - PRIVATE_TARGET) / PRIVATE_TARGET) * 100;
      h += `<tr><th scope="row">${esc(r.id)} · ${esc(r.name)}${r.accessible ? ' <span class="tag">step-free</span>' : ''}${r.levels > 1 ? ` <span class="tag">${r.levels} levels</span>` : ''}</th><td class="num">${r.count}</td><td class="num">${r.occupants}</td>${cell(r.private)}<td class="num">${dev >= 0 ? '+' : '−'}${Math.abs(dev).toFixed(2)}%</td>${cell(r.outdoor)}</tr>`;
    }
    h += `</tbody></table>`;
  }
  // ---- every room, grouped by floor, folded away
  const catName = (r) => (r.open ? 'Open circulation' : r.type === 'pv' ? 'Solar roof' : CATEGORY_LABEL[r.cat]);
  h += `<div class="sched-floors"><p class="sched-cap">Rooms by floor. Open a floor to see every space, its category and its area.</p>`;
  const byFloor = new Map();
  for (const r of sch.spaces) (byFloor.get(r.floor) || byFloor.set(r.floor, []).get(r.floor)).push(r);
  for (const [fid, rows] of [...byFloor].sort((p, q) => (q[1][0].from ?? 0) - (p[1][0].from ?? 0))) {
    const f = sch.floors.find((q) => q.id === fid);
    const sum = (cat) => rows.filter((r) => r.cat === cat).reduce((a, r) => a + r.area, 0);
    h += `<details class="sched-floor"><summary><span class="nm">${esc(rows[0].floorName)}</span><span class="lv">${f ? (f.n > 1 ? `levels ${f.from}–${f.to}, ×${f.n}` : f.from === 0 ? 'ground' : `level ${f.from}`) : 'ground'}</span><span class="sm">${sum('commons') ? `${fmtM2(sum('commons'), 0)} m² commons · ` : ''}${rows.length} spaces</span></summary>`
      + `<table class="sched"><thead><tr><th scope="col">Space</th><th scope="col">Counts as</th><th scope="col" class="num">Area${f && f.n > 1 ? ', each level' : ''}</th></tr></thead><tbody>`;
    for (const r of rows.slice().sort((p, q) => CATEGORIES_ORDER.indexOf(p.cat) - CATEGORIES_ORDER.indexOf(q.cat) || q.area - p.area)) h += `<tr><th scope="row">${esc(r.name)}${r.why ? ` <span class="tag" title="${esc(r.why)}">override</span>` : ''}</th><td>${esc(catName(r))}${r.access === 'open' ? ', open room' : r.access === 'residents' ? ', residents’ room' : ''}</td>${cell(r.area)}</tr>`;
    h += `</tbody></table></details>`;
  }
  h += `</div>`;
  if (sch.overrides.length) {
    h += `<table class="sched"><caption>Category overrides. Each moves a space from the line its type belongs on, and must give a reason.</caption><thead><tr><th scope="col">Space</th><th scope="col">Floor</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Reason</th></tr></thead><tbody>`;
    for (const o of sch.overrides) h += `<tr><th scope="row">${esc(o.name)}</th><td>${esc(o.floor)}</td><td>${esc(o.from)}</td><td>${esc(o.to)}</td><td>${o.why ? esc(o.why) : '<span class="bad">none given</span>'}</td></tr>`;
    h += `</tbody></table>`;
  }
  return h;
}
const CATEGORIES_ORDER = ['commons', 'shared-outdoor', 'private', 'private-outdoor', 'circulation', 'overhead', 'void'];

export { resolveBuilding, mkRect as _rect, polysOverlap as _polysOverlap, unitWindows as _unitWindows, drawWalls as _drawWalls, dimsText as _dimsText, labelAngle as _labelAngle };
