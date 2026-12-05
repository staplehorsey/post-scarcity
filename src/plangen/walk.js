// plangen stage 4: "jump in". A small three.js view of one generated home: walls extruded to the ceiling with door
// and window openings, floors toned by room, furniture as boxes. Two modes: 'doll' (the roof off, orbit with a drag,
// wheel to zoom) and 'walk' (eye height; W A S D or the arrow keys to move, drag to look; walls stop you).
// Browser only; the rest of plangen does not import this file.
import * as THREE from '../vendor/three.module.min.js';
import { resolveUnit } from '../homes/schema.js';
import { cutWall } from '../homes/analysis.js';
import { centroid, pointInPoly, segDist } from '../homes/geom.js';

const CEIL = 2.7, DOOR_H = 2.1;
const FLOOR = { living: 0xd9b98a, dining: 0xd9b98a, kitchen: 0xcfb086, bedroom: 0xc9b79c, guest: 0xc9b79c, study: 0xbfa880, studio: 0xbdb5a2, workshop: 0xb5ad9a, playroom: 0xe0c3a0, bath: 0xbfd3da, wc: 0xbfd3da,
  laundry: 0xc7d2d4, utility: 0xc9cccb, entry: 0xc8b48f, hall: 0xcdb892, storage: 0xbdb6a6, dressing: 0xc4b8a4, pantry: 0xc2baa2, nook: 0xcdb892, terrace: 0xa98d63, wintergarden: 0xa9c79d };
const furnH = (it) => {
  const k = it.kind;
  if (it.lib.free) return 0;
  if (/^bed\.bunk/.test(k)) return 1.6;
  if (/^bed\.|^cot|lounger/.test(k)) return 0.5;
  if (/wardrobe|fridge|locker|toolwall|coats|shelves|bookshelf/.test(k)) return 1.95;
  if (/cupboard/.test(k)) return 0.9;
  if (/sofa|armchair|rocker|beanbag/.test(k)) return 0.75;
  if (/bench|bootbench|windowseat|toybox|stool|chair/.test(k)) return 0.45;
  if (/table\.coffee|table\.side/.test(k)) return 0.42;
  if (/table|desk|workbench|drawingtable/.test(k)) return 0.75;
  if (/counter|island|sink|hob|washer|dryer|range|dishwasher|basin/.test(k)) return 0.9;
  if (/bath|shower\b/.test(k)) return 0.55;
  if (/^wc/.test(k)) return 0.42;
  if (/planter|herbbed|hedge/.test(k)) return 0.6;
  if (/plant|tree/.test(k)) return 1.3;
  if (/piano/.test(k)) return 1.2;
  if (/den|easel/.test(k)) return 1.4;
  return 0.6;
};
const furnColor = (it) => {
  const k = it.kind;
  if (it.lib.plant) return 0x6f9a6b;
  if (/^bed/.test(k)) return 0xf3efe6;
  if (/sofa|armchair|beanbag|rocker/.test(k)) return 0xb9785a;
  if (/bath|shower|wc|basin|sink|washer|dryer|fridge|dishwasher/.test(k)) return 0xf2f5f6;
  if (/counter|island|hob|range/.test(k)) return 0x8d8a82;
  if (/wardrobe|shelves|bookshelf|cupboard|coats|toolwall/.test(k)) return 0xa8875c;
  return 0xc9a877;
};

/** Is WebGL there? (Headless browsers and old machines may not have it.) */
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/**
 * createWalk(container, unitSpec, { mode }) -> { setMode, dispose, mode, stats }.
 * unitSpec is an authored toolkit unit (as plangen emits them).
 */
export function createWalk(container, unitSpec, opts = {}) {
  const u = resolveUnit(unitSpec);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe9ee);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', `Inside ${u.name}. Drag to look round; W A S D or arrow keys to walk.`);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 400);
  scene.add(new THREE.AmbientLight(0xffffff, 1.55));
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6d9c0, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.1);
  sun.position.set(-30, 60, -20);
  scene.add(sun);
  const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...o });
  const group = new THREE.Group();
  scene.add(group);
  const ceilings = new THREE.Group();
  group.add(ceilings);
  const V = (p, y = 0) => new THREE.Vector3(p[0], y, p[1]);
  const flat = (poly, y, material) => {
    const sh = new THREE.Shape(poly.map((q) => new THREE.Vector2(q[0], q[1])));
    const g = new THREE.ShapeGeometry(sh);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, material);
    m.position.y = y;
    return m;
  };
  const prism = (poly, y0, y1, material) => {
    const sh = new THREE.Shape(poly.map((q) => new THREE.Vector2(q[0], q[1])));
    const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, material);
    m.position.y = y1;
    return m;
  };
  const wallBox = (a, b, y0, y1, thick, material) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.02 || y1 - y0 < 0.02) return null;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + thick * 0.5, y1 - y0, thick), material);
    m.position.set((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2);
    m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    return m;
  };
  // ---- floors and ceilings
  for (const r of u.rooms) {
    group.add(flat(r.poly, 0, mat(FLOOR[r.type] ?? 0xcdb892)));
    if (!r.outdoor) ceilings.add(flat(r.poly, CEIL, new THREE.MeshBasicMaterial({ color: 0xf4f0e6, side: THREE.DoubleSide })));
  }
  // ---- walls, with the openings cut out
  const wallMat = mat(0xf2ede2), extMat = mat(0xe9e2d2), glass = new THREE.MeshLambertMaterial({ color: 0x9fc6d8, transparent: true, opacity: 0.28, side: THREE.DoubleSide }), frameMat = mat(0x5a544b);
  const solids = []; // wall pieces that stop a walker: [a, b]
  const onWall = (w, g) => {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len;
    const off = (p) => Math.abs((p[0] - w.a[0]) * uy - (p[1] - w.a[1]) * ux);
    if (off(g.p1) > 0.03 || off(g.p2) > 0.03) return false;
    const t1 = (g.p1[0] - w.a[0]) * ux + (g.p1[1] - w.a[1]) * uy, t2 = (g.p2[0] - w.a[0]) * ux + (g.p2[1] - w.a[1]) * uy;
    return Math.max(t1, t2) > 0.01 && Math.min(t1, t2) < len - 0.01;
  };
  const wins = u.windows.map((w) => ({ p1: w.p1, p2: w.p2, kind: w.kind, win: true }));
  for (const w of u.walls) {
    if (w.type === 'open' || w.type === 'line') continue;
    const rail = w.type === 'rail';
    const thick = w.type === 'ext' ? 0.3 : rail ? 0.06 : 0.12;
    const m = w.type === 'ext' ? extMat : rail ? frameMat : wallMat;
    const doors = u.doors.filter((d) => onWall(w, d)), ws = wins.filter((g) => onWall(w, g));
    for (const pc of cutWall(w, [...doors, ...ws])) {
      const b = wallBox(pc.a, pc.b, 0, rail ? 1.1 : CEIL, thick, m);
      if (b) group.add(b);
      solids.push([pc.a, pc.b]);
    }
    if (rail) continue;
    for (const d of doors) {
      const head = wallBox(d.p1, d.p2, DOOR_H, CEIL, thick, m);
      if (head && d.kind !== 'opening') group.add(head);
      else if (head) { const h2 = wallBox(d.p1, d.p2, 2.35, CEIL, thick, m); if (h2) group.add(h2); }
      if (d.kind === 'glazed') { const g = wallBox(d.p1, d.p2, 0, DOOR_H, 0.03, glass); if (g) group.add(g); }
      if (d.entry || d.escape) { const leaf = wallBox(d.p1, d.p2, 0, DOOR_H, 0.05, mat(0x9a5a3c)); if (leaf) { group.add(leaf); solids.push([d.p1, d.p2]); } }
    }
    for (const g of ws) {
      const sill = g.kind === 'full' ? 0.12 : g.kind === 'high' ? 1.7 : 0.85;
      for (const piece of [wallBox(g.p1, g.p2, 0, sill, thick, m), wallBox(g.p1, g.p2, 2.4, CEIL, thick, m), wallBox(g.p1, g.p2, sill, 2.4, 0.03, glass)]) if (piece) group.add(piece);
      solids.push([g.p1, g.p2]);
    }
  }
  // ---- furniture
  let pieces = 0;
  for (const it of u.furniture) {
    const h = furnH(it);
    if (!h) { if (it.kind === 'rug' || it.kind === 'playmat') group.add(flat(it.poly, 0.012, mat(it.kind === 'rug' ? 0xb86a4c : 0xe7c9a6))); continue; }
    const base = /table|desk|workbench|drawingtable/.test(it.kind) ? h - 0.08 : 0;
    group.add(prism(it.poly, base, h, mat(furnColor(it))));
    if (base) { const c = centroid(it.poly); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, base, 0.12), mat(0x7a6548)); leg.position.set(c[0], base / 2, c[1]); group.add(leg); }
    if (/^bed\.(double|queen|king|single)/.test(it.kind)) { const p = it.poly; const a = p[0], b = p[1], d = p[3]; const k = 0.24; const pil = [a, b, [b[0] + (p[2][0] - b[0]) * k, b[1] + (p[2][1] - b[1]) * k], [a[0] + (d[0] - a[0]) * k, a[1] + (d[1] - a[1]) * k]]; group.add(prism(pil, h, h + 0.14, mat(0xd9cdb8))); }
    pieces++;
  }
  // a ground far below and a horizon, so windows look out on something
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshBasicMaterial({ color: 0xd5dccb, side: THREE.DoubleSide }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(u.bbox.x0 + u.bbox.w / 2, -40, u.bbox.y0 + u.bbox.h / 2);
  scene.add(ground);

  // ---- cameras
  const centre = [u.bbox.x0 + u.bbox.w / 2, u.bbox.y0 + u.bbox.h / 2];
  const diag = Math.hypot(u.bbox.w, u.bbox.h);
  const front = u.doors.find((d) => d.entry && !d.escape) || u.doors[0];
  const state = { mode: opts.mode || 'doll', yaw: 0, pitch: -0.08, pos: [centre[0], centre[1]], az: -0.7, el: 0.95, dist: diag * 0.92 };
  if (front) {
    let n = front.n || [0, 1];
    const rm = u.roomById.get(front.a);
    if (rm && !pointInPoly([front.c[0] + n[0] * 0.5, front.c[1] + n[1] * 0.5], rm.poly)) n = [-n[0], -n[1]];
    state.pos = [front.c[0] + n[0] * 1.1, front.c[1] + n[1] * 1.1];
    state.yaw = Math.atan2(n[0], n[1]);
  }
  const blocked = (p) => {
    if (!u.rooms.some((r) => pointInPoly(p, r.poly))) return true;
    for (const [a, b] of solids) if (segDist(p, a, b) < 0.26) return true;
    for (const it of u.furniture) if (furnH(it) > 0.3 && !it.lib.free && pointInPoly(p, it.poly, { strict: true })) return true;
    return false;
  };
  const place = () => {
    if (state.mode === 'walk') {
      camera.position.set(state.pos[0], 1.6, state.pos[1]);
      const dir = new THREE.Vector3(Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), Math.cos(state.yaw) * Math.cos(state.pitch));
      camera.lookAt(camera.position.clone().add(dir));
    } else {
      const c = new THREE.Vector3(centre[0], 0.6, centre[1]);
      camera.position.set(c.x + state.dist * Math.cos(state.el) * Math.sin(state.az), state.dist * Math.sin(state.el), c.z + state.dist * Math.cos(state.el) * Math.cos(state.az));
      camera.lookAt(c);
    }
    ceilings.visible = state.mode === 'walk';
  };
  const keys = new Set();
  let raf = 0, last = 0, dead = false, dirty = true;
  const size = () => { const w = container.clientWidth || 640, h = container.clientHeight || 420; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; };
  const tick = (t) => {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (state.mode === 'walk' && keys.size) {
      const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
      const st = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
      const turn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0);
      state.yaw += turn * 1.8 * dt;
      const sp = 2.6 * dt;
      const dx = (Math.sin(state.yaw) * f - Math.cos(state.yaw) * st) * sp, dy = (Math.cos(state.yaw) * f + Math.sin(state.yaw) * st) * sp;
      // slide along walls: try the whole step, then each axis
      for (const [mx, my] of [[dx, dy], [dx, 0], [0, dy]]) { const p = [state.pos[0] + mx, state.pos[1] + my]; if (!blocked(p)) { state.pos = p; break; } }
      dirty = true;
    }
    if (dirty) { place(); renderer.render(scene, camera); dirty = false; container.dataset.ready = '1'; }
  };
  // ---- input
  const el = renderer.domElement;
  let drag = null;
  const down = (e) => { drag = [e.clientX, e.clientY]; el.setPointerCapture?.(e.pointerId); el.focus(); };
  const move = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
    drag = [e.clientX, e.clientY];
    if (state.mode === 'walk') { state.yaw -= dx * 0.005; state.pitch = Math.max(-1.1, Math.min(1.1, state.pitch - dy * 0.004)); } else { state.az -= dx * 0.006; state.el = Math.max(0.2, Math.min(1.5, state.el + dy * 0.005)); }
    dirty = true;
  };
  const up = () => { drag = null; };
  const wheel = (e) => { if (state.mode !== 'doll') return; e.preventDefault(); state.dist = Math.max(6, Math.min(diag * 2.5, state.dist * (e.deltaY > 0 ? 1.1 : 0.9))); dirty = true; };
  const kd = (e) => { const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys.add(k); e.preventDefault(); } };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('keydown', kd); el.addEventListener('keyup', ku); el.addEventListener('blur', () => keys.clear());
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
  ro?.observe(container);
  size();
  raf = requestAnimationFrame(tick);
  return {
    get mode() { return state.mode; },
    setMode(m) { state.mode = m; dirty = true; },
    /** Move the walker (tests and the "go to room" buttons use it). */
    goTo(p, yaw = null) { state.pos = p; if (yaw != null) state.yaw = yaw; dirty = true; },
    step(f, s = 0) { const p = [state.pos[0] + Math.sin(state.yaw) * f - Math.cos(state.yaw) * s, state.pos[1] + Math.cos(state.yaw) * f + Math.sin(state.yaw) * s]; if (!blocked(p)) { state.pos = p; dirty = true; return true; } return false; },
    turn(a) { state.yaw += a; dirty = true; },
    state,
    stats: { walls: solids.length, furniture: pieces, triangles: () => renderer.info.render.triangles },
    dispose() { dead = true; cancelAnimationFrame(raf); ro?.disconnect(); renderer.dispose(); el.remove(); },
  };
}
