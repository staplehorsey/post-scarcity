// Number formatting for "The Build": Intl.NumberFormat, 2 to 3 significant figures, units always shown.
const nf = (o) => new Intl.NumberFormat('en-US', o);
const cache = new Map();
const f = (key, o) => { if (!cache.has(key)) cache.set(key, nf(o)); return cache.get(key); };

export const sig = (x, n = 3) => (Number.isFinite(x) ? f('s' + n, { maximumSignificantDigits: n }).format(x) : '–');
export const int = (x) => f('i', { maximumFractionDigits: 0 }).format(x);
/** Counts: 0.66, 62.9, 80,700, 90.7 million. */
export const count = (x, n = 3) => (!Number.isFinite(x) ? '–' : Math.abs(x) < 1e6 ? sig(x, n) : f('c' + n, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: n }).format(x));
export const countShort = (x, n = 3) => (!Number.isFinite(x) ? '–' : Math.abs(x) < 1e4 ? sig(x, n) : f('cs' + n, { notation: 'compact', compactDisplay: 'short', maximumSignificantDigits: n }).format(x));

function scaled(x, table) {
  const a = Math.abs(x);
  let row = table[0];
  for (const r of table) if (a >= r[0] * 0.9995) row = r;
  return { k: row[0], u: row[1] };
}
const MASS = [[1e-3, 'g'], [1, 'kg'], [1e3, 't'], [1e9, 'million t'], [1e12, 'billion t']];
const MASS_SHORT = [[1e-3, 'g'], [1, 'kg'], [1e3, 't'], [1e9, 'Mt'], [1e12, 'Gt']];
const ENERGY = [[1, 'kWh'], [1e3, 'MWh'], [1e6, 'GWh'], [1e9, 'TWh']];
const POWER = [[1e-3, 'W'], [1, 'kW'], [1e3, 'MW'], [1e6, 'GW']];
const HOURS = [[1, 'hours'], [1e6, 'million hours'], [1e9, 'billion hours'], [1e12, 'trillion hours']];
const VOL = [[1e-3, 'litres'], [1, 'm³'], [1e6, 'million m³'], [1e9, 'km³']];

const one = (table) => (x, n = 3) => { const { k, u } = scaled(x, table); return { v: sig(x / k, n), u, text: `${sig(x / k, n)} ${u}` }; };
/** central (low–high) in the unit the central value picks. */
const ranged = (table) => (t, n = 3) => {
  const { k, u } = scaled(t.central, table);
  const same = Math.abs(t.high - t.low) < 1e-9 * Math.abs(t.central);
  return { v: sig(t.central / k, n), u, range: same ? '' : `(${sig(t.low / k, n)}–${sig(t.high / k, n)})`, text: `${sig(t.central / k, n)} ${u}${same ? '' : ` (${sig(t.low / k, n)}–${sig(t.high / k, n)})`}` };
};
export const mass = one(MASS), massShort = one(MASS_SHORT), massRange = ranged(MASS);
export const energy = one(ENERGY), energyRange = ranged(ENERGY);
export const power = one(POWER);
export const hours = one(HOURS), hoursRange = ranged(HOURS);
export const volume = one(VOL);
export const countRange = (t, n = 3) => `${count(t.central, n)} (${countShort(t.low, n)}–${countShort(t.high, n)})`;

const YEAR_S = 365.25 * 24 * 3600;
/** A span given in years, said in the unit that reads best: 52 seconds, 3.1 days, 225 years. */
export function duration(years, n = 3, short = false) {
  const s = years * YEAR_S;
  const table = short ? [[1e-3, 'ms'], [1, 's'], [60, 'min'], [3600, 'h'], [86400, 'days'], [YEAR_S / 12, 'months'], [YEAR_S, 'yr']]
    : [[1e-3, 'milliseconds'], [1, 'seconds'], [60, 'minutes'], [3600, 'hours'], [86400, 'days'], [YEAR_S / 12, 'months'], [YEAR_S, 'years']];
  let row = table[0];
  for (const r of table) if (Math.abs(s) >= r[0]) row = r;
  const v = s / row[0];
  const unit = sig(v, n) === '1' && row[1].length > 3 ? row[1].replace(/s$/, '') : row[1];
  return { v: sig(v, n), u: unit, text: `${sig(v, n)} ${unit}` };
}
/** Expansion factor: ×12.2 when it matters, a percentage rise when it is small. */
export function factor(x) {
  if (!Number.isFinite(x)) return '–';
  if (x >= 1.095) return `×${x >= 100 ? sig(x, 3) : f('f1', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x)}`;
  const p = (x - 1) * 100;
  return p < 1e-4 ? '+<0.0001%' : `+${sig(p, 2)}%`;
}
export const pct = (x, n = 2) => `${sig(x * 100, n)}%`;
export const year = (y) => (Number.isFinite(y) ? String(Math.floor(y)) : 'not within the model\'s 80 years');
export const M2_PER_SQFT = 0.09290304;
export const sqft = (m2) => `${sig(m2 / M2_PER_SQFT, 3)} sq ft`;
export const feet = (m) => `${sig(m / 0.3048, 2)} ft`;
export const shortTons = (kg) => `${sig(kg / 907.18474, 3)} short tons`;
export const lb = (kg) => `${sig(kg / 0.45359237, 3)} lb`;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
