// plangen in a Web Worker: generate (and validate, and repair) off the main thread.
// postMessage({ id, spec, opts }) -> postMessage({ id, ok, building, meta, validation, repairs, classes, compact, ms, report })
// postMessage({ id, city: contract, budgetMs }) -> postMessage({ id, ...planCity(contract) })   (a building of the map)
import { generate, classifyHomes } from './index.js';
import { planCity, cityContract } from './city.js';

const WARM = cityContract({ id: 'warm', seed: 1, form: 1, hu: 24, hv: 24, angle: 0, wing: null, floors: 8 }, { plateM2: 2322.6, households: 25, people: 62, peoplePerHousehold: 2.49, onePersonShare: 0.3 });

export function runJob(spec, opts = {}) {
  const r = generate(spec, opts);
  if (!r.ok) return { ok: false, reason: r.reason, tried: r.tried, ms: r.ms };
  const classes = r.report ? classifyHomes(r) : [];
  const brief = (list) => list.map((e) => ({ rule: e.rule, where: e.where, msg: e.msg }));
  return {
    ok: true, building: r.building, meta: r.meta, validation: r.validation || null, repairs: r.repairs || [], classes, compact: r.compact(), ms: r.ms,
    report: r.report ? { errors: brief(r.report.errors), warnings: brief(r.report.warnings), metrics: { ...r.report.metrics, units: undefined, sun: undefined, sightlines: undefined, programme: undefined } } : null,
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = (e) => {
    const { id, spec, opts, city, budgetMs, ping } = e.data;
    if (ping) {
      // a first, small building warms the generator up (the first plan in a fresh worker runs about three times slower)
      if (ping === 'warm') { try { planCity(WARM, { budgetMs: 0 }); } catch { /* the real job will say */ } }
      self.postMessage({ id, pong: true }); return;
    }
    let out;
    try { out = city ? planCity(city, { budgetMs }) : runJob(spec, opts); } catch (err) { out = { ok: false, reason: 'plangen threw: ' + err.message }; }
    // the building is plain data, but be safe about anything that will not clone
    try { self.postMessage({ ...out, id }); } catch { self.postMessage({ ...JSON.parse(JSON.stringify(out)), id }); }
  };
}
