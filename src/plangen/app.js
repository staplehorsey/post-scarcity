// plangen gallery (plangen.html): pick or draw a footprint, generate, and look at it four ways: the typical floor
// drawn by the reference homes renderer, a cutaway axonometric, one home's plan, and a walk-through of that home.
import { PLAN_CSS, THEME_CSS, renderUnit, renderFloor } from '../homes/plan.js';
import { SHAPES, SHAPE_IDS, BASE_SIZE, MIXES, makeFootprint } from './index.js';
import { runJob } from './worker.js';
import { renderCutaway } from './cutaway.js';
import { createWalk, hasWebGL } from './walk.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: THEME_CSS + PLAN_CSS }));
document.documentElement.dataset.theme = 'light';

const MIX_LABEL = { mixed: 'A mix', families: 'Mostly families', singles: 'Mostly people living alone', elders: 'Mostly older couples' };
const state = { shape: 'square', size: 100, storeys: 9, mix: 'mixed', seed: 7, repair: true, designed: true, custom: null, floor: null, home: null, level: null, turn: 0, mode: 'doll', result: null };

// ---- the URL hash carries the choice, so a view can be linked (and the screenshot script can ask for one)
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  for (const k of ['shape', 'mix', 'floor', 'home', 'mode']) if (q.get(k)) state[k] = q.get(k);
  for (const k of ['size', 'storeys', 'seed', 'turn', 'level']) if (q.get(k) != null && q.get(k) !== '') state[k] = Number(q.get(k));
  if (q.get('repair') === '0') state.repair = false;
  if (q.get('outline')) { try { state.custom = q.get('outline').split(';').map((p) => p.split(',').map(Number)); } catch { state.custom = null; } }
  if (!SHAPES[state.shape]) state.shape = 'square';
}
function writeHash() {
  const q = new URLSearchParams({ shape: state.shape, size: state.size, storeys: state.storeys, mix: state.mix, seed: state.seed });
  if (!state.repair) q.set('repair', '0');
  if (state.custom) q.set('outline', state.custom.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(';'));
  history.replaceState(null, '', '#' + q.toString());
}

// ---- controls
const els = { shape: $('#shape'), size: $('#size'), storeys: $('#storeys'), mix: $('#mix'), seed: $('#seed'), repair: $('#repair'), designed: $('#designed') };
els.shape.innerHTML = SHAPE_IDS.map((id) => `<option value="${id}">${esc(SHAPES[id].name)}</option>`).join('') + '<option value="custom" hidden>Your outline</option>';
els.mix.innerHTML = Object.keys(MIXES).map((id) => `<option value="${id}">${esc(MIX_LABEL[id] || id)}</option>`).join('');
function syncControls() {
  els.shape.value = state.custom ? 'custom' : state.shape; els.size.value = state.size; els.storeys.value = state.storeys; els.mix.value = state.mix; els.seed.value = state.seed; els.repair.checked = state.repair; els.designed.checked = state.designed;
  $('#sizeOut').textContent = `${state.size}%`; $('#storeysOut').textContent = state.storeys;
  els.shape.querySelector('[value="custom"]').hidden = !state.custom;
}
const footprint = () => (state.custom ? { id: 'custom', name: 'drawn outline', outer: state.custom, holes: [] } : makeFootprint(state.shape, { size: (BASE_SIZE[state.shape] || 48) * state.size / 100, seed: state.seed }));

// ---- generation: a worker when the browser has module workers, else on this thread
let worker = null, jobId = 0;
try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onerror = () => { worker = null; }; } catch { worker = null; }
function generateNow() {
  const spec = { id: `gal-${state.custom ? 'custom' : state.shape}`, name: state.custom ? 'Your outline' : SHAPES[state.shape].name, footprint: footprint(), storeys: state.storeys, mix: state.mix, seed: state.seed, ...(state.designed ? {} : { archetypes: false }) };
  const opts = { repair: state.repair };
  const id = ++jobId;
  document.body.dataset.status = 'working';
  for (const s of ['#floor', '#cutaway', '#unit']) $(s).classList.add('busy');
  const t0 = performance.now();
  const done = (out) => { if (id !== jobId) return; out.wall = performance.now() - t0; state.result = out; show(); };
  if (worker) {
    const w = worker;
    const onMsg = (e) => { if (e.data.id !== id) return; w.removeEventListener('message', onMsg); done(e.data); };
    w.addEventListener('message', onMsg);
    w.onerror = () => { worker = null; w.removeEventListener('message', onMsg); setTimeout(() => done(safeJob(spec, opts)), 0); };
    w.postMessage({ id, spec, opts });
  } else setTimeout(() => done(safeJob(spec, opts)), 20);
}
const safeJob = (spec, opts) => { try { return runJob(spec, opts); } catch (e) { return { ok: false, reason: 'plangen threw: ' + e.message }; } };

// ---- drawing
let walk = null;
function show() {
  const r = state.result;
  for (const s of ['#floor', '#cutaway', '#unit']) $(s).classList.remove('busy');
  const fail = $('#fail');
  if (!r.ok) {
    fail.hidden = false;
    fail.innerHTML = `<strong>No plan for this outline.</strong> ${esc(r.reason || '')}`;
    $('#score').innerHTML = ''; $('#method').textContent = ''; $('#floor').innerHTML = ''; $('#cutaway').innerHTML = ''; $('#unit').innerHTML = ''; $('#homePick').innerHTML = ''; $('#floorPick').innerHTML = ''; $('#issueList').innerHTML = '';
    if (walk) { walk.dispose(); walk = null; } $('#walk').innerHTML = '';
    document.body.dataset.status = 'ready';
    return;
  }
  fail.hidden = true;
  const b = r.building, v = r.validation, cls = r.classes || [];
  const count = (c) => cls.filter((q) => q.cls === c).length;
  const m = r.report ? r.report.metrics : {};
  const stat = (val, label, k = '') => `<div class="stat ${k}"><b>${val}</b><span>${label}</span></div>`;
  $('#score').innerHTML = [
    v ? stat(v.after.errors, `validator errors${v.before.errors !== v.after.errors ? ` (${v.before.errors} before repair)` : ''}`, v.after.errors ? 'is-bad' : 'is-good') : '',
    v ? stat(v.after.warnings, 'warnings') : '',
    stat(`${r.meta.homesPerFloor} × ${r.meta.dwellingFloors}`, `homes a floor × dwelling floors = ${r.meta.households}`),
    stat(count('good'), 'would live there', 'is-good'), stat(count('awkward'), 'awkward but valid', 'is-awk'), stat(count('broken'), 'broken', count('broken') ? 'is-bad' : ''),
    r.meta.tiers ? stat(`${Math.round(r.meta.tiers.openShare * 100)}%`, `of shared rooms are open to the neighbourhood (${r.meta.tiers.open.toLocaleString('en-US')} m²)`) : '',
    stat(`${Math.round(r.meta.ms)} ms`, `to plan (${Math.round(r.ms.validate)} ms to validate${r.ms.repair > 1 ? `, ${Math.round(r.ms.repair)} ms to repair` : ''})`),
    m.commonsPerHousehold != null ? stat(`${m.commonsPerHousehold}`, 'm² shared rooms per household (rule: 185.81)') : '',
  ].join('');
  $('#method').textContent = `Home band ${Math.round(r.meta.D * 10) / 10} m deep, ${r.meta.config === 'double' ? 'homes on both sides of the corridor' : r.meta.config}; cores ${r.meta.coreMode === 'centre' ? 'in the centre' : 'in the band, with daylit landings'}; ${r.meta.clubFloors} club floor${r.meta.clubFloors === 1 ? '' : 's'} above the ground floor; plate ${Math.round(r.meta.plateArea).toLocaleString('en-US')} m²${r.meta.turn ? `; planned turned ${Math.round(r.meta.turn)}° to its own axes` : ''}${r.repairs.length ? `; ${r.repairs.length} repair${r.repairs.length === 1 ? '' : 's'}` : ''}.`;
  if (r.report) {
    const li = (e, k) => `<li><code>${esc(e.rule)}</code> ${k} ${esc(e.where)}: ${esc(e.msg)}</li>`;
    const byRule = {};
    for (const w of r.report.warnings) byRule[w.rule] = (byRule[w.rule] || 0) + 1;
    $('#issueList').innerHTML = `<p>${r.report.errors.length ? `${r.report.errors.length} errors:` : 'No errors.'}</p><ul>${r.report.errors.map((e) => li(e, 'error,')).join('')}</ul><p>Warnings by rule: ${Object.entries(byRule).sort((a, c) => c[1] - a[1]).map(([k, n]) => `<code>${esc(k)}</code> ${n}`).join(', ') || 'none'}.</p>`;
  }
  // floors: every level of the building, roof at the top of the rail
  const homeFloor = b.floors.find((f) => f.units && f.units.length);
  const lv = levelsOf(b);
  if (state.level == null || !lv.some((l) => l.level === state.level)) { const L = Array.isArray(homeFloor.levels) ? homeFloor.levels : [homeFloor.levels, homeFloor.levels]; state.level = Math.round((L[0] + L[1]) / 2); }
  state.floor = lv.find((l) => l.level === state.level).floor.id;
  const kindOf = (f) => (f.roof ? 'roof' : f.units && f.units.length ? 'home' : f.id === 'ground' ? 'ground' : 'club');
  const rail = $('#rail');
  rail.classList.toggle('is-tall', lv.length > 26);
  rail.innerHTML = lv.slice().reverse().map((l) => `<li><button type="button" data-level="${l.level}" data-kind="${kindOf(l.floor)}" aria-current="${l.level === state.level}" title="Level ${l.level}: ${esc(l.floor.name)}">${l.level} ${esc(l.floor.roof ? 'Roof' : l.floor.id === 'ground' ? 'Ground' : kindOf(l.floor) === 'home' ? 'Homes' : 'Club')}</button></li>`).join('');
  const scrub = $('#lvScrub'); scrub.max = lv[lv.length - 1].level; scrub.value = state.level;
  const kinds = [['ground', 'Ground'], ['club', 'Club floors'], ['home', 'Homes'], ['roof', 'Roof']];
  $('#floorPick').innerHTML = kinds.filter(([k]) => lv.some((l) => kindOf(l.floor) === k)).map(([k, name]) => `<button type="button" class="btn btn--quiet" data-kind="${k}" aria-pressed="${kindOf(lv.find((l) => l.level === state.level).floor) === k}">${name}</button>`).join('');
  const t = r.meta.tiers;
  $('#tierNote').textContent = t ? `Shared rooms in two tiers: open rooms for the neighbourhood ${t.open.toLocaleString('en-US')} m² (${Math.round(t.openShare * 100)}%, on the ground floor and the floors above it, reached from the street lobby without passing a front door) and residents' rooms ${t.residents.toLocaleString('en-US')} m². Click a home to open it.` : '';
  drawFloor();
  // homes
  const ids = homeFloor.units.map((p) => p.unit);
  if (!state.home || !ids.includes(state.home)) state.home = ids[0];
  $('#homePick').innerHTML = ids.map((id, i) => { const c = cls.find((q) => q.id === id) || { cls: '' }; const u = b.units[id]; return `<button type="button" class="chip ${c.cls}" data-home="${id}" aria-pressed="${id === state.home}"><i></i>Home ${i + 1}: ${esc(u.name.replace(/^(Corner|End|Garden-front) home, /, ''))}</button>`; }).join('');
  drawCutaway();
  drawHome();
  document.body.dataset.status = 'ready';
}
/** Every level of a building, bottom to top: [{ level, floor }]. */
function levelsOf(b) {
  const out = [];
  for (const f of b.floors) { const L = Array.isArray(f.levels) ? f.levels : [f.levels, f.levels]; for (let l = L[0]; l <= L[1]; l++) out.push({ level: l, floor: f }); }
  return out.sort((p, q) => p.level - q.level);
}
function goLevel(n) {
  const lv = levelsOf(state.result.building);
  const hit = lv.find((l) => l.level === Math.max(0, Math.min(lv[lv.length - 1].level, n)));
  if (!hit) return;
  state.level = hit.level; state.floor = hit.floor.id;
  for (const bt of document.querySelectorAll('#rail button')) bt.setAttribute('aria-current', String(Number(bt.dataset.level) === state.level));
  $('#lvScrub').value = state.level;
  const kindOf = (f) => (f.roof ? 'roof' : f.units && f.units.length ? 'home' : f.id === 'ground' ? 'ground' : 'club');
  for (const bt of document.querySelectorAll('#floorPick .btn')) bt.setAttribute('aria-pressed', String(bt.dataset.kind === kindOf(hit.floor)));
  drawFloor(); drawCutaway();
}
function drawFloor() {
  if (!state.result?.ok || !state.floor || !state.result.building.floors.some((f) => f.id === state.floor)) return;
  const b = state.result.building, stage = $('#floor');
  const w = Math.max(360, stage.clientWidth - 16);
  stage.innerHTML = renderFloor(b, state.floor, { width: w, furniture: true });
}
function drawCutaway() {
  if (!state.result?.ok) return;
  const b = state.result.building, stage = $('#cutaway');
  const cf = b.floors.find((f) => f.id === state.floor) || b.floors.find((f) => f.units && f.units.length);
  const c = renderCutaway(b, { floor: cf.id, level: state.level, turn: state.turn, width: Math.max(320, stage.clientWidth - 16), selected: state.home });
  stage.innerHTML = c.svg;
  state.level = c.level;
  $('#lvOut').textContent = `Level ${c.level} of ${b.storeys - 1}: ${cf.name}.`;
  stage.dataset.levels = JSON.stringify(c.levels.map((l) => l.level));
}
function drawHome() {
  const r = state.result, b = r.building, stage = $('#unit');
  const u = b.units[state.home];
  if (!u) return;
  stage.innerHTML = renderUnit(b, state.home, { width: Math.max(360, stage.clientWidth - 16), furniture: true });
  const c = (r.classes || []).find((q) => q.id === state.home);
  $('#hUnit').textContent = u.name;
  $('#why').innerHTML = c ? `<strong style="color:var(--${c.cls === 'good' ? 'good' : c.cls === 'awkward' ? 'awk' : 'bad'})">${c.cls === 'good' ? 'Would live there' : c.cls === 'awkward' ? 'Awkward but valid' : 'Broken'}</strong>${c.reasons.length ? ': ' + esc(c.reasons.join('; ')) : ': no errors and none of the awkwardness tests fire'}. ${c.livability != null ? `Livability ${c.livability} of 100: ${Math.round(c.openShare * 100)}% of the home is open-plan living, ${Math.round(c.corridorShare * 100)}% is corridor, the longest view inside is ${Math.round(c.prospect)} m, ${c.hallDoors} doors open off the halls${c.refuge ? ', and there is a small room to retreat to' : ''}. ${c.archetype === 'generic' ? 'No designed layout fitted this plot, so the strip planner drew it.' : ''} ` : ''}${esc(u.description || '')}` : esc(u.description || '');
  for (const ch of document.querySelectorAll('#homePick .chip')) ch.setAttribute('aria-pressed', String(ch.dataset.home === state.home));
  // the walk-through
  const host = $('#walk');
  if (walk) { walk.dispose(); walk = null; }
  delete host.dataset.ready;
  if (!hasWebGL()) { host.innerHTML = '<p style="padding:16px">This browser has no WebGL, so the walk-through cannot be shown. The cutaway and the plans do not need it.</p>'; host.dataset.ready = 'none'; return; }
  try { walk = createWalk(host, u, { mode: state.mode }); window.__plangen.walk = walk; } catch (e) { host.innerHTML = `<p style="padding:16px">The walk-through could not start: ${esc(e.message)}</p>`; host.dataset.ready = 'none'; }
  setMode(state.mode);
}
function setMode(mode) {
  state.mode = mode;
  if (walk) walk.setMode(mode);
  $('#modeDoll').setAttribute('aria-pressed', String(mode === 'doll')); $('#modeWalk').setAttribute('aria-pressed', String(mode === 'walk'));
}
function pickHome(id) { if (!id || !state.result?.building?.units[id]) return; state.home = id; drawCutaway(); drawHome(); }

// ---- events
const regen = () => { writeHash(); syncControls(); generateNow(); };
els.shape.addEventListener('change', () => { if (els.shape.value !== 'custom') { state.shape = els.shape.value; state.custom = null; state.size = 100; } state.floor = null; state.home = null; state.level = null; regen(); });
els.size.addEventListener('input', () => { $('#sizeOut').textContent = `${els.size.value}%`; });
els.size.addEventListener('change', () => { state.size = Number(els.size.value); state.custom = null; regen(); });
els.storeys.addEventListener('input', () => { $('#storeysOut').textContent = els.storeys.value; });
els.storeys.addEventListener('change', () => { state.storeys = Number(els.storeys.value); state.level = null; state.floor = null; regen(); });
els.mix.addEventListener('change', () => { state.mix = els.mix.value; regen(); });
els.designed.addEventListener('change', () => { state.designed = els.designed.checked; regen(); });
els.seed.addEventListener('change', () => { state.seed = Math.max(1, Math.floor(Number(els.seed.value) || 1)); regen(); });
els.repair.addEventListener('change', () => { state.repair = els.repair.checked; regen(); });
$('#reroll').addEventListener('click', () => { state.seed = 1 + Math.floor(Math.random() * 99999); regen(); });
$('#floorPick').addEventListener('click', (e) => {
  const bt = e.target.closest('[data-kind]'); if (!bt) return;
  const kindOf = (f) => (f.roof ? 'roof' : f.units && f.units.length ? 'home' : f.id === 'ground' ? 'ground' : 'club');
  const lv = levelsOf(state.result.building).filter((l) => kindOf(l.floor) === bt.dataset.kind);
  if (lv.length) goLevel(lv[Math.floor((lv.length - 1) / 2)].level);
});
$('#rail').addEventListener('click', (e) => { const bt = e.target.closest('[data-level]'); if (bt) goLevel(Number(bt.dataset.level)); });
$('#lvScrub').addEventListener('input', (e) => goLevel(Number(e.target.value)));
$('#homePick').addEventListener('click', (e) => { const b = e.target.closest('[data-home]'); if (b) pickHome(b.dataset.home); });
$('#floor').addEventListener('click', (e) => {
  // rooms inside homes are hit areas labelled with their home ("Home 3"); find that placement's unit
  const hit = e.target.closest('.hit[data-unit]'), g = e.target.closest('.g-unit');
  let id = g ? g.dataset.unit : null;
  if (hit) { const fl = state.result.building.floors.find((f) => f.id === state.floor); const pl = fl && (fl.units || []).find((q) => q.label === hit.dataset.unit); if (pl) id = pl.unit; }
  if (id) { pickHome(id); $('#unit').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
});
$('#cutaway').addEventListener('click', (e) => { const g = e.target.closest('.home'); if (g) pickHome(g.dataset.unit); });
$('#turn').addEventListener('click', () => { state.turn = (state.turn + 1) % 4; drawCutaway(); });
const stepLevel = (d) => goLevel(state.level + d);
$('#lvUp').addEventListener('click', () => stepLevel(1)); $('#lvDown').addEventListener('click', () => stepLevel(-1));
$('#modeDoll').addEventListener('click', () => setMode('doll')); $('#modeWalk').addEventListener('click', () => { setMode('walk'); $('#walk canvas')?.focus(); });
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (state.result?.ok) { drawFloor(); drawCutaway(); } }, 200); });
window.addEventListener('keydown', (e) => { if (e.target.closest('input, select, canvas, textarea')) return; if (e.key === 'PageUp') { stepLevel(1); e.preventDefault(); } if (e.key === 'PageDown') { stepLevel(-1); e.preventDefault(); } });

// ---- the outline editor: a polygon on a 10 m grid (1 px = 0.2 m)
const pad = $('#pad'), PX = 5; // px per metre
let outline = null, dragPt = -1;
function drawPad() {
  let g = '';
  for (let x = 0; x <= 520; x += 50) g += `<line x1="${x}" y1="0" x2="${x}" y2="380" stroke="rgba(43,42,40,.1)"/>`;
  for (let y = 0; y <= 380; y += 50) g += `<line x1="0" y1="${y}" x2="520" y2="${y}" stroke="rgba(43,42,40,.1)"/>`;
  const P = outline.map(([x, y]) => [x * PX + 10, y * PX + 10]);
  g += `<polygon class="shape" points="${P.map((p) => p.join(',')).join(' ')}"/>`;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; g += `<line data-edge="${i}" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="transparent" stroke-width="12"/>`; });
  P.forEach((p, i) => { g += `<circle class="pt" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="7"/>`; });
  pad.innerHTML = g;
}
function padPoint(e) { const r = pad.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * 520, y = ((e.clientY - r.top) / r.height) * 380; return [Math.round(((x - 10) / PX) * 2) / 2, Math.round(((y - 10) / PX) * 2) / 2]; }
function openEditor(open) {
  $('#editor').hidden = !open; $('#drawBtn').setAttribute('aria-expanded', String(open));
  if (open) { if (!outline) resetOutline(); drawPad(); }
}
function resetOutline() {
  const fp = state.custom ? { outer: state.custom } : makeFootprint(state.shape, { size: (BASE_SIZE[state.shape] || 48) * state.size / 100, seed: state.seed });
  let x1 = 0, y1 = 0; for (const p of fp.outer) { x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const k = Math.min(1, 100 / x1, 72 / y1);
  outline = fp.outer.map(([x, y]) => [Math.round(x * k * 2) / 2, Math.round(y * k * 2) / 2]);
}
$('#drawBtn').addEventListener('click', () => openEditor($('#editor').hidden));
$('#resetOutline').addEventListener('click', () => { state.custom = null; resetOutline(); drawPad(); });
$('#useOutline').addEventListener('click', () => { state.custom = outline.map((p) => p.slice()); state.floor = null; state.home = null; state.level = null; regen(); });
pad.addEventListener('pointerdown', (e) => {
  const t = e.target;
  if (t.dataset.i != null) { dragPt = Number(t.dataset.i); pad.setPointerCapture(e.pointerId); } else if (t.dataset.edge != null) { const i = Number(t.dataset.edge); outline.splice(i + 1, 0, padPoint(e)); dragPt = i + 1; pad.setPointerCapture(e.pointerId); drawPad(); }
});
pad.addEventListener('pointermove', (e) => { if (dragPt < 0) return; const p = padPoint(e); outline[dragPt] = [Math.max(0, Math.min(100, p[0])), Math.max(0, Math.min(72, p[1]))]; drawPad(); });
pad.addEventListener('pointerup', () => { dragPt = -1; });
pad.addEventListener('dblclick', (e) => { if (e.target.dataset.i != null && outline.length > 3) { outline.splice(Number(e.target.dataset.i), 1); drawPad(); } });

// ---- for the tests and the screenshot script
window.__plangen = {
  state, walk: null,
  set(patch) { Object.assign(state, patch); if (patch.custom) { outline = patch.custom.map((p) => p.slice()); if (!$('#editor').hidden) drawPad(); } if (patch.shape) state.custom = null; if ('shape' in patch || 'storeys' in patch || 'custom' in patch) { state.floor = patch.floor || null; state.home = patch.home || null; state.level = null; } regen(); },
  pickHome, setMode, goLevel, levels: () => levelsOf(state.result.building).map((l) => ({ level: l.level, floor: l.floor.id })), setFloor(id) { const l = levelsOf(state.result.building).filter((q) => q.floor.id === id); if (l.length) goLevel(l[Math.floor((l.length - 1) / 2)].level); }, openEditor,
};

readHash(); syncControls(); generateNow();
