// plangen: programmes. (1) What a household needs inside its 418.06 m2: the rooms along the window wall, in order of
// privacy, with target widths for a 7.5 m deep facade band. (2) The building programme (which shared rooms, how big):
// amenityProgramme({ households, residents, mix, seed }) -> [{ type, name, area, note, host }]. It starts from the
// toolkit's demand model (src/homes/programme.js, proposeProgramme: rooms sized from time-use data) and, because that
// model asks for far less than the 185.81 m2 per household the area rule requires, tops the list up from a catalogue
// of rooms by character until the budget is spent.
import { rng } from './poly.js';
import { proposeProgramme, requiredArea, population, useOf, ROOMS as HP_ROOMS } from '../homes/programme.js';

/** rank: 0 the anchor (living), small = social, large = private. w: target width (m) at 7.2 m depth. opt: may be dropped. */
const fr = (id, type, name, w, rank, extra = {}) => ({ id, type, name, w, rank, ...extra, min: Math.min(w, extra.min ?? (extra.main ? 4.2 : type === 'kitchen' ? 3.6 : 3.05)) });

export const HOUSEHOLDS = {
  single: {
    id: 'single', label: 'One person', occupants: 1, accessible: false, baths: 1, children: 0,
    rooms: [
      fr('living', 'living', 'Living room', 7.2, 0), fr('dining', 'dining', 'Dining room', 3.9, 1), fr('kitchen', 'kitchen', 'Kitchen', 4.5, 2),
      fr('studio', 'studio', 'Studio', 6.0, 4, { note: 'Work that needs a big table and north light' }), fr('study', 'study', 'Study', 3.3, 5, { opt: 2 }),
      fr('guest', 'guest', 'Guest room', 3.9, 7, { opt: 1 }), fr('bed1', 'bedroom', 'Bedroom', 5.1, 9, { main: true }),
    ],
  },
  couple: {
    id: 'couple', label: 'Older couple (step-free)', occupants: 2, accessible: true, baths: 1, children: 0,
    rooms: [
      fr('living', 'living', 'Living room', 7.2, 0), fr('dining', 'dining', 'Dining room', 4.2, 1), fr('kitchen', 'kitchen', 'Kitchen', 4.8, 2),
      fr('workshop', 'workshop', 'Workshop', 5.1, 4, { opt: 2, note: 'Bench at sitting height' }), fr('study', 'study', 'Library', 3.9, 5, { note: 'A lifetime of books' }),
      fr('bed2', 'guest', 'Guest room', 4.2, 7, { note: 'A grandchild at half term' }), fr('bed1', 'bedroom', 'Main bedroom', 5.4, 9, { main: true }),
    ],
  },
  family3: {
    id: 'family3', label: 'Family of 3', occupants: 3, accessible: false, baths: 2, children: 1,
    rooms: [
      fr('living', 'living', 'Living room', 7.2, 0), fr('dining', 'dining', 'Dining room', 4.2, 1), fr('kitchen', 'kitchen', 'Kitchen', 4.8, 2),
      fr('play', 'playroom', 'Playroom', 4.2, 3, { note: 'In sight of the kitchen' }), fr('study', 'study', 'Study', 3.3, 5, { opt: 2 }),
      fr('bed2', 'bedroom', 'Child’s room', 3.9, 6), fr('guest', 'guest', 'Guest room', 3.6, 7, { opt: 1 }), fr('bed1', 'bedroom', 'Main bedroom', 5.1, 9, { main: true }),
    ],
  },
  family4: {
    id: 'family4', label: 'Family of 4', occupants: 4, accessible: false, baths: 2, children: 2,
    rooms: [
      fr('living', 'living', 'Living room', 7.2, 0), fr('dining', 'dining', 'Dining room', 4.5, 1), fr('kitchen', 'kitchen', 'Kitchen', 4.8, 2),
      fr('play', 'playroom', 'Playroom', 4.2, 3, { opt: 3, note: 'Loud here, quiet there' }), fr('study', 'study', 'Study', 3.2, 5, { opt: 2 }),
      fr('bed2', 'bedroom', 'Child’s room', 3.9, 6), fr('bed3', 'bedroom', 'Child’s room', 3.9, 6.5), fr('bed1', 'bedroom', 'Main bedroom', 5.1, 9, { main: true }),
    ],
  },
  family6: {
    id: 'family6', label: 'Family of 5 or 6', occupants: 6, accessible: false, baths: 3, children: 3,
    rooms: [
      fr('living', 'living', 'Living room', 7.2, 0), fr('dining', 'dining', 'Dining room', 4.8, 1), fr('kitchen', 'kitchen', 'Kitchen', 5.1, 2),
      fr('play', 'playroom', 'Playroom', 3.9, 3, { opt: 3 }), fr('bed2', 'bedroom', 'Child’s room', 3.6, 6), fr('bed3', 'bedroom', 'Child’s room', 3.6, 6.2),
      fr('bed4', 'bedroom', 'Child’s room', 3.6, 6.4), fr('bed5', 'bedroom', 'Teenager’s room', 3.6, 6.6, { opt: 2 }), fr('bed1', 'bedroom', 'Main bedroom', 4.8, 9, { main: true }),
    ],
  },
};
export const HOUSEHOLD_IDS = Object.keys(HOUSEHOLDS);
/** Extra rooms added when a plot has more window wall than its programme (corner plots usually do). */
export const EXTRAS = [
  fr('snug', 'study', 'Snug', 3.6, 3.5, { opt: 3, note: 'A small room with a door that shuts' }),
  fr('hobby', 'studio', 'Hobby room', 4.2, 4.5, { opt: 3 }),
  fr('guest2', 'guest', 'Guest room', 3.9, 7.5, { opt: 3 }),
  fr('music', 'study', 'Music room', 3.6, 4.8, { opt: 3 }),
];

/** Named household mixes for the gallery and the harness: weights by household id. */
export const MIXES = {
  families: { family4: 0.5, family3: 0.2, family6: 0.2, couple: 0.1 },
  singles: { single: 0.8, couple: 0.2 },
  elders: { couple: 0.75, single: 0.25 },
  mixed: { single: 0.25, couple: 0.2, family3: 0.15, family4: 0.25, family6: 0.15 },
};
export function pickHousehold(mix, r) {
  const w = MIXES[mix] || MIXES.mixed;
  let x = r() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w)) { x -= v; if (x <= 0) return HOUSEHOLDS[k]; }
  return HOUSEHOLDS[Object.keys(w)[0]];
}

// ---------------------------------------------------------------- the building programme (stub)

/** Shared rooms by character. area is a target in m2; `win`: wants a window; `ground`: belongs at street level. */
const A = (type, name, area, o = {}) => ({ type, name, area, ...o });
const CATALOG = {
  families: [
    A('nursery', 'Nursery', 150, { ground: 1, note: 'Opens onto the garden' }), A('playground', 'Indoor play hall', 190, { note: 'Rain or shine' }), A('dininghall', 'Dining hall', 170, { note: 'Friday supper for the whole house', host: 'the cooking rota' }),
    A('sharedkitchen', 'Shared kitchen', 70), A('toylibrary', 'Toy library', 60), A('makerspace', 'Workshop', 120, { host: 'the repair club' }), A('classroom', 'Homework room', 80),
    A('library', 'Library', 110), A('guestsuite', 'Guest suite', 55, { note: 'Grandparents, a week at a time' }), A('gym', 'Gym', 120), A('lounge', 'Lounge', 80), A('cinema', 'Cinema', 70),
    A('guestsuite', 'Guest suite', 55), A('cowork', 'Work room', 90), A('music', 'Music room', 60), A('spa', 'Baths', 110), A('toollibrary', 'Tool library', 50), A('cafe', 'Cafe', 90, { ground: 1 }),
  ],
  singles: [
    A('restaurant', 'Supper club', 180, { note: 'A different cook every night', host: 'whoever signed up' }), A('bar', 'Bar', 90), A('makerspace', 'Makers’ floor', 200, { host: 'the makers' }), A('rehearsal', 'Rehearsal room', 90),
    A('music', 'Music room', 60), A('gym', 'Gym', 140), A('climbing', 'Climbing wall', 110), A('cowork', 'Work room', 150), A('spa', 'Baths', 130), A('sauna', 'Sauna', 40),
    A('cinema', 'Cinema', 80), A('library', 'Quiet room', 90), A('sharedkitchen', 'Shared kitchen', 80), A('lounge', 'Lounge', 90), A('guestsuite', 'Guest suite', 50), A('cafe', 'Cafe', 100, { ground: 1 }),
    A('guestsuite', 'Guest suite', 50), A('toollibrary', 'Tool library', 50),
  ],
  elders: [
    A('dininghall', 'The long table', 190, { note: 'Lunch every day, for anyone', host: 'the lunch club' }), A('cafe', 'Cafe', 90, { ground: 1 }), A('spa', 'Bath house', 180, { note: 'Warm pool, level entry' }),
    A('clinic', 'Clinic', 80, { ground: 1 }), A('library', 'Library', 120), A('makerspace', 'Workshop', 110), A('lounge', 'Lounge', 90), A('guestsuite', 'Guest suite', 60, { note: 'Family, for as long as they like' }),
    A('guestsuite', 'Guest suite', 60), A('gym', 'Movement room', 90), A('hallroom', 'Hall', 130, { note: 'Choir on Tuesdays' }), A('growing', 'Glasshouse', 100), A('cinema', 'Cinema', 60),
    A('classroom', 'Classroom', 70, { note: 'The children upstairs come down to be read to' }), A('care', 'Care suite', 70), A('sharedkitchen', 'Shared kitchen', 60),
  ],
};
CATALOG.mixed = [CATALOG.families[2], CATALOG.singles[2], CATALOG.elders[2], CATALOG.families[0], CATALOG.singles[5], CATALOG.elders[4], CATALOG.families[9], CATALOG.singles[7], CATALOG.families[4],
  CATALOG.elders[7], CATALOG.singles[10], CATALOG.families[7], CATALOG.singles[1], CATALOG.elders[11], CATALOG.families[8], CATALOG.singles[12], CATALOG.elders[1], CATALOG.singles[13]];

/**
 * The shared rooms a building of `households` gets: 185.81 m2 each, as a list of rooms that adds up to the budget.
 * The list repeats its catalogue (with a number) when the building is large. Deterministic from the seed.
 */
const COHORT = { families: 'family', singles: 'young', elders: 'elder', mixed: 'all' };
/** The demand-led part of the programme, from the toolkit's model: [{ type, name, area, demand: true }], or [] if it cannot say. */
export function demandProgramme({ households, residents, mix }) {
  try {
    const p = proposeProgramme({ households, residents: residents || Math.round(households * 2.4), cohort: COHORT[mix] || 'all' });
    return { rows: p.kept.filter((r) => HP_ROOMS[r.use] && (HP_ROOMS[r.use].types || []).length).map((r) => ({ type: HP_ROOMS[r.use].types[0], name: r.label || HP_ROOMS[r.use].label, area: r.required, demand: true, use: r.use })), need: p.need, budget: p.budget, fit: p.fit };
  } catch (e) { return { rows: [], need: 0, budget: 0, fit: 'unknown', error: e.message }; }
}

/**
 * The shared rooms a building of `households` gets: 185.81 m2 each, as a list of rooms that adds up to the budget.
 * First the rooms the demand model keeps (each at up to three times the area it asks for, never under 30 m2, since a
 * band room is a whole bay deep), then the catalogue for the mix, repeated with a number when the building is large.
 */
export function amenityProgramme({ households, residents = null, mix = 'mixed', seed = 1, perHousehold = 185.81 }) {
  const r = rng(seed ^ 0x51ed);
  const cat = (CATALOG[mix] || CATALOG.mixed).slice();
  const budget = households * perHousehold;
  const out = [];
  let sum = 0, round = 0;
  const dm = demandProgramme({ households, residents, mix });
  const tot = dm.rows.reduce((s, q) => s + q.area, 0);
  const k = tot > 0 ? Math.min(3, (budget * 0.6) / tot) : 1;
  for (const q of dm.rows) {
    const area = Math.max(30, Math.min(q.area * k, 260));
    if (sum + area > budget * 0.7) break;
    const c0 = cat.find((x) => x.type === q.type);
    out.push({ ...(c0 || {}), type: q.type, name: c0 ? c0.name : q.name, area, demand: true, ...(c0 && c0.ground ? { ground: 1 } : {}) });
    sum += area;
  }
  const have = new Set(out.map((q) => q.type));
  while (sum < budget - 1) {
    const order = cat.map((x, i) => [i === 0 || i === 1 ? -1 + i * 0.1 : r(), x]).sort((p, q) => p[0] - q[0]).map((q) => q[1]);
    for (const a of order) {
      if (sum >= budget - 1) break;
      if (round === 0 && have.has(a.type) && a.type !== 'guestsuite') continue; // the demand model already gave it
      const area = Math.min(a.area * (0.9 + 0.25 * r()), budget - sum);
      if (area < 24) { if (out.length) out[out.length - 1].area += area; sum += area; continue; } // too small to be a room: fold into the last
      out.push({ ...a, area, name: round ? `${a.name} ${round + 1}` : a.name });
      sum += area;
    }
    round++;
  }
  return out;
}

// ---------------------------------------------------------------- two tiers (HOMES_SPEC, "Two kinds of shared space")

/** Residents' rooms: what the toolkit's demand model keeps for the people who live here, at the high scenario, no bigger. */
export function residentsProgramme({ households, residents, mix }) {
  try {
    const p = proposeProgramme({ households, residents: residents || Math.round(households * 2.4), cohort: COHORT[mix] || 'all' }, { scenario: 'high' });
    return p.kept.filter((r) => HP_ROOMS[r.use] && (HP_ROOMS[r.use].types || []).length).map((r) => ({ type: HP_ROOMS[r.use].types[0], use: r.use, name: HP_ROOMS[r.use].label.split(/[,(]/)[0].trim(), area: r.required, access: 'residents' }));
  } catch { return []; }
}
/** Open rooms: the neighbourhood's venues this building keeps. Types whose required size grows with the people served. */
const OPEN_CAT = [
  ['restaurant', 'Restaurant', 190, 'A different cook every night'], ['library', 'Library', 180, null], ['makerspace', 'Workshops', 200, 'Open benches; bring the thing that broke'], ['gym', 'Gym', 170, null],
  ['cafe', 'Cafe', 110, null], ['growing', 'Glasshouse', 220, 'Food under glass'], ['clinic', 'Clinic', 120, null], ['sharedkitchen', 'Teaching kitchen', 150, null], ['cowork', 'Work hall', 200, null],
  ['hallroom', 'Hall', 200, 'Choir on Tuesdays'], ['bar', 'Bar', 100, null], ['music', 'Music rooms', 110, null], ['lounge', 'Common room', 180, 'Anyone may sit down'],
];
export function openProgramme({ budget, seed = 1 }) {
  // rooms at their natural sizes, a different order in every building (so neighbours offer different rooms);
  // the list goes round again, numbered, when the budget is larger than one of each
  const r = rng(seed ^ 0x0be7);
  const cat = OPEN_CAT.filter(([t]) => t !== 'bar' && t !== 'lounge');
  const start = Math.floor(r() * cat.length);
  const out = [];
  let sum = 0;
  for (let round = 0; round < 30 && sum < budget + 400; round++) for (let i = 0; i < cat.length && sum < budget + 400; i++) {
    const [type, name, area, note] = cat[(start + i) % cat.length];
    const a = area * (0.85 + 0.3 * r());
    out.push({ type, name: round ? `${name} ${round + 1}` : name, area: a, access: 'open', ...(note && !round ? { note } : {}) });
    sum += a;
  }
  return out;
}
/** The catchment (people from outside, besides the residents) for which the demand model asks for about `area` m2 of this room. */
export function catchmentFor(type, area, residents = 0) {
  const use = useOf({ type, name: '' });
  if (!use) return { use: null, catchment: 3000 };
  const need = (c) => { try { return requiredArea(use, population(residents + c, 'all'), { scenario: 'central' }).required; } catch { return 0; } };
  let lo = 0, hi = 60000;
  if (need(hi) < area) return { use, catchment: hi };
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (need(m) < area) lo = m; else hi = m; }
  return { use, catchment: Math.max(50, Math.round(hi / 50) * 50) };
}
