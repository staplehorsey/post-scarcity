// Demand, capacity and movement standards for the megacity: how often people go to each kind of
// place, how many a venue can hold, how far it should be, and how people travel between them.
// Write-up: docs/research/services-mobility.md.  Functions: src/services.js.
// Check: node tests/services.test.mjs (recomputes every per100k below and the headline flows).
//
// Conventions
//   perCapitaVisits   today's visits (or use-days) per US resident per year; `kind` says whether it
//                     is a published total divided by 341.8 M ('fact') or a judgement ('assumption').
//   multiplier        post-scarcity demand / today's demand: low, central, high, with reasoning.
//   hierarchy[]       venue sizes from local to regional. share = part of the type's visits a level
//                     takes; capPerDay = comfortable visitors per open day (crush = x crushFactor);
//                     util = share of comfortable capacity used on an average open day when sizing;
//                     coverage:true means a venue must also exist inside every catchment.
//   per100k           venues per 100,000 residents at central demand, at the reference density
//                     (341.8 M people on REF.cityLandKm2).  count = max(demand, coverage):
//                       demand   = v x multiplier x share x 100,000 / (capPerDay x openDays x util)
//                       coverage = 1.209 x (100,000 / density) / (pi x r^2), r from the catchment
//                     Literal numbers (PER100K, bottom of the file); the test recomputes them.
//   src               ids in SOURCES; 'attr:<id>' = ATTRACTION_SOURCES, 'breck:<id>' = BRECK.sources.
// All pages were opened on 2026-12-04.  Figures marked 'assumption' are not from a source.
import { US } from '../presets.js';
import { BRECK } from './breckenridge.js';

const P = US.population;                       // 341.8 million
const per = (total) => total / P;              // national total -> per person

// ---- the reference city (README "The numbers", default scenario) ----------------------------
// 137.1 M households x 6,500 sq ft x 1.21 / (30 floors x 25,000 sq ft) = 1,437,720 towers
// x 9,290.3 m2 = 13,357 km2; + 557.7 km2 recreation; / (1 - 0.14) = 16,180 km2.
export const REF = {
  population: P,
  households: US.households,
  towerLandKm2: 13357,
  recreationKm2Now: 557.7,          // src/data/attractions.js: sum of simCount x footprintHa
  parkShare: 0.14,
  cityLandKm2: 16180,
  densityPerKm2: P / 16180,         // 21,125 people per km2 of city land (New York City: 11,314)
  hexCover: 1.209,                  // discs needed to cover a plane / (area / disc area) = 2 pi / (3 sqrt 3)
};

// ---- catchments: travel time -> straight-line radius -----------------------------------------
// radius = (minutes - accessMin) / 60 x speed / detour
export const CATCHMENT_MODES = {
  walk: { speedKmh: 4.5, accessMin: 0, detour: 1.3, src: 'nyc-ped-los', kind: 'fact',
    note: 'HCM walkway speeds at LOS B-D are 3.75-4.25 ft/s = 1.14-1.30 m/s; 1.25 m/s = 4.5 km/h. Detour 1.3 as in CONFIG.parks.walkDetour.' },
  bike: { speedKmh: 15, accessMin: 0, detour: 1.3, src: 'fhwa-bike', kind: 'assumption',
    note: 'Mean cycling speed on paths is 18 km/h (Botma, in FHWA-RD-98-108); 15 km/h door to door with junctions and parking is a judgement.' },
  transit: { speedKmh: 30, accessMin: 10, detour: 1.25, src: 'wp-nyc-subway', kind: 'assumption',
    note: 'Local metro at about 30 km/h in service (New York subway averages 28 km/h); 10 minutes to walk to the platform, wait and walk out.' },
  regional: { speedKmh: 90, accessMin: 15, detour: 1.27, src: 'wp-tsukuba', kind: 'assumption',
    note: 'Express rail at about 90 km/h between stops 5 km apart (Tsukuba Express: 58.3 km in 45 min = 78 km/h with a 130 km/h top speed); grid detour 4/pi.' },
};
export const catchmentRadiusKm = (minutes, mode) => {
  const m = CATCHMENT_MODES[mode];
  return Math.max(0, (minutes - m.accessMin) / 60) * m.speedKmh / m.detour;
};

// ---- helpers ----------------------------------------------------------------------------------
const L = (level, name, share, areaHa, landHa, capPerDay, openDays, util, catchmentMin, mode, coverage = false, note) =>
  ({ level, name, share, areaHa, landHa, capPerDay, openDays, util, catchmentMin, mode, coverage, per100k: null, ...(note ? { note } : {}) });
const ski = BRECK.underground;
const skiPerDay = BRECK.stats.skierVisits.value / ski.assumptions.realSeasonDays.value;   // 8,004 skiers on a real average day

// ---- the catalog --------------------------------------------------------------------------------
// landHa: city land the venue claims.  0 = inside a building's ground floor or podium, inside a
// park (playgrounds, bandstands), below ground, or beyond the city edge.
export const SERVICES = [
  // ======================= the 14 grand-recreation types =======================================
  {
    id: 'safari', attractionId: 'safari', name: 'Zoos and safari parks', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(209e6) * 0.75, kind: 'fact', src: ['attr:aza-stats'],
    visitsNote: 'AZA members report 209 M visits a year (a few members are abroad); three quarters assigned to zoos, a quarter to aquariums (the split is a judgement).',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['dcms-free'],
      why: 'Free entry alone raised visits to the UK national museums that used to charge by about 150% in ten years (2.5x). Free time adds more; animal welfare limits crowding, so 2.5x is kept as central.' },
    capacity: { peakDayFactor: 2.0, crushFactor: 1.6, kind: 'assumption', src: ['attr:wp-safari-park'],
      note: 'San Diego Zoo Safari Park: 1.6 M visits a year on 728 ha = 4,400 a day; a design day of 12,000 is 2.7x its average.' },
    hierarchy: [
      L('district', 'City farm and small zoo', 0.35, 6, 6, 2500, 365, 0.55, 15, 'bike'),
      L('city', 'Zoological garden', 0.40, 45, 45, 8000, 365, 0.6, 30, 'transit', true),
      L('regional', 'Open-range safari park', 0.25, 728, 728, 12000, 365, 0.6, 60, 'regional'),
    ],
  },
  {
    id: 'theme-park', attractionId: 'theme-park', name: 'Theme parks', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(300e6), kind: 'fact', src: ['attr:iaapa-2024', 'attr:wp-magic-kingdom'],
    visitsNote: 'IAAPA forecast of about 300 M visits to North American parks in 2024 (includes Canada, so slightly high for the US).',
    multiplier: { low: 1.5, central: 3, high: 5, kind: 'assumption', src: ['dcms-free'],
      why: 'A gate ticket is the largest price removed anywhere in this catalog, and the park is a train ride away instead of a holiday. Free museums gave 2.5x; 3x is a judgement on top of that, held down by ride throughput.' },
    capacity: { peakDayFactor: 1.8, crushFactor: 1.5, kind: 'fact', src: ['attr:wp-magic-kingdom'],
      note: 'Magic Kingdom: 17.836 M visits a year on 43 ha = 48,900 on an average day. One gate is sized at 60,000 comfortable.' },
    hierarchy: [
      L('district', 'Pleasure garden with rides', 0.30, 8, 8, 9000, 365, 0.6, 15, 'bike'),
      L('city', 'Single-gate theme park', 0.35, 60, 60, 60000, 365, 0.7, 30, 'transit'),
      L('regional', 'Theme resort (four gates in a wooded buffer)', 0.35, 1200, 1200, 240000, 365, 0.7, 60, 'regional'),
    ],
  },
  {
    id: 'glasshouse', attractionId: 'glasshouse', name: 'Gardens under glass', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(134586870), kind: 'fact', src: ['attr:apga-impact', 'attr:wp-kew', 'attr:wp-gardens-bay'],
    visitsNote: 'American Public Gardens Association members: 134.6 M visits a year.',
    multiplier: { low: 2, central: 3, high: 5, kind: 'assumption', src: ['dcms-free', 'atus'],
      why: 'Free entry (2.5x in the UK museum case) plus a warm green room within a short ride in winter. People aged 75 and over have 7.4 h of leisure a day against 3.9 h at 35-44, and gardens are a classic use of it.' },
    capacity: { peakDayFactor: 2.0, crushFactor: 1.6, kind: 'fact', src: ['attr:wp-kew', 'attr:wp-gardens-bay'],
      note: 'Kew: 2.25 M a year on 132 ha = 6,200 a day. Gardens by the Bay: 6.4 M on 105 ha = 17,500 a day. A Kew-scale garden is sized at 15,000 comfortable.' },
    hierarchy: [
      L('district', 'District conservatory (about 0.5 ha under glass in a 2 ha garden)', 0.45, 2, 2, 1500, 365, 0.6, 15, 'bike', true),
      L('regional', 'Kew-scale botanical garden with climate houses', 0.55, 130, 130, 15000, 365, 0.6, 30, 'transit', true),
    ],
  },
  {
    id: 'marine-lagoon', attractionId: 'marine-lagoon', name: 'Aquariums and marine lagoons', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(209e6) * 0.25, kind: 'assumption', src: ['attr:aza-stats', 'attr:wp-georgia-aquarium'],
    visitsNote: 'No aquarium-only total was found. A quarter of the 209 M AZA visits is assigned here (65 of 229 AZA facilities are aquariums).',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['dcms-free'], why: 'Same reasoning as zoos: the free-entry effect, 2.5x.' },
    capacity: { peakDayFactor: 2.0, crushFactor: 1.5, kind: 'fact', src: ['attr:wp-georgia-aquarium'],
      note: 'Georgia Aquarium: 2.9 M a year in 5.1 ha of halls = 7,900 a day. Four such halls plus a swimming lagoon: 20,000 comfortable.' },
    hierarchy: [
      L('district', 'Aquarium hall', 0.4, 1, 0, 2500, 365, 0.6, 30, 'transit', true),
      L('regional', 'Aquarium and marine lagoon', 0.6, 120, 120, 20000, 365, 0.6, 60, 'regional'),
    ],
  },
  {
    id: 'surf-lagoon', attractionId: 'surf-lagoon', name: 'Surf lagoons and city beaches', group: 'attraction', purpose: 'social',
    perCapitaVisits: 0.25, kind: 'assumption', src: ['attr:hn-waterparks', 'attr:tropical-islands'],
    visitsNote: 'No national waterpark attendance was found in a page that could be opened; 0.25 visits per person (about 85 M) is a placeholder.',
    multiplier: { low: 2, central: 4, high: 8, kind: 'assumption', src: ['atus'],
      why: 'A free beach ten minutes away is used like a park, not like a ticketed waterpark. Judgement; the range is wide on purpose.' },
    capacity: { peakDayFactor: 2.5, crushFactor: 1.6, kind: 'assumption', src: ['attr:tropical-islands'],
      note: 'Tropical Islands: 1.2 M a year in a 6.6 ha hall = 3,300 a day.' },
    hierarchy: [
      L('district', 'Lido and urban beach', 0.5, 1, 1, 1500, 365, 0.5, 15, 'bike', true),
      L('regional', 'Surf lagoon and beach', 0.5, 50, 50, 10000, 365, 0.5, 30, 'transit', true),
    ],
  },
  {
    id: 'rewilded-reserve', attractionId: 'rewilded-reserve', name: 'Wild land', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(323014305 + 67.03e6), kind: 'fact', src: ['nps-2025', 'attr:fws-refuges'],
    visitsNote: 'National Park Service recreation visits in 2025 (323.0 M) plus national wildlife refuges (67.0 M).',
    multiplier: { low: 1, central: 1.5, high: 2.5, kind: 'assumption', src: ['atus'],
      why: 'Already free or cheap; the limit today is time and distance. With the whole population in one city the emptied country starts at the city edge.' },
    capacity: { peakDayFactor: 2.5, crushFactor: 2, kind: 'assumption', src: ['nps-2025', 'attr:wp-rocky-arsenal'],
      note: 'Great Smoky Mountains NP takes 11.5 M visits a year (31,600 a day) through a handful of gateways; Rocky Mountain Arsenal NWR 950,000 on 6,470 ha.' },
    hierarchy: [
      L('city', 'Rewilded reserve inside the city', 0.03, 3200, 3200, 8000, 365, 0.5, 30, 'transit'),
      L('edge', 'Edge gateway: a rail station and trailhead village on the city boundary', 0.97, 20, 0, 20000, 365, 0.5, 60, 'regional', false,
        'The wild land itself is outside the city and is not counted as city land.'),
    ],
  },
  {
    id: 'stadium-grounds', attractionId: 'stadium-grounds', name: 'Stadiums, arenas and festival grounds', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(18911116 + 71348366 + 22538518 + 23014158 + 12151608), kind: 'fact', src: ['wp-sports-attendance'],
    visitsNote: 'Season attendance of the NFL (2023), MLB (2024), NBA (2023-24), NHL (2024-25) and MLS (2024): 147.96 M. College sport and concerts are not included, so this is a floor.',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['dcms-free'],
      why: 'Tickets are the binding price today and most big-league games sell out, so demand is capped by seats. 2.5x follows the free-entry case; more leagues and levels of play are assumed to fill the dates.' },
    capacity: { peakDayFactor: 1.0, crushFactor: 1.0, kind: 'assumption', src: ['wp-sports-attendance', 'attr:wp-sofi'],
      note: 'capPerDay is seats and openDays is event days a year; util is the share of seats filled. Average crowds today: NFL 69,526, MLB 29,361, MLS 23,279, NBA 18,324, NHL 17,568.' },
    hierarchy: [
      L('district', 'Arena or ground, 18,000 seats', 0.45, 6, 6, 18000, 120, 0.8, 30, 'transit', true),
      L('city', 'Stadium, 60,000 seats', 0.35, 40, 40, 60000, 80, 0.8, 30, 'transit'),
      L('regional', 'Grand stadium (100,000 seats) and festival grounds', 0.20, 300, 300, 100000, 60, 0.8, 60, 'regional'),
    ],
  },
  {
    id: 'dark-sky', attractionId: 'dark-sky', name: 'Observatories and dark-sky parks', group: 'attraction', purpose: 'social',
    perCapitaVisits: 0.05, kind: 'assumption', src: ['attr:griffith-about', 'attr:wp-cherry-springs'],
    visitsNote: 'No national total found. Griffith Observatory alone takes 1.6 M a year; 0.05 per person (17 M) is a placeholder.',
    multiplier: { low: 2, central: 4, high: 8, kind: 'assumption', src: [], why: 'A dark sky within an hour of home does not exist for most people today. Judgement.' },
    capacity: { peakDayFactor: 3, crushFactor: 1.5, kind: 'assumption', src: ['attr:griffith-about'], note: 'Griffith: 4,400 a day. Dark-sky nights are counted as 200 clear nights a year.' },
    hierarchy: [
      L('district', 'Planetarium and roof observatory', 0.6, 0.5, 0, 1500, 365, 0.4, 30, 'transit', true),
      L('city', 'Dark-sky park inside the city', 0.05, 1200, 1200, 5000, 200, 0.4, 60, 'regional'),
      L('edge', 'Observatory at an edge gateway', 0.35, 5, 0, 3000, 200, 0.4, 60, 'regional', false, 'Uses the dark country beyond the edge; no city land.'),
    ],
  },
  {
    id: 'canyon-park', attractionId: 'canyon-park', name: 'Climbing halls and canyon parks', group: 'attraction', purpose: 'social',
    perCapitaVisits: 0.12, kind: 'assumption', src: ['attr:cbj-gyms', 'oia-2025'],
    visitsNote: 'No visit total found for the nearly 700 US climbing gyms; 0.12 per person (41 M, about 160 a day per gym) is a placeholder.',
    multiplier: { low: 2, central: 4, high: 6, kind: 'assumption', src: ['oia-2025'],
      why: 'Outdoor participants already average 65 outings a year where access exists; climbing is limited by walls and by rock being far away. Judgement.' },
    capacity: { peakDayFactor: 1.8, crushFactor: 1.5, kind: 'assumption', src: ['attr:wp-usnwc'], note: 'No published capacity found.' },
    hierarchy: [
      L('neighbourhood', 'Climbing hall', 0.75, 0.2, 0, 500, 365, 0.6, 15, 'bike', true),
      L('regional', 'Canyon and whitewater park', 0.25, 500, 500, 6000, 365, 0.5, 60, 'regional'),
    ],
  },
  {
    id: 'underground-ski', attractionId: 'underground-ski', name: 'Underground ski resorts', group: 'attraction', purpose: 'social',
    perCapitaVisits: per(ski.assumptions.usSkierVisits.value), kind: 'fact', src: ['breck:nsaa', 'breck:usfs', 'breck:snowbrains'],
    visitsNote: 'NSAA: 61.5 M US skier visits in 2024-25, 0.18 per person.',
    multiplier: { low: 10, central: 10, high: 20, kind: 'assumption', src: ['ski-countries', 'wp-austria'],
      why: 'The user\'s rule: at least 10x today. It matches a country where slopes are near: Austria logs 51.9 M skier visits, about a third domestic, with 9.2 M people = about 1.9 a head, 10.4x the US rate. Switzerland (26.3 M visits, foreign share not given) suggests the high case.' },
    capacity: { peakDayFactor: 2.0, crushFactor: 1.0, kind: 'fact', src: ['breck:usfs'],
      note: 'One underground Breckenridge: comfortable carrying capacity 16,170 skiers; sized at the real average day (1,600,750 visits / 200 days = 8,004), open 365 days = 2.92 M a year.' },
    hierarchy: [
      L('regional', 'Underground Breckenridge', 1, 40, 40, ski.assumptions.cccSkiers.value, 365, skiPerDay / ski.assumptions.cccSkiers.value, 60, 'regional', false,
        'areaHa is the surface portal and base village; the 18.2 km2 hall is below ground.'),
    ],
  },
  {
    id: 'thermal-baths', attractionId: 'thermal-baths', name: 'Hot-spring baths', group: 'attraction', purpose: 'social',
    perCapitaVisits: 125414300 / 124e6, kind: 'assumption', src: ['japan-onsen', 'attr:wp-therme-erding'],
    visitsNote: 'No US figure exists. Anchor: Japan, where baths are everywhere, logged 125.4 M overnight hot-spring stays in FY2024 for about 124 M residents (population not from an opened source) = 1.0 a head, before day bathing at its 7,721 public hot-spring baths.',
    multiplier: { low: 1, central: 2, high: 4, kind: 'assumption', src: ['japan-onsen'], why: 'Applied to the Japanese rate, not the US one: central adds one day visit per overnight stay.' },
    capacity: { peakDayFactor: 1.8, crushFactor: 1.5, kind: 'fact', src: ['attr:wp-therme-erding'], note: 'Therme Erding: 1.85 M a year on 43 ha = 5,070 a day.' },
    hierarchy: [
      L('neighbourhood', 'Bath house', 0.5, 0.05, 0, 250, 365, 0.6, 15, 'walk', true),
      L('district', 'Thermal bath with gardens', 0.3, 2, 2, 1500, 365, 0.6, 15, 'bike', true),
      L('regional', 'Hot-spring resort (Therme Erding scale)', 0.2, 45, 45, 8000, 365, 0.63, 30, 'transit', true),
    ],
  },
  {
    id: 'quarry-amphitheater', attractionId: 'quarry-amphitheater', name: 'Open-air stages', group: 'attraction', purpose: 'social',
    perCapitaVisits: 0.25, kind: 'assumption', src: ['nea-sppa', 'attr:cbs-red-rocks-2025', 'nrpa-apr'],
    visitsNote: '18.7% of US adults went to an outdoor performing-arts festival in 2022 (NEA). How often is not published; 0.25 attendances per resident is a judgement.',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['dcms-free'], why: 'Free-entry effect.' },
    capacity: { peakDayFactor: 1.0, crushFactor: 1.0, kind: 'fact', src: ['attr:cbs-red-rocks-2025'],
      note: 'Red Rocks: 9,525 seats, 204 concerts and 1.75 M people in 2025. capPerDay is seats, openDays is events. US park agencies have one amphitheater per 68,658 residents.' },
    hierarchy: [
      L('neighbourhood', 'Park stage, 1,500 seats', 0.45, 1, 0, 1500, 50, 0.7, 15, 'walk'),
      L('regional', 'Quarry amphitheater, 9,500 seats', 0.55, 60, 60, 9500, 150, 0.85, 30, 'transit'),
    ],
  },
  {
    id: 'sculpture-park', attractionId: 'sculpture-park', name: 'Sculpture parks', group: 'attraction', purpose: 'social',
    perCapitaVisits: 0.05, kind: 'assumption', src: ['attr:tan-storm-king', 'nea-sppa'],
    visitsNote: 'No national total. Storm King: 222,000 a year. 17.7% of adults visited an art museum or gallery in 2022. 0.05 per person is a placeholder.',
    multiplier: { low: 2, central: 3, high: 5, kind: 'assumption', src: ['dcms-free'], why: 'Free-entry effect plus nearness.' },
    capacity: { peakDayFactor: 2.5, crushFactor: 2, kind: 'assumption', src: ['attr:tan-storm-king'], note: 'Storm King: about 1,000 a day in season on 202 ha.' },
    hierarchy: [
      L('district', 'Art garden', 0.5, 5, 5, 1000, 365, 0.4, 30, 'transit', true),
      L('regional', 'Sculpture park (Storm King scale)', 0.5, 200, 200, 3000, 365, 0.4, 60, 'regional'),
    ],
  },
  {
    id: 'greenway-loop', attractionId: 'greenway-loop', name: 'Greenways', group: 'attraction', purpose: 'social',
    perCapitaVisits: (63.4e6 * 18.4 + 54e6 * 42.4 + 53e6 * 54.8) / P * 0.4, kind: 'assumption', src: ['oia-2025', 'attr:wp-high-line'],
    visitsNote: 'Outdoor Industry Association 2025 report (2024 data): hiking 63.4 M people x 18.4 outings, cycling 54 M x 42.4, running 53 M x 54.8 = 6.36 billion outings, 18.6 per resident. 40% are assumed to use a greenway (judgement); the rest use streets and parks.',
    multiplier: { low: 1, central: 1.5, high: 2, kind: 'assumption', src: ['atus', 'oia-2025'], why: 'Already free. More time and a path at the door; total outdoor outings today are 11.84 billion, 35 per resident.' },
    capacity: { peakDayFactor: 2.0, crushFactor: 2.5, kind: 'assumption', src: ['attr:wp-high-line'],
      note: 'Comfortable 1,800 users per km per day (150 on each km at once, an hour each, 12 hours). The High Line carries 8 M a year on 2.33 km = 9,400 per km per day, which is crowded.' },
    hierarchy: [
      L('district', 'District greenway, per km (30 m wide)', 0.6, 3, 0, 1200, 365, 0.6, 5, 'walk', false, 'Counted in km. The land is the linear share of the park budget (10% of park land).'),
      L('regional', 'Greenway loop, 60 km x 100 m', 0.4, 600, 600, 108000, 365, 0.6, 15, 'bike'),
    ],
  },

  // ======================= everyday services ====================================================
  {
    id: 'parks', name: 'Parks', group: 'everyday', purpose: 'social', sizing: 'land',
    perCapitaVisits: 16, kind: 'fact', src: ['nrpa-engagement', 'nrpa-apr'],
    visitsNote: 'NRPA 2025 survey: US residents visited local parks and recreation facilities 16 times in the past year on average (median 6).',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['atus'],
      why: 'Leisure time roughly doubles without paid work (7.4 h a day at 75+ against 3.9 h at 35-44) and green is 200 m from the door instead of a drive away.' },
    capacity: { peakDayFactor: 2.5, crushFactor: 4, comfortPerHaDay: 500, kind: 'assumption', src: ['nrpa-apr'],
      note: 'Comfortable: 50 people per hectare at once (200 m2 each), an hour each, 10 useful hours = 500 per ha per day. Crush: 200 per hectare at once. Park land is the engine\'s 14% share, split by the Madrid size classes; it is 66 ha per 100,000 people against a US agency median of 405 (10.0 acres per 1,000).' },
    // sizing 'land': counts follow the park budget, share = share of park area (Madrid classes, 90% non-linear)
    hierarchy: [
      L('pocket', 'Pocket garden', 0.065, 0.16, 0, 80, 365, 1, 5, 'walk', false),
      L('neighbourhood', 'Neighbourhood park', 0.221, 1.6, 0, 800, 365, 1, 5, 'walk', false),
      L('district', 'District park', 0.205, 18.5, 0, 9250, 365, 1, 15, 'walk', false),
      L('urban', 'Large urban park', 0.131, 84, 0, 42000, 365, 1, 15, 'bike', false),
      L('metropolitan', 'Forest park', 0.378, 1096, 0, 548000, 365, 1, 30, 'transit', false),
    ],
  },
  {
    id: 'playgrounds', name: 'Playgrounds', group: 'everyday', purpose: 'social',
    perCapitaVisits: 8, kind: 'assumption', src: ['nrpa-apr', 'wp-us-demographics'],
    visitsNote: 'Judgement: children under 15 are 18.2% of residents; about 40 playground visits a year each, with a carer every other time.',
    multiplier: { low: 1, central: 1.5, high: 2.5, kind: 'assumption', src: [], why: 'No private yards in a tower city; carers have time.' },
    capacity: { peakDayFactor: 2, crushFactor: 2, kind: 'fact', src: ['nrpa-apr'], note: 'US park agencies: one playground per 3,710 residents (27 per 100,000).' },
    hierarchy: [L('neighbourhood', 'Playground', 1, 0.1, 0, 150, 365, 0.5, 5, 'walk', true, 'Inside parks and courts; no extra land.')],
  },
  {
    id: 'sports', name: 'Sports fields and courts', group: 'everyday', purpose: 'social',
    perCapitaVisits: 12, kind: 'assumption', src: ['nrpa-apr'],
    visitsNote: 'Judgement: about one session a month per resident on a public pitch or court. Supply today (NRPA medians): a rectangular field per 6,839 residents, a diamond per 5,257, a basketball court per 8,634, a tennis court per 7,278, a pickleball court per 10,657.',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['atus'], why: 'Time, and no fees.' },
    capacity: { peakDayFactor: 1.8, crushFactor: 1.3, kind: 'assumption', src: ['nrpa-apr'],
      note: 'A lit field: 30 players x 8 sessions = 240 a day; a court: 8 x 10 = 80. Fields at today\'s US rate would take 27 ha per 100,000, 40% of all park land, so they are sized by use (lit, all-weather) and half are put on roofs and podiums.' },
    hierarchy: [
      L('neighbourhood', 'Court (ball court, tennis, pickleball)', 0.4, 0.06, 0, 80, 365, 0.6, 5, 'walk', true, 'On roofs, podiums and in parks.'),
      L('district', 'Full-size field', 0.6, 0.8, 0.4, 240, 365, 0.7, 15, 'walk', true, 'Half on roofs or inside parks.'),
    ],
  },
  {
    id: 'pools', name: 'Swimming pools', group: 'everyday', purpose: 'social',
    perCapitaVisits: 3, kind: 'assumption', src: ['nrpa-apr'],
    visitsNote: 'No national count of public-pool visits was found in a page that could be opened. Supply today: one outdoor pool per 48,461 residents and one aquatics centre per 56,850.',
    multiplier: { low: 2, central: 4, high: 6, kind: 'assumption', src: [], why: 'Year-round indoor pools a walk away, free; private backyard pools no longer exist.' },
    capacity: { peakDayFactor: 2, crushFactor: 1.5, kind: 'assumption', src: [], note: 'A 25 m, 8-lane hall: about 100 in the water, 12 sessions = 1,200 a day.' },
    hierarchy: [
      L('neighbourhood', '25 m pool hall', 0.8, 0.25, 0, 1200, 360, 0.6, 15, 'walk', true),
      L('district', 'Aquatics centre (50 m and leisure pools)', 0.2, 1.5, 1.5, 4000, 360, 0.6, 15, 'bike', true),
    ],
  },
  {
    id: 'libraries', name: 'Libraries', group: 'everyday', purpose: 'learning',
    perCapitaVisits: 1.35e9 / 311e6, kind: 'fact', src: ['imls-pls', 'imls-fy23'],
    visitsNote: 'IMLS: over 1.35 billion visits in FY2016 for nearly 311 M people served = 4.3 a head, through about 17,000 outlets (5.5 per 100,000). The FY2023 median library reported 2.8 visits per person.',
    multiplier: { low: 1, central: 1.5, high: 2.5, kind: 'assumption', src: ['atus'], why: 'Already free, so only time and nearness act; screens pull the other way.' },
    capacity: { peakDayFactor: 1.5, crushFactor: 1.5, kind: 'assumption', src: ['imls-pls'], note: 'Today an outlet sees 1.35 billion / 17,000 / 300 days = about 265 visits a day.' },
    hierarchy: [
      L('neighbourhood', 'Branch library', 0.6, 0.15, 0, 800, 350, 0.6, 15, 'walk', true),
      L('district', 'District library', 0.3, 0.6, 0, 4000, 350, 0.6, 15, 'bike', true),
      L('city', 'Central library', 0.1, 2, 2, 12000, 350, 0.6, 30, 'transit', true),
    ],
  },
  {
    id: 'primary-schools', name: 'Primary schools (K-8)', group: 'everyday', purpose: 'learning',
    perCapitaVisits: per(32.5e6 + 3.3e6) * 180, kind: 'fact', src: ['nces-fast'],
    visitsNote: 'NCES: 32.5 M public (fall 2022) and 3.3 M private (fall 2021) pupils in kindergarten to grade 8 = 10,474 per 100,000 residents, x 180 school days (the usual US school year; not from the page).',
    multiplier: { low: 1, central: 1, high: 1.1, kind: 'assumption', src: [], why: 'Set by the number of children, not by price or time.' },
    capacity: { peakDayFactor: 1, crushFactor: 1.15, kind: 'assumption', src: ['nces-fast'], note: 'capPerDay is pupils; 450 keeps every home within a five-minute walk of a school.' },
    hierarchy: [L('neighbourhood', 'Primary school, 450 pupils', 1, 0.6, 0.3, 450, 180, 1, 5, 'walk', true, 'Lower floors of a tower block plus a 0.3 ha yard.')],
  },
  {
    id: 'secondary-schools', name: 'Secondary schools (9-12)', group: 'everyday', purpose: 'learning',
    perCapitaVisits: per(15.5e6 + 1.4e6) * 180, kind: 'fact', src: ['nces-fast'],
    visitsNote: 'NCES: 15.5 M public and 1.4 M private pupils in grades 9-12 = 4,944 per 100,000 residents.',
    multiplier: { low: 1, central: 1, high: 1.1, kind: 'assumption', src: [], why: 'Set by the number of teenagers.' },
    capacity: { peakDayFactor: 1, crushFactor: 1.15, kind: 'assumption', src: ['nces-fast'], note: 'capPerDay is pupils.' },
    hierarchy: [L('district', 'Secondary school, 1,200 pupils', 1, 1.5, 1.0, 1200, 180, 1, 15, 'walk', true)],
  },
  {
    id: 'nurseries', name: 'Nurseries', group: 'everyday', purpose: 'learning',
    perCapitaVisits: 0.057 * 0.6 * 230, kind: 'assumption', src: ['wp-us-demographics', 'nces-fast'],
    visitsNote: 'Children under 5 are 5.7% of residents (2021). 60% attending on 230 days a year is a judgement.',
    multiplier: { low: 0.7, central: 1, high: 1.3, kind: 'assumption', src: [], why: 'Free places raise attendance; parents at home lower it.' },
    capacity: { peakDayFactor: 1, crushFactor: 1.1, kind: 'assumption', src: [], note: 'capPerDay is children.' },
    hierarchy: [L('neighbourhood', 'Nursery, 80 children', 1, 0.15, 0, 80, 230, 1, 5, 'walk', true, 'Ground floor with a garden court.')],
  },
  {
    id: 'universities', name: 'Colleges and universities', group: 'everyday', purpose: 'learning',
    perCapitaVisits: per(19.0e6) * 150, kind: 'fact', src: ['nces-fast'],
    visitsNote: 'NCES: 19.0 M students at colleges and universities (fall 2022) = 5,559 per 100,000 residents; 150 days on campus a year is a judgement.',
    multiplier: { low: 1, central: 1.5, high: 2.5, kind: 'assumption', src: ['atus'], why: 'Free tuition and free time: study at any age.' },
    capacity: { peakDayFactor: 1, crushFactor: 1.2, kind: 'assumption', src: [], note: 'capPerDay is students; a stacked urban campus at 10 m2 of land per student.' },
    hierarchy: [
      L('district', 'College, 5,000 students', 0.4, 5, 3, 5000, 150, 1, 15, 'bike', true),
      L('regional', 'University, 30,000 students', 0.6, 30, 30, 30000, 150, 1, 30, 'transit', true),
    ],
  },
  {
    id: 'clinics', name: 'Clinics', group: 'everyday', purpose: 'errands',
    perCapitaVisits: 3.207, kind: 'fact', src: ['cdc-visits'],
    visitsNote: 'CDC NAMCS 2019: 1.0 billion physician office visits, 320.7 per 100 people.',
    multiplier: { low: 1, central: 1.2, high: 1.5, kind: 'assumption', src: [], why: 'No cost barrier to a visit; prevention and a walkable life pull the other way.' },
    capacity: { peakDayFactor: 1.2, crushFactor: 1.3, kind: 'assumption', src: [], note: 'Twelve clinicians x about 21 visits = 250 a day.' },
    hierarchy: [L('neighbourhood', 'Clinic, 12 clinicians', 1, 0.1, 0, 250, 300, 0.75, 15, 'walk', true)],
  },
  {
    id: 'hospitals', name: 'Hospitals', group: 'everyday', purpose: 'errands',
    perCapitaVisits: per(907216) * 365, kind: 'fact', src: ['aha-fast'],
    visitsNote: 'AHA Fast Facts 2026 (2024 survey): 907,216 staffed beds in 6,100 hospitals = 265 beds per 100,000 residents. The unit here is staffed bed-days per person per year; admissions were 35.66 M.',
    multiplier: { low: 0.8, central: 1, high: 1.2, kind: 'assumption', src: [], why: 'Kept at today\'s beds per head.' },
    capacity: { peakDayFactor: 1.15, crushFactor: 1.2, kind: 'fact', src: ['aha-fast'], note: 'capPerDay is beds. Today\'s average hospital has 149.' },
    hierarchy: [
      L('district', 'District hospital, 400 beds', 0.6, 3, 3, 400, 365, 1, 15, 'bike', true),
      L('regional', 'Medical centre, 1,200 beds', 0.4, 10, 10, 1200, 365, 1, 30, 'transit', true),
    ],
  },
  {
    id: 'grocery', name: 'Grocers and market halls', group: 'everyday', purpose: 'shopping',
    perCapitaVisits: 1.6 * 52 * US.households / P, kind: 'assumption', src: ['fmi-facts'],
    visitsNote: 'FMI counts 45,575 supermarkets (13.3 per 100,000) averaging 42,272 sq ft. The 1.6 trips per household per week is the usual FMI figure but was not on a page that could be opened.',
    multiplier: { low: 0.7, central: 1.2, high: 2, kind: 'assumption', src: [], why: 'Staples arrive by robot (fewer trips); a market five minutes away invites small daily ones (more).' },
    capacity: { peakDayFactor: 1.4, crushFactor: 1.5, kind: 'assumption', src: ['fmi-facts'], note: 'Today a supermarket sees about 33 x 341.8 M / 45,575 / 360 = 690 shoppers a day.' },
    hierarchy: [
      L('neighbourhood', 'Corner grocer', 0.7, 0.03, 0, 600, 360, 0.6, 5, 'walk', true),
      L('district', 'Market hall', 0.3, 0.4, 0, 2500, 360, 0.6, 15, 'walk', true),
    ],
  },
  {
    id: 'restaurants', name: 'Restaurants and cafes', group: 'everyday', purpose: 'social',
    perCapitaVisits: 100, kind: 'assumption', src: ['nra-2025'],
    visitsNote: 'The National Restaurant Association counts over a million locations (about 293 per 100,000) and $1.5 trillion of sales. Sit-down visits per person are not published there; two a week is a judgement.',
    multiplier: { low: 1, central: 1.5, high: 2.5, kind: 'assumption', src: ['nra-2025'], why: '82% of consumers say eating out is a better use of leisure time than cooking; each building\'s shared dining hall takes part of the rise.' },
    capacity: { peakDayFactor: 1.5, crushFactor: 1.3, kind: 'assumption', src: [], note: '60 seats x 5 sittings = 300 covers a day.' },
    hierarchy: [L('neighbourhood', 'Restaurant or cafe', 1, 0.03, 0, 300, 360, 0.6, 5, 'walk')],
  },
  {
    id: 'community-halls', name: 'Community halls', group: 'everyday', purpose: 'social',
    perCapitaVisits: 6, kind: 'assumption', src: ['nrpa-apr'],
    visitsNote: 'Supply today (NRPA medians): a community centre per 37,858 residents, a recreation centre per 33,231, a senior centre per 66,375 = 7.2 per 100,000. Visits per person are a judgement.',
    multiplier: { low: 1.5, central: 2.5, high: 4, kind: 'assumption', src: ['atus'], why: 'Clubs, classes and meetings fill the time work leaves.' },
    capacity: { peakDayFactor: 1.5, crushFactor: 1.5, kind: 'assumption', src: [], note: 'Three rooms, 600 people through a day.' },
    hierarchy: [L('neighbourhood', 'Community hall and workshop', 1, 0.1, 0, 600, 365, 0.5, 5, 'walk', true)],
  },
  {
    id: 'worship', name: 'Places of worship or quiet', group: 'everyday', purpose: 'learning',
    perCapitaVisits: 0.21 * 50 + 0.09 * 40 + 0.11 * 12 + 0.25 * 3, kind: 'fact', src: ['gallup-church'],
    visitsNote: 'Gallup 2021-23: 21% of adults attend every week, 9% almost every week, 11% about monthly, 25% seldom, 31% never. Weighted at 50, 40, 12 and 3 times a year = 16.2 (applied to all ages).',
    multiplier: { low: 0.8, central: 1, high: 1.5, kind: 'assumption', src: ['gallup-church'], why: 'Attendance has fallen from 42% to 30% weekly in twenty years; quiet rooms for any use are added in the high case.' },
    capacity: { peakDayFactor: 1.2, crushFactor: 1.2, kind: 'assumption', src: [], note: 'A 300-seat hall with three gatherings on the main day of the week; openDays counts that day only (52), so the size is set by the weekly peak.' },
    hierarchy: [L('neighbourhood', 'Hall of worship or quiet, 300 seats', 1, 0.08, 0.02, 900, 52, 0.8, 5, 'walk', true)],
  },
  {
    id: 'theatres', name: 'Theatres and concert halls', group: 'everyday', purpose: 'social',
    perCapitaVisits: 0.8, kind: 'assumption', src: ['nea-sppa', 'broadway'],
    visitsNote: 'NEA 2022: 10.3% of adults saw a musical, 4.5% a play, 4.6% classical music, 6.3% jazz, 5.3% dance or ballet, 21.2% another live performance. Frequency is not published; about 0.8 attendances per resident is a judgement. Broadway alone sold 14.66 M seats in 2024-25 at 91.2% of capacity.',
    multiplier: { low: 2, central: 4, high: 8, kind: 'assumption', src: ['dcms-free', 'nea-sppa'], why: 'Tickets and distance keep live performance rare today (attendance fell by a third from 2017 to 2022); free seats a walk away, and far more people with time to perform.' },
    capacity: { peakDayFactor: 1.0, crushFactor: 1.0, kind: 'assumption', src: ['broadway'], note: 'capPerDay is seats, openDays is performances a year (8 a week, the Broadway pattern), util is seats filled.' },
    hierarchy: [
      L('neighbourhood', 'Playhouse, 400 seats (immersive venue)', 0.7, 0.25, 0, 400, 400, 0.85, 15, 'walk', true),
      L('district', 'Concert hall or opera, 2,000 seats', 0.3, 1.5, 1.5, 2000, 250, 0.85, 15, 'bike', true),
    ],
  },
];

// The catalog's own counts today, for contrast (src/data/attractions.js).
export const SIM_NOW = {
  safari: { count: 6, footprintHa: 1450 }, 'theme-park': { count: 6, footprintHa: 1200 }, glasshouse: { count: 24, footprintHa: 260 },
  'marine-lagoon': { count: 12, footprintHa: 120 }, 'surf-lagoon': { count: 40, footprintHa: 80 }, 'rewilded-reserve': { count: 3, footprintHa: 3200 },
  'stadium-grounds': { count: 10, footprintHa: 300 }, 'dark-sky': { count: 4, footprintHa: 1200 }, 'canyon-park': { count: 8, footprintHa: 500 },
  'underground-ski': { count: 3, footprintHa: 40 }, 'thermal-baths': { count: 30, footprintHa: 45 }, 'quarry-amphitheater': { count: 12, footprintHa: 60 },
  'sculpture-park': { count: 12, footprintHa: 200 }, 'greenway-loop': { count: 5, footprintHa: 600 },
};

// ---- trips ------------------------------------------------------------------------------------
// Person trips per person per day by purpose.  `nhts2017` is the 2017 National Household Travel
// Survey (3.37 trips a day; the 2022 survey's 2.28 used a new method and a pandemic-era year).
// factor = post-scarcity trips / 2017 trips.
export const TRIP_PURPOSES = [
  { id: 'work', label: 'Work and projects', nhts2017: 0.59, factor: { low: 0.1, central: 0.25, high: 0.5 },
    why: 'Paid work is optional. A quarter of today\'s commutes remain as chosen work: care, craft, research, running the venues in this catalog.' },
  { id: 'workRelated', label: 'Work errands', nhts2017: 0.054, factor: { low: 0.25, central: 0.5, high: 1 }, why: '1.6% of 2017 trips; halves with work.' },
  { id: 'shopping', label: 'Markets and errands', nhts2017: 1.30, factor: { low: 0.6, central: 0.8, high: 1 },
    why: 'Deliveries replace the weekly stock-up and most errands; market visits stay.' },
  { id: 'learning', label: 'School, study and worship', nhts2017: 0.37, factor: { low: 1, central: 1.4, high: 2 }, why: 'Children as now; adults add classes.' },
  { id: 'social', label: 'Leisure, visiting and eating out', nhts2017: 0.93, factor: { low: 1.4, central: 2.0, high: 2.6 },
    why: 'Leisure time roughly doubles. Check: people aged 65 and over, who mostly do not work, made 3.2 trips a day in 2017 against 3.7 at 36-65, so free time alone does not raise total trips; the rise assumed here comes from everything being a walk away.' },
  { id: 'other', label: 'Other', nhts2017: 0.138, factor: { low: 1, central: 1, high: 1 }, why: '4.1% of 2017 trips.' },
];
export const NHTS = {
  tripsPerPersonDay2017: 3.37, tripsPerPersonDay2022: 2.28, milesPerPersonDay2017: 36.07, milesPerPersonDay2022: 28.55,
  avgTripMiles2017: 10.7, modeShare2017: { car: 0.826, walk: 0.105, transit: 0.025, other: 0.044 },
  tripsPerDayAge65plus2017: 3.2, tripsPerDayAge36to65_2017: 3.7, src: ['nhts-2017', 'nhts-2022'],
};

// Trip length bands follow the hierarchy of destinations.  Shares are a design target (most needs
// within a 15-minute walk), not a measurement.  `level` is the gravity-model level in assignFlows.
// mode shares within each band sum to 1.
export const LENGTH_BANDS = [
  { id: 'door', label: 'Within a 5-minute walk', minKm: 0, maxKm: 0.4, meanKm: 0.25, share: 0.38, level: 0,
    modes: { walk: 0.97, bike: 0.03, shuttle: 0, local: 0, express: 0, trunk: 0 } },
  { id: 'neighbourhood', label: '15-minute walk', minKm: 0.4, maxKm: 1.2, meanKm: 0.8, share: 0.27, level: 1,
    modes: { walk: 0.80, bike: 0.15, shuttle: 0.03, local: 0.02, express: 0, trunk: 0 } },
  { id: 'district', label: 'District (15 minutes by bike)', minKm: 1.2, maxKm: 4, meanKm: 2.3, share: 0.18, level: 2,
    modes: { walk: 0.20, bike: 0.40, shuttle: 0.10, local: 0.30, express: 0, trunk: 0 } },
  { id: 'city', label: 'City sector (30 minutes by metro)', minKm: 4, maxKm: 15, meanKm: 8, share: 0.115, level: 3,
    modes: { walk: 0, bike: 0.12, shuttle: 0.10, local: 0.70, express: 0.08, trunk: 0 } },
  { id: 'regional', label: 'Regional (express)', minKm: 15, maxKm: 40, meanKm: 25, share: 0.04, level: 4,
    modes: { walk: 0, bike: 0, shuttle: 0.05, local: 0.30, express: 0.60, trunk: 0.05 } },
  { id: 'cross', label: 'Across the city', minKm: 40, maxKm: 200, meanKm: 60, share: 0.015, level: 4,
    modes: { walk: 0, bike: 0, shuttle: 0.05, local: 0, express: 0.15, trunk: 0.80 } },
];
export const MODES = [
  { id: 'walk', label: 'Walking' }, { id: 'bike', label: 'Bikes and micromobility' }, { id: 'shuttle', label: 'Autonomous shuttles' },
  { id: 'local', label: 'Local metro and tram' }, { id: 'express', label: 'Regional express rail' }, { id: 'trunk', label: 'Trunk (very fast) rail' },
];
// Distance decay for the gravity model, f(d) = exp(-d / lambdaKm), by level (level 0 stays in its zone).
export const GRAVITY = { lambdaKm: [0, 0.4, 1.15, 4, 18], detour: 1.25, kind: 'assumption',
  note: 'On a uniform plane the mean trip of exp(-d / lambda) is 2 lambda, so lambda is half the mean length of the level\'s bands (0.8, 2.3, 8 and 34.5 km); the city edge shortens the longest level a little.' };

// ---- peaks -------------------------------------------------------------------------------------
export const PEAK = { hourShare: 0.09, directionSplit: 0.55, kind: 'assumption', src: ['wp-tokyo-metro'],
  note: 'Share of a day\'s trips in the busiest hour, and the share of those in the heavier direction. Tokyo Metro carries about 40% of its day between 7 and 9 a.m. (20% an hour); with few commutes the day is flatter, and 9% is a judgement.' };

// ---- transit ---------------------------------------------------------------------------------------
// pphpd = passengers per hour per direction at a comfortable design load.
export const TRANSIT = {
  accelMs2: 1.0,                      // assumption: comfortable service acceleration and braking
  loadDiversity: 0.5,                 // assumption: average load along a line / load at its busiest point
  tiers: [
    { id: 'local', label: 'Local metro and tram grid', vmaxKmh: 80, stopKm: 0.8, dwellS: 25, pphpd: 20000, gridKm: 2.0, lineKm: 40, src: ['tcqsm', 'wp-nyc-subway'], kind: 'assumption',
      note: 'TCQSM: heavy rail carries 12,000 (short trains, 25 an hour) to 48,000 (long trains, 32 an hour) at maximum design load; 20,000 is a short automated train every 2 minutes with room to stand. A 2 km grid puts the mean home 330 m from a line.' },
    { id: 'express', label: 'Regional express', vmaxKmh: 160, stopKm: 5, dwellS: 40, pphpd: 40000, gridKm: 12, lineKm: null, src: ['tcqsm', 'wp-mtr', 'wp-gtx', 'wp-tsukuba'], kind: 'assumption',
      note: 'Upper TCQSM heavy-rail range; Hong Kong MTR designs for about 85,000 on urban lines and 101,000 on East Rail at crush loads. GTX-A in Seoul runs at 180 km/h; Tsukuba Express at 130 km/h.' },
    { id: 'trunk', label: 'Trunk (very fast) rail', vmaxKmh: 320, stopKm: 25, dwellS: 60, pphpd: 25000, gridKm: 50, lineKm: null, loadDiversity: 0.7, src: [], kind: 'assumption',
      note: 'High-speed stock on dedicated diameters, about 16 trains an hour of 1,500 seats, which stay fuller along the line than a metro (load diversity 0.7). No source was opened for this capacity.' },
  ],
  doorToDoor: { accessMin: 8, transferMin: 4, feederKm: 5, kind: 'assumption',
    note: 'Eight minutes at each end to walk, wait and walk; four minutes per change; a 5 km express ride to and from a trunk station.' },
  crushPphpd: { local: 48000, express: 85000, src: ['tcqsm', 'wp-mtr'] },
};

// Real systems as yardsticks.
export const YARDSTICKS = {
  tokyo: { label: 'Greater Tokyo rail (all operators)', population: 36e6, routeKm: 4714.5, stations: 2210, dailyRiders: 40e6, src: ['wp-tokyo-transport'],
    note: '2014 list: 158 lines, 4,714.5 km, 2,210 stations (counted per operator). 40 M passengers a day, transfers between operators counted twice.' },
  tokyoMetro: { label: 'Tokyo Metro', routeKm: 195.1, stations: 180, dailyRiders: 6.84e6, src: ['wp-tokyo-metro'] },
  nyc: { label: 'New York City Subway', population: 8584629, landKm2: 778.18, routeKm: 399, stations: 472, dailyRiders: 1281883362 / 365, avgSpeedKmh: 28.0, src: ['wp-nyc-subway', 'wp-nyc'] },
  guangzhou: { label: 'Guangzhou Metro (Pearl River Delta)', routeKm: 779.9, stations: 399, dailyRiders: 9.312e6, recordDay: 14.093e6, src: ['wp-guangzhou-metro'] },
  hongKong: { label: 'Hong Kong MTR', routeKm: 245.3, stations: 179, dailyRiders: 5.764e6, src: ['wp-mtr'] },
  shinjuku: { label: 'Shinjuku Station', dailyRiders: 3.59e6, platforms: 52, src: ['wp-shinjuku'] },
};

// ---- streets -------------------------------------------------------------------------------------
export const STREET = {
  walk: { losC_pPerMinPerM: 10 / 0.3048, capacity_pPerMinPerM: 23 / 0.3048, src: ['nyc-ped-los'], kind: 'fact',
    note: 'Highway Capacity Manual walkway table: LOS C up to 10 people per minute per foot of width, capacity (top of LOS E) 23.' },
  bike: { comfortPerHourPerM: 1000, capacityPerHourPerM: 2000, meanKmh: 18, src: ['fhwa-bike'], kind: 'assumption',
    note: 'A cycle lane is about 1 m wide and the mean speed is 18 km/h (FHWA-RD-98-108). The flow per metre is a judgement; the page gives hindrance-based service volumes, not capacity.' },
  shuttle: { perHourPerLane: 4800, kind: 'assumption', src: ['tcqsm'],
    note: '12-seat shuttles 6 seconds apart with 8 aboard. For scale, TCQSM reports 280 buses an hour on TransMilenio and 735 on the Lincoln Tunnel bus lane.' },
  tram: { pphpd: 10000, kind: 'assumption', src: [], note: 'A 60 m tram every 90 seconds with 250 aboard. No source opened.' },
  robot: { perHourPerLane: 900, kind: 'assumption', src: [], note: 'One delivery robot every 4 seconds in a 1.5 m lane.' },
  // Cross-sections for the growth tree's road ranks (CONFIG.render.roadWidthsM = 46 / 26 / 14 m).
  sections: [
    { rank: 1, label: 'Boulevard', widthM: 46, walkM: 12, bikeM: 6, tramM: 7, shuttleLanes: 2, shuttleM: 7, robotM: 4, treesM: 10 },
    { rank: 2, label: 'Avenue', widthM: 26, walkM: 8, bikeM: 5, tramM: 0, shuttleLanes: 2, shuttleM: 6.5, robotM: 2.5, treesM: 4 },
    { rank: 3, label: 'Street', widthM: 14, walkM: 6, bikeM: 3, tramM: 0, shuttleLanes: 1, shuttleM: 3.5, robotM: 0, treesM: 1.5 },
  ],
  blockPitchM: 190,                   // CONFIG.render.blockPitchM: about 10.5 km of lanes per km2
};

// ---- goods ---------------------------------------------------------------------------------------
export const FREIGHT = {
  parcelsPerYearUS: 22.37e9, src: ['pitney'], kind: 'fact',           // Pitney Bowes: US parcel volume 2024
  parcelsPerHouseholdDay: 22.37e9 / US.households / 365,             // 0.447
  multiplier: { low: 1.5, central: 3, high: 6, kind: 'assumption', why: 'Goods are free and returns, repairs and lending travel the same way. Pitney Bowes itself forecasts 30.5 billion by 2029.' },
  groceryDropsPerHouseholdDay: 1.6 / 7 * 0.5,                         // assumption: half of today's grocery trips become a delivery
  parcelsPerRobotRun: 4, runsPerRobotDay: 12, runKm: 1.6,            // assumption: a robot serves one hub's 800 m neighbourhood
  kgPerPersonDay: 12,                                                 // assumption: food, parcels and household goods in; similar mass out as waste and returns
  trainTonnes: 1000,                                                  // assumption: one night freight metro train
};

// ---- surges --------------------------------------------------------------------------------------
export const SURGE = { clearMinutes: 60, transitShare: 0.85, kind: 'assumption',
  note: 'A full venue should clear in an hour; 15% walk or cycle home.' };

// ---- sources (all opened 2026-12-04) ------------------------------------------------------------------
export const SOURCES = [
  { id: 'nhts-2017', title: 'FHWA: Summary of Travel Trends, 2017 National Household Travel Survey', url: 'https://www.fhwa.dot.gov/policyinformation/documents/2017_nhts_summary_travel_trends.pdf' },
  { id: 'nhts-2022', title: 'FHWA: Summary of Travel Trends, 2022 National Household Travel Survey', url: 'https://rosap.ntl.bts.gov/view/dot/73764/dot_73764_DS1.pdf' },
  { id: 'atus', title: 'BLS: American Time Use Survey, 2025 results', url: 'https://www.bls.gov/news.release/atus.nr0.htm' },
  { id: 'nrpa-apr', title: 'NRPA: 2026 Agency Performance Review (residents per park and per facility, acres per 1,000)', url: 'https://www.nrpa.org/globalassets/research/research-reports/2026-agency-performance-review.pdf' },
  { id: 'nrpa-engagement', title: 'NRPA: 2025 Engagement With Parks Report', url: 'https://www.nrpa.org/contentassets/257fe28053c6420786927fcffc2f9996/2025engagementreport_final.pdf' },
  { id: 'nps-2025', title: 'National Park Service: 2025 visitation statistics (323,014,305 recreation visits)', url: 'https://www.nps.gov/orgs/1207/03-13-26-2025-visitation-statsitics.htm' },
  { id: 'imls-pls', title: 'IMLS: Public Libraries Survey (about 9,000 libraries, 17,000 outlets; FY2016 1.35 billion visits)', url: 'https://imls.gov/research-evaluation/surveys/public-libraries-survey-pls' },
  { id: 'imls-fy23', title: 'IMLS: Public Libraries Survey FY2023 research brief (median 2.8 visits per person)', url: 'https://www.imls.gov/sites/default/files/2026-05/FY2023-Research-Brief-508_05132026.pdf' },
  { id: 'nces-fast', title: 'NCES Fast Facts: Back-to-school statistics', url: 'https://nces.ed.gov/fastfacts/display.asp?id=372' },
  { id: 'aha-fast', title: 'American Hospital Association: Fast Facts on U.S. Hospitals, 2026', url: 'https://www.aha.org/statistics/fast-facts-us-hospitals' },
  { id: 'cdc-visits', title: 'CDC FastStats: Ambulatory care use and physician office visits', url: 'https://cdc.gov/nchs/fastats/physician-visits.htm' },
  { id: 'fmi-facts', title: 'FMI: Food industry facts (45,575 supermarkets, 42,272 sq ft)', url: 'https://www.fmi.org/our-research/supermarket-facts' },
  { id: 'nra-2025', title: 'National Restaurant Association: State of the Industry 2025 pocket guide', url: 'https://go.restaurant.org/rs/078-ZLA-461/images/SOI-2025-PocketGuide.pdf?version=0' },
  { id: 'gallup-church', title: 'Gallup: Church attendance has declined in most U.S. religious groups (2021-2023)', url: 'https://news.gallup.com/poll/642548/church-attendance-declined-recent-years.aspx' },
  { id: 'nea-sppa', title: 'National Endowment for the Arts: 2022 Survey of Public Participation in the Arts', url: 'https://www.arts.gov/sites/default/files/2022-SPPA-final.pdf' },
  { id: 'broadway', title: 'The Broadway League: 2024-2025 season (14,658,531 attendances, 91.2% of seats)', url: 'https://www.broadwayleague.com/press/press-releases/broadways-2024-2025-season-wraps-with-147-million-attendances-and-grosses-of-189-billion/' },
  { id: 'wp-sports-attendance', title: 'Wikipedia: List of attendance figures at domestic professional sports leagues', url: 'https://en.wikipedia.org/wiki/List_of_attendance_figures_at_domestic_professional_sports_leagues' },
  { id: 'oia-2025', title: 'Outdoor Industry Association: 2025 Outdoor Participation Trends Report', url: 'https://outdoorrecreation.wi.gov/Documents/Resources%20by%20Topic/2025%20OIA_Participation_Trends_Full_Report.pdf' },
  { id: 'dcms-free', title: 'UK Department for Culture, Media and Sport: Ten years of free museums (visits up 151% in London, 148% outside)', url: 'https://www.gov.uk/government/news/ten-years-of-free-museums' },
  { id: 'ski-countries', title: 'SnowBrains: The top 9 countries with the most skier visits in 2024-25 (Vanat report)', url: 'https://snowbrains.com/the-top-9-countries-with-the-most-skier-visits-in-2024-25/' },
  { id: 'wp-austria', title: 'Wikipedia: Austria (population 9,219,113)', url: 'https://en.wikipedia.org/wiki/Austria' },
  { id: 'japan-onsen', title: 'Japan Ministry of the Environment: hot spring use by prefecture, FY2024', url: 'https://www.env.go.jp/nature/onsen/pdf/6-7_p_1.pdf' },
  { id: 'wp-us-demographics', title: 'Wikipedia: Demographics of the United States (age structure 2021)', url: 'https://en.wikipedia.org/wiki/Demographics_of_the_United_States' },
  { id: 'pitney', title: 'Pitney Bowes Parcel Shipping Index: 22.37 billion US parcels in 2024', url: 'https://www.businesswire.com/news/home/20250626804996/en' },
  { id: 'tcqsm', title: 'TCRP Report 165: Transit Capacity and Quality of Service Manual, 3rd ed., chapter 3', url: 'https://onlinepubs.trb.org/onlinepubs/tcrp/tcrp_rpt_165ch-03.pdf' },
  { id: 'nyc-ped-los', title: 'NYC Department of City Planning: Pedestrian Level of Service Study, chapter 2 (HCM walkway table)', url: 'https://www.nyc.gov/assets/planning/download/pdf/plans/transportation/td_pedloschaptertwo.pdf' },
  { id: 'fhwa-bike', title: 'FHWA-RD-98-108: Capacity Analysis of Pedestrian and Bicycle Facilities, chapter 2 (bicycles)', url: 'https://www.fhwa.dot.gov/publications/research/safety/pedbike/98108/chapter2.cfm' },
  { id: 'wp-nyc-subway', title: 'Wikipedia: New York City Subway', url: 'https://en.wikipedia.org/wiki/New_York_City_Subway' },
  { id: 'wp-nyc', title: 'Wikipedia: New York City (population and land area)', url: 'https://en.wikipedia.org/wiki/New_York_City' },
  { id: 'wp-tokyo-transport', title: 'Wikipedia: Transport in Greater Tokyo', url: 'https://en.wikipedia.org/wiki/Transport_in_Greater_Tokyo' },
  { id: 'wp-tokyo-metro', title: 'Wikipedia: Tokyo Metro', url: 'https://en.wikipedia.org/wiki/Tokyo_Metro' },
  { id: 'wp-guangzhou-metro', title: 'Wikipedia: Guangzhou Metro', url: 'https://en.wikipedia.org/wiki/Guangzhou_Metro' },
  { id: 'wp-mtr', title: 'Wikipedia: MTR (Hong Kong)', url: 'https://en.wikipedia.org/wiki/MTR' },
  { id: 'wp-shinjuku', title: 'Wikipedia: Shinjuku Station', url: 'https://en.wikipedia.org/wiki/Shinjuku_Station' },
  { id: 'wp-tsukuba', title: 'Wikipedia: Tsukuba Express', url: 'https://en.wikipedia.org/wiki/Tsukuba_Express' },
  { id: 'wp-gtx', title: 'Wikipedia: Great Train Express (GTX-A)', url: 'https://en.wikipedia.org/wiki/Great_Train_Express' },
].map((s) => ({ ...s, accessed: '2026-12-04' }));

// Searched for but not found in a page that could be opened (so the related figures are assumptions).
export const UNVERIFIED = [
  'Visits per person to waterparks, climbing gyms, observatories, sculpture parks, public pools, playgrounds, sports fields, community centres and sit-down restaurants.',
  'FMI grocery trips per household per week (1.6), US school days (180), Japan\'s population (about 124 M).',
  'Bicycle-lane capacity per metre, tram and trunk-rail capacity, pedestrian chapter of the TCQSM (site unreachable), Census QuickFacts (unreachable).',
  'Design-day capacities of zoos, theme parks and gardens: derived from annual visits, not from operator figures.',
  'Freight mass per person and everything about delivery robots.',
];

// ---- interface with the building-level programme (src/homes/programme.js, another track) -------------
// That file did not exist when this one was written (2026-12-04), so nothing here is read from it.
// To keep the two in step: same scenario names, same time-use table, and the split of demand below.
export const BUILDING_INTERFACE = {
  scenarios: ['low', 'central', 'high'],
  timeUseSrc: 'atus',               // BLS ATUS 2025: leisure 7.4 h a day at 75+, 3.9 h at 35-44, 4.5 h employed without children; TV 2.6 h
  inBuilding: 'A household\'s 2,000 sq ft share of commons (shared kitchen and dining hall, gym, small pool, workshop, parcel room, play room) takes daily exercise, most meals, toddler play and hobby time. None of it is counted as a visit here.',
  cityPicksUp: ['restaurants', 'pools', 'sports', 'community-halls', 'playgrounds', 'theatres', 'libraries'],
  rule: 'Visits in this catalog are trips out of the building. If the programme gives a building its own pool, gym or dining hall, lower the matching multiplier here by the share of sessions it absorbs (opts.multipliers); the central values already assume a third of extra eating out and half of extra exercise stay in the building.',
};

// ---- venues per 100,000 residents at central demand and the reference density ------------------------
// Literal results of the formula in the header (the parks rows follow the 14% park budget instead).
// tests/services.test.mjs recomputes each one from the inputs above.
export const PER100K = {
  safari: { district: 0.07996, city: 0.02846, regional: 0.01091 },
  'theme-park': { district: 0.04008, city: 0.006012, regional: 0.001503 },
  glasshouse: { district: 0.2189, regional: 0.02846 },
  'marine-lagoon': { district: 0.02846, regional: 0.005235 },
  'surf-lagoon': { district: 0.2189, regional: 0.02846 },
  'rewilded-reserve': { city: 0.003517, edge: 0.04549 },
  'stadium-grounds': { district: 0.02846, city: 0.009864, regional: 0.004509 },
  'dark-sky': { district: 0.05479, city: 0.0025, edge: 0.02917 },
  'canyon-park': { neighbourhood: 0.3288, regional: 0.01096 },
  'underground-ski': { regional: 0.06159 },
  'thermal-baths': { neighbourhood: 2.433, district: 0.2189, regional: 0.02846 },
  'quarry-amphitheater': { neighbourhood: 0.5357, regional: 0.02838 },
  'sculpture-park': { district: 0.05137, regional: 0.01712 },
  'greenway-loop': { district: 2.549, regional: 0.01888 },
  parks: { pocket: 24.23, neighbourhood: 8.239, district: 0.6609, urban: 0.09302, metropolitan: 0.02057 },
  playgrounds: { neighbourhood: 43.84 },
  sports: { neighbourhood: 68.49, district: 29.35 },
  pools: { neighbourhood: 3.704, district: 0.2778 },
  libraries: { neighbourhood: 2.433, district: 0.2325, city: 0.02846 },
  'primary-schools': { neighbourhood: 23.28 },
  'secondary-schools': { district: 4.12 },
  nurseries: { neighbourhood: 42.75 },
  universities: { district: 0.6671, regional: 0.1668 },
  clinics: { neighbourhood: 6.842 },
  hospitals: { district: 0.3981, regional: 0.08847 },
  grocery: { neighbourhood: 21.89, district: 2.433 },
  restaurants: { neighbourhood: 231.5 },
  'community-halls': { neighbourhood: 21.89 },
  worship: { neighbourhood: 43.19 },
  theatres: { neighbourhood: 2.433, district: 0.2259 },
};
for (const s of SERVICES) for (const h of s.hierarchy) h.per100k = PER100K[s.id]?.[h.level] ?? null;
