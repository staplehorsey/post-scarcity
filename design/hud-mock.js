/* Megacity HUD mock. No libraries, no app modules.
   The map is a stand-in: frames and scalar fields captured from the app by tests/hud-backdrops.mjs
   (design/backdrops/). Nothing here runs the growth engine; the time-lapse replays the recorded
   growth order, and dial changes only replay it. Numbers marked "placeholder" in SOURCES are not
   from the engine. */
(() => {
  'use strict';
  const SC = window.HUD_SCENE || { pins: [], total: {}, attractions: [], buildings: { district: [], street: [] }, refs: [], rec: [] };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const W = 1920, H = 1200, MW = 800, MH = 500;
  const POP = 341.8e6, YEARS = 30; // YEARS is a placeholder until the build-out model lands
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ic = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtM = (n) => (n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e8 ? 1 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n)));
  const nf = new Intl.NumberFormat('en-US');
  const hashP = new URLSearchParams(location.hash.slice(1));
  const reduced = () => root.classList.contains('less-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => innerWidth <= 760;

  // ------------------------------------------------------------------ state
  const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
  const HEX = ['#c8642f', '#1f8a8a', '#6a5aa8', '#b08a1f'];
  const REC = [0.55, 0.45]; // the shares the recorded city was grown with
  const intro = hashP.get('intro') === '1';
  const S = {
    mode: 'scout', stop: 'orbit', hour: 14, night: 0, gold: 0,
    playing: false, speed: 1, layer: 'off', cb: false, sel: 0,
    pan: { x: 0, y: 0 },
    cities: SC.pins.map((p, i) => ({ name: p.name, x: p.x, y: p.y, share: intro ? 0 : REC[i], founded: !intro, g: intro ? 0 : 1 })),
    dials: { space: 6500, floors: 30, parks: 14, skyline: 0 },
    grown: { space: 6500, floors: 30, parks: 14, skyline: 0 },
    trend: {}, goalsDone: new Set(), visited: new Set(), postcards: 0, tour: null,
    mult: {}, extra: {}, shapes: [], redo: [], drawKind: 'lasso', snap: true, erase: false, cost: 'taller', live: null, month: 7,
  };
  const founded = () => S.cities.filter((c) => c.founded);
  const rest = () => clamp(1 - founded().reduce((a, c) => a + c.share, 0));

  // ------------------------------------------------------------------ images and fields
  const IMG = {}, FIELD = {};
  const load = (k, src) => new Promise((res) => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => res(); im.src = src; });
  const map = $('#map'), ctx = map.getContext('2d');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cityC = mk(W, H), cc = cityC.getContext('2d');
  const maskC = mk(MW, MH), mc = maskC.getContext('2d');
  const frontC = mk(MW, MH), fc = frontC.getContext('2d');
  const layerC = mk(MW, MH), lc = layerC.getContext('2d');
  const LIGHTS = {};
  const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

  function readField(k) {
    if (!IMG[k]) return null;
    try { const c = mk(MW, MH), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(IMG[k], 0, 0); return x.getImageData(0, 0, MW, MH).data; } catch { return null; }
  }
  function makeLights() {
    // region zoom: lit windows from the height field, denser and brighter downtown
    const A = FIELD.a, B = FIELD.b;
    if (A && B) {
      const c = mk(MW, MH), x = c.getContext('2d'), im = x.createImageData(MW, MH), d = im.data;
      const c2 = mk(MW, MH), x2 = c2.getContext('2d'), im2 = x2.createImageData(MW, MH), e = im2.data;
      for (let y = 0; y < MH; y++) for (let xx = 0; xx < MW; xx++) {
        const i = (y * MW + xx) * 4; if (!A[i + 1] || !B[i]) continue;
        const h = B[i] / 255, p = hash2(xx, y);
        d[i] = 255; d[i + 1] = 170 + h * 40; d[i + 2] = 84 + h * 60; d[i + 3] = 90 + 130 * h; // a warm glow wherever there are homes
        if (p > 0.955 - h * 0.08) { e[i] = 255; e[i + 1] = 236; e[i + 2] = 190; e[i + 3] = 255; } // a few bright windows
      }
      x.putImageData(im, 0, 0); x2.putImageData(im2, 0, 0); LIGHTS.orbit = c; LIGHTS.spark = c2;
    }
    // closer stops: bright, unsaturated pixels (walls, lanes) become warm light
    for (const k of ['district', 'street']) {
      if (!IMG[k]) continue;
      try {
        const w = 960, h = 600, c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(IMG[k], 0, 0, w, h); const im = x.getImageData(0, 0, w, h), d = im.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255, sat = mx ? (mx - mn) / mx : 0;
          const a = clamp((lum - 0.8) / 0.14) * clamp((0.2 - sat) / 0.12) * (0.55 + 0.45 * hash2(i >> 2, 7));
          d[i] = 255; d[i + 1] = 214; d[i + 2] = 150; d[i + 3] = 255 * a;
        }
        x.putImageData(im, 0, 0); LIGHTS[k] = c;
      } catch { /* file:// taints the canvas; night is then a plain grade */ }
    }
  }

  // ------------------------------------------------------------------ data layers
  const RAMPS = {
    homes: ['#fdf3cf', '#f8c27c', '#e8744e', '#a8305f', '#4d1c5f'],
    height: ['#fff5bf', '#c8c871', '#7fa08c', '#3f729c', '#1c3d73'],
    water: ['#0b3c6f', '#2f7fb5', '#7fc0d6', '#d3e9d6', '#f6f0d2'],
    rec: ['#3b1d6e', '#7b4aa8', '#b784c9', '#e3c3df', '#f7ecee'],
    sun: ['#3c4a6b', '#8a7f8c', '#d7a45f', '#f5cf5a', '#fff2a8'],
    desir: ['#7a6a9a', '#3f8fa6', '#2fa878', '#b9dc4a', '#fff36a'],
    climate: ['#5a6a8c', '#93a7b8', '#d8d6b0', '#f0c35e', '#f08a3c'],
    cb: ['#00224e', '#35456c', '#7b7b78', '#bcae6a', '#fee838'], // one ramp for every layer (cividis-like)
  };
  const PARK_CLASSES = [['#17806b', 'Park', 0], ['#7fcfa6', 'Under 200 m', 200], ['#f2e4a2', '200 to 400 m (a 5-minute walk)', 400], ['#e39a52', 'Further', 1e9]];
  const PARK_CB = ['#00224e', '#5d6470', '#bcae6a', '#fee838'];
  const LAYERS = [
    { id: 'off', name: 'Map', icon: 'i-eye', key: '0' },
    { id: 'homes', name: 'Homes per block', icon: 'i-homes', key: '1', ramp: 'homes', lo: 'Few', hi: 'Many', note: 'Where people live, block by block. Darker means more homes on the same ground.', stat: 'towers' },
    { id: 'height', name: 'Height', icon: 'i-height', key: '2', ramp: 'height', lo: '4 floors', hi: `${SC.maxFloors || 60} floors`, note: 'Building height. A gentle skyline keeps the tallest near twice the average.', stat: 'floors' },
    { id: 'parks', name: 'Walk to a park', icon: 'i-park', key: '3', classes: true, note: 'How far each home is from green space of at least 0.1 hectare.', stat: 'park' },
    { id: 'sun', name: 'Sun at street level', icon: 'i-sun', key: '4', ramp: 'sun', lo: 'Shaded', hi: 'Open sky', note: 'How much sky a lane sees between its buildings.', stat: null, standin: true },
    { id: 'rec', name: 'Grand recreation', icon: 'i-wonder', key: '5', ramp: 'rec', lo: 'Next door', hi: '30 km', note: 'Distance to the nearest wonder: a safari park, a surf lagoon, a mountain to ski inside.', stat: 'rec' },
    { id: 'water', name: 'Water', icon: 'i-water', key: '6', ramp: 'water', lo: 'On the shore', hi: '12 km', note: 'Distance to the sea, a lake or a river.', stat: 'shore' },
    { id: 'climate', name: 'Climate', icon: 'i-climate', key: '7', ramp: 'climate', lo: 'Harsh', hi: 'Comfortable', note: 'How pleasant it is to be outside, month by month. The city grows toward the best of it.', stat: null, standin: true, months: true },
    { id: 'desir', name: 'Where land is good', icon: 'i-terrain', key: '8', ramp: 'desir', lo: 'Poor', hi: 'Best', note: 'What the city reaches for: water, views and flat ground. Opens by itself with the Found tool.', stat: null },
  ];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function rampFn(name) {
    const st = (S.cb ? RAMPS.cb : RAMPS[name]).map(hex);
    return (t) => { const f = clamp(t) * (st.length - 1), i = Math.min(st.length - 2, Math.floor(f)), k = f - i; return [lerp(st[i][0], st[i + 1][0], k), lerp(st[i][1], st[i + 1][1], k), lerp(st[i][2], st[i + 1][2], k)]; };
  }
  let parkShares = null, parkCut = null;
  // The per-home walk distances are not in the captured fields at full detail (pocket parks are smaller than a
  // cell), so the bands are set where the engine's own total puts them: its share within 200 m, then twice that distance.
  function parkCuts() { if (parkCut) return parkCut; const A = FIELD.a, B = FIELD.b, hist = new Uint32Array(256); let n = 0; for (let i = 0; i < B.length; i += 4) if (A[i + 1] && B[i]) { hist[B[i + 2]]++; n++; } const want = (SC.total.greenAccess200m || 0.78) * n; let acc = 0, v = 255; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= want) { v = k; break; } } parkCut = [v, Math.min(254, v * 2)]; return parkCut; }
  function buildLayer() {
    const L = LAYERS.find((l) => l.id === S.layer), A = FIELD.a, B = FIELD.b, C = FIELD.c;
    lc.clearRect(0, 0, MW, MH);
    if (!L || L.id === 'off' || !A) return;
    const im = lc.createImageData(MW, MH), d = im.data, f = L.ramp ? rampFn(L.ramp) : null;
    const counts = [0, 0, 0, 0]; let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const city = A[i + 1] > 0; let col = null, a = 235;
      if (L.id === 'desir') { if (A[i + 2]) { const t = (A[i + 2] - 1) / 254; col = f(Math.pow(t, 0.8)); a = 30 + 200 * Math.pow(t, 1.6); } }
      else if (L.id === 'climate') { if (A[i + 2]) { col = f(comfortAt((C[i] - 1) / 254, S.month)); a = 205; } }
      else if (!city) continue;
      else if (L.id === 'homes') { if (B[i]) col = f(Math.pow(B[i + 1] / 255, 0.7)); else if (C[i + 2]) { col = S.cb ? [90, 96, 110] : [70, 140, 96]; a = 150; } }
      else if (L.id === 'height') { if (B[i]) col = f(B[i] / 255); }
      else if (L.id === 'sun') { col = f(C[i + 2] ? 1 : 1 - Math.pow(B[i] / 255, 0.8) * 0.9); }
      else if (L.id === 'rec') col = f(Math.pow((C[i + 1] - 1) / 254, 0.6));
      else if (L.id === 'water') col = f(Math.pow((C[i] - 1) / 254, 0.6));
      else if (L.id === 'parks') {
        const cut = parkCuts(), v = B[i + 2], k = C[i + 2] === 255 ? 0 : v <= cut[0] ? 1 : v <= cut[1] ? 2 : 3;
        col = hex((S.cb ? PARK_CB : PARK_CLASSES.map((p) => p[0]))[k]);
        if (B[i]) { counts[k]++; n++; }
      }
      if (!col) continue;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a;
    }
    lc.putImageData(im, 0, 0);
    if (L.id === 'parks' && n) parkShares = counts.map((c) => c / n);
  }

  // ------------------------------------------------------------------ drawing the map
  function grade(k) {
    const n = S.night;
    if (n > 0.01) { k.globalCompositeOperation = 'multiply'; k.globalAlpha = 1; k.fillStyle = `rgb(${lerp(255, 62, n) | 0},${lerp(255, 80, n) | 0},${lerp(255, 128, n) | 0})`; k.fillRect(0, 0, W, H); }
    if (S.gold > 0.01) { k.globalCompositeOperation = 'soft-light'; k.globalAlpha = S.gold * 0.55; k.fillStyle = '#ff9a3c'; k.fillRect(0, 0, W, H); }
    k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1;
  }
  const thr = (i) => { const c = S.cities[i]; return c && c.founded ? Math.min(1, c.share / REC[i]) * c.g : 0; };
  function buildMask() {
    const A = FIELD.a; if (!A) return false;
    const im = mc.createImageData(MW, MH), d = im.data, fr = fc.createImageData(MW, MH), e = fr.data;
    const T = [0, thr(0), thr(1)], grow = [false, S.cities[0]?.g < 1 && S.cities[0]?.founded, S.cities[1]?.g < 1 && S.cities[1]?.founded];
    let anyFront = false;
    for (let i = 0; i < d.length; i += 4) {
      const o = A[i + 1] ? Math.round(A[i + 1] / 60) : 0; if (!o || !T[o] || excluded(i)) continue;
      const r = (A[i] - 1) / 254, a = clamp((T[o] - r) * 70 + 0.5);
      d[i + 3] = 255 * a;
      if (grow[o] && r > T[o] - 0.035 && r <= T[o]) { const k = 1 - (T[o] - r) / 0.035; e[i] = 255; e[i + 1] = 226; e[i + 2] = 150; e[i + 3] = 230 * k; anyFront = true; }
    }
    mc.putImageData(im, 0, 0); fc.putImageData(fr, 0, 0);
    return anyFront;
  }
  function draw() {
    if (!IMG.land || !IMG.orbit) { ctx.fillStyle = '#b9cf9a'; ctx.fillRect(0, 0, W, H); return; }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const layerOn = S.layer !== 'off';
    if (S.stop === 'orbit') {
      ctx.drawImage(IMG.land, 0, 0, W, H); grade(ctx);
      if (S.layer === 'desir') { ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.9; ctx.drawImage(layerC, 0, 0, W, H); ctx.globalAlpha = 1; }
      const any = founded().length > 0;
      if (any) {
        cc.globalCompositeOperation = 'source-over'; cc.globalAlpha = 1; cc.clearRect(0, 0, W, H);
        cc.drawImage(IMG.orbit, 0, 0, W, H); grade(cc);
        if (layerOn && S.layer !== 'desir' && S.layer !== 'climate') { cc.fillStyle = S.night > 0.5 ? 'rgba(14,20,30,.55)' : 'rgba(246,240,222,.55)'; cc.fillRect(0, 0, W, H); cc.globalAlpha = 0.94; cc.drawImage(layerC, 0, 0, W, H); cc.globalAlpha = 1; }
        else if (S.night > 0.02 && LIGHTS.orbit) { cc.globalCompositeOperation = 'multiply'; cc.globalAlpha = S.night; cc.fillStyle = '#8f93b4'; cc.fillRect(0, 0, W, H); cc.globalCompositeOperation = 'screen'; cc.globalAlpha = S.night * 0.6; cc.filter = 'blur(3px)'; cc.drawImage(LIGHTS.orbit, 0, 0, W, H); cc.filter = 'none'; cc.globalCompositeOperation = 'lighter'; cc.globalAlpha = S.night * 0.9; cc.drawImage(LIGHTS.spark, 0, 0, W, H); }
        const full = !SHP && S.cities.every((c, i) => c.founded && thr(i) >= 1);
        let front = false;
        if (!full) { front = buildMask(); cc.globalCompositeOperation = 'destination-in'; cc.globalAlpha = 1; cc.drawImage(maskC, 0, 0, W, H); }
        cc.globalCompositeOperation = 'source-over'; cc.globalAlpha = 1;
        ctx.drawImage(cityC, 0, 0);
        if (front) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(frontC, 0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
      }
      if (S.layer === 'climate') { ctx.globalAlpha = 0.8; ctx.drawImage(layerC, 0, 0, W, H); ctx.globalAlpha = 1; }
    } else {
      ctx.drawImage(IMG[S.stop] || IMG.land, 0, 0, W, H); grade(ctx);
      if (S.night > 0.02 && LIGHTS[S.stop]) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = S.night * 0.95; ctx.drawImage(LIGHTS[S.stop], 0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    }
    drawMini();
  }
  let rafDraw = 0;
  const redraw = () => { if (!rafDraw) rafDraw = requestAnimationFrame(() => { rafDraw = 0; draw(); }); };
  const mini = $('#miniMap'), mx = mini.getContext('2d');
  const STOP_AT = { orbit: [0.5, 0.5, 1, 1], district: [0.335, 0.5, 0.11, 0.11], street: [0.6, 0.33, 0.05, 0.05] };
  function drawMini() {
    if (S.stop === 'orbit') mx.drawImage(map, 0, 0, mini.width, mini.height);
    const [x, y, w, h] = STOP_AT[S.stop], v = $('#miniView'), cw = mini.clientWidth || 168, ch = mini.clientHeight || 105;
    Object.assign(v.style, { left: 6 + (x - w / 2) * cw + 'px', top: 6 + (y - h / 2) * ch + 'px', width: w * cw + 'px', height: h * ch + 'px' });
  }

  // ------------------------------------------------------------------ camera
  const world = $('#world'), stage = $('#stage'), marks = $('#marks');
  function applyPan() {
    const r = stage.getBoundingClientRect(), sx = Math.max(0, (r.width - innerWidth) / 2), sy = Math.max(0, (r.height - innerHeight) / 2);
    S.pan.x = clamp(S.pan.x, -sx, sx); S.pan.y = clamp(S.pan.y, -sy, sy);
    stage.style.transform = `translate(calc(-50% + ${S.pan.x}px), calc(-50% + ${S.pan.y}px))`;
  }
  const ORDER = ['orbit', 'district', 'street'];
  let flying = false;
  function setStop(stop, opts = {}) {
    if (stop === S.stop || flying) return;
    const deeper = ORDER.indexOf(stop) > ORDER.indexOf(S.stop);
    const swap = () => {
      S.stop = stop; root.dataset.stop = stop; if (!opts.keepPan) S.pan = { x: 0, y: 0 };
      applyPan(); closeCard(); draw(); renderMarks();
      $$('.ladder button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.stop === stop)));
      summary();
    };
    if (reduced() || !stage.animate) { swap(); return; }
    flying = true;
    const base = stage.style.transform;
    stage.animate([{ transform: `${base} scale(1)`, opacity: 1 }, { transform: `${base} scale(${deeper ? 2.1 : 0.55})`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.4)' }).onfinish = () => {
      swap(); const b2 = stage.style.transform;
      stage.animate([{ transform: `${b2} scale(${deeper ? 0.6 : 1.9})`, opacity: 0 }, { transform: `${b2} scale(1)`, opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.2,1)' }).onfinish = () => { flying = false; };
    };
  }
  const zoomBy = (d) => { const i = clamp(ORDER.indexOf(S.stop) + d, 0, 2); setStop(ORDER[i]); };
  const frac = (e) => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, r }; };
  const toScreen = (fx, fy) => { const r = stage.getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height }; };
  function panTo(fx, fy) { const r = stage.getBoundingClientRect(); S.pan.x += innerWidth / 2 - (r.left + fx * r.width); S.pan.y += innerHeight / 2 - (r.top + fy * r.height); stage.style.transition = reduced() ? '' : 'transform .7s cubic-bezier(.2,.8,.2,1)'; applyPan(); setTimeout(() => { stage.style.transition = ''; }, 720); }

  // ------------------------------------------------------------------ marks on the map
  const FAM = { zoo: '#2f6f4f', glasshouse: '#2f6f4f', reserve: '#2f6f4f', loop: '#2f6f4f', aquarium: '#1f7a8c', wave: '#1f7a8c', bath: '#1f7a8c', coaster: '#b25a34', stadium: '#b25a34', stage: '#b25a34', sculpture: '#b25a34', telescope: '#4f6685', climb: '#4f6685', ski: '#4f6685' };
  const recOf = (type) => SC.rec.find((r) => r.id === type);
  // landmarks at city scale: the first two of each kind (one per city where there is one)
  const LANDMARKS = (() => { const out = []; for (const r of SC.rec) { const a = SC.attractions.filter((x) => x.type === r.id); const pick = [a[0], a.find((x, i) => i > 0 && Math.hypot(x.x - a[0].x, x.y - a[0].y) > 0.18)].filter(Boolean); pick.forEach((p) => out.push({ ...p, rec: r })); } return out; })();
  const ownerAt = (fx, fy) => { const A = FIELD.a; if (!A) return 0; const i = (clamp(Math.floor(fy * MH), 0, MH - 1) * MW + clamp(Math.floor(fx * MW), 0, MW - 1)) * 4; return A[i + 1] ? Math.round(A[i + 1] / 60) : 0; };
  const rankAt = (fx, fy) => { const A = FIELD.a; if (!A) return 0; const i = (clamp(Math.floor(fy * MH), 0, MH - 1) * MW + clamp(Math.floor(fx * MW), 0, MW - 1)) * 4; return (A[i] - 1) / 254; };
  const built = (p) => { const o = ownerAt(p.x, p.y); return o > 0 && rankAt(p.x, p.y) <= thr(o - 1) && !excluded((clamp(Math.floor(p.y * MH), 0, MH - 1) * MW + clamp(Math.floor(p.x * MW), 0, MW - 1)) * 4); };
  const pinSvg = (c) => `<svg viewBox="0 0 38 48"><path d="M19 47S3 31 3 18.500a16 16 0 0 1 32 0C35 31 19 47 19 47z" fill="${c}" stroke="#fff7dc" stroke-width="2.500"/></svg>`;
  function renderMarks() {
    let h = '';
    if (S.stop === 'orbit') {
      if (S.mode !== 'photo') {
        for (const m of LANDMARKS) { if (!built(m)) continue; const on = S.tour && S.tour.cur === m; const dim = S.focusType && S.focusType !== m.type;
          h += `<button class="lm${on ? ' is-on' : ''}${dim ? ' is-dim' : ''}" type="button" style="left:${m.x * 100}%;top:${m.y * 100}%;--fam:${FAM[m.rec.glyph]}" data-lm="${LANDMARKS.indexOf(m)}" aria-label="${esc(m.name)}, ${esc(m.rec.name)}">${ic('g-' + m.rec.glyph)}<span class="lm__name">${esc(m.name)}</span></button>`; }
      }
      S.cities.forEach((c, i) => {
        if (c.founded) h += `<div class="pin${c.fresh ? ' is-new' : ''}${S.sel === i ? ' is-sel' : ''}" style="left:${c.x * 100}%;top:${c.y * 100}%" data-pin="${i}">${pinSvg(HEX[i])}<b>${i + 1}</b>${S.mode === 'photo' ? '' : `<span class="pin__tag"><strong>${esc(c.name)}</strong><span>${fmtM(c.share * POP)} people</span></span>`}</div>`;
        else if (S.mode === 'found') h += `<button class="ghost" type="button" style="left:${c.x * 100}%;top:${c.y * 100}%" data-ghost="${i}" aria-label="Found a city at this good site"><span>Good site</span></button>`;
      });
    }
    if (S.stop === 'orbit' && S.mode !== 'photo') S.shapes.forEach((sh, k) => { const c = centroid(sh.pts); h += `<button class="shape-tag${sh.kind === 'bounds' ? ' shape-tag--b' : ''}" type="button" data-shape="${k}" style="left:${c[0] * 100}%;top:${(sh.kind === 'bounds' ? Math.min(...sh.pts.map((q) => q[1])) : c[1]) * 100}%" aria-label="${sh.kind === 'protect' ? 'Protected land' : 'Build area'}, ${nf.format(Math.round(polyKm2(sh.pts)))} square kilometres">${ic(sh.kind === 'protect' ? 'i-protect' : 'i-bounds')}<b>${nf.format(Math.round(polyKm2(sh.pts)))}</b> km²</button>`; });
    if (S.ring) h += `<i class="ring" style="left:${S.ring.x * 100}%;top:${S.ring.y * 100}%;width:${S.ring.d}px;height:${S.ring.d}px"></i>`;
    marks.innerHTML = h;
    S.cities.forEach((c) => { c.fresh = false; });
  }

  // ------------------------------------------------------------------ Wren, the guide
  const wren = $('#wren'); let wrenT = 0;
  function say(text, ms = 7000) {
    if (!$('#setGuide').checked) return;
    $('#wrenLine').textContent = text; wren.classList.remove('is-off');
    clearTimeout(wrenT); if (ms) wrenT = setTimeout(() => wren.classList.add('is-off'), ms);
  }
  $('#wrenNext').onclick = () => wren.classList.add('is-off');

  // ------------------------------------------------------------------ comparisons and sources
  function sizeOf(km2) {
    const sqmi = km2 / 2.58999; let best = null, bd = 1e9;
    for (const [name, a] of SC.refs) { const d = Math.abs(Math.log(sqmi / a)); if (d < bd) { bd = d; best = [name, a]; } }
    if (!best) return '';
    const r = sqmi / best[1];
    return r > 0.87 && r < 1.15 ? `About the size of <em>${esc(best[0])}</em>` : r >= 1.15 ? `A little bigger than <em>${esc(best[0])}</em>` : `A little smaller than <em>${esc(best[0])}</em>`;
  }
  const landKm2 = () => (SC.total.landKm2 || 16180) * (S.dials.space / 6500) * (30 / S.dials.floors) * ((1 - 0.14) / (1 - S.dials.parks / 100)); // mock scaling of the recorded total
  const parkAccess = () => clamp((SC.total.greenAccess200m || 0.78) + (S.grown.parks - 14) * 0.012, 0.3, 0.97);
  const SOURCES = {
    people: () => ({ t: 'People to house', v: '341.8 million', f: 'The US resident population, 1 July 2025.', p: 'US Census Bureau national population estimate. Every person is counted once and lands in exactly one city or in the waiting remainder.' }),
    rest: () => ({ t: 'Still waiting for a city', v: fmtM(rest() * POP), f: `341.8M − ${founded().map((c) => fmtM(c.share * POP)).join(' − ') || '0'}`, p: 'People not yet poured into a city. Found another city or drag a grip to house them.' }),
    park: () => ({ t: 'Homes within 200 m of a park', v: Math.round(parkAccess() * 100) + '%', est: true, f: 'homes with at least 0.1 hectare of green on their block, or beside a park, out of all homes', p: 'Measured in a straight line and rounded, so read it as about this many. By the paths people walk it is lower. The mix of park sizes is copied from a real European capital; the notes say which.' }),
    floors: () => ({ t: 'Average height', v: S.grown.floors + ' floors', f: 'all floor space, divided by the number of towers and the size of one floor', p: `Tallest in this city: ${SC.total.maxFloors || 60} floors with the gentle skyline. Heights are set so the homes add up to exactly what everyone needs.` }),
    land: () => ({ t: 'City land', v: nf.format(Math.round(landKm2())) + ' km²', f: 'homes and gardens + parks + wonders', p: 'Measured on this map, then compared with 68 states, cities and countries (Census Bureau and United Nations figures).' }),
    towers: () => ({ t: 'Towers', v: fmtM(SC.total.towers || 1.44e6), f: 'all floor space, divided by one floor of 25,000 sq ft and the number of floors', p: 'Each tower stands on about 2.3 acres of ground with gardens around it.' }),
    rec: () => ({ t: 'Wonders in this city', v: String(SC.total.attractionCount || 175), f: 'every kind, added up', p: 'Fourteen kinds of grand recreation, each sized from real places. More people means more of them, and their land comes on top of the parks.' }),
    shore: () => ({ t: 'Waterfront', v: nf.format(Math.round(SC.total.waterfrontKm || 437)) + ' km', f: 'length of city edge that meets water', p: 'Every stretch of the city that touches the sea, a lake or a river.' }),
    trees: () => ({ t: 'Street trees', v: fmtM(SC.total.streetTreesEst || 9.76e6), est: true, f: '700 trees for every km² of streets and homes', p: 'The street-tree count of a leafy European capital, applied here.' }),
    robots: () => ({ t: 'Builders at work', v: $('#robotNum').textContent, est: true, f: 'a stand-in curve for now', p: 'How many robot builders are at work this year. The real build-out numbers (years, robots, materials) are still being worked out.' }),
    materials: () => ({ t: 'Materials placed', v: $('#matNum').textContent, est: true, f: 'share of the homes built so far', p: 'A stand-in for now. It will become tonnes of timber, stone, glass and steel placed, out of the total.' }),
  };
  const source = $('#source');
  function openSource(key, anchor) {
    const s = SOURCES[key] && SOURCES[key](); if (!s) return;
    source.innerHTML = `<button class="iconbtn source__x" type="button" aria-label="Close">${ic('i-close')}</button><h3 id="sourceTitle">${esc(s.t)}${s.est ? '<span class="tag-est">roughly</span>' : ''}</h3><b class="num source__val">${esc(s.v)}</b><div class="source__f">${esc(s.f)}</div><p>${esc(s.p)}</p><p><a href="../index.html#about">Open About the numbers</a></p>`;
    source.hidden = false;
    const r = anchor.getBoundingClientRect(), w = 300, hgt = source.offsetHeight;
    source.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px';
    source.style.top = (r.bottom + hgt + 12 < innerHeight ? r.bottom + 10 : Math.max(8, r.top - hgt - 10)) + 'px';
    source.querySelector('button').onclick = () => { source.hidden = true; anchor.focus(); };
    source.querySelector('button').focus();
  }
  document.addEventListener('click', (e) => {
    const st = e.target.closest('[data-stat]'); if (st) { openSource(st.dataset.stat, st); e.stopPropagation(); return; }
    if (!source.hidden && !e.target.closest('#source')) source.hidden = true;
  });

  // ------------------------------------------------------------------ the pool
  const bar = $('#poolBar');
  function renderPool() {
    const fs = founded(), r = rest();
    let h = '', acc = 0;
    fs.forEach((c) => { const i = S.cities.indexOf(c); h += `<div class="seg-c" style="width:${c.share * 100}%;--c:${COLORS[i]}"><strong>${esc(c.name)}</strong><b class="num">${fmtM(c.share * POP)}</b></div>`; });
    h += `<div class="seg-c is-rest"${r < 0.004 ? ' style="flex:0 0 0;padding:0"' : ''}>${r > 0.06 ? `<strong>waiting</strong><b class="num">${fmtM(r * POP)}</b>` : ''}</div>`;
    fs.forEach((c, k) => { acc += c.share; const i = S.cities.indexOf(c); h += `<div class="grip" role="slider" tabindex="0" data-grip="${i}" style="left:${acc * 100}%" aria-label="${esc(c.name)}: share of people" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${Math.round(c.share * 100)}" aria-valuetext="${fmtM(c.share * POP)} people, ${Math.round(c.share * 100)} percent"></div>`; });
    bar.innerHTML = h;
    const pr = $('#poolRest');
    pr.classList.toggle('is-short', r > 0.004);
    pr.innerHTML = fs.length === 0 ? 'No city yet' : r > 0.004 ? `<button class="stat" type="button" data-stat="rest"><b>${fmtM(r * POP)}</b> still waiting</button>` : `${ic('i-check')} Everyone has a home`;
  }
  function setShare(i, v, live = true) {
    const fs = founded(), c = S.cities[i], k = fs.indexOf(c), next = fs[k + 1];
    const old = c.share; v = clamp(v, 0.01, next ? old + next.share - 0.01 : old + rest());
    const d = v - old; c.share = v; if (next) next.share -= d;
    // growing past what is built starts building again
    renderPool(); renderCities(); renderMarks(); redraw(); goals();
    if (live) { const r = rest(); if (r > 0.004) say(`${fmtM(r * POP)} people are waiting. Found another city, or pour them back.`, 5000); }
  }
  let gripDrag = null;
  bar.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.grip'); if (!g) return;
    gripDrag = +g.dataset.grip; bar.setPointerCapture(e.pointerId); e.preventDefault();
  });
  bar.addEventListener('pointermove', (e) => {
    if (gripDrag == null) return;
    const r = bar.getBoundingClientRect(), pos = clamp((e.clientX - r.left) / r.width), fs = founded(), k = fs.indexOf(S.cities[gripDrag]);
    const before = fs.slice(0, k).reduce((a, c) => a + c.share, 0);
    setShare(gripDrag, pos - before, false);
    const g = bar.querySelector(`[data-grip="${gripDrag}"]`); if (g) g.classList.add('is-drag');
  });
  const endGrip = () => { if (gripDrag == null) return; gripDrag = null; const r = rest(); if (r > 0.004) say(`${fmtM(r * POP)} people are waiting. Found another city, or pour them back.`, 5000); else say('Everyone has a home.', 3500); };
  bar.addEventListener('pointerup', endGrip); bar.addEventListener('pointercancel', endGrip);
  bar.addEventListener('keydown', (e) => {
    const g = e.target.closest('.grip'); if (!g) return; const i = +g.dataset.grip, step = e.shiftKey ? 0.05 : 0.01;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setShare(i, S.cities[i].share - step);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setShare(i, S.cities[i].share + step);
    else return;
    e.preventDefault(); e.stopPropagation(); const n = bar.querySelector(`[data-grip="${i}"]`); if (n) n.focus();
  });

  // ------------------------------------------------------------------ city cards
  function trend(k) { const t = S.trend[k]; return t ? `<svg class="ic trend${t < 0 ? ' is-down' : ''}" aria-label="${t > 0 ? 'up' : 'down'} since the last regrow"><use href="#i-up"/></svg>` : ''; }
  function renderCities() {
    const el = $('#cities'), fs = founded();
    el.innerHTML = fs.map((c) => { const i = S.cities.indexOf(c), people = c.share * POP;
      return `<article class="city${S.sel === i || fs.length === 1 ? '' : ' is-min'}" style="--c:${COLORS[i]}" data-city="${i}">
        <div class="city__top"><span class="city__n">${i + 1}</span><h2 class="city__name">${esc(c.name)}</h2>
          <div class="city__acts"><button class="iconbtn" type="button" data-fly="${i}" aria-label="Fly to ${esc(c.name)}" data-tip="Fly to (F)">${ic('i-fly')}</button><button class="iconbtn" type="button" data-walk="${i}" aria-label="Walk in ${esc(c.name)}" data-tip="Walk">${ic('i-walk')}</button></div></div>
        <div class="city__people"><b class="num">${fmtM(people)}</b><span>people, ${Math.round(c.share * 100)}% of everyone</span></div>
        <p class="city__size">${sizeOf(landKm2() * c.share)}</p>
        <div class="chips">
          <button class="chip stat" type="button" data-stat="park">${ic('i-park')}<b>${Math.round(parkAccess() * 100)}%</b> near a park${trend('park')}</button>
          <button class="chip stat" type="button" data-stat="floors">${ic('i-height')}<b>${S.grown.floors}</b> floors${trend('floors')}</button>
          <button class="chip stat" type="button" data-stat="land">${ic('i-terrain')}<b>${nf.format(Math.round(landKm2() * c.share))}</b> km²${trend('land')}</button>
        </div></article>`; }).join('');
  }
  $('#cities').addEventListener('click', (e) => {
    if (e.target.closest('[data-stat]')) return;
    const f = e.target.closest('[data-fly]'), w = e.target.closest('[data-walk]'), card = e.target.closest('.city');
    if (f) { flyCity(+f.dataset.fly); return; }
    if (w) { S.sel = +w.dataset.walk; setMode('walk'); return; }
    if (card) { const i = +card.dataset.city; if (phone()) card.classList.toggle('is-open'); if (S.sel !== i) { S.sel = i; if (!phone()) renderCities(); renderMarks(); summary(); } }
  });
  function flyCity(i) { S.sel = i; renderCities(); const c = S.cities[i]; const go = () => { panTo(c.x, c.y); renderMarks(); }; if (S.stop !== 'orbit') { setStop('orbit'); setTimeout(go, 800); } else go(); say(`${c.name}. ${fmtM(c.share * POP)} people live here.`, 4000); }

  // ------------------------------------------------------------------ build clock
  const playing = () => S.playing && founded().some((c) => c.g < 1);
  function renderClock() {
    const fs = founded(), g = fs.length ? Math.min(...fs.map((c) => c.g)) : 0, yr = Math.round(g * YEARS);
    $('#yearNum').textContent = yr; $('#yearMax').textContent = YEARS;
    const sc = $('#yearScrub'); sc.value = Math.round(g * 1000); sc.style.setProperty('--fill', g * 100 + '%');
    const peak = 2.4e6 * Math.sin(Math.PI * clamp(g)) ** 0.8; // placeholder fleet curve
    $('#robotNum').textContent = g >= 1 ? 'Done' : fmtM(peak);
    $('#matNum').textContent = Math.round(g * 100) + '%';
    const p = playing(); $('#playIcon').setAttribute('href', p ? '#i-pause' : '#i-play');
    $('#playBtn').setAttribute('aria-label', p ? 'Pause the build' : g >= 1 ? 'Replay the build' : 'Resume the build');
  }
  let last = 0, wasBuilding = false;
  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    if (playing()) {
      wasBuilding = true;
      for (const c of founded()) if (c.g < 1) c.g = reduced() ? Math.min(1, Math.ceil((c.g + dt * S.speed / 9) * 4) / 4) : Math.min(1, c.g + (dt * S.speed) / 9);
      draw(); renderClock();
      if (((t / 400) | 0) !== (((t - dt * 1000) / 400) | 0)) renderMarks();
    } else if (wasBuilding) { wasBuilding = false; S.playing = false; renderClock(); renderMarks(); built_(); }
    requestAnimationFrame(tick);
  }
  function built_() {
    const fs = founded(); if (!fs.length) return;
    goals(); summary();
    const r = rest();
    say(r > 0.004 ? `${fs[fs.length - 1].name} is built. ${fmtM(r * POP)} people are still waiting: found a second city.` : `Built in ${YEARS} years. Scroll in, or press 6 to walk its streets.`, 9000);
  }
  function regrow(msg) { for (const c of founded()) c.g = 0; S.playing = true; if (S.stop !== 'orbit') setStop('orbit'); renderClock(); if (msg) say(msg, 5000); }
  $('#playBtn').onclick = () => { const fs = founded(); if (!fs.length) { say('Nothing to build yet. Press 2 and found a city.'); return; } if (fs.every((c) => c.g >= 1)) regrow('From the first street again.'); else S.playing = !S.playing; renderClock(); };
  $('#yearScrub').oninput = (e) => { S.playing = false; const g = e.target.value / 1000; for (const c of founded()) c.g = g; if (S.stop !== 'orbit') setStop('orbit'); renderClock(); renderMarks(); redraw(); };
  $$('.speed button').forEach((b) => { b.onclick = () => { S.speed = +b.dataset.speed; $$('.speed button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); }; });

  // ------------------------------------------------------------------ sun dial
  const dial = $('#sunDial');
  (() => { let h = ''; for (let k = 0; k < 24; k += 3) { const a = ((k - 6) / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); h += `<path d="M${50 - 43.500 * c} ${50 - 43.500 * s}L${50 - 46.500 * c} ${50 - 46.500 * s}"/>`; } $('#sunTicks').innerHTML = h; })();
  const fmtHour = (h) => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60 / 10) * 10; return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
  function setHour(h, quiet) {
    S.hour = ((h % 24) + 24) % 24;
    const a = ((S.hour - 6) / 24) * Math.PI * 2, e = Math.sin(a);
    S.night = clamp((0.1 - e) / 0.34); S.gold = clamp(1 - Math.abs(e - 0.14) / 0.24) * 0.9;
    $('#sunOrb').setAttribute('transform', `translate(${50 - 33 * Math.cos(a)} ${50 - 33 * Math.sin(a)})`);
    const night = S.night > 0.55, was = root.dataset.theme === 'night';
    root.dataset.theme = night ? 'night' : 'day';
    document.body.style.background = night ? '#0a1424' : '#6aa9c2';
    $('#sunFlipIcon').setAttribute('href', night ? '#i-sun' : '#i-moon');
    $('#sunFlipText').textContent = fmtHour(S.hour);
    $('#sunFlip').setAttribute('aria-pressed', String(night)); $('#sunFlip').setAttribute('aria-label', `${fmtHour(S.hour)}. Switch to ${night ? 'day' : 'night'}`);
    dial.setAttribute('aria-valuenow', S.hour.toFixed(1)); dial.setAttribute('aria-valuetext', `${fmtHour(S.hour)}, ${night ? 'night' : S.gold > 0.5 ? 'golden hour' : 'day'}`);
    redraw();
    if (night !== was && !quiet) { say(night ? 'Same city, lights on.' : 'Morning.', 3000); goals(); }
  }
  let sunAnim = 0;
  function sweepTo(target) {
    cancelAnimationFrame(sunAnim); if (reduced()) { setHour(target); return; }
    const from = S.hour, d = ((target - from + 24) % 24), t0 = performance.now();
    const step = (t) => { const k = clamp((t - t0) / 1300), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; setHour(from + d * e, k < 1); if (k < 1) sunAnim = requestAnimationFrame(step); };
    sunAnim = requestAnimationFrame(step);
  }
  const flipSun = () => sweepTo(S.night > 0.55 ? 13 : 22);
  $('#sunFlip').onclick = flipSun;
  const dialHour = (e) => { const r = dial.getBoundingClientRect(), a = Math.atan2(-(e.clientY - (r.top + r.height / 2)), -(e.clientX - (r.left + r.width / 2))); return (a / (Math.PI * 2)) * 24 + 6; };
  let dialDrag = false, dialMoved = false;
  dial.addEventListener('pointerdown', (e) => { dialDrag = true; dialMoved = false; dial.setPointerCapture(e.pointerId); cancelAnimationFrame(sunAnim); });
  dial.addEventListener('pointermove', (e) => { if (dialDrag) { dialMoved = true; setHour(dialHour(e)); } });
  dial.addEventListener('pointerup', (e) => { if (dialDrag && !dialMoved) sweepTo(Math.round(dialHour(e) * 2) / 2); dialDrag = false; });
  dial.addEventListener('keydown', (e) => { const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 3, PageDown: -3 }[e.key]; if (d) { setHour(S.hour + d); e.preventDefault(); e.stopPropagation(); } else if (e.key === 'Enter' || e.key === ' ') { flipSun(); e.preventDefault(); e.stopPropagation(); } });

  // ------------------------------------------------------------------ data layers UI
  const rail = $('#layerRail'), legend = $('#legend');
  rail.innerHTML = LAYERS.map((l, i) => `${i === 1 ? '<hr>' : ''}<button class="layerbtn" type="button" role="radio" aria-checked="${l.id === S.layer}" data-layer="${l.id}" data-name="${esc(l.name)}  (Shift ${l.key})" aria-label="${esc(l.name)}">${ic(l.icon)}</button>`).join('');
  function setLayer(id, auto) {
    if (!LAYERS.some((l) => l.id === id)) id = 'off';
    S.layer = id; buildLayer();
    $$('.layerbtn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.layer === id)));
    const L = LAYERS.find((l) => l.id === id);
    if (id === 'off') { legend.hidden = true; }
    else {
      if (S.stop !== 'orbit' && !auto) { setStop('orbit'); say('Layers read best from above. Back up to the region.', 3500); }
      const grad = L.ramp ? (S.cb ? RAMPS.cb : RAMPS[L.ramp]).join(',') : '';
      const st = L.stat && SOURCES[L.stat] ? SOURCES[L.stat]() : null;
      legend.innerHTML = `<h3>${ic(L.icon)}${esc(L.name)}</h3><p>${esc(L.note)}</p>` +
        (L.classes ? `<ul class="classes">${PARK_CLASSES.map((c, k) => `<li><i style="background:${S.cb ? PARK_CB[k] : c[0]}"></i>${esc(c[1])}<b>${parkShares && k ? Math.round(parkShares[k] * 100) + '%' : ''}</b></li>`).join('')}</ul>` : `<div class="ramp" style="background:linear-gradient(90deg,${grad})"></div><div class="ramp__ends"><span>${esc(L.lo)}</span><span>${esc(L.hi)}</span></div>`) +
        (L.months ? `<div class="legend__month"><span>Month</span><b>${MONTHS[S.month - 1]}</b></div><input type="range" id="monthDial" min="1" max="12" step="1" value="${S.month}" style="--fill:${((S.month - 1) / 11) * 100}%" aria-label="Month" aria-valuetext="${MONTHS[S.month - 1]}"><div class="months" aria-hidden="true">${'JFMAMJJASOND'.split('').map((m, k) => `<span class="${k + 1 === S.month ? 'on' : ''}">${m}</span>`).join('')}</div>` : '') +
        (st ? `<button class="legend__stat stat" type="button" data-stat="${L.stat}"><b class="num">${esc(st.v)}</b><span>${st.est ? 'roughly, ' : ''}${esc(st.t.toLowerCase())}</span></button>` : '') +
        `<p class="legend__src">${L.months ? 'Stand-in numbers until the climate model lands. Click open land to see why a spot is good.' : L.standin ? 'Stand-in numbers in this mock: worked out from height, not from a sun study.' : L.classes ? 'Share of homes in each band, counted from this map.' : st ? 'Tap the number to see how it is worked out.' : ''}</p>`;
      legend.hidden = false;
    }
    redraw(); renderMarks(); summary();
  }
  legend.addEventListener('input', (e) => { if (e.target.id === 'monthDial') { S.month = +e.target.value; buildLayer(); redraw(); legend.querySelector('.legend__month b').textContent = MONTHS[S.month - 1]; e.target.style.setProperty('--fill', ((S.month - 1) / 11) * 100 + '%'); $$('.months span', legend).forEach((x, k) => x.classList.toggle('on', k + 1 === S.month)); } });
  rail.addEventListener('click', (e) => { const b = e.target.closest('.layerbtn'); if (b) setLayer(b.dataset.layer === S.layer ? 'off' : b.dataset.layer); });
  rail.addEventListener('keydown', (e) => { const bs = $$('.layerbtn'), i = bs.indexOf(document.activeElement); if (i < 0) return; const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { bs[(i + d + bs.length) % bs.length].focus(); e.preventDefault(); e.stopPropagation(); } });

  // ------------------------------------------------------------------ goals
  const GOALS = [
    { id: 'first', t: 'First light', d: 'Found a city.', p: () => (founded().some((c) => c.g >= 1) ? 1 : founded().length ? 0.5 : 0) },
    { id: 'coast', t: 'Salt air', d: 'Found a city that reaches the sea.', p: () => (S.cities[1]?.founded && S.cities[1].g >= 1 ? 1 : 0) },
    { id: 'ten', t: 'Room for ten million', d: 'House 10 million people in one city.', p: () => clamp(Math.max(0, ...founded().map((c) => c.share * c.g * POP)) / 1e7) },
    { id: 'all', t: 'Everyone home', d: 'Nobody left waiting.', p: () => (founded().length && founded().every((c) => c.g >= 1) ? 1 - rest() : (1 - rest()) * 0.9), show: () => `${fmtM((1 - rest()) * POP)} of 341.8M` },
    { id: 'twin', t: 'Grown together', d: 'Let two cities spill into one another.', p: () => (founded().length >= 2 && founded().every((c) => c.g >= 1 && c.share > 0.3) ? 1 : founded().length >= 2 ? 0.5 : 0) },
    { id: 'park', t: 'A park at every door', d: '80% of homes within 200 m of a park.', p: () => clamp(parkAccess() / 0.8), show: () => `${Math.round(parkAccess() * 100)}% of 80%` },
    { id: 'left', t: 'Left alone', d: 'Protect 500 km² of land.', p: () => clamp((DSTAT ? DSTAT.protKm2 : 0) / 500), show: () => `${nf.format(Math.round(DSTAT ? DSTAT.protKm2 : 0))} of 500 km²` },
    { id: 'fence', t: 'Fenced in', d: 'Fit everyone inside a build area.', p: () => (DSTAT && hasB && !DSTAT.over && rest() < 0.004 ? 1 : 0) },
    { id: 'mountain', t: 'The mountain inside', d: 'Visit an underground ski resort.', p: () => (S.visited.has('underground-ski') ? 1 : 0) },
    { id: 'ski10', t: 'Ten times the snow', d: 'Serve 10× today\'s skier visits.', p: () => { const m = meter('underground-ski', 10); return clamp(m.supply / m.demand); }, show: () => { const m = meter('underground-ski', 10); return `${fmtM(m.supply)} of ${fmtM(m.demand)} visits a year`; } },
    { id: 'dusk', t: 'Golden hour', d: 'Save a postcard at sunset.', p: () => (S.goldCard ? 1 : 0) },
    { id: 'tour', t: 'Grand tour', d: 'See one of every wonder.', p: () => clamp(S.visited.size / SC.rec.length), show: () => `${S.visited.size} of ${SC.rec.length}` },
  ];
  let goalsReady = false;
  function goals() {
    const list = $('#goalsList'); let done = 0, next = null, h = '';
    for (const g of GOALS) {
      const p = clamp(g.p()), ok = p >= 0.999; if (ok) done++; else if (!next) next = g;
      if (ok && !S.goalsDone.has(g.id)) { S.goalsDone.add(g.id); if (goalsReady) stamp('Goal reached', g.t); }
      if (!ok) S.goalsDone.delete(g.id);
      h += `<li class="goal${ok ? ' is-done' : ''}"><span class="goal__tick">${ic('i-check')}</span><div><strong>${esc(g.t)}</strong><span>${esc(g.d)}${!ok && g.show ? ' ' + esc(g.show()) + '.' : ''}</span>${!ok && p > 0 ? `<div class="bar"><i style="width:${p * 100}%"></i></div>` : ''}</div></li>`;
    }
    list.innerHTML = h;
    $('#goalsCount').textContent = `${done}/${GOALS.length}`;
    $('#goalsNext').textContent = next ? `Next: ${next.d}` : 'All done. Make your own.';
  }
  function toggleGoals(open) { const el = $('#goals'), o = open ?? el.dataset.open !== 'true'; el.dataset.open = String(o); el.classList.toggle('is-open', o); $('#goalsList').hidden = !o; $('#goalsToggle').setAttribute('aria-expanded', String(o)); $('#hud').classList.toggle('has-sheet', o && phone()); }
  $('#goalsToggle').onclick = () => toggleGoals();
  let stampT = 0;
  function stamp(small, big) { const el = $('#stamp'); el.hidden = true; void el.offsetWidth; el.innerHTML = `<span class="seal">${ic('i-goal')}</span><div><small>${esc(small)}</small><b>${esc(big)}</b></div>`; el.hidden = false; clearTimeout(stampT); stampT = setTimeout(() => { el.hidden = true; }, 3500); }

  // ------------------------------------------------------------------ tool dock and trays
  const TOOLS = [
    { id: 'scout', name: 'Scout', icon: 'i-scout', key: '1', line: 'Drag to look around. Scroll or double-click to drop closer.' },
    { id: 'found', name: 'Found', icon: 'i-found', key: '2', line: 'Greener land is better land. Click to found a city there.' },
    { id: 'protect', name: 'Protect', icon: 'i-protect', key: '3', line: 'Draw around a forest or a shore. The city will leave it alone.' },
    { id: 'bounds', name: 'Bounds', icon: 'i-bounds', key: '4', line: 'Draw the only land the city may use. It will grow taller to fit.' },
    { id: 'shape', name: 'Shape', icon: 'i-shape', key: '5', line: 'Turn a dial, then regrow. Parks preview as you drag.' },
    { id: 'walk', name: 'Walk', icon: 'i-walk', key: '6', line: 'Street level. Click any building to see who lives there.' },
    { id: 'photo', name: 'Postcard', icon: 'i-photo', key: '7', line: 'Frame it, then share it. The numbers come with it.' },
  ];
  $('#dockTools').innerHTML = TOOLS.map((t) => `<button class="tool" type="button" role="radio" aria-checked="${t.id === S.mode}" data-tool="${t.id}" aria-keyshortcuts="${t.key}">${ic(t.icon)}<span>${t.name}</span><kbd>${t.key}</kbd></button>`).join('');
  $('#dockTools').addEventListener('click', (e) => { const b = e.target.closest('.tool'); if (b) setMode(b.dataset.tool); });
  $('#dockTools').addEventListener('keydown', (e) => { const bs = $$('.tool'), i = bs.indexOf(document.activeElement); const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i >= 0 && d) { const n = bs[(i + d + bs.length) % bs.length]; n.focus(); setMode(n.dataset.tool); e.preventDefault(); e.stopPropagation(); } });
  const tray = $('#tray');
  const DIALS = [
    { id: 'space', name: 'Home and commons', icon: 'i-homes', min: 3000, max: 9000, step: 250, fmt: (v) => `${nf.format(v)}<small>sq ft a household</small>` },
    { id: 'floors', name: 'Height', icon: 'i-height', min: 15, max: 150, step: 5, fmt: (v) => `${v}<small>floors on average</small>` },
    { id: 'parks', name: 'Parks', icon: 'i-park', min: 5, max: 40, step: 1, live: true, fmt: (v) => `${v}%<small>of the land</small>` },
    { id: 'skyline', name: 'Skyline', icon: 'i-terrain', min: 0, max: 2, step: 1, fmt: (v) => ['Gentle', 'Varied', 'Dramatic'][v] },
  ];
  const pending = () => DIALS.some((d) => S.dials[d.id] !== S.grown[d.id]);
  function renderTray() {
    const m = S.mode; let h = '';
    if (m === 'scout') h = `<div class="tray__lead">Scout<small>Find a place worth living</small></div><div class="tray__grow"><label class="search">${ic('i-search')}<span class="sr-only">Fly to a place</span><input type="search" id="flySearch" placeholder="Fly to a bay, a valley, a city name" autocomplete="off"></label>${S.cities.map((c, i) => `<button class="pill" type="button" data-site="${i}">${ic('i-fly')}${esc(c.name)}</button>`).join('')}</div><div class="tray__end"><button class="btn btn--brass" type="button" id="trayDice">${ic('i-dice')}Surprise me</button></div>`;
    else if (m === 'found') h = `<div class="tray__lead">Found a city<small>${rest() > 0.004 ? fmtM(rest() * POP) + ' people are waiting' : 'Everyone is housed; a new city takes its share from the others'}</small></div><div class="tray__grow" role="radiogroup" aria-label="Way of living">
      <button class="pill" type="button" role="radio" aria-checked="true">${ic('i-height')}Garden towers</button>
      <button class="pill is-locked" type="button" role="radio" aria-checked="false" aria-disabled="true" data-soon="Pre-car city blocks">${ic('i-lock')}Pre-car blocks<small>soon</small></button>
      <button class="pill is-locked" type="button" role="radio" aria-checked="false" aria-disabled="true" data-soon="Walkable suburbs">${ic('i-lock')}Walkable suburb<small>soon</small></button>
      <button class="pill is-locked" type="button" role="radio" aria-checked="false" aria-disabled="true" data-soon="Homesteads">${ic('i-lock')}Homesteads<small>soon</small></button></div>`;
    else if (m === 'shape') h = `<div class="dials">${DIALS.map((d) => { const v = S.dials[d.id], pend = v !== S.grown[d.id]; return `<label class="dial${pend ? ' is-pending' : d.live && S.dialTouch === d.id ? ' is-live' : ''}" data-dial="${d.id}"><span class="dial__top"><span>${ic(d.icon)}${d.name}</span><b class="num">${d.fmt(v)}</b></span><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" style="--fill:${((v - d.min) / (d.max - d.min)) * 100}%" aria-label="${d.name}"></label>`; }).join('')}</div><div class="tray__end"><button class="btn btn--primary${pending() ? ' is-ready' : ''}" type="button" id="regrowBtn"${pending() ? '' : ' disabled'}>${ic('i-regrow')}Regrow <kbd>Enter</kbd></button></div>`;
    else if (m === 'walk') h = `<div class="tray__lead">Walk<small>${S.cities[S.sel]?.name || ''}</small></div><div class="tray__grow">
      <button class="pill" type="button" data-visit="home">${ic('i-key')}A home</button>
      <button class="pill" type="button" data-visit="quarry-amphitheater">${ic('g-stage')}The Playhouse</button>
      <button class="pill" type="button" data-visit="underground-ski">${ic('g-ski')}The mountain</button>
      <button class="pill" type="button" data-visit="surf-lagoon">${ic('g-wave')}City beach</button>
      <button class="pill" type="button" data-visit="waterfront">${ic('i-water')}Waterfront</button></div><div class="tray__end"><button class="btn" type="button" id="trayWonders">${ic('i-wonder')}All wonders</button></div>`;
    else if (m === 'protect' || m === 'bounds') h = drawTray(m);
    tray.hidden = m === 'photo'; tray.innerHTML = h;
  }
  tray.addEventListener('input', (e) => {
    const lab = e.target.closest('.dial'); if (!lab) return; const d = DIALS.find((x) => x.id === lab.dataset.dial), v = +e.target.value;
    S.dials[d.id] = v; S.dialTouch = d.id; e.target.style.setProperty('--fill', ((v - d.min) / (d.max - d.min)) * 100 + '%');
    lab.querySelector('b').innerHTML = d.fmt(v); lab.classList.toggle('is-pending', v !== S.grown[d.id]);
    lab.classList.toggle('is-live', !!d.live && v === S.grown[d.id]);
    const rb = $('#regrowBtn'); rb.disabled = !pending(); rb.classList.toggle('is-ready', pending());
    if (d.live && S.layer !== 'parks') setLayer('parks', true); // cheap preview: show what the dial changes
    renderCities();
  });
  tray.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.draw) { drawAction(t.dataset.draw); return; }
    if (t.id === 'regrowBtn') doRegrow();
    else if (t.id === 'trayDice') surprise();
    else if (t.id === 'trayWonders') openWonders();
    else if (t.dataset.site) flyCity(+t.dataset.site);
    else if (t.dataset.soon) say(`${t.dataset.soon} come next: another way of living, same pool of people.`, 5000);
    else if (t.dataset.visit) visit(t.dataset.visit);
  });
  tray.addEventListener('keydown', (e) => { if (e.target.id === 'flySearch' && e.key === 'Enter') { const q = e.target.value.trim().toLowerCase(); const i = S.cities.findIndex((c) => c.name.toLowerCase().includes(q)); if (q && i >= 0) flyCity(i); else say('This mock knows two places. The game flies anywhere on Earth.', 4500); e.stopPropagation(); } });
  function doRegrow() {
    if (!pending()) return;
    const before = { park: parkAccess(), floors: S.grown.floors, land: (S.grown.space / S.grown.floors) };
    S.grown = { ...S.dials }; S.dialTouch = null;
    S.trend = { park: Math.sign(parkAccess() - before.park), floors: Math.sign(S.grown.floors - before.floors), land: Math.sign(S.grown.space / S.grown.floors - before.land) };
    if (S.layer === 'parks') setLayer('off');
    renderTray(); renderCities(); regrow('Regrowing with the new dials.');
  }
  function setMode(mode) {
    if (!TOOLS.some((t) => t.id === mode)) return;
    const prev = S.mode; S.mode = mode; root.dataset.mode = mode;
    $$('.tool').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tool === mode)));
    $('#cursorTip').hidden = true; closeCard(); S.live = null; S.erase = false; delete root.dataset.erase;
    if ((mode === 'protect' || mode === 'bounds') && S.stop !== 'orbit') setStop('orbit');
    if (mode === 'found') { if (S.stop !== 'orbit') setStop('orbit'); if (S.layer === 'off') setLayer('desir', true); }
    else if (prev === 'found' && S.layer === 'desir') setLayer('off');
    if (mode === 'shape' && !founded().length) say('Dials need a city. Press 2 and found one.');
    else if (mode === 'walk') { if (!founded().length) { say('Nowhere to walk yet. Press 2 and found a city.'); } else { if (S.layer !== 'off') setLayer('off'); if (S.stop !== 'street') setStop('street'); say(TOOLS.find((t) => t.id === 'walk').line, 6000); } }
    else say(TOOLS.find((t) => t.id === mode).line, 6000);
    photoMode(mode === 'photo');
    renderTray(); renderMarks(); renderDraw(); summary();
  }

  // ------------------------------------------------------------------ founding
  function foundCity(i) {
    const c = S.cities[i]; if (!c || c.founded) return;
    c.founded = true; c.fresh = true; c.g = 0; S.sel = i;
    const r = rest(); c.share = r > 0.02 ? Math.min(r, REC[i] + (founded().length === 2 ? 0 : 0)) : REC[i];
    if (r <= 0.02) { const o = S.cities[1 - i]; if (o && o.founded) o.share = Math.max(0.05, o.share - c.share); }
    S.playing = true;
    renderPool(); renderCities(); renderMarks(); renderTray(); renderClock(); goals();
    say(`${c.name} is founded. ${fmtM(c.share * POP)} people are on their way.`, 5000);
    setTimeout(() => { if (S.mode === 'found' && S.cities.every((x) => x.founded)) setMode('scout'); }, 1400);
  }

  // ------------------------------------------------------------------ building and place cards
  const bcard = $('#bcard');
  function closeCard() { bcard.hidden = true; if (S.ring) { S.ring = null; renderMarks(); } }
  function placeCard(html, at) {
    bcard.innerHTML = html; bcard.hidden = false;
    const w = 292, h = bcard.offsetHeight; let x = at.x - w / 2, y = at.y - h - 26;
    if (y < 70) y = Math.min(innerHeight - h - 100, at.y + 30);
    bcard.style.left = clamp(x, phone() ? 8 : 296, innerWidth - w - (phone() ? 8 : 80)) + 'px'; bcard.style.top = Math.max(8, y) + 'px';
    bcard.querySelector('.bcard__x').onclick = closeCard;
  }
  const tower = (f, c1, c2) => { let s = ''; const n = Math.min(4, 1 + Math.floor(f / 12)); for (let k = 0; k < n; k++) { const w = 54 - k * 9, hh = Math.min(64, 12 + f * 1.1) / n, x = 190 - w / 2, y = 92 - (k + 1) * hh; s += `<rect x="${x}" y="${y}" width="${w}" height="${hh + 1}" fill="${k % 2 ? c2 : c1}"/><rect x="${x - 3}" y="${y - 2}" width="${w + 6}" height="4" rx="2" fill="#6fae62"/>`; } return s; };
  function buildingCard(b, at) {
    const mat = { limestone: ['#e9dfc4', '#d9cdae'], timber: ['#c99a66', '#b5854f'], 'white render': ['#f7f4ea', '#e6e2d4'] }[b.material] || ['#eee', '#ddd'];
    placeCard(`<div class="bcard__art"><svg class="sil" viewBox="0 0 292 92" preserveAspectRatio="xMidYMax slice"><path d="M0 78c40-10 70 4 120-4s90 6 172-6v24H0z" fill="#9cc98a"/><circle cx="60" cy="72" r="11" fill="#5f9e5c"/><circle cx="78" cy="76" r="8" fill="#6fae62"/><circle cx="250" cy="70" r="12" fill="#5f9e5c"/>${tower(b.floors, mat[0], mat[1])}</svg><span class="bcard__kind">One building</span><button class="bcard__x" type="button" aria-label="Close">${ic('i-close')}</button></div>
      <h3>${esc(b.type || 'Building')}</h3><p class="bcard__sub">${esc(b.blurb || '')}</p>
      <div class="bcard__nums"><div><b class="num">${b.floors}</b><span>floors</span></div><div><b class="num">${Math.round(b.households)}</b><span>households</span></div><div><b class="num">${Math.round(b.people)}</b><span>people</span></div></div>
      <dl><dt>Ground floor</dt><dd>${esc(b.groundFloor)}</dd><dt>Built of</dt><dd>${esc(b.material)}, ${esc(b.roof)}</dd><dt>Neighbourhood</dt><dd>${esc(b.district || 'Unnamed')}</dd>${b.park ? `<dt>Nearest park</dt><dd>${esc(b.park.name)}, ${Math.round(b.park.distM / 10) * 10} m</dd>` : ''}</dl>
      <div class="bcard__acts"><a class="btn btn--primary" href="../homes.html">${ic('i-key')}Open House</a><button class="btn" type="button" id="cardWalk">${ic('i-walk')}Walk here</button></div>`, at);
    const cw = $('#cardWalk'); if (cw) cw.onclick = () => { closeCard(); if (S.mode !== 'walk') setMode('walk'); else setStop('street'); };
    $('#citySummary').textContent = `${b.type}, ${b.floors} floors, ${Math.round(b.households)} households, ${Math.round(b.people)} people. Ground floor: ${b.groundFloor}.`;
  }
  function wonderCard(a, at) {
    const r = a.rec || recOf(a.type); S.visited.add(r.id); goals();
    placeCard(`<div class="bcard__art" style="background:${heroBg(r.glyph)}">${heroSvg(r.glyph, 'sil')}<span class="bcard__kind">${esc(r.name)}</span><button class="bcard__x" type="button" aria-label="Close">${ic('i-close')}</button></div>
      <h3>${esc(a.name)}</h3><p class="bcard__sub">${esc(r.blurb)}</p>
      <div class="bcard__nums"><div><b class="num">${nf.format(Math.round(a.areaHa))}</b><span>hectares</span></div><div><b class="num">${countOf(r.id)}</b><span>in this city</span></div><div><b class="num">${r.usCount ?? 'n/a'}</b><span>in the US now</span></div></div>
      <div class="bcard__acts">${r.id === 'underground-ski' ? `<a class="btn btn--primary" href="../ski.html">${ic('g-ski')}Open the mountain</a>` : `<button class="btn btn--primary" type="button" id="cardGo">${ic('i-walk')}Walk in</button>`}<button class="btn" type="button" id="cardShow">${ic('i-wonder')}Showcase</button></div>`, at);
    const g = $('#cardGo'); if (g) g.onclick = () => { closeCard(); setMode('walk'); };
    $('#cardShow').onclick = () => { closeCard(); openWonders(r.id); };
  }
  function visit(what) {
    if (what === 'home') { const bs = SC.buildings.street; const b = bs[Math.floor(bs.length / 2)]; if (b) { S.ring = { x: b.x, y: b.y - b.hpx / 2, d: 90 }; renderMarks(); buildingCard(b, toScreen(b.x, b.y - b.hpx)); say('Someone lives here. Open House shows you round.', 5000); } return; }
    if (what === 'waterfront') { setStop('district'); say('The promenade. Canals start where lanes meet the water.', 5000); return; }
    const a = LANDMARKS.find((l) => l.type === what) || SC.attractions.find((x) => x.type === what); if (!a) return;
    const show = () => { panTo(a.x, a.y); S.tour = { cur: a, single: true }; renderMarks(); setTimeout(() => wonderCard({ ...a, rec: recOf(a.type) }, toScreen(a.x, a.y)), reduced() ? 0 : 750); };
    if (S.stop !== 'orbit') { setStop('orbit'); setTimeout(show, 850); } else show();
  }

  // ------------------------------------------------------------------ pointer on the map
  let down = null;
  const tip = $('#cursorTip');
  world.addEventListener('pointerdown', (e) => { if (e.target.closest('.lm,.ghost,.shape-tag')) return; if (drawing() && S.drawKind === 'lasso' && !S.erase) { const f = frac(e); S.live = [[f.x, f.y]]; world.setPointerCapture(e.pointerId); renderDraw(); return; } down = { x: e.clientX, y: e.clientY, px: S.pan.x, py: S.pan.y, moved: false }; world.setPointerCapture(e.pointerId); });
  world.addEventListener('pointermove', (e) => {
    if (S.live && S.drawKind === 'lasso' && drawing()) { const f = frac(e), l = S.live[S.live.length - 1]; if (Math.hypot(f.x - l[0], f.y - l[1]) > 0.006) { S.live.push([f.x, f.y]); renderDraw(); } return; }
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.abs(dx) + Math.abs(dy) > 5) { down.moved = true; world.classList.add('is-drag'); } if (down.moved) { S.pan.x = down.px + dx; S.pan.y = down.py + dy; applyPan(); } }
    if (S.mode === 'found' && S.stop === 'orbit' && e.pointerType !== 'touch') {
      const f = frac(e), A = FIELD.a; let label = 'Open land';
      if (A && f.x >= 0 && f.x < 1 && f.y >= 0 && f.y < 1) { const i = (Math.floor(f.y * MH) * MW + Math.floor(f.x * MW)) * 4; label = A[i + 2] === 0 ? 'Water' : A[i + 1] ? 'Already city' : `Site <b>${Math.round(((A[i + 2] - 1) / 254) * 100)}</b>`; }
      tip.hidden = false; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px';
      tip.innerHTML = `<span class="cursor-tip__score">${label}</span><svg class="cursor-tip__pin" viewBox="0 0 38 48"><path d="M19 47S3 31 3 18.500a16 16 0 0 1 32 0C35 31 19 47 19 47z" fill="${HEX[S.cities.findIndex((c) => !c.founded)] || '#6a5aa8'}" fill-opacity=".85" stroke="#fff" stroke-width="2.500" stroke-dasharray="5 3"/></svg>`;
    }
  });
  world.addEventListener('pointerleave', () => { tip.hidden = true; });
  world.addEventListener('pointerup', (e) => {
    if (S.live && S.drawKind === 'lasso' && drawing()) { commitShape(); return; }
    world.classList.remove('is-drag'); const d = down; down = null; if (!d || d.moved) return;
    clickMap(e);
  });
  function clickMap(e) {
    const f = frac(e);
    if (S.tour) { S.tour = null; renderMarks(); }
    if (drawing()) { if (S.erase) return; if (S.drawKind === 'corners') { if (S.live && S.live.length > 2 && Math.hypot(S.live[0][0] - f.x, S.live[0][1] - f.y) < 0.02) commitShape(); else { (S.live = S.live || []).push([f.x, f.y]); renderDraw(); if (S.live.length === 1) say('Click each corner. Click the first one again, or press Enter, to close.', 5000); } } return; }
    if (S.mode === 'found') {
      let best = -1, bd = 1e9; S.cities.forEach((c, i) => { if (c.founded) return; const dd = Math.hypot(c.x - f.x, (c.y - f.y) * 0.625); if (dd < bd) { bd = dd; best = i; } });
      if (best < 0) say('This mock has two recorded sites, and both are founded. The game takes a pin anywhere.', 5000);
      else if (bd < 0.16) foundCity(best);
      else say('The mock only recorded the two marked sites. In the game, any land will do.', 5000);
      return;
    }
    if (S.stop === 'orbit') {
      const i = S.cities.findIndex((c) => c.founded && Math.hypot(c.x - f.x, (c.y - f.y) * 0.625) < 0.03);
      if (i >= 0) { S.sel = i; renderCities(); renderMarks(); return; }
      if (!bcard.hidden) { closeCard(); return; }
      if (S.mode === 'scout' && f.x > 0 && f.x < 1 && f.y > 0 && f.y < 1) whyHere(f, e);
      return;
    }
    const bs = SC.buildings[S.stop] || []; let b = null, bd = 0.04;
    for (const x of bs) { const dd = Math.hypot(x.x - f.x, (x.y - x.hpx / 2 - f.y) * 0.625); if (dd < bd) { bd = dd; b = x; } }
    if (b) { S.ring = { x: b.x, y: b.y - b.hpx / 2, d: S.stop === 'street' ? 110 : 40 }; renderMarks(); buildingCard(b, toScreen(b.x, b.y - b.hpx)); }
    else closeCard();
  }
  marks.addEventListener('click', (e) => {
    const g = e.target.closest('[data-ghost]'), l = e.target.closest('[data-lm]');
    const tg = e.target.closest('[data-shape]');
    if (tg) { if (S.erase || e.shiftKey) { S.redo = []; S.shapes.splice(+tg.dataset.shape, 1); afterShapes('Erased.'); } else say('Turn on the eraser, or hold Shift, to remove this shape.', 4000); return; }
    if (g) foundCity(+g.dataset.ghost);
    else if (l) { const m = LANDMARKS[+l.dataset.lm]; S.tour = { cur: m, single: true }; renderMarks(); wonderCard(m, toScreen(m.x, m.y)); }
  });
  let wheelT = 0;
  world.addEventListener('wheel', (e) => { e.preventDefault(); const now = performance.now(); if (now - wheelT < 650 || Math.abs(e.deltaY) < 4) return; wheelT = now; zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  world.addEventListener('dblclick', () => { if (drawing()) { if (S.live && S.live.length > 2) commitShape(); return; } zoomBy(1); });
  $$('.ladder button').forEach((b) => { b.onclick = () => setStop(b.dataset.stop); });

  // ------------------------------------------------------------------ postcard and share
  // Figures every family gets. Source: the app's household scenario (4,500 private + 2,000 shared sq ft)
  // and 341.8 M people in 137.1 M households. The copywriter's lines replace SHARE_LINES and [data-copy].
  const FIG = { home: 4500, shared: 2000, perHh: 341.8 / 137.1 };
  const LINK = 'everyonefits.example'; // placeholder until the site has its address
  const cityLine = () => { const km = landKm2() * (1 - rest()); return sizeOf(km).replace(/<\/?em>/g, '').replace(/^A/, 'a'); };
  const SHARE_LINES = [
    () => `What if every household in America had a ${nf.format(FIG.home)} sq ft home? That is about ${pp1()} sq ft per person, with parks nearby, and it all fits in a city ${cityLine()}. Drop a pin and see.`,
    () => `341.8 million people. ${nf.format(FIG.home)} sq ft for every household. About ${Math.round(parkAccess() * 100)}% of homes within 200 m of a park. Everyone fits in a garden city ${cityLine()}. Grow your own.`,
    () => `Everyone fits. I gave every household ${nf.format(FIG.home)} sq ft, kept ${S.grown.parks}% of the land as parks, and the whole country took up ${nf.format(Math.round(landKm2() * (1 - rest())))} km². See it.`,
  ];
  const pp1 = () => nf.format(Math.round(FIG.home / FIG.perHh / 100) * 100);
  let shareIdx = 0;
  const shareText = () => `${SHARE_LINES[shareIdx % SHARE_LINES.length]()} ${LINK}`;
  function renderShare() { const t = shareText(); $('#shareCopy').textContent = t; const c = $('#shareCount'); c.textContent = `${t.length} of 280`; c.style.color = t.length > 280 ? 'var(--warn)' : ''; }
  const pcNums = () => [[nf.format(FIG.home) + ' sq ft', 'of home for every household'], ['About ' + Math.round(parkAccess() * 100) + '%', 'of homes within 200 m of a park'], [nf.format(Math.round(landKm2() * (1 - rest()))) + ' km²', `for ${fmtM((1 - rest()) * POP)} people, ${cityLine()}`]];
  const pcHead = () => (founded().length ? 'Everyone fits. Pick the view.' : 'Open land. Nobody lives here yet.');
  const photo = $('#photo');
  function photoMode(on) {
    photo.hidden = !on; $('#hud').classList.toggle('is-hidden', on);
    if (!on) return;
    if (phone() && !photoMode.seen) { photoMode.seen = true; $('#photoFrame').dataset.shape = 'tall'; $$('#photoShape button').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.shape === 'tall'))); }
    $('#photoCaption').innerHTML = `<h3>${esc(pcHead())}</h3><div class="pc-nums">${founded().length ? pcNums().map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('') : ''}<span class="pc-link">${LINK}</span></div>`;
    renderShare(); $('#photoSave').focus();
  }
  $$('#photoShape button').forEach((b) => { b.onclick = () => { $$('#photoShape button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); $('#photoFrame').dataset.shape = b.dataset.shape; }; });
  $('#photoGolden').onclick = () => sweepTo(17.3);
  $('#shareNext').onclick = () => { shareIdx++; renderShare(); };
  $('#shareCopyBtn').onclick = () => { try { navigator.clipboard && navigator.clipboard.writeText(shareText()); } catch { } stamp('Copied', 'Paste it anywhere'); };
  function postcardCanvas(tall) {
    const w = tall ? 1080 : 1200, h = tall ? 1350 : 675, c = mk(w, h), x = c.getContext('2d');
    // crop what is inside the frame on screen
    const fr = $('#photoFrame').getBoundingClientRect(), st = stage.getBoundingClientRect(), k = W / st.width;
    x.drawImage(map, (fr.left - st.left) * k, (fr.top - st.top) * k, fr.width * k, fr.height * k, 0, 0, w, h);
    const g = x.createLinearGradient(0, h * 0.45, 0, h); g.addColorStop(0, 'rgba(14,20,10,0)'); g.addColorStop(0.6, 'rgba(14,20,10,.8)'); g.addColorStop(1, 'rgba(14,20,10,.9)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const disp = getComputedStyle(root).getPropertyValue('--display'), ui = getComputedStyle(root).getPropertyValue('--ui'), pad = 48;
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.font = `700 30px ${disp}`; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.fillText('Everyone Fits', pad, 62); x.shadowBlur = 0;
    const nums = founded().length ? pcNums() : [], colW = tall ? w - 2 * pad : (w - 2 * pad) / 3, rowH = tall ? 118 : 0, baseY = h - 64 - (tall ? rowH * (nums.length - 1) : 0);
    x.font = `700 ${tall ? 60 : 50}px ${disp}`; const head = pcHead(), words = head.split(' '); let line = ''; const lines = [];
    for (const wd of words) { if (x.measureText(line + wd).width > w - 2 * pad && line) { lines.push(line.trim()); line = ''; } line += wd + ' '; } lines.push(line.trim());
    lines.forEach((l, i) => x.fillText(l, pad, baseY - 96 - (lines.length - 1 - i) * (tall ? 66 : 56)));
    nums.forEach(([b, t], i) => { const nx = pad + (tall ? 0 : i * colW), ny = baseY + (tall ? i * rowH : 0); x.fillStyle = '#ecd28a'; x.font = `700 ${tall ? 58 : 50}px ${disp}`; x.fillText(b, nx, ny - 26); x.fillStyle = '#fff'; x.font = `500 ${tall ? 22 : 17}px ${ui}`; x.fillText(t.length > 46 && !tall ? t.slice(0, 44) + '…' : t, nx, ny); });
    x.fillStyle = '#fff'; x.font = `700 ${tall ? 24 : 20}px ${ui}`; x.textAlign = 'right'; x.fillText(LINK, w - pad, h - 24);
    return c;
  }
  $('#photoSave').onclick = () => {
    const tall = $('#photoFrame').dataset.shape === 'tall'; S.postcards++; if (S.gold > 0.45) S.goldCard = true;
    try { const c = postcardCanvas(tall); c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `everyone-fits-${tall ? '1080x1350' : '1200x675'}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); } catch { }
    stamp('Postcard saved', tall ? '1080 × 1350' : '1200 × 675'); goals();
  };
  $('#photoLink').onclick = () => { const url = location.href.split('#')[0] + '#' + stateHash(); try { navigator.clipboard && navigator.clipboard.writeText(url); } catch { } stamp('Link copied', 'Anyone can open this city'); };
  $('#photoExit').onclick = () => setMode('scout');
  const enc = (pts) => pts.filter((_, i) => i % Math.max(1, Math.ceil(pts.length / 24)) === 0).map((p) => Math.round(clamp(p[0]) * 999).toString(36).padStart(2, '0') + Math.round(clamp(p[1]) * 999).toString(36).padStart(2, '0')).join('');
  const dec = (str) => { const o = []; for (let i = 0; i + 3 < str.length; i += 4) o.push([parseInt(str.slice(i, i + 2), 36) / 999, parseInt(str.slice(i + 2, i + 4), 36) / 999]); return o; };
  const stateHash = () => `title=0&t=${S.hour.toFixed(1)}&layer=${S.layer}&split=${founded().map((c) => Math.round(c.share * 100)).join('-')}${S.shapes.length ? '&shapes=' + S.shapes.map((sh) => (sh.kind === 'protect' ? 'p' : 'b') + enc(sh.pts)).join('.') : ''}`;

  // ------------------------------------------------------------------ drawing: Protect and Bounds
  const drawSvg = $('#draw'); let SHP = null, hasB = false, CITYN = 1, DSTAT = null;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const drawing = () => (S.mode === 'protect' || S.mode === 'bounds') && S.stop === 'orbit';
  function excluded(i) { return !!SHP && (SHP[i] > 127 || (hasB && SHP[i + 2] < 128)); }
  const centroid = (pts) => { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; };
  const pxKm2 = () => (SC.total.landKm2 || 16180) / CITYN;
  const polyKm2 = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2) * MW * MH * pxKm2(); };
  function rasterShapes() {
    SHP = null; DSTAT = null; const A = FIELD.a; if (!A) return;
    if (!S.shapes.length) return;
    const c = mk(MW, MH), x = c.getContext('2d', { willReadFrequently: true });
    x.globalCompositeOperation = 'lighter';
    for (const sh of S.shapes) { x.fillStyle = sh.kind === 'protect' ? '#ff0000' : '#0000ff'; x.beginPath(); sh.pts.forEach((p, i) => (i ? x.lineTo(p[0] * MW, p[1] * MH) : x.moveTo(p[0] * MW, p[1] * MH))); x.closePath(); x.fill(); }
    SHP = x.getImageData(0, 0, MW, MH).data; hasB = S.shapes.some((sh) => sh.kind === 'bounds');
    let gone = 0, prot = 0, bound = 0;
    for (let i = 0; i < SHP.length; i += 4) { const land = A[i + 2] > 0; if (SHP[i] > 127 && land) prot++; if (SHP[i + 2] > 127 && land && SHP[i] <= 127) bound++; if (A[i + 1] && excluded(i)) gone++; }
    const keep = Math.max(0.0001, (CITYN - gone) / CITYN), around = S.cost === 'around' && !hasB;
    const floors = around ? S.grown.floors : S.grown.floors / keep, MAXF = 150;
    DSTAT = { protKm2: prot * pxKm2(), boundKm2: bound * pxKm2(), keep, around, floors, tallest: Math.min(220, floors * 2), over: floors > MAXF, noRoom: floors > MAXF ? POP * (1 - rest()) * (1 - MAXF / floors) : 0, lostKm2: gone * pxKm2() };
  }
  function smooth(pts) { // stand-in for snapping: thin the stroke and round it (the game snaps to coast and ridge lines)
    let p = pts.filter((_, i) => i % 2 === 0); if (p.length < 4) return pts;
    for (let k = 0; k < 2; k++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = q; }
    return p;
  }
  function commitShape() {
    const pts = S.live; S.live = null;
    if (!pts || pts.length < 3 || polyKm2(pts) < 20) { renderDraw(); say('Too small to matter. Draw a bigger loop.', 3000); return; }
    S.shapes.push({ kind: S.mode === 'bounds' ? 'bounds' : 'protect', pts: S.snap && S.drawKind === 'lasso' ? smooth(pts) : pts }); S.redo = [];
    afterShapes();
  }
  function afterShapes(msg) {
    rasterShapes(); renderDraw(); renderTray(); renderMarks(); renderCities(); redraw(); summary(); goals();
    const d = DSTAT;
    if (msg === ' ') return;
    say(msg || (!d ? 'No limits. The city grows where it likes.' : d.over ? `Too tight. Even at 150 floors, ${fmtM(d.noRoom)} people have no room.` : d.around ? `Protected. The city gives up ${nf.format(Math.round(d.lostKm2))} km² here and spreads elsewhere.` : `The city fits by growing taller: ${Math.round(d.floors)} floors on average.`), 6000);
  }
  function undoShape() { if (S.live && S.live.length) { S.live.pop(); if (!S.live.length) S.live = null; renderDraw(); return; } if (!S.shapes.length) return; S.redo.push(S.shapes.pop()); afterShapes('Undone.'); }
  function redoShape() { if (!S.redo.length) return; S.shapes.push(S.redo.pop()); afterShapes('Back again.'); }
  function drawAction(a) {
    if (a === 'lasso' || a === 'corners') { S.drawKind = a; S.live = null; S.erase = false; }
    else if (a === 'snap') S.snap = !S.snap;
    else if (a === 'erase') S.erase = !S.erase;
    else if (a === 'undo') return undoShape();
    else if (a === 'redo') return redoShape();
    else if (a === 'clear') { S.redo = S.shapes.splice(0).reverse(); return afterShapes('Cleared. Undo brings them back.'); }
    else if (a === 'taller' || a === 'around') { S.cost = a; return afterShapes(); }
    if (S.erase) root.dataset.erase = '1'; else delete root.dataset.erase;
    renderTray(); renderDraw();
  }
  function drawTray(m) {
    const d = DSTAT, P = m === 'protect', mine = S.shapes.filter((sh) => sh.kind === (P ? 'protect' : 'bounds')).length;
    const tb = (a, icon, label, pressed, dis) => `<button class="iconbtn" type="button" data-draw="${a}" aria-label="${label}" data-tip="${label}"${pressed != null ? ` aria-pressed="${pressed}"` : ''}${dis ? ' disabled' : ''}>${ic(icon)}</button>`;
    let read;
    if (P) read = `<div class="readout"><span>Protected</span><span>${d && d.around ? 'The city' : 'Height needed'}</span><b class="num">${nf.format(Math.round(d ? d.protKm2 : 0))}<small> km²</small></b><b class="num">${!d ? S.grown.floors + '<small> floors, no change</small>' : d.around ? 'spreads<small> ' + nf.format(Math.round(d.lostKm2)) + ' km² elsewhere</small>' : Math.round(d.floors) + '<small> floors on average, ' + Math.round(d.tallest) + ' tallest</small>'}</b></div>`;
    else read = !mine ? `<div class="readout"><span>Build area</span><span>Height needed</span><b class="num">Anywhere</b><b class="num">${S.grown.floors}<small> floors on average</small></b></div>`
      : `<div class="readout${d.over ? ' is-warn' : ''}" role="status"><span>Build area</span><span>${d.over ? 'Too small, even at 150 floors' : 'Height needed'}</span><b class="num">${nf.format(Math.round(d.boundKm2))}<small> km²</small></b><b class="num">${d.over ? fmtM(d.noRoom) + '<small> people have no room</small>' : Math.round(d.floors) + '<small> floors on average, ' + Math.round(d.tallest) + ' tallest</small>'}</b></div>`;
    return `<div class="tray__lead">${P ? 'Protect land' : 'Build area'}<small>${P ? 'Circle what the city must leave alone' : 'Circle the only land the city may use'}</small></div>
      <div class="tray__grow">${tb('lasso', 'i-lasso', 'Draw freehand', S.drawKind === 'lasso')}${tb('corners', 'i-corners', 'Click corners', S.drawKind === 'corners')}${tb('snap', 'i-magnet', 'Snap to coast and ridges', S.snap)}<span class="tray__sep"></span>${tb('erase', 'i-erase', 'Erase a shape', S.erase)}${tb('undo', 'i-undo', 'Undo (Ctrl Z)', null, !S.shapes.length && !S.live)}${tb('redo', 'i-redo', 'Redo (Ctrl Y)', null, !S.redo.length)}<span class="tray__sep"></span>${read}</div>
      <div class="tray__end">${P ? `<div class="seg" role="radiogroup" aria-label="How the city makes up for it"><button type="button" role="radio" aria-checked="${S.cost === 'taller'}" data-draw="taller">Grow taller</button><button type="button" role="radio" aria-checked="${S.cost === 'around'}" data-draw="around">Grow around</button></div>` : mine ? `<button class="btn btn--quiet" type="button" data-draw="clear">Clear all</button>` : ''}</div>`;
  }
  function renderDraw() {
    const path = (pts, close = true) => pts.map((p, i) => (i ? 'L' : 'M') + (p[0] * W).toFixed(0) + ' ' + (p[1] * H).toFixed(0)).join('') + (close ? 'Z' : '');
    let h = '<defs><pattern id="hatchP" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="16" height="16" fill="rgba(46,140,86,.42)"/><rect width="5" height="16" fill="rgba(16,84,52,.5)"/></pattern></defs>';
    if (S.stop === 'orbit') {
      const bd = S.shapes.filter((sh) => sh.kind === 'bounds'), pr = S.shapes.filter((sh) => sh.kind === 'protect');
      if (bd.length) h += `<path class="outside" d="M0 0H${W}V${H}H0Z${bd.map((sh) => path(sh.pts)).join('')}"/>` + bd.map((sh) => `<path class="bound-u" d="${path(sh.pts)}"/><path class="bound" d="${path(sh.pts)}"/>`).join('');
      h += pr.map((sh) => `<path class="prot-glow" d="${path(sh.pts)}"/><path class="prot" d="${path(sh.pts)}"/>`).join('');
      if (S.live) h += `<path class="live" d="${path(S.live, S.live.length > 2)}"/>` + (S.drawKind === 'corners' ? S.live.map((p, i) => `<circle class="node" cx="${p[0] * W}" cy="${p[1] * H}" r="${i ? 8 : 12}"/>`).join('') : '');
    }
    drawSvg.innerHTML = h;
  }
  function demoShapes(kind) {
    const blob = (cx, cy, rx, ry, n = 22, seed = 3) => { const r = rnd(seed), o = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, q = 0.85 + r() * 0.3; o.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]); } return o; };
    S.shapes = kind === 'bounds' ? [{ kind: 'bounds', pts: blob(0.6, 0.47, 0.17, 0.3, 22, 5) }, { kind: 'protect', pts: blob(0.56, 0.53, 0.035, 0.06, 14, 9) }] : [{ kind: 'protect', pts: blob(0.46, 0.33, 0.06, 0.1, 20, 4) }, { kind: 'protect', pts: blob(0.66, 0.72, 0.05, 0.07, 18, 8) }];
    afterShapes(' ');
  }

  // ------------------------------------------------------------------ climate (stand-in) and "why here"
  function comfortAt(inland, m) { const T = 15 + 2 * inland + (6 + 10 * inland) * Math.cos((2 * Math.PI * (m - 7.5)) / 12); return clamp(1 - Math.abs(T - 21) / 13); }
  function whyHere(f, e) {
    const A = FIELD.a, C = FIELD.c; if (!A) return; const i = (Math.floor(f.y * MH) * MW + Math.floor(f.x * MW)) * 4;
    if (A[i + 2] === 0) { say('That is water. Cities need land, though they love a shore.', 3500); return; }
    const inland = (C[i] - 1) / 254; let days = 0; for (let m = 1; m <= 12; m++) days += 30.4 * comfortAt(inland, m);
    const sunny = Math.round(160 + 110 * inland), score = Math.round(((A[i + 2] - 1) / 254) * 100), km = Math.round(inland * 12);
    S.ring = { x: f.x, y: f.y, d: 44 }; renderMarks();
    placeCard(`<div class="bcard__art" style="height:64px;background:linear-gradient(170deg,#9ed3e8,#f3e7b8)"><span class="bcard__kind">Why here</span><button class="bcard__x" type="button" aria-label="Close">${ic('i-close')}</button></div>
      <h3>${score > 66 ? 'A fine place for a city' : score > 40 ? 'A decent place for a city' : 'A hard place for a city'}</h3><p class="bcard__sub">${A[i + 1] ? 'The city already reached this spot.' : 'Open land.'} ${km < 2 ? 'On the water, with a sea breeze most afternoons.' : km < 6 ? `About ${km} km from the water; the breeze reaches it on warm days.` : 'Well inland: hotter summers, colder winters, clearer skies.'}</p>
      <div class="why"><div><b class="num">${Math.round(days)}</b><span>comfortable days a year</span></div><div><b class="num">${sunny}</b><span>sunny days</span></div><div><b class="num">${score}</b><span>out of 100 for a city</span></div></div>
      <div class="bcard__acts"><button class="btn btn--primary" type="button" id="whyFound">${ic('i-found')}Found a city</button><button class="btn" type="button" id="whyClimate">${ic('i-climate')}Climate</button></div>`, { x: e.clientX, y: e.clientY });
    $('#whyFound').onclick = () => { closeCard(); setMode('found'); };
    $('#whyClimate').onclick = () => { closeCard(); setLayer('climate'); };
  }

  // ------------------------------------------------------------------ title card and "what everyone gets"
  function fillCopy() {
    $$('[data-fig="home"]').forEach((n) => { n.textContent = nf.format(FIG.home); }); $$('[data-fig="shared"]').forEach((n) => { n.textContent = nf.format(FIG.shared); });
    $('[data-copy="sub"]').textContent = `That is about ${pp1()} sq ft per person. All 341.8 million people fit in one garden city, ${sizeOf(SC.total.landKm2 || 16180).replace(/<\/?em>/g, '').replace(/^A/, 'a')}.`;
  }
  function renderGets() {
    const pp = (v) => nf.format(Math.round(v / FIG.perHh / 10) * 10), parkPer = Math.round(((SC.total.parkKm2 || 2265) * 1e6 / POP) * 10.7639);
    const art = [
      `<svg class="art" viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" fill="#f3e7c3"/><rect x="28" y="26" width="144" height="108" rx="4" fill="#fffaf0" stroke="#8a5a34" stroke-width="4"/><path d="M28 80h64M92 26v70M92 110v24M124 80h48M124 60v40" stroke="#8a5a34" stroke-width="3" fill="none"/><rect x="38" y="36" width="34" height="22" rx="3" fill="#c8642f" opacity=".7"/><circle cx="145" cy="48" r="11" fill="#8dbb6c"/><rect x="134" y="104" width="28" height="18" rx="3" fill="#1f8a8a" opacity=".6"/><rect x="40" y="96" width="38" height="26" rx="3" fill="#b98a2e" opacity=".55"/><path d="M172 96h14v38h-14" fill="#9ccf9a" stroke="#2f6f4f" stroke-width="2"/></svg>`,
      `<svg class="art" viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" fill="#e3edd2"/><rect x="20" y="92" width="160" height="46" rx="6" fill="#fffaf0" stroke="#8a5a34" stroke-width="3"/><rect x="34" y="62" width="60" height="30" fill="#a8733f"/><path d="M30 62l34-22 34 22z" fill="#c8642f"/><circle cx="140" cy="62" r="22" fill="#69b0cd"/><path d="M124 62c5-5 10 5 16 0s11 5 16 0" stroke="#fff" stroke-width="3" fill="none"/><rect x="40" y="104" width="22" height="22" rx="3" fill="#b98a2e"/><rect x="72" y="104" width="22" height="22" rx="3" fill="#2f6f4f"/><rect x="104" y="104" width="22" height="22" rx="3" fill="#6a5aa8"/><rect x="136" y="104" width="22" height="22" rx="3" fill="#1f8a8a"/></svg>`,
      `<svg class="art" viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" fill="#cfe6b8"/><path d="M0 120c50-20 80 10 120-6s60-10 80-4v50H0z" fill="#8dbb6c"/><path d="M30 160c20-40 70-30 90-60s50-30 80-34" stroke="#f6efdd" stroke-width="9" fill="none" stroke-linecap="round"/><g fill="#2f6f4f"><circle cx="52" cy="70" r="20"/><circle cx="78" cy="58" r="16"/><circle cx="150" cy="118" r="18"/></g><g stroke="#5a3719" stroke-width="4"><path d="M52 86v20M78 72v20M150 132v16"/></g><rect x="150" y="30" width="26" height="46" fill="#fffaf0" stroke="#8a5a34" stroke-width="3"/><path d="M146 30h34" stroke="#6fae62" stroke-width="5"/></svg>`,
      `<svg class="art" viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" fill="#cfe1f2"/><path d="M0 130l50-70 30 34 34-58 46 64 40-30v90H0z" fill="#4f6685"/><path d="M114 36l12 18-10 6-8-8zM50 60l9 13-9 4-6-6z" fill="#fff"/><path d="M0 160v-22c60-14 140-14 200 0v22z" fill="#2f6f4f"/><g fill="none" stroke="#fff" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"><use href="#g-ski" x="20" y="112" width="34" height="34"/><use href="#g-wave" x="62" y="116" width="34" height="34"/><use href="#g-glasshouse" x="104" y="116" width="34" height="34"/><use href="#g-coaster" x="146" y="112" width="34" height="34"/></g></svg>`,
    ];
    const cards = [
      ['A home', nf.format(FIG.home), 'sq ft', 'for every household', 'Room for a real kitchen, a bedroom each, a workshop or a studio, and a terrace with a garden on it.', `About ${pp(FIG.home)} sq ft for each person`],
      ['Shared with the building', nf.format(FIG.shared), 'sq ft', 'more for every household', 'Your share of the rooms downstairs: kitchens, workshops, baths, places for children to play.', `About ${pp(FIG.shared)} sq ft for each person`],
      ['A park within a walk', 'About ' + Math.round(parkAccess() * 100) + '%', '', 'of homes are within 200 m of a park', `${S.grown.parks}% of the city is park, from pocket gardens to forests.`, `About ${nf.format(parkPer)} sq ft of park for each person`],
      ['Wonders', String(SC.total.attractionCount || 175), 'places', `in ${SC.rec.length} kinds`, 'Safari parks, surf lagoons, gardens under glass and a ski mountain inside a hill. Things almost no city can afford today.', 'Open to everyone, all year'],
    ];
    $('#getsGrid').innerHTML = cards.map((c, i) => `<article class="get">${art[i]}<div class="get__b"><small>${c[0]}</small><b class="num">${c[1]}<span>${c[2]}</span></b><strong>${c[3]}</strong><p>${c[4]}</p><p class="per">${c[5]}</p></div></article>`).join('');
  }
  const openGets = () => { renderGets(); openVeil('gets'); };
  $('#getsBtn').onclick = openGets; $('#titleGets').onclick = openGets;
  $('#getsShare').onclick = () => { closeVeil(true); setMode('photo'); };
  $('#titleAtlas').onclick = () => openAtlas();
  $('#titlePlay').onclick = () => { closeVeil(true); playScenario(SCN[SCN.length - 1]); say('Open land, and 341.8 million people waiting. Click a good site to found a city.', 0); };

  // ------------------------------------------------------------------ Atlas of starting places
  const SCN = [
    { id: 'big-sur', name: 'Everyone on the California coast', sub: 'One city from Big Sur to Monterey Bay.', f: 'one', split: [100], tag: 'Start here', art: { sea: 'W', ridges: [[.55, .0, .7, 1]], pins: [[.42, .5]] } },
    { id: 'bay-spillover', name: 'Two cities, one bay', sub: 'Two pins close enough to grow into each other.', f: 'split', split: [55, 45], art: { sea: 'S', lake: [.55, .55, .09], ridges: [[.1, .12, .9, .05]], pins: [[.42, .38], [.66, .6]] } },
    { id: 'coast-rockies-baja', name: 'Coast, Rockies, Baja', sub: 'Three cities share the country 40, 35, 25.', f: 'split', split: [40, 35, 25], art: { sea: 'W', ridges: [[.55, .05, .68, .75]], pins: [[.2, .35], [.75, .3], [.42, .85]] } },
    { id: 'four-corners', name: 'Four corners', sub: 'One city per census region, sized like the regions today.', f: 'split', split: [17, 21, 38, 24], art: { sea: 'around', ridges: [[.3, .2, .36, .8]], pins: [[.8, .3], [.55, .35], [.62, .72], [.2, .5]] } },
    { id: 'front-range', name: 'Under the Front Range', sub: 'Plains running into the Flatirons at Boulder.', f: 'one', split: [100], art: { sea: 'none', ridges: [[.3, .0, .22, 1], [.16, .0, .1, 1]], pins: [[.55, .5]] } },
    { id: 'puget-sound', name: 'Puget Sound', sub: 'Fjords, islands, and a volcano on the skyline.', f: 'one', split: [100], art: { sea: 'W', isles: [[.3, .3, .1], [.24, .62, .08], [.4, .8, .06]], ridges: [[.85, .1, .8, .9]], pins: [[.58, .45]] } },
    { id: 'tahoe', name: 'A ring around Lake Tahoe', sub: 'An alpine lake with the city on its shore.', f: 'one', split: [100], art: { sea: 'none', lake: [.5, .5, .2], ridges: [[.12, .1, .2, .9], [.86, .05, .8, .95]], pins: [[.5, .2]] } },
    { id: 'kona', name: 'Kona, on the volcano', sub: 'Slopes that fall straight into warm water.', f: 'one', split: [100], art: { sea: 'around', ridges: [[.5, .35, .56, .62]], pins: [[.36, .55]] } },
    { id: 'jackson-hole', name: 'Jackson Hole', sub: 'A tight valley floor: you will need the height dial.', f: 'one', split: [100], tag: 'Tight fit', art: { sea: 'none', ridges: [[.25, .0, .3, 1], [.75, .0, .72, 1]], pins: [[.5, .5]] } },
    { id: 'rio', name: 'Rio de Janeiro', sub: 'Granite peaks rising out of the bay.', f: 'world', split: [100], art: { sea: 'S', isles: [[.7, .8, .05]], ridges: [[.3, .3, .45, .45], [.6, .25, .7, .4]], pins: [[.5, .55]] } },
    { id: 'cape-town', name: 'Cape Town', sub: 'A flat-topped mountain between two oceans.', f: 'world', split: [100], art: { sea: 'W', ridges: [[.45, .5, .6, .62]], pins: [[.6, .35]] } },
    { id: 'blank', name: 'Open land', sub: 'No pins. Scout, then found your own.', f: 'one', split: [], tag: 'Blank map', art: { sea: 'S', ridges: [[.1, .1, .9, .16]], pins: [] } },
  ];
  const MORE = ['Baja', 'Amalfi coast', 'Queenstown'];
  const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  function scnArt(s, k) {
    const a = s.art, r = rnd(k * 97 + 13), Wd = 320, Hd = 180; let h = `<svg class="scn__art" viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="lg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8c896"/><stop offset=".55" stop-color="#c3d49b"/><stop offset="1" stop-color="#b5cf96"/></linearGradient></defs>`;
    const wav = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + 'Z';
    if (a.sea === 'around') { h += `<rect width="${Wd}" height="${Hd}" fill="#69b0cd"/>`; const pts = []; for (let t = 0; t < 24; t++) { const an = (t / 24) * 6.283, rr = 0.36 + r() * 0.1; pts.push([Wd / 2 + Math.cos(an) * Wd * rr, Hd / 2 + Math.sin(an) * Hd * rr * 1.15]); } h += `<path d="${wav(pts)}" fill="#a9dbe6" stroke="#a9dbe6" stroke-width="9" stroke-linejoin="round"/><path d="${wav(pts)}" fill="url(#lg${k})"/>`; }
    else { h += `<rect width="${Wd}" height="${Hd}" fill="url(#lg${k})"/>`;
      if (a.sea === 'W') { const pts = [[0, 0]]; for (let y = 0; y <= Hd; y += 15) pts.push([Wd * (0.2 + r() * 0.1 + (a.isles ? 0.22 : 0)), y]); pts.push([0, Hd]); h += `<path d="${wav(pts)}" fill="#a9dbe6" stroke="#a9dbe6" stroke-width="8" stroke-linejoin="round"/><path d="${wav(pts)}" fill="#69b0cd"/>`; }
      if (a.sea === 'S') { const pts = [[0, Hd]]; for (let x = 0; x <= Wd; x += 20) pts.push([x, Hd * (0.74 + r() * 0.1)]); pts.push([Wd, Hd]); h += `<path d="${wav(pts)}" fill="#a9dbe6" stroke="#a9dbe6" stroke-width="8" stroke-linejoin="round"/><path d="${wav(pts)}" fill="#69b0cd"/>`; } }
    for (const [x, y, rr] of a.isles || []) h += `<ellipse cx="${x * Wd}" cy="${y * Hd}" rx="${rr * Wd}" ry="${rr * Wd * 0.7}" fill="#c3d49b" stroke="#a9dbe6" stroke-width="4"/>`;
    for (const [x1, y1, x2, y2] of a.ridges || []) { const pts = []; for (let t = 0; t <= 8; t++) pts.push([lerp(x1, x2, t / 8) * Wd + (r() - 0.5) * 22, lerp(y1, y2, t / 8) * Hd + (r() - 0.5) * 10]); const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''); h += `<path d="${d}" fill="none" stroke="#b9a877" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/><path d="${d}" fill="none" stroke="#e9e2cf" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="translate(-3 -2)"/><path d="${d}" fill="none" stroke="#8d7f5c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".45" transform="translate(6 4)"/>`; }
    if (a.lake) h += `<ellipse cx="${a.lake[0] * Wd}" cy="${a.lake[1] * Hd}" rx="${a.lake[2] * Wd}" ry="${a.lake[2] * Wd * 0.8}" fill="#a9dbe6" stroke="#8cc9d9" stroke-width="2"/>`;
    (a.pins || []).forEach(([x, y], i) => { const sh = (s.split[i] || 30) / 100, rr = 14 + Math.sqrt(sh) * 26, pts = []; for (let t = 0; t < 14; t++) { const an = (t / 14) * 6.283, q = rr * (0.8 + r() * 0.4); pts.push([x * Wd + Math.cos(an) * q, y * Hd + Math.sin(an) * q * 0.85]); }
      h += `<path d="${wav(pts)}" fill="#f6efdd" stroke="#8f8566" stroke-width="1.200" stroke-linejoin="round"/>`; for (let t = 0; t < 7; t++) h += `<circle cx="${x * Wd + (r() - 0.5) * rr * 1.2}" cy="${y * Hd + (r() - 0.5) * rr}" r="${1.5 + r() * 2}" fill="#4f9a5c"/>`;
      h += `<path d="M${x * Wd} ${y * Hd}c-7-8-7-15 0-15s7 7 0 15z" fill="${HEX[i % 4]}" stroke="#fff" stroke-width="1.500"/>`; });
    if (!(a.pins || []).length) h += `<circle cx="${Wd / 2}" cy="${Hd * 0.45}" r="16" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="5 4"/>`;
    return h + '</svg>';
  }
  const saves = [{ name: 'Alder Bay at dusk', when: 'Today', split: [55, 45] }];
  function renderAtlas() {
    const q = $('#atlasSearch').value.trim().toLowerCase(), f = $('#atlasFilter [aria-checked="true"]').dataset.f, grid = $('#atlasGrid');
    let h = '';
    if (f === 'mine') {
      h = saves.map((s, i) => `<button class="scn" type="button" data-save="${i}">${scnArt({ art: SCN[1].art, split: s.split }, 40 + i)}<span class="scn__tag">Saved</span><span class="scn__body"><strong>${esc(s.name)}</strong><span class="scn__split">${s.split.map((v, k) => `<i style="flex:${v};background:${HEX[k]}"></i>`).join('')}</span><span class="scn__meta"><span>${s.split.length} cities</span><span>${esc(s.when)}</span></span></span></button>`).join('') +
        `<button class="scn scn--slot" type="button" id="saveSlot">${ic('i-plus')}<br>Save the city on screen</button><div class="scn scn--slot" aria-hidden="true">Empty slot</div>`;
    } else {
      const list = SCN.filter((s) => (f === 'all' || s.f === f) && (!q || (s.name + ' ' + s.sub).toLowerCase().includes(q)));
      h = list.map((s) => `<button class="scn" type="button" data-scn="${s.id}">${scnArt(s, SCN.indexOf(s))}${s.tag ? `<span class="scn__tag">${esc(s.tag)}</span>` : ''}<span class="scn__body"><strong>${esc(s.name)}</strong><p>${esc(s.sub)}</p><span class="scn__split" aria-hidden="true">${(s.split.length ? s.split : [0]).map((v, k) => `<i style="flex:${v || 1};background:${s.split.length ? HEX[k % 4] : 'repeating-linear-gradient(-45deg,transparent 0 4px,rgba(176,80,42,.4) 4px 6px)'}"></i>`).join('')}</span><span class="scn__meta"><span>${s.split.length ? (s.split.length === 1 ? 'One city' : s.split.length + ' cities') : 'No city yet'}</span><span>${s.split.length ? s.split.join(' / ') + '%' : '341.8M waiting'}</span></span></span></button>`).join('');
      if (list.length && f !== 'split') h += `<p class="atlas__more">More places: ${MORE.map((m) => `<button class="pill" type="button" data-more="${m}">${m}</button>`).join('')} and anywhere you search.</p>`;
      $('#atlasEmpty').hidden = list.length > 0; $('#atlasEmpty').textContent = `Nothing matches "${q}". Press Enter to fly there and start with open land.`;
    }
    if (f === 'mine') $('#atlasEmpty').hidden = true;
    grid.innerHTML = h;
  }
  function playScenario(s) {
    closeVeil();
    if (!s.split.length) { S.cities.forEach((c) => { c.founded = false; c.share = 0; c.g = 0; }); }
    else { const sp = s.split.length === 1 ? [0.55, 0.45] : [s.split[0] / (s.split[0] + s.split[1]), s.split[1] / (s.split[0] + s.split[1])]; S.cities.forEach((c, i) => { c.founded = true; c.share = sp[i]; c.g = 0; c.fresh = true; }); S.playing = true; }
    S.sel = 0; if (S.stop !== 'orbit') setStop('orbit');
    setMode(s.split.length ? 'scout' : 'found'); renderPool(); renderCities(); renderMarks(); renderClock(); goals(); redraw();
    say(s.split.length ? `${s.name}. In this mock the same recorded bay stands in for it.` : 'Open land. The greener the ground, the better the site.', 7000);
  }
  const surprise = () => playScenario(SCN[1 + Math.floor(Math.random() * (SCN.length - 2))]);
  $('#atlasGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-scn]'), sv = e.target.closest('[data-save]'), m = e.target.closest('[data-more]');
    if (b) playScenario(SCN.find((s) => s.id === b.dataset.scn));
    else if (sv) playScenario({ name: saves[+sv.dataset.save].name, split: saves[+sv.dataset.save].split });
    else if (m) playScenario({ name: m.dataset.more, split: [100] });
    else if (e.target.closest('#saveSlot')) { saves.push({ name: `${founded()[0]?.name || 'Open land'}, year ${YEARS}`, when: 'Just now', split: founded().map((c) => Math.round(c.share * 100)) }); renderAtlas(); }
  });
  $('#atlasSearch').addEventListener('input', renderAtlas);
  $$('#atlasFilter button').forEach((b) => { b.onclick = () => { $$('#atlasFilter button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); renderAtlas(); }; });
  $('#atlasDice').onclick = surprise;
  $('#saveBtn').onclick = () => { saves.push({ name: `${founded()[0]?.name || 'Open land'}, ${fmtHour(S.hour)}`, when: 'Just now', split: founded().map((c) => Math.round(c.share * 100)) }); stamp('Saved to My cities', 'Slot ' + saves.length + ' of 3'); };

  // ------------------------------------------------------------------ Wonders: atlas, showcase, supply and demand
  // One hero concept per kind. "per" is what one venue serves a year, taken from the named reference
  // venue's visits today (ski: the underground Breckenridge model, 2.92 M). null = no figure yet.
  const HERO = {
    safari: { pitch: 'Dawn tram across open grassland, giraffes level with the window.', sky: ['#f6c98a', '#f3e6b6'], per: 1.6e6, perSrc: 'San Diego Zoo Safari Park' },
    'theme-park': { pitch: 'The lift hill at dusk, the whole city lit below the first drop.', sky: ['#f0a36b', '#f7d9a0'], per: 17.8e6, perSrc: 'Magic Kingdom, one gate' },
    glasshouse: { pitch: 'A rainforest under glass, canopy walk in the mist, snow outside.', sky: ['#a9d9c6', '#e6f2d8'], per: 2.25e6, perSrc: 'Kew Gardens' },
    'marine-lagoon': { pitch: 'A tunnel of glass under the lagoon, rays crossing overhead.', sky: ['#6fb7d6', '#c9ecf0'], per: 2.9e6, perSrc: 'Georgia Aquarium' },
    'surf-lagoon': { pitch: 'A perfect wave every ten seconds, a beach at the end of the tram line.', sky: ['#7cc7e6', '#e8f4d8'], per: 1.2e6, perSrc: 'Tropical Islands dome' },
    'rewilded-reserve': { pitch: 'Bison on the skyline with towers behind them, a boardwalk through the marsh.', sky: ['#bcd7a0', '#eef0c8'], per: 0.95e6, perSrc: 'Rocky Mountain Arsenal refuge' },
    'stadium-grounds': { pitch: 'A hundred thousand voices in a bowl cut into the hillside, festival fields beyond.', sky: ['#e9a57a', '#f6dfb0'], per: null },
    'dark-sky': { pitch: 'The city dims at ten, the dome opens, and the Milky Way comes out.', sky: ['#27325c', '#59608f'], per: 1.6e6, perSrc: 'Griffith Observatory' },
    'canyon-park': { pitch: 'A gorge of climbing walls and white water, ropes strung bank to bank.', sky: ['#e2b889', '#f1e3c1'], per: null },
    'underground-ski': { pitch: 'A hillside door, a cold breath, and a whole ski mountain inside, open in July.', sky: ['#9fc4e6', '#eef4fa'], per: 2.92e6, perSrc: 'underground Breckenridge model' },
    'thermal-baths': { pitch: 'Steam rising off terraced pools at first light, snow on the rim.', sky: ['#9fd0d8', '#f0ead2'], per: null },
    'quarry-amphitheater': { pitch: 'A stage at the bottom of a stone bowl, ten thousand lanterns up the walls.', sky: ['#c48a6a', '#f0d2a8'], per: null },
    'sculpture-park': { pitch: 'Works the size of buildings, set in meadows you can walk for a day.', sky: ['#cfe0a6', '#f4f0d0'], per: null },
    'greenway-loop': { pitch: 'A 40 km ring of trees you can cycle without crossing a single road.', sky: ['#a9d6a0', '#eaf2cc'], per: null },
  };
  const glyphType = (g) => SC.rec.find((r) => r.glyph === g)?.id;
  const heroBg = (g) => { const h = HERO[glyphType(g)] || { sky: ['#9ed3e8', '#dff0d2'] }; return `linear-gradient(170deg, ${h.sky[0]}, ${h.sky[1]} 75%)`; };
  function heroSvg(g, cls = '') {
    const c = FAM[g] || '#2f6f4f';
    return `<svg class="${cls}" viewBox="0 0 640 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="130" cy="62" r="30" fill="#fff" opacity=".5"/><path d="M0 190c90-40 150 6 240-22s150-50 240-18 110 8 160-10v110H0z" fill="${c}" opacity=".35"/><path d="M0 215c120-30 210 12 330-12s200-12 310 4v43H0z" fill="${c}" opacity=".6"/><g transform="translate(452 34) scale(5.4)" fill="none" stroke="#fff" stroke-width="1.400" stroke-linecap="round" stroke-linejoin="round" opacity=".95"><use href="#g-${g}" width="24" height="24"/></g><path d="M0 238c160-18 300 8 640-6v18H0z" fill="#20301f" opacity=".5"/></svg>`;
  }
  const countOf = (id) => SC.attractions.filter((a) => a.type === id).length + (S.extra[id] || 0);
  const multOf = (id) => S.mult[id] ?? (id === 'underground-ski' ? 10 : 1);
  function meter(id, mult = multOf(id)) {
    const r = recOf(id), h = HERO[id] || {}; if (!r || !r.usVisits || !h.per) return { known: false, demand: 1, supply: 0, need: 0 };
    const demand = r.usVisits * mult, supply = countOf(id) * h.per;
    return { known: true, demand, supply, need: Math.ceil(demand / h.per), per: h.per };
  }
  let showId = 'underground-ski';
  function renderWonders() {
    const total = SC.attractions.length + Object.values(S.extra).reduce((a, b) => a + b, 0);
    $('#watlasSub').textContent = `${nf.format(total)} places in ${SC.rec.length} kinds that hardly any city can afford today. Pick one to see it, find it, and size it.`;
    $('#watlasList').innerHTML = SC.rec.map((r) => { const m = meter(r.id), k = m.known ? clamp(m.supply / m.demand) : 0;
      return `<li><button class="wrow" type="button" role="option" aria-selected="${r.id === showId}" data-w="${r.id}" style="--fam:${FAM[r.glyph]}"><span class="wrow__g">${ic('g-' + r.glyph)}</span><span><strong>${esc(r.name)}</strong><small>${countOf(r.id)} here, ${r.usCount ?? 'no count for'} in the US now</small></span><span class="wrow__m${m.known && k < 0.999 ? ' is-short' : ''}" title="${m.known ? 'Supply against demand' : 'No visitor figure yet'}">${m.known ? `<span class="bar"><i style="width:${k * 100}%"></i></span>` : ''}</span></button></li>`; }).join('');
    renderShowcase();
  }
  function renderShowcase() {
    const r = recOf(showId), h = HERO[showId], m = meter(showId), mult = multOf(showId), where = SC.attractions.filter((a) => a.type === showId).slice(0, 5);
    const short = m.known && m.supply < m.demand * 0.999, scale = m.known ? Math.max(m.demand, m.supply) : 1;
    $('#showcase').innerHTML = `<div class="hero" style="background:${heroBg(r.glyph)}">${heroSvg(r.glyph)}<div class="hero__txt"><h3>${esc(r.name)}</h3><p>${esc(h.pitch)}</p></div></div>
      <div class="show__grid"><div><h4>What it is</h4><p>${esc(r.blurb)}</p>
        <div class="show__facts"><div><b class="num">${nf.format(r.footprintHa)}</b><span>hectares each${r.underground ? ', at the surface' : ''}</span></div><div><b class="num">${countOf(showId)}</b><span>in this city</span></div><div><b class="num">${r.usCount ?? 'n/a'}</b><span>in the US today</span></div></div>
        <h4 style="margin-top:14px">Find one</h4><div class="show__where">${where.map((a) => `<button class="pill" type="button" data-go="${SC.attractions.indexOf(a)}">${ic('i-fly')}${esc(a.name)}</button>`).join('')}</div></div>
      <div class="sd"><h4>Enough for everyone?</h4>${m.known ? `
        <div class="sd__bars"><div class="sd__row"><span>Demand</span><span class="sd__track"><i class="d" style="width:${(m.demand / scale) * 100}%"></i></span><b>${fmtM(m.demand)}</b></div>
        <div class="sd__row"><span>This city</span><span class="sd__track"><i class="s${short ? ' is-short' : ''}" style="width:${Math.max(1.5, (m.supply / scale) * 100)}%"></i></span><b>${fmtM(m.supply)}</b></div></div>
        <p class="sd__verdict${short ? ' is-short' : ''}">${short ? `Short by ${nf.format(m.need - countOf(showId))}. It takes ${nf.format(m.need)} to give everyone a turn.` : `Covered, with room for ${fmtM(m.supply - m.demand)} more visits a year.`}</p>
        <label class="sd__dial"><span>How much more than today?</span><b class="num">${mult}×</b><input type="range" min="1" max="20" step="1" value="${mult}" id="multDial" style="--fill:${((mult - 1) / 19) * 100}%" aria-label="Demand as a multiple of today's visits"></label>
        <p class="sd__note">Demand = ${fmtM(r.usVisits)} US visits a year today × ${mult}. One venue serves ${fmtM(m.per)} a year (${esc(h.perSrc)}).${showId === 'underground-ski' ? ' Skiing starts at 10×: no lift lines, no drive, open all year.' : ''}</p>
        ${short ? `<button class="btn btn--primary" type="button" id="buildNeed" style="margin-top:10px">${ic('i-plus')}Add ${nf.format(m.need - countOf(showId))} and regrow</button>` : ''}` : `<p>No yearly visitor figure for this kind yet, so there is no meter. It gets one as soon as the research has a number for what one venue serves.</p>`}
      </div></div>
      <div class="show__acts"><button class="btn btn--primary" type="button" id="showFly">${ic('i-fly')}Fly to the nearest</button><button class="btn" type="button" id="showTour">${ic('i-tour')}Tour all ${countOf(showId)}</button><button class="btn btn--quiet" type="button" id="showLayer">${ic('i-layers')}Show on the map</button>${showId === 'underground-ski' ? `<a class="btn btn--brass" href="../ski.html">${ic('g-ski')}Open the mountain</a>` : ''}</div>`;
  }
  $('#watlasList').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) { showId = b.dataset.w; renderWonders(); } });
  $('#watlasList').addEventListener('keydown', (e) => { const bs = $$('.wrow'), i = bs.indexOf(document.activeElement); const d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i >= 0 && d) { const n = bs[(i + d + bs.length) % bs.length]; showId = n.dataset.w; renderWonders(); $(`.wrow[data-w="${showId}"]`).focus(); e.preventDefault(); e.stopPropagation(); } });
  $('#showcase').addEventListener('input', (e) => { if (e.target.id === 'multDial') { S.mult[showId] = +e.target.value; renderWonders(); const n = $('#multDial'); if (n) n.focus(); goals(); } });
  $('#showcase').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go) { const a = SC.attractions[+t.dataset.go]; closeVeil(); flyWonder(a); }
    else if (t.id === 'showFly') { closeVeil(); flyWonder(SC.attractions.find((a) => a.type === showId)); }
    else if (t.id === 'showTour') { closeVeil(); startTour(SC.attractions.filter((a) => a.type === showId).slice(0, 8)); }
    else if (t.id === 'showLayer') { closeVeil(); S.focusType = showId; setLayer('rec'); say('Purple is close. Other kinds are dimmed.', 4000); }
    else if (t.id === 'buildNeed') { const m = meter(showId); S.extra[showId] = (S.extra[showId] || 0) + m.need - countOf(showId); renderWonders(); goals(); closeVeil(); regrow(`Adding ${recOf(showId).name.toLowerCase()}s. Each takes land, so the city grows a little.`); }
  });
  function flyWonder(a) { if (!a) return; const m = { ...a, rec: recOf(a.type) }; const go = () => { panTo(a.x, a.y); S.tour = { cur: LANDMARKS.find((l) => l.name === a.name) || m, single: true }; S.ring = { x: a.x, y: a.y, d: 54 }; renderMarks(); setTimeout(() => wonderCard(m, toScreen(a.x, a.y)), reduced() ? 0 : 750); }; if (S.stop !== 'orbit') { setStop('orbit'); setTimeout(go, 850); } else go(); }
  let tourT = 0;
  function startTour(stops) {
    clearTimeout(tourT); if (!stops.length) return; if (S.stop !== 'orbit') setStop('orbit');
    let i = 0; const step = () => { const a = stops[i], r = recOf(a.type); S.visited.add(r.id); S.tour = { cur: LANDMARKS.find((l) => l.name === a.name) || a }; S.ring = { x: a.x, y: a.y, d: 54 }; panTo(a.x, a.y); renderMarks(); goals();
      say(`Stop ${i + 1} of ${stops.length}: ${a.name}, ${/^[aeiou]/i.test(r.name) ? 'an' : 'a'} ${r.name.toLowerCase()}. Esc ends the tour.`, 0); i++;
      tourT = setTimeout(i < stops.length ? step : () => { S.tour = null; S.ring = null; renderMarks(); say('Tour over. Press R for all the wonders.', 5000); }, reduced() ? 1200 : 2600); };
    setTimeout(step, S.stop === 'orbit' ? 0 : 850);
  }
  const stopTour = () => { clearTimeout(tourT); if (S.tour) { S.tour = null; S.ring = null; renderMarks(); wren.classList.add('is-off'); } };
  $('#grandTour').onclick = () => { closeVeil(); startTour(SC.rec.map((r) => LANDMARKS.find((l) => l.type === r.id)).filter(Boolean)); };

  // ------------------------------------------------------------------ dialogs
  let lastFocus = null;
  function openVeil(id) { closeVeil(true); lastFocus = document.activeElement; const v = $('#' + id); v.hidden = false; if (id === 'title') $('#hud').classList.add('is-hidden'); const f = v.querySelector('input[type="search"], [aria-selected="true"], button'); if (f) f.focus(); }
  function closeVeil(keep) { if (!$('#title').hidden && S.mode !== 'photo') $('#hud').classList.remove('is-hidden'); $$('.veil').forEach((v) => { v.hidden = true; }); if (!keep && lastFocus && lastFocus.focus) { lastFocus.focus(); lastFocus = null; } }
  const veilOpen = () => $$('.veil').find((v) => !v.hidden);
  const openAtlas = () => { renderAtlas(); openVeil('atlas'); };
  function openWonders(id) { if (id) showId = id; renderWonders(); openVeil('wondersAtlas'); }
  $('#atlasBtn').onclick = openAtlas; $('#atlasClose').onclick = () => closeVeil();
  $('#wondersBtn').onclick = () => openWonders(); $('#thumbWonders').onclick = () => openWonders();
  $('#helpBtn').onclick = () => openVeil('keys'); $('#gearBtn').onclick = () => openVeil('settings');
  $$('[data-close]').forEach((b) => { b.onclick = () => closeVeil(); });
  $$('.veil').forEach((v) => {
    v.addEventListener('pointerdown', (e) => { if (e.target === v && v.id !== 'title') closeVeil(); });
    v.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = $$('button, a[href], input, [tabindex="0"]', v).filter((x) => !x.disabled && x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } });
  });
  $('#thumbLayers').onclick = () => { const l = $('.layers'); const o = !l.classList.contains('is-open'); l.classList.toggle('is-open', o); $('#hud').classList.toggle('has-sheet', o); if (!o) setLayer('off'); else if (S.layer === 'off') setLayer('parks'); };
  $('#thumbGoals').onclick = () => toggleGoals(true);
  $('#setMotion').onchange = (e) => root.classList.toggle('less-motion', e.target.checked);
  $('#setPattern').onchange = (e) => { S.cb = e.target.checked; setLayer(S.layer, true); };
  $('#setGuide').onchange = (e) => { if (!e.target.checked) wren.classList.add('is-off'); };
  $('#replayIntro').onclick = () => { closeVeil(); playScenario(SCN[SCN.length - 1]); };
  const KEYS = [
    ['Tools', [['Scout', '1'], ['Found a city', '2'], ['Protect land', '3'], ['Bounds', '4'], ['Shape (dials)', '5'], ['Walk', '6'], ['Postcard and share', '7'], ['Undo, redo a drawing', 'Ctrl Z', 'Ctrl Y'], ['Act with the tool', 'Enter'], ['Back out, close, end a tour', 'Esc']]],
    ['Camera', [['Move', 'W A S D', 'or arrows'], ['Zoom in, out', '+ −', 'or Z X'], ['Zoom to the pointer', 'Scroll'], ['Fly one step closer', 'Double-click'], ['Previous, next city', 'Q E'], ['Fly to the selected city', 'F'], ['Region view', 'Home']]],
    ['Time', [['Day or night', 'N'], ['Nudge the sun', '[ ]'], ['Pause or resume the build', 'Space'], ['Build speed', ', .'], ['Regrow with new dials', 'Enter']]],
    ['Panels', [['Atlas of starting places', 'A*'], ['Wonders', 'R'], ['Goals', 'G'], ['Data layers', 'L'], ['A layer directly', 'Shift 0-8'], ['Hide the HUD', 'H'], ['These keys', '?'], ['Save', 'Ctrl S']]],
  ];
  $('#keysBody').innerHTML = KEYS.map(([t, rows]) => `<section><h3>${t}</h3><ul>${rows.map(([a, k, alt]) => `<li><span>${a}</span><span>${k.split(' ').map((x) => `<kbd>${x.replace('*', '')}</kbd>`).join('')}${alt ? `<small>&nbsp;${alt}</small>` : ''}</span></li>`).join('')}</ul></section>`).join('') + '<p class="fine" style="grid-column:1/-1">A opens the Atlas only while the map does not have focus for moving; with the map focused, A moves left and Shift A opens the Atlas.</p>';

  // ------------------------------------------------------------------ keyboard
  const held = new Set(); let panRaf = 0;
  function panLoop() { const sp = 14; let dx = 0, dy = 0; if (held.has('a') || held.has('arrowleft')) dx += sp; if (held.has('d') || held.has('arrowright')) dx -= sp; if (held.has('w') || held.has('arrowup')) dy += sp; if (held.has('s') || held.has('arrowdown')) dy -= sp; if (dx || dy) { S.pan.x += dx; S.pan.y += dy; applyPan(); panRaf = requestAnimationFrame(panLoop); } else panRaf = 0; }
  document.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  document.addEventListener('keydown', (e) => {
    const k = e.key, lk = k.toLowerCase(), typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
    if (k === 'Escape') { if (veilOpen()) closeVeil(); else if (!source.hidden) source.hidden = true; else if (S.tour) stopTour(); else if (!bcard.hidden) closeCard(); else if ($('#hud').classList.contains('is-hidden') && S.mode !== 'photo') $('#hud').classList.remove('is-hidden'); else if (S.mode !== 'scout') setMode('scout'); else if (S.layer !== 'off') setLayer('off'); e.preventDefault(); return; }
    if (typing || veilOpen() || e.altKey || e.metaKey) return;
    if (e.ctrlKey) { if (lk === 's') { $('#saveBtn').click(); e.preventDefault(); } else if (lk === 'z') { e.shiftKey ? redoShape() : undoShape(); e.preventDefault(); } else if (lk === 'y') { redoShape(); e.preventDefault(); } return; }
    if (e.shiftKey && /^Digit[0-8]$/.test(e.code)) { setLayer(LAYERS[+e.code.slice(5)].id); e.preventDefault(); return; }
    if (e.shiftKey && lk === 'a') { openAtlas(); e.preventDefault(); return; }
    const onMap = document.activeElement === world || document.activeElement === document.body;
    if (['w', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(lk) || (lk === 'a' && onMap)) {
      if (lk.startsWith('arrow') && !onMap) return;
      held.add(lk); if (!panRaf) panLoop(); e.preventDefault(); return;
    }
    if (/^[1-7]$/.test(k)) { setMode(TOOLS[+k - 1].id); e.preventDefault(); return; }
    const act = {
      a: openAtlas, r: () => openWonders(), g: () => toggleGoals(), n: flipSun, h: () => $('#hud').classList.toggle('is-hidden'), '?': () => openVeil('keys'), '/': () => openVeil('keys'),
      l: () => { if (phone()) $('#thumbLayers').click(); else { const i = LAYERS.findIndex((x) => x.id === S.layer); setLayer(LAYERS[(i + 1) % LAYERS.length].id); } },
      '+': () => zoomBy(1), '=': () => zoomBy(1), z: () => zoomBy(1), '-': () => zoomBy(-1), x: () => zoomBy(-1), home: () => setStop('orbit'),
      q: () => { const fs = founded(); if (fs.length) flyCity(S.cities.indexOf(fs[(fs.indexOf(S.cities[S.sel]) - 1 + fs.length) % fs.length])); },
      e: () => { const fs = founded(); if (fs.length) flyCity(S.cities.indexOf(fs[(fs.indexOf(S.cities[S.sel]) + 1) % fs.length])); },
      f: () => { if (S.cities[S.sel]?.founded) flyCity(S.sel); },
      '[': () => setHour(S.hour - 0.5), ']': () => setHour(S.hour + 0.5),
      ' ': () => { if (e.target.tagName !== 'BUTTON') $('#playBtn').click(); else return true; },
      ',': () => { const b = $$('.speed button'), i = b.findIndex((x) => x.getAttribute('aria-checked') === 'true'); b[Math.max(0, i - 1)].click(); },
      '.': () => { const b = $$('.speed button'), i = b.findIndex((x) => x.getAttribute('aria-checked') === 'true'); b[Math.min(b.length - 1, i + 1)].click(); },
      enter: () => { if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return true; if (drawing()) { if (S.live && S.live.length > 2) commitShape(); } else if (S.mode === 'shape') doRegrow(); else if (S.mode === 'found') { const i = S.cities.findIndex((c) => !c.founded); if (i >= 0) foundCity(i); } else if (S.mode === 'photo') $('#photoSave').click(); else zoomBy(1); },
    }[lk];
    if (act && !act()) e.preventDefault();
  });

  // ------------------------------------------------------------------ screen-reader summary of the city
  function summary() {
    const fs = founded(), r = rest();
    $('#citySummary').textContent = fs.length ? `${fs.length === 1 ? 'One city' : fs.length + ' cities'}: ${fs.map((c) => `${c.name}, ${fmtM(c.share * POP)} people`).join('; ')}. ${r > 0.004 ? fmtM(r * POP) + ' people are waiting for a city. ' : 'Everyone is housed. '}${Math.round(parkAccess() * 100)} percent of homes are within 200 metres of a park. Average height ${S.grown.floors} floors. View: ${{ orbit: 'region', district: 'district', street: 'street' }[S.stop]}. Tool: ${S.mode}.${S.layer !== 'off' ? ' Layer: ' + LAYERS.find((l) => l.id === S.layer).name + '.' : ''}` : 'Open land with no city. Press 2, then Enter, to found one at the best site.';
  }

  // ------------------------------------------------------------------ boot
  addEventListener('resize', () => { applyPan(); drawMini(); });
  fillCopy(); renderPool(); renderCities(); renderTray(); renderClock(); setHour(+(hashP.get('t') || 14), true); goals(); goalsReady = true; summary();
  Promise.all([load('land', 'backdrops/orbit-land-day.jpg'), load('orbit', 'backdrops/orbit-day.jpg'), load('a', 'backdrops/field-a.png'), load('b', 'backdrops/field-b.png'), load('c', 'backdrops/field-c.png')]).then(() => {
    FIELD.a = readField('a'); FIELD.b = readField('b'); FIELD.c = readField('c');
    if (FIELD.a) { let n = 0; for (let i = 1; i < FIELD.a.length; i += 4) if (FIELD.a[i]) n++; CITYN = n || 1; }
    makeLights(); draw(); renderMarks(); applyPan();
    // loading as play: the land arrives first, then the closer frames
    Promise.all([load('district', 'backdrops/district-day.jpg'), load('street', 'backdrops/street-day.jpg')]).then(() => { makeLights(); boot2(); });
  });
  function boot2() {
    const h = hashP;
    { const st = h.get('stop') || (h.get('mode') === 'walk' ? 'street' : ''); if (st) { S.stop = st; root.dataset.stop = st; $$('.ladder button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.stop === st))); draw(); renderMarks(); } }
    if (h.get('mode')) setMode(h.get('mode')); else if (intro) { setMode('found'); say('Open land, and 341.8 million people waiting. Click a good site to found a city.', 0); } else say('Welcome back. Drag a brass grip to move people between your cities.', 8000);
    if (h.get('layer')) setLayer(h.get('layer'), true);
    if (h.get('split')) { const p = h.get('split').split('-').map((x) => +x / 100); S.cities.forEach((c, i) => { if (p[i] != null) c.share = p[i]; }); renderPool(); renderCities(); renderMarks(); redraw(); goals(); }
    if (h.get('g')) { const g = +h.get('g'); S.cities.forEach((c) => { if (c.founded) c.g = g; }); S.playing = false; renderClock(); renderMarks(); redraw(); }
    if (h.get('shapes')) { S.shapes = h.get('shapes').split('.').map((t) => ({ kind: t[0] === 'p' ? 'protect' : 'bounds', pts: dec(t.slice(1)) })).filter((x) => x.pts.length > 2); afterShapes(' '); }
    if (h.get('demo') && drawing()) demoShapes(S.mode);
    if (h.get('gets')) openGets();
    if (h.get('why')) whyHere({ x: 0.3, y: 0.42 }, { clientX: innerWidth * 0.3, clientY: innerHeight * 0.45 });
    if (!location.hash || h.get('title') === '1') openVeil('title');
    if (h.get('atlas')) openAtlas();
    if (h.get('wonders')) openWonders(h.get('wonders') === '1' ? undefined : h.get('wonders'));
    if (h.get('goals')) toggleGoals(true);
    if (h.get('keys')) openVeil('keys');
    if (h.get('card')) { const bs = SC.buildings[S.stop] || []; const b = [...bs].sort((p, q) => Math.hypot(p.x - 0.52, p.y - 0.5) - Math.hypot(q.x - 0.52, q.y - 0.5))[0]; if (b) { S.ring = { x: b.x, y: b.y - b.hpx / 2, d: S.stop === 'street' ? 110 : 40 }; renderMarks(); buildingCard(b, toScreen(b.x, b.y - b.hpx)); } }
    if (h.get('lm')) { const m = LANDMARKS.find((l) => l.type === h.get('lm')); if (m) { S.tour = { cur: m, single: true }; renderMarks(); wonderCard(m, toScreen(m.x, m.y)); } }
    document.body.dataset.ready = '1';
    requestAnimationFrame(tick);
  }
  window.__hud = { postcardCanvas, S, setMode, setLayer, setHour, setStop, foundCity, openAtlas, openWonders, say, startTour };
})();
