// plangen archetypes: check and preview ONE archetype on its own, without touching the engine or generating a building.
//
//   node src/plangen/archetypes/preview.js <id | path/to/archetype.js> [--household family4] [--plot slab|curve|corner|stub|end|obtuse|gallery|octagon|blob|terrace-deck] [--out dir]
//
// It lints the archetype's form, fits it to a panel of real plots (straight, curved, square corner, corner with a stub arm,
// end of a wing, obtuse corner, access gallery, octagon, blob, stepped-terrace corner with its roof garden) for each household it claims, both ways round, runs the toolkit validator on each
// fitted home, prints the livability score, and writes one HTML sheet of furnished plans: tests/out/archetype-<id>.html.
// Exit code 1 when the form is wrong, nothing fits, or no fit is free of validator errors.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fitArchetype, livability, plotKind, plotShape } from './engine.js';
import { ARCHETYPES } from './index.js';
import { chooseZoning } from '../zoning.js';
import { canonical } from '../building.js';
import { makeFootprint } from '../footprints.js';
import { HOUSEHOLDS } from '../programme.js';
import { furnishHome } from '../furnish.js';
import { emitUnit } from '../emit.js';
import { rng } from '../poly.js';
import { TYPES, building } from '../../homes/schema.js';
import { validateUnit } from '../../homes/validate.js';
import { renderUnit, THEME_CSS, PLAN_CSS } from '../../homes/plan.js';

/** Form errors an author can make; returns a list of strings (empty when fine). */
export function lintArchetype(a) {
  const e = [];
  if (!a || typeof a !== 'object') return ['not an object'];
  for (const k of ['id', 'name', 'idea']) if (typeof a[k] !== 'string' || !a[k]) e.push(`missing ${k}`);
  if (!Array.isArray(a.households) || !a.households.length) e.push('households: list at least one'); else for (const h of a.households) if (!HOUSEHOLDS[h]) e.push(`unknown household "${h}" (have ${Object.keys(HOUSEHOLDS).join(', ')})`);
  if (!Array.isArray(a.plots) || !a.plots.length) e.push('plots: list at least one of single, corner, end'); else for (const p of a.plots) if (!['single', 'gallery', 'corner', 'end'].includes(p)) e.push(`unknown plot kind "${p}"`);
  if (!Array.isArray(a.bays) || !a.bays.length) return [...e, 'bays: none'];
  const ids = new Map(); let terr = 0;
  const nCorner = a.bays.filter((b) => b.corner).length;
  const nFlat = a.bays.filter((b) => b.corner && b.flat).length;
  if (a.plots?.includes('corner') && !(nCorner >= 1 && nCorner - nFlat <= 1)) e.push(`a corner archetype has exactly one bay with corner: true, or more whose extras say how to be ordinary bays (flat) (has ${nCorner})`);
  if (a.plots?.includes('end') && nCorner !== 2) e.push(`an end archetype has exactly two bays with corner: true (has ${nCorner})`);
  if ((a.plots?.includes('single') || a.plots?.includes('gallery')) && nCorner) e.push('a single-front archetype has no corner bay');
  for (const b of a.bays) {
    if (!b.id) e.push('a bay without an id');
    if (b.flat && (!Array.isArray(b.flat.w) || b.flat.w.length !== 3 || !(b.flat.w[0] <= b.flat.w[1] && b.flat.w[1] <= b.flat.w[2]))) e.push(`bay ${b.id}: flat.w must be [min, ideal, max]`);
    if (!b.corner && (!Array.isArray(b.w) || b.w.length !== 3 || !(b.w[0] <= b.w[1] && b.w[1] <= b.w[2]) || b.w[0] < 1.2)) e.push(`bay ${b.id}: w must be [min, ideal, max] in metres, min at least 1.2`);
    if (!Array.isArray(b.rows) || !b.rows.length) { e.push(`bay ${b.id}: no rows`); continue; }
    let t = 0;
    b.rows.forEach((r, i) => {
      if (r.terrace) { terr++; if (i !== 0) e.push(`bay ${b.id}: the terrace row must be first (it is on the facade)`); ids.set(r.id || 'terrace', 'terrace'); return; }
      const till = r.till === 'D' || r.till == null ? Infinity : r.till;
      if (!(till > t)) e.push(`bay ${b.id}: row ${r.id || i} ends at ${r.till}, not beyond the row before it (${t})`);
      if (i === b.rows.length - 1 && till !== Infinity) e.push(`bay ${b.id}: the last row must run to the corridor (till: 'D')`);
      t = till === Infinity ? t : till;
      const cells = r.cols && r.cols.length ? r.cols : [r];
      if (b.corner && r.cols && r.cols.length !== 3) e.push(`bay ${b.id}: a row of cols in a corner bay has exactly three (arm, corner, arm)`);
      for (const c of cells) {
        if (!c.id) { e.push(`bay ${b.id}: a room without an id`); continue; }
        if (!TYPES[c.type]) e.push(`room ${c.id}: unknown type "${c.type}"`);
        if (ids.has(c.id) && ids.get(c.id) !== c.type) e.push(`room id ${c.id} is used for two types`);
        ids.set(c.id, c.type);
      }
    });
  }
  for (const b of a.bays) for (const r of (b.flat && b.flat.rows) || []) for (const c of r.cols && r.cols.length ? r.cols : [r]) { if (!c.id) continue; if (!TYPES[c.type]) e.push(`room ${c.id}: unknown type "${c.type}"`); if (ids.has(c.id) && ids.get(c.id) !== c.type) e.push(`room id ${c.id} is used for two types`); ids.set(c.id, c.type); }
  if (terr !== 1) e.push(`exactly one row must be { terrace: true } (the loggia that takes up the slack); found ${terr}`);
  for (const l of a.links || []) {
    if (!Array.isArray(l) || l.length < 2) { e.push('a link is [roomA, roomB, kind, opts]'); continue; }
    for (const id of l.slice(0, 2)) if (!ids.has(id)) e.push(`link ${l[0]}-${l[1]}: no room "${id}"`);
    if (l[2] && !['open', 'opening', 'door', 'sliding', 'double', 'glazed'].includes(l[2])) e.push(`link ${l[0]}-${l[1]}: unknown kind "${l[2]}"`);
  }
  if (!ids.has(a.entry)) e.push(`entry: no room "${a.entry}"`);
  for (const b of [].concat(a.back || [])) if (!ids.has(b)) e.push(`back: no room "${b}"`);
  const types = new Set(ids.values());
  for (const need of ['living', 'kitchen', 'bedroom', 'bath', 'entry']) if (!types.has(need)) e.push(`no ${need}`);
  return e;
}

/** The panel of plots an archetype is tried on: [label, shape, options, pick(cells, zone)]. */
export const PANEL = [
  ['slab', 'slab', {}, (c) => c[0]], ['curve', 'crescent', {}, (c) => c[0]], ['round', 'cityRound', {}, (c) => c[0]],
  ['corner', 'square', {}, (c) => c[0]], ['corner-wide', 'cityRect', { scale: 1.12 }, (c) => c[0]],
  ['stub', 'L', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 1)], ['stub-U', 'U', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 1)],
  ['end', 'L', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 2)], ['end-T', 'T', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 2)],
  ['obtuse', 'honeycomb', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 1)], ['obtuse-end', 'hexagon', {}, (c) => c[0]],
  // an access gallery (single-loaded slab), the octagon's twice-bent end plots, a blob's single blunt corner, and a
  // corner of a stepped terrace tower with its roof garden (the deepest deck)
  ['gallery', 'thin', {}, (c) => c[Math.floor(c.length / 2)]], ['octagon', 'octagon', {}, (c) => c[0]],
  ['blob', 'blob', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 1)],
  ['terrace-deck', 'terrace', {}, (c, z) => c.find((x) => plotShape(z, x).corners.length === 1), 'deep'],
];
export function panelPlots(only) {
  const out = [];
  for (const [label, shape, o, pick, tier] of PANEL) {
    if (only && only !== label && only !== shape) continue;
    const fp = canonical(makeFootprint(shape, o)).fp;
    const deck = tier && fp.tiers ? Math.max(...fp.tiers.map((t) => t.deck)) : 0;
    let z; try { z = chooseZoning(fp, { cars: 2, deckMax: deck }).zone; } catch { continue; }
    const cell = pick(z.cells.filter((c) => c.kind === 'home'), z);
    if (cell) out.push({ label, zone: z, cell, kind: plotKind(z, cell), shape: plotShape(z, cell, deck), deck });
  }
  return out;
}

/** Fit, furnish, validate and score one archetype over the panel. Returns { lint, rows: [{ plot, household, mirror, reject | home, errors, livability, svg }] }. */
export function previewArchetype(arch, { household = null, plot = null, svg = true } = {}) {
  const lint = lintArchetype(arch);
  const rows = [];
  if (lint.length) return { lint, rows };
  for (const p of panelPlots(plot)) {
    if (!arch.plots.includes(p.kind) && !(p.kind === 'gallery' && arch.plots.includes('single'))) continue;
    for (const hid of arch.households) {
      if (household && hid !== household) continue;
      for (const mirror of [false, true]) {
        const row = { plot: p.label, kind: p.kind, household: hid, mirror };
        let h;
        try { h = fitArchetype(p.zone, p.cell, HOUSEHOLDS[hid], arch, { mirror, id: 'H1', deck: p.deck }); } catch (err) { h = { reject: 'threw: ' + err.message }; }
        if (h.reject) { rows.push({ ...row, reject: h.reject }); continue; }
        const fu = furnishHome(h, rng(7)); h.furniture = fu.furniture; h.notes = fu.notes; h.rects = fu.rects;
        const u = emitUnit(h);
        const v = validateUnit(u, { minOutdoorDepth: 2.4 });
        const l = livability(h);
        row.home = h; row.errors = v.errors.map((x) => `${x.rule}: ${x.msg}`); row.warnings = v.warnings.length; row.livability = l;
        if (svg) { try { row.svg = renderUnit(building({ id: 'preview', name: arch.name, units: { H1: u }, floors: [] }), 'H1', { standalone: true, furniture: true, pxPerM: 26 }); } catch (err) { row.svgError = err.message; } }
        rows.push(row);
      }
    }
  }
  return { lint, rows };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
  const what = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
  if (!what) { console.log('usage: node src/plangen/archetypes/preview.js <id | file.js> [--household id] [--plot label] [--out dir]\n\nin the library: ' + ARCHETYPES.map((a) => a.id).join(', ') + '\nplots: ' + PANEL.map((p) => p[0]).join(', ')); process.exit(1); }
  let arch = ARCHETYPES.find((a) => a.id === what);
  if (!arch) arch = (await import(pathToFileURL(resolve(what)).href)).default;
  const { lint, rows } = previewArchetype(arch, { household: flag('household'), plot: flag('plot') });
  if (lint.length) { console.log(`${arch.id || what}: the form is wrong\n  - ` + lint.join('\n  - ')); process.exit(1); }
  console.log(`${arch.id}: ${arch.name}\n${arch.idea}\n`);
  console.log('plot         kind    household  way  result');
  let fits = 0, clean = 0;
  for (const r of rows) {
    const head = `${r.plot.padEnd(12)} ${r.kind.padEnd(7)} ${r.household.padEnd(10)} ${r.mirror ? 'b>a' : 'a>b'}  `;
    if (r.reject) { console.log(head + 'no fit: ' + r.reject); continue; }
    fits++; if (!r.errors.length) clean++;
    const l = r.livability;
    console.log(head + `fits  livability ${String(l.score).padStart(3)}  open ${Math.round(l.openShare * 100)}%  corridor ${Math.round(l.corridorShare * 100)}%  view ${l.prospect.toFixed(0)} m  door-to-bed ${l.privacyDepth}  validator ${r.errors.length ? r.errors.length + ' ERRORS' : 'clean'} (${r.warnings} warnings)`);
    for (const e of r.errors.slice(0, 6)) console.log('               ! ' + e.slice(0, 170));
    for (const n of l.notes) console.log('               - ' + n);
  }
  const dir = resolve(flag('out') || resolve(dirname(fileURLToPath(import.meta.url)), '../../../tests/out'));
  mkdirSync(dir, { recursive: true });
  const shown = rows.filter((r) => r.svg);
  const html = `<!doctype html><meta charset="utf-8"><title>${arch.name}</title><style>${THEME_CSS}${PLAN_CSS}body{font:15px/1.45 system-ui,sans-serif;background:#f6f1e7;color:#2b2a26;margin:24px}figure{display:inline-block;vertical-align:top;margin:0 18px 26px 0;background:#fffdf8;padding:12px;border-radius:10px}figcaption{max-width:60ch;margin-top:6px}.bad{color:#a4281a}</style><h1>${arch.name}</h1><p>${arch.idea}</p>` +
    shown.map((r) => `<figure>${r.svg}<figcaption><b>${r.plot}</b> (${r.kind}), ${r.household}${r.mirror ? ', mirrored' : ''}: livability ${r.livability.score}, open ${Math.round(r.livability.openShare * 100)}%, corridor ${Math.round(r.livability.corridorShare * 100)}%. ${r.errors.length ? `<span class="bad">${r.errors.length} validator errors: ${r.errors.map((e) => e.split(':')[0]).join(', ')}</span>` : 'Validator clean.'}</figcaption></figure>`).join('');
  const file = resolve(dir, `archetype-${arch.id}.html`);
  writeFileSync(file, html);
  shown.forEach((r) => writeFileSync(resolve(dir, `archetype-${arch.id}-${r.plot}-${r.household}${r.mirror ? '-m' : ''}.svg`), r.svg));
  console.log(`\n${fits} fits of ${rows.length} tries, ${clean} free of validator errors. Sheet: ${file}`);
  process.exit(fits && clean ? 0 : 1);
}
