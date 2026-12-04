// Real station climate normals for twelve well-known places: test fixtures for the built-in
// climate model and the comfort index (tests/climate.test.mjs, docs/research/climate.md).
//
// PROVENANCE. Every monthly array below was read on 2026-12-04 from the climate table of the
// English Wikipedia article given in `page`, which in turn cites the source in `source` (mostly
// NOAA 1991-2020 station normals). The tables were read through an automated page reader, not
// copied by hand from the primary source, so treat a single value as "as shown on that page that
// day" and re-check against the primary source before quoting it. `null` means the table has no
// such row. Wind is not in these tables at all.
//
// `site` (elevation, distance to salt water, bearing to the sea) is OUR estimate from a map, used
// only to drive the built-in model; it is an assumption, not part of the cited normals.
//
// Units: temperatures deg C; precip mm per month; precipDays days per month (threshold in
// `precipDayThreshold`); rh percent; sunHours hours per month.

export const FIXTURES = [
  {
    id: 'big-sur', name: 'Big Sur, California', lat: 36.247, lon: -121.781,
    page: 'https://en.wikipedia.org/wiki/Big_Sur', source: 'NOAA, 1991-2020 normals (Big Sur station)', precipDayThreshold: '0.01 in',
    site: { elevM: 60, distCoastKm: 3, seaBearing: 250 },
    tmax: [15.8, 16.2, 17.9, 19.6, 21.4, 23.4, 24.1, 25.2, 24.9, 23.1, 18.5, 15.2],
    tmean: [10.8, 11.1, 12.1, 13.0, 14.4, 16.2, 17.2, 17.7, 17.5, 16.1, 12.9, 10.5],
    tmin: [5.8, 6.0, 6.3, 6.4, 7.5, 8.9, 10.3, 10.1, 10.1, 9.2, 7.4, 5.8],
    precip: [241, 218, 171, 75, 29, 5.1, 1.5, 1.3, 3.3, 48, 106, 233],
    precipDays: [10.7, 11.2, 10.2, 6.3, 3.7, 0.8, 0.3, 0.4, 0.7, 3.0, 6.9, 10.6],
    rh: null, sunHours: null,
  },
  {
    id: 'san-diego', name: 'San Diego, California', lat: 32.734, lon: -117.183,
    page: 'https://en.wikipedia.org/wiki/San_Diego', source: 'NOAA, San Diego Int\'l Airport, 1991-2020 normals (sun and humidity 1961-1990)', precipDayThreshold: '0.01 in',
    site: { elevM: 5, distCoastKm: 2, seaBearing: 250 },
    tmax: [19.1, 19.0, 19.4, 20.4, 20.8, 22.1, 24.1, 25.2, 25.1, 23.7, 21.5, 18.9],
    tmean: [14.7, 15.0, 15.9, 17.2, 18.2, 19.6, 21.5, 22.4, 22.1, 20.1, 17.1, 14.4],
    tmin: [10.2, 11.0, 12.5, 13.9, 15.6, 17.0, 18.9, 19.7, 19.0, 16.4, 12.7, 9.9],
    precip: [50, 56, 37, 17, 7.1, 1.3, 2.0, 0.25, 3.0, 13, 20, 42],
    precipDays: [6.5, 7.1, 6.2, 3.8, 2.2, 0.7, 0.7, 0.3, 0.9, 2.4, 3.7, 5.8],
    rh: [63.1, 65.7, 67.3, 67.0, 70.6, 74.0, 74.6, 74.1, 72.7, 69.4, 66.3, 63.7],
    sunHours: [239.3, 227.4, 261.0, 276.2, 250.5, 242.4, 304.7, 295.0, 253.3, 243.4, 230.1, 231.3],
  },
  {
    id: 'seattle', name: 'Seattle, Washington', lat: 47.444, lon: -122.314,
    page: 'https://en.wikipedia.org/wiki/Seattle', source: 'NOAA, SeaTac Airport, 1991-2020 normals (sun and humidity 1961-1990)', precipDayThreshold: '0.01 in',
    site: { elevM: 113, distCoastKm: 4, seaBearing: 270 },
    tmax: [8.9, 10.2, 12.3, 15.2, 19.1, 21.7, 25.2, 25.3, 22.0, 15.8, 11.2, 8.3],
    tmean: [6.0, 6.7, 8.4, 10.7, 14.2, 16.7, 19.5, 19.7, 17.0, 12.1, 8.1, 5.6],
    tmin: [3.2, 3.2, 4.4, 6.3, 9.3, 11.7, 13.8, 14.0, 12.0, 8.3, 4.9, 2.8],
    precip: [147, 96, 106, 81, 48, 37, 15, 25, 41, 99, 160, 145],
    precipDays: [18.7, 15.9, 17.1, 15.0, 11.3, 9.2, 4.7, 4.9, 8.3, 14.3, 18.4, 18.4],
    rh: [78.0, 75.2, 73.6, 71.4, 68.9, 67.1, 65.4, 68.2, 73.2, 78.6, 79.8, 80.1],
    sunHours: [69.8, 108.8, 178.4, 207.3, 253.7, 268.4, 312.0, 281.4, 221.7, 142.6, 72.7, 52.9],
  },
  {
    id: 'boulder', name: 'Boulder, Colorado', lat: 40.016, lon: -105.27,
    page: 'https://en.wikipedia.org/wiki/Boulder,_Colorado', source: 'NOAA, 1991-2020 normals', precipDayThreshold: '0.01 in',
    site: { elevM: 1655, distCoastKm: 1400, seaBearing: null },
    tmax: [8.3, 9.1, 13.9, 17.1, 21.8, 28.1, 31.1, 30.0, 26.0, 18.8, 12.5, 7.9],
    tmean: [1.3, 1.8, 6.1, 9.3, 13.9, 19.3, 22.5, 21.5, 17.5, 10.9, 5.2, 0.9],
    tmin: [-5.8, -5.4, -1.7, 1.4, 5.9, 10.6, 13.9, 13.1, 8.9, 2.9, -2.2, -6.1],
    precip: [21, 25, 51, 77, 82, 50, 46, 43, 53, 41, 30, 21],
    precipDays: [5.8, 6.9, 8.1, 10.1, 12.6, 10.1, 10.6, 10.5, 7.9, 7.1, 5.9, 5.4],
    rh: null, sunHours: null,
  },
  {
    id: 'jackson-hole', name: 'Jackson, Wyoming', lat: 43.48, lon: -110.76,
    page: 'https://en.wikipedia.org/wiki/Jackson,_Wyoming', source: 'NOAA / National Weather Service, 1991-2020 normals', precipDayThreshold: '0.01 in',
    site: { elevM: 1900, distCoastKm: 1200, seaBearing: null },
    tmax: [-3.3, -0.9, 4.6, 10.1, 15.7, 21.0, 26.2, 25.6, 20.1, 12.5, 3.1, -3.2],
    tmean: [-8.8, -6.7, -1.6, 3.3, 7.7, 12.1, 15.7, 14.9, 10.3, 4.3, -2.9, -8.6],
    tmin: [-14.3, -12.6, -7.7, -3.4, -0.3, 3.2, 5.2, 4.3, 0.4, -3.9, -9.0, -14.0],
    precip: [37, 36, 34, 37, 46, 41, 28, 29, 40, 40, 35, 45],
    precipDays: [12.3, 10.1, 8.8, 9.3, 11.0, 9.7, 7.3, 7.6, 8.0, 8.7, 9.5, 13.6],
    rh: null, sunHours: null,
  },
  {
    id: 'phoenix', name: 'Phoenix, Arizona', lat: 33.43, lon: -112.0,
    page: 'https://en.wikipedia.org/wiki/Phoenix,_Arizona', source: 'NOAA, Phoenix Int\'l, 1991-2020 normals (sun and humidity 1961-1990)', precipDayThreshold: '0.01 in',
    site: { elevM: 337, distCoastKm: 250, seaBearing: 230 },
    tmax: [19.8, 21.6, 25.6, 29.7, 34.7, 40.1, 41.4, 40.6, 38.0, 31.8, 24.7, 19.0],
    tmean: [13.8, 15.5, 19.1, 22.9, 27.8, 33.0, 35.3, 34.7, 31.8, 25.2, 18.4, 13.2],
    tmin: [7.8, 9.4, 12.5, 16.0, 20.8, 25.9, 29.2, 28.7, 25.6, 18.7, 12.1, 7.4],
    precip: [22, 22, 21, 5.6, 3.3, 0.51, 23, 24, 14, 14, 14, 19],
    precipDays: [3.8, 4.1, 3.1, 1.5, 1.0, 0.5, 3.9, 4.6, 2.5, 2.2, 2.2, 4.0],
    rh: [50.9, 44.4, 39.3, 27.8, 21.9, 19.4, 31.6, 36.2, 35.6, 36.9, 43.8, 51.8],
    sunHours: [256.0, 257.2, 318.4, 353.6, 401.0, 407.8, 378.5, 360.8, 328.6, 308.9, 256.0, 244.8],
  },
  {
    id: 'miami', name: 'Miami, Florida', lat: 25.79, lon: -80.32,
    page: 'https://en.wikipedia.org/wiki/Miami', source: 'NOAA, Miami Int\'l Airport, 1991-2020 normals (sun and humidity 1961-1990)', precipDayThreshold: '0.01 in',
    site: { elevM: 2, distCoastKm: 12, seaBearing: 100 },
    tmax: [24.6, 25.7, 27.0, 28.7, 30.4, 31.8, 32.6, 32.6, 31.7, 29.9, 27.4, 25.7],
    tmean: [20.3, 21.5, 22.8, 24.8, 26.7, 28.2, 28.9, 29.0, 28.3, 26.7, 23.8, 21.8],
    tmin: [16.1, 17.3, 18.7, 21.0, 23.0, 24.6, 25.3, 25.4, 24.9, 23.4, 20.2, 17.9],
    precip: [46, 55, 62, 85, 161, 267, 187, 243, 260, 194, 90, 62],
    precipDays: [7.7, 6.5, 6.3, 6.9, 10.8, 17.6, 17.3, 19.4, 18.1, 13.8, 8.6, 8.0],
    rh: [72.7, 70.9, 69.5, 67.3, 71.6, 76.2, 74.8, 76.2, 77.8, 74.9, 73.8, 72.5],
    sunHours: [219.8, 216.9, 277.2, 293.8, 301.3, 288.7, 308.7, 288.3, 262.2, 260.2, 220.8, 216.1],
  },
  {
    id: 'honolulu', name: 'Honolulu, Hawaii', lat: 21.32, lon: -157.93,
    page: 'https://en.wikipedia.org/wiki/Honolulu', source: 'NOAA, Honolulu Int\'l Airport, 1991-2020 normals (sun and humidity 1961-1990)', precipDayThreshold: '0.01 in',
    site: { elevM: 2, distCoastKm: 1, seaBearing: 200 },
    tmax: [26.9, 26.9, 27.3, 28.4, 29.3, 30.5, 31.2, 31.6, 31.3, 30.5, 28.9, 27.7],
    tmean: [23.1, 23.2, 23.7, 24.8, 25.7, 26.8, 27.6, 27.9, 27.6, 26.9, 25.6, 24.2],
    tmin: [19.3, 19.5, 20.1, 21.2, 21.9, 23.2, 23.9, 24.2, 23.8, 23.3, 22.1, 20.7],
    precip: [47, 49, 60, 20, 21, 13, 13, 21, 22, 38, 57, 55],
    precipDays: [7.7, 7.6, 8.7, 7.5, 6.0, 6.3, 7.3, 5.7, 7.2, 7.7, 8.6, 8.9],
    rh: [73.3, 70.8, 68.8, 67.3, 66.1, 64.4, 64.6, 64.1, 65.5, 67.5, 70.4, 72.4],
    sunHours: [213.5, 212.7, 259.2, 251.8, 280.6, 286.1, 306.2, 303.1, 278.8, 244.0, 200.4, 199.5],
  },
  {
    id: 'la-paz', name: 'La Paz, Baja California Sur', lat: 24.14, lon: -110.31,
    page: 'https://en.wikipedia.org/wiki/La_Paz,_Baja_California_Sur', source: 'Servicio Meteorologico Nacional, 1991-2020 normals (humidity and sun 1981-2010, WMO)', precipDayThreshold: '0.1 mm',
    site: { elevM: 27, distCoastKm: 1, seaBearing: 0 },
    tmax: [25.4, 26.5, 29.3, 32.2, 35.3, 37.4, 38.2, 37.8, 35.9, 34.0, 29.8, 25.5],
    tmean: [18.8, 19.7, 21.5, 23.7, 26.1, 28.7, 31.0, 31.5, 30.3, 27.6, 23.5, 19.7],
    tmin: [12.3, 12.8, 13.7, 15.2, 16.9, 19.9, 23.8, 25.2, 24.7, 21.2, 17.2, 13.9],
    precip: [9.3, 5.5, 0.8, 0.2, 0.2, 0.5, 11.7, 45.5, 81.4, 17.3, 6.2, 6.9],
    precipDays: [2.3, 1.6, 0.6, 0.3, 0.6, 0.8, 3.4, 6.3, 6.3, 1.8, 1.2, 1.7],
    rh: [67.2, 64.1, 60.6, 57.4, 60.0, 63.2, 66.4, 66.9, 72.6, 71.2, 70.4, 70.5],
    sunHours: [220.7, 230.9, 274.0, 292.9, 323.2, 308.2, 290.1, 252.0, 244.9, 255.8, 225.1, 194.9],
  },
  {
    // The Amalfi article has no climate table; Salerno (20 km east on the same gulf) stands in.
    // Its table cites a hobby site and gives no normals period: the weakest fixture here.
    id: 'amalfi', name: 'Amalfi Coast (Salerno table)', lat: 40.68, lon: 14.76,
    page: 'https://en.wikipedia.org/wiki/Salerno', source: 'globopix (as cited on the page; period not stated)', precipDayThreshold: 'not stated',
    site: { elevM: 4, distCoastKm: 1, seaBearing: 200 },
    tmax: [13.4, 14.4, 17.0, 20.4, 24.6, 28.5, 31.2, 31.3, 28.3, 23.9, 18.7, 14.9],
    tmean: [10.2, 11.0, 13.1, 16.1, 19.9, 23.6, 26.0, 26.1, 23.6, 19.7, 15.1, 11.9],
    tmin: [7.0, 7.6, 9.1, 11.8, 15.2, 18.6, 20.8, 20.8, 18.8, 15.5, 11.5, 8.9],
    precip: [138, 110, 102, 85, 42, 32, 24, 50, 78, 132, 171, 150],
    precipDays: [12, 11, 11, 10, 7, 5, 4, 5, 7, 9, 13, 14],
    rh: null, sunHours: null,
  },
  {
    id: 'cape-town', name: 'Cape Town, South Africa', lat: -33.97, lon: 18.6,
    page: 'https://en.wikipedia.org/wiki/Cape_Town', source: 'South African Weather Service / NOAA, Cape Town Int\'l Airport, 1991-2020 (humidity 1961-1990)', precipDayThreshold: '0.1 mm',
    site: { elevM: 46, distCoastKm: 8, seaBearing: 250 },
    tmax: [27.0, 27.3, 26.0, 23.6, 20.6, 18.2, 17.9, 18.0, 19.6, 22.2, 23.7, 25.8],
    tmean: [23.1, 22.2, 20.5, 17.9, 15.4, 13.2, 12.7, 13.0, 14.5, 16.9, 18.6, 20.7],
    tmin: [16.6, 16.5, 15.0, 12.2, 10.2, 8.1, 7.4, 7.9, 9.4, 11.5, 13.4, 15.6],
    precip: [9.4, 9.6, 12.5, 40.1, 61.1, 92.3, 84.8, 72.4, 44.3, 28.4, 25.3, 12.8],
    precipDays: [1.8, 1.8, 2.5, 5.0, 7.4, 10.1, 9.1, 9.3, 6.8, 4.2, 4.0, 2.6],
    rh: [71, 72, 74, 78, 81, 81, 81, 80, 77, 74, 71, 71],
    sunHours: [352.3, 304.0, 289.7, 240.1, 196.7, 175.9, 197.0, 206.2, 228.4, 283.5, 302.8, 338.4],
  },
  {
    id: 'queenstown', name: 'Queenstown, New Zealand', lat: -45.02, lon: 168.74,
    page: 'https://en.wikipedia.org/wiki/Queenstown,_New_Zealand', source: 'NIWA, Queenstown Airport, 1991-2020 normals', precipDayThreshold: '1.0 mm',
    site: { elevM: 357, distCoastKm: 90, seaBearing: 270 },
    tmax: [22.0, 21.8, 19.1, 15.2, 11.9, 8.6, 8.2, 10.2, 13.0, 15.4, 17.5, 20.2],
    tmean: [15.9, 15.6, 13.2, 9.8, 7.1, 4.1, 3.4, 5.2, 7.7, 9.9, 11.9, 14.3],
    tmin: [9.9, 9.5, 7.3, 4.5, 2.3, -0.4, -1.4, 0.2, 2.4, 4.4, 6.2, 8.5],
    precip: [71.6, 51.0, 49.3, 57.5, 75.1, 62.2, 55.8, 52.8, 62.3, 62.4, 60.7, 60.3],
    precipDays: [7.6, 6.5, 7.3, 7.3, 9.7, 8.6, 7.8, 8.1, 8.3, 8.4, 7.7, 8.7],
    rh: [69.7, 75.5, 78.4, 79.9, 83.8, 86.1, 85.4, 82.1, 74.1, 72.6, 68.9, 69.1],
    sunHours: [236.9, 209.3, 180.0, 136.2, 83.8, 69.3, 85.2, 119.5, 151.0, 197.0, 217.9, 212.6],
  },
];

// Published "nice weather" day counts for US cities, to check the ORDER the comfort index gives.
// Both use daily station data and stricter or different rules than ours, so only the ranking is
// comparable, not the counts.
export const PUBLISHED_RANKINGS = [
  {
    id: 'norton-2014', label: 'Kelly Norton, "pleasant days" (NOAA daily data)',
    rule: 'mean 55-75 F, min above 45 F, max below 85 F, no significant precipitation or snow depth',
    page: 'https://www.buzzfeednews.com/article/hunterschwarz/us-cities-with-the-most-pleasant-weather',
    // the article gives shares of the year; days = share x 365
    days: { 'san-diego': 183, 'phoenix': 58, 'boulder': 37 }, // boulder: the article's Denver figure
    note: 'Denver (10% of the year) stands in for Boulder.',
  },
  {
    id: 'brettschneider-2018', label: 'Brian Brettschneider, "nice days" (373 stations, 1998-2018)',
    rule: 'high 65-85 F, max dew point <= 65 F, peak wind under 25 mph, cloud cover <= 65%, no measurable precipitation',
    page: 'https://www.sciencealert.com/us-cities-with-the-most-nice-days',
    days: { 'seattle': 78, 'miami': 53, 'boulder': 52 },
    nearTop: ['san-diego'],
    note: 'San Diego: the article gives no count but puts it near the top, behind Long Beach (210). Denver (52) stands in for Boulder.',
  },
];

/** Fraction of possible sunshine per month from a fixture's sunshine hours (astronomical day length). */
export function sunFractionFromHours(lat, sunHours, monthDays = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]) {
  if (!sunHours) return null;
  const out = [];
  for (let m = 0; m < 12; m++) {
    const doy = [15, 46, 75, 105, 135, 166, 196, 227, 258, 288, 319, 349][m];
    const decl = (23.44 * Math.PI / 180) * Math.sin((2 * Math.PI * (284 + doy)) / 365);
    const x = -Math.tan((lat * Math.PI) / 180) * Math.tan(decl);
    const dayLen = (24 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, x)));
    out.push(Math.max(0.05, Math.min(0.98, sunHours[m] / (dayLen * monthDays[m]))));
  }
  return out;
}
