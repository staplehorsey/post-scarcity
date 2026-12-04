// City search: an offline, typo-tolerant matcher over the gazetteer in data/cities.js, and the
// combobox that shows its suggestions. No geocoding service is called. The gazetteer is a
// separate module so the page can load it on first use (see loadGazetteer).
// City names and locations: GeoNames, CC BY 4.0.

// ---------------------------------------------------------------- folding

const SPECIAL = { 'ß': 'ss', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'ł': 'l', 'æ': 'ae', 'œ': 'oe', 'ı': 'i', 'þ': 'th', 'ħ': 'h' };

/** Lower case, no accents, punctuation as spaces: "São Paulo", "sao  paulo" and "SAO-PAULO" compare equal. */
export function foldName(text) {
  return String(text ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[ßøđðłæœıþħ]/g, (c) => SPECIAL[c])
    .replace(/['’‘`.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// ---------------------------------------------------------------- index

// The page is about housing the United States: between two places that match equally well, the US one comes first.
const HOME = 'US';
const ABBR = /\b(st|saint|mt|mount|ft|fort)\b/g;
const ABBR_MAP = { st: 'saint', saint: 'st', mt: 'mount', mount: 'mt', ft: 'fort', fort: 'ft' };
const COUNTRY_EXTRA = { US: ['usa', 'us', 'america', 'united states of america'], GB: ['uk', 'britain', 'great britain'], AE: ['uae'], KR: ['korea'], CD: ['drc', 'congo'], CZ: ['czech republic'], TR: ['turkey'], MM: ['burma', 'myanmar'], HK: ['hong kong'], CI: ['ivory coast'], NL: ['holland'] };

function countryNamer() {
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return (cc) => { try { return dn.of(cc) || cc; } catch { return cc; } };
  } catch { return (cc) => cc; }
}

/**
 * Parses the gazetteer module's strings into an index for searchCities.
 * A city: { name, region, country, cc, lat, lon, pop, keys: [[folded, foldedWithoutSpaces, isAlias]] }
 */
export function buildIndex({ CITIES, REGIONS }) {
  const country = countryNamer();
  const regions = REGIONS.split('\n').map((ln) => {
    const [cc, name = '', code = ''] = ln.split('|');
    const cname = country(cc);
    const quals = new Set([cc.toLowerCase(), foldName(cname), ...(COUNTRY_EXTRA[cc] || [])]);
    if (name) quals.add(foldName(name));
    if (code) quals.add(code.toLowerCase());
    return { cc, name, code, country: cname, quals: [...quals].filter(Boolean) };
  });
  const cities = CITIES.split('\n').map((ln, i) => {
    const [name, ascii = '', r = '0', lat, lon, pop = '1', aliases = ''] = ln.split('|');
    const reg = regions[parseInt(r, 36)];
    const keys = [];
    const push = (f, alias) => { if (f && !keys.some((k) => k[0] === f)) keys.push([f, f.replace(/ /g, ''), alias]); };
    // "St. Louis" is found as "saint louis" and "Saint Paul" as "st paul"; likewise Mt/Mount and Ft/Fort
    const add = (s, alias) => { const f = foldName(s); push(f, alias); const g = f.replace(ABBR, (w) => ABBR_MAP[w]); if (g !== f) push(g, alias); };
    add(name, false);
    if (ascii) add(ascii, false);
    if (aliases) for (const a of aliases.split(',')) add(a, true);
    const people = parseInt(pop, 36) * 1000;
    return {
      name, region: reg.name && !foldName(reg.name).startsWith(foldName(name)) && foldName(reg.name) !== foldName(reg.country) ? reg.name : '', regionCode: reg.code, country: reg.country, cc: reg.cc,
      lat: Number(lat), lon: Number(lon), pop: people, rank: i, keys, quals: reg.quals, popScore: 40 * Math.log10(Math.max(1000, people)) + (reg.cc === HOME ? 20 : 0),
    };
  });
  return { cities, regions };
}

// ---------------------------------------------------------------- matching

/**
 * Edit distance (insert, delete, substitute, swap neighbours) from `q` to the closest prefix of
 * `t`, or -1 when it is more than `max`. `full` is set when that prefix is all of `t`.
 */
const ROWS = [new Uint8Array(64), new Uint8Array(64), new Uint8Array(64)];
export function prefixDistance(q, t, max) {
  const m = q.length;
  const n = Math.min(t.length, m + max, 62);
  if (m > 60) return { d: -1, full: false };
  let prev2 = ROWS[0], prev = ROWS[1], cur = ROWS[2];
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    let rowMin = i;
    const qc = q.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const tc = t.charCodeAt(j - 1);
      let v = prev[j - 1] + (qc === tc ? 0 : 1);
      if (prev[j] + 1 < v) v = prev[j] + 1;
      if (cur[j - 1] + 1 < v) v = cur[j - 1] + 1;
      if (i > 1 && j > 1 && qc === t.charCodeAt(j - 2) && q.charCodeAt(i - 2) === tc && prev2[j - 2] + 1 < v) v = prev2[j - 2] + 1;
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return { d: -1, full: false };
    const tmp = prev2; prev2 = prev; prev = cur; cur = tmp;
  }
  let best = 255;
  for (let j = 0; j <= n; j++) if (prev[j] < best) best = prev[j];
  if (best > max) return { d: -1, full: false };
  return { d: best, full: n === t.length && prev[n] === best };
}

const EXACT = 900, FUZZY_BELOW = 700;
const maxTypos = (len) => (len < 4 ? 0 : len < 7 ? 1 : len < 12 ? 2 : 3);

/** How well the folded query matches one key of a city; 0 when it does not. Fuzzy matches are below 700. */
function keyScore(q, qns, key) {
  const k = key[0], kns = key[1], alias = key[2];
  if (alias && k.length <= 3) return k === q ? 960 : 0; // "sf", "la", "nyc": only when typed whole
  const pen = alias ? 40 : 0;
  if (k === q) return 1000 - pen;
  if (k.startsWith(q)) return (k.charCodeAt(q.length) === 32 ? 860 : 800) + 60 * q.length / k.length - pen; // a whole first word counts for more
  if (kns === qns) return 940 - pen;
  if (kns.startsWith(qns)) return 770 + 60 * qns.length / kns.length - pen;
  const at = k.indexOf(q);
  if (at > 0 && k.charCodeAt(at - 1) === 32) return 620 + 60 * q.length / k.length - pen;
  if (at > 0 && q.length >= 3) return 470 - pen;
  const max = maxTypos(qns.length);
  if (!max) return 0;
  // a typo in the very first letter is rare; allow only the first two letters swapped
  const c0 = qns.charCodeAt(0), k0 = kns.charCodeAt(0);
  if (c0 !== k0 && !(c0 === kns.charCodeAt(1) && qns.charCodeAt(1) === k0)) return 0;
  const r = prefixDistance(qns, kns, max);
  if (r.d < 0) return 0;
  if (!r.full && r.d > 1 && qns.length < 9) return 0; // two typos in a half-typed name is a guess
  return (r.full ? 690 : 600) - 110 * r.d - pen;
}

function scan(cities, q, qual, out, bonus) {
  const qns = q.replace(/ /g, '');
  if (!qns) return;
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    if (qual) {
      let ok = false;
      for (const x of c.quals) if (x === qual || (qual.length >= 3 && x.startsWith(qual))) { ok = true; break; }
      if (!ok) continue;
    }
    let best = 0;
    for (const key of c.keys) { const s = keyScore(q, qns, key); if (s > best) best = s; }
    if (!best) continue;
    const score = best + c.popScore + bonus;
    const prev = out.get(i);
    if (prev === undefined || score > prev[0]) out.set(i, [score, best]);
  }
}

/**
 * The best cities for a typed query: exact, prefix and word matches first, then names within a
 * typo or two, each weighted by population. "paris, tx", "portland maine" and "san jose cr"
 * narrow by region or country.
 */
export function searchCities(index, query, limit = 8) {
  const raw = String(query ?? '');
  const comma = raw.indexOf(',');
  const scores = new Map();
  if (comma > 0) {
    const q = foldName(raw.slice(0, comma)), qual = foldName(raw.slice(comma + 1));
    if (!q) return [];
    scan(index.cities, q, qual || '', scores, 0);
    if (!scores.size && qual) scan(index.cities, q, '', scores, 0); // unknown qualifier: fall back to the name
  } else {
    const q = foldName(raw);
    if (!q) return [];
    scan(index.cities, q, '', scores, 0);
    const words = q.split(' ');
    for (let take = 1; take <= 2 && take < words.length; take++) {
      const qual = words.slice(-take).join(' ');
      if (qual.length < 2) continue;
      scan(index.cities, words.slice(0, -take).join(' '), qual, scores, 150);
    }
  }
  let ranked = [...scores].sort((a, b) => b[1][0] - a[1][0] || a[0] - b[0]);
  // when a name matches exactly, near-misses of other names are noise
  if (ranked.length && ranked[0][1][1] >= EXACT) ranked = ranked.filter((r) => r[1][1] >= FUZZY_BELOW);
  return ranked.slice(0, limit).map(([i, s]) => ({ ...publicCity(index.cities[i]), score: s[0] }));
}

function publicCity(c) {
  const where = [c.region, c.country].filter(Boolean).join(', ');
  return { name: c.name, region: c.region, country: c.country, cc: c.cc, lat: c.lat, lon: c.lon, pop: c.pop, where, label: where ? `${c.name}, ${where}` : c.name };
}

// ---------------------------------------------------------------- coordinates

/** "37.77, -122.42", "37.77 -122.42", "37.77° N, 122.42° W", "122.42W 37.77N" -> { lat, lon } or null. */
export function parseCoords(text) {
  const s = String(text ?? '').trim().replace(/[−–]/g, '-').replace(/°/g, ' ');
  const m = /^([+-]?\d{1,3}(?:\.\d+)?)\s*([nsew])?\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)\s*([nsew])?$/i.exec(s);
  if (!m) return null;
  let a = Number(m[1]), b = Number(m[3]);
  const ha = (m[2] || '').toLowerCase(), hb = (m[4] || '').toLowerCase();
  if ((ha && !hb) || (!ha && hb)) return null;
  if (ha === 's' || ha === 'w') a = -Math.abs(a);
  if (hb === 's' || hb === 'w') b = -Math.abs(b);
  let lat = a, lon = b;
  if (ha) {
    const aLat = ha === 'n' || ha === 's', bLat = hb === 'n' || hb === 's';
    if (aLat === bLat) return null;
    if (!aLat) { lat = b; lon = a; }
  }
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

function coordLabel({ lat, lon }) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

// ---------------------------------------------------------------- loading

let gazetteer = null;
/** Loads and indexes the gazetteer once, on first use. Resolves to the index. */
export function loadGazetteer() {
  if (!gazetteer) {
    gazetteer = import('./data/cities.js').then((mod) => buildIndex(mod));
    gazetteer.catch(() => { gazetteer = null; }); // a failed load can be retried
  }
  return gazetteer;
}

// ---------------------------------------------------------------- the combobox

const ICON_SEARCH = '<svg viewBox="0 0 24 24" class="csearch__icon" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.6 15.6L20.5 20.5"/></svg>';
const ICON_CLEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Builds a city search box inside `root` (an empty element).
 * onPick({ name, lat, lon, label, kind: 'city' | 'coords' }) drops the pin; it returns true, or a
 * sentence saying why it could not. Returns { input, setLimit(message | ''), close() }.
 */
export function createCitySearch(root, { id, label = 'Find a city', placeholder = 'Search for a city', onPick, load = loadGazetteer, limit = 7 }) {
  root.classList.add('csearch');
  root.innerHTML = `
    <label class="sr-only" for="${id}">${esc(label)}</label>
    <div class="csearch__field">
      ${ICON_SEARCH}
      <input id="${id}" class="text-input csearch__input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list"
        aria-describedby="${id}-help" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="80" placeholder="${esc(placeholder)}">
      <button class="csearch__clear" type="button" aria-label="Clear the search" hidden>${ICON_CLEAR}</button>
    </div>
    <ul id="${id}-list" class="csearch__list" role="listbox" aria-label="Matching cities" hidden></ul>
    <p id="${id}-help" class="sr-only">Type a city name or paste coordinates. Use the up and down arrow keys to choose a suggestion and Enter to drop a pin there.</p>
    <p class="sr-only csearch__status" role="status" aria-live="polite"></p>`;
  const input = root.querySelector('input'), list = root.querySelector('ul'), status = root.querySelector('.csearch__status'), clear = root.querySelector('.csearch__clear');
  let index = null, items = [], active = -1, open = false, sayTimer = 0, limitMsg = '', failed = false;

  const say = (msg) => { clearTimeout(sayTimer); sayTimer = setTimeout(() => { status.textContent = msg; }, 250); };
  function setOpen(on) {
    open = on;
    list.hidden = !on;
    input.setAttribute('aria-expanded', String(on));
    root.classList.toggle('is-open', on);
    if (!on) { active = -1; input.removeAttribute('aria-activedescendant'); }
  }
  function setActive(i, scroll = true) {
    active = i;
    list.querySelectorAll('[role=option]').forEach((el, k) => { el.setAttribute('aria-selected', String(k === i)); if (k === i && scroll && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); });
    if (i >= 0) input.setAttribute('aria-activedescendant', `${id}-opt-${i}`); else input.removeAttribute('aria-activedescendant');
  }
  function note(text) {
    items = [];
    list.innerHTML = `<li class="csearch__note" role="presentation">${esc(text)}</li>`;
    setOpen(true); setActive(-1);
    say(text);
  }
  function render() {
    const text = input.value;
    clear.hidden = !text;
    if (!text.trim()) { items = []; list.innerHTML = ''; setOpen(false); say(''); return; }
    if (limitMsg) { note(limitMsg); return; }
    const at = parseCoords(text);
    if (at) items = [{ kind: 'coords', name: '', lat: at.lat, lon: at.lon, label: coordLabel(at), main: coordLabel(at), sub: 'Drop a pin at these coordinates' }];
    else if (!index) { note(failed ? 'The city list did not load. Check your connection, or paste coordinates like 37.77, -122.42.' : 'Loading the city list…'); return; }
    else items = searchCities(index, text, limit).map((c) => ({ kind: 'city', name: c.name, lat: c.lat, lon: c.lon, label: c.label, main: c.name, sub: c.where }));
    if (!items.length) { note('No city found. Try another spelling, or paste coordinates like 37.77, -122.42.'); return; }
    list.innerHTML = items.map((it, i) => `<li id="${id}-opt-${i}" class="csearch__opt" role="option" aria-selected="false" data-i="${i}">
      <span class="csearch__name">${esc(it.main)}</span><span class="csearch__where">${esc(it.sub)}</span></li>`).join('');
    setOpen(true); setActive(0, false);
    say(items.length === 1 ? `1 suggestion: ${items[0].label}.` : `${items.length} suggestions. ${items[0].label} is first.`);
  }
  function ensureLoaded() {
    if (index) return;
    failed = false;
    load().then((ix) => { index = ix; if (input.value.trim() && document.activeElement === input) render(); },
      (err) => { failed = true; console.warn('[megacity] city list failed to load:', err); if (input.value.trim()) render(); });
  }
  function pick(i) {
    const it = items[i];
    if (!it) return;
    const res = onPick({ name: it.name, lat: it.lat, lon: it.lon, label: it.label, kind: it.kind });
    if (res !== true) { note(typeof res === 'string' ? res : 'That pin could not be placed.'); return; }
    input.value = ''; clear.hidden = true; items = []; list.innerHTML = ''; setOpen(false);
  }

  input.addEventListener('focus', () => { ensureLoaded(); if (input.value.trim() && !open) render(); });
  input.addEventListener('pointerenter', ensureLoaded, { once: true }); // a head start for mouse users
  input.addEventListener('input', () => { ensureLoaded(); render(); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const n = items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { render(); return; }
      if (n) setActive(e.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n);
    } else if (e.key === 'Home' && open && n) { e.preventDefault(); setActive(0); }
    else if (e.key === 'End' && open && n) { e.preventDefault(); setActive(n - 1); }
    else if (e.key === 'Enter') {
      if (!input.value.trim()) return;
      e.preventDefault();
      if (!open) render();
      if (items.length) pick(active >= 0 ? active : 0);
    } else if (e.key === 'Escape') {
      if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
      else if (input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; clear.hidden = true; }
    }
  });
  input.addEventListener('blur', () => setOpen(false));
  // keep the focus in the box while a suggestion is pressed, so the list does not close under the finger
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => { const li = e.target.closest('[role=option]'); if (li) pick(Number(li.dataset.i)); });
  list.addEventListener('pointermove', (e) => { const li = e.target.closest('[role=option]'); if (li && Number(li.dataset.i) !== active && e.pointerType === 'mouse') setActive(Number(li.dataset.i), false); });
  clear.addEventListener('mousedown', (e) => e.preventDefault());
  clear.addEventListener('click', () => { input.value = ''; render(); input.focus(); });

  return {
    input,
    close: () => setOpen(false),
    /** A sentence to show in place of suggestions (the pin limit, a city still growing), or '' to search again. */
    setLimit(message) { limitMsg = message || ''; if (open) render(); },
  };
}
