#!/usr/bin/env node
// Validate a building and print the report. Usage: node src/homes/check.mjs [id|path] [--svg]
// With --svg, also writes standalone SVG drawings to tests/out/<id>-*.svg (open them in a browser).
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { validateBuilding } from './validate.js';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const svg = args.includes('--svg');
const which = args.find((a) => !a.startsWith('--'));
let list;
if (which && /[\/.]/.test(which)) list = [(await import(pathToFileURL(resolve(which)).href)).default];
else {
  const { buildings } = await import('./buildings/index.js');
  list = which ? buildings.filter((b) => b.id === which) : buildings;
  if (!list.length) { console.error(`no building "${which}" in buildings/index.js`); process.exit(2); }
}
let bad = 0;
for (const b of list) {
  const { errors, warnings, metrics } = validateBuilding(b);
  console.log(`\n== ${b.name} (${b.id})`);
  for (const e of errors) console.log(`  ERROR  [${e.rule}] ${e.where}: ${e.msg}`);
  for (const w of warnings) console.log(`  warn   [${w.rule}] ${w.where}: ${w.msg}`);
  const { units, dualAspectRooms, sun, terraces, sound, sightlines, ...m } = metrics;
  for (const sp of sun?.spaces || []) console.log(`  sun: ${sp.name} (${sp.floor}): roofed ${Math.round(sp.covered * 100)}%, shaded at noon ${Math.round(sp.winter * 100)}% midwinter / ${Math.round(sp.equinox * 100)}% equinox / ${Math.round(sp.summer * 100)}% midsummer, ${sp.sunnyHours} of 7 sunny hours at the equinox`);
  for (const q of sightlines || []) console.log(`  sightline: ${q.name}: ${q.error ? q.error : q.visible ? `yes, ${Math.round(q.fraction * 100)}% of ${q.toName} from ${q.fromName}, ${q.distance} m` : `NO, ${q.toName} from ${q.fromName}`}`);
  for (const q of sound || []) console.log(`  sound cleared: ${q.sleep} / ${q.loud} (${q.kind}): ${q.note}`);
  console.log('  metrics:', JSON.stringify(m, null, 1).replace(/\n\s*/g, ' '));
  if (m.overrides?.length) for (const o of m.overrides) console.log(`  override: ${o.id} on ${o.floor}: ${o.kind} ${o.from} -> ${o.to}${o.why ? ` (why: ${o.why})` : ' (NO REASON GIVEN)'}`);
  for (const [id, u] of Object.entries(units)) {
    console.log(`  unit ${id}: private ${u.privateArea.toFixed(2)} m2 (${(u.privateDeviation * 100).toFixed(2)}%), outdoor ${u.outdoorArea.toFixed(2)} m2, ${u.levels > 1 ? `${u.levels} levels, ` : ''}far corner to the door ${u.homeTravel} m (${u.homeExits} exit${u.homeExits === 1 ? '' : 's'}${u.protectedHall ? ', protected hall' : ''}), within 6 m of a window ${(u.litShare * 100).toFixed(0)}%, storage ${(u.storageShare * 100).toFixed(1)}%, work triangle ${u.workTriangle ?? 'n/a'} m, light from two sides: ${u.dualAspect.join(', ') || 'none'}`);
  }
  console.log(`  ${errors.length} error(s), ${warnings.length} warning(s)`);
  bad += errors.length;
  if (svg) {
    const plan = await import('./plan.js');
    const out = join(here, '..', '..', 'tests', 'out');
    mkdirSync(out, { recursive: true });
    const o = { standalone: true, pxPerM: 30, furniture: true };
    for (const u of Object.values(b.units || {})) writeFileSync(join(out, `${b.id}-unit-${u.id}.svg`), plan.renderUnit(b, u.id, { ...o, dims: true, sight: true }));
    for (const fl of b.floors) writeFileSync(join(out, `${b.id}-floor-${fl.id}.svg`), plan.renderFloor(b, fl.id, { ...o, pxPerM: 22, sight: true }));
    const cuts = (b.sections || [{ id: 'main' }]).flat();
    for (const c of cuts) writeFileSync(join(out, `${b.id}-section${cuts.length > 1 ? '-' + c.id : ''}.svg`), plan.renderSection(b, { standalone: true, cut: c.id }));
    writeFileSync(join(out, `${b.id}-sun.svg`), plan.renderSun(b, { standalone: true, width: 1100 }));
    writeFileSync(join(out, `${b.id}-axon.svg`), plan.renderAxon(b, { standalone: true }));
    console.log(`  wrote SVGs to tests/out/${b.id}-*.svg`);
  }
}
process.exit(bad ? 1 : 0);
