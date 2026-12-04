// Built-in climate model: monthly normals from latitude, elevation, distance to the sea and which
// side of the land the sea is on. No network, no shipped raster. It is a physically reasoned
// ESTIMATE (zonal energy balance + continentality + wind belts), good for plausible gradients and
// for the right broad climate type; it is not data. tests/climate.test.mjs prints its error against
// the station normals in src/data/climate-fixtures.js, and docs/research/climate.md reports it.
//
// Pure data and pure functions: safe in the page, a Worker and Node.

export const MONTH_DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Annual mean air temperature over LAND reduced to sea level, by |latitude| every 10 degrees (deg C).
// assumption: read off the familiar zonal-mean surface temperature curve, raised ~1.5 C in the
// subtropics and mid-latitudes because land stations at sea level run warmer than the all-surface
// zonal mean. Tuned by eye, not fitted to the fixtures.
const T_SEA_LEVEL = [27, 27, 25.5, 21.5, 15.5, 9.5, 2, -8, -17, -22];
// Annual precipitation over land by |latitude| every 10 degrees (mm): wet equator, dry
// subtropical highs near 30, mid-latitude storm tracks, dry poles (Hadley/Ferrel cell picture).
const P_ZONAL = [2000, 1500, 800, 550, 750, 800, 550, 300, 200, 150];

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function lerpTable(tab, absLat) {
  const t = clamp(absLat, 0, 89.999) / 10;
  const i = Math.floor(t);
  return tab[i] + (tab[i + 1] - tab[i]) * (t - i);
}
/** Sea-level annual mean land temperature for a latitude (deg C). Model assumption. */
export function seaLevelTempZonal(lat) { return lerpTable(T_SEA_LEVEL, Math.abs(lat)); }

/** Prevailing surface wind by latitude belt: direction the wind comes FROM, degrees clockwise from north. */
export function prevailingWindFrom(lat) {
  const a = Math.abs(lat), north = lat >= 0;
  if (a < 30) return north ? 60 : 120;   // trade winds
  if (a < 60) return north ? 250 : 290;  // westerlies
  return north ? 70 : 110;               // polar easterlies
}

const angDiff = (a, b) => { let d = ((a - b) % 360 + 540) % 360 - 180; return d; };
const cosd = (d) => Math.cos((d * Math.PI) / 180);

/**
 * Monthly normals from a site description.
 * site: { lat, lon, elevM = 0, distCoastKm = 80, seaBearing = null, coolCurrent = null }
 *   seaBearing: compass bearing from the site towards the nearest sea (deg), or null if unknown/inland.
 *   coolCurrent: true/false to force, null to infer (subtropical coast with the sea to the west).
 * Returns the same shape loadClimate() returns from an API (see src/climate.js "Normals").
 */
export function modelNormals(site = {}) {
  const lat = +site.lat || 0, lon = +site.lon || 0;
  const elevM = Number.isFinite(site.elevM) ? Math.max(0, site.elevM) : 0;
  const d = Number.isFinite(site.distCoastKm) ? Math.max(0, site.distCoastKm) : 80;
  const sb = Number.isFinite(site.seaBearing) ? site.seaBearing : null;
  const a = Math.abs(lat), north = lat >= 0;
  const windFrom = prevailingWindFrom(lat);

  // which side the sea is on, and whether the prevailing wind blows off it
  const westness = sb == null ? 0 : Math.max(0, cosd(angDiff(sb, 270)));
  const eastness = sb == null ? 0 : Math.max(0, cosd(angDiff(sb, 90)));
  const onshore = sb == null ? 0.5 : 0.5 + 0.5 * cosd(angDiff(sb, windFrom));
  // continentality 0 (open coast, onshore wind) .. 1 (deep interior). e-fold 120 km; a lee coast
  // keeps half of the interior's character because its air arrives from the land.
  const marine = Math.exp(-d / 120) * (0.5 + 0.5 * onshore);
  const c = 1 - marine;

  // eastern-boundary (cool) current: subtropical coast, sea to the west (California, Humboldt,
  // Benguela, Canary). Fades out by 20 and 44 degrees.
  const band = clamp01((a - 18) / 6) * clamp01((44 - a) / 6);
  const coolCoast = site.coolCurrent == null ? band * westness : (site.coolCurrent ? 1 : 0); // at the shore
  const cool = coolCoast * Math.exp(-d / 60);                                              // felt at the site
  // warm, humid east side of the subtropics (Gulf Stream / Kuroshio side)
  const humidEast = clamp01((a - 12) / 6) * clamp01((38 - a) / 6) * eastness * Math.exp(-d / 400);

  // ---- precipitation, annual
  let P = lerpTable(P_ZONAL, a);
  P *= 1 - 0.5 * c * clamp01((a - 12) / 10);                                 // interiors are drier
  P *= 1 - 0.6 * clamp01((a - 13) / 5) * clamp01((37 - a) / 5) * westness * Math.exp(-d / 300); // dry west sides under the subtropical high
  P *= 1 + 0.8 * clamp01((a - 38) / 6) * clamp01((62 - a) / 6) * westness * (1 - c); // wet windward mid-latitude west coasts
  P *= 1 + 1.2 * humidEast;
  const arid = clamp01(1 - P / 900);

  // ---- temperature
  // Dry subtropical interiors run hot (clear skies, subsidence); plateaus are warmer than a
  // free-air lapse suggests (Massenerhebung), so the model uses 4.5 K/km inland, 6 K/km on coasts.
  let Tann = seaLevelTempZonal(lat);
  Tann += 9 * arid * c * clamp01((a - 15) / 8) * clamp01((42 - a) / 8);
  Tann -= 2.5 * cool;
  Tann += 1.5 * humidEast;
  const lapse = 6 - 1.5 * c;
  Tann -= (lapse * elevM) / 1000;
  // half-range of the annual cycle of monthly means
  // (the southern hemisphere's small land masses never build a full continental cycle)
  const ampMar = 0.5 + 0.1 * a, ampCont = 0.31 * a * (north ? 1 : 0.6);
  const amp = ampMar + (ampCont - ampMar) * c;
  // warmest month: mid-July inland, about three weeks later by the sea (ocean heat storage)
  const peak = (north ? 6.45 : 0.45) + 0.8 * (1 - c);
  // diurnal range: dry, continental and high places swing most
  const dtrBase = 5.5 + 9 * (0.3 + 0.7 * arid) * (0.25 + 0.75 * c) + 1.5 * (elevM / 1000);

  // ---- precipitation seasonality: q > 0 winter-wet, q < 0 summer-wet
  const med = clamp01((a - 26) / 6) * clamp01((46 - a) / 6) * Math.max(westness, 0.35 * (1 - c)) ;
  const summerWet = Math.max(clamp01((30 - a) / 10) * clamp01((a - 4) / 6), 0.6 * c * clamp01((a - 25) / 10), humidEast);
  const stormTrack = 0.35 * clamp01((a - 38) / 8) * (1 - c);
  const q = clamp(0.95 * med + stormTrack - 0.75 * summerWet * (1 - med), -0.9, 0.95);

  const tmean = [], tmax = [], tmin = [], precip = [], rh = [], wind = [], windDir = [], sun = [], cloud = [], sst = [], marineLayer = [], wetDays = [];
  let wsum = 0;
  const wts = [];
  for (let m = 0; m < 12; m++) {
    const warm = Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12); // +1 midsummer, -1 midwinter
    const wgt = Math.max(0.03, 1 - q * warm);
    wts.push(wgt * MONTH_DAYS[m]); wsum += wgt * MONTH_DAYS[m];
  }
  for (let m = 0; m < 12; m++) {
    const season = Math.cos((2 * Math.PI * (m - peak)) / 12);
    const warm = 0.5 + 0.5 * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12); // 1 midsummer .. 0 midwinter
    const Pm = (P * wts[m]) / wsum;
    const T = Tann + amp * season;
    // fraction of possible sunshine: rain months are cloudy; cold-season rain is stratiform and
    // greyer than warm-season showers; high latitudes are greyer in winter
    const greyPerRain = 0.7 - 0.35 * clamp01((T - 12) / 12);
    const mlCoast = coolCoast * clamp01(warm * 1.6 - 0.3);  // summer marine layer at the shore (downscale() places it)
    const ml = cool * clamp01(warm * 1.6 - 0.3);            // ... and what the site itself feels of it
    let s = 0.82 - greyPerRain * (Pm / (Pm + 90)) - 0.15 * clamp01((a - 40) / 20) * (1 - warm) - 0.2 * ml;
    s = clamp(s, 0.12, 0.92);
    const dtr = dtrBase * (0.8 + 0.4 * s) * (1 - 0.25 * ml);
    tmean.push(T); tmax.push(T + dtr / 2); tmin.push(T - dtr / 2);
    precip.push(Pm);
    wetDays.push(MONTH_DAYS[m] * (Pm / (Pm + 130)));
    rh.push(clamp(76 - 50 * arid * (0.35 + 0.65 * c) + 6 * (1 - warm) * (1 - arid) + 6 * ml, 15, 92));
    wind.push(3.2 + 1.0 * (1 - c) + 0.8 * clamp01((a - 35) / 20) * (1 - 0.4 * warm) + (a > 8 && a < 26 ? 1.0 * (1 - c) : 0));
    // near a coast the warm-season sea breeze pulls the mean wind onshore
    let dir = windFrom;
    if (sb != null && d < 40) {
      const k = 0.5 * warm * Math.exp(-d / 20);
      const x = (1 - k) * Math.sin((windFrom * Math.PI) / 180) + k * Math.sin((sb * Math.PI) / 180);
      const y = (1 - k) * Math.cos((windFrom * Math.PI) / 180) + k * Math.cos((sb * Math.PI) / 180);
      dir = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
    }
    windDir.push(dir);
    sun.push(s); cloud.push(1 - s);
    // sea surface: annual mean of a coastal site at sea level, 45% of the land's cycle, a month late
    const seaAnn = seaLevelTempZonal(lat) - 2.5 * coolCoast + 1.5 * humidEast + 0.5;
    sst.push(seaAnn + Math.max(1, 0.45 * (0.5 + 0.12 * a)) * 1.6 * Math.cos((2 * Math.PI * (m - (north ? 7.6 : 1.6))) / 12));
    marineLayer.push(mlCoast);
  }
  return {
    source: 'model', provider: 'built-in zonal model', lat, lon, elevM, footprintKm: 10,
    period: 'modelled', attribution: 'Megacity Sim built-in climate model (an estimate, not data)',
    tmean, tmax, tmin, precip, wetDays, rh, wind, windDir, sun, cloud, sst, marineLayer,
    site: { lat, lon, elevM, distCoastKm: d, seaBearing: sb, continentality: c, coolCurrent: cool },
  };
}
