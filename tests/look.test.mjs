// "Look inside" (src/plangen/contract.js, city.js, explorer.js): node --test tests/look.test.mjs
// The map's building records become interiors that pass the validator, the same building always gives the same
// interior, the household mix follows the people per household, and the worker's module list is complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cityContract, candidates, householdList, planCity, TOLERATED } from '../src/plangen/city.js';
import { HOUSEHOLDS } from '../src/plangen/programme.js';
import { US, TOWER } from '../src/presets.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'src');
const PPH = US.population / US.households, ONE = US.onePersonHouseholds / US.households;
const card = (floors) => ({ plateM2: TOWER.plateM2, households: (floors * TOWER.plateM2) / (6500 * 1.21 * 0.09290304), people: 0, peoplePerHousehold: PPH, onePersonShare: ONE });
const P = 48.19;
// records shaped as src/render.js draws them (form 0 terraced, 1 podium tower, 2 low block with or without a wing, 3 drum)
const RECS = [
  { id: '10.4.2', seed: 911, form: 0, hu: 0.5 * P * 1.1, hv: 0.5 * P * 1.02, angle: 0.3, wing: null, floors: 30 },
  { id: '11.4.0', seed: 912, form: 0, hu: 0.5 * P * 1.25, hv: 0.5 * P * 0.97, angle: 1.1, wing: null, floors: 24 },
  { id: '12.5.3', seed: 913, form: 1, hu: 0.5 * P * 0.9, hv: 0.5 * P * 0.9, angle: 0, wing: null, floors: 64 },
  { id: '13.5.1', seed: 914, form: 2, hu: 0.5 * P * 1.7, hv: 0.5 * P * 0.65, angle: 0.5, wing: null, floors: 12 },
  { id: '14.6.6', seed: 915, form: 2, hu: 0.5 * P * 1.6, hv: 0.5 * P * 0.7, angle: 2.0, wing: { hu: 0.5 * P * 0.63, hv: 0.5 * P * 0.6 }, floors: 8 },
  { id: '15.6.2', seed: 916, form: 3, hu: 0.5 * P * 1.1, hv: 0.5 * P * 1.1, angle: 0, wing: null, floors: 40 },
];
for (const r of RECS) r.card = card(r.floors);

test('the mapping rules: each map form goes to a shape that plans well, every one with the floor area of the card', () => {
  const first = RECS.map((r) => candidates(cityContract(r, r.card))[0].id);
  assert.deepEqual(first, ['square', 'oblong', 'square', 'slab', 'slab', 'square']);
  for (const r of RECS) for (const c of candidates(cityContract(r, r.card))) {
    let a = 0; const o = c.outer; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; a += p[0] * q[1] - q[0] * p[1]; }
    assert.ok(Math.abs(Math.abs(a) / 2 - TOWER.plateM2) < 1, `${r.id} ${c.id}: ${Math.abs(a) / 2} m2`);
  }
});

test('households follow the people per household and the share living alone', () => {
  for (const n of [3, 4, 6, 8, 16]) {
    const list = householdList(n, { pph: PPH, onePersonShare: ONE, seed: 5 });
    const mean = list.reduce((s, h) => s + HOUSEHOLDS[h].occupants, 0) / n;
    assert.ok(Math.abs(mean - PPH) <= 0.55, `${n} homes: ${mean.toFixed(2)} people each against ${PPH.toFixed(2)}`);
  }
  const l16 = householdList(16, { pph: PPH, onePersonShare: ONE, seed: 5 });
  assert.ok(Math.abs(l16.filter((h) => h === 'single').length / 16 - ONE) < 0.1, 'about 30% alone');
  assert.deepEqual(householdList(8, { pph: PPH, onePersonShare: ONE, seed: 9 }), householdList(8, { pph: PPH, onePersonShare: ONE, seed: 9 }), 'deterministic');
});

test('every map form plans with no validator error at all and no broken home, the same every time, within the time limit', () => {
  for (const r of RECS) {
    const c = cityContract(r, r.card);
    const t = performance.now();
    const a = planCity(c);
    const ms = performance.now() - t;
    assert.ok(a.ok, `${r.id}: ${JSON.stringify(a.tries)}`);
    assert.equal(TOLERATED.size, 0, 'no validator rule is tolerated');
    assert.deepEqual(a.report.errors, [], `${r.id}: validator errors`);
    assert.ok(a.plan.venues.length >= 3 && a.plan.venues.every((v) => v.holds && Number.isInteger(v.level)), `${r.id}: the venues are listed with what they hold`);
    assert.ok(a.classes.every((h) => h.cls !== 'broken'), `${r.id}: a broken home`);
    assert.equal(a.plan.floors, r.floors, `${r.id}: floors as on the card`);
    assert.equal(a.plan.homes, a.plan.homesPerFloor * a.plan.dwellingFloors, `${r.id}: homes`);
    assert.equal(a.plan.residents, a.meta.homes.reduce((s, h) => s + HOUSEHOLDS[h.hh].occupants, 0) * a.plan.dwellingFloors, `${r.id}: residents`);
    assert.ok(Math.abs(a.plan.residents / a.plan.homes - PPH) < 0.6, `${r.id}: ${a.plan.residents / a.plan.homes} people a home`);
    assert.ok(ms < 6000, `${r.id}: ${Math.round(ms)} ms`);
    const b = planCity(c);
    assert.equal(JSON.stringify(b.building), JSON.stringify(a.building), `${r.id}: the same building twice`);
    console.log(`  ${r.id} form ${r.form}${r.wing ? '+wing' : ''}, ${r.floors} floors -> ${a.plan.shape}: ${a.plan.homes} homes (card ${Math.round(r.card.households)}), ${a.plan.residents} residents, ${Math.round(ms)} ms`);
  }
});

test('a different building (id or seed) gives a different interior', () => {
  const r = RECS[0];
  const a = planCity(cityContract(r, r.card)), b = planCity(cityContract({ ...r, id: '10.4.3', seed: 1234 }, r.card));
  assert.notEqual(JSON.stringify(a.meta.homes.map((h) => [h.hh, h.archetype])) + a.meta.seed, JSON.stringify(b.meta.homes.map((h) => [h.hh, h.archetype])) + b.meta.seed);
});

test('the explorer finds every module the plangen worker imports (refreshed past the HTTP cache once per build)', async () => {
  // the explorer reads the imports from the modules themselves; check its reader against an independent walk
  const { importsOf } = await import('../src/plangen/explorer.js').catch(() => ({}));
  const text = readFileSync(join(src, 'plangen', 'explorer.js'), 'utf8');
  const reader = importsOf || new Function(`return (${text.match(/export function importsOf\(text\) \{[\s\S]*?\n\}/)[0].replace('export ', '')})`)();
  const walk = (f, read, seen = new Set()) => { if (seen.has(f)) return seen; seen.add(f); for (const m of read(readFileSync(f, 'utf8'))) walk(resolve(dirname(f), m), read, seen); return seen; };
  const theirs = [...walk(join(src, 'plangen', 'worker.js'), reader)].map((f) => relative(src, f)).sort();
  const mine = [...walk(join(src, 'plangen', 'worker.js'), (t) => [...t.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;'"]*?['"](\.[^'"]+)['"]/g)].map((m) => m[1]))].map((f) => relative(src, f)).sort();
  assert.deepEqual(theirs, mine);
  assert.ok(theirs.includes('plangen/city.js') && theirs.includes('homes/validate.js'), theirs.join(' '));
});

test('the map page loads no plangen module up front: only the explorer, by import()', () => {
  const app = readFileSync(join(src, 'app.js'), 'utf8');
  assert.ok(!/^import[^;]*plangen/m.test(app), 'no static import of plangen in src/app.js');
  assert.ok(/import\(LOOK_URL\)/.test(app), 'the explorer is loaded with import()');
  for (const f of ['render.js', 'config.js', 'presets.js', 'copy.js', 'version.js']) assert.ok(!/from '\.\/plangen/.test(readFileSync(join(src, f), 'utf8')), f);
});
