// Climate comfort layer for Megacity Sim: regional monthly normals -> microclimate on the
// TerrainGrid -> "comfortable days a year" -> a 0..1 desirability term for the growth engine.
//
//   const site    = siteFromGrid(grid);                               // elevation, coast distance, sea bearing
//   const normals = await loadClimate({ bbox: grid.bbox, site, signal }); // live API or built-in model
//   const fields  = downscale(grid, normals);                         // per-cell monthly fields (climate grid)
//   const out     = comfort(fields);                                  // comfortable days, stress days, score
//   const C       = climateDesirability(grid, out);                   // Float32Array(w*h), 0..1
//
// Pure ES module, no DOM. Works in the page, in a Worker and in Node (pass `fetch` in opts when
// there is no global one). Everything is deterministic: same grid + same normals = same bytes.
//
// RESOLUTION. Monthly fields are computed on a "climate grid": the terrain block-averaged by an
// integer factor so its longer side is at most opts.maxDim cells (default 256; a 2,000 x 2,000
// terrain becomes 250 x 250, about 610 m cells at zoom 11). Twelve months of seven fields at full
// resolution would be 1.3 GB; the climate grid holds them in about 25 MB and the whole pipeline
// runs in well under a second. climateDesirability() and upsample() interpolate back to terrain
// cells. Effects narrower than a climate cell (a single gully, one street) are not resolved.
//
// The physics, its sources and what is assumed are in docs/research/climate.md.

import { modelNormals, seaLevelTempZonal, prevailingWindFrom, MONTH_DAYS, MONTH_NAMES } from './data/climate-fallback.js';

export { MONTH_DAYS, MONTH_NAMES, modelNormals };

// ---------------------------------------------------------------------------------------------
// Parameters. Each is a PARAMETER (a choice with a cited basis in docs/research/climate.md).
// ---------------------------------------------------------------------------------------------
export const CLIMATE = {
  maxDim: 256,
  // Near-surface lapse rates, K per km. The free-air standard is 6.5 (ICAO Standard Atmosphere);
  // measured surface lapse rates are shallower and vary by season and time of day (Rolland 2003;
  // Minder, Mote & Lundquist 2010): daytime maxima steeper, night minima shallower.
  lapseMeanWinter: 5.0, lapseMeanSummer: 6.0, lapseMaxExtra: 1.25, lapseMinLess: 1.25,
  // Marine influence: weight exp(-marineDistance / marineScaleM). Sea breezes commonly reach
  // 20-50 km inland (Miller et al. 2003). Climbing costs distance: marine air is shallow.
  marineScaleM: 30000, marineClimbM: 60,   // each metre climbed counts as 60 m of travel (500 m ridge = one e-fold)
  seaBreezeMaxWarm: 0.55, seaBreezeMaxCool: 0.35, seaNight: 0.45, seaBreezeWind: 1.2,
  // Slope/aspect sun: clear-sky beam transmittance per air mass, diffuse share, horizon search
  atmTransmittance: 0.72, diffuseShare: 0.16, horizonDirs: 16, sunSteps: 14,
  sunTempK: 2.5,           // deg C of daytime maximum per unit of relative clear-day insolation
  // Cold-air pooling (Lundquist, Pepin & Rochford 2008; Daly et al. 2008): up to this much colder
  // at night in a valley floor on a calm clear night; ridges and mid-slopes a little warmer.
  poolRadiusM: 2500, poolMaxK: 5.0, thermalBeltK: 1.5, poolDepthM: 120,
  // Wind: Winstral, Elder & Davis (2002) upwind shelter angle; exposure by topographic position
  shelterRadiusM: 5000, shelterFullDeg: 12, exposeFullM: 250,
  // Orographic rain: upslope enhancement and lee depletion (Smith 1979; Roe 2005), and a general
  // rise of precipitation with height (as in PRISM, Daly et al. 2008)
  oroUpslopeGain: 7, oroShadowM: 1100, oroReachM: 45000, precipPerKm: 0.35,
  // Summer marine layer on cool-current coasts: fog and stratus below the inversion
  fogTopM: 400, fogScaleM: 12000, fogSunCut: 0.55, fogCoolK: 3.0,
  // Humidity: dew point falls ~2 K per km (surface climatologies), rises near water
  dewLapse: 2.0, dewNearWaterK: 1.5, dewWaterScaleM: 3000,
  anchorKm: null,          // radius the regional normals are taken to represent (default: normals.footprintKm)
  // ---- comfort index (see comfort())
  comfortLo: 15, comfortHi: 30,   // comfortable band of the daytime-high apparent temperature, deg C
  hotStress: 32, coldStress: 0, extremeHeat: 35,
  rainSpoils: 0.75,               // share of wet days that spoil the day outdoors
  wetDayHalfMm: 130,              // monthly rain at which half the days are wet (fitted to the fixtures)
};

const DEG = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const MID_DOY = [15, 46, 75, 105, 135, 166, 196, 227, 258, 288, 319, 349];

// ---------------------------------------------------------------------------------------------
// Small physical helpers (exported for tests and the HUD)
// ---------------------------------------------------------------------------------------------

/** Saturation vapour pressure over water, hPa (Magnus form; Alduchov & Eskridge 1996). */
export function satVapourPressure(tC) { return 6.1094 * Math.exp((17.625 * tC) / (243.04 + tC)); }
/** Dew point (deg C) from temperature and relative humidity (%). */
export function dewPoint(tC, rhPct) {
  const g = Math.log(Math.max(1, rhPct) / 100) + (17.625 * tC) / (243.04 + tC);
  return (243.04 * g) / (17.625 - g);
}
/**
 * Steadman apparent temperature in shade, deg C (the Australian Bureau of Meteorology's
 * "apparent temperature"; Steadman 1994): AT = Ta + 0.33 e - 0.70 ws - 4.00,
 * e = vapour pressure in hPa, ws = wind speed at 10 m in m/s.
 */
export function apparentTemperature(tC, vapourHPa, windMs) { return tC + 0.33 * vapourHPa - 0.7 * windMs - 4.0; }

/** Standard normal CDF (Abramowitz & Stegun 26.2.17, |error| < 7.5e-8). */
export function normCdf(z) {
  if (z < -8) return 0; if (z > 8) return 1;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp(-0.5 * z * z);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

// Table of the normal CDF on [-6, 6] for the per-cell loop (linear interpolation, error < 2e-6).
const CDF_N = 1536, CDF_K = CDF_N / 12;
const CDF_TAB = new Float32Array(CDF_N + 2);
for (let i = 0; i < CDF_N + 2; i++) CDF_TAB[i] = normCdf(-6 + i / CDF_K);
function cdfFast(z) {
  if (z <= -6) return 0; if (z >= 6) return 1;
  const u = (z + 6) * CDF_K, i = u | 0;
  return CDF_TAB[i] + (CDF_TAB[i + 1] - CDF_TAB[i]) * (u - i);
}

/** Solar declination (rad) for a day of year (Cooper 1969). */
export function solarDeclination(doy) { return 23.44 * DEG * Math.sin((2 * Math.PI * (284 + doy)) / 365); }
/** Day length in hours at a latitude (deg) and day of year. */
export function dayLengthHours(lat, doy) {
  const x = -Math.tan(lat * DEG) * Math.tan(solarDeclination(doy));
  return (24 / Math.PI) * Math.acos(clamp(x, -1, 1));
}

/** Day-to-day standard deviation of the daily maximum (deg C): a stated assumption, see the doc. */
export function dailySigma(dtr, absLat, coolSeason) {
  return 0.8 + 0.18 * Math.max(0, dtr) + 0.04 * Math.max(0, absLat - 20) * (1 + 0.6 * coolSeason);
}

/** Share of days in a month with measurable rain, from the monthly total (mm). */
export function wetDayFraction(precipMm, halfMm = CLIMATE.wetDayHalfMm) { return precipMm <= 0 ? 0 : precipMm / (precipMm + halfMm); }

/**
 * The comfort index for one month at one place, from monthly normals. This is the whole index;
 * comfort() applies it per cell. Returns shares of the month's days (0..1).
 *   tmax, tmean deg C; rh %; wind m/s; precip mm in the month; sun fraction of possible sunshine;
 *   wetFrac optional measured share of wet days.
 */
export function comfortMonth({ tmax, tmean, tmin, rh, wind, precip, sun, wetFrac, absLat = 35, coolSeason = 0.5 }, P = CLIMATE) {
  const e = (clamp(rh, 1, 100) / 100) * satVapourPressure(tmean);   // daily-mean vapour pressure
  const at = apparentTemperature(tmax, Math.min(e, satVapourPressure(tmax)), wind);
  const sigma = dailySigma(tmax - (tmin ?? (2 * tmean - tmax)), absLat, coolSeason);
  const pBand = normCdf((P.comfortHi - at) / sigma) - normCdf((P.comfortLo - at) / sigma);
  const wet = wetFrac ?? wetDayFraction(precip, P.wetDayHalfMm);
  return {
    apparentHigh: at, sigma,
    comfortable: pBand * (1 - P.rainSpoils * wet),
    hot: 1 - normCdf((P.hotStress - at) / sigma),
    cold: normCdf((P.coldStress - at) / sigma),
    extremeHeat: 1 - normCdf((P.extremeHeat - tmax) / sigma),
    rainy: wet, sunny: clamp01(sun),
  };
}

/** One 0..1 score from annual day counts. Weights are a stated choice (docs/research/climate.md). */
export function scoreFromDays(comfortableDays, hotDays, coldDays, sunnyDays) {
  const c = Math.min(1, comfortableDays / 300);
  const stress = Math.min(1, (hotDays + coldDays) / 150);
  const s = Math.min(1, sunnyDays / 300);
  return clamp01(0.65 * c + 0.2 * (1 - stress) + 0.15 * s);
}

/** Whole-year comfort for a single set of 12-month normals (fixtures, HUD for the regional value). */
export function comfortFromNormals(n, P = CLIMATE) {
  const absLat = Math.abs(n.lat || 0), north = (n.lat || 0) >= 0;
  const byMonth = []; let comf = 0, hot = 0, cold = 0, sunny = 0, rainy = 0, xheat = 0;
  for (let m = 0; m < 12; m++) {
    const coolSeason = 0.5 - 0.5 * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12);
    const r = comfortMonth({
      tmax: n.tmax[m], tmean: n.tmean[m], tmin: n.tmin[m], rh: n.rh[m], wind: n.wind[m], precip: n.precip[m],
      sun: n.sun[m], wetFrac: n.wetDays ? n.wetDays[m] / MONTH_DAYS[m] : undefined, absLat, coolSeason,
    }, P);
    const d = MONTH_DAYS[m];
    byMonth.push(r.comfortable * d);
    comf += r.comfortable * d; hot += r.hot * d; cold += r.cold * d; sunny += r.sunny * d; rainy += r.rainy * d; xheat += r.extremeHeat * d;
  }
  return { comfortableDays: comf, byMonth, hotDays: hot, coldDays: cold, sunnyDays: sunny, rainyDays: rainy, extremeHeatDays: xheat, climateScore: scoreFromDays(comf, hot, cold, sunny) };
}

// ---------------------------------------------------------------------------------------------
// 1. Regional normals: live API with a built-in fallback
// ---------------------------------------------------------------------------------------------
//
// Normals = {
//   source: 'api' | 'model', provider, attribution, period, lat, lon,
//   elevM,        // elevation the temperatures refer to (the API cell or point), or null
//   footprintKm,  // radius the values represent (25 for a 0.5 degree cell, ~5 for ERA5-Land)
//   tmean[12], tmax[12], tmin[12]  deg C      precip[12] mm per month     wetDays[12]? days
//   rh[12] %      wind[12] m/s at 10 m        windDir[12] deg the wind comes FROM
//   sun[12] fraction of possible sunshine     cloud[12] fraction
//   sst[12]? deg C   marineLayer[12]? 0..1 (filled by completeNormals when absent)
// }

export const POWER_URL = 'https://power.larc.nasa.gov/api/temporal/climatology/point';
export const OPEN_METEO_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
const POWER_PARAMS = 'T2M,T2M_MAX,T2M_MIN,T2M_RANGE,PRECTOTCORR,RH2M,WS10M,WD10M,ALLSKY_SFC_SW_DWN,CLRSKY_SFC_SW_DWN,CLOUD_AMT';
const POWER_KEYS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const CACHE_PREFIX = 'megacity:climate:v1:';
const memCache = new Map();

function storageGet(key) {
  try { if (typeof localStorage !== 'undefined') { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } } catch (e) { /* private mode, quota, no storage in a Worker */ }
  return null;
}
function storageSet(key, val) {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
}

async function fetchJson(fetchImpl, url, timeoutMs, outerSignal) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onAbort = () => ctrl && ctrl.abort();
  if (outerSignal) { if (outerSignal.aborted) throw new Error('aborted'); outerSignal.addEventListener('abort', onAbort, { once: true }); }
  let timer = null;
  try {
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => { if (ctrl) ctrl.abort(); rej(new Error('timeout')); }, timeoutMs); });
    const res = await Promise.race([fetchImpl(url, { mode: 'cors', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined }), timeout]);
    if (!res || !res.ok) throw new Error('HTTP ' + (res && res.status));
    return await Promise.race([res.json(), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener('abort', onAbort);
  }
}

const all12 = (a) => Array.isArray(a) && a.length === 12 && a.every((v) => Number.isFinite(v));

/** Parse a NASA POWER climatology point response into Normals. Throws if a core field is missing. */
export function parsePowerClimatology(json, lat, lon) {
  const p = json && json.properties && json.properties.parameter;
  if (!p) throw new Error('POWER: no parameter block');
  const fill = (json.header && json.header.fill_value) ?? -999;
  const get = (k) => { const o = p[k]; if (!o) return null; const a = POWER_KEYS.map((m) => (o[m] === fill || o[m] <= -900 ? NaN : +o[m])); return all12(a) ? a : null; };
  const tmean = get('T2M'), range = get('T2M_RANGE');
  let tmax = get('T2M_MAX'), tmin = get('T2M_MIN');
  const pr = get('PRECTOTCORR'), rh = get('RH2M'), wind = get('WS10M'), wd = get('WD10M');
  const all = get('ALLSKY_SFC_SW_DWN'), clr = get('CLRSKY_SFC_SW_DWN'), cld = get('CLOUD_AMT');
  if (!tmean || !pr || !rh) throw new Error('POWER: missing temperature, precipitation or humidity');
  // The mean daily range is the safer way to get mean daily max/min; fall back to MAX/MIN, then to 10 K.
  if (range) { tmax = tmean.map((t, m) => t + range[m] / 2); tmin = tmean.map((t, m) => t - range[m] / 2); }
  if (!tmax || !tmin) { tmax = tmean.map((t) => t + 5); tmin = tmean.map((t) => t - 5); }
  // fraction of possible sunshine from the all-sky / clear-sky ratio (Angstrom-Prescott with
  // a = 0.25, b = 0.50 as in FAO-56, so clear-sky ratio 1 = sunshine 1), else from cloud amount
  let sun;
  if (all && clr) sun = all.map((v, m) => clamp((v / Math.max(0.1, clr[m]) - 0.33) / 0.67, 0.05, 0.98));
  else if (cld) sun = cld.map((c) => clamp(1 - c / 100, 0.05, 0.98));
  else sun = tmean.map(() => 0.6);
  const coords = json.geometry && json.geometry.coordinates;
  return {
    source: 'api', provider: 'NASA POWER climatology', period: 'long-term monthly means (MERRA-2 / CERES)',
    attribution: 'NASA Langley Research Center POWER Project', licence: 'CC BY 4.0',
    lat, lon, elevM: coords && Number.isFinite(coords[2]) ? coords[2] : null, footprintKm: 25,
    tmean, tmax, tmin, precip: pr.map((v, m) => v * MONTH_DAYS[m]), rh,
    wind: wind || tmean.map(() => 3), windDir: wd || tmean.map(() => prevailingWindFrom(lat)),
    sun, cloud: cld ? cld.map((c) => clamp01(c / 100)) : sun.map((s) => 1 - s),
  };
}

/** Aggregate an Open-Meteo archive daily response (several years) to monthly Normals. */
export function parseOpenMeteoDaily(json, lat, lon) {
  if (Array.isArray(json)) json = json[0];
  const d = json && json.daily;
  if (!d || !Array.isArray(d.time) || d.time.length < 300) throw new Error('Open-Meteo: no daily block');
  const acc = (name) => ({ s: new Float64Array(12), n: new Float64Array(12), a: d[name] });
  const F = {
    tmean: acc('temperature_2m_mean'), tmax: acc('temperature_2m_max'), tmin: acc('temperature_2m_min'),
    pr: acc('precipitation_sum'), rh: acc('relative_humidity_2m_mean'), wind: acc('wind_speed_10m_mean'),
    sunS: acc('sunshine_duration'), dayS: acc('daylight_duration'), cloud: acc('cloud_cover_mean'),
  };
  const wet = new Float64Array(12), days = new Float64Array(12), wx = new Float64Array(12), wy = new Float64Array(12);
  const dir = d.wind_direction_10m_dominant;
  for (let i = 0; i < d.time.length; i++) {
    const m = +String(d.time[i]).slice(5, 7) - 1;
    if (!(m >= 0 && m < 12)) continue;
    days[m]++;
    for (const k in F) { const f = F[k]; const v = f.a ? f.a[i] : null; if (v != null && Number.isFinite(v)) { f.s[m] += v; f.n[m]++; } }
    const pv = F.pr.a ? F.pr.a[i] : null; if (pv != null && pv >= 1) wet[m]++;
    if (dir && Number.isFinite(dir[i])) { wx[m] += Math.sin(dir[i] * DEG); wy[m] += Math.cos(dir[i] * DEG); }
  }
  const mean = (f) => { const a = []; for (let m = 0; m < 12; m++) a.push(f.n[m] ? f.s[m] / f.n[m] : NaN); return a; };
  const tmean = mean(F.tmean), tmax = mean(F.tmax), tmin = mean(F.tmin), prDay = mean(F.pr), rh = mean(F.rh);
  if (!all12(tmax) || !all12(tmin) || !all12(prDay)) throw new Error('Open-Meteo: incomplete months');
  const tm = all12(tmean) ? tmean : tmax.map((v, m) => (v + tmin[m]) / 2);
  const windA = mean(F.wind), cloudA = mean(F.cloud), sunS = mean(F.sunS), dayS = mean(F.dayS);
  const sun = all12(sunS) && all12(dayS) ? sunS.map((s, m) => clamp(s / Math.max(1, dayS[m]), 0.05, 0.98))
    : all12(cloudA) ? cloudA.map((c) => clamp(1 - c / 100, 0.05, 0.98)) : tm.map(() => 0.6);
  return {
    source: 'api', provider: 'Open-Meteo historical archive (ERA5)', period: `${String(d.time[0]).slice(0, 4)}-${String(d.time[d.time.length - 1]).slice(0, 4)} daily means`,
    attribution: 'Weather data by Open-Meteo.com (ERA5, Copernicus Climate Change Service)', licence: 'CC BY 4.0, free tier for non-commercial use',
    lat, lon, elevM: Number.isFinite(json.elevation) ? json.elevation : null, footprintKm: 8,
    tmean: tm, tmax, tmin, precip: prDay.map((v, m) => v * MONTH_DAYS[m]),
    wetDays: Array.from(wet, (v, m) => (days[m] ? (v / days[m]) * MONTH_DAYS[m] : 0)),
    rh: all12(rh) ? rh : tm.map(() => 65), wind: all12(windA) ? windA : tm.map(() => 3),
    windDir: tm.map((_, m) => (wx[m] || wy[m] ? (Math.atan2(wx[m], wy[m]) / DEG + 360) % 360 : prevailingWindFrom(lat))),
    sun, cloud: all12(cloudA) ? cloudA.map((c) => clamp01(c / 100)) : sun.map((s) => 1 - s),
  };
}

function validNormals(n) {
  if (!n) return false;
  for (const k of ['tmean', 'tmax', 'tmin', 'precip', 'rh', 'wind', 'windDir', 'sun']) if (!all12(n[k])) return false;
  for (let m = 0; m < 12; m++) {
    if (n.tmean[m] < -70 || n.tmean[m] > 55 || n.precip[m] < 0 || n.precip[m] > 3000 || n.tmax[m] < n.tmin[m]) return false;
  }
  return true;
}

/**
 * Fill the fields an API does not give (sea-surface temperature, summer marine-layer strength)
 * and clamp ranges. `site` is siteFromGrid(grid) or the same shape; optional.
 */
export function completeNormals(n, site = {}) {
  const lat = n.lat || 0, north = lat >= 0, a = Math.abs(lat);
  const out = { ...n };
  out.rh = n.rh.map((v) => clamp(v, 5, 100));
  out.sun = n.sun.map((v) => clamp(v, 0.03, 0.98));
  out.cloud = all12(n.cloud) ? n.cloud.map(clamp01) : out.sun.map((s) => 1 - s);
  out.wind = n.wind.map((v) => clamp(v, 0.3, 20));
  out.precip = n.precip.map((v) => Math.max(0, v));
  if (!all12(n.sst)) {
    // assumption: the sea's annual mean is the region's sea-level air mean; its cycle is 45% of the
    // air's and a month late (ocean mixed-layer heat storage). A coastal reference site makes this
    // good; an inland one biases it warm.
    const zr = Number.isFinite(n.elevM) ? n.elevM : (site.elevM || 0);
    let mean = 0; for (let m = 0; m < 12; m++) mean += n.tmean[m] / 12;
    let amp = 0, ph = 0;
    { let cs = 0, sn = 0; for (let m = 0; m < 12; m++) { cs += (n.tmean[m] - mean) * Math.cos((2 * Math.PI * m) / 12); sn += (n.tmean[m] - mean) * Math.sin((2 * Math.PI * m) / 12); } amp = Math.hypot(cs, sn) / 6; ph = Math.atan2(sn, cs); }
    const seaMean = mean + (5.5 * zr) / 1000;
    out.sst = []; for (let m = 0; m < 12; m++) out.sst.push(seaMean + 0.45 * amp * Math.cos((2 * Math.PI * (m - 1)) / 12 - ph));
    out.sstEstimated = true;
  }
  if (!all12(n.marineLayer)) {
    // Summer marine layer (fog, low stratus) forms where warm-season land air sits over a much
    // cooler sea, on subtropical and mid-latitude coasts. Strength from the land-sea contrast.
    const band = clamp01((a - 18) / 6) * clamp01((50 - a) / 8);
    out.marineLayer = [];
    for (let m = 0; m < 12; m++) {
      const warm = 0.5 + 0.5 * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12);
      const contrast = clamp01((n.tmax[m] - out.sst[m] - 4) / 8);
      out.marineLayer.push(band * contrast * clamp01(warm * 1.6 - 0.3) * (site.hasSea === false ? 0 : 1));
    }
  }
  return out;
}

function centerOf({ bbox, lon, lat }) {
  if (bbox) {
    let w = bbox.west, e = bbox.east; if (e < w) e += 360;
    let lo = (w + e) / 2; if (lo > 180) lo -= 360;
    return { lon: lo, lat: (bbox.south + bbox.north) / 2 };
  }
  return { lon, lat };
}

/**
 * Coarse monthly normals for a region.
 *   loadClimate({ bbox | lon, lat, radiusKm, signal, fetch, site, providers, timeoutMs, cache })
 * Tries the live providers in order (default NASA POWER, then Open-Meteo), each with a timeout,
 * caches the answer in memory and localStorage, and falls back to the built-in model. Never
 * throws for network reasons; throws only if aborted through `signal`.
 *   site: siteFromGrid(grid) (improves the built-in model and the marine-layer estimate)
 *   providers: ['power', 'open-meteo'] by default; [] forces the model.
 * Returns Normals with source 'api' or 'model' (and `fallbackReason` when the model was used).
 */
export async function loadClimate(opts = {}) {
  const { signal, site = {}, timeoutMs = 9000, cache = true } = opts;
  const { lon, lat } = centerOf(opts);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new Error('loadClimate: need bbox or lon/lat');
  const fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const providers = opts.providers || ['power', 'open-meteo'];
  // quarter-degree cache key: finer than either provider's native cell
  const qLat = Math.round(lat * 4) / 4, qLon = Math.round(lon * 4) / 4;
  const key = `${CACHE_PREFIX}${qLat},${qLon}`;
  const errors = [];
  if (fetchImpl && providers.length) {
    if (cache) {
      const hit = memCache.get(key) || storageGet(key);
      if (hit && validNormals(hit)) { memCache.set(key, hit); return completeNormals({ ...hit, cached: true }, site); }
    }
    for (const p of providers) {
      if (signal && signal.aborted) throw new Error('aborted');
      try {
        let n;
        if (p === 'power') {
          const url = `${POWER_URL}?parameters=${POWER_PARAMS}&community=RE&longitude=${qLon.toFixed(2)}&latitude=${qLat.toFixed(2)}&format=JSON`;
          n = parsePowerClimatology(await fetchJson(fetchImpl, url, timeoutMs, signal), qLat, qLon);
        } else if (p === 'open-meteo') {
          // eight years of daily values; weighs about 210 of the free tier's 10,000 daily calls
          const daily = 'temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_mean,wind_direction_10m_dominant,sunshine_duration,daylight_duration,cloud_cover_mean';
          const url = `${OPEN_METEO_ARCHIVE_URL}?latitude=${qLat.toFixed(2)}&longitude=${qLon.toFixed(2)}&start_date=2016-01-01&end_date=2023-12-31&daily=${daily}&wind_speed_unit=ms&timezone=GMT&models=era5`;
          n = parseOpenMeteoDaily(await fetchJson(fetchImpl, url, Math.max(timeoutMs, 15000), signal), qLat, qLon);
        } else continue;
        if (!validNormals(n)) throw new Error('implausible values');
        if (cache) { memCache.set(key, n); storageSet(key, n); }
        return completeNormals(n, site);
      } catch (e) {
        if (signal && signal.aborted) throw new Error('aborted');
        errors.push(`${p}: ${(e && e.message) || e}`);
      }
    }
  }
  const model = modelNormals({ lat, lon, elevM: site.elevM, distCoastKm: site.distCoastKm, seaBearing: site.seaBearing, coolCurrent: site.coolCurrent });
  // the site describes the whole map, so the model's values stand for all of its land
  if (site.wholeGrid) model.footprintKm = 1e5;
  model.fallbackReason = !fetchImpl ? 'no fetch available' : !providers.length ? 'no providers requested' : errors.join('; ');
  return completeNormals(model, site);
}

/** Forget cached normals (memory, and localStorage when available). */
export function clearClimateCache() {
  memCache.clear();
  try {
    if (typeof localStorage === 'undefined') return;
    const kill = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(CACHE_PREFIX)) kill.push(k); }
    for (const k of kill) localStorage.removeItem(k);
  } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------------------------------------
// 2. The climate grid: block-averaged terrain and its derived geometry
// ---------------------------------------------------------------------------------------------

/**
 * Block-average the TerrainGrid by an integer factor. Returns the climate grid:
 * { cw, ch, n, f, csM, lat, lon, elev, elevMin, waterElev, land (1 = mostly land), nodata, waterFrac, distW (m) }
 */
export function buildClimateGrid(grid, maxDim = CLIMATE.maxDim) {
  const { w, h, elev, water, nodata, distWater, cellSizeM } = grid;
  const f = Math.max(1, Math.ceil(Math.max(w, h) / maxDim));
  const cw = Math.ceil(w / f), ch = Math.ceil(h / f), n = cw * ch;
  const cElev = new Float32Array(n), cMin = new Float32Array(n), wf = new Float32Array(n), dW = new Float32Array(n);
  const land = new Uint8Array(n), nd = new Uint8Array(n);
  const sE = new Float64Array(cw), sD = new Float64Array(cw), sW = new Float64Array(cw), cL = new Int32Array(cw), cW = new Int32Array(cw), mn = new Float32Array(cw);
  const wEl = new Float32Array(n);
  for (let cy = 0; cy < ch; cy++) {
    sE.fill(0); sD.fill(0); sW.fill(0); cL.fill(0); cW.fill(0); mn.fill(Infinity);
    const y1 = Math.min(h, (cy + 1) * f);
    for (let y = cy * f; y < y1; y++) {
      const row = y * w;
      for (let cx = 0; cx < cw; cx++) {
        const x1 = Math.min(w, (cx + 1) * f);
        let se = 0, sd = 0, sw = 0, nl = 0, nw = 0, m = mn[cx];
        for (let x = cx * f; x < x1; x++) {
          const i = row + x;
          if (nodata && nodata[i]) continue;
          if (water[i]) { nw++; sw += elev[i]; continue; }
          const e = elev[i];
          se += e; sd += distWater[i]; nl++;
          if (e < m) m = e;
        }
        sE[cx] += se; sD[cx] += sd; sW[cx] += sw; cL[cx] += nl; cW[cx] += nw; mn[cx] = m;
      }
    }
    for (let cx = 0; cx < cw; cx++) {
      const i = cy * cw + cx, nl = cL[cx], nw = cW[cx];
      if (nl + nw === 0) { nd[i] = 1; continue; }
      wf[i] = nw / (nl + nw);
      if (nl > 0) { cElev[i] = sE[cx] / nl; cMin[i] = mn[cx]; dW[i] = sD[cx] / nl; }
      land[i] = nl > 0 && nl >= nw * 0.5 ? 1 : 0;
      wEl[i] = nw > 0 ? sW[cx] / nw : 0;
      // open water: the surface (a lake's level; 0 for the sea, whose cells hold bathymetry)
      if (!land[i]) { dW[i] = 0; cElev[i] = Math.max(0, wEl[i]); cMin[i] = cElev[i]; }
    }
  }
  let cs = 0; for (let y = 0; y < h; y++) cs += cellSizeM[y]; cs = (cs / h) * f;
  const b = grid.bbox;
  let west = b.west, east = b.east; if (east < west) east += 360;
  return { cw, ch, n, f, csM: cs, lat: (b.south + b.north) / 2, lon: (west + east) / 2, elev: cElev, elevMin: cMin, waterElev: wEl, land, nodata: nd, waterFrac: wf, distW: dW, w, h };
}

/**
 * Describe the region for loadClimate / the built-in model, from the terrain alone:
 * { lat, lon, elevM (median land elevation), distCoastKm (median terrain-aware distance to the
 *   sea, see marineDistance), distWaterKm (median straight distance to any water), seaBearing
 *   (compass bearing from the land's centroid to the sea's centroid, or null), hasSea }.
 * Sea = water cells at or below 1 m; lakes do not count.
 */
export function siteFromGrid(grid) {
  const g = buildClimateGrid(grid, 128);
  const { cw, ch, n } = g;
  let lx = 0, ly = 0, ln = 0, sx = 0, sy = 0, sn = 0;
  const el = [], dw = [];
  const full = grid;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const i = cy * cw + cx;
    if (g.nodata[i]) continue;
    if (g.land[i]) { lx += cx; ly += cy; ln++; el.push(g.elev[i]); dw.push(g.distW[i]); }
    else {
      // sea, not lake: look at the terrain cell in the block's centre
      const fx = Math.min(full.w - 1, cx * g.f + (g.f >> 1)), fy = Math.min(full.h - 1, cy * g.f + (g.f >> 1));
      if (full.elev[fy * full.w + fx] <= 1) { sx += cx; sy += cy; sn++; }
    }
  }
  const med = (a) => { if (!a.length) return 0; a.sort((p, q) => p - q); return a[a.length >> 1]; };
  const hasSea = sn > 0.002 * n;
  // effective distance: the same terrain-aware "marine distance" downscale() uses, so land behind
  // a coastal range counts as further from the sea than its straight-line distance
  let distCoastKm = 600;
  if (hasSea) {
    const md = marineDistance(g, seaMaskOf(g), CLIMATE.marineClimbM), a = [];
    for (let i = 0; i < n; i++) if (g.land[i]) a.push(md[i]);
    distCoastKm = med(a) / 1000;
  }
  let seaBearing = null;
  if (hasSea && ln > 0) {
    const dx = sx / sn - lx / ln, dy = sy / sn - ly / ln; // grid y grows southward
    if (Math.hypot(dx, dy) > 0.02 * Math.max(cw, ch)) seaBearing = (Math.atan2(dx, -dy) / DEG + 360) % 360;
  }
  return { lat: g.lat, lon: g.lon > 180 ? g.lon - 360 : g.lon, elevM: med(el), distCoastKm, distWaterKm: med(dw) / 1000, seaBearing, hasSea, wholeGrid: true };
}

// Sea = mostly-water climate cells at sea level (lakes are not sea).
function seaMaskOf(g) {
  const sea = new Uint8Array(g.n);
  for (let i = 0; i < g.n; i++) if (!g.land[i] && !g.nodata[i] && g.waterFrac[i] > 0.5 && g.waterElev[i] <= 1) sea[i] = 1;
  return sea;
}

// Separable box mean with a radius in cells, over cells where mask is set (others excluded).
function boxMean(src, mask, cw, ch, r) {
  const n = cw * ch;
  const sum = new Float32Array(n), cnt = new Float32Array(n), out = new Float32Array(n);
  for (let y = 0; y < ch; y++) {
    const row = y * cw;
    let s = 0, c = 0;
    for (let x = 0; x < Math.min(cw, r + 1); x++) if (mask[row + x]) { s += src[row + x]; c++; }
    for (let x = 0; x < cw; x++) {
      sum[row + x] = s; cnt[row + x] = c;
      const add = x + r + 1, rem = x - r;
      if (add < cw && mask[row + add]) { s += src[row + add]; c++; }
      if (rem >= 0 && mask[row + rem]) { s -= src[row + rem]; c--; }
    }
  }
  const cs = new Float32Array(cw), cc = new Float32Array(cw);
  for (let y = 0; y < Math.min(ch, r + 1); y++) for (let x = 0; x < cw; x++) { cs[x] += sum[y * cw + x]; cc[x] += cnt[y * cw + x]; }
  for (let y = 0; y < ch; y++) {
    const row = y * cw;
    for (let x = 0; x < cw; x++) out[row + x] = cc[x] > 0 ? cs[x] / cc[x] : src[row + x];
    const add = y + r + 1, rem = y - r;
    if (add < ch) for (let x = 0; x < cw; x++) { cs[x] += sum[add * cw + x]; cc[x] += cnt[add * cw + x]; }
    if (rem >= 0) for (let x = 0; x < cw; x++) { cs[x] -= sum[rem * cw + x]; cc[x] -= cnt[rem * cw + x]; }
  }
  return out;
}

// "Marine distance" (m): travel distance from the sea where every metre climbed costs
// climbM metres. Chamfer sweeps repeated until stable enough. Lakes are not sources.
function marineDistance(g, seaMask, climbM) {
  const { cw, ch, n, elev, csM } = g;
  const d = new Float32Array(n).fill(1e9);
  let any = false;
  for (let i = 0; i < n; i++) if (seaMask[i]) { d[i] = 0; any = true; }
  if (!any) return d;
  const S2 = Math.SQRT2 * csM;
  const relax = (i, j, step) => {
    const up = elev[i] - elev[j];
    const c = d[j] + step + (up > 0 ? up * climbM : 0);
    if (c < d[i]) d[i] = c;
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x; if (d[i] === 0) continue;
      if (x > 0) relax(i, i - 1, csM);
      if (y > 0) { relax(i, i - cw, csM); if (x > 0) relax(i, i - cw - 1, S2); if (x + 1 < cw) relax(i, i - cw + 1, S2); }
    }
    for (let y = ch - 1; y >= 0; y--) for (let x = cw - 1; x >= 0; x--) {
      const i = y * cw + x; if (d[i] === 0) continue;
      if (x + 1 < cw) relax(i, i + 1, csM);
      if (y + 1 < ch) { relax(i, i + cw, csM); if (x + 1 < cw) relax(i, i + cw + 1, S2); if (x > 0) relax(i, i + cw - 1, S2); }
    }
  }
  return d;
}

const MARCH = [1, 2, 3, 4, 6, 8, 11, 15, 20, 27, 36, 48, 64, 85];

// Horizon tangent in `dirs` compass sectors for every cell (Dozier & Frew 1990 idea, sampled).
function horizons(g, dirs, reachM) {
  const { cw, ch, n, elev, csM } = g;
  const out = new Float32Array(dirs * n);
  for (let k = 0; k < dirs; k++) {
    const az = (2 * Math.PI * k) / dirs;             // compass azimuth of the look direction
    const ux = Math.sin(az), uy = -Math.cos(az);     // grid step (y grows southward)
    const o = k * n;
    for (const s of MARCH) {
      const dist = s * csM; if (dist > reachM) break;
      const dx = Math.round(ux * s), dy = Math.round(uy * s);
      if (dx === 0 && dy === 0) continue;
      const inv = 1 / (Math.hypot(dx, dy) * csM);
      const y0 = Math.max(0, -dy), y1 = Math.min(ch, ch - dy), x0 = Math.max(0, -dx), x1 = Math.min(cw, cw - dx);
      for (let y = y0; y < y1; y++) {
        let i = y * cw + x0, j = (y + dy) * cw + x0 + dx;
        for (let x = x0; x < x1; x++, i++, j++) {
          const t = (elev[j] - elev[i]) * inv;
          if (t > out[o + i]) out[o + i] = t;
        }
      }
    }
  }
  return out;
}

// One upwind march for a wind coming FROM compass bearing `from` (deg). Returns
//   shelter: tangent of the largest upwind elevation angle within shelterRadiusM (>= 0)
//   barrier: height (m) of upwind terrain standing above the cell, fading over oroReachM
//   upslope: rise per metre along the wind over the last ~3 km (positive = windward slope)
function windMarch(g, from, P) {
  const { cw, ch, n, elev, csM } = g;
  const shelter = new Float32Array(n), barrier = new Float32Array(n), upslope = new Float32Array(n);
  const ux = Math.sin(from * DEG), uy = -Math.cos(from * DEG); // towards the wind's origin
  const upR = clamp(Math.round(3000 / csM), 1, 12);
  for (const s of MARCH) {
    const dist = s * csM; if (dist > P.oroReachM * 1.5 && s > upR) break;
    const dx = Math.round(ux * s), dy = Math.round(uy * s);
    if (dx === 0 && dy === 0) continue;
    const dd = Math.hypot(dx, dy) * csM, inv = 1 / dd;
    const fade = Math.exp(-dd / P.oroReachM);
    const doShelter = dd <= P.shelterRadiusM;
    const y0 = Math.max(0, -dy), y1 = Math.min(ch, ch - dy), x0 = Math.max(0, -dx), x1 = Math.min(cw, cw - dx);
    for (let y = y0; y < y1; y++) {
      let i = y * cw + x0, j = (y + dy) * cw + x0 + dx;
      for (let x = x0; x < x1; x++, i++, j++) {
        const dz = elev[j] - elev[i];
        if (dz > 0) {
          if (doShelter) { const t = dz * inv; if (t > shelter[i]) shelter[i] = t; }
          const b = dz * fade; if (b > barrier[i]) barrier[i] = b;
        }
      }
    }
  }
  // upslope over ~3 km, and over ~9 km (rain forms upwind of where it falls)
  for (const [s, wgt] of [[upR, 0.6], [upR * 3, 0.4]]) {
    const dx = Math.round(ux * s), dy = Math.round(uy * s);
    if (dx === 0 && dy === 0) continue;
    const inv = wgt / (Math.hypot(dx, dy) * csM);
    const y0 = Math.max(0, -dy), y1 = Math.min(ch, ch - dy), x0 = Math.max(0, -dx), x1 = Math.min(cw, cw - dx);
    for (let y = y0; y < y1; y++) {
      let i = y * cw + x0, j = (y + dy) * cw + x0 + dx;
      for (let x = x0; x < x1; x++, i++, j++) upslope[i] += (elev[i] - elev[j]) * inv;
    }
  }
  return { shelter, barrier, upslope };
}

/**
 * Potential clear-sky sun on every cell for the middle day of a month.
 * Fills ratio[i] = (beam + diffuse on the slope, with terrain shading) / (the same on open flat
 * ground) and lit[i] = share of the day's direct sun (weighted by its strength on flat ground)
 * during which the cell is sunlit: not behind the horizon and not facing away (0..1).
 * Solar geometry as in Duffie & Beckman / Iqbal (1983); beam transmittance tau^airmass with the
 * Kasten & Young (1989) air mass; isotropic diffuse scaled by the sky-view factor.
 */
function monthSun(g, geo, month, lat, P, ratio, lit) {
  const { n } = g;
  const { nx, ny, nz, hor, svf, dirs } = geo;
  const decl = solarDeclination(MID_DOY[month]);
  const phi = lat * DEG;
  const x = -Math.tan(phi) * Math.tan(decl);
  const h0 = Math.acos(clamp(x, -1, 1));           // sunset hour angle
  const steps = P.sunSteps;
  const beam = new Float32Array(n);
  lit.fill(0);
  let flatBeam = 0;
  if (h0 > 1e-4) {
    for (let k = 0; k < steps; k++) {
      const hh = -h0 + ((k + 0.5) * 2 * h0) / steps;
      const up = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hh);
      if (up <= 0.01) continue;
      const east = -Math.cos(decl) * Math.sin(hh);
      const north = Math.cos(phi) * Math.sin(decl) - Math.sin(phi) * Math.cos(decl) * Math.cos(hh);
      const altDeg = Math.asin(up) / DEG;
      const airMass = 1 / (up + 0.50572 * Math.pow(altDeg + 6.07995, -1.6364));
      const I = Math.pow(P.atmTransmittance, airMass);
      flatBeam += I * up;
      const hz = Math.hypot(east, north);
      const tanAlt = up / Math.max(1e-6, hz);
      let az = Math.atan2(east, north); if (az < 0) az += 2 * Math.PI;
      const o = (Math.round((az / (2 * Math.PI)) * dirs) % dirs) * n;
      for (let i = 0; i < n; i++) {
        if (hor[o + i] > tanAlt) continue;
        const c = nx[i] * east + ny[i] * north + nz[i] * up;
        if (c > 0) { beam[i] += I * c; lit[i] += I * up; }
      }
    }
  }
  const diffFlat = (P.diffuseShare / (1 - P.diffuseShare)) * flatBeam;
  const denom = flatBeam + diffFlat;
  for (let i = 0; i < n; i++) {
    ratio[i] = denom > 0 ? (beam[i] + diffFlat * svf[i]) / denom : 1;
    lit[i] = flatBeam > 0 ? lit[i] / flatBeam : 1;
  }
}

// ---------------------------------------------------------------------------------------------
// 3. Downscaling
// ---------------------------------------------------------------------------------------------

const ALL_EFFECTS = { lapse: true, maritime: true, insolation: true, pooling: true, wind: true, orographic: true, fog: true, humidity: true };

/**
 * Regional normals -> per-cell monthly fields on the climate grid.
 *   downscale(grid, normals, { maxDim, effects: {lapse, maritime, insolation, pooling, wind,
 *                               orographic, fog, humidity}, params })
 * Each effect is applied as a DIFFERENCE from the reference area (the cells within
 * normals.footprintKm of the normals' point, at normals.elevM when given), so the regional
 * values are reproduced there and the terrain only redistributes around them.
 * Returns {
 *   cg (the climate grid), months: 12, normals, effects, timings,
 *   tmean, tmax, tmin (deg C), precip (mm/month), rh (%), wind (m/s), sun (fraction of possible
 *   sunshine reaching the cell), sunRatio (clear-day insolation relative to open flat ground),
 *   each a Float32Array(12 * cg.n), month-major: field[m * cg.n + cy * cg.cw + cx];
 *   static per-cell diagnostics (Float32Array(cg.n)): marine (0..1 sea influence), pool (0..1
 *   cold-air pooling), tpi (m above the neighbourhood mean), fogBelt (0..1), aspect/slope are in cg.
 * }
 * Water and nodata cells carry the values of open flat ground at sea/lake level.
 */
export function downscale(grid, normals, opts = {}) {
  const P = { ...CLIMATE, ...(opts.params || {}) };
  const fx = { ...ALL_EFFECTS, ...(opts.effects || {}) };
  const T = {}; let t0 = now(); const tStart = t0;
  const N = completeNormals(normals, opts.site || normals.site || {});
  const g = buildClimateGrid(grid, opts.maxDim || P.maxDim);
  const { cw, ch, n, elev, land, csM } = g;
  const lat = g.lat, north = lat >= 0, absLat = Math.abs(lat);
  T.grid = now() - t0; t0 = now();

  // ---- geometry: surface normals (east, north, up), slope, aspect
  const nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n).fill(1);
  const slope = new Float32Array(n);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x;
    if (!land[i]) continue;
    const xl = x > 0 ? i - 1 : i, xr = x + 1 < cw ? i + 1 : i, yu = y > 0 ? i - cw : i, yd = y + 1 < ch ? i + cw : i;
    const dzdx = (elev[xr] - elev[xl]) / (Math.max(1, xr - xl) * csM);          // eastward
    const dzdn = (elev[yu] - elev[yd]) / (Math.max(1, (yd - yu) / cw) * csM);   // northward
    const inv = 1 / Math.sqrt(1 + dzdx * dzdx + dzdn * dzdn);
    nx[i] = -dzdx * inv; ny[i] = -dzdn * inv; nz[i] = inv;
    slope[i] = Math.hypot(dzdx, dzdn);
  }
  g.slope = slope; g.nx = nx; g.ny = ny; g.nz = nz;

  // ---- sea mask (sea level water), marine influence, fog belt
  const sea = seaMaskOf(g);
  let seaCells = 0;
  for (let i = 0; i < n; i++) seaCells += sea[i];
  const hasSea = seaCells > 0;
  const marine = new Float32Array(n), fogBelt = new Float32Array(n);
  if (hasSea && (fx.maritime || fx.fog)) {
    const md = marineDistance(g, sea, P.marineClimbM);
    for (let i = 0; i < n; i++) {
      marine[i] = Math.exp(-md[i] / P.marineScaleM);
      // fog and stratus sit under the inversion: full below ~0.6 of its top, gone above it
      const under = clamp01((P.fogTopM - elev[i]) / (0.4 * P.fogTopM));
      fogBelt[i] = Math.exp(-md[i] / P.fogScaleM) * under;
    }
  }
  T.marine = now() - t0; t0 = now();

  // ---- topographic position (m above the neighbourhood mean) and cold-air pooling potential
  const rPool = Math.max(1, Math.round(P.poolRadiusM / csM));
  const allMask = new Uint8Array(n).fill(1);
  const meanE = boxMean(elev, allMask, cw, ch, rPool);
  const tpi = new Float32Array(n), pool = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue;
    const t = elev[i] - meanE[i];
    tpi[i] = t;
    // below the neighbourhood and not steep = air drains in and stays; above = thermal belt
    const flat = 1 - clamp01(slope[i] / 0.25);
    pool[i] = t < 0 ? clamp01(-t / P.poolDepthM) * (0.35 + 0.65 * flat) : -clamp01(t / (2 * P.poolDepthM));
  }
  T.position = now() - t0; t0 = now();

  // ---- horizons and sky view
  let hor = null, svf = null;
  const dirs = P.horizonDirs;
  if (fx.insolation) {
    hor = horizons(g, dirs, 20000);
    svf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = 0; k < dirs; k++) { const t = hor[k * n + i]; s += 1 / (1 + t * t); } // cos^2 of the horizon angle
      svf[i] = (s / dirs) * (0.5 + 0.5 * nz[i]);
    }
  }
  T.horizon = now() - t0; t0 = now();

  // ---- reference area: what the regional normals stand for
  const anchorKm = P.anchorKm ?? N.footprintKm ?? 25;
  const ref = referenceCells(grid, g, N, anchorKm);
  const refMean = (a, off = 0) => { let s = 0; for (let k = 0; k < ref.length; k++) s += a[off + ref[k]]; return s / ref.length; };
  const zRef = Number.isFinite(N.elevM) ? N.elevM : refMean(elev);
  const marineRef = refMean(marine), fogRef = refMean(fogBelt), poolRef = refMean(pool);

  // ---- per-sector wind march cache
  const marchCache = new Map();
  const march = (from) => {
    const k = ((Math.round(from / 22.5) % 16) + 16) % 16;
    if (!marchCache.has(k)) marchCache.set(k, windMarch(g, k * 22.5, P));
    return marchCache.get(k);
  };
  let dwNear = null;
  if (fx.humidity) { dwNear = new Float32Array(n); for (let i = 0; i < n; i++) dwNear[i] = land[i] ? Math.exp(-g.distW[i] / P.dewWaterScaleM) : 1; }
  const dwRef = dwNear ? refMean(dwNear) : 0;

  const mk = () => new Float32Array(12 * n);
  const tmean = mk(), tmax = mk(), tmin = mk(), precip = mk(), rh = mk(), wind = mk(), sun = mk(), sunRatio = mk();
  const ratio = new Float32Array(n), lit = new Float32Array(n), ones = new Float32Array(n).fill(1);
  let tSun = 0, tWind = 0, tAsm = 0;

  for (let m = 0; m < 12; m++) {
    const o = m * n;
    const warm = 0.5 + 0.5 * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12); // 1 midsummer .. 0 midwinter
    let t1 = now();
    if (fx.insolation) monthSun(g, { nx, ny, nz, hor, svf, dirs }, m, lat, P, ratio, lit); else { ratio.fill(1); lit.fill(1); }
    const ratioRef = refMean(ratio), litRef = refMean(lit);
    tSun += now() - t1; t1 = now();
    const W = fx.wind || fx.orographic ? march(N.windDir[m]) : null;
    tWind += now() - t1; t1 = now();

    // -- temperature background: undo the reference area's own marine influence
    const sst = N.sst[m];
    const kx = fx.maritime ? P.seaBreezeMaxCool + (P.seaBreezeMaxWarm - P.seaBreezeMaxCool) * warm : 0;
    const kn = fx.maritime ? P.seaNight : 0;
    const bgMax = (N.tmax[m] - kx * marineRef * sst) / (1 - kx * marineRef);
    const bgMin = (N.tmin[m] - kn * marineRef * sst) / (1 - kn * marineRef);
    const meanOffset = N.tmean[m] - 0.5 * (N.tmax[m] + N.tmin[m]);
    const lapseMean = fx.lapse ? P.lapseMeanWinter + (P.lapseMeanSummer - P.lapseMeanWinter) * warm : 0;
    const lapseMax = fx.lapse ? lapseMean + P.lapseMaxExtra : 0, lapseMin = fx.lapse ? Math.max(0, lapseMean - P.lapseMinLess) : 0;
    const sunReg = N.sun[m], ml = fx.fog ? N.marineLayer[m] : 0;
    // nights pool cold air when the sky is clear and the air is still
    const nightCalm = fx.pooling ? clamp01(0.35 + 0.65 * sunReg) * Math.exp(-N.wind[m] / 6) : 0;
    const sunK = fx.insolation ? P.sunTempK * (0.3 + 0.7 * sunReg) : 0;
    // wind and rain factors (computed once per wind sector), normalised to the reference area
    if (W && !W.windF) {
      const windF = (W.windF = new Float32Array(n)), rainF = (W.rainF = new Float32Array(n));
      const tanFull = Math.tan(P.shelterFullDeg * DEG);
      for (let i = 0; i < n; i++) {
        let wf = 1, rf = 1;
        if (fx.wind) {
          const sh = clamp01(W.shelter[i] / tanFull), ex = clamp(tpi[i] / P.exposeFullM, -1, 1);
          wf = (1 - 0.5 * sh) * (1 + 0.5 * ex) * (land[i] ? 1 : 1.25);
        }
        if (fx.orographic) {
          const up = clamp(W.upslope[i] * P.oroUpslopeGain, -0.4, 1.5);
          rf = (1 + up) * Math.exp(-W.barrier[i] / P.oroShadowM) * (1 + P.precipPerKm * clamp((elev[i] - zRef) / 1000, -1, 2.5));
        }
        windF[i] = wf; rainF[i] = rf;
      }
      W.windRefF = refMean(windF) || 1; W.rainRefF = refMean(rainF) || 1;
    }
    const windF = W ? W.windF : ones, rainF = W ? W.rainF : ones;
    const windRefF = W ? W.windRefF : 1, rainRefF = W ? W.rainRefF : 1;
    const seaWind = fx.maritime ? P.seaBreezeWind * (0.4 + 0.6 * warm) : 0;
    const tdRef = dewPoint(N.tmean[m], N.rh[m]);

    for (let i = 0; i < n; i++) {
      const dz = (elev[i] - zRef) / 1000;
      const mar = marine[i];
      const fog = ml * fogBelt[i], fogR = ml * fogRef;
      // sunshine: regional fraction, cut under the marine layer, scaled by terrain shading of the beam
      let s = sunReg * (1 - P.fogSunCut * fog) / (1 - P.fogSunCut * fogR);
      s *= clamp(lit[i] / (litRef || 1), 0, 1.5);           // share of the clear day's direct sun that reaches the cell
      s = clamp(s, 0.02, 0.98);
      let tx = bgMax + kx * mar * (sst - bgMax) - lapseMax * dz + sunK * (ratio[i] - ratioRef) - P.fogCoolK * (fog - fogR);
      let tn = bgMin + kn * mar * (sst - bgMin) - lapseMin * dz - P.poolMaxK * nightCalm * (1 - mar) * (pool[i] > 0 ? pool[i] : pool[i] * (P.thermalBeltK / P.poolMaxK))
        + P.poolMaxK * nightCalm * (1 - marineRef) * (poolRef > 0 ? poolRef : poolRef * (P.thermalBeltK / P.poolMaxK));
      if (tn > tx - 1) { const mid = 0.5 * (tn + tx); tn = mid - 0.5; tx = mid + 0.5; }
      const tm = 0.5 * (tx + tn) + meanOffset;
      tmax[o + i] = tx; tmin[o + i] = tn; tmean[o + i] = tm;
      sun[o + i] = s; sunRatio[o + i] = ratio[i];
      wind[o + i] = clamp(N.wind[m] * clamp(windF[i] / windRefF, 0.4, 2) + seaWind * (mar - marineRef), 0.3, 25);
      precip[o + i] = N.precip[m] * clamp(rainF[i] / rainRefF, 0.2, 4);
      // humidity: carry the dew point, not the percentage
      let td = tdRef;
      if (fx.humidity) td += -P.dewLapse * dz + P.dewNearWaterK * (dwNear[i] - dwRef) + 1.5 * (fog - fogR);
      // RH = es(td) / es(tm), one exponential
      const r = td >= tm ? 100 : 100 * Math.exp((17.625 * td) / (243.04 + td) - (17.625 * tm) / (243.04 + tm));
      rh[o + i] = r < 3 ? 3 : r;
    }
    tAsm += now() - t1;
  }
  T.sun = tSun; T.wind = tWind; T.assemble = tAsm; T.total = now() - tStart;
  return { cg: g, months: 12, normals: N, effects: fx, params: P, timings: T, zRef, hasSea,
    tmean, tmax, tmin, precip, rh, wind, sun, sunRatio, marine, pool, tpi, fogBelt };
}

// Climate-grid cells the regional normals stand for: land within anchorKm of the normals' point;
// all land when the point is off the grid or the disc holds none.
function referenceCells(grid, g, N, anchorKm) {
  const { cw, ch, n, land, csM } = g;
  const b = grid.bbox;
  let west = b.west, east = b.east; if (east < west) east += 360;
  let lon = N.lon; if (lon < west) lon += 360;
  const out = [];
  if (Number.isFinite(lon) && Number.isFinite(N.lat) && lon >= west && lon <= east && N.lat >= b.south && N.lat <= b.north) {
    const cx = ((lon - west) / (east - west)) * cw;
    // Mercator rows: interpolate in Mercator y
    const my = (la) => Math.log(Math.tan(Math.PI / 4 + (la * DEG) / 2));
    const cy = ((my(b.north) - my(N.lat)) / (my(b.north) - my(b.south))) * ch;
    const r = Math.max(1.5, (anchorKm * 1000) / csM);
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(cw - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(ch - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
      const i = y * cw + x; if (land[i]) out.push(i);
    }
  }
  if (!out.length) for (let i = 0; i < n; i++) if (land[i]) out.push(i);
  if (!out.length) out.push(0);
  return out;
}

// ---------------------------------------------------------------------------------------------
// 4. Comfort
// ---------------------------------------------------------------------------------------------

/**
 * Comfort outputs per climate-grid cell.
 * THE INDEX. A day is "comfortable" when its daytime-high apparent temperature (Steadman's shade
 * apparent temperature, from the day's maximum, the vapour pressure and the 10 m wind) is between
 * 15 and 30 C and rain does not spoil it. The band reproduces the corners of Brettschneider's
 * "nice day" (high 65-85 F with dew point <= 65 F) at a 3 m/s breeze. Days are counted from
 * monthly normals by treating the daily high as normally distributed about the monthly mean
 * high (dailySigma). Hot-stress day: apparent high >= 32 C (UTCI "strong heat stress", NWS
 * "extreme caution"). Cold-stress day: apparent high < 0 C (UTCI "moderate cold stress" or worse).
 * Returns {
 *   cg, fields,
 *   comfortableDays, hotDays, coldDays, sunnyDays, rainyDays, extremeHeatDays, climateScore:
 *     Float32Array(cg.n) (days per year; score 0..1; 0 on nodata),
 *   comfortableByMonth: Float32Array(12 * cg.n) (days in each month),
 *   stats: { land cells, min / mean / max of comfortableDays and climateScore over land },
 * }
 */
export function comfort(fields, opts = {}) {
  const P = { ...fields.params, ...(opts.params || {}) };
  const t0 = now();
  const g = fields.cg, n = g.n;
  const absLat = Math.abs(g.lat), north = g.lat >= 0;
  const comf = new Float32Array(n), hot = new Float32Array(n), cold = new Float32Array(n), sunny = new Float32Array(n);
  const rainy = new Float32Array(n), xheat = new Float32Array(n), score = new Float32Array(n), byMonth = new Float32Array(12 * n);
  const N = fields.normals;
  const sigLat = 0.04 * Math.max(0, absLat - 20);
  for (let m = 0; m < 12; m++) {
    const o = m * n, days = MONTH_DAYS[m];
    const coolSeason = 0.5 - 0.5 * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12);
    // measured wet days at the reference, scaled by each cell's rain
    const refWet = N.wetDays ? N.wetDays[m] / days : null, refWetModel = wetDayFraction(N.precip[m], P.wetDayHalfMm);
    const wetScale = refWet != null && refWetModel > 0 ? refWet / refWetModel : 1;
    const sigSeason = sigLat * (1 + 0.6 * coolSeason);
    for (let i = 0; i < n; i++) {
      const tx = fields.tmax[o + i], tm = fields.tmean[o + i];
      const e = (fields.rh[o + i] / 100) * satVapourPressure(tm);   // tm <= tx, so e never exceeds saturation at tx
      const at = tx + 0.33 * e - 0.7 * fields.wind[o + i] - 4.0;
      const sigma = 0.8 + 0.18 * Math.max(0, tx - fields.tmin[o + i]) + sigSeason;
      const inv = 1 / sigma;
      const band = cdfFast((P.comfortHi - at) * inv) - cdfFast((P.comfortLo - at) * inv);
      const pr = fields.precip[o + i];
      const wet = Math.min(0.97, (pr / (pr + P.wetDayHalfMm)) * wetScale);
      const c = band * (1 - P.rainSpoils * wet) * days;
      byMonth[o + i] = c; comf[i] += c;
      hot[i] += (1 - cdfFast((P.hotStress - at) * inv)) * days;
      cold[i] += cdfFast((P.coldStress - at) * inv) * days;
      xheat[i] += (1 - cdfFast((P.extremeHeat - tx) * inv)) * days;
      rainy[i] += wet * days;
      sunny[i] += fields.sun[o + i] * days;
    }
  }
  let mn = Infinity, mx = -Infinity, sum = 0, smn = Infinity, smx = -Infinity, ssum = 0, nl = 0;
  for (let i = 0; i < n; i++) {
    if (g.nodata[i]) { comf[i] = 0; continue; }
    const s = scoreFromDays(comf[i], hot[i], cold[i], sunny[i]);
    score[i] = s;
    if (!g.land[i]) continue;
    nl++; sum += comf[i]; ssum += s;
    if (comf[i] < mn) mn = comf[i]; if (comf[i] > mx) mx = comf[i];
    if (s < smn) smn = s; if (s > smx) smx = s;
  }
  return {
    cg: g, fields, comfortableDays: comf, comfortableByMonth: byMonth, hotDays: hot, coldDays: cold, sunnyDays: sunny,
    rainyDays: rainy, extremeHeatDays: xheat, climateScore: score,
    stats: { landCells: nl, comfortableDays: { min: nl ? mn : 0, mean: nl ? sum / nl : 0, max: nl ? mx : 0 }, climateScore: { min: nl ? smn : 0, mean: nl ? ssum / nl : 0, max: nl ? smx : 0 } },
    ms: now() - t0,
  };
}

// ---------------------------------------------------------------------------------------------
// 5. Back to the terrain grid: desirability, data layers, HUD readout
// ---------------------------------------------------------------------------------------------

/**
 * Bilinear upsample of a climate-grid array to the terrain grid. `month` selects one month of a
 * 12-month field. Returns Float32Array(grid.w * grid.h).
 */
export function upsample(grid, cg, arr, month = 0, out = null) {
  const { w, h } = grid, { cw, ch, f, n } = cg;
  const o = arr.length === 12 * n ? month * n : 0;
  out = out || new Float32Array(w * h);
  const x0 = new Int32Array(w), fxw = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const u = clamp((x + 0.5) / f - 0.5, 0, cw - 1), i0 = Math.min(cw - 2 < 0 ? 0 : cw - 2, Math.floor(u));
    x0[x] = i0; fxw[x] = cw > 1 ? u - i0 : 0;
  }
  for (let y = 0; y < h; y++) {
    const v = clamp((y + 0.5) / f - 0.5, 0, ch - 1), j0 = Math.min(ch - 2 < 0 ? 0 : ch - 2, Math.floor(v)), fy = ch > 1 ? v - j0 : 0;
    const r0 = o + j0 * cw, r1 = o + Math.min(ch - 1, j0 + 1) * cw, row = y * w;
    for (let x = 0; x < w; x++) {
      const i0 = x0[x], i1 = i0 + 1 < cw ? i0 + 1 : i0, a = fxw[x];
      const top = arr[r0 + i0] + (arr[r0 + i1] - arr[r0 + i0]) * a;
      const bot = arr[r1 + i0] + (arr[r1 + i1] - arr[r1 + i0]) * a;
      out[row + x] = top + (bot - top) * fy;
    }
  }
  return out;
}

/**
 * The growth engine's climate term: Float32Array(w*h) in 0..1, 0 on water and nodata.
 *   mode 'blend' (default): half the absolute climateScore, half its rank within this map's land
 *     (5th..95th percentile stretched to 0..1), so the city still prefers the best microclimates
 *     where the whole region is uniformly good or uniformly poor.
 *   mode 'absolute': the climateScore itself.   mode 'relative': the stretched score only.
 */
export function climateDesirability(grid, comfortOut, { mode = 'blend' } = {}) {
  const g = comfortOut.cg, s = comfortOut.climateScore;
  let src = s;
  if (mode !== 'absolute') {
    let nv = 0;
    const buf = new Float32Array(g.n);
    for (let i = 0; i < g.n; i++) if (g.land[i]) buf[nv++] = s[i];
    const vals = buf.subarray(0, nv).sort();
    const lo = vals.length ? vals[Math.floor(0.05 * (vals.length - 1))] : 0, hi = vals.length ? vals[Math.floor(0.95 * (vals.length - 1))] : 1;
    const span = Math.max(1e-4, hi - lo), kAbs = mode === 'relative' ? 0 : 0.5;
    // where the map's climate is essentially uniform there is nothing to rank
    const kRel = (1 - kAbs) * clamp01(span / 0.02);
    src = new Float32Array(g.n);
    for (let i = 0; i < g.n; i++) src[i] = (kAbs + (1 - kAbs - kRel)) * s[i] + kRel * clamp01((s[i] - lo) / span);
  }
  const out = upsample(grid, g, src);
  const { water, nodata } = grid;
  for (let i = 0; i < out.length; i++) { if (water[i] || (nodata && nodata[i])) out[i] = 0; else { const v = out[i]; out[i] = v < 0 ? 0 : v > 1 ? 1 : v; } }
  return out;
}

function bilinear(cg, arr, off, gx, gy) {
  const { cw, ch, f } = cg;
  const u = clamp(gx / f - 0.5, 0, cw - 1), v = clamp(gy / f - 0.5, 0, ch - 1);
  const i0 = Math.floor(u), j0 = Math.floor(v), i1 = Math.min(cw - 1, i0 + 1), j1 = Math.min(ch - 1, j0 + 1);
  const a = u - i0, b = v - j0;
  const p = (i, j) => arr[off + j * cw + i];
  return (p(i0, j0) * (1 - a) + p(i1, j0) * a) * (1 - b) + (p(i0, j1) * (1 - a) + p(i1, j1) * a) * b;
}

/**
 * HUD readout at terrain-grid coordinates (float gx, gy as from lonLatToGrid).
 * Returns { tmax[12], tmin[12], tmean[12], precip[12], rh[12], wind[12], sun[12],
 *   comfortableByMonth[12], comfortableDays, hotDays, coldDays, sunnyDays, rainyDays,
 *   extremeHeatDays, climateScore, reason, source }.
 */
export function sampleClimate(fields, comfortOut, gx, gy) {
  const g = fields.cg, n = g.n;
  const series = (arr) => { const a = []; for (let m = 0; m < 12; m++) a.push(bilinear(g, arr, m * n, gx, gy)); return a; };
  const one = (arr) => bilinear(g, arr, 0, gx, gy);
  const cx = clamp(Math.floor(gx / g.f), 0, g.cw - 1), cy = clamp(Math.floor(gy / g.f), 0, g.ch - 1);
  const r = {
    tmax: series(fields.tmax), tmin: series(fields.tmin), tmean: series(fields.tmean), precip: series(fields.precip),
    rh: series(fields.rh), wind: series(fields.wind), sun: series(fields.sun),
    comfortableByMonth: series(comfortOut.comfortableByMonth),
    comfortableDays: one(comfortOut.comfortableDays), hotDays: one(comfortOut.hotDays), coldDays: one(comfortOut.coldDays),
    sunnyDays: one(comfortOut.sunnyDays), rainyDays: one(comfortOut.rainyDays), extremeHeatDays: one(comfortOut.extremeHeatDays),
    climateScore: one(comfortOut.climateScore), source: fields.normals.source, provider: fields.normals.provider,
  };
  r.reason = describeCell(fields, comfortOut, cy * g.cw + cx);
  return r;
}

/** Short plain-language reason for a climate-grid cell: "mild sea breeze, 290 comfortable days, morning fog in summer". */
export function describeCell(fields, out, i) {
  const g = fields.cg, n = g.n, N = fields.normals, north = g.lat >= 0;
  if (g.nodata[i]) return 'no data';
  const parts = [];
  const sm = north ? 6 : 0, wm = north ? 0 : 6;   // July / January as summer and winter (swapped in the south)
  const comf = out.comfortableDays[i], hot = out.hotDays[i], cold = out.coldDays[i];
  const txS = fields.tmax[sm * n + i], tnW = fields.tmin[wm * n + i];
  let fogMonths = 0; for (let m = 0; m < 12; m++) if (N.marineLayer[m] * fields.fogBelt[i] > 0.3) fogMonths++;
  if (fields.marine[i] > 0.6) parts.push(txS < 27 ? 'mild sea breeze' : 'warm coast with a sea breeze');
  else if (fields.marine[i] > 0.25) parts.push('some sea influence');
  parts.push(`${Math.round(comf)} comfortable days`);
  if (fogMonths >= 2) parts.push('morning fog in summer');
  else if (fields.marine[i] > 0.4 && Math.max(...N.marineLayer) > 0.3 && fields.fogBelt[i] < 0.15) parts.push('above the summer fog');
  if (hot >= 60) parts.push(`long hot season (${Math.round(hot)} heat-stress days)`);
  else if (hot >= 15) parts.push(`${Math.round(hot)} heat-stress days`);
  if (cold >= 60) parts.push(`hard winters (${Math.round(cold)} days below freezing by feel)`);
  else if (cold >= 15) parts.push(`${Math.round(cold)} bitter days`);
  if (fields.pool[i] > 0.5 && tnW < 3) parts.push('frosty valley floor at night');
  else if (fields.pool[i] < -0.4) parts.push('mild nights on the slope');
  let ratioW = fields.sunRatio[wm * n + i];
  if (ratioW > 1.25) parts.push('sunny winter slope'); else if (ratioW < 0.7) parts.push('shaded in winter');
  let wAnn = 0, pAnn = 0; for (let m = 0; m < 12; m++) { wAnn += fields.wind[m * n + i] / 12; pAnn += fields.precip[m * n + i]; }
  let pReg = 0, wReg = 0; for (let m = 0; m < 12; m++) { pReg += N.precip[m]; wReg += N.wind[m] / 12; }
  if (wAnn > 1.35 * wReg && wAnn > 4.5) parts.push(fields.tpi[i] > 40 ? 'windy ridge' : 'breezy'); else if (wAnn < 0.7 * wReg) parts.push('sheltered from the wind');
  if (pAnn > 1.5 * pReg && pAnn > 600) parts.push('wet windward side'); else if (pAnn < 0.6 * pReg) parts.push('dry lee side');
  if (out.sunnyDays[i] > 280) parts.push('very sunny'); else if (out.sunnyDays[i] < 150) parts.push('often grey');
  return parts.slice(0, 5).join(', ');
}

// ---------------------------------------------------------------------------------------------
// 6. Hazard flags (coarse, optional)
// ---------------------------------------------------------------------------------------------

/**
 * COARSE screening flags on the climate grid, not hazard maps. See docs/research/climate.md for
 * what a real layer would need.
 *   floodBand: Uint8Array, 0 none, 1 land whose lowest ground is under 5 m and within 10 km of
 *              the sea, 2 the same under 2 m. (Elevation only: no tides, surge, defences, rivers.)
 *   wildfire:  Float32Array 0..1 proxy: a long warm dry season x enough rain to grow fuel x slope
 *              x wind (fire runs faster upslope and downwind; Rothermel 1972).
 *   extremeHeatDays: Float32Array, days a year with a maximum of 35 C or more (from comfort()).
 */
export function hazards(fields, comfortOut) {
  const g = fields.cg, n = g.n;
  const floodBand = new Uint8Array(n), wildfire = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!g.land[i]) continue;
    if (fields.hasSea && g.distW[i] < 10000) { if (g.elevMin[i] < 2) floodBand[i] = 2; else if (g.elevMin[i] < 5) floodBand[i] = 1; }
    let dryWarm = 0, pAnn = 0, windDry = 0;
    for (let m = 0; m < 12; m++) {
      const p = fields.precip[m * n + i]; pAnn += p;
      const d = clamp01((30 - p) / 30) * clamp01((fields.tmax[m * n + i] - 18) / 10);
      dryWarm += d; windDry += d * fields.wind[m * n + i];
    }
    const season = clamp01(dryWarm / 4);                       // four dry warm months = full
    const fuel = clamp01((pAnn - 150) / 250);                  // deserts have little to burn
    const steep = 0.5 + 0.5 * clamp01(g.slope[i] / 0.3);
    const windy = 0.6 + 0.4 * clamp01((dryWarm > 0 ? windDry / dryWarm : 0) / 6);
    wildfire[i] = season * fuel * steep * windy;
  }
  return { cg: g, floodBand, wildfire, extremeHeatDays: comfortOut.extremeHeatDays, coarse: true };
}
