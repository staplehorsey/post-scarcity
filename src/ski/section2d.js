// 2D fallback for the cutaway: the same layout() as the 3D scene, drawn as one SVG long section in
// world metres (one scale on both axes).  Used when WebGL is unavailable.
import { REFS, sectionProfile, FT } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
const STRATA = [0, 9, 70, 190, 360, 560, 820, 1080, 1420, 1900];
const FILL = ['#6b5540', '#c4ad88', '#b9a283', '#ab9679', '#a08b74', '#93806d', '#887667', '#7d6c61', '#73635c', '#6a5b57'];
const n0 = (x) => Math.round(x).toLocaleString('en-US');

export function mountSection(host, { c, a, layout }) {
  const doc = host.ownerDocument;
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'ski2d'); svg.setAttribute('role', 'img');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  host.appendChild(svg);
  let L = layout, cv = c, stop = 'cut';

  function views() {
    const H = L.heap, B = -L.slab.bottomY;
    return {
      park: [-700, -520, 2600, 900],
      cut: [-900, -1100, L.yard.x1 + 1100, B + 1400],
      hall: [200, 0, 2600, 1100],
      base: [L.W - 1900, -200, 2700, B + 300],
      heap: [L.slab.x1 + 200, -1100, L.yard.x1 - L.slab.x1 + 200, 1500],
      all: [-900, -1100, L.yard.x1 + 1100, B + 1400],
    };
  }
  function draw() {
    const { W, slab } = L, B = -slab.bottomY, prof = sectionProfile(L, 64);
    const pts = (arr) => arr.map(([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`).join(' ');
    const hall = pts([...prof.roof, ...prof.floor.slice().reverse()]);
    const gp = L.pillarGrid;
    let s = `<title>Long section of the underground resort, to scale: ${n0(cv.toBaseFloorM)} m from the ground to the base lodge.</title>`;
    s += `<rect class="ski2d-sky" x="-20000" y="-6000" width="60000" height="6000" fill="#f7f0df"/>`;
    for (let i = 0; i < STRATA.length - 1; i++) { const y0 = STRATA[i], y1 = Math.min(B, STRATA[i + 1]); if (y0 < B) s += `<rect x="${slab.x0}" y="${y0}" width="${W - slab.x0}" height="${y1 - y0}" fill="${FILL[i]}"/>`; }
    s += `<rect class="ski2d-ground" x="${slab.x0}" y="-6" width="${W - slab.x0}" height="12" fill="#8fb574"/>`;
    s += `<polygon class="ski2d-hall" points="${hall}" fill="#eaf5fb" stroke="#bfe0f2" stroke-width="3"/>`;
    for (let i = 0; i < gp.nx; i++) {            // pillars met by the section, true width and spacing
      const x = gp.ox + i * gp.sp, x0 = x - gp.pw / 2, x1 = x + gp.pw / 2;
      s += `<polygon class="ski2d-pillar" points="${pts([[x0, L.floorY(x0)], [x1, L.floorY(x1)], [x1, L.roofY(x1)], [x0, L.roofY(x0)]])}" fill="#8a7f78"/>`;
    }
    s += `<polyline points="${pts(prof.roof)}" fill="none" stroke="#9fd2ee" stroke-width="7"/>`;
    s += `<rect class="ski2d-sump" x="${W - 260}" y="${cv.toBaseFloorM}" width="260" height="${L.sumpM}" fill="#2c3a44"/>`;
    s += `<rect x="${L.portal.x - 45}" y="-18" width="90" height="18" fill="#9ecbd8"/>`;
    // depth staff
    for (let d = 0; d < cv.totalM; d += 100) s += `<rect x="${W + 60}" y="${d}" width="34" height="${Math.min(100, cv.totalM - d)}" fill="${(d / 100) % 2 ? '#fbf6ea' : '#2b2620'}"/>`;
    for (const d of [0, 250, 500, 750, 1000]) if (d < cv.toBaseFloorM - 60) s += `<text x="${W + 120}" y="${d + 26}" class="ski2d-t">${d ? `${n0(d)} m · ${n0(d / FT)} ft` : 'ground'}</text>`;
    s += `<text x="${W + 120}" y="${cv.toBaseFloorM + 10}" class="ski2d-t ski2d-strong" data-2d="base">${n0(cv.toBaseFloorM)} m · ${n0(cv.toBaseFloorM / FT)} ft</text>`;
    s += `<text x="140" y="${L.rockCoverM / 2 + 22}" class="ski2d-t ski2d-light">${n0(L.rockCoverM)} m cover</text>`;
    // yard: heap (cone at the angle of repose), cube, references
    const H = L.heap, Y = L.yard;
    s += `<rect x="${Y.x0}" y="0" width="${Y.x1 - Y.x0}" height="60" fill="#e0d3b6"/>`;
    s += `<polygon class="ski2d-heap" points="${H.x - H.radiusM},0 ${H.x + H.radiusM},0 ${H.x},${-H.heightM}" fill="#9a8a78"/>`;
    s += `<rect class="ski2d-cube" x="${H.x - H.cubeM / 2}" y="${-H.cubeM}" width="${H.cubeM}" height="${H.cubeM}" fill="none" stroke="#2b2620" stroke-width="6" stroke-dasharray="26 18"/>`;
    s += `<text x="${H.x}" y="${-H.cubeM - 60}" text-anchor="middle" class="ski2d-t ski2d-strong">rock removed: cone ${n0(H.heightM)} m high, or a cube ${n0(H.cubeM)} m a side</text>`;
    let x = H.x + H.radiusM + 250;
    for (const R of REFS.slice(0, 4)) {
      const tri = R.id === 'pyramid' || R.id === 'burj';
      s += tri ? `<polygon class="ski2d-ref" data-ref="${R.id}" points="${x},0 ${x + R.widthM},0 ${x + R.widthM / 2},${-R.heightM}" fill="#b9c4c8"/>`
        : `<rect class="ski2d-ref" data-ref="${R.id}" x="${x}" y="${-R.heightM}" width="${R.widthM}" height="${R.heightM}" fill="#b9c4c8"/>`;
      s += `<text x="${x + R.widthM / 2}" y="110" text-anchor="middle" class="ski2d-t ski2d-small">${R.name.replace(/ \(.*\)/, '').replace('Great Pyramid of Giza', 'Great Pyramid')} ${n0(R.id === 'carrier' ? R.widthM : R.heightM)} m</text>`;
      x += R.widthM + 300;
    }
    s += `<g class="ski2d-ruler" transform="translate(${slab.x0 + 200} ${-170})">${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 100}" width="100" height="36" fill="${i % 2 ? '#fbf6ea' : '#2b2620'}"/>`).join('')}<text x="500" y="-22" text-anchor="middle" class="ski2d-t">1 km</text></g>`;
    svg.innerHTML = s;
    svg.setAttribute('viewBox', views()[stop].join(' '));
  }
  draw();
  return {
    update(c2, a2, L2) { cv = c2; L = L2; draw(); },
    goTo(id) { if (views()[id]) { stop = id; svg.setAttribute('viewBox', views()[id].join(' ')); } },
    /** Drawn size of the hall in metres (bounding box of the SVG polygon in user units). */
    metrics() { const b = svg.querySelector('.ski2d-hall').getBBox(); return { hall: { x: b.x, y: b.y, width: b.width, height: b.height } }; },
    destroy() { svg.remove(); },
  };
}
