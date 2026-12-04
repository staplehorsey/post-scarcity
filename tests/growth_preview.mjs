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

// ---------- renderer
const SRC_TINT = [[255, 196, 120], [150, 200, 255], [255, 150, 200], [190, 255, 160], [255, 240, 140], [200, 170, 255]];
export function renderCity(grid, res, { scale = 1, crop = null, tintSources = false } = {}) {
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
      r = 8; g = 22 + 20 * (1 - d); b = 48 + 40 * (1 - d);
    } else {
      // hillshade
      const xl = Math.max(0, gx - 1), xr = Math.min(w - 1, gx + 1), yu = Math.max(0, gy - 1), yd = Math.min(h - 1, gy + 1);
      const dzdx = elev[gy * w + xr] - elev[gy * w + xl], dzdy = elev[yd * w + gx] - elev[yu * w + gx];
      const cs = grid.cellSizeM[gy];
      const sh = Math.max(0, Math.min(1, 0.6 + (-dzdx - dzdy) / (cs * 2.5)));
      const e = Math.min(1, Math.max(0, elev[i] / 2200));
      r = (28 + 50 * e) * sh + 8; g = (34 + 40 * e) * sh + 10; b = (30 + 34 * e) * sh + 10;
      if (slope[i] > 0.35) { r *= 0.8; g *= 0.8; b *= 0.85; }
    }
    if (k === 1) {
      const f = Math.min(1, Math.log(res.floors[i] / 4) / Math.log(220 / 4));
      const t = Math.pow(f, 0.9);
      r = 120 + 135 * Math.min(1, t * 1.4); g = 50 + 205 * t; b = 18 + 220 * Math.pow(t, 1.8);
      if (tintSources) { const c = SRC_TINT[res.owner[i] % 6]; r = r * 0.6 + c[0] * 0.4; g = g * 0.6 + c[1] * 0.4; b = b * 0.6 + c[2] * 0.4; }
    } else if (k === 2) { r = 22; g = 92; b = 40; }
    else if (k === 3) { r = 30; g = 150; b = 140; }
    else if (k === 4) { r = 200; g = 210; b = 220; }
    const o = (py * W + px) * 3;
    img[o] = r; img[o + 1] = g; img[o + 2] = b;
  }
  // roads
  const RW = { 1: 1.6, 2: 0.9, 3: 0.45 };
  const RC = { 1: [255, 255, 235], 2: [255, 225, 170], 3: [235, 170, 110] };
  const RA = { 1: 0.95, 2: 0.8, 3: 0.5 };
  for (let ri = res.roads.length - 1; ri >= 0; ri--) {
    const rd = res.roads[ri];
    const p = rd.pts, rw = Math.max(0.5, RW[rd.rank] * scale), col = RC[rd.rank], al = RA[rd.rank];
    for (let j = 0; j + 3 < p.length; j += 2) {
      const ax = (p[j] - cx0) * scale, ay = (p[j + 1] - cy0) * scale, bx = (p[j + 2] - cx0) * scale, by = (p[j + 3] - cy0) * scale;
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L * 2));
      for (let s = 0; s <= n; s++) {
        const x = ax + (bx - ax) * (s / n), y = ay + (by - ay) * (s / n);
        const r0 = Math.ceil(rw);
        for (let dy = -r0; dy <= r0; dy++) for (let dx = -r0; dx <= r0; dx++) {
          const qx = Math.round(x + dx), qy = Math.round(y + dy);
          if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          const d = Math.hypot(qx - x, qy - y);
          if (d > rw) continue;
          const a = al * Math.min(1, rw - d + 0.5);
          const o = (qy * W + qx) * 3;
          img[o] += (col[0] - img[o]) * a; img[o + 1] += (col[1] - img[o + 1]) * a; img[o + 2] += (col[2] - img[o + 2]) * a;
        }
      }
    }
  }
  // district label dots
  for (const d of res.districts) {
    const x = Math.round((d.gx - cx0) * scale), y = Math.round((d.gy - cy0) * scale);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const qx = x + dx, qy = y + dy; if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
      const o = (qy * W + qx) * 3; img[o] = 255; img[o + 1] = 60; img[o + 2] = 200;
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
  console.log(`grid ${grid.w}x${grid.h}, grow ${Date.now() - t} ms`, JSON.stringify(res.stats.total));
  const crop = cropOf(res, 30);
  const maxDim = Math.max(crop.x1 - crop.x0, crop.y1 - crop.y0);
  const scale = Math.max(1, Math.min(3, Math.floor(1100 / maxDim)));
  const { W, H, img } = renderCity(grid, res, { scale, crop, tintSources: mode === 'merge' });
  const outDir = join(here, 'out');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const file = join(outDir, mode === 'single' ? 'growth_preview.png' : `growth_preview_${mode}.png`);
  writeFileSync(file, encodePNG(W, H, img));
  console.log('wrote', file, W + 'x' + H);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
