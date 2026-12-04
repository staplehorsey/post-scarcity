// Underground Breckenridge: the real-time cutaway.  three.js is vendored (src/vendor, MIT).
// Everything is built in world metres from layout() in model.js: 1 unit = 1 m on all three axes,
// no vertical exaggeration.  x = east (summit end 0 -> base end W), y = up (ground 0), z = south.
import * as THREE from '../vendor/three.module.min.js';
import { REFS, sectionProfile, rng, FT, LIFT_CLEARANCE_M } from './model.js';

const PAL = {
  paperTop: '#f7f0df', paperBottom: '#eadfc6', table: 0xe2d6bb,
  ground: 0xcfd9a6, park: 0x8fb574, tree: 0x4f7f55, spruce: 0x2f5a44,
  tower: [0xfbf6ec, 0xf1e6d0, 0xffffff, 0xe6dac4, 0xf4eee2], roof: 0x9fc27a,
  rock: 0x8a7a6c, pillarTop: 0xb9c6cf, pillarLow: 0x6f7c88, snow: 0xf2f8fc, sky: 0xdff1ff, ice: 0x9fd2ee,
  heap: 0x9a8a78, yard: 0xd9ccb0, ink: 0x2b2620, lift: 0x1d2f3a, chair: 0xd2452b, ghost: 0x26404f,
  ref: 0xc9d3d6, refInk: 0x7d8a90, lodge: 0xc98b54, glass: 0x9ecbd8,
};
const SUN = new THREE.Vector3(-0.46, 0.74, 0.5).normalize();
const TIME_LAPSE = 8;          // chairs and skiers move this many times faster than life
const PEEL_LIFT_M = 1900;      // how far the overburden rises at full peel
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Is WebGL there, and is it a software rasteriser (then: no MSAA, pixel ratio 1)? */
export function probeGL(doc = document) {
  try {
    const cv = doc.createElement('canvas');
    const gl = cv.getContext('webgl2') || cv.getContext('webgl');
    if (!gl) return { ok: false, software: false, name: '' };
    let name = '';
    try { const dbg = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* not exposed */ }
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return { ok: true, software: /swiftshader|llvmpipe|software|basic render/i.test(name), name };
  } catch { return { ok: false, software: false, name: '' }; }
}
export const webglAvailable = (doc = document) => probeGL(doc).ok;

// ------------------------------------------------------------------------------ textures
function strataTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024;
  const g = cv.getContext('2d');
  const bands = ['#6b5540', '#c4ad88', '#b9a283', '#ab9679', '#a08b74', '#93806d', '#887667', '#7d6c61', '#73635c', '#6a5b57', '#615353', '#594c4e', '#51454a', '#4a3f45'];
  const tops = [0, 0.008, 0.05, 0.12, 0.2, 0.29, 0.38, 0.47, 0.56, 0.65, 0.74, 0.83, 0.9, 0.96, 1];
  const r = rng(77);
  for (let i = 0; i < bands.length; i++) {
    g.fillStyle = bands[i];
    const y0 = tops[i] * 1024, ph = r() * 6.28, amp = i < 2 ? 0 : 5 + r() * 9;
    g.beginPath(); g.moveTo(0, 1024);
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, y0 + Math.sin(x / 512 * Math.PI * 2 * (1 + (i % 3)) + ph) * amp);
    g.lineTo(512, 1024); g.closePath(); g.fill();
  }
  g.globalAlpha = 0.1;
  for (let i = 0; i < 900; i++) {   // bedding and joints
    const y = 12 + r() * 1010, x = r() * 512, w = 20 + r() * 90;
    g.strokeStyle = r() < 0.5 ? '#2a211c' : '#f3e6cf'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + (r() - 0.5) * 5); g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function groundTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d'), r = rng(2025);
  g.fillStyle = '#d3dcab'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {     // parks and courts
    g.fillStyle = ['#a9c888', '#b9d197', '#9dbf7e', '#e4e3c0'][i % 4];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 42, 8 + r() * 30, r() * 3, 0, 6.3); g.fill();
  }
  g.strokeStyle = '#f3ecd6'; g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {     // an organic web of lanes
    g.lineWidth = i < 8 ? 3.2 : 1.3;
    let x = r() * 512, y = r() * 512, ang = r() * 6.28;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { ang += (r() - 0.5) * 0.9; x += Math.cos(ang) * 26; y += Math.sin(ang) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function blobTexture(square) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, square ? 14 : 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
function skyTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), r = rng(64);
  g.fillStyle = '#eef8ff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '176,214,240'},${0.25 + r() * 0.35})`; g.fillRect((i % 8) * 32 + 1.5, Math.floor(i / 8) * 32 + 1.5, 29, 29); }
  g.strokeStyle = 'rgba(120,170,205,.55)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function rockTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), r = rng(19);
  g.fillStyle = '#e9edf0'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 46; i++) { const y = r() * 256; g.fillStyle = `rgba(${r() < 0.5 ? '70,84,98' : '255,255,255'},${0.08 + r() * 0.16})`; g.fillRect(0, y, 256, 1 + r() * 7); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(60,72,86,.22)'; g.lineWidth = 1; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 30, y + 20 + r() * 60); g.stroke(); }
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,45,60,.35)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function backdropTexture() {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, PAL.paperTop); gr.addColorStop(1, PAL.paperBottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------------------ geometry helpers
const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
/** Polygon in (x, y) at depth z. */
function wallXY(pts, z) { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.translate(0, 0, z); return g; }
/** Polygon in (z, y) at x. */
function wallZY(pts, x) { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); return g; }
/** Polygon in (x, z) at height y. */
function floorXZ(pts, y) { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; }
function strataUV(g, bottomY, axis) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (axis === 'x' ? p.getX(i) : p.getZ(i)) / 2600; uv[i * 2 + 1] = 1 - p.getY(i) / bottomY; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function planUV(g, scale = 2048) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / scale; uv[i * 2 + 1] = p.getZ(i) / scale; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** A ruled surface y = f(x) over [0, W] x [0, D]. */
function slopeSurface(L, fy, nx = 72, nz = 8) {
  const g = new THREE.PlaneGeometry(L.W, L.D, nx, nz); g.rotateX(-Math.PI / 2); g.translate(L.W / 2, 0, L.D / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, fy(p.getX(i)));
  g.computeVertexNormals(); return g;
}
/** Closed prism of the hall (between floor and roof) for the far-away resorts. */
function hallPrism(L, n = 10) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const x = L.W * i / n; pts.push([x, L.floorY(x)]); }
  for (let i = n; i >= 0; i--) { const x = L.W * i / n; pts.push([x, L.roofY(x)]); }
  const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: L.D, bevelEnabled: false, steps: 1 });
  return g;
}

// ------------------------------------------------------------------------------ the scene
export function createScene({ canvas, labelLayer, c, a, layout: L0, reducedMotion = false, onHover = () => {}, onChange = () => {} }) {
  let L = L0, cv = c, av = a;
  const probe = probeGL(canvas.ownerDocument);
  const software = probe.software, rendererName = probe.name;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !software, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
  const gl = renderer.getContext();
  let pixelRatio = Math.min(software ? 1 : 2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(pixelRatio);
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const backdrop = backdropTexture();
  scene.background = backdrop;
  const fog = new THREE.FogExp2(0xe8f3fa, 0);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(36, 1, 10, 4e5);
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd9cfbd, 1.9));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.0); sun.position.copy(SUN); scene.add(sun);

  const tex = { strata: strataTexture(), ground: groundTexture(), blob: blobTexture(false), blobSq: blobTexture(true), sky: skyTexture(), rock: rockTexture() };
  const sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const clip = [sectionPlane];
  const M = {
    strata: new THREE.MeshLambertMaterial({ map: tex.strata, side: THREE.DoubleSide, clippingPlanes: clip }),
    cap: new THREE.MeshLambertMaterial({ map: tex.strata, side: THREE.DoubleSide, color: 0xfff4e4 }),
    ground: new THREE.MeshLambertMaterial({ map: tex.ground, side: THREE.DoubleSide, clippingPlanes: clip }),
    snow: new THREE.MeshBasicMaterial({ color: PAL.snow, side: THREE.DoubleSide, clippingPlanes: clip, vertexColors: true }),
    sky: new THREE.MeshBasicMaterial({ color: PAL.sky, map: tex.sky, side: THREE.DoubleSide, clippingPlanes: clip }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    post: new THREE.MeshBasicMaterial({ color: 0x33434d, clippingPlanes: clip }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex.rock, vertexColors: true, clippingPlanes: clip }),
    pillarCap: new THREE.MeshLambertMaterial({ map: tex.strata, side: THREE.DoubleSide, color: 0xe9e2da }),
    ao: new THREE.MeshBasicMaterial({ map: tex.blobSq, color: 0x23405a, transparent: true, opacity: 0.3, depthWrite: false, clippingPlanes: clip }),
    spruce: new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: clip }),
    tower: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x3a3524, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    softShadow: new THREE.MeshBasicMaterial({ map: tex.blob, color: 0x4a3f2a, transparent: true, opacity: 0.42, depthWrite: false }),
    tree: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    lift: new THREE.LineBasicMaterial({ color: PAL.lift, clippingPlanes: clip }),
    liftSel: new THREE.LineBasicMaterial({ color: PAL.chair, clippingPlanes: clip }),
    chairs: new THREE.PointsMaterial({ color: PAL.chair, size: 3, sizeAttenuation: false, clippingPlanes: clip }),
    skiers: new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, clippingPlanes: clip }),
    ghost: new THREE.LineDashedMaterial({ color: PAL.ghost, transparent: true, opacity: 0.55, depthTest: false, dashSize: 60, gapSize: 40, clippingPlanes: clip }),
    ghostSolid: new THREE.LineBasicMaterial({ color: PAL.ghost, transparent: true, opacity: 0.6, depthTest: false, clippingPlanes: clip }),
    heap: new THREE.MeshLambertMaterial({ color: PAL.heap, flatShading: true }),
    yard: new THREE.MeshLambertMaterial({ color: PAL.yard }),
    ref: new THREE.MeshLambertMaterial({ color: PAL.ref, flatShading: true }),
    refGhost: new THREE.MeshLambertMaterial({ color: 0xd9e6ee, emissive: 0x6f8794, emissiveIntensity: 0.35, flatShading: true }),
    ink: new THREE.MeshBasicMaterial({ color: PAL.ink }),
    paper: new THREE.MeshBasicMaterial({ color: 0xfbf6ea }),
    lodge: new THREE.MeshBasicMaterial({ color: 0xf2b872, clippingPlanes: clip }),
    glass: new THREE.MeshLambertMaterial({ color: PAL.glass, emissive: 0x335566, emissiveIntensity: 0.3 }),
    table: new THREE.MeshBasicMaterial({ color: PAL.table }),
    cityGlass: new THREE.MeshLambertMaterial({ map: tex.ground, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
    hall: new THREE.MeshLambertMaterial({ color: 0xbfe6fb, emissive: 0x5fb4e0, emissiveIntensity: 0.55 }),
    hallHome: new THREE.MeshBasicMaterial({ color: PAL.chair }),
    sump: new THREE.MeshBasicMaterial({ color: 0x2c3a44 }),
  };

  // groups: `one` is rebuilt whenever a dial moves; `mega` is the zoomed-out megacity
  const root = new THREE.Group(); scene.add(root);
  let one = null, mega = null, refs = null;
  let parts = {};                       // named meshes of the current build
  let pickables = [];
  let labels = [];
  let towers = [], chairState = null, skierState = null;

  const state = { section: 0.38, peel: 0, refs: true, heapShape: 'cone', glow: 1, selectedLift: null, mode: 'one' };
  const sectionZ = () => L.slab.z1 + 1 - state.section * (L.slab.z1 + 1 - 60);

  // ------------------------------------------------------------------ labels (HTML, projected)
  function addLabel(text, pos, opt = {}) {
    if (!labelLayer) return null;
    const el = labelLayer.ownerDocument.createElement('div');
    el.className = 'ski3d-label' + (opt.cls ? ' ' + opt.cls : '');
    el.innerHTML = text;
    labelLayer.appendChild(el);
    const lab = { el, pos: pos.clone(), group: opt.group || 'scale', min: opt.min || 0, max: opt.max || Infinity, follow: opt.follow || null, lid: !!opt.lid };
    labels.push(lab); return lab;
  }
  function clearLabels() { for (const l of labels) l.el.remove(); labels = []; }
  const v3 = new THREE.Vector3();
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const camDist = ctl.cur.radius, inHall = insideHall(camera.position);
    for (const l of [...labels, ...megaLabels]) {
      v3.copy(l.pos);
      if (l.follow === 'section') v3.z = sectionZ() + (l.dz || 0);
      if (l.lid) v3.y += state.peel * PEEL_LIFT_M;
      const show = !(inHall && (l.follow || l.group === 'ref' || l.cls === 'out')) && (l.group !== 'ref' || state.refs) && camDist >= l.min && camDist <= l.max && !(l.group === 'pods' && state.peel < 0.5);
      v3.project(camera);
      if (!show || v3.z > 1 || v3.z < -1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) { if (l.el.style.display !== 'none') l.el.style.display = 'none'; continue; }
      l.el.style.display = '';
      l.el.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v3.y) / 2 * h).toFixed(1)}px)`;
    }
  }

  // ------------------------------------------------------------------ build: one resort
  function pickable(mesh, kind, extra = {}) { mesh.userData.pick = { kind, ...extra }; pickables.push(mesh); return mesh; }
  function disposeGroup(g) {
    if (!g) return;
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    g.removeFromParent();
  }

  function buildOne() {
    disposeGroup(one); clearLabels();
    pickables = pickables.filter((p) => p.userData.mega);
    one = new THREE.Group(); one.name = 'one'; root.add(one);
    parts = {};
    const { W, D, slab } = L;
    const B = slab.bottomY;
    const prof = sectionProfile(L, 72);
    const fy0 = L.floorY(0), fyW = L.floorY(W), ry0 = L.roofY(0), ryW = L.roofY(W);
    const add = (mesh, parent = one) => { parent.add(mesh); return mesh; };
    const hallPoly = (line, zeroTop = true) => [[0, 0], [W, 0], ...line.slice().reverse()];

    // -- static rock: frame top, outer faces, pit walls
    const frameTop = planUV(floorXZ([[slab.x0, slab.z0], [slab.x1, slab.z0], [slab.x1, 0], [0, 0], [0, D], [slab.x1, D], [slab.x1, slab.z1], [slab.x0, slab.z1]], 0));
    pickable(add(new THREE.Mesh(frameTop, M.ground)), 'city');
    const outer = [
      strataUV(wallXY([[slab.x0, 0], [slab.x1, 0], [slab.x1, B], [slab.x0, B]], slab.z0), B, 'x'),
      strataUV(wallZY([[slab.z0, 0], [slab.z1, 0], [slab.z1, B], [slab.z0, B]], slab.x0), B, 'z'),
      strataUV(wallZY([[slab.z0, 0], [0, 0], [0, fyW], [D, fyW], [D, 0], [slab.z1, 0], [slab.z1, B], [slab.z0, B]], slab.x1), B, 'z'),
      strataUV(wallXY(hallPoly(prof.floor), 0), B, 'x'),
      strataUV(wallXY(hallPoly(prof.floor), D), B, 'x'),
      strataUV(wallZY([[0, 0], [D, 0], [D, fy0], [0, fy0]], 0), B, 'z'),
    ];
    for (const g of outer) pickable(add(new THREE.Mesh(g, M.strata)), 'rock');
    // sump below the base lodge, shown on the east face
    const sump = new THREE.Mesh(new THREE.PlaneGeometry(520, L.sumpM), M.sump);
    sump.rotation.y = Math.PI / 2; sump.position.set(W + 0.6, fyW - L.sumpM / 2, L.lodge.z);
    pickable(add(sump), 'sump');

    // -- snow floor (vertex tint: a faint band per peak pod, schematic)
    const snowG = slopeSurface(L, L.floorY, 72, 24);
    {
      const p = snowG.attributes.position, col = new Float32Array(p.count * 3), r = rng(5);
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i), x = p.getX(i);
        const pi = L.pods.findIndex((q) => z <= q.z1 + 1);
        const k = 0.955 + (pi % 2) * 0.03 + r() * 0.012 - (x < L.treeLineX ? 0 : 0.012);
        col[i * 3] = k * 0.985; col[i * 3 + 1] = k; col[i * 3 + 2] = Math.min(1, k * 1.02);
      }
      snowG.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    parts.snow = pickable(add(new THREE.Mesh(snowG, M.snow)), 'snow');

    // -- pillars: true width, true centre spacing
    const pg = new THREE.BoxGeometry(1, 1, 1);
    {
      const p = pg.attributes.position, col = new Float32Array(p.count * 3);
      const top = new THREE.Color(PAL.pillarTop), low = new THREE.Color(PAL.pillarLow), nrm = pg.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const k = p.getY(i) > 0 ? top : low, shade = nrm.getZ(i) > 0.5 ? 1.06 : nrm.getX(i) > 0.5 ? 0.9 : nrm.getX(i) < -0.5 ? 0.97 : 0.84;
        col[i * 3] = k.r * shade; col[i * 3 + 1] = k.g * shade; col[i * 3 + 2] = k.b * shade;
      }
      pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const pil = new THREE.InstancedMesh(pg, M.pillar, L.pillars.length);
    const aoG = new THREE.PlaneGeometry(1, 1); aoG.rotateX(-Math.PI / 2);
    const ao = new THREE.InstancedMesh(aoG, M.ao, L.pillars.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(), e = new THREE.Euler();
    const pw = L.pillarGrid.pw;
    L.pillars.forEach((p, i) => {
      m4.compose(t.set(p.x, (p.y0 + p.y1) / 2, p.z), q.identity(), s.set(pw, p.y1 - p.y0, pw)); pil.setMatrixAt(i, m4);
      const slope = (L.floorY(p.x + 30) - L.floorY(p.x - 30)) / 60;
      q.setFromEuler(e.set(0, 0, Math.atan(slope)));
      m4.compose(t.set(p.x, L.floorY(p.x) + 1.2, p.z), q, s.set(pw * 2.1, 1, pw * 2.1)); ao.setMatrixAt(i, m4);
    });
    parts.pillars = pickable(add(pil), 'pillar');
    add(ao);
    parts.pillarCaps = add(new THREE.Mesh(new THREE.BufferGeometry(), M.pillarCap));

    // -- trees in the hall, below the treeline
    const tg = new THREE.ConeGeometry(0.2, 1, 5); tg.translate(0, 0.5, 0);
    const trees = new THREE.InstancedMesh(tg, M.spruce, L.trees.length);
    const tc = new THREE.Color(), tr = rng(3);
    L.trees.forEach((p, i) => {
      m4.compose(t.set(p.x, p.y, p.z), q.identity(), s.set(p.h, p.h, p.h)); trees.setMatrixAt(i, m4);
      trees.setColorAt(i, tc.setHex(PAL.spruce).offsetHSL((tr() - 0.5) * 0.04, 0, (tr() - 0.5) * 0.08));
    });
    parts.trees = pickable(add(trees), 'trees');

    // -- lifts: lines at true length and vertical, lanes schematic
    parts.lifts = [];
    const stG = new THREE.BoxGeometry(18, 8, 10);
    for (const lf of L.lifts) {
      const g = new THREE.BufferGeometry().setFromPoints(lf.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const line = new THREE.Line(g, M.lift);
      line.userData.lift = lf.lift.name;
      parts.lifts.push(pickable(add(line), 'lift', { name: lf.lift.name }));
      for (const end of [lf.top, lf.bottom]) { const st = new THREE.Mesh(stG, M.post); st.position.set(end[0], end[1] - LIFT_CLEARANCE_M + 4, end[2] - 16); add(st); }
    }
    {   // lift towers, one about every 150 m
      const posts = [];
      for (const lf of L.lifts) { const n = Math.max(1, Math.round(lf.pathM / 150)); for (let k = 1; k < n; k++) { const f = k / n * (lf.pts.length - 1), i0 = Math.min(lf.pts.length - 2, Math.floor(f)), w = f - i0, p0 = lf.pts[i0], p1 = lf.pts[i0 + 1]; posts.push([p0[0] + (p1[0] - p0[0]) * w, p0[1] + (p1[1] - p0[1]) * w, p0[2] + (p1[2] - p0[2]) * w]); } }
      const pgm = new THREE.BoxGeometry(2.4, 1, 2.4); pgm.translate(0, -0.5, 0);
      const im = new THREE.InstancedMesh(pgm, M.post, posts.length);
      posts.forEach((p, i) => { m4.compose(t.set(p[0], p[1] + 1, p[2]), q.identity(), s.set(1, LIFT_CLEARANCE_M + 3, 1)); im.setMatrixAt(i, m4); });
      add(im);
    }
    // chairs: dots riding the lines (time-lapse)
    {
      const segs = [];
      L.lifts.forEach((lf, li) => { const n = Math.max(2, Math.floor(lf.pathM / 90)); for (let k = 0; k < n; k++) for (const dir of [1, -1]) segs.push({ li, u: k / n, dir }); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs.length * 3), 3));
      const pts = new THREE.Points(g, M.chairs); pts.frustumCulled = false; add(pts);
      chairState = { segs, pts };
      moveChairs(0);
    }
    // skiers: one dot each for the comfortable carrying capacity
    {
      const n = Math.round(cv.skiersAtOnce), r = rng(11);
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = new Float32Array(n * 2);
      const tints = [[0.85, 0.2, 0.15], [0.12, 0.3, 0.6], [0.95, 0.65, 0.1], [0.1, 0.12, 0.15], [0.15, 0.5, 0.4]];
      for (let i = 0; i < n; i++) {
        let x, z; do { x = 30 + r() * (L.W - 60); z = 15 + r() * (L.D - 30); } while (L.inPillar(x, z, 3));
        pos[i * 3] = x; pos[i * 3 + 1] = L.floorY(x) + 2; pos[i * 3 + 2] = z;
        const k = tints[i % tints.length]; col.set(k, i * 3);
        vel[i * 2] = 6 + r() * 12; vel[i * 2 + 1] = (r() - 0.5) * 5;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(g, M.skiers); pts.frustumCulled = false; add(pts);
      skierState = { pts, vel, n };
      parts.skiers = pts;
    }

    // -- base lodge and the summit landing
    const lodge = new THREE.Group();
    for (const [dx, dz, w, h, d] of [[0, 0, L.lodge.w, L.lodge.h, L.lodge.d], [20, -70, 90, 16, 40], [-10, 75, 110, 14, 36]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.lodge); b.position.set(L.lodge.x + dx, L.floorY(L.lodge.x) + h / 2, L.lodge.z + dz); lodge.add(b);
    }
    add(lodge); lodge.children.forEach((b) => pickable(b, 'lodge'));

    // -- access: shafts and funicular tunnels, ghosted through the rock
    const ghost = new THREE.Group();
    for (const sh of L.shafts) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sh.x, sh.y1, sh.z), new THREE.Vector3(sh.x, sh.y0, sh.z)]);
      const ln = new THREE.Line(g, M.ghostSolid); ln.renderOrder = 5; ghost.add(pickable(ln, 'shaft'));
      const head = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 26, 8), M.glass); head.position.set(sh.x, 13, sh.z); head.userData.surface = true; ghost.add(head);
    }
    for (const tn of L.tunnels) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...tn.from), new THREE.Vector3(...tn.to)]);
      const ln = new THREE.Line(g, M.ghost); ln.computeLineDistances(); ln.renderOrder = 5; ghost.add(pickable(ln, 'tunnel'));
    }
    add(ghost); parts.ghost = ghost;
    {   // funicular cars
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.tunnels.length * 3), 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc35a, size: 5, sizeAttenuation: false, depthTest: false, clippingPlanes: clip }));
      pts.frustumCulled = false; pts.renderOrder = 6; add(pts); parts.cars = pts;
    }

    // -- the lid: everything above the hall roof, lifted by the peel slider
    const lid = new THREE.Group(); lid.name = 'lid'; add(lid); parts.lid = lid;
    pickable(add(new THREE.Mesh(planUV(floorXZ([[0, 0], [W, 0], [W, D], [0, D]], 0)), M.ground), lid), 'city');
    const lidWalls = [
      strataUV(wallXY(hallPoly(prof.roof), 0.5), B, 'x'), strataUV(wallXY(hallPoly(prof.roof), D - 0.5), B, 'x'),
      strataUV(wallZY([[0, 0], [D, 0], [D, ry0], [0, ry0]], 0.5), B, 'z'), strataUV(wallZY([[0, 0], [D, 0], [D, ryW], [0, ryW]], W), B, 'z'),
    ];
    for (const g of lidWalls) pickable(add(new THREE.Mesh(g, M.strata), lid), 'cover');
    parts.sky = pickable(add(new THREE.Mesh(planUV(slopeSurface(L, L.roofY, 72, 2), L.pillarGrid.sp), M.sky), lid), 'sky');
    parts.glow = add(new THREE.Mesh(new THREE.BufferGeometry(), M.glow)); parts.glow.renderOrder = 2;
    parts.lidCap = add(new THREE.Mesh(new THREE.BufferGeometry(), M.cap), lid);
    parts.cap = add(new THREE.Mesh(new THREE.BufferGeometry(), M.cap));
    pickable(parts.cap, 'rock'); pickable(parts.lidCap, 'cover');

    // -- the garden city on top: terraced towers, parks, trees, the portal pavilion
    buildCity(lid);

    // -- depth staff at the corner of the two cuts: 100 m stripes, labelled in m and ft
    const staff = new THREE.Group(); parts.staff = staff; add(staff);
    {
      const n = Math.ceil(cv.totalM / 100);
      for (let i = 0; i < n; i++) {
        const h = Math.min(100, cv.totalM - i * 100);
        const b = new THREE.Mesh(new THREE.BoxGeometry(34, h, 34), i % 2 ? M.paper : M.ink); b.position.set(W + 70, -(i * 100 + h / 2), 0); staff.add(b);
      }
      const marks = [0, 250, 500, 750, 1000].filter((d) => d < cv.toBaseFloorM - 60);
      for (const d of marks) addLabel(d === 0 ? 'ground' : `${fmtInt(d)} m<i>${fmtInt(d / FT)} ft</i>`, new THREE.Vector3(W + 105, -d, 0), { cls: 'is-tick', follow: 'section', max: 26000, min: 900 }).dz = 60;
      addLabel(`<b>${fmtInt(cv.toBaseFloorM)} m</b><i>${fmtInt(cv.toBaseFloorM / FT)} ft · base lodge</i>`, new THREE.Vector3(W + 105, -cv.toBaseFloorM, 0), { cls: 'is-tick is-strong', follow: 'section', max: 40000 }).dz = 60;
      addLabel(`${fmtInt(L.rockCoverM)} m rock cover`, new THREE.Vector3(60, -L.rockCoverM / 2, 0), { cls: 'is-note', follow: 'section', max: 5200 });
      addLabel(`${fmtInt(L.clearHeightM)} m floor to sky`, new THREE.Vector3(W * 0.56, L.floorY(W * 0.56) + L.clearHeightM / 2, 0), { cls: 'is-note is-cold', follow: 'section', max: 5200 });
    }
    // -- 1 km ruler on the surface, along the west lip of the cut
    parts.ruler = add(rulerBar(1000)); parts.ruler.position.set(-350, 3, 0); parts.ruler.rotation.y = Math.PI / 2;
    addLabel('1 km', new THREE.Vector3(-350, 40, 0), { cls: 'is-ruler', follow: 'section', max: 30000, min: 1200 }).dz = -560;

    // -- pods (labels when the overburden is peeled)
    for (const pod of L.pods) addLabel(`${pod.name}<i>${pod.runs} runs</i>`, new THREE.Vector3(L.xAtDrop(cv.verticalM * 0.2), L.floorY(L.xAtDrop(cv.verticalM * 0.2)) + 60, (pod.z0 + pod.z1) / 2), { cls: 'is-pod', group: 'pods', max: 16000 });

    buildYard();
    applySection(); applyPeel(); applyGlow(); applyLiftSel();
  }

  const fmtInt = (x) => Math.round(x).toLocaleString('en-US');

  function rulerBar(len) {
    const g = new THREE.Group();
    for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(len / 10, 8, 46), i % 2 ? M.paper : M.ink); b.position.set(len / 10 * (i + 0.5), 0, 0); g.add(b); }
    g.traverse((o) => { o.userData.ruler = true; });
    return g;
  }

  function buildCity(lid) {
    const { W, D, slab } = L;
    const r = rng(404);
    const parks = [];
    for (let i = 0; i < 16; i++) parks.push({ x: slab.x0 + r() * (slab.x1 - slab.x0), z: slab.z0 + r() * (slab.z1 - slab.z0), r: 130 + r() * 300 });
    parks.push({ x: L.portal.x + 60, z: L.portal.z, r: 330 });
    const inPark = (x, z) => parks.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
    towers = [];
    const cell = 165;
    for (let x = slab.x0 + cell / 2; x < slab.x1 - 20; x += cell) for (let z = slab.z0 + cell / 2; z < slab.z1; z += cell) {
      if (r() < 0.36) continue;
      const tx = x + (r() - 0.5) * 70, tz = z + (r() - 0.5) * 70;
      if (inPark(tx, tz) || Math.abs(tx) < 45 || Math.abs(tz) < 45 || Math.abs(tz - D) < 45 || tx > slab.x1 - 45 || (tx > -420 && tx < -280)) continue;
      const w = 34 + r() * 22, d = 34 + r() * 22;
      const h = clamp(28 + Math.pow(r(), 2.2) * 190 + r() * 30, 26, 215);
      towers.push({ x: tx, z: tz, w, d, h, onLid: tx > 0 && tx < W && tz > 0 && tz < D, tint: Math.floor(r() * PAL.tower.length), rot: (r() - 0.5) * 0.5 });
    }
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const shG = new THREE.PlaneGeometry(1, 1); shG.rotateX(-Math.PI / 2); shG.translate(0.5, 0, 0);
    for (const onLid of [false, true]) {
      const list = towers.filter((tw) => tw.onLid === onLid);
      const im = new THREE.InstancedMesh(box, M.tower, list.length * 3);
      const sh = new THREE.InstancedMesh(shG, M.shadow, list.length);
      im.userData.list = list; sh.userData.list = list;
      const col = new THREE.Color();
      list.forEach((tw, i) => {
        im.setColorAt(i * 3, col.setHex(PAL.tower[tw.tint])); im.setColorAt(i * 3 + 1, col.setHex(PAL.tower[(tw.tint + 2) % PAL.tower.length])); im.setColorAt(i * 3 + 2, col.setHex(PAL.roof));
      });
      (onLid ? lid : one).add(im); (onLid ? lid : one).add(sh);
      pickable(im, 'tower');
      parts[onLid ? 'towersLid' : 'towersFrame'] = im; parts[onLid ? 'shadowsLid' : 'shadowsFrame'] = sh;
    }
    // surface trees: park groves
    const list = [];
    for (const p of parks) { const n = Math.floor(p.r * p.r / 2600); for (let i = 0; i < n; i++) { const ang = r() * 6.28, rr = Math.sqrt(r()) * p.r; const x = p.x + Math.cos(ang) * rr, z = p.z + Math.sin(ang) * rr; if (x < slab.x0 + 15 || x > slab.x1 - 15 || z < slab.z0 + 15 || z > slab.z1 - 15 || Math.hypot(x - L.portal.x, z - L.portal.z) < 120) continue; if (Math.abs(x) < 20 || Math.abs(z) < 20 || Math.abs(z - D) < 20) continue; list.push({ x, z, s: 9 + r() * 9, onLid: x > 0 && x < W && z > 0 && z < D }); } }
    const ico = new THREE.IcosahedronGeometry(1, 0);
    for (const onLid of [false, true]) {
      const sub = list.filter((p) => p.onLid === onLid);
      const im = new THREE.InstancedMesh(ico, M.tree, sub.length); im.userData.list = sub;
      const col = new THREE.Color(), rr = rng(9);
      sub.forEach((p, i) => im.setColorAt(i, col.setHex(PAL.tree).offsetHSL((rr() - 0.5) * 0.05, 0, (rr() - 0.5) * 0.1)));
      (onLid ? lid : one).add(im);
      parts[onLid ? 'grovesLid' : 'grovesFrame'] = im;
    }
    // portal pavilion: the only building the resort needs at street level
    const pv = new THREE.Group();
    const hallB = new THREE.Mesh(new THREE.BoxGeometry(L.portal.w, L.portal.h, L.portal.d), M.glass); hallB.position.set(L.portal.x, L.portal.h / 2, L.portal.z);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(L.portal.w + 26, 3, L.portal.d + 26), M.paper); roof.position.set(L.portal.x, L.portal.h + 1.5, L.portal.z);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(120, 32), new THREE.MeshLambertMaterial({ color: 0xf1e8d2 })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(L.portal.x, 1.2, L.portal.z);
    pv.add(plaza, hallB, roof); lid.add(pv); parts.portal = pv;
    pv.children.forEach((o) => pickable(o, 'portal'));
    addLabel('portal pavilion', new THREE.Vector3(L.portal.x, L.portal.h + 30, L.portal.z), { cls: 'is-note', max: 3800, lid: true });
  }

  // ------------------------------------------------------------------ the yard: spoil heap and references
  function buildYard() {
    disposeGroup(parts.yard);
    const y = new THREE.Group(); one.add(y); parts.yard = y;
    const Y = L.yard, H = L.heap;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(Y.x1 - Y.x0, 60, Y.z1 - Y.z0), M.yard); plate.position.set((Y.x0 + Y.x1) / 2, -30, (Y.z0 + Y.z1) / 2);
    y.add(plate); pickable(plate, 'yard');
    // cone at the angle of repose, lightly roughened without changing its outline
    const cone = new THREE.ConeGeometry(H.radiusM, H.heightM, 56, 7, false); cone.translate(0, H.heightM / 2, 0);
    {
      const p = cone.attributes.position, r = rng(31);
      for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (yy > 1 && yy < H.heightM - 1) { const k = 1 - r() * 0.035; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
      cone.computeVertexNormals();
    }
    parts.heapCone = pickable(new THREE.Mesh(cone, M.heap), 'heap'); parts.heapCone.position.set(H.x, 0, H.z); y.add(parts.heapCone);
    const cube = new THREE.BoxGeometry(H.cubeM, H.cubeM, H.cubeM); cube.translate(0, H.cubeM / 2, 0);
    parts.heapCube = pickable(new THREE.Mesh(cube, M.heap), 'heap'); parts.heapCube.position.set(H.x, 0, H.z); y.add(parts.heapCube);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cube), new THREE.LineBasicMaterial({ color: PAL.ink, transparent: true, opacity: 0.4 })); parts.heapCube.add(edges);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.softShadow); blob.rotation.x = -Math.PI / 2;
    blob.scale.set(H.radiusM * 3.4, H.radiusM * 2.8, 1); blob.position.set(H.x + H.radiusM * 0.3, 1.5, H.z - H.radiusM * 0.3); y.add(blob);
    parts.heapLabel = addLabel('', new THREE.Vector3(H.x, H.heightM + 90, H.z), { cls: 'is-heap', max: 60000, min: 1500 });
    // ruler on the yard
    const ruler = rulerBar(1000); ruler.position.set(H.x - 500, 3, H.z + H.radiusM + 720); y.add(ruler);
    addLabel('1 km', new THREE.Vector3(H.x, 30, H.z + H.radiusM + 790), { cls: 'is-ruler', max: 30000, min: 1200 });

    // references, in a row in front of the heap, all at the same scale
    refs = new THREE.Group(); y.add(refs); parts.refs = refs;
    const rowZ = H.z + H.radiusM + 420;
    let x = H.x - 900;
    for (const R of REFS) {
      const g = refMesh(R, M.ref); g.position.set(x + R.widthM / 2, 0, rowZ); refs.add(g);
      g.traverse((o) => { if (o.isMesh || o.isPoints) pickable(o, 'ref', { id: R.id }); });
      addLabel(`${R.name.replace(/ \(.*\)/, '')}<i>${R.id === 'carrier' ? `${fmtInt(R.widthM)} m long` : R.id === 'person' ? `${R.heightM} m` : `${fmtInt(R.heightM)} m`}</i>`, new THREE.Vector3(x + R.widthM / 2, R.heightM + 40, rowZ), { cls: 'is-ref', group: 'ref', max: 7400 });
      x += R.widthM + 290;
    }
    // a second Burj Khalifa standing on the base-lodge level beside the cut: it does not reach daylight
    const burj = REFS[0];
    const shelf = new THREE.Group(); parts.burjShelf = shelf; refs.add(shelf);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(130, 130, 8, 32), M.ref); pad.position.set(L.W + 330, -cv.toBaseFloorM - 4, 0); shelf.add(pad);
    const tower = refMesh(burj, M.refGhost); tower.position.set(L.W + 330, -cv.toBaseFloorM, 0); shelf.add(tower);
    tower.traverse((o) => { if (o.isMesh) pickable(o, 'burjInPit'); });
    addLabel(`Burj Khalifa<i>${fmtInt(burj.heightM)} m, standing on the base floor</i>`, new THREE.Vector3(L.W + 330, -cv.toBaseFloorM + burj.heightM + 30, 0), { cls: 'is-ref', group: 'ref', follow: 'section', max: 5200 }).dz = 330;
    applyHeap(); applyRefs();
  }

  function refMesh(R, mat) {
    const g = new THREE.Group();
    const box = (w, h, d, yy, xx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(xx, yy + h / 2, 0); g.add(b); return b; };
    if (R.id === 'burj') {
      const tiers = 9; let y0 = 0;
      for (let i = 0; i < tiers; i++) {
        const h = R.heightM * (i === tiers - 1 ? 0.2 : 0.1), rad = R.widthM / 2 * Math.pow(1 - i / tiers, 1.25) + 2;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(i === tiers - 1 ? 1.5 : rad * 0.86, rad, h, 3 + (i < 6 ? 3 : 0)), mat); cyl.position.y = y0 + h / 2; cyl.rotation.y = i * 0.5; g.add(cyl); y0 += h;
      }
    } else if (R.id === 'empire') {
      box(R.widthM, 30, R.depthM, 0); box(80, 250, 50, 30); box(56, 70, 40, 280); box(30, 31, 26, 350); box(8, R.heightM - 381, 8, 381);
    } else if (R.id === 'pyramid') {
      const p = new THREE.Mesh(new THREE.ConeGeometry(R.widthM / Math.SQRT2, R.heightM, 4), mat); p.rotation.y = Math.PI / 4; p.position.y = R.heightM / 2; g.add(p);
    } else if (R.id === 'carrier') {
      box(R.widthM * 0.94, 30, 41, 0); box(R.widthM, 6, R.depthM, 30); box(28, R.heightM - 36, 14, 36, R.widthM * 0.18);
    } else {
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, R.heightM / 2, 0]), 3));
      g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: PAL.chair, size: 4, sizeAttenuation: false })));
      box(R.widthM, R.heightM, R.depthM, 0);
    }
    g.userData.ref = R.id;
    return g;
  }

  // ------------------------------------------------------------------ the megacity
  function buildMega() {
    if (mega) { pickables = pickables.filter((p) => !p.userData.mega); disposeGroup(mega); for (const l of megaLabels) { l.el.remove(); } megaLabels = []; }
    mega = new THREE.Group(); mega.name = 'mega'; root.add(mega);
    const C = L.city, B = L.slab.bottomY;
    const hole = { x0: L.slab.x0 - 150, x1: L.yard.x1 + 150, z0: Math.min(L.slab.z0, L.yard.z0) - 150, z1: Math.max(L.slab.z1, L.yard.z1) + 150 };
    const sh = shapeOf([[C.x0, C.z0], [C.x0 + C.side, C.z0], [C.x0 + C.side, C.z0 + C.side], [C.x0, C.z0 + C.side]]);
    sh.holes.push(new THREE.Path([[hole.x0, hole.z0], [hole.x0, hole.z1], [hole.x1, hole.z1], [hole.x1, hole.z0]].map(([x, z]) => new THREE.Vector2(x, z))));
    const top = new THREE.ShapeGeometry(sh); top.rotateX(Math.PI / 2); planUV(top, 9000);
    const topM = new THREE.Mesh(top, M.cityGlass); topM.renderOrder = 3; topM.userData.mega = true; mega.add(topM); pickable(topM, 'megacity');
    const sides = new THREE.MeshLambertMaterial({ map: tex.strata, side: THREE.DoubleSide });
    for (const g of [
      strataUV(wallXY([[C.x0, 0], [C.x0 + C.side, 0], [C.x0 + C.side, B], [C.x0, B]], C.z0), B, 'x'),
      strataUV(wallXY([[C.x0, 0], [C.x0 + C.side, 0], [C.x0 + C.side, B], [C.x0, B]], C.z0 + C.side), B, 'x'),
      strataUV(wallZY([[C.z0, 0], [C.z0 + C.side, 0], [C.z0 + C.side, B], [C.z0, B]], C.x0), B, 'z'),
      strataUV(wallZY([[C.z0, 0], [C.z0 + C.side, 0], [C.z0 + C.side, B], [C.z0, B]], C.x0 + C.side), B, 'z'),
    ]) mega.add(new THREE.Mesh(g, sides));
    const floor = new THREE.Mesh(floorXZ([[C.x0, C.z0], [C.x0 + C.side, C.z0], [C.x0 + C.side, C.z0 + C.side], [C.x0, C.z0 + C.side]], B + 4), new THREE.MeshBasicMaterial({ color: 0x9a8a78, side: THREE.DoubleSide })); mega.add(floor);
    const others = C.cells.filter((q) => !q.home);
    const prism = hallPrism(L);
    const im = new THREE.InstancedMesh(prism, M.hall, others.length);
    const m4 = new THREE.Matrix4();
    others.forEach((q, i) => im.setMatrixAt(i, m4.makeTranslation(q.x, 0, q.z)));
    im.userData.mega = true; im.userData.cells = others; mega.add(im); pickable(im, 'resort');
    parts.megaHalls = im;
    // footprints on the surface, so each cut-out reads from straight above
    const fp = new THREE.PlaneGeometry(L.W, L.D); fp.rotateX(-Math.PI / 2); fp.translate(L.W / 2, 0, L.D / 2);
    const fpm = new THREE.InstancedMesh(fp, new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.55, depthWrite: false }), others.length);
    others.forEach((q, i) => fpm.setMatrixAt(i, m4.makeTranslation(q.x, 14, q.z)));
    fpm.renderOrder = 4; mega.add(fpm); megaFootMat = fpm.material;
    // all the spoil in one cone
    const H = L.megaHeap;
    const cone = new THREE.ConeGeometry(H.radiusM, H.heightM, 64, 8); cone.translate(0, H.heightM / 2, 0);
    const heap = new THREE.Mesh(cone, M.heap); heap.position.set(H.x, 0, H.z); heap.userData.mega = true; mega.add(heap); pickable(heap, 'megaHeap');
    parts.megaHeap = heap;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(H.radiusM * 1.25, H.radiusM * 1.25, 60, 64), M.yard); yard.position.set(H.x, -30, H.z); mega.add(yard);
    const ruler = new THREE.Group();
    for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1000, 40, 420), i % 2 ? M.paper : M.ink); b.position.set(1000 * (i + 0.5), 30, 0); ruler.add(b); }
    ruler.position.set(C.x0 + C.side / 2 - 5000, 0, C.z0 + C.side + 2600); mega.add(ruler);
    const keep = labels; labels = [];
    addLabel('10 km', new THREE.Vector3(C.x0 + C.side / 2, 0, C.z0 + C.side + 4200), { cls: 'is-ruler', group: 'all', min: 30000 });
    megaHeapLabel = addLabel('', new THREE.Vector3(H.x, H.heightM + 1500, H.z), { cls: 'is-heap', group: 'all', min: 30000 });
    addLabel('this resort, cut open', new THREE.Vector3(L.W / 2, 900, L.D / 2), { cls: 'is-note', group: 'all', min: 30000 });
    addLabel(`The megacity<i>${fmtInt(L.all.cityKm2)} km², one cut-out per resort</i>`, new THREE.Vector3(C.x0 + C.side * 0.2, 0, C.z0 - 2500), { cls: 'is-heap', group: 'all', min: 30000 });
    megaLabels = labels; labels = keep;   // kept across rebuilds of `one`
    onChange('mega');
  }
  let megaLabels = [], megaHeapLabel = null, megaFootMat = null;

  // table and soft shadow under the diorama
  const table = new THREE.Mesh(new THREE.CircleGeometry(6e5, 48), M.table); table.rotation.x = -Math.PI / 2; root.add(table);
  const tableShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.softShadow); tableShadow.rotation.x = -Math.PI / 2; root.add(tableShadow);

  // ------------------------------------------------------------------ state appliers
  function applySection() {
    const zc = sectionZ();
    sectionPlane.constant = zc;
    const { W, D, slab } = L, B = slab.bottomY;
    const prof = sectionProfile(L, 72);
    const inside = zc > 0 && zc < D;
    const capPts = inside
      ? [[slab.x0, 0], [0, 0], ...prof.floor, [W, B], [slab.x0, B]]
      : [[slab.x0, 0], [W, 0], [W, B], [slab.x0, B]];
    parts.cap.geometry.dispose(); parts.cap.geometry = strataUV(wallXY(capPts, zc), B, 'x'); parts.cap.visible = zc < slab.z1;
    parts.lidCap.geometry.dispose();
    parts.lidCap.geometry = inside ? strataUV(wallXY([[0, 0], [W, 0], ...prof.roof.slice().reverse()], zc), B, 'x') : new THREE.BufferGeometry();
    // pillars sliced by the plane get a rock face
    const quads = [], pw = L.pillarGrid.pw;
    if (inside) for (const p of L.pillars) if (Math.abs(p.z - zc) < pw / 2) {
      const x0 = p.x - pw / 2, x1 = p.x + pw / 2;
      quads.push(x0, L.floorY(x0), zc, x1, L.floorY(x1), zc, x1, L.roofY(x1), zc, x0, L.floorY(x0), zc, x1, L.roofY(x1), zc, x0, L.roofY(x0), zc);
    }
    const pcg = new THREE.BufferGeometry(); pcg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads), 3)); pcg.computeVertexNormals(); strataUV(pcg, B, 'x');
    parts.pillarCaps.geometry.dispose(); parts.pillarCaps.geometry = pcg;
    {   // a halo along the hall where the plane cuts it, so the thin band reads from far away
      const gv = [], gc = [], halo = 150, ice = [0.34, 0.5, 0.62];
      if (inside) for (let i = 0; i < prof.floor.length - 1; i++) {
        const [xa, fa] = prof.floor[i], [xb, fb] = prof.floor[i + 1], ra = prof.roof[i][1], rb = prof.roof[i + 1][1];
        const rows = [[fa - halo, fb - halo, 0], [fa, fb, 1], [ra, rb, 1], [ra + halo, rb + halo, 0]];
        for (let k = 0; k < 3; k++) {
          const [a0, b0, w0] = rows[k], [a1, b1, w1] = rows[k + 1];
          gv.push(xa, a0, zc + 1.5, xb, b0, zc + 1.5, xb, b1, zc + 1.5, xa, a0, zc + 1.5, xb, b1, zc + 1.5, xa, a1, zc + 1.5);
          for (const w of [w0, w0, w1, w0, w1, w1]) gc.push(ice[0] * w * (k === 1 ? 0.35 : 1), ice[1] * w * (k === 1 ? 0.35 : 1), ice[2] * w * (k === 1 ? 0.35 : 1));
        }
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(gv), 3)); gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gc), 3));
      parts.glow.geometry.dispose(); parts.glow.geometry = gg;
    }
    // towers, shadows and groves beyond the plane are hidden whole (never sliced)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const sdx = -SUN.x / SUN.y, sdz = -SUN.z / SUN.y;
    const X = new THREE.Vector3(), Zv = new THREE.Vector3();
    for (const key of ['towersFrame', 'towersLid']) {
      const im = parts[key], sh = parts[key.replace('towers', 'shadows')];
      im.userData.list.forEach((tw, i) => {
        const gone = tw.z + tw.d / 2 + 4 > zc;
        q.setFromAxisAngle(up, tw.rot);
        const k = gone ? 0 : 1;
        m4.compose(t.set(tw.x, 0, tw.z), q, s.set(tw.w * k, tw.h * 0.62 * k, tw.d * k)); im.setMatrixAt(i * 3, m4);
        m4.compose(t.set(tw.x, tw.h * 0.62, tw.z), q, s.set(tw.w * 0.72 * k, tw.h * 0.38 * k, tw.d * 0.72 * k)); im.setMatrixAt(i * 3 + 1, m4);
        m4.compose(t.set(tw.x, tw.h, tw.z), q, s.set(tw.w * 0.6 * k, 2.5 * k, tw.d * 0.6 * k)); im.setMatrixAt(i * 3 + 2, m4);
        const len = tw.h * Math.hypot(sdx, sdz), goneS = gone || tw.z + sdz * tw.h > zc - 2 || (tw.onLid ? (tw.x + sdx * tw.h > W || tw.z + sdz * tw.h < 0) : false);
        X.set(sdx, 0, sdz).normalize().multiplyScalar(goneS ? 0 : len); Zv.set(-sdz, 0, sdx).normalize().multiplyScalar(goneS ? 0 : tw.w);
        m4.makeBasis(X, up, Zv).setPosition(tw.x, 1.6, tw.z); sh.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true; sh.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    }
    for (const key of ['grovesFrame', 'grovesLid']) {
      const im = parts[key];
      im.userData.list.forEach((p, i) => { const k = p.z + p.s > zc ? 0 : 1; m4.compose(t.set(p.x, p.s * 0.9, p.z), q.identity(), s.set(p.s * k, p.s * 1.25 * k, p.s * k)); im.setMatrixAt(i, m4); });
      im.instanceMatrix.needsUpdate = true;
    }
    parts.portal.visible = L.portal.z + L.portal.d < zc;
    parts.ghost.children.forEach((o) => { if (o.userData.surface) o.visible = o.position.z + 12 < zc; });
    const zs = clamp(zc, slab.z0, slab.z1);
    parts.staff.position.z = zs + 70;
    parts.ruler.position.z = zs - 50; parts.ruler.visible = zs - 1050 > slab.z0;
    parts.burjShelf.position.z = zs + 330;
    // soft shadow of the block on the table
    tableShadow.scale.set((slab.x1 - slab.x0) * 1.9, (zs - slab.z0) * 2.3, 1);
    tableShadow.position.set((slab.x0 + slab.x1) / 2 + 500, B - 2, (slab.z0 + zs) / 2 - 400);
    table.position.y = B - 6;
    dirty = true;
  }
  function applyPeel() { if (parts.lid) parts.lid.position.y = state.peel * PEEL_LIFT_M; dirty = true; }
  function applyGlow() {
    // 500 lux reads as dusk, 2,000 lux (the default) as bright overcast, 20,000 lux as open shade
    const k = clamp(Math.log(av.lux / 500) / Math.log(40), 0, 1);
    state.glow = 0.78 + 0.34 * k;
    const g = state.glow;
    M.snow.color.setRGB(Math.min(1, 1.04 * g), Math.min(1, 1.07 * g), Math.min(1, 1.1 * g), THREE.SRGBColorSpace);
    M.sky.color.setRGB(Math.min(1, 0.74 * g + 0.12), Math.min(1, 0.88 * g + 0.08), Math.min(1, 0.98 * g + 0.06), THREE.SRGBColorSpace);
    M.pillar.color.setScalar(Math.min(1.25, 0.6 + 0.5 * g));
    M.spruce.color.setScalar(Math.min(1.2, 0.55 + 0.55 * g));
    dirty = true;
  }
  function applyHeap() {
    const H = L.heap, cube = state.heapShape === 'cube';
    parts.heapCone.visible = !cube; parts.heapCube.visible = cube;
    if (parts.heapLabel) {
      parts.heapLabel.pos.y = (cube ? H.cubeM : H.heightM) + 90;
      parts.heapLabel.el.innerHTML = cube
        ? `The rock removed<i>a cube ${fmtInt(H.cubeM)} m on a side</i>`
        : `The rock removed<i>a cone ${fmtInt(H.heightM)} m high, ${(H.radiusM * 2 / 1000).toFixed(1)} km across</i>`;
    }
    if (megaHeapLabel) megaHeapLabel.el.innerHTML = `All ${L.all.count} heaps in one<i>${(L.megaHeap.heightM / 1000).toFixed(1)} km high, ${(L.megaHeap.radiusM * 2 / 1000).toFixed(1)} km across</i>`;
    dirty = true;
  }
  function applyRefs() { if (refs) refs.visible = state.refs; dirty = true; }
  function applyLiftSel() { for (const ln of parts.lifts || []) ln.material = ln.userData.lift === state.selectedLift ? M.liftSel : M.lift; dirty = true; }

  // ------------------------------------------------------------------ motion
  const tmp = new THREE.Vector3();
  function moveChairs(dt) {
    if (!chairState) return;
    const pos = chairState.pts.geometry.attributes.position;
    chairState.segs.forEach((sg, i) => {
      const lf = L.lifts[sg.li];
      sg.u = (sg.u + sg.dir * dt * 5 * TIME_LAPSE / lf.pathM + 1) % 1;
      const f = sg.u * (lf.pts.length - 1), k = Math.min(lf.pts.length - 2, Math.floor(f)), w = f - k, p0 = lf.pts[k], p1 = lf.pts[k + 1];
      pos.setXYZ(i, p0[0] + (p1[0] - p0[0]) * w, p0[1] + (p1[1] - p0[1]) * w - 2, p0[2] + (p1[2] - p0[2]) * w + sg.dir * 5);
    });
    pos.needsUpdate = true;
  }
  function moveSkiers(dt) {
    if (!skierState) return;
    const pos = skierState.pts.geometry.attributes.position, a2 = pos.array, vel = skierState.vel;
    for (let i = 0; i < skierState.n; i++) {
      let x = a2[i * 3] + vel[i * 2] * dt * TIME_LAPSE, z = a2[i * 3 + 2] + vel[i * 2 + 1] * dt * TIME_LAPSE;
      if (x > L.W - 30) x = 30 + (x - (L.W - 30));
      if (z < 12 || z > L.D - 12) { vel[i * 2 + 1] *= -1; z = clamp(z, 12, L.D - 12); }
      a2[i * 3] = x; a2[i * 3 + 1] = L.floorY(x) + 2; a2[i * 3 + 2] = z;
    }
    pos.needsUpdate = true;
  }
  let carU = 0;
  function moveCars(dt) {
    if (!parts.cars) return;
    carU = (carU + dt * 10 * TIME_LAPSE / cv.inclineM) % 2;
    const pos = parts.cars.geometry.attributes.position;
    L.tunnels.forEach((tn, i) => { const u = Math.abs(((carU + i * 0.5) % 2) - 1); pos.setXYZ(i, tn.from[0] + (tn.to[0] - tn.from[0]) * u, tn.from[1] + (tn.to[1] - tn.from[1]) * u, tn.from[2]); });
    pos.needsUpdate = true;
  }

  // ------------------------------------------------------------------ camera and controls
  const ctl = {
    cur: { target: new THREE.Vector3(), radius: 9000, phi: 1.1, theta: 0.4 },
    goal: { target: new THREE.Vector3(), radius: 9000, phi: 1.1, theta: 0.4 },
    fly: null, idle: true, autoRotate: !reducedMotion,
  };
  const LIMITS = { minR: 60, maxR: 3.4e5, minPhi: 0.06, maxPhi: 1.69 };
  function bounds() { const C = L.city; return { x0: C.x0 - 4000, x1: L.megaHeap.x + L.megaHeap.radiusM + 4000, z0: C.z0 - 4000, z1: C.z0 + C.side + 4000, y0: L.slab.bottomY, y1: 5000 }; }
  function clampGoal() {
    const g = ctl.goal, b = bounds();
    g.radius = clamp(g.radius, LIMITS.minR, LIMITS.maxR); g.phi = clamp(g.phi, LIMITS.minPhi, LIMITS.maxPhi);
    g.target.set(clamp(g.target.x, b.x0, b.x1), clamp(g.target.y, b.y0, b.y1), clamp(g.target.z, b.z0, b.z1));
  }
  function placeCamera() {
    const k = ctl.cur, sp = Math.sin(k.phi);
    camera.position.set(k.target.x + k.radius * sp * Math.sin(k.theta), k.target.y + k.radius * Math.cos(k.phi), k.target.z + k.radius * sp * Math.cos(k.theta));
    camera.lookAt(k.target);
    camera.near = clamp(k.radius * 0.02, 2, 2500); camera.far = Math.max(60000, k.radius * 12 + 2e5);
    camera.updateProjectionMatrix();
  }
  function insideHall(p) {
    if (p.x < 0 || p.x > L.W || p.z < 0 || p.z > L.D) return false;
    const lift = state.peel * PEEL_LIFT_M;
    return p.y > L.floorY(p.x) && p.y < L.roofY(p.x) + lift && lift < 20;
  }
  function stepCamera(dt) {
    let moved = false;
    if (ctl.fly) {
      const f = ctl.fly; f.t = Math.min(1, f.t + dt / f.dur);
      const e = smooth(f.t);
      ctl.cur.target.lerpVectors(f.from.target, f.to.target, e);
      // dolly out and back in on long hops so the path stays readable
      const lr = Math.log(f.from.radius) + (Math.log(f.to.radius) - Math.log(f.from.radius)) * e + Math.sin(Math.PI * e) * f.arc;
      ctl.cur.radius = Math.exp(lr);
      ctl.cur.phi = f.from.phi + (f.to.phi - f.from.phi) * e; ctl.cur.theta = f.from.theta + (f.to.theta - f.from.theta) * e;
      if (f.state) f.state(e);
      if (f.t >= 1) { ctl.fly = null; copyView(ctl.goal, ctl.cur); onChange('arrived'); }
      moved = true;
    } else {
      if (ctl.autoRotate && ctl.idle) { ctl.goal.theta += dt * 0.022; }
      const k = 1 - Math.exp(-dt * 9), g = ctl.goal, cu = ctl.cur;
      const d = Math.abs(g.radius - cu.radius) / cu.radius + Math.abs(g.phi - cu.phi) + Math.abs(g.theta - cu.theta) + g.target.distanceTo(cu.target) / cu.radius;
      if (d > 1e-5) {
        cu.radius += (g.radius - cu.radius) * k; cu.phi += (g.phi - cu.phi) * k; cu.theta += (g.theta - cu.theta) * k; cu.target.lerp(g.target, k); moved = true;
      }
    }
    if (moved) dirty = true;
  }
  function copyView(dst, src) { dst.target.copy(src.target); dst.radius = src.radius; dst.phi = src.phi; dst.theta = src.theta; }

  /** Named camera stops.  Positions are derived from the layout, so they follow the dials. */
  function stopsFor() {
    const zc = sectionZ(), { W, D } = L, gp = L.pillarGrid;
    // the hall stop looks down an aisle that carries a lift, behind the cut
    const hx0 = 380, hx1 = 1750;
    const cand = L.lifts.filter((lf) => !lf.diagonal && lf.laneZ < Math.min(zc, D) - gp.sp && lf.top[0] < hx1 - 300 && lf.bottom[0] > hx0 + 500);
    const laneLift = cand.sort((p, q2) => Math.abs(p.top[0] - 650) - Math.abs(q2.top[0] - 650))[0];
    const rowZ = (laneLift ? laneLift.laneZ : gp.oz + (Math.max(1, Math.round((Math.min(zc, D) - gp.oz) / gp.sp) - 2) - 0.5) * gp.sp) + 14;
    const camY = L.floorY(hx0) + Math.min(21, L.clearHeightM * 0.42), tgtY = L.floorY(hx1) + 8;
    const hr = Math.hypot(hx1 - hx0, camY - tgtY);
    const C = L.city, narrow = canvas.clientWidth < canvas.clientHeight;
    const wide = narrow ? 1.75 : 1;
    return {
      park: { target: new THREE.Vector3(520, 40, Math.min(zc, D) - 760), radius: 1750 * (narrow ? 1.3 : 1), phi: 1.36, theta: 0.52, peel: 0 },
      cut: { target: new THREE.Vector3(W * (narrow ? 0.72 : 0.9), narrow ? -cv.totalM * 0.2 : 150, Math.min(zc, D) - 500), radius: (narrow ? 17500 : 8300), phi: 1.2, theta: narrow ? 0.5 : 0.68, peel: 0 },
      hall: { target: new THREE.Vector3(hx1, tgtY, rowZ), radius: hr, phi: Math.acos((camY - tgtY) / hr), theta: -Math.PI / 2, peel: 0 },
      base: { target: new THREE.Vector3(W - 250, -cv.toBaseFloorM * 0.5, Math.min(zc, D) - 520), radius: 3900 * (narrow ? 1.5 : 1), phi: 1.42, theta: 0.9, peel: 0 },
      heap: { target: new THREE.Vector3(L.heap.x + 60, 330, L.heap.z + 380), radius: 4500 * (narrow ? 1.7 : 1), phi: 1.3, theta: 0.3, peel: 0, refs: true },
      all: { target: new THREE.Vector3(C.x0 + C.side * (narrow ? 0.6 : 0.56), 0, C.z0 + C.side * 0.5), radius: 205000 * (narrow ? 1.8 : 1), phi: 0.98, theta: 0.38, peel: 0 },
    };
  }
  let currentStop = 'cut';
  function flyTo(id, instant = false) {
    const st = stopsFor()[id]; if (!st) return;
    currentStop = id; ctl.idle = false; ctl.autoRotate = false;
    if (st.refs && !state.refs) { state.refs = true; applyRefs(); onChange('refs'); }
    const from = { target: ctl.cur.target.clone(), radius: ctl.cur.radius, phi: ctl.cur.phi, theta: ctl.cur.theta };
    const dTheta = ((st.theta - from.theta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const to = { target: st.target.clone(), radius: st.radius, phi: st.phi, theta: from.theta + dTheta };
    const peel0 = state.peel;
    const setState = (e) => { if (st.peel != null && peel0 !== st.peel) { state.peel = peel0 + (st.peel - peel0) * e; applyPeel(); if (e >= 1) onChange('peel'); } };
    if (instant || reducedMotion) {
      copyView(ctl.cur, to); copyView(ctl.goal, to); ctl.fly = null; setState(1); dirty = true; onChange('arrived');
    } else {
      const span = from.target.distanceTo(to.target) / Math.max(from.radius, to.radius);
      ctl.fly = { from, to, t: 0, dur: clamp(1.1 + span * 0.5, 1.2, 2.6), arc: clamp(span * 0.18, 0, 0.7), state: setState };
    }
  }

  // pointer input: one pointer orbits, right button / shift / two fingers pan, wheel and pinch zoom
  const ac = new AbortController();
  const on = (el, ev, fn, opt = {}) => el.addEventListener(ev, fn, { signal: ac.signal, ...opt });
  const ptrs = new Map();
  let gesture = null, hoverQueued = null;
  const interact = () => { ctl.idle = false; ctl.autoRotate = false; currentStop = null; if (ctl.fly) { ctl.fly = null; copyView(ctl.goal, ctl.cur); } };
  function pan(dx, dy) {
    const k = ctl.goal.radius * 2 * Math.tan(camera.fov * Math.PI / 360) / canvas.clientHeight;
    const right = tmp.set(1, 0, 0).applyQuaternion(camera.quaternion).clone(), upv = tmp.set(0, 1, 0).applyQuaternion(camera.quaternion).clone();
    ctl.goal.target.addScaledVector(right, -dx * k).addScaledVector(upv, dy * k);
  }
  on(canvas, 'pointerdown', (ev) => {
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* synthetic pointer */ }
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    interact();
    const pts = [...ptrs.values()];
    gesture = pts.length >= 2
      ? { kind: 'pinch', d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2 }
      : { kind: ev.button === 2 || ev.button === 1 || ev.shiftKey ? 'pan' : 'orbit', x: ev.clientX, y: ev.clientY, moved: 0, x0: ev.clientX, y0: ev.clientY };
    onHover(null);
  });
  on(canvas, 'pointermove', (ev) => {
    if (!ptrs.has(ev.pointerId)) { if (ev.pointerType === 'mouse') hoverQueued = { x: ev.clientX, y: ev.clientY }; return; }
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!gesture) return;
    if (gesture.kind === 'pinch') {
      const pts = [...ptrs.values()]; if (pts.length < 2) return;
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
      ctl.goal.radius *= gesture.d / Math.max(1, d); pan(cx - gesture.cx, cy - gesture.cy);
      gesture.d = d; gesture.cx = cx; gesture.cy = cy;
    } else {
      const dx = ev.clientX - gesture.x, dy = ev.clientY - gesture.y; gesture.x = ev.clientX; gesture.y = ev.clientY; gesture.moved += Math.abs(dx) + Math.abs(dy);
      if (gesture.kind === 'pan') pan(dx, dy);
      else { ctl.goal.theta -= dx * 0.0055; ctl.goal.phi -= dy * 0.0045; }
    }
    clampGoal();
  });
  const release = (ev) => {
    const g = gesture; ptrs.delete(ev.pointerId);
    if (ptrs.size === 0) { gesture = null; if (g && g.kind !== 'pinch' && g.moved < 6 && ev.type === 'pointerup') tap(g.x0, g.y0); }
    else if (ptrs.size === 1) { const p = [...ptrs.values()][0]; gesture = { kind: 'orbit', x: p.x, y: p.y, moved: 99, x0: p.x, y0: p.y }; }
  };
  on(canvas, 'pointerup', release); on(canvas, 'pointercancel', release);
  on(canvas, 'pointerleave', (ev) => { if (ev.pointerType !== 'mouse') return; hoverQueued = null; if (!ptrs.size) onHover(null); });
  on(canvas, 'contextmenu', (ev) => ev.preventDefault());
  on(canvas, 'wheel', (ev) => {
    ev.preventDefault(); interact();
    const dy = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaY;
    ctl.goal.radius *= Math.exp(clamp(dy, -400, 400) * 0.0014); clampGoal();
  }, { passive: false });
  on(canvas, 'keydown', (ev) => {
    const k = ev.key; let used = true;
    if (k === 'ArrowLeft') ctl.goal.theta -= 0.12; else if (k === 'ArrowRight') ctl.goal.theta += 0.12;
    else if (k === 'ArrowUp') ctl.goal.phi -= 0.08; else if (k === 'ArrowDown') ctl.goal.phi += 0.08;
    else if (k === '+' || k === '=') ctl.goal.radius *= 0.8; else if (k === '-' || k === '_') ctl.goal.radius *= 1.25;
    else used = false;
    if (used) { ev.preventDefault(); interact(); clampGoal(); }
  });

  // ------------------------------------------------------------------ picking
  const ray = new THREE.Raycaster(); ray.params.Line = { threshold: 28 }; ray.params.Points = { threshold: 6 };
  function pick(clientX, clientY) {
    placeCamera(); camera.updateMatrixWorld(true);
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height * 2 - 1));
    ray.setFromCamera(ndc, camera);
    ray.params.Line.threshold = clamp(ctl.cur.radius * 0.006, 6, 60);
    const zc = sectionZ();
    const megaOn = mega && mega.visible;
    const hits = ray.intersectObjects(pickables.filter((p) => (megaOn || !p.userData.mega) && isShown(p)), false);
    for (const h of hits) {
      const o = h.object, clipped = o.material && o.material.clippingPlanes && o.material.clippingPlanes.length;
      if (clipped && h.point.z > zc + 0.5) continue;
      if (o.isInstancedMesh && o.userData.list && h.instanceId != null) {    // hidden (zero-scale) instances
        const it = o.userData.list[Math.floor(h.instanceId / (o.userData.pick.kind === 'tower' ? 3 : 1))]; if (it && it.z + (it.d || 0) / 2 + 4 > zc) continue;
      }
      const info = { ...o.userData.pick, point: h.point.clone(), depthM: -h.point.y };
      if (info.kind === 'snow') { const pod = L.pods.find((q) => h.point.z <= q.z1 + 1) || L.pods[L.pods.length - 1]; info.pod = pod.id; }
      if (info.kind === 'resort') info.index = o.userData.cells[h.instanceId].k;
      return info;
    }
    return null;
  }
  function isShown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function tap(x, y) { const info = pick(x, y); onHover(info, x, y, true); if (info && info.kind === 'lift') { state.selectedLift = info.name; applyLiftSel(); onChange('lift'); } }

  // ------------------------------------------------------------------ frame loop
  let raf = 0, last = 0, dirty = true, destroyed = false, frames = 0, fpsT = 0, fps = 0, slowFrames = 0, renders = 0;
  function megaFade() {
    // the megacity fades in as the camera pulls back past the single resort
    const k = clamp((ctl.cur.radius - 24000) / 20000, 0, 1);
    if (!mega) return;
    mega.visible = k > 0.001;
    M.cityGlass.opacity = 0.8 * k;
    if (megaFootMat) megaFootMat.opacity = 0.55 * k;
    // dots that are sub-pixel from far away would pile into a smudge
    const near = ctl.cur.radius < 26000;
    if (chairState) chairState.pts.visible = near;
    if (skierState) skierState.pts.visible = near;
    if (parts.cars) parts.cars.visible = near;
  }
  function render() {
    placeCamera();
    const inHall = insideHall(camera.position);
    fog.density = inHall ? 0.00011 : 0;
    if (parts.ghost) parts.ghost.children.forEach((o) => { if (o.isLine) o.visible = !inHall && ctl.cur.radius > 2600; });
    if (parts.glow) parts.glow.visible = !inHall;
    megaFade();
    renderer.render(scene, camera);
    placeLabels();
    renders++;
  }
  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    stepCamera(dt);
    if (!reducedMotion) { moveChairs(dt); moveSkiers(dt); moveCars(dt); dirty = true; }
    if (hoverQueued && !ctl.fly) { const h = hoverQueued; hoverQueued = null; onHover(pick(h.x, h.y), h.x, h.y, false); }
    if (!dirty) return;
    dirty = false;
    render();
    // frame-rate governor: drop the pixel ratio if the GPU cannot hold about 30 fps
    frames++; fpsT += dt;
    if (fpsT >= 1) {
      fps = frames / fpsT; frames = 0; fpsT = 0;
      if (!reducedMotion && fps < 28 && pixelRatio > 0.75) { slowFrames++; if (slowFrames >= 2) { pixelRatio = Math.max(0.75, pixelRatio * 0.8); renderer.setPixelRatio(pixelRatio); resize(); slowFrames = 0; } } else slowFrames = 0;
    }
  }
  let inset = 0;   // px of the stage covered by the drawer on the right; the scene is re-centred in what is left
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w < h ? 46 : 36;
    if (inset > 0 && inset < w * 0.6) camera.setViewOffset(w, h, inset / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    dirty = true;
  }

  // ------------------------------------------------------------------ start
  buildOne(); buildMega(); applyHeap();
  resize();
  { const st = stopsFor().cut; copyView(ctl.cur, st); copyView(ctl.goal, st); }
  render();
  raf = requestAnimationFrame(frame);

  const box = new THREE.Box3();
  const bb = (o) => { box.setFromObject(o, true); return { min: box.min.toArray(), max: box.max.toArray() }; };
  return {
    THREE, renderer, scene, camera, state, software, rendererName,
    get fps() { return fps; }, get pixelRatio() { return pixelRatio; }, get renders() { return renders; },
    get stop() { return currentStop; },
    stops: () => stopsFor(),
    flyTo, resize,
    setInset(px) { inset = px; resize(); },
    reset() { state.peel = 0; state.section = 0.38; applySection(); applyPeel(); flyTo('cut'); onChange('reset'); },
    update(c2, a2, L2) { cv = c2; av = a2; L = L2; buildOne(); buildMega(); applyHeap(); if (currentStop) flyTo(currentStop, true); dirty = true; },
    setSection(f) { state.section = clamp(f, 0, 1); applySection(); },
    setPeel(f) { state.peel = clamp(f, 0, 1); applyPeel(); },
    setRefs(v) { state.refs = !!v; applyRefs(); },
    setHeapShape(s) { state.heapShape = s === 'cube' ? 'cube' : 'cone'; applyHeap(); },
    selectLift(name) { state.selectedLift = name; applyLiftSel(); },
    sectionZ, pick,
    /** Screen position (client px) of a world point, for tests. */
    project(x, y, z) { placeCamera(); camera.updateMatrixWorld(true); const r = canvas.getBoundingClientRect(); const p = new THREE.Vector3(x, y, z).project(camera); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, visible: p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 }; },
    /** Bounding boxes of the drawn model in metres, measured from the meshes themselves. */
    metrics() {
      placeCamera(); camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
      const lidY = parts.lid.position.y;
      return {
        snow: bb(parts.snow), sky: bb(parts.sky), lidY, pillars: parts.pillars.count,
        pillarBox: (() => { const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); parts.pillars.getMatrixAt(0, m); m.decompose(p, q, s); const m2 = new THREE.Matrix4(); parts.pillars.getMatrixAt(1, m2); const p2 = new THREE.Vector3().setFromMatrixPosition(m2); return { width: s.x, depth: s.z, height: s.y, pitch: p.distanceTo(new THREE.Vector3(p2.x, p.y, p2.z)) }; })(),
        heapCone: bb(parts.heapCone), heapCube: bb(parts.heapCube), megaHeap: bb(parts.megaHeap), megaHalls: parts.megaHalls.count,
        refs: Object.fromEntries(parts.refs.children.filter((g) => g.userData.ref).map((g) => [g.userData.ref, bb(g)])),
        lifts: parts.lifts.map((ln) => { const p = ln.geometry.attributes.position; let len = 0; for (let i = 1; i < p.count; i++) len += Math.hypot(p.getX(i) - p.getX(i - 1), p.getY(i) - p.getY(i - 1), p.getZ(i) - p.getZ(i - 1)); return { name: ln.userData.lift, lengthM: len, verticalM: p.getY(0) - p.getY(p.count - 1) }; }),
        skiers: skierState.n, glow: state.glow, sectionZ: sectionZ(), megaVisible: !!(mega && mega.visible),
        camera: { position: camera.position.toArray(), target: ctl.cur.target.toArray(), radius: ctl.cur.radius, flying: !!ctl.fly, settling: Math.abs(ctl.goal.radius - ctl.cur.radius) / ctl.cur.radius + Math.abs(ctl.goal.phi - ctl.cur.phi) + Math.abs(ctl.goal.theta - ctl.cur.theta) + ctl.goal.target.distanceTo(ctl.cur.target) / ctl.cur.radius > 1e-4 },
      };
    },
    /** Render now and return a small grid of pixels (for the non-blank test). */
    sample(n = 12) {
      render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, out = [], px = new Uint8Array(4);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { gl.readPixels(Math.floor((i + 0.5) / n * w), Math.floor((j + 0.5) / n * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push([px[0], px[1], px[2]]); }
      return out;
    },
    contextLost: () => gl.isContextLost(),
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); ac.abort(); clearLabels(); megaLabels.forEach((l) => l.el.remove());
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of Object.values(M)) m.dispose();
      for (const t of Object.values(tex)) t.dispose();
      backdrop.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
