#!/usr/bin/env node
// Validate a building and print the report. Usage: node src/homes/check.mjs [id|path] [--svg]
// With --svg, also writes standalone SVG drawings to tests/out/<id>-*.svg (open them in a browser).
// With --set, compares the registered buildings instead: the long-tail venues repeated across neighbours and a similarity score per pair
// (shared venue ids / the smaller building's list), warned above 50% (abundance.js, similarity()). The sample is left out (--with-sample
// puts it in). Exit 0 unless a building is broken.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { validateBuilding } from './validate.js';
import { programmeReport, programmeText } from './programme.js';
import { tierText } from './tiers.js';
import { similarity, similarityText } from './abundance.js';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const svg = args.includes('--svg');
const which = args.find((a) => !a.startsWith('--'));
if (args.includes('--set')) {
  const { buildings, broken } = await import('./buildings/index.js');
  const entries = [];
  // the sample is the schema's worked example, not a neighbour: left out unless --with-sample
  for (const b of buildings.filter((q) => q.id !== 'sample' || args.includes('--with-sample'))) {
    let r;
    try { r = validateBuilding(b); } catch (err) { console.log(`  BROKEN  ${b.id}: the validator threw: ${err.message}`); continue; }
    entries.push({ id: b.id, venues: (r.tiers?.abundance || []).map((a) => a.id) });
  }
  for (const q of broken) console.log(`  BROKEN  ${q.id}: ${q.error}`);
  for (const e of entries) console.log(`  ${e.id.padEnd(10)} ${String(new Set(e.venues).size).padStart(3)} long-tail venue kinds`);
  const sim = similarity(entries);
  console.log(similarityText(sim));
  const warns = sim.pairs.filter((p) => p.warn);
  for (const p of warns) console.log(`  warn   [venue-similarity] ${p.a} / ${p.b}: ${Math.round(p.score * 100)}% of the smaller list is shared (${p.shared.length} venues); neighbours should not repeat`);
  console.log(`  ${warns.length} warning(s)`);
  process.exit(broken.length ? 1 : 0);
}
let list, brokenCount = 0;
if (which && /[\/.]/.test(which)) list = [(await import(pathToFileURL(resolve(which)).href)).default];
else {
  // each building file is loaded on its own: one that is mid-edit is reported and the others are still checked
  const { buildings, broken, BUILDING_IDS } = await import('./buildings/index.js');
  list = which ? buildings.filter((b) => b.id === which) : buildings;
  for (const q of broken) if (!which || q.id === which) { console.log(`\n== ${q.id}\n  BROKEN  the file could not be loaded: ${q.error}`); brokenCount++; }
  if (!list.length && !brokenCount) { console.error(`no building "${which}" in buildings/index.js (${BUILDING_IDS.join(', ')})`); process.exit(2); }
}
let bad = brokenCount;
for (const b of list) {
  let res;
  try { res = validateBuilding(b); } catch (err) { console.log(`\n== ${b.name} (${b.id})\n  BROKEN  the validator threw: ${err.message}`); bad++; continue; }
  const { errors, warnings, metrics, model, tiers } = res;
  console.log(`\n== ${b.name} (${b.id})`);
  for (const e of errors) console.log(`  ERROR  [${e.rule}] ${e.where}: ${e.msg}`);
  for (const w of warnings) console.log(`  warn   [${w.rule}] ${w.where}: ${w.msg}`);
  const { units, dualAspectRooms, sun, terraces, terraceBearings, sound, sightlines, programme, tiers: tierMetrics, symbols, stepFree, votes, ...m } = metrics;
  void tierMetrics; void terraceBearings;
  for (const sp of sun?.spaces || []) console.log(`  sun: ${sp.name} (${sp.floor}): roofed ${Math.round(sp.covered * 100)}%, shaded at noon ${Math.round(sp.winter * 100)}% midwinter / ${Math.round(sp.equinox * 100)}% equinox / ${Math.round(sp.summer * 100)}% midsummer, ${sp.sunnyHours} of 7 sunny hours at the equinox`);
  for (const q of sightlines || []) console.log(`  sightline: ${q.name}: ${q.error ? q.error : q.visible ? `yes, ${Math.round(q.fraction * 100)}% of ${q.toName} from ${q.fromName}, ${q.distance} m` : `NO, ${q.toName} from ${q.fromName}`}`);
  for (const q of sound || []) console.log(`  sound cleared: ${q.sleep} / ${q.loud} (${q.kind}): ${q.note}`);
  console.log('  metrics:', JSON.stringify(m, null, 1).replace(/\n\s*/g, ' '));
  if (m.overrides?.length) for (const o of m.overrides) console.log(`  override: ${o.id} on ${o.floor}: ${o.kind} ${o.from} -> ${o.to}${o.why ? ` (why: ${o.why})` : ' (NO REASON GIVEN)'}`);
  for (const [id, u] of Object.entries(units)) {
    console.log(`  unit ${id}: private ${u.privateArea.toFixed(2)} m2 (${(u.privateDeviation * 100).toFixed(2)}%), outdoor ${u.outdoorArea.toFixed(2)} m2, ${u.levels > 1 ? `${u.levels} levels, ` : ''}far corner to the door ${u.homeTravel} m (${u.homeExits} exit${u.homeExits === 1 ? '' : 's'}${u.protectedHall ? ', protected hall' : ''}), within 6 m of a window ${(u.litShare * 100).toFixed(0)}%, storage ${(u.storageShare * 100).toFixed(1)}%, work triangle ${u.workTriangle ?? 'n/a'} m, light from two sides: ${u.dualAspect.join(', ') || 'none'}`);
  }
  for (const q of symbols || []) console.log(`  plan as a symbol: ${q.floors.join(', ')}: ${q.banned ? 'BANNED' : q.flags.length ? 'flagged: ' + q.flags.join('; ') : 'clear'} (turned 90 degrees ${q.rot4}, 120 degrees ${q.rot3}, best mirror ${q.mirror}, ${q.arms} arms)`);
  if (stepFree && stepFree.of) console.log(`  step-free homes: ${stepFree.homes} of ${stepFree.of}; by level: ${Object.entries(stepFree.levels).map(([lv, r]) => `${lv}: ${r.deck ? `${r.stepFree}/${r.homes}` : 'no deck'}`).join(', ')}`);
  for (const v of votes || []) console.log(`  vote: ${v.floor}, state ${v.state}: ${v.text || 'not a valid vote'}`);
  // a building that declares the two kinds of shared space: residents' rooms at HIGH against the residents, open rooms against their catchments
  if (tiers && tiers.declared) console.log('  ' + tierText(tiers).replace(/\n/g, '\n  '));
  else console.log('  ' + programmeText(programmeReport(model)).replace(/\n/g, '\n  '));
  if (tiers && tiers.declared && tiers.residents) for (const l of tiers.residents.linked) console.log(`    linked ${String(l.rule).padEnd(9)} ${String(l.floorName).padEnd(30).slice(0, 30)} needs ${Math.round(l.need)} m2, has ${Math.round(l.have)} m2  ${l.verdict}`);
  for (const q of programme?.waived || []) console.log(`  programme waived: ${q.use || q.rule}${q.rooms ? ' ' + q.rooms.join(', ') : ''}${q.floor ? ' on ' + q.floor : ''} (${q.ratio ?? '-'}x): ${q.why}`);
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
