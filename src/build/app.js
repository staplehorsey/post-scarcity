// "The Build": page wiring.  State lives in the URL hash; every change runs derive() (model.js),
// which calls the research modules, and the views redraw from its result.
import { derive, headlines, normalise, encodeHash, decodeHash, DEFAULT_STATE, SCALES, YEARS, SLIDERS, SUBSTITUTIONS, householdsAt, R } from './model.js';
import * as F from './format.js';
import { renderPiles } from './pile.js';
import { viewPileHead, viewPileFoot, viewMake, leverTexts, viewPower, viewWork, viewRobots, viewSure } from './views.js';
import { viewReplicate, updatePlay, chartGeom, teslaStatements } from './replicate.js';
import { knowEntries } from './know.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICON = {
  pile: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z M4 7.500l8 4.500 8-4.500 M12 12v9"/>',
  make: '<path d="M3 20V10l5 3V10l5 3V5h4l1 15z M7 17h2 M12 17h2"/>',
  power: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  work: '<path d="M14 4l6 6-3 3-6-6z M11 7L3 15v4h4l8-8"/>',
  robots: '<path d="M7 8h10a2 2 0 012 2v6a2 2 0 01-2 2H7a2 2 0 01-2-2v-6a2 2 0 012-2z M12 8V4 M9 13h.01 M15 13h.01 M3 12v3 M21 12v3"/>',
  rep: '<path d="M5 20v-5h4v5z M15 20v-5h4v5z M10 9V4h4v5z M12 9v3 M7 15v-3h10v3"/>',
  sure: '<path d="M9 9a3 3 0 116 0c0 2-3 2.500-3 5 M12 18h.01"/><circle cx="12" cy="12" r="9.500"/>',
};
const icon = (id) => `<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${ICON[id]}</svg>`;
const SECTIONS = [
  { id: 'pile', nav: 'Pile', eyebrow: 'The pile' },
  { id: 'make', nav: 'Make', eyebrow: 'What we\'d have to make' },
  { id: 'power', nav: 'Power', eyebrow: 'Power' },
  { id: 'work', nav: 'Work', eyebrow: 'The work' },
  { id: 'robots', nav: 'Robots', eyebrow: 'The robots' },
  { id: 'rep', nav: 'Replicate', eyebrow: 'Robots building robots' },
  { id: 'sure', nav: 'Sure?', eyebrow: 'How sure is this' },
];

let state = decodeHash(location.hash);
let d = null, know = [];
const ui = { tesla: Math.max(0, teslaStatements().map((t) => t.kind).lastIndexOf('fact')), playYear: null, playing: false, raf: 0, pileAnim: 0, pileFrom: null };

// ---------------------------------------------------------------- shell
function shell() {
  const lever = (key, title, body) => `<div class="lever" data-lever="${key}"><div class="lever__h">${title}</div>${body}<p class="lever__fx" data-fx="${key}"></p></div>`;
  const toggle = (key, label) => `<button type="button" class="switch" role="switch" aria-checked="false" data-toggle="${key}"><span class="switch__k" aria-hidden="true"></span><span>${label}</span></button>`;
  const frames = {
    pile: '<div data-view="pile-head"></div><div class="stage" data-stage="pile" aria-live="off"></div><div data-view="pile-foot"></div>',
    make: `<div class="split"><div data-view="make"></div><aside class="levers" aria-label="Levers">`
      + '<p class="levers__t">Levers</p>'
      + lever('robotsBuild', 'Labour is not a limit', toggle('robotsBuild', 'Robots build the mines and plants'))
      + lever('timber', 'Mass timber instead of concrete', `<label class="range"><span class="sr-only">Mass-timber share of floor area</span><input type="range" id="timber" min="0" max="${SUBSTITUTIONS.timberMax * 100}" step="5" value="0"><output id="timberOut"></output></label>`)
      + lever('alWire', 'Aluminum wiring', toggle('alWire', 'Swap most copper wire for aluminum'))
      + lever('lowClinker', 'Low-clinker cement', toggle('lowClinker', 'Blend cement with clay, limestone, slag'))
      + lever('scrap', 'Recycled metal', `<div class="seg seg--small" role="radiogroup" aria-label="Scrap rates">${SUBSTITUTIONS.scrapLevels.map((s) => `<button type="button" role="radio" aria-checked="false" data-scrap="${s.id}">${s.label}</button>`).join('')}</div>`)
      + '</aside></div>',
    power: '<div data-view="power"></div>',
    work: `<div data-view="work"></div><div class="lever lever--wide"><div class="lever__h">How long may the build take?</div><label class="range"><span class="sr-only">Build duration in years</span><input type="range" id="yearsRange" min="${YEARS.min}" max="${YEARS.max}" step="${YEARS.step}"><output id="yearsRangeOut"></output></label><p class="lever__fx">A shorter build needs more robots and a bigger jump in output; a longer one keeps people waiting. The same setting drives every section.</p></div>`,
    robots: '<div data-view="robots"></div>',
    rep: `<div data-view="rep-head"></div><div class="split split--rep"><div><div class="playbar"><button type="button" class="play" id="playBtn" aria-label="Play the timeline">▶</button><label class="range range--scrub"><span class="sr-only">Year</span><input type="range" id="scrub" step="0.25"><output id="scrubOut"></output></label></div><div data-view="rep"></div></div>`
      + `<aside class="levers" aria-label="Assumptions"><p class="levers__t">Assumptions <button type="button" class="mini" id="resetSliders">reset</button></p>${SLIDERS.map((s) => `<div class="lever" data-lever="${s.key}"><div class="lever__h">${s.label} <span class="kind kind--${s.kind}">${s.kind}</span></div><label class="range"><span class="sr-only">${s.label}</span><input type="range" data-slider="${s.st}" min="0" max="100" step="1"><output data-slider-out="${s.st}"></output></label><p class="lever__fx">${F.esc(s.note)}</p></div>`).join('')}</aside></div><div data-view="rep-rest"></div>`,
    sure: '<div data-view="sure"></div>',
  };
  $('#main').innerHTML = SECTIONS.map((s, i) => `<section class="sec sec--${s.id}" id="sec-${s.id}" data-sec="${s.id}" aria-labelledby="t-${s.id}" tabindex="-1"><p class="eyebrow">${icon(s.id)}<span>${i + 1} · ${s.eyebrow}</span></p>${frames[s.id]}</section>`).join('');
  $('#dock').innerHTML = SECTIONS.map((s, i) => `<button type="button" data-goto="${s.id}" aria-label="Section ${i + 1}: ${s.eyebrow}">${icon(s.id)}<span>${s.nav}</span></button>`).join('');
  $('#scaleSeg').innerHTML = SCALES.map((s) => `<button type="button" role="radio" aria-checked="false" data-scale="${s.id}"><span class="long">${s.label}</span><span class="short">${s.short}</span></button>`).join('');
}

// ---------------------------------------------------------------- rendering
function fill(sel, html) {
  const el = $(sel);
  if (!el) return;
  const act = document.activeElement, key = act && el.contains(act) ? act.dataset.fkey : null;
  const open = new Set($$('details[open]', el).map((x) => x.dataset.key)), had = new Set($$('details', el).map((x) => x.dataset.key));
  el.innerHTML = html;
  for (const x of $$('details', el)) if (had.has(x.dataset.key)) x.open = open.has(x.dataset.key);
  if (key) { const again = el.querySelector(`[data-fkey="${key}"]`); if (again) again.focus({ preventScroll: true }); }
}
const widthOf = (sel) => { const el = $(sel); return el ? Math.floor(el.getBoundingClientRect().width) : 320; };

function pileSize() {
  const w = widthOf('[data-stage="pile"]');
  const top = $('[data-stage="pile"]').getBoundingClientRect().top + scrollY;
  return { width: w, height: w < 620 ? 660 : Math.round(Math.max(360, Math.min(560, innerHeight - top - 86))) };
}
function drawPile(ratio = 1, settled = true) {
  const { width, height } = pileSize();
  const out = renderPiles({ ...d, scaleNoun: SCALES.find((s) => s.id === state.scale).noun }, { width, height, ratio, settled });
  const st = $('[data-stage="pile"]');
  st.innerHTML = out.svg; st.style.height = height + 'px';
}
function animatePile(fromN) {
  cancelAnimationFrame(ui.pileAnim);
  const toN = d.households;
  if (!fromN || fromN === toN || reduced()) { drawPile(1, true); return; }
  const t0 = performance.now(), dur = 900, l0 = Math.log(fromN / toN);
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    if (t >= 1) { drawPile(1, true); return; }
    drawPile(Math.exp(l0 * (1 - e)), false);
    ui.pileAnim = requestAnimationFrame(step);
  };
  ui.pileAnim = requestAnimationFrame(step);
}

function resStrip() {
  const H = headlines(d), y = d.replication.focus ? d.replication.focus.run.completeYear : null;
  const chip = (sec, label, v) => `<button type="button" data-goto="${sec}"><span>${label}</span><b>${v}</b></button>`;
  $('#resStrip').innerHTML = chip('pile', 'Concrete', F.massShort(H.concreteKg).text) + chip('pile', 'Steel', F.massShort(H.steelKg).text) + chip('pile', 'Copper', F.massShort(H.copperKg).text)
    + chip('power', 'Power', F.energy(H.electricityKWh).text + '/yr') + chip('work', 'Work', F.hours(H.totalHours).text.replace(' hours', ' h'))
    + chip('robots', 'Robots', F.countShort(H.fleet, 3)) + chip('rep', 'Whole build done', F.year(y));
}

function syncControls() {
  for (const b of $$('[data-scale]')) b.setAttribute('aria-checked', String(b.dataset.scale === state.scale));
  $('#yearsOut').textContent = `${state.years} years`;
  $('#yearsDown').disabled = state.years <= YEARS.min; $('#yearsUp').disabled = state.years >= YEARS.max;
  const yr = $('#yearsRange'); if (document.activeElement !== yr) yr.value = state.years;
  $('#yearsRangeOut').textContent = `${state.years} years`;
  const tm = $('#timber'); if (document.activeElement !== tm) tm.value = Math.round(state.timber * 100);
  $('#timberOut').textContent = `${Math.round(state.timber * 100)}% of floor area`;
  for (const b of $$('[data-toggle]')) b.setAttribute('aria-checked', String(!!state[b.dataset.toggle]));
  for (const b of $$('[data-scrap]')) b.setAttribute('aria-checked', String(Number(b.dataset.scrap) === state.scrap));
  const fx = leverTexts(d);
  for (const el of $$('[data-fx]')) el.textContent = fx[el.dataset.fx] || '';
  const foc = d.replication.focus;
  for (const s of SLIDERS) {
    const inp = $(`[data-slider="${s.st}"]`), own = foc && foc.def[s.key] !== undefined ? foc.def[s.key] : s.central;
    const v = state[s.st] ?? own;
    if (document.activeElement !== inp) inp.value = toSlider(s, v);
    const txt = s.key === 'factoryOutputPerYear' ? F.count(v, 2) + ' a year' : `${F.sig(v, 3)} ${s.unit}`;
    $(`[data-slider-out="${s.st}"]`).innerHTML = `${txt}${state[s.st] === null ? ' <em>scenario\'s own</em>' : ''}`;
    inp.setAttribute('aria-valuetext', txt);
  }
}
const toSlider = (s, v) => Math.round((s.log ? Math.log(v / s.min) / Math.log(s.max / s.min) : (v - s.min) / (s.max - s.min)) * 100);
function fromSlider(s, pos) {
  const t = pos / 100;
  if (s.log) { const v = s.min * Math.pow(s.max / s.min, t), p = Math.pow(10, Math.floor(Math.log10(v))); return Math.round(v / p * 10) / 10 * p; }
  return Math.round((s.min + t * (s.max - s.min)) / s.step) * s.step;
}

function drawRep() {
  const w = widthOf('[data-view="rep"]');
  const html = viewReplicate(d, w, ui), cut = html.indexOf('<div data-chart="rep">');
  fill('[data-view="rep-head"]', html.slice(0, cut));
  const cut2 = html.indexOf('<!--rest-->');
  fill('[data-view="rep"]', html.slice(cut, cut2));
  fill('[data-view="rep-rest"]', html.slice(cut2));
  const g = chartGeom(d, w), sc = $('#scrub');
  sc.min = g.start; sc.max = g.end;
  if (ui.playYear !== null) ui.playYear = Math.min(g.end, Math.max(g.start, ui.playYear));
  setPlayhead(ui.playYear ?? g.end, false);
}
function setPlayhead(year, fromInput) {
  const w = widthOf('[data-view="rep"]'), g = updatePlay($('[data-view="rep"]'), d, w, year);
  if (!fromInput) $('#scrub').value = year;
  $('#scrubOut').textContent = String(Math.floor(Math.min(year, g.end)));
  $('#scrub').setAttribute('aria-valuetext', String(Math.floor(year)));
}
function play(on) {
  cancelAnimationFrame(ui.raf);
  ui.playing = on;
  const btn = $('#playBtn'); btn.textContent = on ? '❚❚' : '▶'; btn.setAttribute('aria-label', on ? 'Pause the timeline' : 'Play the timeline');
  if (!on) return;
  const g = chartGeom(d, widthOf('[data-view="rep"]'));
  if (ui.playYear === null || ui.playYear >= g.end - 0.01) ui.playYear = g.start;
  const perYear = reduced() ? 0 : 1 / 3.2;          // seconds of wall time per model year
  let last = performance.now();
  const tick = (now) => {
    const g2 = chartGeom(d, widthOf('[data-view="rep"]'));
    ui.playYear = perYear ? ui.playYear + (now - last) / 1000 / perYear : Math.floor(ui.playYear) + (now - last > 450 ? 1 : 0);
    if (!perYear && now - last <= 450) { ui.raf = requestAnimationFrame(tick); return; }
    last = now;
    if (ui.playYear >= g2.end) { ui.playYear = null; setPlayhead(g2.end, false); play(false); return; }
    setPlayhead(ui.playYear, false);
    ui.raf = requestAnimationFrame(tick);
  };
  ui.raf = requestAnimationFrame(tick);
}

function render(prev) {
  d = derive(state);
  know = knowEntries(d);
  document.body.dataset.scale = state.scale;
  fill('[data-view="pile-head"]', viewPileHead(d));
  fill('[data-view="pile-foot"]', viewPileFoot(d));
  if (!prev || prev.scale !== state.scale) animatePile(prev ? householdsAt(prev.scale) : null); else drawPile(1, true);
  fill('[data-view="make"]', viewMake(d, widthOf('[data-view="make"]')));
  fill('[data-view="power"]', viewPower(d));
  fill('[data-view="work"]', viewWork(d));
  fill('[data-view="robots"]', viewRobots(d, Math.min(620, widthOf('[data-view="robots"]'))));
  drawRep();
  fill('[data-view="sure"]', viewSure(d, know));
  resStrip();
  syncControls();
  document.body.dataset.status = 'ready';
}
function set(patch, { silent = false } = {}) {
  const prev = state;
  state = normalise({ ...state, ...patch });
  const h = encodeHash(state);
  if (location.hash !== h) history.replaceState(null, '', h);
  if (!silent) render(prev);
}

// ---------------------------------------------------------------- popover and tooltip
function openKnow(btn) {
  const k = know.find((x) => x.id === btn.dataset.know), pop = $('#pop');
  if (!k) return;
  pop.innerHTML = `<button type="button" class="pop__x" aria-label="Close">×</button><p class="pop__t">How we know</p><h4>${F.esc(k.title)}</h4><p class="pop__v">${k.value}</p><p>${k.formula}</p>${k.weak ? `<p class="note">${k.weak}</p>` : ''}<p class="pop__src">${k.links}</p><button type="button" class="mini" data-know-more="${k.id}">Formula and sources in section 7 ↓</button>`;
  pop.hidden = false;
  const r = btn.getBoundingClientRect(), pw = Math.min(380, innerWidth - 24);
  pop.style.width = pw + 'px';
  pop.style.left = Math.max(12, Math.min(innerWidth - pw - 12, r.left + r.width / 2 - pw / 2)) + scrollX + 'px';
  const ph = pop.offsetHeight, below = r.bottom + 8 + ph < innerHeight || r.top < ph + 16;
  pop.style.top = (below ? r.bottom + 8 : r.top - ph - 8) + scrollY + 'px';
  pop._from = btn; btn.setAttribute('aria-expanded', 'true');
  $('.pop__x', pop).focus({ preventScroll: true });
}
function closeKnow(refocus = true) {
  const pop = $('#pop'); if (pop.hidden) return;
  pop.hidden = true;
  const b = pop._from && document.querySelector(`[data-fkey="${pop._from.dataset.fkey}"]`);
  if (b) { b.removeAttribute('aria-expanded'); if (refocus) b.focus({ preventScroll: true }); }
}
function goto(id, { focus = true } = {}) {
  const el = document.getElementById(id.startsWith('know-') ? id : 'sec-' + id);
  if (!el) return;
  el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  if (focus) el.focus({ preventScroll: true });
}
function tipFor(el, show) {
  const t = $('#tip');
  if (!show || !el) { t.hidden = true; return; }
  t.textContent = el.dataset.tip; t.hidden = false;
  const r = el.getBoundingClientRect(), tw = t.offsetWidth;
  t.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + scrollX + 'px';
  t.style.top = (r.top - t.offsetHeight - 8 < 0 ? r.bottom + 8 : r.top - t.offsetHeight - 8) + scrollY + 'px';
}

// ---------------------------------------------------------------- events
function wire() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-goto]');
    if (!e.target.closest('#pop') && !e.target.closest('[data-know]')) closeKnow(false);
    if (!t) return;
    const ds = t.dataset;
    if (ds.scale) set({ scale: ds.scale });
    else if (ds.goto) goto(ds.goto);
    else if (ds.know) openKnow(t);
    else if (ds.knowMore) { closeKnow(false); const det = $('details[data-key="sure-know"]'); if (det) det.open = true; goto('know-' + ds.knowMore); }
    else if (t.classList.contains('pop__x')) closeKnow();
    else if (ds.toggle) set({ [ds.toggle]: !state[ds.toggle] });
    else if (ds.scrap !== undefined) set({ scrap: Number(ds.scrap) });
    else if (ds.mix) set({ mix: ds.mix });
    else if (ds.href) set({ h: ds.hval === '' ? null : Number(ds.hval) });
    else if (ds.scenario) set({ sc: ds.scenario });
    else if (ds.tesla !== undefined) { ui.tesla = Number(ds.tesla); drawRep(); }
    else if (t.id === 'yearsDown') set({ years: state.years - (e.shiftKey ? 5 : 1) });
    else if (t.id === 'yearsUp') set({ years: state.years + (e.shiftKey ? 5 : 1) });
    else if (t.id === 'playBtn') play(!ui.playing);
    else if (t.id === 'resetSliders') set({ h: null, g: null, f: null, p: null, l: null });
    else if (t.id === 'themeBtn') cycleTheme();
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'yearsRange') set({ years: Number(t.value) });
    else if (t.id === 'timber') set({ timber: Number(t.value) / 100 });
    else if (t.dataset.slider) { const s = SLIDERS.find((x) => x.st === t.dataset.slider); set({ [s.st]: fromSlider(s, Number(t.value)) }); }
    else if (t.id === 'scrub') { play(false); ui.playYear = Number(t.value); setPlayhead(ui.playYear, true); }
  });
  // radio groups: arrow keys move and select
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeKnow(); tipFor(null, false); return; }
    const r = e.target.closest && e.target.closest('[role="radio"]');
    if (!r || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const group = [...r.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')], i = group.indexOf(r);
    const n = group[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + group.length) % group.length];
    e.preventDefault(); n.focus(); n.click();
    const again = n.dataset.fkey && document.querySelector(`[data-fkey="${n.dataset.fkey}"]`); if (again) again.focus({ preventScroll: true });
  });
  for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); tipFor(el, !!el); });
  for (const ev of ['pointerout', 'focusout']) document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest('[data-tip]')) tipFor(null, false); });
  addEventListener('hashchange', () => { const next = decodeHash(location.hash); if (encodeHash(next) !== encodeHash(state)) { const prev = state; state = next; render(prev); } });
  let rt = 0, lastW = innerWidth;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; render(state); } }, 150); });
  // dock: mark the section in view; autoplay the timeline the first time it is seen
  let played = false;
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const id = en.target.dataset.sec;
      for (const b of $$('#dock [data-goto]')) b.setAttribute('aria-current', b.dataset.goto === id ? 'true' : 'false');
      if (id === 'rep' && !played && !reduced() && !/[?&]still\b/.test(location.search)) { played = true; play(true); }
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  for (const s of $$('.sec')) io.observe(s);
}
function cycleTheme() {
  const cur = document.documentElement.dataset.theme || 'auto', next = cur === 'auto' ? 'dark' : cur === 'dark' ? 'light' : 'auto';
  if (next === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = next;
  try { if (next === 'auto') localStorage.removeItem('build-theme'); else localStorage.setItem('build-theme', next); } catch { /* private mode */ }
  themeLabel();
}
function themeLabel() { const cur = document.documentElement.dataset.theme || 'auto'; const b = $('#themeBtn'); b.textContent = cur === 'auto' ? 'Theme: auto' : cur === 'dark' ? 'Theme: night' : 'Theme: day'; b.setAttribute('aria-label', `Colour theme: ${cur}. Change theme`); }

shell();
themeLabel();
wire();
render(null);
history.replaceState(null, '', encodeHash(state));
window.__build = { get state() { return state; }, get d() { return d; }, set, headlines: () => headlines(d), DEFAULT_STATE, R };
