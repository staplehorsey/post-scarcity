// plangen stage 3: the quality harness. Generates buildings over a matrix of footprint shapes, sizes, household mixes
// and seeds, runs the toolkit validator on every one (before and after the repair loop) and adds up what it finds.
//   node src/plangen/harness.js [--quick] [--out tests/out/plangen-harness.json]
// runMatrix() is also what tests/plangen.test.mjs calls with a small matrix.
import { generate, classifyHomes, makeFootprint, SHAPE_IDS, setScoreMode } from './index.js';
import { BASE_SIZE } from './footprints.js';

export const DEFAULT_MATRIX = {
  shapes: SHAPE_IDS,
  scales: [1, 1.12],
  mixes: ['mixed', 'families', 'singles', 'elders'],
  seeds: [11, 12],
  storeys: [7, 12],
};
const BASE = Object.fromEntries(Object.entries(BASE_SIZE).map(([k, v]) => [k, { size: v }]));

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const quant = (arr, q) => { if (!arr.length) return null; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

/** Run the matrix. onProgress(i, n, row) is called after each building. Returns { rows, summary }. */
export function runMatrix(matrix = DEFAULT_MATRIX, { repair = true, onProgress = null, archetypes = undefined } = {}) {
  const jobs = [];
  for (const shape of matrix.shapes) for (const scale of matrix.scales) for (const mix of matrix.mixes) for (const seed of matrix.seeds) jobs.push({ shape, scale, mix, seed, storeys: matrix.storeys[(seed + mix.length) % matrix.storeys.length] });
  const rows = [];
  jobs.forEach((j, i) => {
    const base = BASE[j.shape] || { size: 48 };
    const fp = makeFootprint(j.shape, { size: base.size * j.scale, seed: j.seed });
    const row = { ...j, ok: false };
    try {
      const r = generate({ id: `m-${j.shape}-${i}`, footprint: fp, storeys: j.storeys, mix: j.mix, seed: j.seed, ...(archetypes === false ? { archetypes: false } : {}) }, { repair });
      if (!r.ok) { row.reason = r.reason; } else {
        const cls = classifyHomes(r);
        const m = r.report.metrics;
        Object.assign(row, {
          ok: true, D: r.meta.D, config: r.meta.config, coreMode: r.meta.coreMode, homesPerFloor: r.meta.homesPerFloor, households: r.meta.households, plateArea: Math.round(r.meta.plateArea),
          homeShare: Math.round((r.meta.homesPerFloor * 418.06 / r.meta.plateArea) * 1000) / 1000, before: r.validation.before, after: r.validation.after, repairs: r.repairs.length,
          ms: { generate: Math.round(r.ms.generate), validate: Math.round(r.ms.validate), repair: Math.round(r.ms.repair), plan: Math.round(r.meta.ms) },
          maxTravel: m.maxTravel, maxDeadEnd: m.maxDeadEnd, commonsPerHousehold: m.commonsPerHousehold, netToGross: m.netToGross, grossPerHousehold: m.grossPerHousehold, litShare: m.litShare,
          homes: cls, issues: r.meta.issues.length,
        });
      }
    } catch (e) { row.reason = 'threw: ' + e.message; row.threw = true; }
    rows.push(row);
    if (onProgress) onProgress(i + 1, jobs.length, row);
  });
  return { rows, summary: summarise(rows) };
}

export function summarise(rows) {
  const ok = rows.filter((r) => r.ok), n = rows.length;
  const homes = ok.flatMap((r) => r.homes.map((h) => ({ ...h, shape: r.shape })));
  const rules = new Map();
  const add = (rule, k, by) => { if (!rules.has(rule)) rules.set(rule, { rule, buildingsBefore: 0, buildingsAfter: 0, countBefore: 0, countAfter: 0 }); rules.get(rule)[k] += by; };
  for (const r of ok) {
    for (const [rule, c] of Object.entries(r.before.byRule)) { add(rule, 'buildingsBefore', 1); add(rule, 'countBefore', c); }
    for (const [rule, c] of Object.entries(r.after.byRule)) { add(rule, 'buildingsAfter', 1); add(rule, 'countAfter', c); }
  }
  const warn = new Map();
  for (const r of ok) for (const [rule, c] of Object.entries(r.after.warnByRule)) { const w = warn.get(rule) || { rule, buildings: 0, count: 0 }; w.buildings++; w.count += c; warn.set(rule, w); }
  const reasons = new Map();
  for (const h of homes) for (const q of h.reasons) { const k = String(q).replace(/\d+(\.\d+)?/g, 'N'); reasons.set(k, (reasons.get(k) || 0) + 1); }
  const byShape = {};
  for (const r of rows) {
    const s = byShape[r.shape] || (byShape[r.shape] = { n: 0, ok: 0, cleanBefore: 0, cleanAfter: 0, homes: 0, good: 0, awkward: 0, broken: 0, goodLegacy: 0, generic: 0, corridor: 0, score: 0, homesPerFloor: [], homeShare: [] });
    s.n++;
    if (!r.ok) continue;
    s.ok++; if (!r.before.errors) s.cleanBefore++; if (!r.after.errors) s.cleanAfter++;
    s.homesPerFloor.push(r.homesPerFloor); s.homeShare.push(r.homeShare);
    for (const h of r.homes) { s.homes++; s[h.cls]++; if (h.legacy && h.legacy.cls === 'good') s.goodLegacy++; if (h.archetype === 'generic') s.generic++; s.corridor += h.corridorShare; s.score += h.livability; }
  }
  for (const s of Object.values(byShape)) { s.goodPct = pct(s.good, s.homes); s.goodLegacyPct = pct(s.goodLegacy, s.homes); s.genericPct = pct(s.generic, s.homes); s.corridorPct = s.homes ? Math.round((s.corridor / s.homes) * 1000) / 10 : 0; s.score = s.homes ? Math.round(s.score / s.homes) : 0; delete s.corridor; s.homesPerFloor = s.homesPerFloor.length ? Math.round((s.homesPerFloor.reduce((a, b) => a + b, 0) / s.homesPerFloor.length) * 10) / 10 : 0; s.homeShare = s.homeShare.length ? Math.round((s.homeShare.reduce((a, b) => a + b, 0) / s.homeShare.length) * 100) : 0; }
  const dev = homes.map((h) => Math.abs(h.privateDeviation ?? 0) * 100);
  const tGen = ok.map((r) => r.ms.plan), tVal = ok.map((r) => r.ms.validate), tRep = ok.map((r) => r.ms.repair);
  return {
    buildings: n, generated: ok.length, failedToGenerate: n - ok.length, failReasons: [...new Set(rows.filter((r) => !r.ok).map((r) => `${r.shape}: ${r.reason}`))].slice(0, 12),
    cleanBefore: ok.filter((r) => !r.before.errors).length, cleanAfter: ok.filter((r) => !r.after.errors).length,
    cleanBeforePct: pct(ok.filter((r) => !r.before.errors).length, ok.length), cleanAfterPct: pct(ok.filter((r) => !r.after.errors).length, ok.length),
    livability: (() => {
      const mean = (f) => (homes.length ? Math.round((homes.reduce((q, x) => q + f(x), 0) / homes.length) * 1000) / 1000 : 0);
      const arch = {}; for (const x of homes) { const a = arch[x.archetype] || (arch[x.archetype] = { homes: 0, good: 0, score: 0, goodLegacy: 0, scoreLegacy: 0, corridor: 0, corridorLegacy: 0, run: 0, storage: 0 }); a.homes++; a.score += x.livability; if (x.cls === 'good') a.good++; if (x.legacy) { a.scoreLegacy += x.legacy.livability; a.corridorLegacy += x.legacy.corridorShare; if (x.legacy.cls === 'good') a.goodLegacy++; } a.corridor += x.corridorShare; a.run += x.longestRun || 0; a.storage += x.storageShare || 0; }
      for (const a of Object.values(arch)) { a.score = Math.round(a.score / a.homes); a.scoreLegacy = Math.round(a.scoreLegacy / a.homes); a.goodPct = pct(a.good, a.homes); a.goodLegacyPct = pct(a.goodLegacy, a.homes); a.sharePct = pct(a.homes, homes.length); a.corridorPct = Math.round((a.corridor / a.homes) * 1000) / 10; a.corridorLegacyPct = Math.round((a.corridorLegacy / a.homes) * 1000) / 10; a.runM = Math.round((a.run / a.homes) * 10) / 10; a.storagePct = Math.round((a.storage / a.homes) * 1000) / 10; delete a.corridor; delete a.corridorLegacy; delete a.run; delete a.storage; }
      // variety: on floors of three or more homes, how many different designs there are per home
      const floors = ok.filter((r) => r.homes.length >= 3);
      return {
        score: { mean: mean((x) => x.livability), median: quant(homes.map((x) => x.livability), 0.5), p10: quant(homes.map((x) => x.livability), 0.1) },
        openSharePct: Math.round(mean((x) => x.openShare) * 100), openInBandPct: pct(homes.filter((x) => x.openShare >= 0.3 && x.openShare <= 0.45).length, homes.length), openWidePct: pct(homes.filter((x) => x.openShare >= 0.22 && x.openShare <= 0.55).length, homes.length),
        corridorSharePct: Math.round(mean((x) => x.corridorShare) * 1000) / 10, corridorOver8Pct: pct(homes.filter((x) => x.corridorShare > 0.08).length, homes.length), corridorOver12Pct: pct(homes.filter((x) => x.corridorShare > 0.12).length, homes.length),
        hallDoors: mean((x) => x.hallDoors), prospectM: mean((x) => x.prospect), refugePct: pct(homes.filter((x) => x.refuge).length, homes.length),
        privacyDepth: mean((x) => x.privacyDepth), kitchenTableOutdoorPct: pct(homes.filter((x) => x.kitchenTableOutdoor === 2).length, homes.length), conversationGroups: mean((x) => x.groups),
        legacy: { score: mean((x) => x.legacy ? x.legacy.livability : 0), goodPct: pct(homes.filter((x) => x.legacy && x.legacy.cls === 'good').length, homes.length), awkwardPct: pct(homes.filter((x) => x.legacy && x.legacy.cls === 'awkward').length, homes.length), corridorSharePct: Math.round(mean((x) => x.legacy ? x.legacy.corridorShare : 0) * 1000) / 10, openSharePct: Math.round(mean((x) => x.legacy ? x.legacy.openShare : 0) * 100), hallDoors: mean((x) => x.legacy ? x.legacy.hallDoors : 0) },
        runOver9Pct: pct(homes.filter((x) => (x.longestRun || 0) > 9).length, homes.length), runOver12Pct: pct(homes.filter((x) => (x.longestRun || 0) > 12).length, homes.length), sizeFaultPct: pct(homes.filter((x) => x.sizeFaults > 0).length, homes.length),
        storagePct: Math.round(mean((x) => x.storageShare || 0) * 1000) / 10, storageUnder8Pct: pct(homes.filter((x) => (x.storageShare ?? 1) < 0.08).length, homes.length),
        archetypes: arch, genericPct: pct(homes.filter((x) => x.archetype === 'generic').length, homes.length),
        distinctPerFloor: floors.length ? Math.round((floors.reduce((q, r) => q + new Set(r.homes.map((x) => x.archetype)).size / r.homes.length, 0) / floors.length) * 100) / 100 : null,
        floorsAllSamePct: pct(floors.filter((r) => new Set(r.homes.map((x) => x.archetype)).size === 1).length, floors.length),
      };
    })(),
    homes: homes.length, good: homes.filter((h) => h.cls === 'good').length, awkward: homes.filter((h) => h.cls === 'awkward').length, broken: homes.filter((h) => h.cls === 'broken').length,
    goodPct: pct(homes.filter((h) => h.cls === 'good').length, homes.length), awkwardPct: pct(homes.filter((h) => h.cls === 'awkward').length, homes.length), brokenPct: pct(homes.filter((h) => h.cls === 'broken').length, homes.length),
    areaErrorPct: { median: quant(dev, 0.5), p95: quant(dev, 0.95), max: dev.length ? Math.max(...dev) : null, within1pct: pct(dev.filter((d) => d <= 1).length, dev.length) },
    livingTwoSidesPct: pct(homes.filter((h) => h.livingDual).length, homes.length), cornerPct: pct(homes.filter((h) => h.corner).length, homes.length),
    anyRoomTwoSidesPct: pct(homes.filter((h) => h.dualAspect).length, homes.length), homesWithWindowlessRoom: homes.filter((h) => h.noWindow > 0).length,
    rules: [...rules.values()].sort((a, b) => b.buildingsBefore - a.buildingsBefore).map((r) => ({ ...r, passBeforePct: pct(ok.length - r.buildingsBefore, ok.length), passAfterPct: pct(ok.length - r.buildingsAfter, ok.length) })),
    warnings: [...warn.values()].sort((a, b) => b.count - a.count).slice(0, 24),
    reasons: [...reasons].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count, pct: pct(count, homes.length) })),
    byShape,
    maxTravel: { median: quant(ok.map((r) => r.maxTravel || 0), 0.5), max: Math.max(0, ...ok.map((r) => r.maxTravel || 0)) }, maxDeadEnd: Math.max(0, ...ok.map((r) => r.maxDeadEnd || 0)),
    homeSharePct: Math.round((ok.reduce((s, r) => s + r.homeShare, 0) / Math.max(1, ok.length)) * 100),
    timeMs: { plan: { median: quant(tGen, 0.5), p95: quant(tGen, 0.95) }, validate: { median: quant(tVal, 0.5), p95: quant(tVal, 0.95) }, repair: { median: quant(tRep, 0.5), p95: quant(tRep, 0.95), max: Math.max(0, ...tRep) } },
    worst: ok.filter((r) => r.after.errors).sort((a, b) => b.after.errors - a.after.errors).slice(0, 10).map((r) => ({ shape: r.shape, scale: r.scale, mix: r.mix, seed: r.seed, storeys: r.storeys, errors: r.after.byRule })),
  };
}

// ---- command line
if (typeof process !== 'undefined' && process.argv && process.argv[1] && /harness\.js$/.test(process.argv[1])) {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const { dirname } = await import('node:path');
  const quick = process.argv.includes('--quick');
  const oi = process.argv.indexOf('--out');
  const out = oi > 0 ? process.argv[oi + 1] : 'tests/out/plangen-harness.json';
  const matrix = quick ? { ...DEFAULT_MATRIX, scales: [1], mixes: ['mixed', 'families'], seeds: [11] } : DEFAULT_MATRIX;
  const t0 = Date.now();
  if (process.argv.includes('--legacy-choice')) setScoreMode('legacy');
  const res = runMatrix(matrix, { archetypes: process.argv.includes('--generic') ? false : undefined, onProgress: (i, n, row) => { if (i % 10 === 0 || !row.ok) process.stderr.write(`  ${i}/${n} ${row.shape} ${row.ok ? `errors ${row.before.errors} -> ${row.after.errors}` : 'FAILED: ' + row.reason}\n`); } });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ matrix, seconds: Math.round((Date.now() - t0) / 1000), summary: res.summary, rows: res.rows.map((r) => ({ ...r, homes: r.homes ? r.homes.map((h) => ({ id: h.id, hh: h.hh, cls: h.cls, reasons: h.reasons, archetype: h.archetype, plot: h.plot, livability: h.livability, openShare: h.openShare, corridorShare: h.corridorShare, hallDoors: h.hallDoors, longestRun: h.longestRun, sizeFaults: h.sizeFaults, storageShare: h.storageShare, legacy: h.legacy })) : undefined })) }, null, 1));
  const s = res.summary;
  console.log(`${s.buildings} buildings, ${s.generated} generated; clean before repair ${s.cleanBeforePct}%, after ${s.cleanAfterPct}%`);
  console.log(`${s.homes} homes: would live there ${s.goodPct}%, awkward ${s.awkwardPct}%, broken ${s.brokenPct}%`);
  console.log(`legacy score on these plans: would live there ${s.livability.legacy.goodPct}%, livability ${s.livability.legacy.score}, corridor ${s.livability.legacy.corridorSharePct}%`);
  console.log(`livability ${s.livability.score.mean} mean; open-plan ${s.livability.openSharePct}% of the home; corridor ${s.livability.corridorSharePct}%; generic fallback ${s.livability.genericPct}%; ${s.livability.distinctPerFloor} designs per home on a floor`);
  console.log(`wrote ${out} in ${Math.round((Date.now() - t0) / 1000)} s`);
}
