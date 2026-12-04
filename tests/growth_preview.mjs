// Renders a CityResult over its terrain to tests/out/growth_preview.png (visual sanity check).
// Usage: node tests/growth_preview.mjs [single|merge|big] [seed]
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { growCity, estimateDemand } from '../src/growth.js';
import { loadSynthetic } from './growth.test.mjs';

const here = dirname(fileURLToPath(import.meta.url));

// ---------- tiny PNG encoder (RGB, 8-bit)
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
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- renderer (daylight map: stone city, parks by class, attraction footprints with labels)
const SRC_TINT = [[255, 196, 120], [150, 200, 255], [255, 150, 200], [190, 255, 160], [255, 240, 140], [200, 170, 255]];
// parkClass -> colour: 2 neighborhood, 3 district, 4 urban, 5 metropolitan, 6 greenway, 7 promenade
export const PARK_RGB = { 0: [70, 150, 70], 2: [150, 205, 110], 3: [96, 178, 78], 4: [52, 142, 62], 5: [24, 96, 48], 6: [60, 170, 150], 7: [240, 200, 120] };
const ATTR_RGB = [196, 92, 170];
export const ATTR_CODE = {
  'safari': 'SAFARI', 'theme-park': 'THEME', 'glasshouse': 'GLASS', 'marine-lagoon': 'MARINE', 'surf-lagoon': 'SURF',
  'rewilded-reserve': 'WILD', 'stadium-grounds': 'STADIUM', 'dark-sky': 'DARKSKY', 'canyon-park': 'CANYON',
  'underground-ski': 'SKI', 'thermal-baths': 'BATHS', 'quarry-amphitheater': 'QUARRY', 'sculpture-park': 'SCULPT', 'greenway-loop': 'LOOP',
};
// 3x5 pixel font, rows top to bottom, 3 bits each
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010',
  9: '010101011001110', '-': '000000111000000', '.': '000000000000010', '%': '101001010100101', ' ': '000000000000000',
};
export function drawText(img, W, H, x, y, text, rgb = [20, 20, 30], halo = [255, 255, 255], k = 1) {
  const put = (qx, qy, c) => { if (qx < 0 || qy < 0 || qx >= W || qy >= H) return; const o = (qy * W + qx) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; };
  const str = String(text).toUpperCase();
  const tw = str.length * 4 * k - k;
  x = Math.round(x - tw / 2); y = Math.round(y - 2.5 * k);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < str.length; i++) {
    const g = FONT[str[i]] || FONT[' '];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (g[r * 3 + c] !== '1') continue;
      for (let sy = 0; sy < k; sy++) for (let sx = 0; sx < k; sx++) {
        const px = x + (i * 4 + c) * k + sx, py = y + r * k + sy;
        if (pass === 0) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(px + dx, py + dy, halo); }
        else put(px, py, rgb);
      }
    }
  }
}

export function renderCity(grid, res, { scale = 1, crop = null, tintSources = false, labels = true, legend = true } = {}) {
  const { w, h, elev, water, slope } = grid;
  const cx0 = crop ? crop.x0 : 0, cy0 = crop ? crop.y0 : 0;
  const cw = crop ? crop.x1 - crop.x0 : w, ch = crop ? crop.y1 - crop.y0 : h;
  const W = Math.round(cw * scale), H = Math.round(ch * scale);
  const img = new Uint8Array(W * H * 3);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const gx = Math.min(w - 1, cx0 + Math.floor(px / scale)), gy = Math.min(h - 1, cy0 + Math.floor(py / scale));
    const i = gy * w + gx;
    let r, g, b;
    const k = res.kind[i];
    if (water[i] && k !== 4) {
      const d = Math.min(1, -elev[i] / 200);
      r = 120 - 40 * d; g = 176 - 36 * d; b = 214 - 24 * d;
    } else {
      const xl = Math.max(0, gx - 1), xr = Math.min(w - 1, gx + 1), yu = Math.max(0, gy - 1), yd = Math.min(h - 1, gy + 1);
      const dzdx = elev[gy * w + xr] - elev[gy * w + xl], dzdy = elev[yd * w + gx] - elev[yu * w + gx];
      const cs = grid.cellSizeM[gy];
      const sh = Math.max(0.55, Math.min(1.15, 0.92 + (-dzdx - dzdy) / (cs * 2.5)));
      const e = Math.min(1, Math.max(0, elev[i] / 2200));
      r = (214 - 50 * e) * sh; g = (208 - 44 * e) * sh; b = (188 - 30 * e) * sh;
      if (slope[i] > 0.35) { r *= 0.86; g *= 0.86; b *= 0.88; }
    }
    if (k === 1) {
      // stone that darkens with height, tinted green by the sub-cell park share
      const f = Math.min(1, Math.log(Math.max(4, res.floors[i]) / 4) / Math.log(220 / 4));
      r = 236 - 150 * f; g = 222 - 150 * f; b = 204 - 120 * f;
      if (tintSources) { const c = SRC_TINT[res.owner[i] % 6]; r = r * 0.7 + c[0] * 0.3; g = g * 0.7 + c[1] * 0.3; b = b * 0.7 + c[2] * 0.3; }
      const gf = res.greenFrac ? res.greenFrac[i] / 255 : 0;
      if (gf > 0) { const a = Math.min(1, gf * 1.6); r += (120 - r) * a; g += (200 - g) * a; b += (100 - b) * a; }
    } else if (k === 2 || k === 3) { const c = PARK_RGB[res.parkClass ? res.parkClass[i] : 0] || PARK_RGB[0]; r = c[0]; g = c[1]; b = c[2]; }
    else if (k === 4) { r = 90; g = 90; b = 100; }
    else if (k === 5) { const hsh = ((res.attrId[i] * 37) % 5) * 6; r = ATTR_RGB[0] - hsh; g = ATTR_RGB[1] + hsh; b = ATTR_RGB[2]; }
    const o = (py * W + px) * 3;
    img[o] = Math.max(0, Math.min(255, r)); img[o + 1] = Math.max(0, Math.min(255, g)); img[o + 2] = Math.max(0, Math.min(255, b));
  }
  // roads
  const RW = { 1: 1.3, 2: 0.7, 3: 0.4 };
  const RC = { 1: [60, 52, 60], 2: [110, 96, 96], 3: [150, 136, 126] };
  const RA = { 1: 0.9, 2: 0.6, 3: 0.3 };
  for (let ri = res.roads.length - 1; ri >= 0; ri--) {
    const rd = res.roads[ri];
    const p = rd.pts, rw = Math.max(0.5, RW[rd.rank] * Math.sqrt(scale)), col = RC[rd.rank], al = RA[rd.rank];
    for (let j = 0; j + 3 < p.length; j += 2) {
      const ax = (p[j] - cx0) * scale, ay = (p[j + 1] - cy0) * scale, bx = (p[j + 2] - cx0) * scale, by = (p[j + 3] - cy0) * scale;
      if ((ax < -9 && bx < -9) || (ay < -9 && by < -9) || (ax > W + 9 && bx > W + 9) || (ay > H + 9 && by > H + 9)) continue;
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L * 2));
      for (let s = 0; s <= n; s++) {
        const x = ax + (bx - ax) * (s / n), y = ay + (by - ay) * (s / n);
        const r0 = Math.ceil(rw);
        for (let dy = -r0; dy <= r0; dy++) for (let dx = -r0; dx <= r0; dx++) {
          const qx = Math.round(x + dx), qy = Math.round(y + dy);
          if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          const d = Math.hypot(qx - x, qy - y);
          if (d > rw) continue;
          const a = al * Math.min(1, rw - d + 0.5) * 0.5;
          const o = (qy * W + qx) * 3;
          img[o] += (col[0] - img[o]) * a; img[o + 1] += (col[1] - img[o + 1]) * a; img[o + 2] += (col[2] - img[o + 2]) * a;
        }
      }
    }
  }
  // attraction labels (short type codes) and names of the metropolitan parks
  if (labels) {
    const k = scale >= 3 ? 2 : 1;
    for (const a of res.attractions || []) {
      const x = (a.gx - cx0) * scale, y = (a.gy - cy0) * scale;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      drawText(img, W, H, x, y, ATTR_CODE[a.type] || a.type, [90, 20, 80], [255, 240, 250], k);
    }
    if (scale >= 3) for (const p of res.parks || []) {
      if (p.cls < 4) continue;
      const x = (p.gx - cx0) * scale, y = (p.gy - cy0) * scale;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      drawText(img, W, H, x, y, p.name, [10, 50, 20], [230, 250, 230], 1);
    }
  }
  if (legend) {
    const items = [['METROPOLITAN', PARK_RGB[5]], ['URBAN', PARK_RGB[4]], ['DISTRICT', PARK_RGB[3]], ['NEIGHBORHOOD', PARK_RGB[2]], ['GREENWAY', PARK_RGB[6]], ['PROMENADE', PARK_RGB[7]], ['ATTRACTION', ATTR_RGB], ['POCKET TINT', [150, 208, 130]]];
    let y = 6;
    for (const [name, c] of items) {
      for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 9; dx++) { const o = ((y + dy) * W + 6 + dx) * 3; if (o + 2 < img.length) { img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } }
      drawText(img, W, H, 20 + name.length * 2, y + 3, name, [20, 20, 30], [255, 255, 255], 1);
      y += 11;
    }
  }
  return { W, H, img };
}

export function cropOf(res, pad = 12) {
  let x0 = res.w, y0 = res.h, x1 = 0, y1 = 0;
  for (let i = 0; i < res.owner.length; i++) if (res.owner[i] >= 0) {
    const x = i % res.w, y = (i / res.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x0: Math.max(0, x0 - pad), y0: Math.max(0, y0 - pad), x1: Math.min(res.w, x1 + pad), y1: Math.min(res.h, y1 + pad) };
}

async function main() {
  const mode = process.argv[2] || 'single';
  const seed = +(process.argv[3] || 1);
  const { syntheticTerrain, coastPin } = await loadSynthetic();
  let grid, sources;
  if (mode === 'big') {
    const est = estimateDemand({ population: 341.8e6, sqftPerPerson: 4500, avgFloors: 60 });
    grid = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: est.radiusKm, z: 9, seed });
    const p = coastPin(grid, 12000);
    sources = [{ id: 'p0', name: 'Big Sur', gx: p.gx, gy: p.gy, demandM2: est.totalFloorM2 }];
  } else {
    const est = estimateDemand({ population: mode === 'merge' ? 60e6 : 40e6 });
    grid = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 70, z: 10, seed });
    const p = coastPin(grid, 3000);
    if (mode === 'merge') {
      const cs = grid.cellSizeM[p.gy | 0];
      const off = 7500 / cs;
      sources = [
        { id: 'a', name: 'North', gx: p.gx, gy: p.gy - off, demandM2: est.totalFloorM2 / 2 },
        { id: 'b', name: 'South', gx: p.gx, gy: p.gy + off, demandM2: est.totalFloorM2 / 2 },
      ];
    } else sources = [{ id: 'a', name: 'Pin', gx: p.gx, gy: p.gy, demandM2: est.totalFloorM2 }];
  }
  const t = Date.now();
  const res = growCity(grid, sources, { seed }, () => {});
  const T = res.stats.total;
  console.log(`grid ${grid.w}x${grid.h}, grow ${Date.now() - t} ms; land ${T.landKm2.toFixed(0)} km2, parks ${(100 * T.parkShare).toFixed(1)}%, attractions ${T.attractionCount} on ${T.attractionKm2.toFixed(0)} km2, green access ${(100 * T.greenAccess200m).toFixed(0)}%`);
  console.log('  ' + T.parksByClass.map((c) => `${c.id} ${c.count} / ${c.areaKm2.toFixed(1)} km2`).join('; '));
  const outDir = join(here, 'out');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const write = (name, crop, maxPx, opts = {}) => {
    const maxDim = Math.max(crop.x1 - crop.x0, crop.y1 - crop.y0);
    const scale = Math.max(1, Math.min(8, Math.floor(maxPx / maxDim)));
    const { W, H, img } = renderCity(grid, res, { scale, crop, tintSources: mode === 'merge', ...opts });
    const file = join(outDir, name);
    writeFileSync(file, encodePNG(W, H, img));
    console.log('wrote', file, W + 'x' + H, `scale ${scale}`);
  };
  const base = mode === 'single' ? 'growth_preview' : `growth_preview_${mode}`;
  const crop = cropOf(res, 30);
  write(`${base}.png`, crop, 1700);
  // detail window: 110 cells around a point a third of the way out from the first core
  const s0 = res.stats.perSource[0];
  const ccx = (crop.x0 + crop.x1) / 2, ccy = (crop.y0 + crop.y1) / 2;
  const dx = Math.round(s0.gx + (ccx - s0.gx) * 0.5), dy = Math.round(s0.gy + (ccy - s0.gy) * 0.5);
  const half = 70;
  write(`${base}_detail.png`, { x0: Math.max(0, dx - half), y0: Math.max(0, dy - half), x1: Math.min(res.w, dx + half), y1: Math.min(res.h, dy + half) }, 1120, { legend: false });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
