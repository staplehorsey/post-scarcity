// Renders the climate layer over synthetic terrain to PNGs in tests/out/ (visual sanity check).
// Usage: node tests/climate_preview.mjs [seed] [lat]
// Writes climate_<field>_<jan|jul>.png for tmax, tmin, sun, rain, comfortable days, plus
// climate_score.png, climate_comfortable_year.png, climate_desirability.png, climate_terrain.png.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { syntheticTerrain } from '../src/synthetic.js';
import { siteFromGrid, loadClimate, downscale, comfort, climateDesirability, hazards, describeCell, MONTH_DAYS } from '../src/climate.js';

const here = dirname(fileURLToPath(import.meta.url));

// ---------- tiny PNG encoder (RGB, 8-bit), same approach as tests/growth_preview.mjs
const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
export function encodePNG(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// 3x5 pixel font
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100110101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', '-': '000000111000000', '.': '000000000000010', '%': '101001010100101', ' ': '000000000000000', ':': '000010000010000', '/': '001001010100100',
};
function drawText(img, W, H, x, y, text, k = 2, rgb = [20, 20, 30], halo = [255, 255, 255]) {
  const put = (qx, qy, c) => { if (qx < 0 || qy < 0 || qx >= W || qy >= H) return; const o = (qy * W + qx) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; };
  const str = String(text).toUpperCase();
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < str.length; i++) {
    const g = FONT[str[i]] || FONT[' '];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (g[r * 3 + c] !== '1') continue;
      for (let sy = 0; sy < k; sy++) for (let sx = 0; sx < k; sx++) {
        const px = x + (i * 4 + c) * k + sx, py = y + r * k + sy;
        if (pass === 0) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(px + dx, py + dy, halo); } else put(px, py, rgb);
      }
    }
  }
}

// colour ramps: arrays of [t, r, g, b]
const RAMPS = {
  temp: [[0, 40, 60, 160], [0.25, 90, 170, 220], [0.5, 245, 240, 190], [0.75, 240, 150, 60], [1, 170, 20, 30]],
  sun: [[0, 60, 60, 90], [0.5, 200, 170, 110], [1, 255, 235, 90]],
  rain: [[0, 240, 225, 170], [0.35, 150, 205, 150], [0.7, 50, 140, 190], [1, 30, 40, 130]],
  good: [[0, 120, 40, 110], [0.35, 200, 110, 90], [0.65, 240, 215, 120], [1, 40, 150, 80]],
};
function ramp(name, t) {
  const R = RAMPS[name]; t = t < 0 ? 0 : t > 1 ? 1 : t;
  for (let i = 1; i < R.length; i++) if (t <= R[i][0]) { const a = R[i - 1], b = R[i], u = (t - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u]; }
  return R[R.length - 1].slice(1);
}

export function renderField(cg, arr, off, { name, rampName, lo, hi, unit = '', scale = 3, title }) {
  const { cw, ch, elev, land, csM } = cg;
  const W = cw * scale, H = ch * scale + 26;
  const img = new Uint8Array(W * H * 3).fill(255);
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < cg.n; i++) if (land[i]) { const v = arr[off + i]; if (v < mn) mn = v; if (v > mx) mx = v; }
  if (lo == null) lo = mn; if (hi == null) hi = mx;
  for (let py = 0; py < ch * scale; py++) for (let px = 0; px < W; px++) {
    const x = Math.floor(px / scale), y = Math.floor(py / scale), i = y * cw + x;
    let c;
    if (!land[i]) c = [196, 214, 232];
    else {
      c = ramp(rampName, (arr[off + i] - lo) / (hi - lo || 1));
      // light hillshade from the north-west so the terrain reads through the colour
      const xl = x > 0 ? i - 1 : i, yu = y > 0 ? i - cw : i;
      const sh = 1 + Math.max(-0.22, Math.min(0.22, ((elev[xl] - elev[i]) + (elev[yu] - elev[i])) / csM * 1.2));
      c = [c[0] * sh, c[1] * sh, c[2] * sh];
    }
    const o = (py * W + px) * 3;
    img[o] = Math.max(0, Math.min(255, c[0])); img[o + 1] = Math.max(0, Math.min(255, c[1])); img[o + 2] = Math.max(0, Math.min(255, c[2]));
  }
  // legend bar
  const y0 = ch * scale + 4;
  for (let px = 0; px < 200; px++) { const c = ramp(rampName, px / 199); for (let py = y0; py < y0 + 8; py++) { const o = (py * W + 8 + px) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } }
  const f = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
  drawText(img, W, H, 8, y0 + 11, `${f(lo)}${unit}`, 2);
  drawText(img, W, H, 150, y0 + 11, `${f(hi)}${unit}`, 2);
  drawText(img, W, H, 240, y0 + 2, `${title || name}  LAND ${f(mn)} - ${f(mx)}${unit}`, 2);
  return { png: encodePNG(W, H, img), W, H, mn, mx };
}

async function main() {
  const lat = +(process.argv[3] ?? 36.5);
  let seed = process.argv[2] ? +process.argv[2] : 0;
  let grid = null;
  // find a seed whose sea lies to the west (a cool-current, California-like coast)
  for (let s = seed || 1; s < (seed ? seed + 1 : 40); s++) {
    const small = syntheticTerrain({ lon: -121.9, lat, radiusKm: 40, seed: s, z: 9 });
    const b = siteFromGrid(small).seaBearing;
    if (seed || (b != null && Math.abs(((b - 270 + 540) % 360) - 180) < 25)) { seed = s; break; }
  }
  grid = syntheticTerrain({ lon: -121.9, lat, radiusKm: 40, seed, z: 11 });
  const site = siteFromGrid(grid);
  const normals = await loadClimate({ bbox: grid.bbox, site, providers: [] });
  const t0 = performance.now();
  const fields = downscale(grid, normals);
  const out = comfort(fields);
  const D = climateDesirability(grid, out);
  const hz = hazards(fields, out);
  const ms = performance.now() - t0;
  const cg = fields.cg, n = cg.n;
  console.log(`seed ${seed}, grid ${grid.w}x${grid.h}, climate grid ${cg.cw}x${cg.ch} (${Math.round(cg.csM)} m), ${ms.toFixed(0)} ms`);
  console.log('site', JSON.stringify(site));
  console.log('normals', normals.source, 'tmax', normals.tmax.map((v) => v.toFixed(1)).join(' '));
  console.log('        precip', normals.precip.map((v) => v.toFixed(0)).join(' '), ' marine layer', normals.marineLayer.map((v) => v.toFixed(2)).join(' '));
  console.log('        windDir', normals.windDir.map((v) => v.toFixed(0)).join(' '));
  console.log('stats', JSON.stringify(out.stats));
  const outDir = join(here, 'out');
  mkdirSync(outDir, { recursive: true });
  const save = (file, r) => { writeFileSync(join(outDir, file), r.png); console.log(`  ${file}  ${r.W}x${r.H}  land ${r.mn.toFixed(1)}..${r.mx.toFixed(1)}`); };
  const terr = renderField(cg, cg.elev, 0, { name: 'ELEVATION M', rampName: 'sun', lo: 0, unit: 'M' });
  save('climate_terrain.png', terr);
  const byMonthShare = new Float32Array(12 * n);
  for (let m = 0; m < 12; m++) for (let i = 0; i < n; i++) byMonthShare[m * n + i] = out.comfortableByMonth[m * n + i];
  for (const [m, tag] of [[0, 'jan'], [6, 'jul']]) {
    save(`climate_tmax_${tag}.png`, renderField(cg, fields.tmax, m * n, { name: `DAILY HIGH ${tag}`, rampName: 'temp', lo: -5, hi: 35, unit: 'C' }));
    save(`climate_tmin_${tag}.png`, renderField(cg, fields.tmin, m * n, { name: `NIGHT LOW ${tag}`, rampName: 'temp', lo: -15, hi: 25, unit: 'C' }));
    save(`climate_sun_${tag}.png`, renderField(cg, fields.sun, m * n, { name: `SUNSHINE SHARE ${tag}`, rampName: 'sun', lo: 0.1, hi: 0.95 }));
    save(`climate_rain_${tag}.png`, renderField(cg, fields.precip, m * n, { name: `RAIN MM ${tag}`, rampName: 'rain', lo: 0, hi: m === 0 ? 300 : 60, unit: 'MM' }));
    save(`climate_comfortable_${tag}.png`, renderField(cg, byMonthShare, m * n, { name: `COMFORTABLE DAYS ${tag}`, rampName: 'good', lo: 0, hi: 31 }));
  }
  save('climate_comfortable_year.png', renderField(cg, out.comfortableDays, 0, { name: 'COMFORTABLE DAYS A YEAR', rampName: 'good', lo: 0, hi: 300 }));
  save('climate_score.png', renderField(cg, out.climateScore, 0, { name: 'CLIMATE SCORE', rampName: 'good', lo: 0, hi: 1 }));
  save('climate_wildfire.png', renderField(cg, hz.wildfire, 0, { name: 'WILDFIRE PROXY', rampName: 'temp', lo: 0, hi: 1 }));
  // desirability at climate-grid resolution for the picture (sampled from the full-res array)
  const dC = new Float32Array(n);
  for (let cy = 0; cy < cg.ch; cy++) for (let cx = 0; cx < cg.cw; cx++) {
    let v = 0; // the block's best land cell (a shore block is part water, where D is 0)
    for (let k = 0; k < cg.f; k++) v = Math.max(v, D[Math.min(grid.h - 1, cy * cg.f + k) * grid.w + Math.min(grid.w - 1, cx * cg.f + k)]);
    dC[cy * cg.cw + cx] = v;
  }
  save('climate_desirability.png', renderField(cg, dC, 0, { name: 'CLIMATE DESIRABILITY', rampName: 'good', lo: 0, hi: 1 }));
  // a few readouts: best cell, worst cell, a coastal cell
  let best = -1, worst = -1;
  for (let i = 0; i < n; i++) if (cg.land[i]) { if (best < 0 || out.climateScore[i] > out.climateScore[best]) best = i; if (worst < 0 || out.climateScore[i] < out.climateScore[worst]) worst = i; }
  for (const [label, i] of [['best', best], ['worst', worst]]) console.log(`  ${label}: elev ${cg.elev[i].toFixed(0)} m, score ${out.climateScore[i].toFixed(2)}: ${describeCell(fields, out, i)}`);
  let flood = 0, land = 0; for (let i = 0; i < n; i++) if (cg.land[i]) { land++; if (hz.floodBand[i]) flood++; }
  console.log(`  flood band: ${(100 * flood / land).toFixed(1)}% of land cells; mean days in year check ${MONTH_DAYS.reduce((a, b) => a + b, 0)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
