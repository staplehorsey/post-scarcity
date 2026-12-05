// plangen: the shared floors of a generated building as the toolkit's phase H6 asks (src/homes/SCHEMA.md, "Phase H6";
// HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance"). Three kinds of shared room:
//   residents   the residents' own rooms, sized by the programme maths (src/homes/programme.js through programme.js here)
//   demand      whole standard venues of the services model, from the block's list (blockVenues): a grocer, restaurants,
//               a nursery, a community hall... never more of a kind than the block's list allows
//   abundance   the long tail, a seeded assortment from the catalogue (pickVenues): a bowling alley and a chemistry lab in
//               one building, a machine shop and a recording studio next door. Each is drawn for a capacity in its own
//               unit, and the capacity is fitted to the room that was actually cut (area band 0.85 to 1.25 of the standard).
//
// The catalogue's rules the generator honours, level by level (see `levelsFor`):
//   clear height   club floors are 4.3 m (3.7 m clear), the ground floor 5.6 m (5.0 m clear); a venue that needs more gets
//                  one double-height club floor (8.6 m, 8.0 m clear), drawn twice as tall in the cutaway
//   hazard, noise  the top shared floor stands under the homes and the one below it under the residents' guest rooms: both
//                  are "quiet" (no moderate or high hazard, nothing that needs a buffer floor). Every shared floor declares
//                  an isolating floor (acoustic), so 'acoustic' venues may stand anywhere
//   goods          a venue that needs goods access, or a door to the street, stands on the ground floor (there is no goods
//                  lift in a generated core)
//   placement      'ground' venues on the ground floor; 'roof' and 'civic' venues are never chosen
//   footprint      a venue with minimum dimensions goes only in a room whose furnishing rectangle holds them
//   variety        one venue of each kind per building; every shared floor type stands for one level
// Pure functions; no DOM.
import { VENUES, VENUE_BY_ID, FAMILIES, areaFor, holdsText, pickVenues, blockVenues, rng, CLEAR_ALLOWANCE } from '../homes/abundance.js';

export const FLOOR_H = { ground: 5.6, club: 4.3, double: 8.6 };
const HZ = ['none', 'low', 'moderate', 'high'], SEP = ['none', 'acoustic', 'buffer-floor'];
const BAND = [0.86, 1.24]; // inside the validator's 0.85 to 1.25, with a margin for rounding

// ---------------------------------------------------------------- what kind of room each venue is drawn as
const TYPE_BY_ID = {
  bowling: 'gym', squash: 'ballcourt', padel: 'ballcourt', badminton: 'ballcourt', 'table-tennis': 'gym', bouldering: 'climbing', boxing: 'gym', dojo: 'gym',
  cinema: 'cinema', 'planetarium-small': 'cinema', 'black-box': 'theatre', 'puppet-theatre': 'theatre',
  'recording-studio': 'music', 'band-rooms': 'music', 'practice-rooms': 'music', 'choir-room': 'music', karaoke: 'music', 'listening-room': 'lounge',
  'dance-studio': 'rehearsal', 'drama-studio': 'rehearsal', circus: 'rehearsal', 'film-stage': 'studio', 'painting-studio': 'studio', darkroom: 'studio', gallery: 'studio',
  'podcast-booths': 'music',
  'test-kitchen': 'sharedkitchen', 'bakery-school': 'sharedkitchen', 'ferment-kitchen': 'sharedkitchen', 'food-production': 'sharedkitchen', 'supper-club': 'restaurant',
  'tea-house': 'cafe', roastery: 'cafe', 'wine-cellar': 'bar',
  'reading-room': 'library', 'writing-room': 'library', 'seed-library': 'library', sauna: 'sauna', 'float-rooms': 'sauna', hammam: 'spa', 'bath-house': 'spa', 'learner-pool': 'pool',
  chapel: 'lounge', 'nap-room': 'lounge', 'winter-garden': 'wintergarden', 'board-games': 'lounge', 'model-railway': 'lounge', 'escape-rooms': 'lounge',
};
const TYPE_BY_FAMILY = { making: 'makerspace', science: 'workshop', play: 'gym', arts: 'studio', food: 'sharedkitchen', quiet: 'lounge', nature: 'growing' };
export const venueType = (v) => TYPE_BY_ID[v.id] || TYPE_BY_FAMILY[v.family] || 'lounge';
/** Demand venues of the block's list that a generated building hosts indoors, with the room type and the name of each room. */
const DEMAND = {
  grocery: { type: 'shop', name: 'Corner grocer', ground: true },
  // (a restaurant is happiest on the street too, but it can be anywhere the lifts reach)
  restaurants: { type: 'restaurant', name: 'Restaurant', names: ['Restaurant', 'Canteen', 'Noodle bar', 'Bakery café', 'Dumpling house', 'Bistro', 'Taqueria', 'Soup kitchen', 'Pizzeria', 'Tapas bar', 'Diner', 'Café'] },
  nurseries: { type: 'nursery', name: 'Nursery', piece: 320 },
  'community-halls': { type: 'makerspace', name: 'Community hall and workshop', piece: 340 },
  worship: { type: 'hallroom', name: 'Quiet hall', piece: 300 },
  playgrounds: { type: 'playground', name: 'Indoor play hall', piece: 340 },
  'primary-schools': { type: 'classroom', name: 'Primary school', piece: 330 },
};
/** Short names for plans and floor titles ("Hydroponics lab", not "Hydroponics and vertical-farm lab"); the page lists the full name. */
const SHORT = {
  'machine-shop': 'Machine shop', 'robot-cell': 'Robot cell', foundry: 'Foundry', 'glass-hot-shop': 'Glass hot shop', pottery: 'Pottery', 'textile-loom': 'Loom room', 'clock-repair': 'Clock repair shop',
  'bike-workshop': 'Bike workshop', boatyard: 'Boat shed', 'food-production': 'Food workshop', brewery: 'Brewery', 'print-shop': 'Print shop', jewellery: 'Jewellery workshop', 'leather-upholstery': 'Leather workroom',
  bookbinding: 'Bindery', 'stone-yard': 'Stone yard', 'drone-cage': 'Drone cage', 'chem-lab': 'Chemistry lab', 'bio-lab': 'Biology lab', 'physics-lab': 'Physics lab', 'materials-lab': 'Materials lab',
  hydroponics: 'Hydroponics lab', microscopy: 'Microscopy room', 'radio-room': 'Radio room', 'planetarium-small': 'Planetarium', 'aquarium-lab': 'Aquarium room', bowling: 'Bowling alley', 'racing-sims': 'Racing simulators',
  squash: 'Squash courts', bouldering: 'Bouldering wall', 'golf-sims': 'Golf simulators', archery: 'Archery range', trampoline: 'Trampoline hall', esports: 'E-sports arena', billiards: 'Billiards room', 'skate-bowl': 'Skate bowl',
  dojo: 'Dojo', boxing: 'Boxing gym', 'table-tennis': 'Table tennis', padel: 'Padel court', fencing: 'Fencing salle', 'dance-studio': 'Dance studio', badminton: 'Badminton hall', 'roller-rink': 'Roller rink',
  'batting-cages': 'Batting nets', circus: 'Circus studio', 'mini-golf': 'Crazy golf', 'escape-rooms': 'Escape rooms', 'vr-arena': 'VR arena', 'board-games': 'Games room', 'model-railway': 'Model railway', 'spin-studio': 'Spin studio',
  'learner-pool': 'Learner pool', 'recording-studio': 'Recording studio', 'band-rooms': 'Band rooms', 'practice-rooms': 'Practice rooms', 'black-box': 'Black-box theatre', 'painting-studio': 'Painting studio',
  'puppet-theatre': 'Puppet theatre', 'choir-room': 'Choir room', 'podcast-booths': 'Podcast booths', karaoke: 'Karaoke rooms', 'drama-studio': 'Drama studio', 'test-kitchen': 'Test kitchen', 'supper-club': 'Supper club',
  'tea-house': 'Tea house', 'bakery-school': 'Bakery school', 'wine-cellar': 'Wine cellar', roastery: 'Coffee roastery', 'ferment-kitchen': 'Fermentation kitchen', 'reading-room': 'Reading room', 'writing-room': 'Writing room',
  sauna: 'Sauna', 'float-rooms': 'Float rooms', chapel: 'Contemplation room', 'listening-room': 'Listening room', hammam: 'Hammam', 'nap-room': 'Nap room', 'bath-house': 'Bath house', 'mushroom-room': 'Mushroom room',
  'seed-library': 'Seed library', aquaponics: 'Aquaponics room', 'potting-shed': 'Potting shed', 'winter-garden': 'Winter garden', 'fab-lab': 'Fab lab', woodshop: 'Woodshop', 'electronics-lab': 'Electronics lab',
};
export const shortName = (s) => String(s).replace(/\s*\(.*\)\s*$/, '').trim();
export const venueName = (v) => SHORT[v.id] || shortName(v.name);
const lc = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

// ---------------------------------------------------------------- levels

/**
 * The shared levels of a building with k club floors over the ground floor, each with what it may hold.
 * capGround, capClub: m2 of band a ground floor and a club floor offer to rooms.
 */
export function levelsFor(k, capGround, capClub) {
  const out = [];
  for (let L = 0; L <= k; L++) {
    const ground = L === 0;
    // the top shared floor is under the homes; the one below it is under the residents' guest rooms
    const quiet = L >= k - 1;
    out.push({ level: L, ground, quiet, cap: ground ? capGround : capClub, clear: (ground ? FLOOR_H.ground : FLOOR_H.club) - CLEAR_ALLOWANCE, double: false, left: ground ? capGround : capClub, items: [] });
  }
  // one club floor that is free of the quiet rule may become double height, if a venue asks for it
  const dbl = out.find((l) => !l.ground && !l.quiet);
  if (dbl) dbl.canDouble = true;
  return out;
}
/** May venue v stand on level L? (clear height: `asDouble` reads a double-height candidate at its doubled height) */
export function allowed(v, L, asDouble = false) {
  const clear = asDouble && L.canDouble ? FLOOR_H.double - CLEAR_ALLOWANCE : L.clear;
  if (v.clear > clear + 1e-9) return false;
  if (L.quiet && (HZ.indexOf(v.hazard) > 1 || SEP.indexOf(v.separation) > 1)) return false;
  if ((v.goods === 'goods' || v.goods === 'ground' || v.placement === 'ground') && !L.ground) return false;
  if (v.placement === 'roof' || v.scale === 'civic') return false;
  return true;
}
/** The capacity whose standard area best explains a drawn area, or null if none lands inside the band. */
export function fitCapacity(v, A) {
  let best = null;
  const c0 = Math.round((A - v.fixed) / v.perUnit);
  for (const c of [c0 - 1, c0, c0 + 1]) {
    const cc = Math.max(v.cap.min, Math.min(v.cap.max, c));
    const r = A / areaFor(v, cc);
    if (r >= BAND[0] && r <= BAND[1] && (!best || Math.abs(r - 1) < Math.abs(best.r - 1))) best = { c: cc, r };
  }
  return best ? best.c : null;
}
const range = (v) => [areaFor(v, v.cap.min) * BAND[0], areaFor(v, v.cap.max) * BAND[1]];
const fitsDims = (v, dims) => !v.minDims || !dims || (Math.max(dims[0], dims[1]) + 0.05 >= Math.max(...v.minDims) && Math.min(dims[0], dims[1]) + 0.05 >= Math.min(...v.minDims));

// ---------------------------------------------------------------- the programme of one building

/**
 * The shared programme of a building and its first placing, level by level.
 *   seed, id     the building's
 *   budget       m2 of shared rooms to place on the ground and club floors
 *   residents    the residents' rooms [{ type, name, area, use }] (programme maths), placed on the top club floors
 *   levels       levelsFor(...)
 *   minRoom      the smallest room a band cut makes well (m2)
 *   maxRoom      the longest straight stretch of band x its depth: [length, depth] (for venues with minimum dimensions)
 * Returns a programme object for `next` and `placed` (below).
 */
export function venueProgramme({ seed, id, budget, residents, levels, minRoom = 40, footprint = null }) {
  const rand = rng(`${seed}|${id}|venues`);
  const P = { seed, id, levels, minRoom, footprint, used: new Set(), rooms: [], demand: new Map(), spill: [], rand, swaps: 0, padding: 0 };
  let rest = budget;
  // ---- residents' rooms (the programme maths): on the top club floor, then downwards
  const res = residents.map((q) => ({ kind: 'residents', type: q.type, name: q.name, use: q.use, target: q.area, lo: Math.max(minRoom, q.area * 0.5), hi: Math.max(q.area * 2.5, q.area + 120) }));
  rest -= res.reduce((s, q) => s + q.target, 0);

  // ---- demand venues from the block's list, never more of a kind than the list allows
  const block = new Map(blockVenues().filter((b) => DEMAND[b.service]).map((b) => [b.service, b]));
  const capOf = (b) => Math.max(1, Math.floor(b.perBlock));
  const addDemand = (svc, count = 1) => {
    const b = block.get(svc); if (!b) return 0;
    const d = DEMAND[svc], have = P.demand.get(svc), n = Math.min(count, capOf(b) - (have ? have.count : 0));
    if (n <= 0) return 0;
    if (have) { have.count += n; have.total += n * b.standardM2; } else P.demand.set(svc, { kind: 'demand', service: svc, b, type: d.type, name: d.name, names: d.names, count: n, total: n * b.standardM2, drawn: 0, pieces: 0, piece: d.piece || b.standardM2, ground: !!d.ground });
    rest -= n * b.standardM2;
    return n * b.standardM2;
  };
  const fits = (svc, n = 1) => block.has(svc) && rest >= block.get(svc).standardM2 * n + minRoom * 4;
  if (rest > 1200) addDemand('restaurants', Math.max(1, Math.min(3, Math.round(rest / 9000))));
  if (fits('grocery') && rest > 2600 && rand() < 0.8) addDemand('grocery');
  const extras = ['nurseries', 'community-halls', 'worship', 'playgrounds'].sort(() => rand() - 0.5);
  for (const [i, at] of [[0, 7000], [1, 12000], [2, 20000]]) if (rest > at && fits(extras[i])) addDemand(extras[i]);
  if (rest > 26000 && rand() < 0.6 && fits('primary-schools')) addDemand('primary-schools');

  // ---- placing as the programme grows: residents' rooms from the top floor down, venues first-fit on the lowest
  // suitable floor with room; a venue no floor can take is given back (its area goes to the next pick)
  const groundOnly = (v) => v.placement === 'ground' || v.goods === 'goods' || v.goods === 'ground';
  const club = levels.filter((l) => !l.ground).sort((a, b) => b.level - a.level);
  const top = club.length ? club : levels.slice().sort((a, b) => b.level - a.level);
  const placeRes = (q) => { const L = top.find((l) => l.left >= q.target * 0.6) || top[0]; L.items.push(q); L.left -= q.target; };
  for (const q of res.sort((a, b) => b.target - a.target)) placeRes(q);
  const rank = (L, needGround) => (L.ground ? (needGround ? -1 : 0.5) : 0) + (L.quiet ? 100 : 0) + L.level;
  const placed = new Set();
  const placeDemand = () => {
    for (const it of [...P.demand.values()].sort((a, b) => b.ground - a.ground)) {
      const owed = it.total - (it.planned || 0);
      if (owed <= 1) continue;
      const order = levels.slice().sort((p, q) => rank(p, it.ground) - rank(q, it.ground));
      const L = order.find((l) => l.left >= Math.min(owed, l.cap * 0.9)) || order.find((l) => l.left > minRoom * 2) || order[0];
      if (!placed.has(it)) { L.items.push(it); placed.add(it); }
      L.left -= owed; it.planned = it.total;
    }
  };
  placeDemand();
  const hard = (v) => (groundOnly(v) ? 4 : 0) + (v.clear > FLOOR_H.club - CLEAR_ALLOWANCE ? 3 : 0) + (HZ.indexOf(v.hazard) > 1 || SEP.indexOf(v.separation) > 1 ? 2 : 0);
  const placeVenue = (it) => {
    const v = it.v, lo = Math.max(minRoom, areaFor(v, v.cap.min) * BAND[0]);
    const ok = (l) => allowed(v, l) || (l.canDouble && allowed(v, l, true));
    const find = () => levels.filter((l) => ok(l) && l.left >= lo).sort((p, q) => (allowed(v, p) ? 0 : 1) - (allowed(v, q) ? 0 : 1) || rank(p, groundOnly(v)) - rank(q, groundOnly(v)))[0];
    let L = find();
    // a tall venue and the double-height floor full: a tall building may have another (one in eight shared floors)
    if (!L && v.clear > FLOOR_H.club - CLEAR_ALLOWANCE && !groundOnly(v) && levels.filter((l) => l.canDouble).length < Math.floor(levels.length / 8)) {
      const nx = levels.find((l) => !l.ground && !l.quiet && !l.canDouble && l.left >= l.cap * 0.95);
      if (nx) { nx.canDouble = true; L = find(); }
    }
    if (!L) return false;
    if (!allowed(v, L)) { L.double = true; L.clear = FLOOR_H.double - CLEAR_ALLOWANCE; }
    it.target = Math.min(it.target, Math.max(lo, L.left));
    L.items.push(it); L.left -= it.target;
    return true;
  };

  // ---- the long tail: seeded assortments until the budget is spent or the catalogue is
  const free = levels.filter((l) => !l.quiet);
  const anyDouble = levels.some((l) => l.canDouble);
  const tooSmall = VENUES.filter((v) => range(v)[1] < minRoom * 1.05).map((v) => v.id);
  const base = {
    clearHeight: anyDouble ? FLOOR_H.double - CLEAR_ALLOWANCE : Math.max(...levels.map((l) => l.clear)),
    maxHazard: free.length ? 'high' : 'low', maxSeparation: free.length ? 'buffer-floor' : 'acoustic',
    goods: false, ground: true, roof: false, civic: false, maxFootprint: footprint,
  };
  const refused = new Set();
  for (let round = 0; round < 8 && rest > minRoom * 1.5; round++) {
    const maxVenues = Math.max(3, Math.min(40, Math.round(rest / (round < 2 ? 300 : 650))));
    const exclude = [...tooSmall, ...P.used, ...refused];
    // the first two rounds draw from a seeded half of the catalogue, so that neighbours (each planned on its own, from its
    // own id) do not draw the same venues first; later rounds may take anything left
    if (round < 2) for (const v of VENUES) if (hashStr(`${seed}|${id}|deck|${v.id}`) % 2) exclude.push(v.id);
    const pick = pickVenues(`${seed}|${id}|r${round}`, rest, { ...base, exclude, maxVenues });
    if (!pick.venues.length) { if (round < 2) continue; break; }
    for (const q of pick.venues.slice().sort((a, b) => hard(VENUE_BY_ID[b.id]) - hard(VENUE_BY_ID[a.id]) || b.area - a.area)) {
      const v = VENUE_BY_ID[q.id];
      const it = { kind: 'abundance', v, cap: q.capacity, target: q.area, type: venueType(v), name: venueName(v) };
      if (!placeVenue(it)) { refused.add(v.id); continue; }
      P.used.add(v.id); rest -= it.target;
    }
  }
  // ---- what the catalogue could not fill: more of the block's list, then (last) rooms for the residents
  for (const svc of ['playgrounds', 'nurseries', 'worship', 'community-halls', 'primary-schools', 'restaurants']) {
    const b = block.get(svc); if (!b) continue;
    // restaurants: at most six to a building (a food street, not the whole block's)
    while (rest > b.standardM2 * 0.9 && !(svc === 'restaurants' && (P.demand.get(svc)?.count || 0) >= 6) && addDemand(svc, 1)) { /* one more */ }
  }
  placeDemand();
  while (rest > minRoom * 1.5) { const a = Math.min(rest, 240); const q = { kind: 'residents', type: 'lounge', name: 'Common room', target: a, lo: minRoom, hi: a * 1.6, padding: true }; placeRes(q); P.padding += a; rest -= a; }
  // the order rooms are cut in, level by level: the hardest first (they need the longest straight stretch), the residents' last
  for (const L of levels) L.items.sort((a, b) => order(a) - order(b));
  return P;
}
const order = (it) => (it.kind === 'demand' ? (it.ground ? 0 : 1) : it.kind === 'abundance' ? 2 + (it.v.minDims ? -1.5 : 0) - it.target / 1e4 : 5);

/**
 * The next room to cut on level L from a stretch of `rem` m2, with `budget` m2 of the shared budget still to place.
 * Returns a room spec for fillInterval, or null when nothing on this level's list fits (the caller then draws a filler).
 */
export function nextRoom(P, L, rem, budget) {
  const { minRoom } = P;
  if (budget < minRoom * 0.75) return null;
  // this level's list, then what earlier levels left, then (so no floor is left half empty) what is planned for floors not yet cut
  const fitsHere = (it) => it.kind !== 'abundance' || allowed(it.v, L);
  const later = P.levels.filter((l) => l !== L && !l.built).sort((a, b) => Math.abs(a.level - L.level) - Math.abs(b.level - L.level)).flatMap((l) => l.items.filter((it) => it.kind !== 'residents' && fitsHere(it)));
  // a city-model venue already begun elsewhere is finished first (it must be whole)
  const begun = P.spill.filter((it) => it.kind === 'demand' && it.pieces > 0);
  const pool = [...begun, ...L.items, ...P.spill.filter((it) => fitsHere(it) && !begun.includes(it)), ...later];
  // keep enough of the budget to finish what is begun
  const owed = begun.concat(L.items.filter((it) => it.kind === 'demand' && it.pieces > 0)).reduce((s, it) => s + Math.max(0, it.total * 0.87 - it.drawn), 0);
  for (const it of pool) {
    let lo, hi, target;
    if (it.kind === 'demand') {
      const left = it.total - it.drawn;
      if (left < minRoom * 0.6 || it.drawn >= it.total * 0.87) { drop(P, L, it); continue; }
      lo = Math.min(minRoom, left); hi = Math.max(lo, it.total * 1.2 - it.drawn); target = Math.min(left, it.piece * (it.pieces ? 1 : 1.0));
      if (left - target < minRoom) target = left;
    } else if (it.kind === 'abundance') {
      [lo, hi] = range(it.v); lo = Math.max(lo, minRoom); target = it.target;
    } else { lo = it.lo; hi = it.hi; target = it.target; }
    if (lo > rem + 1e-6) continue;
    let area = Math.min(Math.max(target, lo), hi, rem);
    // do not leave a sliver: take the rest of the stretch if the room may be that big, or leave room for one more
    if (rem - area < minRoom) { if (rem <= hi) area = rem; else area = Math.max(lo, rem - minRoom); }
    area = Math.min(area, Math.max(lo, it.kind === 'demand' ? budget : budget - owed));
    if (it.kind !== 'demand' && owed > 0 && budget - owed < lo) continue;
    return { type: it.type, name: it.name, area, maxArea: hi, item: it, access: it.kind === 'residents' ? 'residents' : 'open' };
  }
  // nothing planned fits what is left of this stretch, and the budget is not spent: another venue from the catalogue that
  // fits it, or (last) a room for the residents
  const a = Math.min(rem, budget);
  if (a < minRoom) return null;
  const v = candidates(P).find((w) => !P.used.has(w.id) && allowed(w, L) && !w.minDims && fitCapacity(w, a) != null);
  if (v) { P.used.add(v.id); P.extra = (P.extra || 0) + 1; return { type: venueType(v), name: venueName(v), area: a, maxArea: a * 1.05, item: { kind: 'abundance', v, cap: fitCapacity(v, a), target: a, type: venueType(v), name: venueName(v) }, access: 'open' }; }
  const it = { kind: 'residents', type: 'lounge', name: 'Common room', target: a, lo: minRoom, hi: a * 1.05, padding: true };
  P.padding += a;
  return { type: it.type, name: it.name, area: a, maxArea: a * 1.05, item: it, access: 'residents' };
}
function drop(P, L, it) { for (const l of P.levels) { const i = l.items.indexOf(it); if (i >= 0) l.items.splice(i, 1); } const j = P.spill.indexOf(it); if (j >= 0) P.spill.splice(j, 1); }

/**
 * A room was cut for `spec` on level L with area A and furnishing rectangle dims [W, H]. Fixes the venue and its capacity
 * (or swaps in another venue that the area and the level suit), and returns the final spec fields, or null to make the
 * room a residents' room.
 */
export function placedRoom(P, L, spec, A, dims) {
  const it = spec.item;
  if (!it) return null;
  drop(P, L, it);
  if (it.kind === 'residents') { P.rooms.push({ kind: 'residents', level: L.level, area: A, name: it.name, type: it.type }); return { access: 'residents' }; }
  if (it.kind === 'demand') {
    it.drawn += A; it.pieces++;
    // done once nine tenths of it is drawn (the band is 0.85 to 1.25); otherwise its next room comes first
    if (it.drawn < it.total * 0.87 && it.total - it.drawn >= P.minRoom * 0.6) { L.items.unshift(it); }
    const rec = { kind: 'demand', level: L.level, area: A, it, name: it.name };
    P.rooms.push(rec);
    const nm = it.names ? it.names[(it.pieces - 1) % it.names.length] : it.pieces > 1 || it.total > A * 1.3 ? `${it.name}${it.pieces > 1 ? ` ${it.pieces}` : ''}` : it.name;
    rec.piece = nm;
    return { access: 'open', basis: 'demand', venue: it.service, count: it.count, name: nm, rec };
  }
  // abundance: the planned venue if the area and the room hold it, else the first unused venue that does
  let v = it.v, cap = fitCapacity(v, A);
  if (cap == null || !fitsDims(v, dims) || !allowed(v, L)) {
    P.spill.push(it);
    v = null; cap = null;
    for (const w of candidates(P)) {
      if (P.used.has(w.id) || !allowed(w, L) || !fitsDims(w, dims)) continue;
      const c = fitCapacity(w, A);
      if (c != null) { v = w; cap = c; P.swaps++; break; }
    }
    if (!v) return null;
  }
  P.used.add(v.id);
  const hz = HZ.indexOf(v.hazard) >= 2;
  const rec = { kind: 'abundance', level: L.level, area: A, v, cap, name: venueName(v) };
  P.rooms.push(rec);
  return { access: 'open', basis: 'abundance', venue: v.id, capacity: cap, type: venueType(v), name: venueName(v), compartment: hz || undefined, rec,
    note: `${holdsText(v, cap)}. ${FAMILIES[v.family]}; built because the city can, not for a measured demand${v.source ? '' : ' (size: this project’s estimate)'}` };
}
/** Catalogue venues in the building's seeded order, the families it has least of first (the variety rule: 4 families once there are 6 venues). */
function candidates(P) {
  const fam = new Map();
  for (const r of P.rooms) if (r.kind === 'abundance') fam.set(r.v.family, (fam.get(r.v.family) || 0) + 1);
  for (const id of P.used) { const v = VENUE_BY_ID[id]; if (v) fam.set(v.family, (fam.get(v.family) || 0) + 0.5); }
  // then the building's own half of the catalogue (its "deck", as in the first rounds of the pick), so a venue whose size
  // range fits almost any room (a bath house, a sauna) is not drawn into every building that has a room to fill
  const deck = (v) => hashStr(`${P.seed}|${P.id}|deck|${v.id}`) % 2;
  return VENUES.slice().sort((a, b) => (fam.get(a.family) || 0) - (fam.get(b.family) || 0) || deck(a) - deck(b) || hashStr(`${P.seed}|${a.id}`) - hashStr(`${P.seed}|${b.id}`));
}
// FNV-1a with a final mix (FNV's low bit alone is only the parity of the characters: every building would get the same half)
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; }

/** The name of a shared floor, from what is on it: "Bowling alley and the test kitchen". */
export function floorTitle(rooms, ground = false) {
  const venues = new Map();
  for (const r of rooms) {
    if (r.kind === 'residents') continue;
    const k = r.kind === 'demand' ? r.it.service : r.v.id, e = venues.get(k);
    if (e) { e.area += r.area; if (r.kind === 'demand' && r.it.names) e.name = r.it.service === 'restaurants' ? 'Restaurants' : e.name; continue; }
    venues.set(k, { name: r.kind === 'demand' ? (r.it.service === 'restaurants' ? r.piece : r.it.name) : r.name, area: r.area });
  }
  const list = [...venues.values()].sort((a, b) => b.area - a.area).map((q) => q.name);
  const res = rooms.filter((r) => r.kind === 'residents');
  if (!list.length) return res.length ? (ground ? 'Entrance and residents’ rooms' : 'Residents’ rooms') : ground ? 'Entrance hall' : 'Sky garden';
  // "the test kitchen", but "table tennis" (an activity takes no article)
  const the = (x) => (/(room|rooms|hall|kitchen|lab|shop|studio|theatre|alley|court|courts|cellar|house|library|workshop|arena|gym|salle|shed|yard|booths|nets|range|rink|pool|garden|bowl|dojo|cage|wall|club|grocer|restaurant|canteen|bar|café|bistro|diner|nursery|school|cinema|planetarium|gallery|bindery|bath)$/i.test(x) ? `the ${lc(x)}` : lc(x));
  let t = list.length === 1 ? list[0] : list.length === 2 ? `${list[0]} and ${the(list[1])}` : `${list[0]}, ${the(list[1])} and ${list.length - 2} more`;
  if (res.length && res.reduce((s, r) => s + r.area, 0) > rooms.reduce((s, r) => s + r.area, 0) / 2) t = `Residents’ rooms, ${lc(t)}`;
  return ground ? `Ground floor: ${lc(t)}` : t;
}
/** The venues of a building for the page: [{ name, holds, family, basis, level, area }], by level. */
export function venueList(P) {
  const out = [], seen = new Map();
  for (const r of P.rooms) {
    if (r.kind === 'residents') continue;
    if (r.kind === 'demand') {
      const k = 'd:' + r.it.service;
      if (seen.has(k)) { const e = seen.get(k); e.area += r.area; if (!e.levels.includes(r.level)) e.levels.push(r.level); continue; }
      const b = r.it.b, cw = b.unitWord;
      const e = { name: r.it.name, holds: cw ? `${r.it.count * cw.n} ${cw.unit}` : r.it.count > 1 ? `${r.it.count} standard venues` : `one standard venue (${Math.round(b.standardM2)} m²)`, basis: 'demand', family: 'Neighbourhood venue, from the city model', level: r.level, levels: [r.level], area: r.area, id: r.it.service };
      seen.set(k, e); out.push(e);
    } else {
      out.push({ name: r.name, full: shortName(r.v.name), holds: holdsText(r.v, r.cap), basis: 'abundance', family: FAMILIES[r.v.family], level: r.level, levels: [r.level], area: r.area, id: r.v.id });
    }
  }
  for (const e of out) e.area = Math.round(e.area);
  return out.sort((a, b) => a.level - b.level || b.area - a.area);
}
