// "Look inside": one building of the map, opened floor by floor in a full-screen layer over the map.
// Loaded by src/app.js with import() the first time someone asks, so the map's own first load carries none of it.
//
//   openLook({ rec, card, initial, onChange, onClose }) -> { close(), el }
//     rec      the map's building record (CityView.buildingRecord): id, seed, form, hu, hv, angle, wing, floors
//     card     what the building card shows: kind, district, pin, floors, heightM, households, people, plateM2,
//              peoplePerHousehold, onePersonShare, sqftPerPerson, privateSqft, perHousehold
//     initial  { level, home } from a link
//     onChange({ level, home })  the view moved (the map writes it into the link)
//     onClose()                  the layer closed
//
// The plan itself is made in a worker (src/plangen/worker.js, planCity in city.js): deterministic from the building's
// id and seed, validated, and replaced by "not drawn yet" when it fails or takes longer than about three seconds.
import { PLAN_CSS, THEME_CSS, renderUnit, renderFloor } from '../homes/plan.js';
import { renderCutaway } from './cutaway.js';
import { cityContract, CITY_PLAN_VERSION } from './contract.js';
import { label } from '../copy.js';
import { BUILD } from '../version.js';

/** The relative modules a module's source imports (static import and export ... from). */
export function importsOf(text) {
  const out = [];
  for (const m of String(text).matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"](\.{1,2}\/[^'"]+)['"]/gm)) out.push(m[1]);
  for (const m of String(text).matchAll(/^\s*import\s+['"](\.{1,2}\/[^'"]+)['"]/gm)) out.push(m[1]);
  return out;
}

export const TIME_LIMIT_MS = 3200;   // "about three seconds": after this the layer says the interior is not drawn yet
const PLAN_BUDGET_MS = 2400;        // the worker stops trying other shapes after this
const LOAD_LIMIT_MS = 20000;        // the worker's modules must load within this
const CACHE_MAX = 8;

const SRC = new URL('../', import.meta.url);
const hhLabel = (id) => (id && ['single', 'couple', 'family3', 'family4', 'family6'].includes(id) ? label(`look.hh.${id}`) : '');
const HH_PEOPLE = { single: 1, couple: 2, family3: 3, family4: 4, family6: 6 };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

// ---------------------------------------------------------------- the worker, its freshness and the cache

let worker = null, jobSeq = 0, warmed = false;
const cache = new Map(); // building key -> { sig, result }
let refreshed = null;
/**
 * Once per build: fetch the worker's modules past the HTTP cache, so a new release is not mixed with an old one (a module
 * worker cannot use the page's import map). The list is read from the modules themselves, starting at the worker, so it
 * follows the generator and the homes toolkit as they change.
 */
function refreshModules() {
  if (refreshed) return refreshed;
  let last = null;
  try { last = localStorage.getItem('megacity-plangen-build'); } catch { /* private mode */ }
  if (last === BUILD || BUILD === 'dev') return (refreshed = Promise.resolve(false));
  const seen = new Map();
  const visit = (url) => {
    if (!seen.has(url)) seen.set(url, fetch(url, { cache: 'reload' }).then((r) => (r.ok ? r.text() : null), () => null)
      .then((text) => (text == null ? false : Promise.all(importsOf(text).map((m) => visit(new URL(m, url).href))).then((oks) => oks.every(Boolean)))));
    return seen.get(url);
  };
  refreshed = visit(new URL('plangen/worker.js', SRC).href).then((ok) => { if (ok) { try { localStorage.setItem('megacity-plangen-build', BUILD); } catch { /* ignore */ } } return true; });
  return refreshed;
}
function getWorker() {
  if (worker) return worker;
  try {
    const u = new URL('plangen/worker.js', SRC);
    u.searchParams.set('v', BUILD);
    worker = new Worker(u, { type: 'module' });
    worker.onerror = () => { try { worker.terminate(); } catch { /* gone */ } worker = null; warmed = false; };
  } catch { worker = null; }
  return worker;
}
function stopWorker() { if (worker) { try { worker.terminate(); } catch { /* gone */ } worker = null; warmed = false; } }

const store = (key, sig, result) => { cache.set(key, { sig, result }); while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); };
// A plan that missed the time limit keeps running in the worker; when it lands it goes into the cache, so "Try again"
// shows it at once. Asking for another building meanwhile starts a fresh worker instead of queueing behind it.
let late = null; // { key, sig, done: Promise }

/** Plan a contract: from the cache, else in the worker (or on this thread if there is no worker), within the time limit. */
async function plan(contract, key) {
  const sig = `${CITY_PLAN_VERSION}|${contract.seed}|${contract.floors}|${contract.plateM2}|${contract.pph.toFixed(4)}|${contract.type}`;
  const fromCache = () => { const hit = cache.get(key); if (hit && hit.sig === sig) { cache.delete(key); cache.set(key, hit); return { ...hit.result, cached: true, wallMs: 0 }; } return null; };
  const limit = (typeof window !== 'undefined' && window.MEGACITY_LOOK_LIMIT_MS) || TIME_LIMIT_MS;
  const c0 = fromCache();
  if (c0) return c0;
  if (late && late.key === key && late.sig === sig) {
    // the same building is still being drawn: give it another time limit
    const t0 = performance.now();
    const r = await Promise.race([late.done, new Promise((res) => setTimeout(() => res(null), limit))]);
    return r && r.ok ? { ...r, wallMs: performance.now() - t0 } : (fromCache() || { ok: false, why: r ? r.why : 'time', wallMs: performance.now() - t0 });
  }
  if (late) { stopWorker(); late = null; }
  await refreshModules();
  let t0 = performance.now();
  const w = getWorker();
  let result;
  if (w) {
    const send = (msg) => { const id = ++jobSeq; return new Promise((resolve) => {
      const onMsg = (e) => { if (e.data.id !== id) return; w.removeEventListener('message', onMsg); resolve(e.data); };
      w.addEventListener('message', onMsg);
      w.addEventListener('error', () => resolve({ ok: false, why: 'load' }), { once: true });
      w.postMessage({ id, ...msg });
    }); };
    const within = (p, ms, why) => Promise.race([p, new Promise((res) => setTimeout(() => res({ ok: false, why, late: true }), ms))]);
    // the clock starts when the worker has loaded its modules (a first open fetches about forty of them) and warmed up
    const ready = await within(send({ ping: warmed ? true : 'warm' }), LOAD_LIMIT_MS, 'load');
    if (!ready.pong) { stopWorker(); result = ready; }
    else {
      warmed = true;
      t0 = performance.now();
      const job = send({ city: contract, budgetMs: PLAN_BUDGET_MS });
      result = await within(job, limit, 'time');
      if (result.late) {
        const mine = { key, sig, done: job.then((r) => { if (r.ok) store(key, sig, { ...r, wallMs: 0 }); if (late === mine) late = null; return r; }) };
        late = mine;
      }
    }
  } else {
    // no module workers in this browser: plan here (the page waits)
    try { const m = await import('./city.js'); t0 = performance.now(); result = m.planCity(contract, { budgetMs: PLAN_BUDGET_MS }); } catch { result = { ok: false, why: 'load' }; }
    if (performance.now() - t0 > limit) result = { ok: false, why: 'time' };
  }
  result.wallMs = performance.now() - t0;
  if (result.ok) store(key, sig, result);
  return result;
}

// ---------------------------------------------------------------- styles

function plansTheme() {
  // the plan drawings' paper and ink, scoped to the layer and following the map's day and night
  const rules = THEME_CSS.replace(/@media[^{]*\{[\s\S]*\}\}\s*$/, '').split('}').map((r) => r.trim()).filter(Boolean).map((r) => r + '}');
  return rules.map((r) => r.replace(/^:root\[data-theme="dark"\]\{/, ':root[data-theme="night"] .pgx{').replace(/^:root\{/, '.pgx{')).join('\n');
}
const CSS = `
.pgx{position:fixed;inset:0;z-index:4500;display:flex;flex-direction:column;background:var(--bg);color:var(--text);font:400 15px/1.5 var(--font-ui);overflow:hidden}
.pgx[hidden]{display:none}
.pgx__head{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:6px 22px;align-items:center;padding:12px clamp(12px,2.4vw,28px);background:var(--panel-solid);border-bottom:1px solid var(--line);box-shadow:0 1px 0 var(--line)}
.pgx__back{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
.pgx__back svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pgx__id{min-width:0}
.pgx__eyebrow{margin:0;display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:600}
.pgx__badge{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--warm-soft);color:var(--warm);border:1px solid currentColor;font-size:11px;letter-spacing:.06em}
.pgx__title{margin:0;font-family:var(--font-display);font-weight:600;font-size:clamp(20px,2.1vw,26px);line-height:1.15;color:var(--heading);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pgx__where{margin:0;font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pgx__stats{display:flex;gap:6px;margin:0}
.pgx__stat{margin:0;padding:6px 12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface);min-width:96px}
.pgx__stat dt{font-size:11.5px;color:var(--muted);font-weight:600;letter-spacing:.02em}
.pgx__stat dd{margin:0;font-family:var(--font-display);font-weight:600;font-size:20px;line-height:1.15;color:var(--heading);font-variant-numeric:tabular-nums}
.pgx__stat small{display:block;font:500 11.5px/1.3 var(--font-ui);color:var(--muted)}
.pgx__share{white-space:nowrap}
.pgx__body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:14px clamp(12px,2.4vw,28px) 28px}
.pgx__note{margin:0 0 12px;max-width:120ch;font-size:13.5px;color:var(--muted)}
.pgx__note b{color:var(--text);font-weight:600}
.pgx__grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
.pgx__card{margin:0;border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--panel-solid);overflow:hidden;display:flex;flex-direction:column;min-width:0;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.pgx__cardhead{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--line)}
.pgx__card h3{margin:0;font-family:var(--font-display);font-weight:600;font-size:18px;color:var(--heading)}
.pgx__tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.pgx__tools .btn{min-height:32px;padding:5px 11px;font-size:13px}
.pgx__stage{padding:8px;overflow:auto;min-height:300px;background:var(--paper)}
.pgx__stage svg{display:block;width:100%;height:auto}
.pgx__hint{margin:0;padding:8px 14px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted)}
.pgx__explore{display:grid;grid-template-columns:112px minmax(0,1fr);height:min(620px,64vh);min-height:380px;background:var(--paper)}
.pgx__explore .pgx__stage{min-height:0;height:100%;overflow:auto;scrollbar-width:thin}
.pgx__rail{position:relative;list-style:none;margin:0;padding:8px 0 8px 8px;display:flex;flex-direction:column;gap:2px;overflow:auto;scrollbar-width:thin}
.pgx__rail button{font:inherit;font-size:11.5px;line-height:1.15;width:100%;text-align:left;padding:3px 6px;min-height:20px;border:1px solid var(--line-strong);border-left-width:5px;border-radius:4px;background:var(--panel-solid);color:var(--text);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pgx__rail button[data-kind="home"]{border-left-color:#cdbf9f}.pgx__rail button[data-kind="club"]{border-left-color:#c98b63}.pgx__rail button[data-kind="ground"]{border-left-color:#bf5b3a}.pgx__rail button[data-kind="roof"]{border-left-color:#7fa878}
.pgx__rail button[aria-current="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.pgx__rail.is-tall button{min-height:12px;padding:0 6px;font-size:10px}
.pgx .pgx__tools input.pgx__scrub{flex:0 0 130px;width:130px;min-width:0;margin:0 2px;accent-color:var(--accent)}
.pgx__tools{flex-wrap:nowrap}
.pgx__chips{display:flex;flex-wrap:wrap;gap:6px;padding:10px 14px;border-top:1px solid var(--line)}
.pgx__chip{font:inherit;font-size:13px;padding:5px 11px;border-radius:999px;border:1px solid var(--line-strong);background:var(--surface);color:var(--text);cursor:pointer;display:inline-flex;gap:7px;align-items:center;min-height:32px}
.pgx__chip i{width:9px;height:9px;border-radius:50%;background:var(--ok);display:inline-block}
.pgx__chip.awkward i{background:var(--warm)}
.pgx__chip[aria-pressed="true"]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-hi);box-shadow:inset 0 0 0 1px var(--accent)}
.pgx__why{margin:0;padding:9px 14px;border-top:1px solid var(--line);font-size:13px;color:var(--muted);min-height:2.6em}
.pgx__why strong{color:var(--ok)}.pgx__why strong.awkward{color:var(--warm)}
.pgx__walk{position:relative;height:460px;padding:0;background:var(--surface-2);display:grid;place-items:center}
.pgx__walk canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.pgx__walk > .wk{position:absolute;inset:0}
.pgx__jump{display:grid;gap:10px;justify-items:center;text-align:center;padding:18px;color:var(--muted);font-size:13.5px;max-width:42ch}
.pgx__state{display:grid;place-items:center;min-height:60vh;text-align:center;padding:24px}
.pgx__state[hidden]{display:none}
.pgx__state h3{margin:12px 0 6px;font-family:var(--font-display);font-weight:600;font-size:22px;color:var(--heading)}
.pgx__state p{margin:0 auto 14px;max-width:52ch;color:var(--muted)}
.pgx__again{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.pgx__spin{width:44px;height:44px;margin:0 auto;border-radius:50%;border:3px solid var(--line-strong);border-top-color:var(--accent);animation:pgx-spin 1s linear infinite}
.pgx__ghost{width:min(320px,70vw);height:auto;margin:0 auto;display:block;color:var(--dim)}
@keyframes pgx-spin{to{transform:rotate(360deg)}}
.pgx .busy{opacity:.45;transition:opacity .15s}
.pgx__venues{margin-top:14px}
.pgx__vnote{margin:0;padding:10px 14px 0;font-size:13px;color:var(--muted);max-width:110ch}
.pgx__vlist{list-style:none;margin:0;padding:10px 14px 14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}
.pgx__vlist button{font:inherit;width:100%;text-align:left;display:grid;grid-template-columns:auto 1fr;gap:0 10px;align-items:baseline;padding:6px 10px;border:1px solid var(--line-strong);border-left:5px solid #c98b63;border-radius:6px;background:var(--surface);color:var(--text);cursor:pointer;min-height:44px}
.pgx__vlist button[data-basis="demand"]{border-left-color:#bf5b3a}
.pgx__vlist button[aria-current="true"]{border-color:var(--accent);background:var(--accent-soft)}
.pgx__vlist .lv{grid-row:span 2;font-variant-numeric:tabular-nums;font-size:12px;color:var(--muted);min-width:4.5em}
.pgx__vlist .nm{font-weight:600;color:var(--heading);font-size:13.5px}
.pgx__vlist .hd{font-size:12.5px;color:var(--muted)}
.pgx :focus-visible{outline:2px solid var(--focus);outline-offset:2px}
@media (max-width:1100px){.pgx__head{grid-template-columns:auto minmax(0,1fr) auto}.pgx__stats{grid-column:1/-1;order:3}.pgx__share{grid-column:3;grid-row:1}}
@media (max-width:900px){.pgx__grid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){
  .pgx__head{grid-template-columns:auto minmax(0,1fr);padding:8px 10px;gap:6px 10px}
  .pgx__back span{display:none}
  .pgx__share{display:none}
  .pgx__stats{grid-column:1/-1}
  .pgx__stat{flex:1;min-width:0;padding:5px 8px}
  .pgx__stat dd{font-size:17px}
  .pgx__title{font-size:19px}
  .pgx__body{padding:10px 8px 24px}
  .pgx__explore{grid-template-columns:84px minmax(0,1fr);height:420px;min-height:0}
  .pgx .pgx__tools input.pgx__scrub{flex:1 1 60px;width:60px}
  .pgx__cardhead .pgx__tools{width:100%}
  .pgx__note{font-size:13px}
  .pgx__walk{height:360px}
}
@media (prefers-reduced-motion:reduce){.pgx__spin{animation:none}.pgx *{transition:none!important}}
`;
function ensureStyle() {
  if (document.getElementById('pgx-style')) return;
  const st = document.createElement('style');
  st.id = 'pgx-style';
  st.textContent = plansTheme() + PLAN_CSS + CSS;
  document.head.appendChild(st);
}

// ---------------------------------------------------------------- the layer

const kindOf = (f) => (f.roof ? 'roof' : f.units && f.units.length ? 'home' : f.id === 'ground' ? 'ground' : 'club');
function levelsOf(b) {
  const out = [];
  for (const f of b.floors) { const L = Array.isArray(f.levels) ? f.levels : [f.levels, f.levels]; for (let l = L[0]; l <= L[1]; l++) out.push({ level: l, floor: f }); }
  return out.sort((p, q) => p.level - q.level);
}
const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const GHOST_SVG = '<svg class="pgx__ghost" viewBox="0 0 320 200" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 5" stroke-linejoin="round"><path d="M60 60 160 20 260 60 160 100z"/><path d="M60 88 160 128 260 88M60 116 160 156 260 116M60 144 160 184 260 144"/><path d="M60 60v84M260 60v84M160 100v84"/></svg>';

let current = null;

export function openLook({ rec, card, initial = {}, onChange = () => {}, onClose = () => {} }) {
  if (current) current.close({ silent: true });
  ensureStyle();
  const opener = document.activeElement;
  const contract = cityContract(rec, card);
  const key = `${card.viewIndex ?? 0}.${rec.id}`;
  const S = { status: 'loading', result: null, level: initial.level ?? null, home: initial.home ?? null, turn: 0, mode: 'walk', walk: null, jumped: false, key, contract };
  const el = document.createElement('div');
  el.className = 'pgx';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'pgxTitle');
  el.dataset.status = 'loading';
  el.dataset.building = rec.id;
  const where = card.pin ? label('look.whereFrom', { district: card.district, pin: card.pin, id: rec.id }) : label('look.where', { district: card.district, id: rec.id });
  el.innerHTML = `
    <header class="pgx__head">
      <button class="btn btn--ghost pgx__back" type="button" data-act="back" aria-label="${esc(label('look.back'))}">${BACK_SVG}<span>${esc(label('look.back'))}</span></button>
      <div class="pgx__id">
        <p class="pgx__eyebrow">${esc(label('look.eyebrow'))} <span class="pgx__badge">${esc(label('look.preview'))}</span></p>
        <h2 class="pgx__title" id="pgxTitle">${esc(card.kind)}</h2>
        <p class="pgx__where">${esc(where)}</p>
      </div>
      <dl class="pgx__stats" data-part="stats">
        <div class="pgx__stat" data-stat="floors"><dt>${esc(label('look.stat.floors'))}</dt><dd>${nf0.format(card.floors)}</dd><small>${esc(label('look.stat.height', { m: card.heightM }))}</small></div>
        <div class="pgx__stat" data-stat="homes"><dt>${esc(label('look.stat.homes'))}</dt><dd>${nf0.format(card.households)}</dd><small data-sub="homes"></small></div>
        <div class="pgx__stat" data-stat="people"><dt>${esc(label('look.stat.people'))}</dt><dd>${nf0.format(card.people)}</dd><small data-sub="people"></small></div>
      </dl>
      <button class="btn btn--ghost pgx__share" type="button" data-act="share">${esc(label('look.copy'))}</button>
    </header>
    <div class="pgx__body">
      <section class="pgx__state" data-state="loading" aria-live="polite"><div><div class="pgx__spin" role="presentation"></div><h3>${esc(label('look.drawing'))}</h3><p>${esc(label('look.drawingSub'))}</p></div></section>
      <section class="pgx__state" data-state="failed" hidden><div>${GHOST_SVG}<h3>${esc(label('look.notYet'))}</h3><p data-part="failText">${esc(label('look.notYetText'))}</p><div class="pgx__again"><button class="btn btn--primary" type="button" data-act="retry">${esc(label('look.retry'))}</button><button class="btn btn--ghost" type="button" data-act="back">${esc(label('look.back'))}</button></div></div></section>
      <div data-state="ready" hidden>
        <p class="pgx__note" data-part="note"></p>
        <div class="pgx__grid">
          <figure class="pgx__card" aria-labelledby="pgxHCut">
            <figcaption class="pgx__cardhead"><h3 id="pgxHCut">${esc(label('look.building'))}</h3>
              <div class="pgx__tools"><button class="btn btn--ghost" type="button" data-act="down" aria-label="${esc(label('look.floorDownAria'))}">${esc(label('look.floorDown'))}</button><input class="pgx__scrub" data-part="scrub" type="range" min="0" max="1" value="0" aria-label="${esc(label('look.scrubAria'))}"><button class="btn btn--ghost" type="button" data-act="up" aria-label="${esc(label('look.floorUpAria'))}">${esc(label('look.floorUp'))}</button><button class="btn btn--ghost" type="button" data-act="turn" aria-label="${esc(label('look.turnAria'))}">${esc(label('look.turn'))}</button></div>
            </figcaption>
            <div class="pgx__explore"><ol class="pgx__rail" data-part="rail" aria-label="${esc(label('look.rail'))}"></ol><div class="pgx__stage" data-part="cutaway"></div></div>
            <p class="pgx__hint"><output data-part="levelOut"></output> ${esc(label('look.buildingHint'))}</p>
          </figure>
          <figure class="pgx__card" aria-labelledby="pgxHFloor">
            <figcaption class="pgx__cardhead"><h3 id="pgxHFloor">${esc(label('look.floor'))}</h3><div class="pgx__tools" data-part="kinds" role="group" aria-label="${esc(label('look.kinds'))}"></div></figcaption>
            <div class="pgx__stage" data-part="floor"></div>
            <div class="pgx__chips" data-part="homes" role="group" aria-label="${esc(label('look.homes'))}"></div>
          </figure>
          <figure class="pgx__card" aria-labelledby="pgxHUnit">
            <figcaption class="pgx__cardhead"><h3 id="pgxHUnit" data-part="unitTitle">${esc(label('look.home'))}</h3></figcaption>
            <div class="pgx__stage" data-part="unit"></div>
            <p class="pgx__why" data-part="why"></p>
          </figure>
          <figure class="pgx__card" aria-labelledby="pgxHWalk">
            <figcaption class="pgx__cardhead"><h3 id="pgxHWalk">${esc(label('look.jump'))}</h3><div class="pgx__tools" role="group" aria-label="${esc(label('look.view'))}"><button class="btn btn--ghost" type="button" data-act="doll" aria-pressed="false">${esc(label('look.dollhouse'))}</button><button class="btn btn--ghost" type="button" data-act="walk" aria-pressed="false">${esc(label('look.walk'))}</button></div></figcaption>
            <div class="pgx__walk" data-part="walk"><div class="pgx__jump"><button class="btn btn--primary" type="button" data-act="jump">${esc(label('look.jump'))}</button></div></div>
            <p class="pgx__hint">${esc(label('look.walkHint'))}</p>
          </figure>
        </div>
        <section class="pgx__card pgx__venues" aria-labelledby="pgxHVen" data-part="venuesCard" hidden>
          <div class="pgx__cardhead"><h3 id="pgxHVen">What the shared floors hold</h3></div>
          <p class="pgx__vnote" data-part="venuesNote"></p>
          <ul class="pgx__vlist" data-part="venues"></ul>
        </section>
      </div>
    </div>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const part = (n) => el.querySelector(`[data-part="${n}"]`);
  const setStatus = (s) => { S.status = s; el.dataset.status = s; for (const sec of el.querySelectorAll('[data-state]')) sec.hidden = sec.dataset.state !== s; };
  q('[data-act="back"]').focus({ preventScroll: true });

  // ---- drawing
  const b = () => S.result.building;
  function show() {
    const r = S.result, plan = r.plan;
    // numbers: the card's, and what the drawing holds
    part('stats').querySelector('[data-sub="homes"]').textContent = label('look.stat.homesSub', { homes: plan.homes });
    part('stats').querySelector('[data-sub="people"]').textContent = label('look.stat.peopleSub', { residents: plan.residents });
    const cardHomes = Math.round(card.households), floorSqft = card.plateM2 / 0.09290304;
    const nums = { floors: plan.floors, homes: plan.homes, residents: plan.residents, cardHomes: card.households, cardPeople: card.people };
    const cmp = cardHomes === plan.homes ? label('look.match', nums)
      : plan.homes < cardHomes ? label('look.fewer', { ...nums, mapSqft: (card.floors * floorSqft) / card.households, planSqft: (plan.floors * floorSqft) / plan.homes })
        : label('look.more', { ...nums, sqftPerPerson: card.sqftPerPerson, privateSqft: card.privateSqft });
    const stack = label('look.stack', { homesPerFloor: plan.homesPerFloor, homeFloors: plan.dwellingFloors, clubFloors: plan.clubFloors });
    part('note').innerHTML = `<b>${esc(label('look.preview'))}.</b> ${esc(label('look.previewNote'))} <span data-part="numbers">${esc(cmp)} ${esc(stack)}</span>`;
    el.dataset.homes = plan.homes; el.dataset.residents = plan.residents; el.dataset.floors = plan.floors; el.dataset.shape = plan.shape;
    // levels
    const lv = levelsOf(b());
    const homeFloor = b().floors.find((f) => f.units && f.units.length);
    if (S.level == null || !lv.some((l) => l.level === S.level)) { const L = Array.isArray(homeFloor.levels) ? homeFloor.levels : [homeFloor.levels, homeFloor.levels]; S.level = Math.round((L[0] + L[1]) / 2); }
    const rail = part('rail');
    rail.classList.toggle('is-tall', lv.length > 28);
    rail.innerHTML = lv.slice().reverse().map((l) => `<li><button type="button" data-level="${l.level}" data-kind="${kindOf(l.floor)}" aria-current="${l.level === S.level}" title="${esc(label('look.level', { level: l.level, top: lv[lv.length - 1].level, name: l.floor.name }))}">${l.level} ${esc(['home', 'roof'].includes(kindOf(l.floor)) ? label(`look.kind.${kindOf(l.floor)}`) : l.floor.name.replace(/^Ground floor: (.)/, (_, c) => c.toUpperCase()))}</button></li>`).join('');
    const scrub = part('scrub'); scrub.max = lv[lv.length - 1].level; scrub.value = S.level;
    const kinds = ['ground', 'club', 'home', 'roof'].filter((k) => lv.some((l) => kindOf(l.floor) === k));
    part('kinds').innerHTML = kinds.map((k) => `<button type="button" class="btn btn--ghost" data-kind="${k}" aria-pressed="false">${esc(label(`look.kind.${k}`))}</button>`).join('');
    // homes on the typical floor
    const ids = homeFloor.units.map((p) => p.unit);
    if (!S.home || !ids.includes(S.home)) S.home = ids[0];
    part('homes').innerHTML = ids.map((id, i) => { const c = (r.classes || []).find((x) => x.id === id) || {}; return `<button type="button" class="pgx__chip ${c.cls || ''}" data-home="${id}" aria-pressed="${id === S.home}"><i></i>${esc(label('look.homeChip', { n: i + 1, who: hhLabel(c.hh) }))}</button>`; }).join('');
    drawVenues();
    goLevel(S.level, true);
    drawHome();
  }
  /** The building's venues, each with what it holds; a click goes to its floor. */
  function drawVenues() {
    const list = (S.result.plan && S.result.plan.venues) || (S.result.meta && S.result.meta.venues) || [];
    const card = part('venuesCard');
    card.hidden = !list.length;
    if (!list.length) return;
    const nAb = list.filter((v) => v.basis === 'abundance').length, nDe = list.length - nAb;
    part('venuesNote').textContent = `${nDe} neighbourhood venue${nDe === 1 ? '' : 's'} from the city model and ${nAb} long-tail venue${nAb === 1 ? '' : 's'} built because the city can: supply beyond measured demand, so no catchment and no use is claimed for them. Choose one to go to its floor.`;
    part('venues').innerHTML = list.map((v) => `<li><button type="button" data-level="${v.level}" data-basis="${esc(v.basis)}" title="${esc(`${v.full || v.name}: ${v.holds}. ${v.family}`)}"><span class="lv">${v.level === 0 ? 'Ground' : `Level ${v.level}`}</span><span class="nm">${esc(v.name)}</span><span class="hd">${esc(v.holds)}</span></button></li>`).join('');
  }
  function goLevel(n, quiet = false) {
    const lv = levelsOf(b());
    const top = lv[lv.length - 1].level;
    const hit = lv.find((l) => l.level === Math.max(0, Math.min(top, Math.round(n))));
    if (!hit) return;
    S.level = hit.level; S.floor = hit.floor.id;
    for (const bt of part('rail').querySelectorAll('button')) bt.setAttribute('aria-current', String(Number(bt.dataset.level) === S.level));
    for (const bt of part('venues').querySelectorAll('button')) bt.setAttribute('aria-current', String(Number(bt.dataset.level) === S.level));
    const rail = part('rail'), cur = rail.querySelector('[aria-current="true"]');
    if (cur) { const li = cur.parentElement; if (li.offsetTop < rail.scrollTop || li.offsetTop + li.offsetHeight > rail.scrollTop + rail.clientHeight) rail.scrollTop = li.offsetTop - rail.clientHeight / 2; }
    part('scrub').value = S.level;
    for (const bt of part('kinds').querySelectorAll('button')) bt.setAttribute('aria-pressed', String(bt.dataset.kind === kindOf(hit.floor)));
    part('levelOut').textContent = label('look.level', { level: S.level, top, name: hit.floor.name });
    drawFloor(); drawCutaway();
    if (!quiet) onChange({ level: S.level, home: S.home });
  }
  function drawFloor() {
    const st = part('floor');
    st.innerHTML = renderFloor(b(), S.floor, { width: Math.max(300, st.clientWidth - 16), furniture: true });
  }
  function drawCutaway() {
    const st = part('cutaway');
    const c = renderCutaway(b(), { floor: S.floor, level: S.level, turn: S.turn, width: Math.max(260, st.clientWidth - 16), selected: S.home });
    st.innerHTML = c.svg;
    // a tall tower is taller than the card: keep the lifted floor in the middle of the view
    const cut = st.querySelector('.cut');
    if (cut) { const r = cut.getBoundingClientRect(), sr = st.getBoundingClientRect(); st.scrollTop += (r.top + r.height / 2) - (sr.top + sr.height / 2); }
  }
  function drawHome() {
    const r = S.result, u = b().units[S.home];
    if (!u) return;
    const st = part('unit');
    st.innerHTML = renderUnit(b(), S.home, { width: Math.max(300, st.clientWidth - 16), furniture: true });
    const c = (r.classes || []).find((x) => x.id === S.home) || {};
    const idx = b().floors.find((f) => f.units && f.units.length).units.findIndex((p) => p.unit === S.home);
    part('unitTitle').textContent = label('look.homeTitle', { n: idx + 1, name: u.name.replace(/^(Corner|End|Garden-front) home, /, '') });
    part('why').innerHTML = `<strong class="${c.cls === 'good' ? '' : 'awkward'}">${esc(label(c.cls === 'good' ? 'look.good' : 'look.awkward'))}.</strong> ${esc(label('look.homeWho', { who: hhLabel(c.hh), people: HH_PEOPLE[c.hh] || 0, privateSqft: card.privateSqft }))}`;
    for (const ch of part('homes').querySelectorAll('[data-home]')) ch.setAttribute('aria-pressed', String(ch.dataset.home === S.home));
    el.dataset.openHome = S.home;
    if (S.jumped) startWalk();
  }
  function pickHome(id) {
    if (!id || !b().units[id]) return;
    S.home = id;
    drawCutaway(); drawHome();
    onChange({ level: S.level, home: S.home });
  }
  let walkMod = null;
  async function startWalk() {
    S.jumped = true;
    const host = part('walk');
    if (S.walk) { S.walk.dispose(); S.walk = null; }
    host.dataset.ready = '';
    if (!walkMod) { try { walkMod = await import('./walk.js'); } catch { walkMod = false; } }
    if (S.status !== 'ready' || !el.isConnected) return;
    host.innerHTML = '';
    if (!walkMod || !walkMod.hasWebGL()) { host.innerHTML = `<p class="pgx__jump">${esc(label(walkMod ? 'look.noWebGL' : 'look.walkFail'))}</p>`; host.dataset.ready = 'none'; setMode(S.mode); return; }
    const box = document.createElement('div'); box.className = 'wk'; host.appendChild(box);
    try { S.walk = walkMod.createWalk(box, b().units[S.home], { mode: S.mode }); host.dataset.ready = 'yes'; } catch { host.innerHTML = `<p class="pgx__jump">${esc(label('look.walkFail'))}</p>`; host.dataset.ready = 'none'; }
    setMode(S.mode);
    el.dataset.jumped = '1';
  }
  function setMode(m) {
    S.mode = m;
    if (S.walk) S.walk.setMode(m);
    q('[data-act="doll"]').setAttribute('aria-pressed', String(S.jumped && m === 'doll'));
    q('[data-act="walk"]').setAttribute('aria-pressed', String(S.jumped && m === 'walk'));
  }

  // ---- events
  el.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'back') { close(); return; }
    if (act === 'share') { share(); return; }
    if (act === 'retry') { start(); return; }
    if (S.status !== 'ready') return;
    if (act === 'down') goLevel(S.level - 1);
    else if (act === 'up') goLevel(S.level + 1);
    else if (act === 'turn') { S.turn = (S.turn + 1) % 4; drawCutaway(); }
    else if (act === 'jump') startWalk();
    else if (act === 'doll' || act === 'walk') { if (!S.jumped) { S.mode = act; startWalk(); } else setMode(act); if (act === 'walk') part('walk').querySelector('canvas')?.focus(); }
    const lvBt = e.target.closest('[data-level]');
    if (lvBt) { goLevel(Number(lvBt.dataset.level)); if (lvBt.closest('[data-part="venues"]')) part('floor').closest('.pgx__card').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    const kd = e.target.closest('[data-kind]');
    if (kd && kd.closest('[data-part="kinds"]')) { const lv = levelsOf(b()).filter((l) => kindOf(l.floor) === kd.dataset.kind); if (lv.length) goLevel(lv[Math.floor((lv.length - 1) / 2)].level); return; }
    const hm = e.target.closest('[data-home]'); if (hm) { pickHome(hm.dataset.home); return; }
    // the floor plan: rooms of a home are hit areas labelled "Home 3"; the cutaway: groups with data-unit
    if (e.target.closest('[data-part="floor"]')) {
      const hit = e.target.closest('.hit[data-unit]'), g = e.target.closest('.g-unit');
      let id = g ? g.dataset.unit : null;
      if (hit) { const fl = b().floors.find((f) => f.id === S.floor); const pl = fl && (fl.units || []).find((x) => x.label === hit.dataset.unit); if (pl) id = pl.unit; }
      if (id && b().units[id]) pickHome(id);
    } else if (e.target.closest('[data-part="cutaway"]')) {
      const g = e.target.closest('.home'); if (g && b().units[g.dataset.unit]) pickHome(g.dataset.unit);
    }
  });
  part('scrub').addEventListener('input', (e) => { if (S.status === 'ready') goLevel(Number(e.target.value)); });
  const onKey = (e) => {
    if (e.key === 'Escape') { if (e.target.closest && e.target.closest('canvas')) return; e.preventDefault(); e.stopPropagation(); close(); return; }
    if (S.status !== 'ready' || (e.target.closest && e.target.closest('input, select, canvas, textarea'))) return;
    if (e.key === 'PageUp') { goLevel(S.level + 1); e.preventDefault(); }
    if (e.key === 'PageDown') { goLevel(S.level - 1); e.preventDefault(); }
    if (e.key === 'Tab') { // keep the focus inside the layer
      const f = [...el.querySelectorAll('button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { f[0].focus(); e.preventDefault(); }
    }
  };
  document.addEventListener('keydown', onKey, true);
  let rz = 0;
  const onResize = () => { clearTimeout(rz); rz = setTimeout(() => { if (S.status === 'ready') { drawFloor(); drawCutaway(); drawHome(); } }, 200); };
  window.addEventListener('resize', onResize);
  async function share() {
    const bt = q('[data-act="share"]');
    try { await navigator.clipboard.writeText(location.href); bt.textContent = label('look.copied'); } catch { bt.textContent = label('look.copied'); }
    setTimeout(() => { if (bt.isConnected) bt.textContent = label('look.copy'); }, 1800);
  }
  function close({ silent = false } = {}) {
    if (!el.isConnected) return;
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    if (S.walk) { S.walk.dispose(); S.walk = null; }
    el.remove();
    if (current === handle) current = null;
    if (!silent) { onClose(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); }
  }

  // ---- go
  const handle = { el, close, state: S, goLevel: (n) => goLevel(n), pickHome, startWalk, levels: () => (S.result?.ok ? levelsOf(b()).map((l) => ({ level: l.level, floor: l.floor.id, kind: kindOf(l.floor) })) : []) };
  current = handle;
  window.__look = handle;
  function start() {
  setStatus('loading');
  plan(contract, key).then((r) => {
    if (!el.isConnected) return;
    S.result = r;
    el.dataset.ms = Math.round(r.wallMs || 0);
    if (!r.ok) {
      if (r.why === 'load') part('failText').textContent = label('look.notYetLoad');
      el.dataset.why = r.why || 'invalid';
      setStatus('failed');
      return;
    }
    setStatus('ready');
    show();
  });
  }
  start();
  return handle;
}
