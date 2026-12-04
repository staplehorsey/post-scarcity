// Underground Breckenridge explorer.  Entry point: openSki({ attraction, container }) -> { destroy() }.
// Every figure shown is read from src/data/breckenridge.js or recomputed from it with recompute()
// below, which mirrors tests/breck.test.mjs line for line (tests/ski.spec.mjs checks they agree).
// No libraries; drawings are inline SVG in world metres, so one scale applies to both axes.
import { BRECK } from './data/breckenridge.js';
import { ATTRACTIONS } from './data/attractions.js';

const FT = 0.3048, ACRE = 4046.8564224, YEAR_S = 365.25 * 86400, HP = 745.7, GAL = 3.785411784e-3;
const MILE = 1609.344;
/** Years bracketing the cooling-rock design point, as in tests/breck.test.mjs (flux(1), flux(30)). */
export const FLUX_RANGE_YEARS = [1, 30];

/** Same derivation as tests/breck.test.mjs recompute(), with optional assumption overrides. */
export function recompute(B = BRECK, overrides = {}) {
  const a = Object.fromEntries(Object.entries(B.underground.assumptions).map(([k, v]) => [k, v.value]));
  Object.assign(a, overrides);
  const s = B.stats;
  const out = {};
  const verticalM = (s.summitElevFt - s.baseElevFt) * FT;
  const skiableM2 = s.skiableAcres * ACRE;
  out.verticalM = verticalM;
  out.skiableKm2 = skiableM2 / 1e6;
  const summitFloorM = a.rockCoverM + a.clearHeightM;
  out.summitFloorM = summitFloorM;
  out.toBaseFloorM = summitFloorM + verticalM;
  out.totalM = out.toBaseFloorM + a.sumpM;
  const openM2 = skiableM2 * a.openAreaFactor;
  const meanCrownDepthM = a.rockCoverM + verticalM / 2;
  const maxCrownDepthM = a.rockCoverM + verticalM;
  const sigmaV = (z) => a.rockDensityKgM3 * a.gMS2 * z / 1e6;
  const share = Math.max(a.minPillarShare, sigmaV(meanCrownDepthM) / a.pillarAllowMPa);
  out.pillarShare = share;
  out.pillarShareAtBase = Math.max(a.minPillarShare, sigmaV(maxCrownDepthM) / a.pillarAllowMPa);
  const r = Math.sqrt(share);
  const pillarW = a.clearSpanM * r / (1 - r);
  out.pillarWidthM = pillarW;
  out.pillarSpacingM = pillarW + a.clearSpanM;
  const grossM2 = openM2 / (1 - share);
  out.openKm2 = openM2 / 1e6;
  out.planKm2 = grossM2 / 1e6;
  const nPillars = grossM2 / out.pillarSpacingM ** 2;
  out.pillarCount = nPillars;
  const inclineM = Math.hypot(B.envelope.ewKm * 1000, out.toBaseFloorM);
  const accessM3 = a.funicularTunnels * inclineM * a.funicularTunnelM2
    + a.shafts * out.totalM * Math.PI * a.shaftRadiusM ** 2;
  out.accessM3 = accessM3;
  out.hallM3 = openM2 * a.clearHeightM;
  out.volumeM3 = out.hallM3 + accessM3;
  out.rockTonnes = out.volumeM3 * a.rockDensityKgM3 / 1000;
  out.excavLow = out.rockTonnes / a.excavationFastTPerYr;
  out.excavHigh = out.rockTonnes / a.excavationSlowTPerYr;
  out.galleryM3 = s.pisteKm * 1000 * a.galleryWidthM * a.galleryHeightM;
  out.galleryKm2 = s.pisteKm * 1000 * a.galleryWidthM / 1e6;
  out.rockTempAtBaseC = a.surfaceGroundTempC + a.gradientCPerKm * out.toBaseFloorM / 1000;
  const meanFloorDepthM = summitFloorM + verticalM / 2;
  out.rockTempMeanC = a.surfaceGroundTempC + a.gradientCPerKm * meanFloorDepthM / 1000;
  const alpha = a.rockConductivityWmK / (a.rockDensityKgM3 * a.rockHeatCapJkgK);
  const dT = out.rockTempMeanC - a.hallTempC;
  const wallM2 = 2 * openM2 + nPillars * 4 * pillarW * a.clearHeightM;
  out.rockSurfaceKm2 = wallM2 / 1e6;
  const flux = (yr) => a.rockConductivityWmK * dT / Math.sqrt(Math.PI * alpha * yr * YEAR_S) * wallM2 / 1e6;
  out.heatFluxMW = flux(a.fluxYear);
  out.heatFluxYear1MW = flux(FLUX_RANGE_YEARS[0]);
  out.heatFluxYear30MW = flux(FLUX_RANGE_YEARS[1]);
  out.steadyGeothermalMW = a.crustHeatFlowWm2 * grossM2 / 1e6;
  out.lightingMW = a.lux * openM2 / (a.ledLmPerW * a.lightUtilisation) / 1e6;
  out.peopleMW = a.cccSkiers * a.metabolicW / 1e6;
  const liftHp = B.lifts.reduce((t, l) => t + (l.hp || 0), 0);
  out.liftInstalledMW = liftHp * HP / 1e6;
  out.liftMW = out.liftInstalledMW * a.liftLoadFactor;
  out.ventM3s = a.cccSkiers * a.ventLPerSPerson / 1000;
  out.ventMW = out.ventM3s * a.airDensityKgM3 * a.ventEnthalpyKJkg / 1000;
  out.fanMW = out.ventM3s * a.fanPressurePa / a.fanEfficiency / 1e6;
  out.transportPph = a.cccSkiers / a.arrivalHours;
  out.transportMW = out.transportPph * a.personKg * a.gMS2 * out.toBaseFloorM / 3600 / a.hoistEfficiency / 1e6;
  out.snowInitialT = skiableM2 * a.snowDepthM * a.snowDensityKgM3 / 1000;
  out.snowWaterM3 = out.snowInitialT;
  out.snowTopUpT = skiableM2 * a.snowTopUpKgM2Night * 365 / 1000;
  out.snowMW = out.snowTopUpT * 1000 * a.snowEnergyKJkg * 1000 / YEAR_S / 1e6;
  out.heatLoadMW = out.heatFluxMW + out.snowMW
    + a.dutyFraction * (out.lightingMW + out.peopleMW + out.liftMW + out.ventMW);
  out.refrigerationMW = out.heatLoadMW / a.cop;
  out.totalPowerMW = out.lightingMW + out.refrigerationMW + out.liftMW + out.transportMW + out.fanMW;
  out.annualGWh = (a.dutyFraction * (out.lightingMW + out.liftMW + out.transportMW + out.fanMW) + out.refrigerationMW) * 8760 / 1000;
  out.skiersAtOnce = a.cccSkiers;
  out.perYear = s.skierVisits.value / a.realSeasonDays * 365;
  out.perYearAtCCC = a.cccSkiers * 365;
  out.kWhPerVisit = out.annualGWh * 1e6 / out.perYear;
  out.megacityCount = a.usSkierVisits / out.perYear;
  out.megacityCountAtCCC = a.usSkierVisits / out.perYearAtCCC;
  out.liftCapacityPph = B.lifts.reduce((t, l) => t + (l.capacityPph || 0), 0);
  out.breckSnowmakingM3 = a.breckSnowmakingGalPerYr * GAL;
  // Extras used only by the drawings (not in the test's recompute).
  out.meanFloorDepthM = meanFloorDepthM;
  out.inclineM = inclineM;
  return out;
}

/** The three assumptions the reader can move.  Bounds are control limits, not findings. */
export const DIALS = [
  { key: 'lux', label: 'Light on the snow', min: 500, max: 20000, log: true, step: 0.01 },
  { key: 'clearHeightM', label: 'Clear height, floor to roof', min: 25, max: 115, step: 1 },
  { key: 'rockCoverM', label: 'Rock cover above the summit end', min: 25, max: 200, step: 1 },
];

// ---------------------------------------------------------------------------------- format
const U = BRECK.underground, S = BRECK.stats, A0 = U.assumptions;
const nfCache = new Map();
const nf = (d) => { if (!nfCache.has(d)) nfCache.set(d, new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })); return nfCache.get(d); };
const fmt = (x, d = 0) => nf(d).format(x).replace(/^-/, '−');
/** Three significant figures by default, with thousands separators. */
function sig(x, n = 3) {
  if (!Number.isFinite(x)) return 'n/a';
  if (x === 0) return '0';
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const d = Math.max(0, n - 1 - mag);
  const p = 10 ** (mag - n + 1);
  return fmt(mag >= n ? Math.round(x / p) * p : x, d);
}
function big(x, n = 3) {
  const ax = Math.abs(x);
  if (ax >= 1e9) return `${sig(x / 1e9, n)} billion`;
  if (ax >= 1e6) return `${sig(x / 1e6, n)} million`;
  return sig(x, Math.max(n, Math.floor(Math.log10(Math.max(ax, 1))) + 1));
}
const mOnly = (x) => `${fmt(x)} m`;
const ftOnly = (x) => `${fmt(x / FT)} ft`;
const mft = (x) => `${fmt(x)} m (${fmt(x / FT)} ft)`;
const degC = (x, d = 1) => `${fmt(x, d)} °C`;
const pct = (x, d = 1) => `${fmt(x * 100, d)}%`;
const times = (x) => `${sig(x, x >= 100 ? 3 : 2)}×`;
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const srcOf = (id) => BRECK.sources.find((x) => x.id === id);
const cmp = (src, unit) => U.comparisons.find((k) => k.src === src && (!unit || k.unit === unit));
const UNIT = { m3: 'm³', km2: 'km²', t: 't', m: 'm' };

const DIFF = [
  { id: 'green', name: 'Green circle', short: 'Easiest' },
  { id: 'blue', name: 'Blue square', short: 'Intermediate' },
  { id: 'black', name: 'Black diamond', short: 'Advanced' },
  { id: 'double-black', name: 'Double black diamond', short: 'Expert' },
  { id: 'terrain-park', name: 'Terrain park', short: 'Park' },
];
function mark(id, size = 16) {
  const d = DIFF.find((x) => x.id === id);
  const body = {
    green: '<circle cx="12" cy="12" r="8.2" fill="#2f8f4e" stroke="#17522c" stroke-width="1.2"/>',
    blue: '<rect x="4.4" y="4.4" width="15.2" height="15.2" rx="1.2" fill="#2a6fc0" stroke="#163f73" stroke-width="1.2"/>',
    black: '<path d="M12 2.6 20.2 12 12 21.4 3.8 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/>',
    'double-black': '<path d="M7.6 4.6 14 12 7.6 19.4 1.2 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/><path d="M16.4 4.6 22.8 12 16.4 19.4 10 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/>',
    'terrain-park': '<rect x="2.4" y="6.6" width="19.2" height="10.8" rx="5.4" fill="#e08a1e" stroke="#8a4f08" stroke-width="1.2"/>',
  }[id];
  return `<svg class="ski-mark" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${d.name}"><title>${d.name}</title>${body}</svg>`;
}

// ------------------------------------------------------------------------------ small utils
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const lerp = (p, q, t) => p + (q - p) * t;
const P = (x) => Math.round(x * 10) / 10;
function hex(c0, c1, t) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const x = p(c0), y = p(c1);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('');
}
function tempColor(T, a) {
  const t = clamp((T - a.surfaceGroundTempC) / 100, 0, 1);
  return t < 0.32 ? hex('#8fa3a8', '#d99a4e', t / 0.32) : hex('#d99a4e', '#a5301c', (t - 0.32) / 0.68);
}
const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------------- descent: world
const W_M = BRECK.envelope.ewKm * 1000;          // east-west extent of the real resort, metres
const LAND_M = 90;                                // flat top-station landing west of the fall line (schematic)
const STRATA = [0, 9, 70, 190, 360, 560, 820, 1080, 1420, 1900, 2500, 3200, 4100, 5600, 14000];
const STRATA_FILL = ['#5d4a37', '#bda886', '#ad9a7d', '#a08d76', '#93826f', '#877768', '#7b6c62', '#70625c', '#665957', '#5c5052', '#53484d', '#4b4148', '#433a43', '#3b333d'];
const REF_X = { metro: -330, burj: W_M + 430, kiruna: W_M + 900, gotthard: W_M + 1260, mponeng: W_M + 1620, kola: W_M + 1930 };

/** Hall floor depth along the section.  End points are exact; the curve between them is schematic. */
function makeProfile(c) {
  const f = (t) => 1 - (1 - clamp(t, 0, 1)) ** 1.6;
  return (x) => c.summitFloorM + c.verticalM * f(x / W_M);
}

function buildWorld(c, a) {
  const floor = makeProfile(c), H = a.clearHeightM, roof = (x) => floor(x) - H;
  const X0 = -9000, X1 = W_M + 11000;
  const o = [];
  // strata
  const wav = (i, x) => (i < 2 ? 0 : Math.sin(x / (900 + i * 130) + i * 1.7) * (10 + i * 5) + Math.sin(x / (310 + i * 40) + i) * (3 + i));
  for (let i = 0; i < STRATA.length - 1; i++) {
    let d = '';
    for (let x = X0; x <= X1; x += 250) d += `${d ? 'L' : 'M'}${x} ${P(STRATA[i] + wav(i, x))}`;
    for (let x = X1; x >= X0; x -= 250) d += `L${x} ${P(STRATA[i + 1] + wav(i + 1, x))}`;
    o.push(`<path d="${d}Z" fill="${STRATA_FILL[i]}"/>`);
  }
  o.push(`<rect x="${X0}" y="0" width="${X1 - X0}" height="14000" fill="url(#skiHeat)"/>`);
  // faint bedding lines for texture
  const rb = rng(11);
  for (let i = 0; i < 34; i++) {
    const y0 = 30 + rb() * 3900, x0 = -2500 + rb() * (W_M + 5000), len = 500 + rb() * 1600;
    o.push(`<path class="ski-bed" d="M${P(x0)} ${P(y0)}q${P(len / 2)} ${P(rb() * 40 - 20)} ${P(len)} ${P(rb() * 30 - 15)}"/>`);
  }
  // grass line
  o.push(`<rect x="${X0}" y="-2.2" width="${X1 - X0}" height="4" fill="#5f8f55"/>`);

  // garden city on the surface (illustrative silhouettes; not counted)
  const rc = rng(5), city = [], trees = [];
  const keepOut = [[-110, 30], [REF_X.metro - 40, REF_X.metro + 60], [REF_X.burj - 90, REF_X.burj + 90], [REF_X.kiruna - 50, REF_X.kiruna + 50], [REF_X.mponeng - 50, REF_X.mponeng + 50]];
  for (let x = X0; x < X1;) {
    const w = 34 + rc() * 22, gap = 26 + rc() * 90;
    const cluster = 0.5 + 0.5 * Math.sin(x / 700) * Math.sin(x / 2300 + 1);
    const h = 26 + rc() * 70 + cluster * cluster * 190 * rc();
    const blocked = keepOut.some(([p, q]) => x + w > p && x < q);
    if (!blocked) {
      const tone = ['#efe3cb', '#e4d2b0', '#f6eedd', '#d9c19b', '#e9dcc3'][Math.floor(rc() * 5)];
      city.push(`<rect x="${P(x)}" y="${P(-h)}" width="${P(w)}" height="${P(h)}" fill="${tone}"/>`);
      const steps = Math.max(1, Math.floor(h / 38));
      for (let k = 1; k <= steps; k++) city.push(`<rect x="${P(x - 1.5)}" y="${P(-h * k / (steps + 0.4))}" width="${P(w + 3)}" height="2.6" fill="#6f9a5c"/>`);
    }
    for (let tx = x + w + 6; tx < x + w + gap - 4; tx += 11 + rc() * 9) {
      if (keepOut.slice(0, 1).some(([p, q]) => tx > p - 6 && tx < q + 6) && rc() < 0.5) continue;
      const r = 4 + rc() * 4;
      trees.push(`<circle cx="${P(tx)}" cy="${P(-r - 2)}" r="${P(r)}" fill="${rc() < 0.5 ? '#6f9a5c' : '#527f4c'}"/>`);
    }
    x += w + gap;
  }
  o.push(`<g class="ski-city">${city.join('')}${trees.join('')}</g>`);

  // access shafts (schematic positions along the section; costed at full depth in the ledger)
  const shaftW = a.shaftRadiusM * 2;
  for (let i = 0; i < a.shafts; i++) {
    const x = W_M * (i + 0.5) / a.shafts;
    o.push(`<rect class="ski-shaft" x="${P(x - shaftW / 2)}" y="0" width="${shaftW}" height="${P(roof(x))}"/>`);
    o.push(`<path class="ski-headhouse" d="M${P(x - 11)} 0v-9l11-6 11 6v9z"/>`);
  }
  // funicular (one of the inclined tunnels: straight from the portal to the base lodge)
  o.push(`<path class="ski-funi" d="M${-LAND_M / 2 + 14} 0L${P(W_M - 130)} ${P(c.toBaseFloorM - 4)}"/>`);

  // the hall
  let hall = `M${-LAND_M} ${P(roof(0))}`;
  for (let x = 0; x <= W_M; x += 15) hall += `L${x} ${P(roof(x))}`;
  hall += `L${W_M} ${P(roof(W_M))}L${W_M} ${P(floor(W_M))}`;
  for (let x = W_M; x >= 0; x -= 15) hall += `L${x} ${P(floor(x))}`;
  hall += `L${-LAND_M} ${P(floor(0))}Z`;
  o.push(`<path class="ski-hallglow" d="${hall}"/>`);
  o.push(`<path class="ski-hall" d="${hall}"/>`);
  let sky = `M${-LAND_M} ${P(roof(0))}`, skyB = '';
  for (let x = 0; x <= W_M; x += 15) { sky += `L${x} ${P(roof(x))}`; skyB = `L${x} ${P(roof(x) + H * 0.3)}` + skyB; }
  o.push(`<path class="ski-skyband" d="${sky}${skyB}L${-LAND_M} ${P(roof(0) + H * 0.3)}Z"/>`);

  // sump and plant below the base lodge
  o.push(`<rect class="ski-sump" x="${W_M - 300}" y="${P(c.toBaseFloorM)}" width="300" height="${a.sumpM}"/>`);
  o.push(`<rect class="ski-sumpwater" x="${W_M - 292}" y="${P(c.toBaseFloorM + a.sumpM * 0.45)}" width="150" height="${P(a.sumpM * 0.55 - 3)}"/>`);
  for (let i = 0; i < 4; i++) o.push(`<rect class="ski-plant" x="${W_M - 126 + i * 30}" y="${P(c.toBaseFloorM + 8)}" width="20" height="${P(a.sumpM - 12)}" rx="2"/>`);

  // pillars: true width and spacing; drawn pale because they stand behind the section plane
  const sp = c.pillarSpacingM, pw = c.pillarWidthM, nP = Math.floor((W_M - 260) / sp);
  const hi = [];
  for (let i = 0; i < nP; i++) {
    const x0 = (i + 0.5) * sp - pw / 2, x1 = x0 + pw;
    o.push(`<path class="ski-pillar" d="M${P(x0)} ${P(roof(x0) - 0.5)}L${P(x1)} ${P(roof(x1) - 0.5)}L${P(x1)} ${P(floor(x1) + 0.5)}L${P(x0)} ${P(floor(x0) + 0.5)}Z"/>`);
    // spruce at the foot of each pillar ("forest islands"), illustrative
    const rt = rng(100 + i);
    for (let k = 0; k < 9; k++) {
      const tx = x0 - 16 + rt() * (pw + 32), th = Math.min(H * 0.55, 15 + rt() * 13), fy = floor(tx);
      hi.push(`<path class="ski-spruce" d="M${P(tx)} ${P(fy - th)}l${P(th * 0.17)} ${P(th)}h${P(-th * 0.34)}z"/>`);
    }
  }
  // snow surface (stroke only; the pack is thinner than a pixel at most zooms)
  let snow = `M${-LAND_M} ${P(floor(0))}`;
  for (let x = 0; x <= W_M; x += 15) snow += `L${x} ${P(floor(x))}`;
  o.push(`<path class="ski-snow" d="${snow}"/>`);
  // chairlift line, skiers (illustrative, high zoom only)
  const towerH = Math.min(14, H * 0.4);
  let cable = '';
  for (let x = 140; x < W_M - 240; x += 95) {
    hi.push(`<path class="ski-tower" d="M${x} ${P(floor(x))}v${-towerH}m-3 0h6"/>`);
    cable += `${cable ? 'L' : 'M'}${x} ${P(floor(x) - towerH)}`;
    hi.push(`<rect class="ski-chair" x="${x + 40}" y="${P(floor(x + 40) - towerH + 1.5)}" width="2.6" height="3"/>`);
  }
  hi.push(`<path class="ski-cable" d="${cable}"/>`);
  const rs = rng(77);
  for (let i = 0; i < 260; i++) { const x = rs() * (W_M - 300); hi.push(`<circle class="ski-skier" cx="${P(x)}" cy="${P(floor(x) - 1.2)}" r="0.9"/>`); }
  // top station and base lodge
  const f0 = floor(0), fB = c.toBaseFloorM;
  hi.push(`<path class="ski-lodge" d="M${-LAND_M + 8} ${P(f0)}v-9l14-5 14 5v9z"/>`);
  o.push(`<path class="ski-lodge" d="M${W_M - 210} ${P(fB)}v-12l30-9 30 9v-4h70v16z"/>`);
  o.push(`<g class="ski-lod-hi">${hi.join('')}</g>`);

  // portal pavilion and its lift down to the top station
  const px = -LAND_M / 2;
  o.push(`<rect class="ski-portalshaft" x="${px - 4}" y="0" width="8" height="${P(roof(0))}"/>`);
  o.push(`<path class="ski-pavilion" d="M${px - 16} 0v-8l16-7 16 7v8z"/><path class="ski-pavroof" d="M${px - 19} -7.4l19-8.4 19 8.4"/>`);

  // ---- references, same scale ----
  const R = { metro: cmp('hongyancun'), burj: cmp('burj'), kiruna: cmp('kiruna'), gotthard: cmp('gotthard', 'm'), mponeng: cmp('mponeng'), kola: cmp('kola') };
  const ref = [];
  // deepest metro station
  { const x = REF_X.metro, d = R.metro.value;
    ref.push(`<path class="ski-ref-line" d="M${x + 60} 0L${x - 6} ${d - 7}"/><rect class="ski-ref-fill" x="${x - 52}" y="${d - 11}" width="104" height="11" rx="2"/><path class="ski-headhouse" d="M${x + 52} 0v-6h16v6z"/>`); }
  // Burj Khalifa hung upside down from street level (stepped taper is a silhouette, height exact)
  { const x = REF_X.burj, h = R.burj.value;
    const prof = [[0, 44], [0.06, 36], [0.2, 30], [0.36, 23], [0.52, 16], [0.66, 10.5], [0.77, 6], [0.86, 2.6], [1, 0.4]];
    let d = '';
    prof.forEach(([t, w], i) => { d += `${i ? 'L' : 'M'}${P(x - w)} ${P(t * h)}`; if (i < prof.length - 1 && i > 0) d += `L${P(x - prof[i + 1][1] - (w - prof[i + 1][1]) * 0.35)} ${P(t * h)}`; });
    [...prof].reverse().forEach(([t, w], i, arr) => { if (i > 0 && i < arr.length - 1) d += `L${P(x + arr[i - 1][1] + (w - arr[i - 1][1]) * 0.65)} ${P(t * h)}`; d += `L${P(x + w)} ${P(t * h)}`; });
    ref.push(`<path class="ski-burj" d="${d}Z"/>`); }
  // Kiruna: shaft to the main haulage level
  { const x = REF_X.kiruna, d = R.kiruna.value;
    ref.push(`<rect class="ski-ref-shaft" x="${x - 6}" y="0" width="12" height="${d}"/><path class="ski-ref-line" d="M${x - 190} ${d}h380"/><path class="ski-headhouse" d="M${x - 12} 0l6-30h12l6 30z"/>`); }
  // Gotthard: the tunnel bores under their deepest cover
  { const x = REF_X.gotthard, d = R.gotthard.value;
    ref.push(`<path class="ski-ref-dash" d="M${x} 0V${d - 8}"/><circle class="ski-ref-fill" cx="${x - 9}" cy="${d}" r="5"/><circle class="ski-ref-fill" cx="${x + 9}" cy="${d}" r="5"/><path class="ski-ref-line" d="M${x - 260} ${d}h520"/>`); }
  // Mponeng: stepped shafts to the current workings
  { const x = REF_X.mponeng, d = R.mponeng.value;
    ref.push(`<path class="ski-ref-shaftline" d="M${x} 0V${P(d * 0.62)}h60V${d}"/><path class="ski-ref-line" d="M${x - 130} ${d}h380"/><path class="ski-headhouse" d="M${x - 12} 0l6-30h12l6 30z"/>`); }
  // Kola borehole
  { const x = REF_X.kola, d = R.kola.value; ref.push(`<path class="ski-ref-bore" d="M${x} 0V${d}"/>`); }
  o.push(`<g class="ski-refs">${ref.join('')}</g>`);

  // ---- dimension brackets (world geometry, gated by stop) ----
  const dimV = (x, y0, y1, s) => `<path class="ski-dim" data-s="${s}" d="M${x - 5} ${P(y0)}h10M${x} ${P(y0)}V${P(y1)}M${x - 5} ${P(y1)}h10"/>`;
  const dimH = (x0, x1, y, s) => `<path class="ski-dim" data-s="${s}" d="M${P(x0)} ${P(y - 4)}v8M${P(x0)} ${P(y)}H${P(x1)}M${P(x1)} ${P(y - 4)}v8"/>`;
  const hx = hallStopX(c, a);                        // centre of a room between two pillars
  const half = a.clearSpanM / 2, ySpan = roof(hx - half) - 7, yPil = floor(hx + half + pw) + 7, xH = hx - half * 0.55;
  o.push(dimV(-LAND_M + 20, 0, roof(0), '1'), dimV(-14, roof(0), floor(0), '1'));
  o.push(dimH(hx - half, hx + half, ySpan, '2'));
  o.push(dimH(hx + half, hx + half + pw, yPil, '2'));
  o.push(dimV(xH, roof(xH), floor(xH), '2'));
  o.push(dimV(W_M + 22, c.toBaseFloorM, c.totalM, '4'));
  const xm = midX(c);
  o.push(dimV(xm, 0, roof(xm), '3'));

  // ---- labels (screen-space text anchored to world points) ----
  const T = (z) => a.surfaceGroundTempC + a.gradientCPerKm * z / 1000;
  const L = [];
  const lab = (x, y, lines, s, opt = {}) => L.push({ x, y, lines: [].concat(lines), s, a: 'start', dx: 8, dy: 4, ...opt });
  // overview
  lab(px, -16, ['Portal pavilion'], [0, 1], { a: 'middle', dx: 0, dy: -8, cls: 'strong' });
  lab(W_M * 0.42, roof(W_M * 0.42), ['The hall: one inclined room', `${fmt(BRECK.envelope.ewKm, 2)} km across, ${mft(c.verticalM)} of fall`], [0], { dy: -30, dx: 14, cls: 'strong', wide: true });
  lab(-LAND_M, floor(0), [`Top station ${mft(c.summitFloorM)}`], [0], { a: 'start', dx: -2, dy: 18, wide: true });
  lab(W_M, c.toBaseFloorM, [`Base lodge ${mOnly(c.toBaseFloorM)}`, `(${ftOnly(c.toBaseFloorM)})`], [0, 5], { a: 'end', dx: -6, dy: 20, cls: 'strong', wide: true });
  lab(REF_X.burj, R.burj.value, ['Burj Khalifa, inverted', mft(R.burj.value)], [0, 4, 5], { a: 'middle', dx: 0, dy: 18, wide: true });
  lab(REF_X.kiruna, R.kiruna.value, ['Kiruna mine haulage level', mft(R.kiruna.value)], [0, 5], { a: 'middle', dx: 0, dy: 18 });
  lab(REF_X.gotthard, R.gotthard.value, ['Gotthard Base Tunnel', `deepest rock cover ${mft(R.gotthard.value)}`], [0, 5], { a: 'middle', dx: 0, dy: 22 });
  lab(REF_X.mponeng + 60, R.mponeng.value, ['Mponeng gold mine workings', mft(R.mponeng.value)], [0, 5], { a: 'middle', dx: 0, dy: 18 });
  lab(REF_X.kola, R.gotthard.value * 1.22, ['Kola Superdeep Borehole', `runs on to ${mOnly(R.kola.value)}`, `(${ftOnly(R.kola.value)})`], [5], { dx: 9, dy: 0, wide: true });
  // portal
  lab(-LAND_M + 20, roof(0) / 2, [`Rock cover ${mft(a.rockCoverM)}`], [1], { a: 'end', dx: -10, dy: 4 });
  lab(-14, (roof(0) + floor(0)) / 2, ['Clear height', mft(H)], [1], { a: 'end', dx: -8, dy: -4, cls: 'cold' });
  lab(-LAND_M, floor(0), [`Top station floor ${mft(c.summitFloorM)}`], [1], { dx: 0, dy: 18, cls: 'strong' });
  lab(REF_X.metro, R.metro.value, ['Hongyancun, Chongqing', `deepest metro station, ${mft(R.metro.value)}`], [1], { a: 'middle', dx: 0, dy: 18 });
  lab(W_M * 0.5 / a.shafts, 34, [`Access shaft, ${fmt(shaftW)} m across`], [1], { dx: 10, dy: 0, hideIfOff: true });
  // hall
  lab(hx, ySpan, [`Clear span ${fmt(a.clearSpanM)} m`], [2], { a: 'middle', dx: 0, dy: -9 });
  lab(hx + half + pw / 2, yPil, [`Rock pillar ${fmt(pw)} m wide`, `one every ${fmt(sp)} m`], [2], { a: 'middle', dx: 0, dy: 18 });
  lab(xH, (roof(xH) + floor(xH)) / 2, [mOnly(H), `(${ftOnly(H)})`], [2], { dx: 7, dy: -2, cls: 'cold' });
  lab(hx - sp, roof(hx - sp), ['Artificial sky', `${fmt(a.lux)} lux`], [2], { a: 'middle', dx: 0, dy: 15, cls: 'cold' });
  lab(hx - sp * 0.62, floor(hx - sp * 0.62), [`Snow ${fmt(a.snowDepthM, 1)} m deep`, `air ${degC(a.hallTempC, 0)}`], [2], { a: 'end', dx: -4, dy: 22, cls: 'strong' });
  // mid
  lab(xm, roof(xm) * 0.5, [`${mft(roof(xm))} of rock overhead`], [3], { a: 'end', dx: -10 });
  lab(xm, floor(xm), [`Mean floor depth ${mft(c.meanFloorDepthM)}`, `rock here ${degC(c.rockTempMeanC)}, air ${degC(a.hallTempC, 0)}`], [3], { a: 'end', dx: 30, dy: 24, cls: 'strong' });
  lab(W_M * 2.5 / a.shafts, 150, [`Access shaft (${fmt(a.shafts)} in all)`], [3], { dx: 9, dy: 0 });
  lab(W_M * 0.62, c.toBaseFloorM * 0.62, [`Funicular tunnel (${fmt(a.funicularTunnels)} in all)`], [3], { dx: 10, dy: -8 });
  // base
  lab(W_M - 150, roof(W_M), [`Base lodge floor ${mft(c.toBaseFloorM)}`], [4], { a: 'middle', dx: 0, dy: -12, cls: 'strong' });
  lab(W_M, c.totalM, [`Sump and plant, ${fmt(a.sumpM)} m more`, `bottom of the dig ${mft(c.totalM)}`], [4], { a: 'end', dx: 0, dy: 20 });
  lab(W_M - 560, c.toBaseFloorM + 60, [`Rock at this depth: ${degC(T(c.toBaseFloorM))}`], [4], { a: 'start', dx: 0, dy: 0, cls: 'warm' });
  lab(W_M * (a.shafts - 0.5) / a.shafts, roof(W_M * (a.shafts - 0.5) / a.shafts) - 90, [`Lift shaft: ${mOnly(c.toBaseFloorM)} ride`], [4], { dx: 10 });
  return { svg: o.join(''), labels: L, floor, roof, T, R };
}
function hallStopX(c, a) { return 9 * c.pillarSpacingM; }   // centre of the room between pillars 9 and 10
function midX(c) {
  const floor = makeProfile(c); let lo = 0, hi = W_M;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (floor(m) < c.meanFloorDepthM) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Camera stops: a world rectangle to frame (metres) and a caption built from the data. */
function stops(c, a, narrow) {
  const floor = makeProfile(c), H = a.clearHeightM;
  const R = { metro: cmp('hongyancun'), burj: cmp('burj'), kiruna: cmp('kiruna'), gotthard: cmp('gotthard', 'm'), mponeng: cmp('mponeng'), kola: cmp('kola') };
  const hx = hallStopX(c, a), xm = midX(c), sp = c.pillarSpacingM;
  const T = (z) => a.surfaceGroundTempC + a.gradientCPerKm * z / 1000;
  const lobbyVsMetro = c.summitFloorM / R.metro.value;
  return [
    { id: 'overview', name: 'The whole dig', depth: 0,
      rect: narrow ? [-200, W_M + 160, -420, 1500] : [-520, W_M + 2050, -640, 1500], top: true,
      title: 'A mountain, turned inside out',
      text: `The city above stays flat. Under it, one sloping hall follows the shape of the real mountain from a top station ${mft(c.summitFloorM)} down to a base lodge ${mft(c.toBaseFloorM)} below the street. Drawn with one scale for both axes: the dig is ${fmt(BRECK.envelope.ewKm, 2)} km long and only ${mOnly(H)} high inside, so it reads as a thin bright seam in the rock.` },
    { id: 'portal', name: 'The portal', depth: 0,
      rect: narrow ? [-480, 110, -120, 190] : [-560, 420, -190, 230],
      title: 'A small door in a garden',
      text: `All the city sees is a pavilion. Below it, ${mft(a.rockCoverM)} of rock is left as a roof, then the hall opens ${mOnly(H)} high. You step out at the summit station ${mft(c.summitFloorM)} down, ${lobbyVsMetro < 1 ? 'a little shallower than' : 'deeper than'} the deepest metro station in the world (${mOnly(R.metro.value)}).` },
    { id: 'hall', name: 'Inside the hall', depth: floor(hx),
      rect: narrow ? [hx - sp * 0.95, hx + sp * 0.95, floor(hx) - H - 60, floor(hx) + 70] : [hx - sp * 2.4, hx + sp * 2.4, floor(hx) - H - 95, floor(hx) + 85],
      title: 'A cold room with a sky',
      text: `The roof is lit to ${fmt(a.lux)} lux, an overcast noon, and held ${mft(H)} above the snow so lift towers and spruce fit beneath it. No roof spans more than ${fmt(a.clearSpanM)} m: every ${fmt(sp)} m a pillar of living rock ${fmt(c.pillarWidthM)} m wide is left standing, dressed as the tree islands between runs. About ${fmt(Math.round(c.pillarCount / 10) * 10)} of them hold the roof up.` },
    { id: 'mid', name: 'Halfway down', depth: c.meanFloorDepthM,
      rect: narrow ? [xm - 420, xm + 420, -140, c.meanFloorDepthM + 160] : [xm - 1050, xm + 1050, -160, c.meanFloorDepthM + 190],
      title: 'The rock warms as you sink',
      text: `Halfway down the fall line the floor is ${mft(c.meanFloorDepthM)} deep and the rock around it is ${degC(c.rockTempMeanC)}, rising ${fmt(a.gradientCPerKm, 1)} °C with every kilometre. The air is kept at ${degC(a.hallTempC, 0)}. Here ${pct(c.pillarShare)} of the plan must stay as pillar; ${fmt(a.shafts)} shafts and ${fmt(a.funicularTunnels)} inclined funicular tunnels carry people, air and power.` },
    { id: 'base', name: 'The base lodge', depth: c.toBaseFloorM,
      rect: narrow ? [W_M - 420, W_M + 130, c.toBaseFloorM - 230, c.totalM + 80] : [W_M - 900, W_M + 760, c.toBaseFloorM - 420, c.totalM + 130],
      title: `${fmt(c.toBaseFloorM)} m under the street`,
      text: `The last run-out reaches the base lodge at ${mft(c.toBaseFloorM)}. The Burj Khalifa hung upside down from the street would stop ${mOnly(c.toBaseFloorM - R.burj.value)} short of it. The rock here is ${degC(T(c.toBaseFloorM))}, and ${pct(c.pillarShareAtBase)} of the plan has to stay as pillar. A ${fmt(a.sumpM)} m basement for meltwater and plant takes the dig to ${mft(c.totalM)}.` },
    { id: 'deep', name: 'For contrast', depth: c.totalM,
      rect: narrow ? [W_M + 150, W_M + 2050, -300, 4500] : [-520, W_M + 3100, -420, 4050], top: true,
      title: 'Deep, but mines go deeper',
      text: `Pull back. The base lodge is ${times(c.toBaseFloorM / R.burj.value)} the height of the Burj Khalifa, ${pct(c.toBaseFloorM / R.kiruna.value, 0)} of the way to Kiruna's main haulage level (${mOnly(R.kiruna.value)}), ${pct(c.toBaseFloorM / R.gotthard.value, 0)} of the rock over the Gotthard Base Tunnel (${mOnly(R.gotthard.value)}) and ${pct(c.toBaseFloorM / R.mponeng.value, 0)} of the depth of the Mponeng gold mine (${mOnly(R.mponeng.value)}). People already work far below this. Nobody has dug a room this wide.` },
  ];
}

// --------------------------------------------------------------------------- plan helpers
function footprint(targetKm2, ew, ns) {
  const shape = (n) => {
    const pts = [];
    for (let i = 0; i < 180; i++) {
      const th = i / 180 * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      const wob = 1 + 0.035 * Math.sin(5 * th + 1.1) + 0.025 * Math.sin(3 * th + 0.4);
      const x = clamp(Math.sign(cs) * Math.abs(cs) ** (2 / n) * ew / 2 * wob, -ew / 2, ew / 2);
      const y = clamp(Math.sign(sn) * Math.abs(sn) ** (2 / n) * ns / 2 * wob, -ns / 2, ns / 2);
      pts.push([x + ew / 2, y + ns / 2]);
    }
    return pts;
  };
  const area = (p) => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
  let lo = 0.9, hi = 40;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (area(shape(m)) < targetKm2) lo = m; else hi = m; }
  const pts = shape((lo + hi) / 2);
  return { pts, areaKm2: area(pts) };
}
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// ================================================================================= openSki
export function openSki({ attraction, container } = {}) {
  if (!container) throw new Error('openSki needs a container element');
  const doc = container.ownerDocument;
  const cssHref = new URL('./ski.css', import.meta.url).href;
  let link = doc.querySelector('link[data-ski-css]');
  const root = doc.createElement('div');
  root.className = 'ski';
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = cssHref; link.setAttribute('data-ski-css', '');
    root.style.visibility = 'hidden';
    const show = () => { root.style.visibility = ''; layoutAll(); };
    link.addEventListener('load', show, { once: true });
    link.addEventListener('error', show, { once: true });
    doc.head.appendChild(link);
  }
  const ac = new AbortController();
  const on = (el, ev, fn, opt) => el.addEventListener(ev, fn, { signal: ac.signal, ...opt });
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];

  const defaults = Object.fromEntries(DIALS.map((d) => [d.key, A0[d.key].value]));
  const state = { over: { ...defaults }, t: 0, cam: { cx: 0, cy: 0, k: 0.2 }, free: false, peak: 'all', diff: 'all', q: '', lift: null };
  let c = recompute(BRECK, state.over);
  let a = { ...Object.fromEntries(Object.entries(A0).map(([k, v]) => [k, v.value])), ...state.over };
  let world = null, stopList = [], raf = 0, destroyed = false;

  const runsNamed = BRECK.runs.filter((r) => r.difficulty !== 'terrain-park');
  const parks = BRECK.runs.filter((r) => r.difficulty === 'terrain-park');
  const simSki = ATTRACTIONS.find((x) => x.id === 'underground-ski');
  const place = attraction && (attraction.name || attraction.label);

  // --------------------------------------------------------------------------- skeleton
  root.innerHTML = `
  <header class="ski-head">
    <p class="ski-kicker">${place ? `Beneath ${esc(place)}` : esc(BRECK.stats.location)}</p>
    <h1 class="ski-title">Breckenridge, underground</h1>
    <p class="ski-lede" data-bind="lede"></p>
    <nav class="ski-nav" aria-label="Sections">
      <button type="button" data-goto="descent">The descent</button>
      <button type="button" data-goto="mountain">The mountain</button>
      <button type="button" data-goto="ledger">What it would take</button>
      <button type="button" data-goto="honesty">How sure is this</button>
    </nav>
  </header>

  <section class="ski-sec ski-descent" data-sec="descent" aria-labelledby="skiH1">
    <h2 id="skiH1" class="ski-sr">The descent: a cross-section to scale</h2>
    <div class="ski-stage" tabindex="0" role="group" aria-label="Cross-section of the underground resort, drawn to scale. Drag to pan; use the depth control below to descend.">
      <svg class="ski-svg" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="skiHeat" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="4200">
            <stop offset="0" stop-color="#b0401c" stop-opacity="0"/><stop offset="0.3" stop-color="#b0401c" stop-opacity="0.16"/><stop offset="1" stop-color="#a02c12" stop-opacity="0.62"/>
          </linearGradient>
          <linearGradient id="skiTemp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" data-t0/><stop offset="1" data-t1/></linearGradient>
          <filter id="skiGlow" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
        </defs>
        <g class="ski-world"></g>
        <g class="ski-hud"></g>
        <g class="ski-labels"></g>
      </svg>
      <div class="ski-zoom">
        <button type="button" data-zoom="1.6" aria-label="Zoom in">+</button>
        <button type="button" data-zoom="0.625" aria-label="Zoom out">−</button>
      </div>
      <p class="ski-scale-note" data-bind="scaleNote"></p>
    </div>
    <div class="ski-rail">
      <div class="ski-scrub">
        <button type="button" class="ski-btn" data-step="-1" aria-label="Previous stop">Up</button>
        <label class="ski-scrub-range"><span class="ski-sr">Descend through the section</span>
          <input type="range" min="0" max="5" step="0.01" value="0" data-bind="scrub" aria-describedby="skiCapTitle">
          <span class="ski-ticks" aria-hidden="true"></span>
        </label>
        <button type="button" class="ski-btn" data-step="1" aria-label="Next stop">Down</button>
        <button type="button" class="ski-btn ski-btn--play" data-play>Ride down</button>
      </div>
      <ol class="ski-stops"></ol>
      <div class="ski-caption" aria-live="polite">
        <p class="ski-cap-depth" data-bind="capDepth"></p>
        <h3 id="skiCapTitle" data-bind="capTitle"></h3>
        <p data-bind="capText"></p>
      </div>
    </div>
  </section>

  <section class="ski-sec ski-mountain" data-sec="mountain" aria-labelledby="skiH2">
    <div class="ski-sec-head">
      <h2 id="skiH2">The mountain, underground</h2>
      <p data-bind="mountainIntro"></p>
    </div>
    <div class="ski-mgrid">
      <figure class="ski-plan">
        <div class="ski-plan-svg"></div>
        <figcaption data-bind="planCap"></figcaption>
      </figure>
      <div class="ski-lifts">
        <h3>Lifts, drawn from their real lengths</h3>
        <p class="ski-note" data-bind="liftIntro"></p>
        <div class="ski-fan"></div>
        <div class="ski-liftcard" aria-live="polite"></div>
      </div>
    </div>
    <div class="ski-liftlist" role="group" aria-label="All lifts, by peak"></div>
    <div class="ski-runs">
      <div class="ski-runs-head">
        <h3 data-bind="runsTitle"></h3>
        <p class="ski-note" data-bind="runsNote"></p>
      </div>
      <div class="ski-filters">
        <div class="ski-chips" role="group" aria-label="Filter runs by peak" data-filter="peak"></div>
        <div class="ski-chips" role="group" aria-label="Filter runs by difficulty" data-filter="diff"></div>
        <label class="ski-search"><span class="ski-sr">Find a run by name</span><input type="search" placeholder="Find a run by name" data-bind="search" autocomplete="off"></label>
      </div>
      <p class="ski-count" data-bind="runCount" aria-live="polite"></p>
      <div class="ski-mix" data-bind="mix"></div>
      <div class="ski-runlist"></div>
    </div>
  </section>

  <section class="ski-sec ski-ledger" data-sec="ledger" aria-labelledby="skiH3">
    <div class="ski-sec-head">
      <h2 id="skiH3">What it would take</h2>
      <p data-bind="ledgerIntro"></p>
    </div>
    <div class="ski-lgrid">
      <form class="ski-dials" aria-label="Assumptions you can change">
        <h3>Move the assumptions that matter most</h3>
        <div class="ski-dial-list"></div>
        <button type="button" class="ski-btn" data-reset>Reset to the research defaults</button>
        <p class="ski-note">Everything on this page, the drawings included, recomputes from these three numbers.</p>
        <div class="ski-headline" data-bind="headline" aria-live="polite"></div>
      </form>
      <div class="ski-cards" data-bind="cards"></div>
    </div>
  </section>

  <section class="ski-sec ski-honesty" data-sec="honesty" aria-labelledby="skiH4">
    <div class="ski-sec-head">
      <h2 id="skiH4">How sure is this</h2>
      <p>An estimate built in the open. Open any of these to see what is measured, what is judged and where it comes from.</p>
    </div>
    <div data-bind="honesty"></div>
  </section>`;
  container.appendChild(root);

  // ------------------------------------------------------------------------- the descent
  const stage = $('.ski-stage'), svg = $('.ski-svg'), gWorld = $('.ski-world'), gHud = $('.ski-hud'), gLab = $('.ski-labels');
  const scrub = $('[data-bind="scrub"]');
  const size = () => ({ w: stage.clientWidth || 800, h: stage.clientHeight || 500 });
  const narrow = () => size().w < 620;
  const pads = () => (narrow() ? { l: 64, r: 50, t: 14, b: 30 } : { l: 84, r: 66, t: 20, b: 34 });

  function camFor(st) {
    const { w, h } = size(), p = pads();
    const [x0, x1, y0, y1] = st.rect;
    const aw = w - p.l - p.r, ah = h - p.t - p.b;
    const k = Math.max(1e-3, Math.min(aw / (x1 - x0), ah / (y1 - y0)));
    const cx = (x0 + x1) / 2 - ((p.l - p.r) / 2) / k;
    const cy = st.top ? y0 + (h / 2 - p.t) / k : (y0 + y1) / 2 - ((p.t - p.b) / 2) / k;
    return { cx, cy, k };
  }
  function camAt(t) {
    const i = clamp(Math.floor(t), 0, stopList.length - 1), j = Math.min(stopList.length - 1, i + 1), f = clamp(t - i, 0, 1);
    const A = camFor(stopList[i]), B = camFor(stopList[j]);
    // ease, and dip the zoom between far-apart stops so the move reads as travel
    const e = f * f * (3 - 2 * f);
    const dist = Math.hypot(B.cx - A.cx, B.cy - A.cy);
    const kMid = Math.min(A.k, B.k, size().w / (dist * 1.7 + 1));
    const lk = lerp(Math.log(A.k), Math.log(B.k), e) + (Math.log(kMid) - Math.min(Math.log(A.k), Math.log(B.k))) * Math.sin(Math.PI * e);
    return { cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), k: Math.exp(lk) };
  }
  const stopIndex = () => clamp(Math.round(state.t), 0, stopList.length - 1);

  function rebuildWorld() {
    world = buildWorld(c, a);
    gWorld.innerHTML = world.svg;
    stopList = stops(c, a, narrow());
    gLab.innerHTML = world.labels.map((l, i) => `<text class="ski-lab ${l.cls || ''}" data-i="${i}" text-anchor="${l.a}">${l.lines.map((t, n) => `<tspan x="0" dy="${n ? '1.25em' : 0}">${esc(t)}</tspan>`).join('')}</text>`).join('');
    $('.ski-stops').innerHTML = stopList.map((s, i) => `<li><button type="button" data-stop="${i}"><span class="ski-stop-n">${i + 1}</span><span class="ski-stop-name">${esc(s.name)}</span><span class="ski-stop-d">${s.depth ? mOnly(s.depth) : 'street level'}</span></button></li>`).join('');
    $('.ski-ticks').innerHTML = stopList.map((s, i) => `<i style="left:${i / (stopList.length - 1) * 100}%"></i>`).join('');
    scrub.max = String(stopList.length - 1);
  }

  function renderCam() {
    const { w, h } = size(), { cx, cy, k } = state.cam, p = pads();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    gWorld.setAttribute('transform', `translate(${P(w / 2 - cx * k)} ${P(h / 2 - cy * k)}) scale(${k})`);
    svg.classList.toggle('lod-hi', k >= 0.75);
    svg.classList.toggle('lod-lo', k < 0.4);
    const sx = (x) => (x - cx) * k + w / 2, sy = (y) => (y - cy) * k + h / 2;
    const yTop = cy - h / 2 / k, yBot = cy + h / 2 / k;
    const si = stopIndex();
    // labels
    const nw = narrow();
    for (const el of gLab.children) {
      const l = world.labels[+el.dataset.i];
      const X = sx(l.x) + l.dx, Y = sy(l.y) + l.dy;
      const vis = l.s.includes(si) && !(nw && l.wide) && X > p.l - 30 && X < w - p.r + 30 && Y > 8 && Y < h - 6;
      el.setAttribute('transform', `translate(${P(X)} ${P(Y)})`);
      el.classList.toggle('is-on', vis);
    }
    for (const el of gWorld.querySelectorAll('[data-s]')) el.style.display = el.dataset.s.split(',').includes(String(si)) ? '' : 'none';
    // HUD: depth ruler (m and ft) on the left, rock temperature on the right
    const hud = [];
    const pick = (steps, pxPer, minPx) => steps.find((s) => s * pxPer >= minPx) || steps[steps.length - 1];
    const y0s = clamp(sy(0), 0, h);
    hud.push(`<rect class="ski-hud-bg" x="0" y="0" width="${p.l - 8}" height="${h}"/><rect class="ski-hud-bg" x="${w - p.r + 8}" y="0" width="${p.r - 8}" height="${h}"/>`);
    const rx = p.l - (nw ? 28 : 34);
    hud.push(`<path class="ski-ruler" d="M${rx} ${P(y0s)}V${h}"/>`);
    const stepM = pick([10, 20, 50, 100, 200, 500, 1000, 2000], k, 38);
    for (let d = Math.max(0, Math.ceil(yTop / stepM) * stepM); d <= yBot; d += stepM) {
      const y = sy(d); if (y < 12 || y > h - 24) continue;
      hud.push(`<path class="ski-ruler" d="M${rx - 6} ${P(y)}h6"/><text class="ski-tick" x="${rx - 9}" y="${P(y + 3.5)}" text-anchor="end">${d === 0 ? '0 m' : fmt(d)}</text>`);
    }
    const stepFt = pick([50, 100, 200, 500, 1000, 2000, 5000, 10000], k * FT, 44);
    for (let d = Math.max(stepFt, Math.ceil(yTop / FT / stepFt) * stepFt); d * FT <= yBot; d += stepFt) {
      const y = sy(d * FT); if (y < 12 || y > h - 24 || Math.abs(y - y0s) < 12) continue;
      hud.push(`<path class="ski-ruler" d="M${rx} ${P(y)}h5"/><text class="ski-tick ski-tick--ft" x="${rx + 7}" y="${P(y + 3.5)}" transform="rotate(0)">${fmt(d)}${nw ? '' : ' ft'}</text>`);
    }
    hud.push(`<text class="ski-hud-title" x="${rx - 9}" y="${h - 8}" text-anchor="end">m</text><text class="ski-hud-title" x="${rx + 7}" y="${h - 8}">${nw ? 'ft' : 'depth'}</text>`);
    // temperature strip
    const tx = w - p.r + 12, zTop = Math.max(0, yTop), Tat = world.T;
    if (yBot > 0) {
      const g = svg.querySelector('#skiTemp');
      g.children[0].setAttribute('stop-color', tempColor(Tat(zTop), a));
      g.children[1].setAttribute('stop-color', tempColor(Tat(yBot), a));
      hud.push(`<rect x="${tx}" y="${P(y0s)}" width="7" height="${P(h - y0s)}" rx="3.5" fill="url(#skiTemp)"/>`);
      const pxPerC = k * 1000 / a.gradientCPerKm;
      const stepC = pick([1, 2, 5, 10, 20, 50], pxPerC, 34);
      const zOf = (T) => (T - a.surfaceGroundTempC) / a.gradientCPerKm * 1000;
      for (let T = Math.ceil(Tat(zTop) / stepC) * stepC; zOf(T) <= yBot; T += stepC) {
        const y = sy(zOf(T)); if (y < 14 || y > h - 24) continue;
        hud.push(`<path class="ski-ruler" d="M${tx + 7} ${P(y)}h4"/><text class="ski-tick ski-tick--t" x="${tx + 13}" y="${P(y + 3.5)}">${fmt(T)}°</text>`);
      }
      hud.push(`<text class="ski-hud-title" x="${w - 6}" y="${h - 8}" text-anchor="end">rock °C</text>`);
    }
    if (nw && si === 0) {
      const marks = [...['burj', 'kiruna', 'gotthard', 'mponeng'].map((key) => world.R[key]), { label: 'Base lodge floor', value: c.toBaseFloorM }];
      for (const r of marks) {
        const y = sy(r.value); if (y < 30 || y > h - 40) continue;
        hud.push(`<path class="ski-mark-line" d="M${p.l} ${P(y)}H${w - p.r}"/><text class="ski-lab is-on" text-anchor="end" x="${w - p.r - 4}" y="${P(y - 3)}">${esc(r.label)}: ${mOnly(r.value)}</text>`);
      }
    }
    gHud.innerHTML = hud.join('');
    const barM = pick([10, 20, 50, 100, 200, 500, 1000, 2000], k, nw ? 44 : 70);
    $('[data-bind="scaleNote"]').innerHTML = `<span class="ski-scalebar" style="width:${P(barM * k)}px"></span>${fmt(barM)} m (${fmt(barM / FT)} ft), same scale across and down`;
  }

  function renderCaption() {
    const i = stopIndex(), s = stopList[i];
    root.dataset.stop = String(i);
    $('[data-bind="capDepth"]').textContent = `Stop ${i + 1} of ${stopList.length}: ${s.name}${s.depth ? `, ${mft(s.depth)} below the street` : ''}`;
    $('[data-bind="capTitle"]').textContent = s.title;
    $('[data-bind="capText"]').textContent = s.text;
    $$('.ski-stops button').forEach((b, n) => { b.setAttribute('aria-current', n === i ? 'step' : 'false'); });
    scrub.setAttribute('aria-valuetext', `${s.name}${s.depth ? `, ${mOnly(s.depth)} deep` : ''}`);
  }
  function setT(t, { fromScrub = false } = {}) {
    const prev = stopIndex();
    state.t = clamp(t, 0, stopList.length - 1);
    state.free = false;
    state.cam = camAt(state.t);
    if (!fromScrub) scrub.value = String(state.t);
    if (stopIndex() !== prev || !root.dataset.stop) renderCaption();
    renderCam();
  }
  function stopAnim() { if (raf) cancelAnimationFrame(raf); raf = 0; const b = $('[data-play]'); if (b) b.textContent = 'Ride down'; }
  function animateTo(target, msPerStop = 1300) {
    stopAnim();
    target = clamp(target, 0, stopList.length - 1);
    if (prefersReduced()) { setT(target); return; }
    const from = state.t, dur = Math.max(350, Math.abs(target - from) * msPerStop), t0 = performance.now();
    const tick = (now) => {
      if (destroyed) return;
      const f = clamp((now - t0) / dur, 0, 1);
      setT(lerp(from, target, f));
      raf = f < 1 ? requestAnimationFrame(tick) : 0;
      if (!raf) stopAnim();
    };
    raf = requestAnimationFrame(tick);
  }
  on(scrub, 'input', () => { stopAnim(); setT(+scrub.value, { fromScrub: true }); });
  on(root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.stop != null) animateTo(+b.dataset.stop, 900);
    else if (b.dataset.step) animateTo(stopIndex() + +b.dataset.step, 900);
    else if (b.dataset.play != null) {
      if (raf) { stopAnim(); return; }
      if (prefersReduced()) { animateTo(stopIndex() >= stopList.length - 1 ? 0 : stopIndex() + 1); return; }
      if (state.t >= stopList.length - 1.01) setT(0);
      animateTo(stopList.length - 1, 3200); b.textContent = 'Pause';
    } else if (b.dataset.zoom) { stopAnim(); state.free = true; state.cam.k = clamp(state.cam.k * +b.dataset.zoom, 0.03, 8); renderCam(); }
    else if (b.dataset.goto) { const el = $(`[data-sec="${b.dataset.goto}"]`); el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' }); }
    else if (b.dataset.reset != null) { state.over = { ...defaults }; syncDials(); recomputeAll(); }
  });
  // drag to pan
  let drag = null;
  on(svg, 'pointerdown', (e) => { if (e.button) return; stopAnim(); drag = { x: e.clientX, y: e.clientY, cx: state.cam.cx, cy: state.cam.cy, moved: false }; });
  on(svg, 'pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(e.pointerId); } catch {} stage.classList.add('is-drag'); }
    state.free = true; state.cam.cx = drag.cx - dx / state.cam.k; state.cam.cy = drag.cy - dy / state.cam.k; renderCam();
  });
  const endDrag = () => { drag = null; stage.classList.remove('is-drag'); };
  on(svg, 'pointerup', endDrag); on(svg, 'pointercancel', endDrag);
  on(stage, 'keydown', (e) => {
    if (e.target !== stage) return;
    const step = 60 / state.cam.k;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); stopAnim(); state.free = true; state.cam.cx += mv[0]; state.cam.cy += mv[1]; renderCam(); }
    else if (e.key === '+' || e.key === '=') { state.free = true; state.cam.k = clamp(state.cam.k * 1.4, 0.03, 8); renderCam(); }
    else if (e.key === '-') { state.free = true; state.cam.k = clamp(state.cam.k / 1.4, 0.03, 8); renderCam(); }
  });

  // -------------------------------------------------------------------------- plan view
  function renderPlan() {
    const host = $('.ski-plan-svg');
    const wPx = Math.max(260, host.clientWidth || 520);
    const E = BRECK.envelope, ew = E.ewKm, ns = E.nsKm;
    const m = { l: 56, r: 30, t: 30, b: wPx > 420 ? 44 : 78 };
    const k = (wPx - m.l - m.r) / ew, hPx = ns * k + m.t + m.b;
    const X = (x) => P(m.l + x * k), Y = (y) => P(m.t + y * k);
    const fp = footprint(c.planKm2, ew, ns);
    // lon/lat to km inside the box: west edge at the Peak 8 summit longitude, north-south placement approximate
    const lat0 = E.baseLonLat[1], kmLon = 111.32 * Math.cos(lat0 * Math.PI / 180), kmLat = 111.2;
    const latC = E.summitLonLat[1];   // Peak 8 summit sits on the section line, in the middle of the five peaks
    const proj = ([lon, lat]) => [(lon - E.summitLonLat[0]) * kmLon, ns / 2 - (lat - latC) * kmLat];
    const o = [];
    o.push(`<rect class="ski-plan-rock" x="${X(0)}" y="${Y(0)}" width="${P(ew * k)}" height="${P(ns * k)}"/>`);
    o.push(`<path class="ski-plan-hall" d="M${fp.pts.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L')}Z"/>`);
    // pillars at true width and spacing
    const sp = c.pillarSpacingM / 1000, pw = c.pillarWidthM / 1000;
    let drawn = 0, d = '';
    for (let y = sp / 2; y < ns; y += sp) for (let x = sp / 2; x < ew; x += sp) {
      if (!inside([x, y], fp.pts)) continue;
      drawn++; d += `M${X(x - pw / 2)} ${Y(y - pw / 2)}h${P(pw * k)}v${P(pw * k)}h${P(-pw * k)}z`;
    }
    o.push(`<path class="ski-plan-pillars" d="${d}"/>`);
    // depth contours: floor depth along the fall line (west = summit end, east = base)
    const floor = makeProfile(c);
    o.push(`<clipPath id="skiPlanClip"><path d="M${fp.pts.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L')}Z"/></clipPath>`);
    // section line
    o.push(`<path class="ski-plan-section" d="M${X(0) - 10} ${Y(ns / 2)}H${X(ew) + 10}"/>`);
    o.push(`<text class="ski-plan-t" x="${X(0) - 14}" y="${Y(ns / 2) + 4}" text-anchor="end">A</text><text class="ski-plan-t" x="${X(ew) + 14}" y="${Y(ns / 2) + 4}">A′</text>`);
    // peaks: order north to south along the summit (west) edge, positions schematic
    BRECK.peaks.forEach((p, i) => {
      if (p.id === 'peak8') return;
      const y = (i + 0.5) / BRECK.peaks.length * ns;
      o.push(`<path class="ski-plan-peak" d="M${X(0.16)} ${Y(y) + 6}l7-12 7 12z"/><text class="ski-plan-peakname" x="${X(0.16) + 20}" y="${Y(y) + 5}">${esc(p.name)}</text>`);
    });
    // known points
    const ps = proj(E.summitLonLat);
    const pt = (xy, name, approx, dy = -8, anchor = 'end') => `<circle class="ski-plan-pt${approx ? ' is-approx' : ''}" cx="${X(xy[0])}" cy="${Y(xy[1])}" r="3.6"/><text class="ski-plan-t" x="${X(xy[0]) + (anchor === 'end' ? -7 : 7)}" y="${Y(xy[1]) + dy}" text-anchor="${anchor}">${esc(name)}${approx ? ' (approx.)' : ''}</text>`;
    ps[0] = 0.16 + 7 / k;
    o.push(`<path class="ski-plan-peak" d="M${X(ps[0]) - 7} ${Y(ps[1]) + 6}l7-12 7 12z"/><text class="ski-plan-peakname" x="${X(0.16) + 20}" y="${Y(ps[1]) - 8}">Peak 8 summit</text>`);
    E.bases.forEach((b, i) => { const xy = proj(b.lonLat); xy[0] = clamp(xy[0], 0, ew); o.push(pt(xy, wPx > 420 ? b.name : b.name.replace(/ \(.*\)/, ''), false, [4, -7, 4, 15, -7][i] ?? 4, 'end').replace(' (approx.)', '')); if (b.approx) o[o.length - 1] = o[o.length - 1].replace('ski-plan-pt', 'ski-plan-pt is-approx'); });
    // same-scale footprints for comparison
    const dub = cmp('skidubai', 'km2'), sar = U.comparisons.find((q) => q.src === 'sarawak' && q.unit === 'km2');
    const sq = (areaKm2, x, y, label, anchor = 'start') => { const s = Math.sqrt(areaKm2); return `<rect class="ski-plan-ref" x="${X(x)}" y="${Y(y)}" width="${P(s * k)}" height="${P(s * k)}"/><text class="ski-plan-t ski-plan-t--ref" x="${anchor === 'start' ? X(x + s) + 6 : X(x) - 6}" y="${Y(y + s / 2) + 4}" text-anchor="${anchor}">${esc(label)}</text>`; };
    const refY = ns + 0.07;
    o.push(sq(sar.value, 0, refY, `Sarawak Chamber, ${fmt(sar.value, 2)} km²`));
    o.push(wPx > 420 ? sq(dub.value, ew * 0.52, refY + 0.12, `Ski Dubai, ${fmt(dub.value, 4)} km²`) : sq(dub.value, 0, refY + 0.52, `Ski Dubai, ${fmt(dub.value, 4)} km²`));
    // dimensions and scale bar
    o.push(`<path class="ski-plan-dim" d="M${X(0)} ${Y(0) - 10}H${X(ew)}M${X(0)} ${Y(0) - 14}v8M${X(ew)} ${Y(0) - 14}v8"/><text class="ski-plan-t" x="${X(ew / 2)}" y="${Y(0) - 15}" text-anchor="middle">${fmt(ew, 2)} km east to west (${fmt(ew * 1000 / MILE, 1)} mi)</text>`);
    o.push(`<path class="ski-plan-dim" d="M${X(0) - 12} ${Y(0)}V${Y(ns)}M${X(0) - 16} ${Y(0)}h8M${X(0) - 16} ${Y(ns)}h8"/><text class="ski-plan-t" transform="translate(${X(0) - 18} ${Y(ns / 2 - 0.9)}) rotate(-90)" text-anchor="middle">${fmt(ns, 1)} km north to south (est.)</text>`);
    o.push(`<text class="ski-plan-t ski-plan-t--edge" x="${X(0) + 6}" y="${Y(ns) - 8}">summit end, ${mOnly(c.summitFloorM)} deep</text><text class="ski-plan-t ski-plan-t--edge" x="${X(ew) - 6}" y="${Y(ns) - 8}" text-anchor="end">base, ${mOnly(c.toBaseFloorM)} deep</text>`);
    host.innerHTML = `<svg viewBox="0 0 ${wPx} ${P(hPx)}" width="${wPx}" height="${P(hPx)}" role="img" aria-label="Plan of the hall at scale: ${fmt(c.planKm2, 1)} square kilometres with about ${fmt(c.pillarCount)} rock pillars">${o.join('')}</svg>`;
    void floor;
    $('[data-bind="planCap"]').innerHTML = `<strong>Plan, to scale.</strong> The hall covers ${fmt(c.planKm2, 1)} km² inside the real resort's ${fmt(ew, 2)} × ${fmt(ns, 1)} km box (${fmt(E.bboxKm2, 1)} km²); ${fmt(c.openKm2, 2)} km² of it is open floor and ${pct(c.pillarShare)} is left as rock. Each square is one pillar at true size, ${fmt(c.pillarWidthM)} m wide on a ${fmt(c.pillarSpacingM)} m grid: ${fmt(drawn)} drawn here, ${fmt(c.pillarCount)} by the area formula. The outline is schematic (its area is exact), the peaks are placed in north-to-south order only around the Peak 8 summit, and hollow dots are base areas whose coordinates are approximate. Line A to A′ is the section drawn above.`;
  }

  // -------------------------------------------------------------------------- lift chart
  const liftsDrawn = BRECK.lifts.filter((l) => l.lengthM && l.verticalM).map((l) => ({ ...l, runM: Math.sqrt(l.lengthM ** 2 - l.verticalM ** 2) }));
  const peakName = (id) => BRECK.peaks.find((p) => p.id === id).name;
  function renderFan() {
    const host = $('.ski-fan');
    const wPx = Math.max(260, host.clientWidth || 520);
    const m = { l: 50, r: 16, t: 22, b: 40 };
    const maxRun = Math.max(...liftsDrawn.map((l) => l.runM));
    const k = (wPx - m.l - m.r) / (maxRun * 1.03);
    const hPx = c.verticalM * k + m.t + m.b;
    const X = (x) => P(m.l + x * k), Y = (y) => P(m.t + (c.verticalM - y) * k);
    const o = [];
    const stepX = [250, 500, 1000].find((s) => s * k >= 56) || 1000, stepY = [100, 250, 500].find((s) => s * k >= 22) || 500;
    for (let x = 0; x <= maxRun * 1.03; x += stepX) o.push(`<path class="ski-fan-grid" d="M${X(x)} ${Y(0)}v4"/><text class="ski-fan-t" x="${X(x)}" y="${Y(0) + 16}" text-anchor="middle">${x === 0 ? '0' : fmt(x)}</text>`);
    o.push(`<text class="ski-fan-t" x="${X(maxRun * 1.03)}" y="${Y(0) + 32}" text-anchor="end">metres along the ground</text>`);
    for (let y = stepY; y < c.verticalM; y += stepY) o.push(`<path class="ski-fan-grid" d="M${X(0)} ${Y(y)}H${X(maxRun * 1.03)}"/><text class="ski-fan-t" x="${X(0) - 6}" y="${Y(y) + 4}" text-anchor="end">${fmt(y)}${y + stepY >= c.verticalM ? ' m' : ''}</text>`);
    o.push(`<path class="ski-fan-axis" d="M${X(0)} ${Y(0)}H${X(maxRun * 1.03)}M${X(0)} ${Y(0)}V${Y(c.verticalM)}"/>`);
    o.push(`<path class="ski-fan-top" d="M${X(0)} ${Y(c.verticalM)}H${X(maxRun * 1.03)}"/><text class="ski-fan-t ski-fan-t--top" x="${X(maxRun * 1.03)}" y="${Y(c.verticalM) - 6}" text-anchor="end">whole mountain, summit to base: ${mft(c.verticalM)}</text>`);
    const shown = (l) => state.peak === 'all' || l.peak === state.peak;
    const sorted = [...liftsDrawn].sort((p, q) => (shown(p) - shown(q)) || ((state.lift === p.name) - (state.lift === q.name)));
    for (const l of sorted) {
      const sel = state.lift === l.name;
      o.push(`<g class="ski-fan-lift${shown(l) ? '' : ' is-dim'}${sel ? ' is-sel' : ''}" data-lift="${esc(l.name)}"><path d="M${X(0)} ${Y(0)}L${X(l.runM)} ${Y(l.verticalM)}"/><circle cx="${X(l.runM)}" cy="${Y(l.verticalM)}" r="${sel ? 5.5 : 3.5}"/><circle class="ski-fan-hit" cx="${X(l.runM)}" cy="${Y(l.verticalM)}" r="13"><title>${esc(l.name)}: ${mOnly(l.lengthM)} long, ${mOnly(l.verticalM)} rise</title></circle></g>`);
    }
    const sl = liftsDrawn.find((l) => l.name === state.lift);
    if (sl) { const right = sl.runM > maxRun * 0.6; o.push(`<text class="ski-fan-name" x="${X(sl.runM) + (right ? -9 : 9)}" y="${Y(sl.verticalM) - 9}" text-anchor="${right ? 'end' : 'start'}">${esc(sl.name)}</text>`); }
    host.innerHTML = `<svg viewBox="0 0 ${wPx} ${P(hPx)}" width="${wPx}" height="${P(hPx)}" role="img" aria-label="Every lift with a published length and rise drawn from a common bottom station at one scale">${o.join('')}</svg>`;
  }
  function renderLiftList() {
    const groups = BRECK.peaks.map((p) => ({ p, ls: BRECK.lifts.filter((l) => l.peak === p.id) })).filter((g) => g.ls.length && (state.peak === 'all' || g.p.id === state.peak));
    $('.ski-liftlist').innerHTML = groups.map((g) => `<div class="ski-liftgroup"><h4>${esc(g.p.name)} <span>${fmt(g.ls.length)} lifts</span></h4><div>${g.ls.map((l) => `<button type="button" class="ski-liftbtn" data-lift="${esc(l.name)}" aria-pressed="${state.lift === l.name}">${esc(l.name)}<small>${l.lengthM ? mOnly(l.lengthM) : 'length not published'}</small></button>`).join('')}</div></div>`).join('');
  }
  function renderLiftCard() {
    const l = BRECK.lifts.find((x) => x.name === state.lift), host = $('.ski-liftcard');
    if (!l) { host.innerHTML = '<p class="ski-note">Pick a lift, on the drawing or in the list, to see its real figures.</p>'; return; }
    const run = l.lengthM && l.verticalM ? Math.sqrt(l.lengthM ** 2 - l.verticalM ** 2) : null;
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const na = '<span class="ski-na">not published</span>';
    host.innerHTML = `<h4>${esc(l.name)}</h4><p class="ski-liftmeta">${esc(l.type)}, ${esc(peakName(l.peak))}</p>
      <dl class="ski-dl">
        ${row('Slope length', l.lengthM ? mft(l.lengthM) : na)}
        ${row('Vertical rise', l.verticalM ? mft(l.verticalM) : na)}
        ${row('Mean gradient', run ? `${fmt(l.verticalM / run * 100)}% (${fmt(Math.atan2(l.verticalM, run) * 180 / Math.PI)}°)` : na)}
        ${row('Share of the full fall', l.verticalM ? pct(l.verticalM / c.verticalM, 0) : na)}
        ${row('Capacity', l.capacityPph ? `${fmt(l.capacityPph)} people an hour` : na)}
        ${row('Motor', l.hp ? `${fmt(l.hp, l.hp % 1 ? 1 : 0)} hp (${fmt(l.hp * HP / 1000)} kW)` : na)}
      </dl>${l.note ? `<p class="ski-note">${esc(l.note)}</p>` : ''}
      <p class="ski-tagline">${tag('sourced', l.lengthM && l.verticalM ? 'liftblog' : 'status2022')}</p>`;
  }
  function selectLift(name) { state.lift = state.lift === name ? null : name; renderFan(); renderLiftList(); renderLiftCard(); }
  on($('.ski-mountain'), 'click', (e) => { const g = e.target.closest('[data-lift]'); if (g) selectLift(g.dataset.lift); });

  // ---------------------------------------------------------------------------- run list
  function renderFilters() {
    const peakCount = (id) => runsNamed.filter((r) => id === 'all' || r.peak === id).length;
    $('[data-filter="peak"]').innerHTML = [{ id: 'all', name: 'All peaks' }, ...BRECK.peaks].map((p) => `<button type="button" class="ski-chip" data-peak="${p.id}" aria-pressed="${state.peak === p.id}">${esc(p.name)} <b>${fmt(peakCount(p.id))}</b></button>`).join('');
    const dc = (id) => BRECK.runs.filter((r) => r.difficulty === id).length;
    $('[data-filter="diff"]').innerHTML = `<button type="button" class="ski-chip" data-diff="all" aria-pressed="${state.diff === 'all'}">All ratings <b>${fmt(runsNamed.length)}</b></button>` + DIFF.map((d) => `<button type="button" class="ski-chip" data-diff="${d.id}" aria-pressed="${state.diff === d.id}">${mark(d.id, 15)}<span>${d.name}</span> <b>${fmt(dc(d.id))}</b></button>`).join('');
  }
  function renderRuns() {
    const q = state.q.trim().toLowerCase();
    const match = (r) => (state.peak === 'all' || r.peak === state.peak) && (state.diff === 'all' || r.difficulty === state.diff) && (!q || r.name.toLowerCase().includes(q));
    const list = BRECK.runs.filter(match);
    const nRuns = list.filter((r) => r.difficulty !== 'terrain-park').length, nParks = list.length - nRuns;
    $('[data-bind="runCount"]').textContent = `Showing ${fmt(nRuns)} of ${fmt(runsNamed.length)} runs${nParks ? ` and ${fmt(nParks)} of ${fmt(parks.length)} terrain parks` : ''}.`;
    const html = [];
    for (const p of BRECK.peaks) {
      const pr = list.filter((r) => r.peak === p.id);
      if (!pr.length) continue;
      const pods = [...new Set(pr.map((r) => r.pod))];
      html.push(`<section class="ski-peak"><header><h4>${esc(p.name)}</h4><p class="ski-peak-elev">summit ${mft(p.summitElevM)}</p><p class="ski-note">${esc(p.notes)}</p></header>
        <div class="ski-pods">${pods.map((pod) => {
          const rs = pr.filter((r) => r.pod === pod);
          return `<div class="ski-pod"><h5>${esc(pod)} <span>${fmt(rs.length)}</span></h5><ul>${rs.map((r) => `<li data-run data-difficulty="${r.difficulty}" data-peak="${r.peak}">${mark(r.difficulty, 14)}<span>${esc(r.name)}</span></li>`).join('')}</ul></div>`;
        }).join('')}</div></section>`);
    }
    $('.ski-runlist').innerHTML = html.join('') || '<p class="ski-note">No run matches. Clear the search or pick another peak or rating.</p>';
  }
  function renderMix() {
    const ids = ['green', 'blue', 'black', 'double-black'];
    const byCount = ids.map((id) => runsNamed.filter((r) => r.difficulty === id).length / runsNamed.length);
    const off = S.difficultyPct.official, byTerrain = [off.beginner, off.intermediate, off.advanced, off.expert].map((x) => x / 100);
    const bar = (shares, label) => `<div class="ski-mixrow"><span class="ski-mixlabel">${label}</span><div class="ski-mixbar">${shares.map((s, i) => `<span class="ski-mixseg ski-mixseg--${ids[i]}" style="flex:${s}" title="${DIFF[i].name}: ${pct(s, 0)}">${mark(ids[i], 12)}<em>${pct(s, 0)}</em></span>`).join('')}</div></div>`;
    $('[data-bind="mix"]').innerHTML = bar(byCount, `Share of the ${fmt(runsNamed.length)} runs, by count`) + bar(byTerrain, `Share of the ${fmt(S.skiableAcres)} acres, by terrain (resort figure)`);
  }
  on($('.ski-filters'), 'click', (e) => {
    const b = e.target.closest('.ski-chip'); if (!b) return;
    if (b.dataset.peak) state.peak = b.dataset.peak; if (b.dataset.diff) state.diff = b.dataset.diff;
    renderFilters(); renderRuns(); renderFan(); renderLiftList();
    const again = $(b.dataset.peak ? `[data-peak="${b.dataset.peak}"]` : `[data-diff="${b.dataset.diff}"]`); if (again) again.focus();
  });
  on($('[data-bind="search"]'), 'input', (e) => { state.q = e.target.value; renderRuns(); });

  // ------------------------------------------------------------------------------ ledger
  function tag(kind, src) {
    const s = src && srcOf(src);
    if (kind === 'sourced' && s) return `<a class="ski-tag ski-tag--sourced" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">sourced</a>`;
    return `<span class="ski-tag ski-tag--${kind}">${kind === 'derived' ? 'derived, est.' : kind}</span>`;
  }
  const aTag = (key) => (A0[key].src ? tag('sourced', A0[key].src) : tag('assumed'));
  const fig = (label, value, kindHtml, note = '') => `<div class="ski-fig"><dt>${label} ${kindHtml}</dt><dd>${value}</dd>${note ? `<p>${note}</p>` : ''}</div>`;
  const ratioRow = (k, ours) => { const s = srcOf(k.src); return `<li><b>${times(ours / k.value)}</b> <span>${esc(k.label)} (${big(k.value)} ${UNIT[k.unit] || k.unit})</span> <a class="ski-tag ski-tag--sourced" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">sourced</a></li>`; };
  function bars(rows, unit) {
    const max = Math.max(...rows.map((r) => r[1]));
    return `<div class="ski-bars" role="table" aria-label="Breakdown in ${unit}">${rows.map(([label, v]) => `<div class="ski-bar" role="row"><span role="cell">${label}</span><span class="ski-bar-track" aria-hidden="true"><i style="width:${Math.max(0.6, v / max * 100)}%"></i></span><b role="cell">${sig(v, v < 10 ? 2 : 3)} ${unit}</b></div>`).join('')}</div>`;
  }
  function rangeBar(lo, hi, v, fmtFn) {
    const min = Math.min(lo, v), max = Math.max(hi, v), pos = (x) => (max > min ? (Math.log(x) - Math.log(min)) / (Math.log(max) - Math.log(min)) * 100 : 50);
    return `<div class="ski-range" aria-hidden="true"><span class="ski-range-band" style="left:${pos(lo)}%;right:${100 - pos(hi)}%"></span><span class="ski-range-dot" style="left:${pos(v)}%"></span></div><p class="ski-range-ends"><span>${fmtFn(lo)}</span><span>${fmtFn(hi)}</span></p>`;
  }
  function renderLedger() {
    const k = (src, unit) => cmp(src, unit);
    const changed = DIALS.some((d) => state.over[d.key] !== defaults[d.key]);
    const cards = [];
    const card = (title, sub, body) => cards.push(`<article class="ski-card"><h3>${title}</h3>${sub ? `<p class="ski-card-sub">${sub}</p>` : ''}${body}</article>`);
    // dig
    card('The dig', 'How much rock comes out, and how long that takes.', `<dl>
      ${fig('Excavated volume', `${big(c.volumeM3)} m³`, tag('derived'), `Open floor ${fmt(c.openKm2, 2)} km² × ${mOnly(a.clearHeightM)} clear height, plus ${big(c.accessM3)} m³ of shafts and tunnels.`)}
      ${rangeBar(U.volumeRangeM3.low, U.volumeRangeM3.high, c.volumeM3, (x) => `${big(x)} m³`)}
      <p class="ski-note">Range in the research: the skiable area alone under a lower roof, up to the whole bounding box under a higher one.</p>
      ${fig('Rock removed', `${big(c.rockTonnes)} t`, tag('derived'), `At ${fmt(a.rockDensityKgM3)} kg/m³ for granite or gneiss ${tag('assumed')}.`)}
      ${fig('Years of digging', `${sig(c.excavLow)} to ${sig(c.excavHigh)} years`, tag('derived'), `${sig(c.excavLow)} years at the pace of the Bingham Canyon open pit (${big(a.excavationFastTPerYr)} t a year) ${aTag('excavationFastTPerYr')}; ${sig(c.excavHigh)} years at the pace of Kiruna, the largest underground iron mine (${big(a.excavationSlowTPerYr)} t a year) ${aTag('excavationSlowTPerYr')}.`)}
      </dl>
      <ul class="ski-ratios">${ratioRow(k('gotthard', 't'), c.rockTonnes)}${ratioRow(k('pyramid'), c.volumeM3)}${ratioRow(k('sarawak', 'm3'), c.volumeM3)}${ratioRow(k('gjovik', 'm3'), c.volumeM3)}</ul>
      <p class="ski-note">The alternative, one ${fmt(a.galleryWidthM)} × ${fmt(a.galleryHeightM)} m gallery for each of the ${fmt(S.pisteKm)} km of marked runs, needs ${big(c.galleryM3)} m³. ${esc(U.galleryOption.verdict)}</p>`);
    // depth and structure
    card('Depth and structure', 'What holds a kilometre of rock off the snow.', `<dl>
      ${fig('Top station floor', mft(c.summitFloorM), tag('derived'), `Rock cover ${mOnly(a.rockCoverM)} + clear height ${mOnly(a.clearHeightM)}.`)}
      ${fig('Base lodge floor', mft(c.toBaseFloorM), tag('derived'), `Top station + the real ${mft(c.verticalM)} of vertical ${tag('sourced', 'official')}.`)}
      ${fig('Bottom of the dig', mft(c.totalM), tag('derived'), `With a ${mOnly(a.sumpM)} sump and plant level ${tag('assumed')}.`)}
      ${fig('Longest unsupported roof', `${fmt(a.clearSpanM)} m span`, aTag('clearSpanM'), `${esc(k('gjovik', 'm').label)}: ${fmt(k('gjovik', 'm').value)} m, ${fmt(k('gjovik', 'm3').value)} m³ excavated.`)}
      ${fig('Rock pillars', `about ${fmt(Math.round(c.pillarCount / 10) * 10)}`, tag('derived'), `Each ${fmt(c.pillarWidthM)} m wide, ${fmt(c.pillarSpacingM)} m centre to centre.`)}
      ${fig('Plan left as pillar', `${pct(c.pillarShare)} on average, ${pct(c.pillarShareAtBase)} at the base`, tag('derived'), `Rock weight over an allowable ${fmt(a.pillarAllowMPa)} MPa pillar stress ${tag('assumed')}. ${esc(A0.pillarAllowMPa.why)}`)}
      ${fig('Hall footprint', `${fmt(c.planKm2, 1)} km² gross, ${fmt(c.openKm2, 2)} km² open`, tag('derived'), `Skiable ${fmt(c.skiableKm2, 2)} km² (${fmt(S.skiableAcres)} acres) ${tag('sourced', 'official')} plus ${pct(a.openAreaFactor - 1, 0)} for lift lines and lodges ${tag('assumed')}. ${times(c.openKm2 / k('skidubai', 'km2').value)} the snow of Ski Dubai.`)}
      </dl>`);
    // heat
    card('Rock heat', 'The hall is a freezer cut into warm stone.', `<dl>
      ${fig('Rock temperature at the base', degC(c.rockTempAtBaseC), tag('derived'), `${degC(a.surfaceGroundTempC, 0)} near the surface ${tag('assumed')} rising ${fmt(a.gradientCPerKm, 1)} °C per km ${aTag('gradientCPerKm')}; ${degC(c.rockTempMeanC)} at the mean floor depth of ${mft(c.meanFloorDepthM)}.`)}
      ${fig(`Heat leaking from the rock, year ${fmt(a.fluxYear)}`, `${sig(c.heatFluxMW)} MW`, tag('derived'), `Through ${fmt(c.rockSurfaceKm2, 1)} km² of floor, roof and pillar wall. It fades as the rock cools: ${sig(c.heatFluxYear1MW)} MW in year ${FLUX_RANGE_YEARS[0]}, ${sig(c.heatFluxYear30MW)} MW in year ${FLUX_RANGE_YEARS[1]}.`)}
      ${rangeBar(c.heatFluxYear30MW, c.heatFluxYear1MW, c.heatFluxMW, (x) => `${sig(x)} MW`)}
      ${fig('Steady heat from the Earth', `${sig(c.steadyGeothermalMW)} MW`, tag('derived'), `${fmt(a.crustHeatFlowWm2 * 1000)} mW/m² ${aTag('crustHeatFlowWm2')} over the footprint: the long-run floor, and negligible.`)}
      ${fig('Heat to remove', `${sig(c.heatLoadMW)} MW`, tag('derived'), `Averaged over a day that is lit and open ${pct(a.dutyFraction, 0)} of the time ${tag('assumed')}.`)}
      </dl>
      ${bars([['Rock', c.heatFluxMW], ['Making snow', c.snowMW], ['Lighting', a.dutyFraction * c.lightingMW], ['Cooling fresh air', a.dutyFraction * c.ventMW], ['Skiers’ bodies', a.dutyFraction * c.peopleMW], ['Lift motors', a.dutyFraction * c.liftMW]].sort((p, q) => q[1] - p[1]), 'MW')}
      <dl>${fig('Refrigeration, electric', `${sig(c.refrigerationMW)} MW`, tag('derived'), `Heat load over a coefficient of performance of ${fmt(a.cop, 1)} ${tag('assumed')}.`)}</dl>`);
    // light and power
    card('Light and power', 'An artificial sky is the biggest single load.', `<dl>
      ${fig('Light level', `${fmt(a.lux)} lux`, tag('assumed'), `${esc(A0.lux.why)} ${aTag('lux')}`)}
      ${fig('Lighting', `${sig(c.lightingMW)} MW`, tag('derived'), `Over ${fmt(c.openKm2, 2)} km² with ${fmt(a.ledLmPerW)} lm/W LEDs ${aTag('ledLmPerW')}, ${pct(a.lightUtilisation, 0)} of the light reaching the snow ${tag('assumed')}.`)}
      ${rangeBar(U.lightingRangeMW.low, U.lightingRangeMW.high, c.lightingMW, (x) => `${sig(x)} MW`)}
      <p class="ski-note">Range in the research. ${esc(U.lightingRangeMW.note)}</p>
      ${fig('Power while open', `${sig(c.totalPowerMW)} MW`, tag('derived'))}
      </dl>
      ${bars([['Lighting', c.lightingMW], ['Refrigeration', c.refrigerationMW], ['Lifts', c.liftMW], ['Hoisting people out', c.transportMW], ['Fans', c.fanMW]].sort((p, q) => q[1] - p[1]), 'MW')}
      <dl>
      ${fig('Energy in a year', `${sig(c.annualGWh)} GWh`, tag('derived'), `${sig(c.kWhPerVisit)} kWh for each skier visit.`)}
      </dl>`);
    // snow
    card('Snow', 'Made once, then topped up every night.', `<dl>
      ${fig('Snow on the ground', `${big(c.snowInitialT)} t`, tag('derived'), `${fmt(a.snowDepthM, 1)} m deep at ${fmt(a.snowDensityKgM3)} kg/m³ ${tag('assumed')} over ${fmt(c.skiableKm2, 2)} km²: ${big(c.snowWaterM3)} m³ of water.`)}
      ${fig('Top-up in a year', `${big(c.snowTopUpT)} t`, tag('derived'), `At Ski Dubai's nightly rate of ${fmt(a.snowTopUpKgM2Night, 2)} kg/m² ${aTag('snowTopUpKgM2Night')}; nearly all of it is meltwater made into snow again.`)}
      </dl>
      <ul class="ski-ratios">${ratioRow(k('alfalaval'), c.snowInitialT)}${ratioRow(k('cbs'), c.snowWaterM3)}</ul>
      <p class="ski-note">${esc(U.snow.note)}</p>`);
    // people
    const need = Math.round(c.megacityCount);
    card('People, and how many mountains', 'One Breckenridge is not enough for a city of everyone.', `<dl>
      ${fig('Skiers at once', fmt(c.skiersAtOnce), aTag('cccSkiers'), esc(A0.cccSkiers.why))}
      ${fig('Visits a year', `${big(c.perYear)}`, tag('derived'), `The real resort's ${fmt(S.skierVisits.value)} visits (${esc(S.skierVisits.season)}) ${tag('sourced', S.skierVisits.src)} over a ${fmt(a.realSeasonDays)}-day season, kept up all 365 days. Full every day it would be ${big(c.perYearAtCCC)}.`)}
      ${fig('Fresh air', `${sig(c.ventM3s)} m³/s`, tag('derived'), `${fmt(a.ventLPerSPerson)} L/s for each person ${tag('assumed')}.`)}
      ${fig('Lifts to the street', `${fmt(c.transportPph)} people an hour`, tag('derived'), `Enough to empty the hall in ${fmt(a.arrivalHours)} hours ${tag('assumed')}, up ${mft(c.toBaseFloorM)} from the base lodge.`)}
      </dl>
      <div class="ski-need">
        <div><b>${fmt(need)}</b><span>resorts like this to carry today's ${big(a.usSkierVisits)} US skier visits a year ${aTag('usSkierVisits')}</span></div>
        <div><b>${fmt(simSki.simCount)}</b><span>underground resorts the sim places in a full-size megacity</span></div>
      </div>
      <p class="ski-note">${fmt(c.megacityCountAtCCC, 1)} would do if each were full every day. ${fmt(need)} of them would draw ${sig(need * c.totalPowerMW / 1000, 2)} GW while open. ${esc(U.perMegacityCount.basis)}</p>`);
    $('[data-bind="cards"]').innerHTML = cards.join('');
    $('[data-bind="headline"]').innerHTML = `<dl>
      <div><dt>Base lodge</dt><dd data-out="toBaseFloorM">${mft(c.toBaseFloorM)}</dd></div>
      <div><dt>Bottom of the dig</dt><dd data-out="totalM">${mft(c.totalM)}</dd></div>
      <div><dt>Rock removed</dt><dd data-out="rockTonnes">${big(c.rockTonnes)} t</dd></div>
      <div><dt>Lighting</dt><dd data-out="lightingMW">${sig(c.lightingMW)} MW</dd></div>
      <div><dt>Power while open</dt><dd data-out="totalPowerMW">${sig(c.totalPowerMW)} MW</dd></div>
      <div><dt>Energy a year</dt><dd data-out="annualGWh">${sig(c.annualGWh)} GWh</dd></div>
    </dl>${changed ? '<p class="ski-note">Changed from the research defaults.</p>' : ''}`;
  }

  // ------------------------------------------------------------------------------- dials
  const dialPos = (d, v) => (d.log ? Math.log(v / d.min) / Math.log(d.max / d.min) : v);
  const dialVal = (d, p) => { if (!d.log) return +p; const v = d.min * (d.max / d.min) ** +p; const q = v < 2000 ? 50 : v < 10000 ? 250 : 500; return Math.round(v / q) * q; };
  const dialText = (d, v) => (d.key === 'lux' ? `${fmt(v)} lux` : mft(v));
  $('.ski-dial-list').innerHTML = DIALS.map((d) => `<div class="ski-dial">
      <label for="skiDial-${d.key}">${d.label}</label>
      <output data-dial-out="${d.key}" for="skiDial-${d.key}"></output>
      <input id="skiDial-${d.key}" type="range" data-dial="${d.key}" min="${d.log ? 0 : d.min}" max="${d.log ? 1 : d.max}" step="${d.step}">
      <p class="ski-dial-ends"><span>${dialText(d, d.min)}</span><span>research default ${dialText(d, defaults[d.key])}</span><span>${dialText(d, d.max)}</span></p>
      <p class="ski-note">${esc(A0[d.key].why)}</p>
    </div>`).join('');
  function syncDials() {
    for (const d of DIALS) {
      const inp = $(`[data-dial="${d.key}"]`);
      inp.value = String(dialPos(d, state.over[d.key]));
      inp.setAttribute('aria-valuetext', dialText(d, state.over[d.key]));
      $(`[data-dial-out="${d.key}"]`).textContent = dialText(d, state.over[d.key]);
    }
  }
  on($('.ski-dial-list'), 'input', (e) => {
    const d = DIALS.find((x) => x.key === e.target.dataset.dial); if (!d) return;
    state.over[d.key] = dialVal(d, e.target.value);
    e.target.setAttribute('aria-valuetext', dialText(d, state.over[d.key]));
    $(`[data-dial-out="${d.key}"]`).textContent = dialText(d, state.over[d.key]);
    recomputeAll();
  });

  // ----------------------------------------------------------------------------- honesty
  function renderHonesty() {
    const keyName = (k) => k.replace(/([A-Z0-9]+)/g, ' $1').toLowerCase().trim();
    const val = (v) => (Math.abs(v.value) >= 1e5 ? big(v.value) : fmt(v.value, Number.isInteger(v.value) ? 0 : (Math.abs(v.value) < 1 ? 3 : 2).valueOf())).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    const rows = Object.entries(A0).map(([k, v]) => `<tr><th scope="row">${esc(keyName(k))}</th><td class="ski-num">${val(v)} ${esc(v.unit)}</td><td>${v.src ? tag('sourced', v.src) : tag('assumed')}</td><td>${esc(v.why)}</td></tr>`).join('');
    const nSrc = Object.values(A0).filter((v) => v.src).length, nAll = Object.keys(A0).length;
    $('[data-bind="honesty"]').innerHTML = `
      <details class="ski-details"><summary>The weakest parts of this estimate <span>${fmt(BRECK.notes.length)} notes</span></summary><ul class="ski-notes">${BRECK.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>
      <details class="ski-details"><summary>Every assumption behind the numbers <span>${fmt(nSrc)} sourced, ${fmt(nAll - nSrc)} assumed</span></summary><div class="ski-tablewrap"><table class="ski-table"><thead><tr><th scope="col">Assumption</th><th scope="col">Value</th><th scope="col">Basis</th><th scope="col">Why this value</th></tr></thead><tbody>${rows}</tbody></table></div></details>
      <details class="ski-details"><summary>Sources <span>${fmt(BRECK.sources.length)} pages, opened ${esc(BRECK.sources[0].accessed)}</span></summary><ol class="ski-sources">${BRECK.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ol></details>`;
  }

  // -------------------------------------------------------------------------- static text
  function renderText() {
    $('[data-bind="lede"]').textContent = `All ${fmt(S.trails)} runs, ${fmt(S.lifts)} lifts and ${fmt(S.peaks)} peaks of a real Colorado mountain, rebuilt beneath a flat city. You walk into a pavilion in a park and ski down ${mft(c.verticalM)}; the base lodge is ${mft(c.toBaseFloorM)} under the street.`;
    $('[data-bind="mountainIntro"]').textContent = `The real resort is ${fmt(S.skiableAcres)} skiable acres (${fmt(c.skiableKm2, 2)} km²) across ${fmt(S.peaks)} peaks of the Tenmile Range, numbered north to south. The hall keeps that footprint and that fall: the summit of ${BRECK.peaks.find((p) => p.id === 'peak8').name} sits at the shallow western end, the base areas ${mft(c.verticalM)} lower at the eastern end.`;
    $('[data-bind="liftIntro"]').textContent = `Each line is one lift as a straight slope from a shared bottom station: its real length along, its real rise up, one scale for both. ${fmt(liftsDrawn.length)} of the ${fmt(BRECK.lifts.length)} lifts publish both figures. The dashed line is the whole ${mOnly(c.verticalM)} the hall falls, so no single lift climbs even half of it. Where each lift stands on the mountain was not in the data, so they are not placed on the plan.`;
    $('[data-bind="runsTitle"]').textContent = `All ${fmt(runsNamed.length)} runs`;
    const lr = S.longestRun;
    $('[data-bind="runsNote"]').textContent = `Runs are listed by peak and by the lift that serves them, with their rating. Their individual lengths and drops are not shown because none could be verified (${fmt(S.runCount.withLength)} of ${fmt(runsNamed.length)}); nothing is drawn that was not measured. What is known: ${fmt(S.pisteKm)} km of marked runs in all, the longest being ${lr.name} at ${fmt(lr.lengthM)} m (${fmt(lr.lengthMi, 1)} mi). ${fmt(parks.length)} terrain parks are listed separately from the ${fmt(S.runCount.official)}.`;
    $('[data-bind="ledgerIntro"]').textContent = `An order-of-magnitude engineering estimate, worked from the real resort's figures. Each number is marked as sourced (read from a published page), assumed (a judgement, stated) or derived (computed here from the other two).`;
  }

  // ------------------------------------------------------------------------------- wiring
  function recomputeAll() {
    c = recompute(BRECK, state.over);
    a = { ...a, ...state.over };
    rebuildWorld();
    if (state.free) renderCam(); else { state.cam = camAt(state.t); renderCam(); }
    renderCaption(); renderText(); renderPlan(); renderFan(); renderLedger(); renderLiftCard();
  }
  function layoutAll() {
    if (destroyed) return;
    stopList = stops(c, a, narrow());
    if (!state.free) state.cam = camAt(state.t);
    renderCam(); renderPlan(); renderFan();
  }
  rebuildWorld(); renderText(); renderFilters(); renderRuns(); renderMix(); renderLiftList(); renderLiftCard(); renderLedger(); renderHonesty(); syncDials();
  setT(0); renderCaption(); renderPlan(); renderFan();
  let lastW = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { const w = root.clientWidth; if (w !== lastW) { lastW = w; layoutAll(); } else if (!state.free) { state.cam = camAt(state.t); renderCam(); } }) : null;
  if (ro) { ro.observe(root); ro.observe(stage); }

  const handle = {
    destroy() { destroyed = true; stopAnim(); ac.abort(); if (ro) ro.disconnect(); root.remove(); },
    // for tests and the host: current figures and controls
    get values() { return c; },
    get state() { return state; },
    setAssumption(key, v) { state.over[key] = v; syncDials(); recomputeAll(); },
    goTo(i) { stopAnim(); setT(i); },
    root,
  };
  return handle;
}

export default openSki;
