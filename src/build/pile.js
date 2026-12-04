// Section 1: the materials as physical objects, drawn to one scale.
// Everything in the scene shares one px-per-metre factor k (written on the <svg> as data-k).
// Each pile is a simple solid whose volume is mass / density (model.js pileGeometry); its
// dimensions in metres are written on its group so tests can check the drawing against the data.
import { REFERENCES, pileGeometry, DENSITIES, HEAP_ANGLE_DEG } from './model.js';
import * as F from './format.js';

const C = Math.cos(Math.PI / 6), S = 0.5;          // isometric: x and y axes at 30 degrees
const EL_X = Math.SQRT2 * C, EL_Y = Math.SQRT2 * S; // a ground circle of radius 1 draws as this ellipse
const r1 = (x) => Math.round(x * 10) / 10;
const pts = (a) => a.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');

// ---- extents in metres (multiply by k for px): [width, height]
function extent(g) {
  switch (g.type) {
    case 'box': return [(g.w + g.d) * C, g.h + (g.w + g.d) * S];
    case 'house': return [(g.w + g.d) * C, g.h + g.roof + (g.w + g.d) * S];
    case 'cone': return [2 * g.r * EL_X, Math.max(g.h + g.r * EL_Y, 2 * g.r * EL_Y)];
    case 'reel': return [2 * g.r * EL_X, g.h + 2 * g.r * EL_Y];
    case 'pyramid': return [2 * g.base * C, Math.max(g.h + g.base * S, 2 * g.base * S)];
    case 'person': return [g.h * 0.36, g.h];
    case 'spire': return [g.w, g.h];
    default: return [0, 0];
  }
}

// ---- shapes.  (cx, by): centre of the drawn extent and the ground line; k: px per metre.
function boxPoints(g, cx, by, k) {
  const fx = cx + (g.w - g.d) * C * k / 2;
  const P = (x, y, z) => [fx + ((x - g.w) - (y - g.d)) * C * k, by + ((x - g.w) + (y - g.d)) * S * k - z * k];
  return { P, fx };
}
function drawBox(g, cx, by, k, o = {}) {
  const { P } = boxPoints(g, cx, by, k), { w, d, h } = g;
  const left = [P(0, d, 0), P(w, d, 0), P(w, d, h), P(0, d, h)];
  const right = [P(w, d, 0), P(w, 0, 0), P(w, 0, h), P(w, d, h)];
  const top = [P(0, d, h), P(w, d, h), P(w, 0, h), P(0, 0, h)];
  if (o.ghost) return `<polygon class="ghost" points="${pts(left)}"/><polygon class="ghost" points="${pts(right)}"/><polygon class="ghost" points="${pts(top)}"/>`;
  let lines = '';
  const hpx = h * k;
  if (o.texture === 'courses' && hpx > 14) {
    const n = Math.max(2, Math.min(o.n || 6, Math.floor(hpx / 6)));
    for (let i = 1; i < n; i++) { const z = h * i / n; lines += `<polyline points="${pts([P(0, d, z), P(w, d, z), P(w, 0, z)])}"/>`; }
    if (o.ends && (w * C * k) > 24) { const m = Math.max(2, Math.min(8, Math.floor(w * C * k / 9))); for (let i = 1; i < m; i++) lines += `<polyline points="${pts([P(w * i / m, d, 0), P(w * i / m, d, h)])}"/>`; }
  }
  if (o.texture === 'sheets' && w * C * k > 8) {
    const n = Math.max(2, Math.min(7, Math.floor(w * C * k / 3.5)));
    for (let i = 1; i < n; i++) { const x = w * i / n; lines += `<polyline points="${pts([P(x, d, 0), P(x, d, h), P(x, 0, h)])}"/>`; }
  }
  if (o.texture === 'floors' && hpx > 30) {
    const n = o.n; const stepPx = hpx / n; const every = stepPx >= 3 ? 1 : Math.ceil(3 / stepPx);
    for (let i = every; i < n; i += every) { const z = h * i / n; lines += `<polyline points="${pts([P(0, d, z), P(w, d, z), P(w, 0, z)])}"/>`; }
  }
  return `<polygon class="f-left" points="${pts(left)}"/><polygon class="f-right" points="${pts(right)}"/><polygon class="f-top" points="${pts(top)}"/>${lines ? `<g class="tex">${lines}</g>` : ''}`;
}
function drawHouse(g, cx, by, k) {
  const { P } = boxPoints(g, cx, by, k), { w, d, h, roof } = g;
  const R1 = P(0, d / 2, h + roof), R2 = P(w, d / 2, h + roof);
  const door = [P(w * 0.42, d, 0), P(w * 0.58, d, 0), P(w * 0.58, d, h * 0.38), P(w * 0.42, d, h * 0.38)];
  return drawBox(g, cx, by, k)
    + `<polygon class="roof-back" points="${pts([R1, R2, P(w, 0, h), P(0, 0, h)])}"/>`
    + `<polygon class="f-right" points="${pts([P(w, d, h), P(w, 0, h), R2])}"/>`
    + `<polygon class="roof" points="${pts([P(0, d, h), P(w, d, h), R2, R1])}"/>`
    + (h * k > 16 ? `<polygon class="door" points="${pts(door)}"/>` : '');
}
function drawCone(g, cx, by, k, o = {}) {
  const rx = g.r * EL_X * k, ry = g.r * EL_Y * k, cy = by - ry, ay = cy - g.h * k;
  // tangent points from the apex to the base ellipse
  const t = Math.min(1, ry / Math.max(1e-9, g.h * k)), ang = Math.asin(t);
  const tx = rx * Math.cos(ang), ty = cy - ry * Math.sin(ang);
  const dpath = `M${r1(cx - tx)},${r1(ty)} L${r1(cx)},${r1(ay)} L${r1(cx + tx)},${r1(ty)} A${r1(rx)},${r1(ry)} 0 1 1 ${r1(cx - tx)},${r1(ty)} Z`;
  if (t >= 0.999) {   // seen from above its slope angle, a heap's outline is its base
    const el = `cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}"`;
    return o.ghost ? `<ellipse class="ghost" ${el}/>` : `<ellipse class="f-left" ${el}/>`;
  }
  if (o.ghost) return `<path class="ghost" d="${dpath}"/>`;
  return `<path class="f-left" d="${dpath}"/><path class="f-right" d="M${r1(cx)},${r1(ay)} L${r1(cx + tx)},${r1(ty)} A${r1(rx)},${r1(ry)} 0 0 1 ${r1(cx)},${r1(by)} Z"/>`
    + (rx > 14 ? `<g class="speck">${[[-0.45, -0.25], [0.3, -0.12], [-0.1, -0.5], [0.5, -0.3], [-0.6, -0.08], [0.12, -0.75], [-0.28, -0.72]].map(([a, b]) => `<circle cx="${r1(cx + a * rx * (1 + b))}" cy="${r1(by + b * (by - ay) * 0.9 - 2)}" r="${rx > 40 ? 1.6 : 1}"/>`).join('')}</g>` : '');
}
function drawReel(g, cx, by, k, o = {}) {
  const rx = g.r * EL_X * k, ry = g.r * EL_Y * k, hk = g.h * k, cy = by - ry;
  const side = `M${r1(cx - rx)},${r1(cy)} L${r1(cx - rx)},${r1(cy - hk)} A${r1(rx)},${r1(ry)} 0 0 0 ${r1(cx + rx)},${r1(cy - hk)} L${r1(cx + rx)},${r1(cy)} A${r1(rx)},${r1(ry)} 0 0 1 ${r1(cx - rx)},${r1(cy)} Z`;
  if (o.ghost) return `<path class="ghost" d="${side}"/><ellipse class="ghost" cx="${r1(cx)}" cy="${r1(cy - hk)}" rx="${r1(rx)}" ry="${r1(ry)}"/>`;
  let wraps = '';
  if (hk > 10) { const n = Math.max(2, Math.min(6, Math.floor(hk / 4))); for (let i = 1; i < n; i++) wraps += `<path d="M${r1(cx - rx)},${r1(cy - hk * i / n)} A${r1(rx)},${r1(ry)} 0 0 0 ${r1(cx + rx)},${r1(cy - hk * i / n)}"/>`; }
  const b = g.bore / g.r;
  return `<path class="f-left" d="${side}"/>${wraps ? `<g class="tex">${wraps}</g>` : ''}<ellipse class="f-top" cx="${r1(cx)}" cy="${r1(cy - hk)}" rx="${r1(rx)}" ry="${r1(ry)}"/><ellipse class="bore" cx="${r1(cx)}" cy="${r1(cy - hk)}" rx="${r1(rx * b)}" ry="${r1(ry * b)}"/>`;
}
function drawPyramid(g, cx, by, k) {
  const b = g.base, P = (x, y, z) => [cx + ((x - b) - (y - b)) * C * k, by + ((x - b) + (y - b)) * S * k - z * k];
  const apex = P(b / 2, b / 2, g.h);
  return `<polygon class="f-left" points="${pts([P(0, b, 0), P(b, b, 0), apex])}"/><polygon class="f-right" points="${pts([P(b, b, 0), P(b, 0, 0), apex])}"/>`;
}
function drawPerson(g, cx, by, k) {
  const h = g.h * k, head = h * 0.075;
  return `<circle class="ink" cx="${r1(cx)}" cy="${r1(by - h + head)}" r="${r1(head)}"/>`
    + `<path class="ink" d="M${r1(cx - h * 0.11)},${r1(by - h * 0.46)} L${r1(cx - h * 0.11)},${r1(by - h * 0.8)} Q${r1(cx)},${r1(by - h * 0.86)} ${r1(cx + h * 0.11)},${r1(by - h * 0.8)} L${r1(cx + h * 0.11)},${r1(by - h * 0.46)} L${r1(cx + h * 0.085)},${r1(by)} L${r1(cx + h * 0.02)},${r1(by)} L${r1(cx)},${r1(by - h * 0.4)} L${r1(cx - h * 0.02)},${r1(by)} L${r1(cx - h * 0.085)},${r1(by)} Z"/>`;
}
function drawSpire(g, cx, by, k) {
  const h = g.h * k, w = g.w * k / 2;
  const prof = [[1, 0], [0.82, 0.18], [0.82, 0.3], [0.6, 0.42], [0.6, 0.56], [0.36, 0.66], [0.36, 0.76], [0.14, 0.84], [0.06, 0.93], [0, 1]];
  const rightSide = prof.map(([a, b]) => [cx + a * w, by - b * h]), leftSide = prof.slice().reverse().map(([a, b]) => [cx - a * w, by - b * h]);
  return `<polygon class="f-left" points="${pts([...rightSide, ...leftSide])}"/><polygon class="f-right" points="${pts([...rightSide, [cx, by - h], [cx, by]])}"/>`;
}
const DRAW = { box: drawBox, house: drawHouse, cone: drawCone, reel: drawReel, pyramid: drawPyramid, person: drawPerson, spire: drawSpire };

function refItems() {
  const R = REFERENCES, cube = Math.cbrt(R.hoover.volumeM3);
  return [
    { id: 'person', label: R.person.label, geo: { type: 'person', h: R.person.heightM }, size: R.person.heightM, dim: `${F.sig(R.person.heightM, 3)} m (${F.feet(R.person.heightM)})`, src: R.person.src },
    { id: 'house', label: R.house.label, geo: { type: 'house', w: R.house.wM, d: R.house.dM, h: R.house.hM, roof: R.house.roofM }, size: R.house.wM, dim: `${F.sig(R.house.wM, 2)} m wide (${F.feet(R.house.wM)})`, src: R.house.src },
    { id: 'tower', label: R.tower.label, geo: { type: 'box', w: R.tower.sideM, d: R.tower.sideM, h: R.tower.hM }, size: R.tower.hM, dim: `${F.sig(R.tower.hM, 2)} m tall (${F.feet(R.tower.hM)})`, src: R.tower.src, tex: { texture: 'floors', n: R.tower.floors } },
    { id: 'hoover', label: R.hoover.label, geo: { type: 'box', w: cube, d: cube, h: cube }, size: cube, dim: `its concrete: ${F.sig(cube, 3)} m cube`, src: R.hoover.src },
    { id: 'pyramid', label: R.pyramid.label, geo: { type: 'pyramid', base: R.pyramid.baseM, h: R.pyramid.hM }, size: R.pyramid.baseM, dim: `${F.sig(R.pyramid.baseM, 3)} m base, ${F.sig(R.pyramid.hM, 3)} m tall`, src: R.pyramid.src },
    { id: 'burj', label: R.burj.label, geo: { type: 'spire', h: R.burj.hM, w: R.burj.wM }, size: R.burj.hM, dim: `${F.sig(R.burj.hM, 3)} m tall (${F.feet(R.burj.hM)})`, src: R.burj.src },
  ];
}
const TEX = { concrete: {}, timber: { texture: 'courses', n: 7, ends: true }, steel: { texture: 'courses', n: 5, ends: true }, glass: { texture: 'sheets' }, aluminum: { texture: 'courses', n: 3, ends: true } };
const scaleGeo = (g, f) => { const o = { ...g }; for (const k of ['w', 'd', 'h', 'r', 'bore', 'size']) if (k in o) o[k] *= f; return o; };
const typed = (p, g) => ({ type: p.shape, ...g });

/**
 * Build the scene.  d: derive() output.  o.width/o.height: px.  o.ratio: animation multiplier on the
 * household count (1 = the state's scale).  Returns { svg, k, items }.
 */
export function renderPiles(d, o) {
  const W = o.width, H = o.height, narrow = W < 620;
  const ratio = o.ratio || 1, lin = Math.cbrt(ratio);
  const maxRows = W >= 980 ? 1 : W >= 620 ? 2 : 4;
  let labelW = narrow ? 102 : 100; const labelH = o.settled === false ? 30 : 76, gap = narrow ? 6 : 8, padTop = 10;
  const yearsOf = (p) => (p.yearKg ? p.kg.central / p.yearKg : null);

  const piles = d.piles.map((p) => {
    const geo = typed(p, scaleGeo(p.geo, lin));
    const gr = p.yearGeo ? Math.cbrt(p.yearKg / (p.kg.central * ratio)) : null;      // linear size of a year of US output against the pile
    return { id: p.id, kind: 'pile', pile: p, label: p.label, geo, size: geo.size, ghost: gr !== null && gr <= 1.3 ? scaleGeo(geo, gr) : null, gr };
  });
  const big = Math.max(...piles.map((p) => extent(p.geo)[1]));
  let refs = refItems().filter((r) => { const e = extent(r.geo)[1]; return e >= big / 48 && e <= big * 3.6; });
  const maxRefs = narrow ? 2 : 4;
  if (refs.length > maxRefs) refs = refs.sort((a, b) => Math.abs(Math.log(extent(a.geo)[1] / big)) - Math.abs(Math.log(extent(b.geo)[1] / big))).slice(0, maxRefs);
  refs.sort((a, b) => extent(a.geo)[1] - extent(b.geo)[1]);
  const items = [...refs.map((r) => ({ ...r, kind: 'ref' })), ...piles];
  for (const it of items) {
    const e = extent(it.geo), ge = it.ghost ? extent(it.ghost) : [0, 0];
    it.ew = Math.max(e[0], ge[0]); it.eh = Math.max(e[1], ge[1]);
  }

  if (maxRows === 1) labelW = Math.min(labelW, Math.floor((W - (items.length - 1) * gap) / items.length));
  // flow layout: the largest k at which every row fits the width and all rows fit the height
  const layout = (k) => {
    const rows = []; let row = { items: [], w: 0, h: 0 };
    for (const it of items) {
      const sw = Math.max(it.ew * k, labelW);
      if (row.items.length && row.w + gap + sw > W) { rows.push(row); row = { items: [], w: 0, h: 0 }; }
      row.items.push({ it, sw }); row.w += (row.items.length > 1 ? gap : 0) + sw; row.h = Math.max(row.h, it.eh * k);
    }
    rows.push(row);
    const total = rows.reduce((a, r) => a + r.h + labelH, padTop);
    return { rows, total, ok: total <= H && rows.length <= maxRows && rows.every((r) => r.w <= W + 0.5) };
  };
  let lo = 1e-9, hi = 1e6;
  for (let i = 0; i < 60; i++) { const mid = Math.sqrt(lo * hi); if (layout(mid).ok) lo = mid; else hi = mid; }
  const k = lo, L = layout(k);

  let body = '', y = padTop + Math.max(0, (H - L.total) / 2);
  const placed = [];
  for (const row of L.rows) {
    const by = y + row.h;
    let x = (W - row.w) / 2;
    body += `<line class="ground" x1="${r1(Math.max(0, x - 18))}" x2="${r1(Math.min(W, x + row.w + 18))}" y1="${r1(by + 0.5)}" y2="${r1(by + 0.5)}"/>`;
    for (const { it, sw } of row.items) {
      const cx = x + sw / 2, g = it.geo;
      const shape = DRAW[g.type](g, cx, by, k, it.kind === 'pile' ? (TEX[it.id] || {}) : (it.tex || {}));
      const gcx = it.ghost && g.type === 'box' ? cx + ((g.w - g.d) - (it.ghost.w - it.ghost.d)) * C * k / 2 : cx;
      const ghost = it.ghost && extent(it.ghost)[1] * k >= 3 ? `<g class="pile-ghost" data-ghost-of="${it.id}" data-ratio="${it.gr}">${DRAW[g.type](it.ghost, gcx, by, k, { ghost: true })}</g>` : '';
      const attrs = Object.entries(g).filter(([a]) => a !== 'type').map(([a, v]) => `data-${a}="${v}"`).join(' ');
      let label = '';
      const ly = by + 17;
      if (it.kind === 'pile') {
        const p = it.pile, m = F.massRange(p.kg), yo = yearsOf(p);
        const lowF = p.kg.low / p.kg.high, cenF = p.kg.central / p.kg.high, bw = 54;
        label = `<text class="lab-name" x="${r1(cx)}" y="${r1(ly)}">${F.esc(p.label)}</text>`;
        if (o.settled !== false) {
          label += `<text class="lab-val" x="${r1(cx)}" y="${r1(ly + 19)}" data-v="${p.kg.central}" data-bind="pile-${p.id}">${m.v} ${m.u}</text>`
            + `<g class="lab-range" transform="translate(${r1(cx - bw / 2)},${r1(ly + 26)})"><title>Low to high: ${m.text}</title><rect class="rb-track" width="${bw}" height="4" rx="2"/><rect class="rb-span" x="${r1(lowF * bw)}" width="${r1((1 - lowF) * bw)}" height="4" rx="2"/><rect class="rb-mid" x="${r1(cenF * bw - 1)}" y="-2" width="2" height="8"/></g>`
            + `<text class="lab-sub" x="${r1(cx)}" y="${r1(ly + 43)}">${m.range ? m.range.replace(/[()]/g, '') + ' ' + m.u : ''}</text>`
            + (yo !== null ? `<text class="lab-sub lab-yr" x="${r1(cx)}" y="${r1(ly + 56)}">${F.duration(yo, 2, true).text} of US output</text>` : '');
        }
      } else {
        label = `<text class="lab-name lab-ref" x="${r1(cx)}" y="${r1(ly)}">${F.esc(it.label)}</text>` + (o.settled !== false ? `<text class="lab-sub" x="${r1(cx)}" y="${r1(ly + 15)}">${F.esc(it.dim)}</text>` : '');
      }
      const vol = it.kind === 'pile' ? ` data-m3="${it.pile.geo.V}" data-kg="${it.pile.kg.central}" data-rho="${it.pile.geo.rho}"` : '';
      body += `<g class="pile-item ${it.kind} mat-${it.id}" data-id="${it.id}" data-kind="${it.kind}" data-shape="${g.type}" ${attrs}${vol} tabindex="${o.settled === false ? -1 : 0}" role="img" aria-label="${F.esc(describe(it, d))}"><g class="pile-shape">${shape}</g>${ghost}${label}</g>`;
      placed.push({ id: it.id, kind: it.kind, cx, by });
      x += sw + gap;
    }
    y += row.h + labelH;
  }
  // scale bar: a round number of metres
  const target = Math.min(W * 0.22, 150) / k, pow = Math.pow(10, Math.floor(Math.log10(target)));
  const nice = [5, 2, 1].map((m) => m * pow).find((m) => m <= target) || pow;
  const sb = nice * k;
  const sbLabel = nice >= 1000 ? `${F.sig(nice / 1000, 2)} km (${F.sig(nice / 1609.344, 2)} mi)` : nice >= 1 ? `${F.sig(nice, 2)} m (${F.feet(nice)})` : `${F.sig(nice * 100, 2)} cm (${F.sig(nice / 0.0254, 2)} in)`;
  const scaleBar = `<g class="scalebar" transform="translate(${r1(W - sb - 10)},${H - 10})" data-metres="${nice}"><path d="M0,-5 V0 H${r1(sb)} V-5"/><text x="${r1(sb / 2)}" y="-8">${sbLabel}</text></g>`;
  const svg = `<svg class="pile-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-k="${k}" role="group" aria-label="Materials for ${F.esc(d.scaleNoun || '')}, drawn to one scale">${body}${scaleBar}</svg>`;
  return { svg, k, placed, refs: refs.map((r) => r.id) };
}

function describe(it, d) {
  if (it.kind === 'ref') return `${it.label}, ${it.dim}, for scale`;
  const p = it.pile, g = p.geo, m = F.massRange(p.kg);
  const dims = p.shape === 'box' ? `${F.sig(g.w, 2)} by ${F.sig(g.d, 2)} by ${F.sig(g.h, 2)} metres` : p.shape === 'cone' ? `a heap ${F.sig(2 * g.r, 2)} metres across and ${F.sig(g.h, 2)} high` : `a coil ${F.sig(2 * g.r, 2)} metres across and ${F.sig(g.h, 2)} high`;
  return `${p.label}: ${m.text}, drawn as ${p.look}, ${dims}`;
}

/** Text facts for the caption under the scene. */
export function pileFacts(d) {
  return d.piles.map((p) => ({ id: p.id, label: p.label, look: p.look, density: DENSITIES[p.density], geo: p.geo, kg: p.kg, yearKg: p.yearKg, shape: p.shape }));
}
export { pileGeometry, HEAP_ANGLE_DEG };
