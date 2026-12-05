// Reference Homes page. Lists whatever buildings/index.js registers, one tab each, and for each:
// the exploded view, the section with clickable floors, floor plans, unit plans, the computed
// area schedule and the validator's findings. No build step; relative paths only.
import { buildings, broken } from './buildings/index.js';
import { PLAN_CSS, renderUnit, renderFloor, renderSection, renderAxon, renderSchedule, renderSun, routeStops } from './plan.js';
import { validateBuilding, voteOf } from './validate.js';
import { tierHtml } from './tiers.js';
import { resolveBuilding, fmtM2, fmtSqft, PRIVATE_TARGET, COMMONS_TARGET } from './schema.js';
import { programmeReport, programmeHtml } from './programme.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const both = (m2, d = 1) => `${fmtM2(m2, d)} m² <small>${fmtSqft(m2)} sq ft</small>`;

document.head.appendChild(Object.assign(document.createElement('style'), { textContent: PLAN_CSS }));

// ---------------------------------------------------------------- theme
const themeBtn = $('#themeBtn');
const themes = ['auto', 'light', 'dark'];
function setTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { t === 'auto' ? localStorage.removeItem('homes-theme') : localStorage.setItem('homes-theme', t); } catch {}
  themeBtn.textContent = `Theme: ${t}`;
  themeBtn.setAttribute('aria-label', `Colour theme: ${t === 'auto' ? 'follow system' : t}. Change theme`);
}
themeBtn.addEventListener('click', () => setTheme(themes[(themes.indexOf(document.documentElement.dataset.theme || 'auto') + 1) % 3]));
setTheme(document.documentElement.dataset.theme || 'auto');

// ---------------------------------------------------------------- tooltip and readout
const tip = $('#tip');
function describe(el) {
  const d = el.dataset, a = Number(d.area);
  return { name: d.name, unit: d.unit, area: a, dims: d.dims, note: d.note };
}
function showTip(el, x, y) {
  const d = describe(el);
  tip.innerHTML = `<b>${esc(d.name)}</b>${d.unit ? `<span>${esc(d.unit)}</span><br>` : ''}${fmtM2(d.area)} m² · ${fmtSqft(d.area)} sq ft${d.dims ? `<br>${esc(d.dims)}` : ''}${d.note ? `<i>${esc(d.note)}</i>` : ''}`;
  tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 14))}px`;
  tip.style.top = `${y + r.height + 24 > window.innerHeight ? Math.max(8, y - r.height - 12) : y + 18}px`;
}
const hideTip = () => { tip.hidden = true; };
function readoutText(el) {
  const d = describe(el);
  return `<strong>${esc(d.name)}</strong>${d.unit ? ` (${esc(d.unit)})` : ''}: ${fmtM2(d.area)} m², ${fmtSqft(d.area)} sq ft${d.dims ? `, ${esc(d.dims)}` : ''}${d.note ? `. ${esc(d.note)}` : ''}`;
}

// ---------------------------------------------------------------- zoomable drawing
/**
 * A drawing that re-renders to its container width and can be zoomed and panned.
 * render(opts) -> SVG string; opts.width is the pixel width to lay labels out for.
 */
function createViewer({ render, label, zoom = true, onPick, maxVh = 0.86 }) {
  const root = h(`<div class="viewer sheet-frame"><div class="viewer__stage" tabindex="0" role="group" aria-label="${esc(label)}${zoom ? '. Use plus and minus to zoom, arrow keys to move, 0 to reset' : ''}"></div><div class="viewer__bar"><p class="readout" aria-live="polite">&nbsp;</p>${zoom ? `<div class="viewer__zoom"><button class="btn btn--icon" type="button" data-z="in" aria-label="Zoom in">+</button><button class="btn btn--icon" type="button" data-z="out" aria-label="Zoom out">&minus;</button><button class="btn btn--icon" type="button" data-z="reset" aria-label="Reset zoom">1:1</button></div>` : ''}</div></div>`);
  const stage = $('.viewer__stage', root);
  const readout = $('.readout', root);
  let base = null;      // sheet view box at zoom 1, in metres: {x, y, w, h}
  let k = 1, cx = 0, cy = 0, renderedK = 1, svg = null, lastW = 0, timer = 0, sticky = null;

  const viewW = () => base.w / k;
  const aspect = () => base.h / base.w;
  function clamp() {
    const w = viewW(), hh = w * aspect();
    cx = Math.min(base.x + base.w - w / 2, Math.max(base.x + w / 2, cx));
    cy = Math.min(base.y + base.h - hh / 2, Math.max(base.y + hh / 2, cy));
  }
  function applyView() {
    if (!svg || !base) return;
    clamp();
    const w = viewW(), hh = w * aspect();
    svg.setAttribute('viewBox', `${(cx - w / 2) * 100} ${(cy - hh / 2) * 100} ${w * 100} ${hh * 100}`);
    stage.classList.toggle('is-zoomed', k > 1.01);
  }
  function draw(force) {
    const W = Math.round(stage.clientWidth || root.clientWidth);
    if (!W) return;
    if (!force && W === lastW && Math.abs(renderedK - k) / k < 0.12) { applyView(); return; }
    lastW = W;
    const maxH = Math.round(window.innerHeight * maxVh);
    if (!base || force === 'base' || k === 1) {
      const tmp = h(`<div>${render({ width: W, maxHeight: maxH })}</div>`).firstElementChild;
      const [x, y, w, hh] = tmp.dataset.vb.split(' ').map(Number);
      const fresh = !base;
      base = { x, y, w, h: hh };
      if (fresh || k === 1) { cx = x + w / 2; cy = y + hh / 2; }
      stage.style.height = `${Math.min(maxH, Math.round((W * hh) / w))}px`;
      if (k === 1) { mount(tmp); renderedK = 1; applyView(); return; }
    }
    mount(h(`<div>${render({ width: W * k, maxHeight: maxH * k })}</div>`).firstElementChild);
    renderedK = k;
    applyView();
  }
  function mount(el) {
    const keep = sticky && sticky.dataset.name;
    stage.replaceChildren(el);
    svg = el;
    sticky = null;
    if (keep) { sticky = [...svg.querySelectorAll('.hit')].find((q) => q.dataset.name === keep) || null; if (sticky) sticky.classList.add('is-on'); }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(() => draw(), 170); };
  function zoomAt(factor, px, py) {
    if (!base) return;
    const r = stage.getBoundingClientRect();
    const fx = px == null ? 0.5 : (px - r.left) / r.width, fy = py == null ? 0.5 : (py - r.top) / r.height;
    const w0 = viewW(), h0 = w0 * aspect();
    const mx = cx - w0 / 2 + fx * w0, my = cy - h0 / 2 + fy * h0;
    k = Math.min(10, Math.max(1, k * factor));
    const w1 = viewW(), h1 = w1 * aspect();
    cx = mx - fx * w1 + w1 / 2; cy = my - fy * h1 + h1 / 2;
    applyView(); later();
  }
  function panBy(dxPx, dyPx) {
    const r = stage.getBoundingClientRect();
    cx -= (dxPx / r.width) * viewW(); cy -= (dyPx / r.height) * viewW() * aspect();
    applyView();
  }
  if (zoom) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-z]');
      if (!b) return;
      if (b.dataset.z === 'reset') { k = 1; draw(true); } else zoomAt(b.dataset.z === 'in' ? 1.6 : 1 / 1.6);
    });
    stage.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey) && k <= 1.01) return; // let the page scroll until the drawing is zoomed
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
      else panBy(-e.deltaX, -e.deltaY);
    }, { passive: false });
    stage.addEventListener('dblclick', (e) => zoomAt(1.8, e.clientX, e.clientY));
    const ptrs = new Map();
    let pinch = 0, moved = 0;
    stage.addEventListener('pointerdown', (e) => {
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const prev = ptrs.get(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch > 0 && d > 0) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = d; moved = 9;
        e.preventDefault();
      } else if (ptrs.size === 1 && k > 1.01 && (e.pointerType !== 'mouse' || e.buttons === 1)) {
        moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]);
        if (moved > 4) { stage.classList.add('is-drag'); try { stage.setPointerCapture(e.pointerId); } catch {} panBy(e.clientX - prev[0], e.clientY - prev[1]); hideTip(); }
      }
    });
    const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0; stage.classList.remove('is-drag'); if (moved > 4) later(); };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('keydown', (e) => {
      if (e.target !== stage) return;
      const step = 60;
      if (e.key === '+' || e.key === '=') zoomAt(1.4);
      else if (e.key === '-' || e.key === '_') zoomAt(1 / 1.4);
      else if (e.key === '0') { k = 1; draw(true); }
      else if (e.key === 'ArrowLeft') panBy(step, 0); else if (e.key === 'ArrowRight') panBy(-step, 0);
      else if (e.key === 'ArrowUp') panBy(0, step); else if (e.key === 'ArrowDown') panBy(0, -step);
      else return;
      e.preventDefault();
    });
    // a tap that was not a drag selects what is under it
    stage.addEventListener('click', (e) => { if (moved > 4) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  // hover, tap and focus on rooms; click on levels
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const hit = e.target.closest?.('.hit');
    if (hit) showTip(hit, e.clientX, e.clientY); else hideTip();
  });
  stage.addEventListener('pointerleave', hideTip);
  stage.addEventListener('click', (e) => {
    const lvl = e.target.closest?.('.sec-lv');
    if (lvl && onPick) { onPick(lvl.dataset.floor); return; }
    const hit = e.target.closest?.('.hit');
    if (sticky) sticky.classList.remove('is-on');
    sticky = hit || null;
    if (hit) { hit.classList.add('is-on'); readout.innerHTML = readoutText(hit); } else readout.innerHTML = '&nbsp;';
  });
  stage.addEventListener('focusin', (e) => { const hit = e.target.closest?.('.hit'); if (hit) readout.innerHTML = readoutText(hit); });
  stage.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const lvl = e.target.closest?.('.sec-lv');
    if (lvl && onPick) { e.preventDefault(); onPick(lvl.dataset.floor); }
  });
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (Math.round(stage.clientWidth) !== lastW) { k = 1; draw(true); } }, 120); }).observe(root);
  return { el: root, readout, redraw: () => { draw(true); }, reset: () => { k = 1; base = null; draw(true); } };
}

function toggle(label, pressed, onChange, title) {
  const b = h(`<button class="btn" type="button" aria-pressed="${pressed}"${title ? ` title="${esc(title)}"` : ''}>${esc(label)}</button>`);
  b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); onChange(v); });
  return b;
}
function picker(items, current, onPick, label) {
  const wrap = h(`<div class="pick" role="group" aria-label="${esc(label)}"></div>`);
  for (const it of items) {
    const b = h(`<button class="btn" type="button" aria-pressed="${it.id === current}" data-id="${esc(it.id)}"${it.title ? ` title="${esc(it.title)}"` : ''}>${esc(it.label)}${it.badge ? ` <span class="vote-badge">${esc(it.badge)}</span>` : ''}</button>`);
    b.addEventListener('click', () => { for (const q of wrap.children) q.setAttribute('aria-pressed', q === b); onPick(it.id); });
    wrap.appendChild(b);
  }
  wrap.select = (id) => { for (const q of wrap.children) q.setAttribute('aria-pressed', q.dataset.id === id); };
  return wrap;
}

// ---------------------------------------------------------------- one building
function buildPanel(b) {
  const model = resolveBuilding(b);
  const { errors, warnings, metrics, sun: sunResult, tiers } = validateBuilding(b);
  const starts = [];
  const sch = model.schedule;
  const el = h('<div></div>');
  const state = {
    floor: (model.floors.find((f) => f.units.length) || model.floors[0]).id,
    unit: [...model.units.keys()][0] || null,
    fl: { furniture: true, daylight: false, route: null, grid: true, rooms: false, sight: false, level: null, state: null },
    un: { furniture: true, dims: false, daylight: false, route: null, sight: false },
    cut: model.sections[0]?.id || null,
  };
  const hasUnits = model.units.size > 0;
  const pOk = Math.abs(sch.perHousehold.private - PRIVATE_TARGET) / PRIVATE_TARGET <= 0.01 && !errors.some((e) => e.rule === 'private-area');
  const cOk = Math.abs(sch.perHousehold.commons - COMMONS_TARGET) / COMMONS_TARGET <= 0.02;
  const verdict = (ok) => (ok ? '<span class="ok">within the rule</span>' : '<span class="bad">outside the rule</span>');

  // ---- hero
  const hero = h(`<section class="hero" aria-labelledby="h-${b.id}">
    <div class="hero__draw"></div>
    <div class="hero__text">
      <p class="phase">${esc(model.phase || 'Reference building')}</p>
      <h2 id="h-${b.id}">${esc(model.name)}</h2>
      <p class="tagline">${esc(model.tagline)}</p>
      <p class="desc">${esc(model.description)}</p>
      <dl class="facts">
        ${model.civic ? `<div><dt>A civic building</dt><dd>${fmtM2(sch.total.commons, 0)} m²<small>${fmtSqft(sch.total.commons)} sq ft of rooms for the district, outside the household budgets</small></dd></div>
        <div><dt>Gross floor area</dt><dd>${fmtM2(sch.total.gia, 0)} m²<small>${fmtSqft(sch.total.gia)} sq ft on ${model.levels.length} levels${sch.total.openCirculation > 0.5 ? `, ${fmtM2(sch.total.enclosed, 0)} m² of it enclosed` : ''} · net to gross ${(sch.netToGross * 100).toFixed(0)}%</small></dd></div>` : `<div><dt>Homes</dt><dd>${sch.households}<small>${sch.residents} people on ${model.levels.length} levels</small></dd></div>
        <div><dt>Private, per household</dt><dd>${fmtM2(sch.perHousehold.private)} m²<small>${fmtSqft(sch.perHousehold.private)} sq ft · ${verdict(pOk)}</small></dd></div>
        <div><dt>Shared rooms, per household</dt><dd>${fmtM2(sch.perHousehold.commons)} m²<small>${fmtSqft(sch.perHousehold.commons)} sq ft · ${verdict(cOk)}${tiers.declared && tiers.perHousehold ? ` · residents’ ${fmtM2(tiers.perHousehold.residents)} + open ${fmtM2(tiers.perHousehold.open)}` : ''}</small></dd></div>
        <div><dt>Terraces and gardens, per household</dt><dd>${fmtM2(sch.perHousehold.outdoor)} m²<small>${fmtSqft(sch.perHousehold.outdoor)} sq ft, on top of the rule</small></dd></div>
        ${sch.total.openCirculation > 0.5
    ? `<div><dt>Gross floor, per household</dt><dd>${fmtM2(sch.perHousehold.gia)} m²<small>${fmtSqft(sch.perHousehold.gia)} sq ft with lifts, stairs, corridors, plant and ${fmtM2(sch.perHousehold.openCirculation)} m² of roofed open-air decks · enclosed gross ${fmtM2(sch.perHousehold.enclosed)} m²</small></dd></div>`
    : `<div><dt>Enclosed gross, per household</dt><dd>${fmtM2(sch.perHousehold.gia)} m²<small>${fmtSqft(sch.perHousehold.gia)} sq ft with lifts, stairs, corridors and plant · ${fmtM2(sch.perPerson.gia)} m² per person</small></dd></div>`}
        <div><dt>Floor plate</dt><dd>${fmtM2(sch.plateMax, 0)} m²<small>${fmtSqft(sch.plateMax)} sq ft · net to gross ${(sch.netToGross * 100).toFixed(0)}%</small></dd></div>`}
      </dl>
    </div></section>`);
  const pickFloor = (id) => {
    state.floor = id; state.fl.level = null; state.fl.state = null;
    updateVariantPick();
    floorPick.select(id);
    updateFloorSide();
    floorView.reset();
    for (const btn of floorList.querySelectorAll('button')) btn.setAttribute('aria-current', btn.dataset.id === id);
    axon.redraw(); section.redraw();
    $('#plans-' + b.id, el).scrollIntoView({ block: 'start' });
  };
  const axon = createViewer({ label: `Exploded view of ${model.name}`, zoom: false, onPick: pickFloor, maxVh: 0.8, render: (o) => renderAxon(b, { ...o, active: state.floor, title: false }) });
  $('.hero__draw', hero).append(axon.el);
  el.append(hero);

  // ---- the stack
  const stack = h(`<section class="sec" aria-labelledby="s-${b.id}"><h2 id="s-${b.id}">The stack</h2><p class="sec-lede">Every level, to scale. Choose a level in the section or the list to see its plan.</p><div class="stack"><div class="stack__draw"></div><ol class="floorlist" reversed></ol></div></section>`);
  const section = createViewer({ label: `Section of ${model.name}`, zoom: false, onPick: pickFloor, maxVh: 0.9, render: (o) => renderSection(b, { ...o, active: state.floor, cut: state.cut }) });
  if (model.sections.length > 1) $('.stack__draw', stack).append(picker(model.sections.map((q) => ({ id: q.id, label: q.name || q.id })), state.cut, (id) => { state.cut = id; section.reset(); }, 'Section cut'));
  $('.stack__draw', stack).append(section.el);
  const floorList = $('.floorlist', stack);
  for (const fl of model.floors.slice().sort((p, q) => q.from - p.from)) {
    const li = h(`<li><button type="button" data-id="${esc(fl.id)}" aria-current="${fl.id === state.floor}"><span class="lv">${fl.n > 1 ? (fl.every > 1 ? fl.levelList.join(', ') : `${fl.from}–${fl.to}`) : fl.from === 0 ? 'Ground' : `Level ${fl.from}`}</span><span><span class="nm">${esc(fl.name)}</span><span class="ds">${esc(fl.description)}</span></span></button></li>`);
    $('button', li).addEventListener('click', () => pickFloor(fl.id));
    floorList.append(li);
  }
  el.append(stack);

  // ---- floor plans
  const plans = h(`<section class="sec" id="plans-${b.id}" aria-labelledby="p-${b.id}"><h2 id="p-${b.id}">Floor plans</h2><p class="sec-lede">Hover or tap a room for its name, area and size. Pinch, or use the buttons, to zoom; more labels appear as you go in.</p></section>`);
  const floorPick = picker(model.floors.slice().sort((p, q) => p.from - q.from).map((f) => ({ id: f.id, label: f.name })), state.floor, pickFloor, 'Floor');
  const curRoute = () => model.routes.find((r) => r.id === state.fl.route) || null;
  const floorView = createViewer({
    label: 'Floor plan',
    render: (o) => renderFloor(b, state.floor, { ...o, furniture: state.fl.furniture, daylight: state.fl.daylight, grid: state.fl.grid, route: state.fl.route || false, sight: state.fl.sight, rooms: state.fl.rooms ? true : undefined, level: state.fl.level, state: state.fl.state }),
  });
  const ftools = h('<div class="toolbar" role="group" aria-label="What the floor plan shows"></div>');
  ftools.append(
    toggle('Furniture', true, (v) => { state.fl.furniture = v; floorView.redraw(); }),
    toggle('Room names', false, (v) => { state.fl.rooms = v; floorView.redraw(); }, 'Name the rooms inside every home (they also appear when you zoom in)'),
    toggle('Daylight', false, (v) => { state.fl.daylight = v; floorView.redraw(); }, 'Shade everything more than 6 m from a window'),
    toggle('Structural grid', true, (v) => { state.fl.grid = v; floorView.redraw(); }),
  );
  if (model.floors.some((f) => f.sightlines.length)) ftools.append(toggle('Sightlines', false, (v) => { state.fl.sight = v; floorView.redraw(); updateFloorSide(); }, 'What can be seen from where: declared lines of sight, cast through windows'));
  // every route of the building, one at a time; choosing one jumps to the floor it starts on
  const routePick = model.routes.length ? picker([{ id: '', label: 'No route' }, ...model.routes.map((r) => ({ id: r.id, label: r.name }))], '', (id) => {
    state.fl.route = id || null;
    const r = curRoute();
    if (r && !r.stops.some((st) => st.floor === state.floor) && r.stops[0]?.floor) { state.floor = r.stops[0].floor; state.fl.level = null; state.fl.state = null; floorPick.select(state.floor); updateVariantPick(); for (const btn of floorList.querySelectorAll('button')) btn.setAttribute('aria-current', btn.dataset.id === state.floor); floorView.reset(); axon.redraw(); section.redraw(); } else floorView.redraw();
    updateFloorSide();
  }, 'A day in the life: choose a route') : null;
  if (routePick) routePick.classList.add('pick--routes');
  // a floor type that differs by level, or has a second state (the yearly re-fit), gets its own picker
  const variantWrap = h('<div class="variant"></div>');
  function updateVariantPick() {
    const fl = model.floors.find((f) => f.id === state.floor);
    variantWrap.replaceChildren();
    if (fl.variants.length && fl.n > 1) {
      const lv = fl.levelList.filter((l) => fl.variants.some((v) => { const r = Array.isArray(v.levels) ? v.levels : [v.levels ?? v.level, v.levels ?? v.level]; return l >= r[0] && l <= r[1]; }));
      variantWrap.append(picker([{ id: '', label: 'Typical level' }, ...lv.map((l) => ({ id: String(l), label: `Level ${l}` }))], state.fl.level == null ? '' : String(state.fl.level), (id) => { state.fl.level = id === '' ? null : Number(id); floorView.redraw(); updateFloorSide(); }, 'Level of this floor type'));
    }
    if (fl.states.length) {
      // a state the residents voted in is their choice: the picker says so, and each voted state carries its badge
      const voted = fl.states.some((q) => q.voted != null);
      if (voted) variantWrap.append(h('<p class="pick-label pick-label--vote">The residents’ choice <small>this floor’s rooms are theirs to re-fit by vote</small></p>'));
      const pk = picker([{ id: '', label: 'As drawn' }, ...fl.states.map((q) => { const v = q.voted != null ? voteOf(q) : null; return { id: q.id, label: q.name || q.id, badge: v && v.ok ? `voted in ${v.year}` : '', title: v && v.ok ? v.text : '' }; })], state.fl.state || '', (id) => { state.fl.state = id || null; floorView.redraw(); updateFloorSide(); }, voted ? 'The residents’ choice: state of this floor' : 'State of this floor');
      if (voted) pk.classList.add('pick--vote');
      variantWrap.append(pk);
    }
  }
  const fsplit = h('<div class="split"><div class="split__main"></div><aside class="side" aria-label="About this floor"></aside></div>');
  $('.split__main', fsplit).append(floorView.el);
  const floorSide = $('.side', fsplit);
  function updateFloorSide() {
    const fl = model.floors.find((f) => f.id === state.floor), row = sch.floors.find((f) => f.id === fl.id);
    const stNow = state.fl.state ? fl.states.find((q) => q.id === state.fl.state) : null, voteNow = stNow && stNow.voted != null ? voteOf(stNow) : null;
    const tierSum = (acc) => fl.spaces.filter((q) => q.cat === 'commons' && q.access === acc).reduce((a, q) => a + q.area, 0);
    let s = `<h3>${esc(fl.name)}</h3><p>${esc(fl.description)}</p>${voteNow && voteNow.ok ? `<p class="vote-line"><span class="vote-badge">voted in ${voteNow.year}</span> ${esc(stNow.name || stNow.id)}${voteNow.by ? `, chosen by ${esc(voteNow.by)}` : ''}${voteNow.tally ? ` <small>${esc(voteNow.tally.text || `${voteNow.tally.for} for, ${voteNow.tally.against} against${voteNow.tally.abstain ? `, ${voteNow.tally.abstain} not voting` : ''}`)}</small>` : ''}</p>` : ''}<dl>`
      + `<dt>Levels</dt><dd>${fl.n > 1 ? `${fl.from} to ${fl.to}` : fl.from === 0 ? 'Ground' : fl.from}</dd><dt>Floor to floor</dt><dd>${fl.height} m</dd>`
      + (fl.units.length ? `<dt>Homes on the floor</dt><dd>${fl.units.length}</dd>` : '')
      + `<dt>Plate</dt><dd>${fmtM2(row.plate, 0)} m²</dd>`
      + (row.private ? `<dt>Private</dt><dd>${fmtM2(row.private, 0)} m²</dd>` : '') + (row.commons ? `<dt>Commons</dt><dd>${fmtM2(row.commons, 0)} m²</dd>` : '')
      + (tierSum('residents') ? `<dt>Residents’ rooms</dt><dd>${fmtM2(tierSum('residents'), 0)} m²</dd>` : '') + (tierSum('open') ? `<dt>Open rooms</dt><dd>${fmtM2(tierSum('open'), 0)} m²</dd>` : '')
      + (row.circulation ? `<dt>Lifts, stairs, corridors</dt><dd>${fmtM2(row.circulation, 0)} m²</dd>` : '')
      + (row['shared-outdoor'] + row['private-outdoor'] ? `<dt>Open air</dt><dd>${fmtM2(row['shared-outdoor'] + row['private-outdoor'], 0)} m²</dd>` : '') + '</dl>';
    const route = curRoute();
    if (route) {
      s += `<p class="route-title">${esc(route.name)}</p><ol class="route-list">`;
      routeStops(route, null).forEach((st) => {
        const here = st.floor === fl.id, name = model.floors.find((f) => f.id === st.floor)?.name || '';
        s += `<li class="${here ? '' : 'off'}"><span class="n">${st.num}</span><span class="t">${esc(st.time || '')}</span><span>${esc(st.text)}${here ? '' : ` <button type="button" class="linkbtn" data-goto="${esc(st.floor || '')}">${esc(name)}</button>`}</span></li>`;
      });
      s += '</ol>';
    }
    if (state.fl.sight && fl.sightlines.length) {
      s += '<p class="route-title">Sightlines</p><ul class="sight-list">';
      for (const r of metrics.sightlines.filter((q) => q.floor === fl.id)) s += `<li class="${r.visible ? 'yes' : 'no'}"><b>${esc(r.name)}</b> ${r.error ? esc(r.error) : r.visible ? `${Math.round(r.fraction * 100)}% of ${esc(r.toName)} seen from ${esc(r.fromName)}, from ${r.distance} m${r.below ? `, ${r.below} level${r.below > 1 ? 's' : ''} down` : ''}` : `${esc(r.toName)} cannot be seen from ${esc(r.fromName)}`}</li>`;
      s += '</ul>';
    }
    floorSide.innerHTML = s;
    for (const btn of floorSide.querySelectorAll('[data-goto]')) btn.addEventListener('click', () => { if (btn.dataset.goto) pickFloor(btn.dataset.goto); });
  }
  plans.append(floorPick, variantWrap, ftools);
  if (routePick) plans.append(h('<p class="pick-label">A day in the life</p>'), routePick);
  plans.append(fsplit);
  updateVariantPick();
  el.append(plans);

  // ---- unit plans
  let unitView = null, updateUnitSide = () => {};
  if (hasUnits) {
    const homes = h(`<section class="sec" aria-labelledby="u-${b.id}"><h2 id="u-${b.id}">The homes</h2><p class="sec-lede">Each home type, furnished to scale. A home on two levels is drawn as two plans side by side with the stair lined up. Rooms can be reached with the Tab key.</p></section>`);
    unitView = createViewer({
      label: 'Unit plan',
      render: (o) => renderUnit(b, state.unit, { ...o, furniture: state.un.furniture, dims: state.un.dims, daylight: state.un.daylight, route: state.un.route || false, sight: state.un.sight }),
    });
    const routeWrap = h('<div class="variant"></div>');
    const lifeWrap = h('<div class="life"></div>');
    const unitRoutes = () => model.units.get(state.unit).routes;
    function updateUnitRoutes() {
      const rs = unitRoutes();
      routeWrap.replaceChildren();
      if (rs.length) {
        routeWrap.append(h('<p class="pick-label">A day at home</p>'));
        const pk = picker([{ id: '', label: 'No route' }, ...rs.map((r) => ({ id: r.id, label: r.name }))], state.un.route || '', (id) => { state.un.route = id || null; unitView.redraw(); updateUnitSide(); }, 'A day at home: choose a route');
        pk.classList.add('pick--routes');
        routeWrap.append(pk);
      }
      // the "life" strip: every route of this home as a short story, readable without the plan
      let s = '';
      for (const r of rs) {
        s += `<article class="life__story"><h3>${esc(r.name)}</h3><ol>` + r.stops.map((st, i) => `<li><span class="n">${i + 1}</span>${st.time ? `<time>${esc(st.time)}</time>` : ''}<span>${esc(st.text)}</span></li>`).join('') + '</ol></article>';
      }
      lifeWrap.innerHTML = s ? `<h3 class="life__title">Life in this home</h3><div class="life__strip" tabindex="0" role="region" aria-label="Life in this home, as short stories">${s}</div>` : '';
    }
    const unitPick = picker([...model.units.values()].map((u) => ({ id: u.id, label: `${u.id} · ${u.name}` })), state.unit, (id) => { state.unit = id; state.un.route = null; updateUnitRoutes(); updateUnitSide(); unitView.reset(); }, 'Home type');
    const utools = h('<div class="toolbar" role="group" aria-label="What the unit plan shows"></div>');
    utools.append(
      toggle('Furniture', true, (v) => { state.un.furniture = v; unitView.redraw(); }),
      toggle('Dimensions', false, (v) => { state.un.dims = v; unitView.reset(); }),
      toggle('Daylight', false, (v) => { state.un.daylight = v; unitView.redraw(); }, 'Shade everything more than 6 m from a window'),
    );
    if ([...model.units.values()].some((u) => u.sightlines.length)) utools.append(toggle('Sightlines', false, (v) => { state.un.sight = v; unitView.redraw(); updateUnitSide(); }, 'Declared lines of sight inside the home, cast through windows and openings'));
    const usplit = h('<div class="split"><div class="split__main"></div><aside class="side" aria-label="About this home"></aside></div>');
    $('.split__main', usplit).append(unitView.el);
    const unitSide = $('.side', usplit);
    updateUnitSide = () => {
      const u = model.units.get(state.unit), m = metrics.units[u.id];
      const count = sch.units.find((r) => r.id === u.id)?.count || 0;
      let s = `<h3>${esc(u.name)}${u.accessible ? '<span class="tag">step-free</span>' : ''}${u.nLevels > 1 ? `<span class="tag">${u.nLevels} levels</span>` : ''}</h3><p>${esc(u.description)}</p><dl>`
        + `<dt>Private area</dt><dd>${fmtM2(u.privateArea)} m²</dd><dt></dt><dd>${fmtSqft(u.privateArea)} sq ft</dd>`
        + `<dt>Against 418.06 m²</dt><dd>${m.privateDeviation >= 0 ? '+' : '−'}${Math.abs(m.privateDeviation * 100).toFixed(2)}%</dd>`
        + `<dt>Private outdoor</dt><dd>${fmtM2(u.outdoorArea)} m²</dd><dt>People</dt><dd>${u.occupants}</dd><dt>In this building</dt><dd>${count}</dd>`
        + `<dt>Within 6 m of a window</dt><dd>${Math.round(m.litShare * 100)}%</dd><dt>Rooms lit from two sides</dt><dd>${m.dualAspect.length}</dd>`
        + `<dt>Storage</dt><dd>${(m.storageShare * 100).toFixed(1)}%</dd>${m.workTriangle ? `<dt>Kitchen work triangle</dt><dd>${m.workTriangle} m</dd>` : ''}`
        + `${m.kitchenAisle ? `<dt>Narrowest kitchen aisle</dt><dd>${m.kitchenAisle} m</dd>` : ''}<dt>Far corner to the front door</dt><dd>${m.homeTravel} m</dd><dt>Ways out</dt><dd>${m.homeExits}${m.protectedHall ? ', protected hall' : ''}</dd></dl>`;
      const r = u.routes.find((q) => q.id === state.un.route);
      if (r) {
        s += `<p class="route-title">${esc(r.name)}</p><ol class="route-list">`;
        routeStops(r, null).forEach((st) => { s += `<li><span class="n">${st.num}</span><span class="t">${esc(st.time || '')}</span><span>${esc(st.text)}</span></li>`; });
        s += '</ol>';
      } else if (!u.routes.length) s += '<p class="hint">No route has been drawn for this home yet.</p>';
      if (state.un.sight && m.sightlines.length) {
        s += '<p class="route-title">Sightlines</p><ul class="sight-list">';
        for (const q of m.sightlines) s += `<li class="${q.visible ? 'yes' : 'no'}"><b>${esc(q.name)}</b> ${q.error ? esc(q.error) : q.visible ? `${Math.round(q.fraction * 100)}% of ${esc(q.toName)} seen from ${esc(q.fromName)}, from ${q.distance} m` : `${esc(q.toName)} cannot be seen from ${esc(q.fromName)}`}</li>`;
        s += '</ul>';
      }
      unitSide.innerHTML = s;
    };
    homes.append(unitPick, utools, routeWrap, usplit, lifeWrap);
    el.append(homes);
    updateUnitRoutes();
  }

  // ---- sun
  if (sunResult.spaces.length) {
    const sunSec = h(`<section class="sec" aria-labelledby="sun-${b.id}"><h2 id="sun-${b.id}">Sun</h2><p class="sec-lede">Where the noon sun reaches the gardens and courts at midwinter, the equinox and midsummer, from the heights drawn. A simple study: shadows of this building${model.neighbours.length ? ' and its neighbours' : ' only'}.</p></section>`);
    const sunView = createViewer({ label: 'Sun study', zoom: false, maxVh: 0.7, render: (o) => renderSun(b, o) });
    sunSec.append(sunView.el);
    sunSec.append(h(`<div class="table-scroll" tabindex="0" role="region" aria-label="Shade at noon"><table class="sched"><caption>Share of each outdoor space in shade at solar noon${sunResult.assumed ? ' (latitude assumed: 45° north)' : `, latitude ${sunResult.latitude}°`}</caption><thead><tr><th scope="col">Space</th><th scope="col" class="num">Roofed over</th><th scope="col" class="num">Midwinter</th><th scope="col" class="num">Equinox</th><th scope="col" class="num">Midsummer</th><th scope="col" class="num">Sunny hours, equinox (9–15 h)</th></tr></thead><tbody>${metrics.sun.spaces.map((q) => `<tr><th scope="row">${esc(q.name)}</th><td class="num">${Math.round(q.covered * 100)}%</td><td class="num">${Math.round(q.winter * 100)}%</td><td class="num">${Math.round(q.equinox * 100)}%</td><td class="num">${Math.round(q.summer * 100)}%</td><td class="num">${q.sunnyHours} of 7</td></tr>`).join('')}</tbody></table></div>`));
    el.append(sunSec);
    starts.push(() => sunView.redraw());
  }

  // ---- schedule
  const sched = h(`<section class="sec" aria-labelledby="a-${b.id}"><h2 id="a-${b.id}">Area schedule</h2><p class="sec-lede">Computed from the geometry of the plans, never typed in.</p></section>`);
  for (const t of [...h(`<div>${renderSchedule(b)}</div>`).children]) {
    if (t.tagName === 'TABLE') { const w = h('<div class="table-scroll" tabindex="0" role="region"></div>'); w.setAttribute('aria-label', t.caption?.textContent || 'Area table'); w.append(t); sched.append(w); } else sched.append(t);
  }
  el.append(sched);

  // ---- does the space fit the people? (programme.js)
  const progSec = h(`<section class="sec" aria-labelledby="rp-${b.id}"><h2 id="rp-${b.id}">Rooms and people</h2></section>`);
  // a building that declares the two kinds of shared space shows them here: residents' rooms against the residents, open rooms against their catchments
  // phase H6: three groups (residents' rooms, neighbourhood venues from the city model, the long tail built because we can)
  const h6 = tiers.declared && (tiers.demand.length || tiers.abundance.length);
  const answer = h6 ? `${tiers.demand.length} neighbourhood venue${tiers.demand.length === 1 ? '' : 's'} from the city model · ${tiers.abundance.length} long-tail venue${tiers.abundance.length === 1 ? '' : 's'}${tiers.legacy ? ` · ${tiers.legacy} open rooms with no basis` : ''}` : null;
  progSec.append(h(programmeHtml(tiers.declared ? tiers.residents : programmeReport(model), { id: b.id, tiers: tiers.declared ? { html: tierHtml(tiers, { id: b.id }), open: tiers.open, line: tiers.summary.line, answer } : null })));
  el.append(progSec);

  // ---- checks
  const checks = h(`<section class="sec" aria-labelledby="c-${b.id}"><h2 id="c-${b.id}">Checks</h2><p class="sec-lede">What the validator measured on these plans, and anything it flagged.</p></section>`);
  const m = metrics;
  const rows = [
    ['Private area per household', `${fmtM2(m.privatePerHousehold)} m² <small>rule 418.06 ± 1%</small>`],
    ['Shared commons per household', `${fmtM2(m.commonsPerHousehold)} m² <small>rule 185.81 ± 2%</small>`],
    ...(m.tiers.declared ? [['Residents’ rooms and open rooms', `${fmtM2(m.tiers.residentsPerHousehold ?? 0)} + ${fmtM2(m.tiers.openPerHousehold ?? 0)} m² <small>per household${m.tiers.split ? `: ${Math.round(m.tiers.split.residents * 100)}% / ${Math.round(m.tiers.split.open * 100)}%` : ''}</small>`], m.tiers.demand.length || m.tiers.abundance.length
      ? ['Open venues', `${m.tiers.demand.length} + ${m.tiers.abundance.length} <small>neighbourhood venues from the city model, and long-tail venues (${fmtM2(m.tiers.abundanceArea / Math.max(1, m.households || 1))} m² per household of supply beyond measured demand)</small>`]
      : ['Open venues', `${m.tiers.venues} <small>serving about ${Number(m.tiers.neighbours).toLocaleString('en-US')} neighbours</small>`]] : []),
    ['Outdoor space per household', `${fmtM2(m.outdoorPerHousehold)} m² <small>${fmtM2(m.privateOutdoorPerHousehold)} private</small>`],
    ['Private area per person', `${fmtM2(m.privatePerPerson)} m²`],
    ['Commons per person', `${fmtM2(m.commonsPerPerson)} m²`],
    ['Outdoor space per person', `${fmtM2(m.outdoorPerPerson)} m²`],
    m.openCirculationPerHousehold > 0.05
      ? ['Gross floor per household', `${fmtM2(m.grossPerHousehold)} m² <small>with ${fmtM2(m.openCirculationPerHousehold)} m² of roofed open-air decks; enclosed gross ${fmtM2(m.enclosedPerHousehold)} m²</small>`]
      : ['Enclosed gross per household', `${fmtM2(m.grossPerHousehold)} m² <small>${fmtM2(m.grossPerPerson)} m² per person</small>`],
    ['Net to gross', `${(m.netToGross * 100).toFixed(1)}% <small>largest plate ${fmtM2(m.plateArea, 0)} m²</small>`],
    ['Lifts, stairs and corridors', `${fmtM2(m.circulationArea, 0)} m²${m.openCirculationArea ? ` <small>${fmtM2(m.openCirculationArea, 0)} m² of it open-air galleries</small>` : ''}`],
    ['Dwelling area within 6 m of a window', `${Math.round(m.litShare * 100)}%`],
    ['Far corner of a home to its front door', `${m.maxHomeTravel} m <small>9 m, or a protected hall or second exit</small>`],
    ['Furthest front door from a stair', `${m.maxTravel} m <small>limit 45 m</small>`],
    ['Far corner of a home to a stair', `${m.maxEscapeTravel ?? 0} m <small>limit 76 m</small>`],
    ['Longest dead end before two ways part', `${m.maxDeadEnd ?? 0} m <small>7.5 m advised, 15 m limit</small>`],
    ['Most front doors on one landing', `${m.maxDoorsPerLanding} <small>limit 8</small>`],
    ['Passenger lift cars', `${m.lifts.cars} <small>rule of thumb asks for ${m.lifts.required}${m.lifts.goods + m.lifts.robot ? `; plus ${m.lifts.goods} goods and ${m.lifts.robot} robot` : ''}</small>`],
    ['Category overrides', `${m.overrides.length} <small>${m.overrides.length ? 'listed in the schedule' : 'none'}</small>`],
    ['Sightlines declared', `${m.sightlines.length} <small>${m.sightlines.filter((q) => q.visible).length} clear</small>`],
    ['Bedrooms beside or over loud rooms', `${m.sound.length} <small>cleared by a declared build-up</small>`],
    ['Step-free homes', `${m.stepFree.homes} of ${m.stepFree.of} <small>on one level, with a lift at the door</small>`],
    ['Plan as a symbol', `${m.symbols.some((q) => q.banned) ? '<span class="bad">banned figure</span>' : m.symbols.some((q) => q.flags.length) ? 'flagged' : 'clear'} <small>${m.symbols.length} outline${m.symbols.length > 1 ? 's' : ''} tested against rotation and mirror</small>`],
    ['Height', `${m.height} m <small>${m.storeys} levels</small>`],
  ];
  checks.append(h(`<p class="verdict">${errors.length ? `<span class="bad">${errors.length} error${errors.length > 1 ? 's' : ''}</span> to fix` : '<span class="ok">No errors.</span>'}${warnings.length ? ` ${warnings.length} warning${warnings.length > 1 ? 's' : ''} to read.` : ' No warnings.'}</p>`));
  checks.append(h(`<dl class="metrics">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`));
  if (errors.length + warnings.length) {
    checks.append(h(`<ul class="checks">${[...errors.map((e) => ['e', 'Error', e]), ...warnings.map((w) => ['w', 'Warning', w])].map(([c, l, x]) => `<li><span class="lvl ${c}">${l}</span><span><span class="wh">${esc(x.where)}.</span> ${esc(x.msg)}</span></li>`).join('')}</ul>`));
  }
  el.append(checks);

  if (m.destinations.length) checks.append(h(`<dl class="metrics">${m.destinations.map((d) => `<div><dt>${esc(d.name)}: furthest front door</dt><dd>${d.worst} m <small>limit ${d.max} m; from ${esc(d.from)}</small></dd></div>`).join('')}</dl>`));
  updateFloorSide(); updateUnitSide();
  return { el, start: () => { axon.redraw(); section.redraw(); floorView.redraw(); if (unitView) unitView.redraw(); for (const f of starts) f(); } };
}

// ---------------------------------------------------------------- tabs
const tabs = $('#tabs'), panel = $('#panel');
const built = new Map();
function show(id, focus) {
  const b = buildings.find((x) => x.id === id) || buildings[0];
  if (!b) { panel.innerHTML = '<p class="loading">No buildings are registered in src/homes/buildings/index.js yet.</p>'; return; }
  for (const t of tabs.children) { const on = t.dataset.id === b.id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; }
  panel.setAttribute('aria-labelledby', `tab-${b.id}`);
  let p = built.get(b.id);
  try {
    if (!p) { p = buildPanel(b); built.set(b.id, p); }
    panel.replaceChildren(p.el);
    p.start();
  } catch (err) {
    console.error(err);
    panel.innerHTML = `<p class="loading">This building could not be drawn: ${esc(err.message)}</p>`;
  }
  if (location.hash.slice(1) !== b.id) history.replaceState(null, '', `#${b.id}`);
  if (focus) panel.focus({ preventScroll: true });
  document.body.dataset.building = b.id;
}
buildings.forEach((b, i) => {
  const t = h(`<button class="tab" role="tab" type="button" id="tab-${esc(b.id)}" data-id="${esc(b.id)}" aria-controls="panel" aria-selected="false" tabindex="-1"><small>${esc(b.phase || `Building ${i + 1}`)}</small>${esc(b.name)}</button>`);
  t.addEventListener('click', () => show(b.id));
  tabs.append(t);
});
tabs.addEventListener('keydown', (e) => {
  const list = [...tabs.children], i = list.indexOf(document.activeElement);
  if (i < 0) return;
  const j = e.key === 'ArrowRight' ? (i + 1) % list.length : e.key === 'ArrowLeft' ? (i + list.length - 1) % list.length : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : -1;
  if (j < 0) return;
  e.preventDefault(); list[j].focus(); show(list[j].dataset.id);
});
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
document.body.dataset.status = 'ready';
window.__homes = { buildings, show, broken };
// a building file that failed to load is named, and the others are shown as usual
if (broken.length) panel.before(h(`<p class="rule-note" role="status">Not shown: ${broken.map((q) => `<strong>${esc(q.id)}</strong> (${esc(q.error)})`).join('; ')}. The file could not be loaded; the other buildings are unaffected.</p>`));
