// Shared geographic helpers. Web Mercator, 256 px tiles.
// "Global pixel" = pixel coordinate at zoom z across the whole world (0..256*2^z).

export const TILE = 256;
export const EARTH_R = 6378137; // meters (Web Mercator sphere)

export function lonLatToGlobalPx(lon, lat, z) {
  const n = TILE * Math.pow(2, z);
  const x = ((lon + 180) / 360) * n;
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  return { x, y };
}

export function globalPxToLonLat(x, y, z) {
  const n = TILE * Math.pow(2, z);
  const lon = (x / n) * 360 - 180;
  const m = Math.PI - (2 * Math.PI * y) / n;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(m));
  return { lon, lat };
}

// Ground size (meters) of one pixel at zoom z and latitude lat.
export function metersPerPixel(lat, z) {
  return (Math.cos((lat * Math.PI) / 180) * 2 * Math.PI * EARTH_R) / (TILE * Math.pow(2, z));
}

// Great-circle distance in km.
export function haversineKm(lon1, lat1, lon2, lat2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Deterministic hash -> [0,1). Integer inputs.
export function hash2(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Smooth value noise + fBm, deterministic. Coordinates in arbitrary units.
function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, seed = 0, octaves = 4) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    s += amp * vnoise(x * f, y * f, seed + o * 17);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return s / norm; // ~[0,1]
}

// Reference areas for comparisons (sq mi, approximate land+water totals).
export const STATE_AREAS_SQMI = [
  ["Rhode Island", 1545], ["Delaware", 2489], ["Connecticut", 5567],
  ["New Jersey", 8723], ["Massachusetts", 10565], ["Maryland", 12406],
];
export const M2_PER_SQFT = 0.09290304;
export const KM2_PER_SQMI = 2.589988;
