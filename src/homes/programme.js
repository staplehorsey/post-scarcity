// Reference Homes: space programming. How big should a shared room be, given who uses it, how often,
// for how long, and how much room each use needs? Everything here is plain data and pure functions (no DOM,
// no geometry), so the validator, the page, check.mjs and the tests share one set of numbers.
//
//   timeBudget(group, scenario)            hours per day, participation and hours per participant, today and post-scarcity
//   demand(roomType, population, opts)     peak simultaneous users of one kind of room
//   requiredArea(roomType, population, o)  m2: users x area per user + fixed minimum, with a comfort band
//   linkedRatios / checkLinked(...)        ratios BETWEEN rooms (changing to water, kitchen to seats, store to hall, foyer to seats)
//   proposeProgramme(building, opts)       a balanced programme for a building's residents against 185.81 m2 per household
//   programmeReport(model, opts)           the drawn rooms of a resolved building against the maths
//
// Every constant is { value, unit, src, kind }: kind is 'fact' (read in the source), 'derived' (arithmetic on facts,
// shown in `note`) or 'assumption' (this project's judgement; src 'assumption'). SOURCES lists what was opened.
// The formulas and tables are documented in SCHEMA.md, "Space programming".

const c = (value, unit, src, kind = 'fact', note = '') => ({ value, unit, src, kind, note });
const A = (value, unit, note = '') => c(value, unit, 'assumption', 'assumption', note);

export const SOURCES = {
  'atus-t1': { title: 'BLS, American Time Use Survey, Table 1: time spent in primary activities and percent of the civilian population engaging in each activity, 2025 annual averages', url: 'https://www.bls.gov/news.release/atus.t01.htm' },
  'atus-a1': { title: 'BLS, ATUS Table A-1: time spent in detailed primary activities and percent engaging, 2025 annual averages', url: 'https://www.bls.gov/tus/tables/a1-2025.pdf' },
  'atus-t3': { title: 'BLS, ATUS Table 3: time spent in primary activities by age, 2025 annual averages', url: 'https://www.bls.gov/news.release/atus.t03.htm' },
  'atus-t8a': { title: 'BLS, ATUS Table 8A: time spent in primary activities, adults by presence and age of youngest household child, 2025', url: 'https://www.bls.gov/news.release/atus.t08A.htm' },
  'atus-t11a': { title: 'BLS, ATUS Table 11A: time spent in leisure and sports activities by age, employment status and presence of children, 2025', url: 'https://www.bls.gov/news.release/atus.t11A.htm' },
  'atus-a3': { title: 'BLS, ATUS Table A-3: percent of the population engaging in selected activities by time of day, 2025', url: 'https://www.bls.gov/tus/tables/a3-2025.htm' },
  'bls-sports': { title: 'BLS Spotlight on Statistics, "Sports and exercise" (ATUS 2003-15): share of exercisers by activity, hours per session, time of day', url: 'https://www.bls.gov/spotlight/2017/sports-and-exercise/home.htm' },
  'se-pools': { title: 'Sport England, Swimming Pools design guidance note (2013 update): 3 m2 of water per bather (p.10); changing zone about equal to the water area (p.38); changing places worked example, Table 7 (pp.44-45); pool store 10-20% of water (p.47); surrounds (p.29)', url: 'https://cibse.org/media/taqnnvat/swimming-pools-dgn-2013.pdf' },
  'se-fitness': { title: 'Sport England, Fitness and Exercise Spaces design guidance note (2008): 5 m2 per item of equipment (p.16); gym at least 25 m2 (p.15); studios (p.25); changing (pp.14-15); mat store about 10% of floor (p.28)', url: 'https://documents.woking.gov.uk/WokingFootballClub/CORE%20DOCUMENTS/CD6.15%20Sport%20England%20Fitness%20and%20Exercise%20Spaces.pdf' },
  'se-halls': { title: 'Continental Sports, sports hall store briefing note, quoting Sport England "Sports Halls: Design and Layouts": store at least 12.5% of the hall; four-court hall 34.5 x 20 m = 690 m2 with an 87 m2 store', url: 'https://www.continentalsports.co.uk/pub/media//documents/Sports_hall_store_briefing_note.pdf' },
  eyfs: { title: 'Department for Education, Early years foundation stage statutory framework for group and school-based providers (from September 2026), para 3.83: 3.5 / 2.5 / 2.3 m2 per child under two / aged two / three to five', url: 'https://assets.publishing.service.gov.uk/media/6a5f8e4fb00f3323bf1a23a1/EYFS_group_and_school_based_from_September_2026.pdf' },
  bb103: { title: 'Department for Education, Building Bulletin 103, Area guidelines for mainstream schools: classroom 55-62 m2 for 30 (pp.16-18); music practice room 8 m2 for 3, 16 m2 for 7; workshop 104 m2 for 24; dining 0.9 m2 per cover (p.23); kitchen 30 m2 + 0.08 m2 per diner (p.33); library 9 m2 + 0.05-0.12 m2 per pupil (p.25); PE store 10% of the hall (pp.29-30); three-court hall 18 x 28 m (p.23)', url: 'https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf' },
  'gla-play': { title: 'Mayor of London, Shaping Neighbourhoods: Play and Informal Recreation SPG (2012): 10 m2 of play space per child (paras 4.16, 4.24); doorstep 100 m2, local 300 m2, neighbourhood 500 m2, youth 200 m2 (Table 4.6); 100 / 400 / 800 m walks (Table 4.4)', url: 'https://www.london.gov.uk/sites/default/files/gla_migrate_files_destination/Shaping%20Neighbourhoods%20Play%20and%20Informal%20Recreation%20SPG%20High%20Res.pdf' },
  'ibc-1004': { title: 'International Building Code Table 1004.5, floor area per occupant (as adopted in WAC 51-54A-1004): tables and chairs 15 sq ft net, chairs only 7, standing 5, exercise rooms 50, locker rooms 50, pools 50 (decks 15), reading rooms 50, classrooms 20, vocational shops 50, day care 35, kitchens 200, stages 15, game tables 50, business 150, outpatient 100', url: 'https://lawfilesext.leg.wa.gov/Law/WAC/WAC%20%2051%20%20TITLE/WAC%20%2051%20-%2054A%20CHAPTER/WAC%20%2051%20-%2054A-1004.htm' },
  'ibc-1007': { title: 'International Building Code 1007.1.1 and its exceptions 1 and 2 (read in the Seattle Building Code 2018, ch. 10, p.369)', url: 'https://www.seattle.gov/documents/Departments/SDCI/Codes/SeattleBuildingCode/2018SBCChapter10.pdf' },
  'ipc-2902': { title: 'International Plumbing Code Table 2902.1 (as adopted in WAC 51-50-2902): one WC per 75 people in restaurants and halls', url: 'https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20%2051%20-%2050%20%20CHAPTER/WAC%20%2051%20-%2050%20-2902.htm' },
  'hbn-11-01': { title: 'NHS England, Health Building Note 11-01, Facilities for primary and community care services: 16 m2 consulting/examination room (paras 3.17-3.21); rooms = appointment hours / (hours open x 60% utilisation); 5,260 contacts per 1,000 people a year, 15 minutes each (paras 4.13-4.16)', url: 'https://www.england.nhs.uk/wp-content/uploads/2021/05/HBN_11-01_Final.pdf' },
  hsg282: { title: 'Health and Safety Executive, HSG282, Control of legionella and other infectious agents in spa-pool systems: 15 minutes of immersion and 5 of rest, three bathing periods an hour, at least 250 litres per bather (paras 116, 127)', url: 'https://books.hse.gov.uk/gempdf/hsg282.pdf' },
  harvia: { title: 'Harvia, How to design a sauna: "The seat for one person is usually 60 cm in width"', url: 'https://harvia.com/en/ideas-and-trends/inspiration/how-to-design-a-sauna' },
  cimspa: { title: 'CIMSPA, Dry activities: climbing walls (March 2023): no reliable formula links floor area to the number of climbers; landing zone at least 2.5 m beyond the wall for walls over 3 m (BS EN 12572-2)', url: 'https://memberonly.cimspa.co.uk/wp-content/uploads/2025/08/dry-activities_climbing-walls_march-2023.pdf' },
  'cv-theatre': { title: 'Creative Victoria, Creative Space Design Guides part 3H, Small multi-use theatre: 1.5 m2 per seat; stage 10 x 10 m; wings 2.5 x 10 m each; dressing rooms 4 m2 per person; foyer 1 m2 per person', url: 'https://creative.vic.gov.au/__data/assets/pdf_file/0020/2244800/Creative-Space-Design-Guides-PART-3-Small-multi-use-theatre.pdf' },
  mblc: { title: 'Massachusetts Board of Library Commissioners and Sasaki, Library Space: A Planning Resource for Librarians: 25-35 sq ft per reader seat (p.50); meeting rooms 10-15 sq ft per seat in rows, 20-25 at tables (pp.58-61)', url: 'https://mblc.state.ma.us/programs-and-support/construction/files/LibrarySpace-2up.pdf' },
  restaurant: { title: 'Thibodeaux, Restaurant Design: Concept to Customer, 7.5 Spatial aspects (LibreTexts): dining room 10-12 sq ft per seat quick service, 13-15 casual, 16-20 table service', url: 'https://workforce.libretexts.org/Bookshelves/Food_Production_Service_and_Culinary_Arts/Restaurant_Design%3A_Concept_to_Customer_(Thibodeaux)/07%3A_Materializing_the_Concept_-_The_Facility/7.05%3A_Spatial_Aspects_of_Restaurant' },
  mla: { title: 'Multi-housing Laundry Association, The Laundry Room Guide: one washer and dryer pair per 8-12 family units, 10-15 young working adults, 25-40 seniors', url: 'https://mla-online.com/resources-blog/the-laundry-room-guide' },
  bco: { title: 'British Council for Offices guidance (2022) as reported by Work in Mind: 10-12 m2 per person; 9.6 m2 per desk in 2018', url: 'https://workinmind.org/2022/10/26/the-future-of-uk-office-densities-new-bco-guidance-recommends-more-space-per-person/' },
  assumption: { title: 'This project\'s judgement, not a published figure. Listed in docs/homes/programme-audit.md under "What could not be sourced".', url: null },
  method: { title: 'Standard method (Poisson arrivals: design for the 95th percentile of the number present at once).', url: null },
};

export const SQFT = 0.092903;
export const BUDGET = c(185.81, 'm2 per household', 'assumption', 'fact', 'HOMES_SPEC.md: 2,000 sq ft of shared rooms per household');
export const COMFORT = { under: A(0.85, 'x required', 'a room may be 15% smaller than the maths asks before it is called undersized'), over: A(1.25, 'x required', 'and 25% larger before it is called oversized'), error: A(2, 'x', 'more than twice, or less than half, is an error once the room declares who it serves') };
export const SCENARIOS = ['low', 'central', 'high'];

// ------------------------------------------------------------------ 1. time: ATUS 2025, hours per day

/** Whole population, 15 and over: hours per day, percent engaged on an average day, hours for those engaged (Tables 1 and A-1). */
export const ATUS_ALL = {
  work: { h: 3.03, p: 0.396, d: 7.65, src: 'atus-t1' }, eat: { h: 1.21, p: 0.969, d: 1.25, src: 'atus-t1' },
  cook: { h: 0.71, p: 0.652, d: 1.09, src: 'atus-t1' }, housework: { h: 0.56, p: 0.361, d: 1.55, src: 'atus-t1' }, laundry: { h: 0.17, p: 0.163, d: 1.05, src: 'atus-a1' },
  garden: { h: 0.19, p: 0.10, d: 1.90, src: 'atus-t1' }, childcare: { h: 0.36, p: 0.173, d: 2.09, src: 'atus-t1' }, childplay: { h: 0.07, p: 0.047, d: 1.59, src: 'atus-a1' },
  education: { h: 0.44, p: 0.085, d: 5.17, src: 'atus-t1' }, religious: { h: 0.13, p: 0.094, d: 1.41, src: 'atus-t1' }, volunteer: { h: 0.12, p: 0.053, d: 2.18, src: 'atus-t1' },
  sport: { h: 0.34, p: 0.234, d: 1.47, src: 'atus-t1' }, social: { h: 0.58, p: 0.304, d: 1.92, src: 'atus-t1' }, events: { h: 0.06, p: 0.02, d: 2.98, src: 'atus-a1' },
  tv: { h: 2.61, p: 0.743, d: 3.51, src: 'atus-t1' }, read: { h: 0.27, p: 0.161, d: 1.67, src: 'atus-a1' }, relax: { h: 0.35, p: 0.202, d: 1.72, src: 'atus-a1' },
  games: { h: 0.62, p: 0.27, d: 2.3, src: 'atus-a1', note: 'playing games 0.40 h (15.3%) plus computer use for leisure 0.22 h (14.7%); the combined 27% is derived, allowing for overlap' },
  arts: { h: 0.06, p: 0.023, d: 2.75, src: 'atus-a1' }, grooming: { h: 0.67, p: 0.798, d: 0.85, src: 'atus-a1' }, services: { h: 0.02, p: 0.017, d: 1.10, src: 'atus-a1' }, medical: { h: 0.07, p: 0.045, d: 1.62, src: 'atus-a1' },
  // not published separately in the ATUS tables: this project's assumptions
  make: { h: 0.05, p: 0.03, d: 1.7, src: 'assumption', note: 'arts and crafts as a hobby (ATUS code 120309) is inside "relaxing and leisure" and not published' },
  music: { h: 0.03, p: 0.02, d: 1.5, src: 'assumption', note: 'playing music, rehearsing: inside "arts and entertainment" and "relaxing and leisure", not published' },
};

/** By resident group: major categories (Table 3 by age; Table 8A for parents) and the leisure split (Table 11A). */
const row = (o) => o;
const AGE = {
  '15-19': row({ personal: 10.93, eat: 1.18, household: 0.71, purchasing: 0.38, care: 0.07, work: 0.71, education: 3.45, civic: 0.51, leisure: 5.66, sport: 0.75, social: 0.64, tv: 1.48, read: 0.05, relax: 0.41, games: 1.53, other: 0.64 }),
  '20-24': row({ personal: 10.44, eat: 1.13, household: 1.37, purchasing: 0.62, care: 0.41, work: 3.85, education: 0.88, civic: 0.19, leisure: 4.67, sport: 0.40, social: 0.51, tv: 2.07, read: 0.10, relax: 0.20, games: 1.08, other: 0.32 }),
  '25-34': row({ personal: 9.82, eat: 1.13, household: 1.58, purchasing: 0.59, care: 0.79, work: 4.58, education: 0.42, civic: 0.13, leisure: 4.50, sport: 0.33, social: 0.59, tv: 1.89, read: 0.17, relax: 0.25, games: 0.91, other: 0.36 }),
  '55-64': row({ personal: 9.67, eat: 1.19, household: 2.18, purchasing: 0.75, care: 0.16, work: 3.83, education: 0.04, civic: 0.28, leisure: 5.21, sport: 0.25, social: 0.66, tv: 3.06, read: 0.21, relax: 0.37, games: 0.26, other: 0.38 }),
  '65-74': row({ personal: 9.63, eat: 1.27, household: 2.74, purchasing: 0.88, care: 0.13, work: 1.14, education: 0.03, civic: 0.46, leisure: 6.90, sport: 0.34, social: 0.55, tv: 4.20, read: 0.46, relax: 0.49, games: 0.43, other: 0.43 }),
  '75+': row({ personal: 9.87, eat: 1.49, household: 2.73, purchasing: 0.82, care: 0.09, work: 0.26, education: 0, civic: 0.42, leisure: 7.39, sport: 0.27, social: 0.56, tv: 4.43, read: 0.62, relax: 0.65, games: 0.48, other: 0.37 }),
  all: row({ personal: 9.80, eat: 1.21, household: 1.99, purchasing: 0.69, care: 0.49, work: 3.32, education: 0.44, civic: 0.28, leisure: 5.16, sport: 0.34, social: 0.58, tv: 2.61, read: 0.27, relax: 0.35, games: 0.62, other: 0.38 }),
  // adults living with a household child under 18: Table 8A (majors, 18 and over) and Table 11A (leisure split, 15 and over)
  parents: row({ personal: 9.51, eat: 1.21, household: 2.07, purchasing: 0.67, care: 1.46, work: 4.15, education: 0.29, civic: 0.25, leisure: 3.90, sport: 0.35, social: 0.61, tv: 1.72, read: 0.17, relax: 0.25, games: 0.55, other: 0.33, childcare: 1.20, cook: 0.91, garden: 0.13, housework: 0.60 }),
};
const mix = (a, wa, b, wb) => Object.fromEntries(Object.keys(a).map((k) => [k, (a[k] * wa + b[k] * wb) / (wa + wb)]));
export const GROUPS = {
  young: { label: 'Young adults living alone', basis: 'ATUS ages 20-24 and 25-34, weighted 1:2 by years of age', src: ['atus-t3', 'atus-t11a'], today: mix(AGE['20-24'], 1, AGE['25-34'], 2) },
  parent: { label: 'Parents with children at home', basis: 'ATUS adults living with a household child under 18', src: ['atus-t8a', 'atus-t11a'], today: AGE.parents },
  elder: { label: 'Older people', basis: 'ATUS ages 65-74 and 75 and over, equal weights', src: ['atus-t3', 'atus-t11a'], today: mix(AGE['65-74'], 1, AGE['75+'], 1) },
  child: { label: 'Children', basis: 'ATUS starts at 15: the 15-19 row stands in for children; rooms for children are sized by head count, not by this budget', src: ['atus-t3', 'atus-t11a'], today: AGE['15-19'], proxy: true },
  all: { label: 'Everyone 15 and over (a public catchment)', basis: 'ATUS total', src: ['atus-t3', 'atus-t11a'], today: AGE.all },
};

/** Leisure of people who do not work and of full-time workers (Table 11A): the evidence for where freed hours go. */
export const BY_EMPLOYMENT = {
  notEmployed: { leisure: 6.66, sport: 0.39, social: 0.65, tv: 3.57, read: 0.40, relax: 0.46, games: 0.76, other: 0.43, src: 'atus-t11a' },
  fullTime: { leisure: 3.99, sport: 0.29, social: 0.53, tv: 1.92, read: 0.17, relax: 0.28, games: 0.47, other: 0.32, src: 'atus-t11a' },
};
/** Where the hours went when paid work fell: ages 55-64 against 65-74 (Table 3). Work fell 2.69 h; the shares below are that fall re-spent. */
export const RETIREMENT_SHIFT = (() => {
  const a = AGE['55-64'], b = AGE['65-74'], freed = a.work - b.work;
  const raw = { leisure: b.leisure - a.leisure, household: b.household - a.household, civic: b.civic - a.civic, purchasing: b.purchasing - a.purchasing, eat: b.eat - a.eat };
  const sum = Object.values(raw).reduce((s, v) => s + v, 0);
  return { freed, shares: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / sum])), src: 'atus-t3', kind: 'derived', note: 'leisure +1.69 h, household +0.56, civic +0.18, purchasing +0.13, eating +0.08 of 2.69 h less work; normalised to 1' };
})();

/** The three scenarios. Each parameter is a stated assumption about a world where robots do the paid work and the chores. */
export const SCENARIO = {
  low: { label: 'Low', workRemaining: A(0.5, 'share of today\'s paid hours', 'half of paid work remains'), choresFreed: A(0, 'share of housework and laundry', 'people still clean'), tvCut: A(0, 'share of today\'s television', ''), leisureMix: 'marginal',
    note: 'Freed hours are spent exactly as people who do not work spend theirs today, television included (62% of the difference between a full-time worker\'s leisure and a non-worker\'s is television).' },
  central: { label: 'Central', workRemaining: A(0.2, 'share of today\'s paid hours', 'a fifth of paid work remains, by choice'), choresFreed: A(0.5, 'share of housework and laundry', 'robots do half the cleaning and laundry hours (HOMES_SPEC.md direction 3)'), tvCut: A(0, 'share of today\'s television', 'television stays at today\'s hours'), leisureMix: 'active',
    note: 'Freed hours go to leisure in the proportions of non-workers\' leisure today, leaving television out: with a pool, a workshop and a table downstairs the extra hour is spent out of the flat.' },
  high: { label: 'High', workRemaining: A(0.1, 'share of today\'s paid hours', ''), choresFreed: A(0.9, 'share of housework and laundry', ''), tvCut: A(0.25, 'share of today\'s television', 'a quarter of today\'s television hours also move to shared rooms'), leisureMix: 'active',
    note: 'As central, with less work left, nearly all chores done by robots and a quarter of television time moved out of the flat.' },
};

const LEISURE_KEYS = ['sport', 'social', 'tv', 'read', 'relax', 'games', 'other'];
/** How the group's minor activities hang off the published rows (population ratios from Table A-1). */
const MINOR = {
  cook: ['household', ATUS_ALL.cook.h / 1.99], housework: ['household', ATUS_ALL.housework.h / 1.99], laundry: ['household', ATUS_ALL.laundry.h / 1.99], garden: ['household', ATUS_ALL.garden.h / 1.99],
  religious: ['civic', 0.13 / 0.28], volunteer: ['civic', 0.12 / 0.28], arts: ['other', 0.06 / 0.38], events: ['other', 0.06 / 0.38], make: ['other', 0.05 / 0.38], music: ['other', 0.03 / 0.38],
  childcare: ['care', 0.36 / 0.49], childplay: ['care', 0.07 / 0.49], grooming: ['personal', 0.67 / 9.80], services: ['purchasing', 0.02 / 0.69], medical: ['purchasing', 0.07 / 0.69],
};
const hoursOf = (majors, key) => (majors[key] != null ? majors[key] : MINOR[key] ? majors[MINOR[key][0]] * MINOR[key][1] : 0);

/**
 * The time budget of one resident group: today's hours (ATUS 2025) and the post-scarcity hours of a scenario.
 * Rule: freed = work x (1 - workRemaining) + chores x choresFreed + tv x tvCut. Freed hours are re-spent in the shares
 * observed when paid work falls at retirement (RETIREMENT_SHIFT); the leisure part is split by what non-workers do today
 * (low: the whole difference from full-time workers, television included; central and high: non-workers' mix without television).
 * Participation and hours per participant: hours grow by k; participation by sqrt(k) (capped at 95%), duration by the rest.
 * Returns { group, scenario, freed, activities: { key: { today, post, k, participation, perParticipant, todayParticipation } } }.
 */
const _tb = new Map();
export function timeBudget(group = 'all', scenario = 'central') {
  const key = group + '|' + scenario;
  if (!_tb.has(key)) _tb.set(key, computeTimeBudget(group, scenario));
  return _tb.get(key);
}
function computeTimeBudget(group, scenario) {
  const G = GROUPS[group], S = SCENARIO[scenario];
  if (!G) throw new Error(`programme: unknown group "${group}"`);
  if (!S) throw new Error(`programme: unknown scenario "${scenario}"`);
  const t = G.today;
  const chores = hoursOf(t, 'housework') + hoursOf(t, 'laundry');
  const freedWork = t.work * (1 - S.workRemaining.value), freedChores = chores * S.choresFreed.value, freedTv = t.tv * S.tvCut.value;
  const freed = freedWork + freedChores + freedTv;
  // freed work hours are re-spent in the shares seen at retirement. Of the "household" share, cooking and gardening (45% of household time
  // today) are kept; the cleaning part is kept only as far as robots have not taken it, and the rest joins the leisure pool with the freed
  // chores and the television hours given up.
  const s0 = RETIREMENT_SHIFT.shares, keep = (ATUS_ALL.cook.h + ATUS_ALL.garden.h) / 1.99;
  const moreCookGarden = freedWork * s0.household * keep, moreCleaning = freedWork * s0.household * (1 - keep) * (1 - S.choresFreed.value);
  const leisurePool = freedWork * s0.leisure + freedWork * s0.household * (1 - keep) * S.choresFreed.value + freedChores + freedTv;
  const sh = { leisure: leisurePool / freed || 0, household: (moreCookGarden + moreCleaning) / freed || 0, civic: (freedWork * s0.civic) / freed || 0, purchasing: (freedWork * s0.purchasing) / freed || 0, eat: (freedWork * s0.eat) / freed || 0 };
  const NE = BY_EMPLOYMENT.notEmployed, FT = BY_EMPLOYMENT.fullTime;
  const w = {};
  for (const k of LEISURE_KEYS) w[k] = S.leisureMix === 'marginal' ? NE[k] - FT[k] : k === 'tv' ? 0 : NE[k];
  const wsum = Object.values(w).reduce((a, v) => a + v, 0);
  const post = { ...t, work: t.work * S.workRemaining.value, tv: t.tv * (1 - S.tvCut.value) };
  for (const k of LEISURE_KEYS) post[k] += (leisurePool * w[k]) / wsum;
  post.leisure = LEISURE_KEYS.reduce((a, k) => a + post[k], 0);
  post.household = t.household - freedChores + moreCookGarden + moreCleaning;
  post.civic = t.civic + freedWork * s0.civic; post.purchasing = t.purchasing + freedWork * s0.purchasing; post.eat = t.eat + freedWork * s0.eat;
  const cg0 = hoursOf(t, 'cook') + hoursOf(t, 'garden'), chores0 = Math.max(1e-9, chores);
  const fixed = {
    cook: hoursOf(t, 'cook') + moreCookGarden * (hoursOf(t, 'cook') / Math.max(1e-9, cg0)), garden: hoursOf(t, 'garden') + moreCookGarden * (hoursOf(t, 'garden') / Math.max(1e-9, cg0)),
    housework: (hoursOf(t, 'housework') / chores0) * (chores * (1 - S.choresFreed.value) + moreCleaning), laundry: (hoursOf(t, 'laundry') / chores0) * (chores * (1 - S.choresFreed.value) + moreCleaning),
  };
  const scaled = { religious: 'civic', volunteer: 'civic', services: 'purchasing', medical: 'purchasing' };
  const activities = {};
  for (const key of Object.keys(ATUS_ALL)) {
    const all = ATUS_ALL[key];
    const today = hoursOf(t, key);
    const after = key in fixed ? fixed[key] : scaled[key] ? today * (post[scaled[key]] / (t[scaled[key]] || 1)) : hoursOf({ ...post, childcare: t.childcare, cook: undefined, garden: undefined, housework: undefined }, key);
    const allH = all.h || 1e-9;
    const p0 = Math.min(0.99, all.p * Math.sqrt(today / allH));
    const k = today > 0 ? after / today : 1;
    const p1 = k >= 1 ? Math.min(0.95, Math.max(p0, p0 * Math.sqrt(k))) : p0 * k;
    activities[key] = { today, post: after, k, todayParticipation: p0, participation: p1, perParticipant: after / Math.max(1e-9, p1), src: all.src };
  }
  return { group, scenario, label: G.label, basis: G.basis, proxy: !!G.proxy, freed, freedWork, freedChores, freedTv, shares: sh, activities, hours: post, todayHours: t };
}

// ------------------------------------------------------------------ 2. peaking

/** Share of everyone doing the activity at its busiest hour (Table A-3) against its hours per day (Table 1): peak factor over a 16-hour day. */
const pk = (peakPct, hours, when) => c(peakPct / 100 / (hours / 16), 'x mean', 'atus-a3', 'derived', `${peakPct}% of people at ${when}; ${hours} h a day spread over 16 waking hours is ${((hours / 16) * 100).toFixed(1)}%`);
export const PEAK = {
  sport: pk(3.0, 0.34, '6 pm'), eat: pk(15.3, 1.21, '6 pm'), social: pk(5.8, 0.58, '6 to 7 pm'), tv: pk(32.6, 2.61, '8 pm'), cook: pk(9.6, 0.71, '6 pm'), garden: pk(2.1, 0.19, '11 am'),
  education: pk(3.2, 0.21, '10 am (attending class)'), religious: pk(1.6, 0.13, '11 am'), volunteer: pk(1.1, 0.12, 'noon'), work: pk(28.6, 3.03, '2 pm'),
  default: A(1.6, 'x mean', 'activities with no time-of-day row in Table A-3 take the factor for socialising'),
};
export const OPEN_HOURS = A(16, 'h', 'shared rooms are in use from 6 am to 10 pm');
export const PRESENT_CAP = A(0.6, 'share of residents', 'never more than 60% of the people a room serves are in shared rooms at the same moment; if the rooms\' peaks add up to more, all are scaled down (diversity)');
export const DESIGN_QUANTILE = c(0.95, 'probability', 'method', 'fact', 'design for the number present that is not exceeded 95% of the time at the peak hour (Poisson)');

/** Share of sport and exercise participant-hours by activity (BLS spotlight, 2009-15: share of exercisers x hours per session, over 1.5 h x 100). */
const sportShare = (pct, hrs, what) => c((pct * hrs) / 150, 'share of sport hours', 'bls-sports', 'derived', `${what}: ${pct}% of exercisers x ${hrs} h, over the 150 participant-hours per 100 exercisers`);
export const SPORT_SHARE = {
  swim: sportShare(7.2, 1.77, 'swimming'), gym: sportShare(18.2, 0.8, 'weights and cardio machines'), studio: sportShare(5.3, 1.2, 'yoga, aerobics, dancing'),
  court: sportShare(7.0, 2.0, 'basketball, racquet sports, volleyball, indoor football'), walk: sportShare(30, 0.93, 'walking'),
  climb: A(0.01, 'share of sport hours', 'climbing is not in the BLS list (under 0.1% of exercisers)'),
};

// ------------------------------------------------------------------ 3. room types

const M2 = (sqft) => +(sqft * SQFT).toFixed(2);
/**
 * Programme room types. For each:
 *   activity + share   which hours of the day land in this kind of room (share of the activity's hours spent in the building's shared room)
 *   dwell              hours per visit (turnover; also drives changing places)
 *   area               m2 per simultaneous user (or per seat / station / child)
 *   min                the smallest room of this kind worth building (a fixed minimum, m2)
 *   fixed              m2 added whatever the numbers (a stage, a reception)
 *   support            extra area as a share of the room, for stores and the like that the standard keeps inside the line
 *   mode               'time' (default: hours of use), 'event' (everyone comes at once), 'head' (per resident child), 'rate' (per household or per 1,000 people)
 *   types              the schema space types that map to it; `match` picks by name when a type is ambiguous
 */
export const ROOMS = {
  pool: { label: 'Swimming pool hall', activity: 'sport', share: SPORT_SHARE.swim, dwell: c(0.75, 'h', 'se-pools', 'fact', 'time in the pool hall, Table 7'),
    area: c(5.3, 'm2 of hall per bather', 'se-pools', 'derived', '3 m2 of water per bather (p.10) x 1.76: a 25 x 8.5 m tank with 2 m sides and 3 m and 2 m ends is 375 m2 of hall for 212.5 m2 of water (p.29)'),
    min: c(160, 'm2', 'se-pools', 'derived', 'a learner pool of 91 m2 of water (the worked example of Table 7) with its surrounds; a 25 m four-lane pool hall is 375 m2'), types: ['pool'] },
  spa: { label: 'Hot and cold pools', activity: 'sport', share: A(0.03, 'share of sport hours', 'no ATUS row for bathing'), dwell: c(1.0, 'h', 'hsg282', 'derived', 'three 15-minute soaks with 5-minute rests'),
    area: c(M2(50), 'm2 per bather', 'ibc-1004', 'fact', 'pools, 50 sq ft gross'), min: A(40, 'm2', 'a hot pool, a plunge and room to sit'), types: ['spa'] },
  sauna: { label: 'Sauna and steam', activity: 'sport', share: A(0.02, 'share of sport hours', 'no ATUS row for sauna'), dwell: c(0.33, 'h', 'hsg282', 'derived', 'a 15-minute round and a rest'),
    area: c(1.5, 'm2 per bather', 'harvia', 'derived', '0.6 m of bench each on two tiers 0.6 m deep, plus stove, door and aisle: about 1.5 m2 of cabin per seat'), min: A(8, 'm2', 'a cabin for five'), types: ['sauna'] },
  changing: { label: 'Changing, showers, lockers', linked: true, area: c(M2(50), 'm2 per changing place', 'ibc-1004', 'fact', 'locker rooms, 50 sq ft gross; Sport England\'s rule that the changing zone equals the water area gives 4.8 m2 per place in its worked example (416 m2 for 47 + 40 places)'),
    min: A(12, 'm2', 'one accessible changing room with a shower'), types: ['changing'] },
  gym: { label: 'Gym', activity: 'sport', share: SPORT_SHARE.gym, dwell: c(0.8, 'h', 'bls-sports', 'fact', 'weights 0.9 h, cardio machines 0.7 h per session'),
    area: c(5, 'm2 per station', 'se-fitness', 'fact', '5 m2 per item of equipment including circulation (p.16)'), min: c(25, 'm2', 'se-fitness', 'fact', 'p.15; most gyms are 100 to 200 m2'), types: ['gym'] },
  studio: { label: 'Studio (dance, yoga, sprung floor) and rehearsal room', activity: 'sport', share: SPORT_SHARE.studio, dwell: c(1.0, 'h', 'bls-sports', 'fact', 'yoga 1.0 h, aerobics 0.9 h'),
    area: c(5.4, 'm2 per person', 'se-fitness', 'derived', 'a 9 x 9 m practice studio for 12 to 15 people (p.25)'), min: c(81, 'm2', 'se-fitness', 'fact', '9 x 9 m (p.25)'), support: c(0.1, 'share', 'se-fitness', 'fact', 'mat store about 10% of the floor (p.28)'), types: ['rehearsal'] },
  climbing: { label: 'Bouldering and climbing', activity: 'sport', share: SPORT_SHARE.climb, dwell: A(1.5, 'h', ''),
    area: c(M2(50), 'm2 per climber', 'ibc-1004', 'fact', 'exercise rooms, 50 sq ft gross; CIMSPA: no reliable formula links floor area to climbers, so the code load factor is used'), min: A(60, 'm2', '12 m of wall with a 2.5 m landing zone (CIMSPA) and room to rest'), types: ['climbing'] },
  court: { label: 'Ball court', activity: 'sport', share: SPORT_SHARE.court, dwell: c(2.0, 'h', 'bls-sports', 'fact', 'basketball 2.0 h, racquet sports 1.7 h'),
    area: c(34.5, 'm2 per player', 'se-halls', 'derived', 'a four-court hall of 690 m2 for 20 players'), min: c(168, 'm2', 'bb103', 'derived', 'one court of a three-court school hall, 18 x 28 m (p.23)'), support: c(0.125, 'share', 'se-halls', 'fact', 'equipment store 12.5% of the hall'), types: ['ballcourt'] },
  dining: { label: 'Restaurant or dining hall', activity: 'eat', share: A(0.3, 'share of eating hours', 'low 0.15, central 0.3, high 0.5: how much of eating happens in the building\'s shared dining rooms'), shareBy: { low: 0.15, central: 0.3, high: 0.5 }, dwell: c(1.25, 'h', 'atus-t1', 'fact', 'hours per day for those eating'),
    area: c(M2(15), 'm2 per seat', 'ibc-1004', 'fact', 'tables and chairs, 15 sq ft net; casual dining 13-15 sq ft per seat (Thibodeaux)'), min: A(30, 'm2', 'two tables of ten'), types: ['restaurant', 'dininghall'] },
  cafe: { label: 'Café, bar, tea house', activity: 'social', share: A(0.25, 'share of socialising hours', ''), dwell: c(1.0, 'h', 'assumption', 'assumption', ''), area: c(M2(15), 'm2 per seat', 'ibc-1004', 'fact', 'tables and chairs'), min: A(25, 'm2', 'a counter and five tables'), types: ['cafe', 'bar'] },
  lounge: { label: 'Lounge, sitting room, winter garden', activity: 'social', share: A(0.25, 'share of socialising hours', 'with half of socialising in shared rooms: a quarter in lounges, a quarter in cafés and bars'), dwell: c(1.9, 'h', 'atus-t1', 'fact', 'hours for those socialising'),
    area: c(M2(30), 'm2 per seat', 'mblc', 'fact', '25-35 sq ft per seat for lounge and table seating (p.50)'), min: A(15, 'm2', 'a sofa group'), types: ['lounge', 'wintergarden', 'living', 'nook'] },
  games: { label: 'Games room, screen den', activity: 'games', share: A(0.15, 'share of games hours', ''), dwell: c(2.3, 'h', 'atus-a1', 'derived', 'hours for those playing'), area: c(M2(50), 'm2 per player', 'ibc-1004', 'fact', 'billiard and game table areas, 50 sq ft gross'), min: A(20, 'm2', ''), types: [], match: /\b(game|gaming|code den|screen den|arcade|ping|pool table)/i },
  cinema: { label: 'Cinema, screening room', activity: 'arts', share: A(0.3, 'share of arts outings', 'a film in the building\'s own screening room'), dwell: A(2.0, 'h', ''), area: c(M2(15), 'm2 per seat', 'ibc-1004', 'fact', 'loose seats with tables; rows of chairs are 7 sq ft'), min: A(30, 'm2', ''), types: ['cinema'] },
  library: { label: 'Library, reading and homework rooms', activity: 'read', share: A(0.25, 'share of reading hours', ''), dwell: c(1.67, 'h', 'atus-a1', 'fact', 'hours for those reading'), area: c(M2(30), 'm2 per reader seat', 'mblc', 'fact', '25-35 sq ft per seat (p.50)'), min: A(20, 'm2', ''), support: A(0.3, 'share', 'shelves: a third on top of the seats'), types: ['library'] },
  cowork: { label: 'Workroom, study desks', activity: 'work', share: A(0.15, 'share of remaining paid-work hours', 'most remaining work is done at home, in workshops or elsewhere'), dwell: A(3.0, 'h', ''), area: c(10, 'm2 per person', 'bco', 'fact', '10-12 m2 per person; 9.6 m2 per desk in 2018'), min: A(20, 'm2', ''), types: ['cowork', 'study'] },
  workshop: { label: 'Workshop, makerspace, studio', activity: 'make', share: A(0.6, 'share of making hours', 'the tools are in the shared workshop'), dwell: A(1.7, 'h', ''), area: c(M2(50), 'm2 per maker', 'ibc-1004', 'fact', 'shops and vocational rooms, 50 sq ft net; BB103: a workshop of 104 m2 for 24 is 4.3 m2 each'), min: A(50, 'm2', 'two benches, a machine and a store'), support: A(0.15, 'share', 'materials store'), types: ['makerspace', 'studio', 'workshop'] },
  music: { label: 'Music practice and band rooms', activity: 'music', share: A(0.7, 'share of music hours', 'loud practice leaves the flat'), dwell: A(1.5, 'h', ''), area: c(2.67, 'm2 per player', 'bb103', 'derived', 'a practice room of 8 m2 for 3; 16 m2 for up to 7 is 2.3'), min: c(8, 'm2', 'bb103', 'fact', 'one practice room'), types: ['music'] },
  theatre: { label: 'Black box, studio theatre, hall', activity: 'arts', share: A(0.5, 'share of arts outings', 'half of evenings out to a performance are in this room'), mode: 'event', dwell: c(2.75, 'h', 'atus-a1', 'fact', 'hours for those attending'),
    area: c(1.5, 'm2 per seat', 'cv-theatre', 'fact', 'early planning allowance; chairs alone are 0.65 m2 (IBC)'), fixed: c(150, 'm2', 'cv-theatre', 'fact', 'a 10 x 10 m stage and two wings of 2.5 x 10 m'), min: A(150, 'm2', 'the stage and wings alone'), types: ['theatre'] },
  hall: { label: 'Big room, hall for meetings and parties', activity: 'events', share: A(0.5, 'share of social events', ''), mode: 'event', dwell: c(2.98, 'h', 'atus-a1', 'fact', 'hours for those attending or hosting'),
    area: c(M2(15), 'm2 per person', 'ibc-1004', 'fact', 'tables and chairs; rows of seats are 10-15 sq ft (MBLC)'), min: A(60, 'm2', 'forty at tables'), support: c(0.1, 'share', 'bb103', 'fact', 'store at least 10% of a hall'), types: ['hallroom'] },
  quiet: { label: 'Quiet room', activity: 'religious', share: A(0.3, 'share of religious and spiritual hours', ''), dwell: c(1.41, 'h', 'atus-t1', 'fact', ''), area: c(M2(30), 'm2 per seat', 'mblc', 'fact', 'a lounge seat'), min: A(15, 'm2', ''), types: [], match: /\b(quiet|silent|still|nap|prayer|chapel|meditat)/i },
  sharedkitchen: { label: 'Shared kitchen (cooking together)', activity: 'cook', share: A(0.2, 'share of cooking hours', 'low 0.1, central 0.2, high 0.3'), shareBy: { low: 0.1, central: 0.2, high: 0.3 }, dwell: c(1.09, 'h', 'atus-t1', 'fact', ''),
    area: c(M2(50), 'm2 per cook', 'ibc-1004', 'fact', 'vocational rooms; BB103: a food room of 104 m2 for 24 is 4.3 m2 each'), min: c(30, 'm2', 'bb103', 'fact', 'the base of a full-service kitchen (p.33)'), types: ['sharedkitchen', 'kitchen'] },
  laundry: { label: 'Shared laundry', mode: 'rate', rate: { young: c(1 / 12.5, 'pairs per household', 'mla', 'fact', 'one pair per 10-15 units'), parent: c(1 / 10, 'pairs per household', 'mla', 'fact', 'one pair per 8-12 units'), elder: c(1 / 32.5, 'pairs per household', 'mla', 'fact', 'one pair per 25-40 units'), all: c(1 / 12.5, 'pairs per household', 'mla', 'fact', '') },
    scale: A(0.5, 'x', 'every home here has its own laundry room and robots carry the baskets: half the published ratio (low 0.25, high 1)'), scaleBy: { low: 0.25, central: 0.5, high: 1 }, area: A(6, 'm2 per washer and dryer pair', 'two machines, 1.2 m clear in front, a folding table'), min: A(12, 'm2', ''), types: ['sharedlaundry', 'laundry'] },
  growing: { label: 'Glasshouse and growing beds', activity: 'garden', share: A(0.3, 'share of gardening hours', 'the rest is on roofs, terraces and in the courts'), dwell: c(1.9, 'h', 'atus-t1', 'fact', ''), area: A(10, 'm2 per gardener', 'beds, benches and an aisle; not from a published standard'), min: A(30, 'm2', ''), types: ['growing'] },
  nursery: { label: 'Nursery', mode: 'head', ages: [0, 5], enrol: A(0.5, 'share of under-fives present', 'half the under-fives are in the nursery at its busiest; with parents at home it could be far lower'), enrolBy: { low: 0.3, central: 0.5, high: 0.8 },
    area: c(2.82, 'm2 per child', 'eyfs', 'derived', '3.5 m2 under two, 2.5 m2 at two, 2.3 m2 from three (para 3.83), for two, one and two year-groups'), support: A(0.3, 'share', 'sleep room, small toilets, kitchen, buggies'), min: c(55, 'm2', 'bb103', 'fact', 'a nursery playroom for 26'), types: ['nursery'] },
  classroom: { label: 'School and teaching rooms', mode: 'head', ages: [5, 12], enrol: A(1, 'share of five to elevens', 'all of them, if the school is in the building'), area: c(2.07, 'm2 per pupil', 'bb103', 'derived', '62 m2 for 30 (pp.16-18)'), min: c(55, 'm2', 'bb103', 'fact', 'one classroom'), types: ['classroom'] },
  play: { label: 'Play: parks, soft play, sky parks', mode: 'head', ages: [0, 18], enrol: c(1, 'every child', 'gla-play', 'fact', ''), area: c(10, 'm2 per resident child', 'gla-play', 'fact', 'paras 4.16 and 4.24; indoors or out'), min: c(100, 'm2', 'gla-play', 'fact', 'doorstep playable space, Table 4.6'), countsOutdoor: true, types: ['park', 'playground', 'playroom', 'skypark'] },
  clinic: { label: 'Clinic rooms', mode: 'rate', perThousand: c(5260 * 0.25 / 50 / (60 * 0.6), 'rooms per 1,000 people', 'hbn-11-01', 'derived', '5,260 contacts per 1,000 a year x 15 minutes, 50 weeks, 60 hours a week at 60% use: 0.73 rooms per 1,000'),
    elderFactor: A(2.5, 'x', 'older people see a clinician about two and a half times as often'), area: c(16, 'm2 per room', 'hbn-11-01', 'fact', 'paras 3.17-3.21'), support: A(0.5, 'share', 'waiting and a WC'), min: c(16, 'm2', 'hbn-11-01', 'fact', 'one room'), types: ['clinic'] },
  treatment: { label: 'Treatment rooms (massage, hair, feet)', activity: 'services', share: A(0.5, 'share of personal care services', ''), dwell: c(1.1, 'h', 'atus-a1', 'fact', ''), area: c(16, 'm2 per client', 'hbn-11-01', 'fact', 'a standard 16 m2 room'), min: c(12, 'm2', 'hbn-11-01', 'fact', 'the smaller standard room'), types: [], match: /\b(massage|treatment|hair|feet|physio room|therap)/i },
  guest: { label: 'Guest suites', mode: 'rate', nights: A(14, 'guest nights per household a year', 'low 6, central 14, high 30'), nightsBy: { low: 6, central: 14, high: 30 }, peakNights: A(3, 'x mean', 'weekends and holidays'), area: A(35, 'm2 per suite', 'a hotel room with its own bathroom; not from a published standard'), min: A(35, 'm2', ''), types: ['guestsuite', 'guest', 'bath'] },
  // drawn in the buildings, but with no demand standard that could be sourced: listed, not judged
  things: { label: 'Libraries of things, shops, markets', unsized: true, types: ['toollibrary', 'toylibrary', 'shop', 'market'] },
  care: { label: 'Care suite', unsized: true, types: ['care'] },
  backstage: { label: 'Dressing rooms and backstage', linked: true, area: c(4, 'm2 per performer', 'cv-theatre', 'fact', ''), unsized: true, types: ['dressing'] },
};
const TYPE_TO_ROOM = (() => { const m = {}; for (const [k, r] of Object.entries(ROOMS)) for (const t of r.types || []) m[t] = k; return m; })();
/** Which programme room a drawn space is: its declared `use`, else a name that says so, else its type. */
export function useOf(sp) {
  if (sp.use && ROOMS[sp.use]) return sp.use;
  const name = `${sp.name || ''}`;
  if (/black box|theatre|playhouse/i.test(name) && sp.type !== 'theatre') return 'theatre';
  if (sp.type === 'clinic' && ROOMS.treatment.match.test(name)) return 'treatment';
  if (sp.type === 'classroom' && /sew|workshop|studio|craft/i.test(name)) return 'workshop';
  if (sp.type === 'lounge' || sp.type === 'cowork' || sp.type === 'library') {
    for (const k of ['games', 'quiet']) if (ROOMS[k].match.test(name)) return k;
    if (sp.type === 'lounge' && /\b(read|book|paper|librar)/i.test(name)) return 'library';
  }
  if (sp.type === 'gym' && /studio|sprung|dance|yoga/i.test(name) && !/strength|gym/i.test(name)) return 'studio';
  return TYPE_TO_ROOM[sp.type] || null;
}

// ------------------------------------------------------------------ 3. the formula

/** The smallest n with P(Poisson(mean) <= n) >= q. */
export function poissonQuantile(mean, q = DESIGN_QUANTILE.value) {
  if (!(mean > 0)) return 0;
  if (mean > 400) return Math.ceil(mean + 1.645 * Math.sqrt(mean));
  let p = Math.exp(-mean), cum = p, n = 0;
  while (cum < q && n < 5000) { n++; p *= mean / n; cum += p; }
  return n;
}

/** A population is { young, parent, child, elder, all } head counts plus households. A bare number means that many of `opts.group` (default 'all'). */
export function population(p, group = 'all') {
  if (typeof p === 'number') return { young: 0, parent: 0, child: 0, elder: 0, all: 0, [group]: p, households: p };
  const out = { young: 0, parent: 0, child: 0, elder: 0, all: 0, households: 0, ...p };
  if (!out.households) out.households = Math.max(1, Math.round(out.young + out.elder / 2 + out.parent / 2 + out.all / 2.5));
  return out;
}
export const people = (pop) => pop.young + pop.parent + pop.child + pop.elder + pop.all;
const ADULTS = ['young', 'parent', 'elder', 'all'];
const pick = (o, by, scenario) => (by && by[scenario] != null ? by[scenario] : o.value);

/**
 * Peak simultaneous users of one kind of room.
 *   time mode:  users = sum over groups of  P x participation x visits x (dwell / open hours) x peak factor x affinity,
 *               where participation x visits x dwell = the activity's hours per person per day x the room's share of them;
 *               then the 95th percentile of a Poisson with that mean (small populations are lumpy).
 *   event mode: everyone who comes that day is there at once: P x participation x share.
 *   head mode:  resident children in the age band x the share present.
 *   rate mode:  per household (laundry pairs, guest suites) or per 1,000 people (clinic rooms).
 * opts: { scenario, group, affinity (a declared multiplier for a cohort that chose to live by this room), share, open }.
 */
export function demand(roomType, pop0, opts = {}) {
  const R = ROOMS[roomType];
  if (!R) throw new Error(`programme: unknown room type "${roomType}"`);
  const scenario = opts.scenario || 'central';
  const pop = population(pop0, opts.group);
  const affinity = opts.affinity ?? 1, open = opts.open ?? OPEN_HOURS.value;
  const out = { room: roomType, label: R.label, scenario, mode: R.mode || (R.linked ? 'linked' : R.unsized ? 'unsized' : 'time'), population: people(pop), households: pop.households, affinity, mean: 0, users: 0, unit: 'people', parts: [] };
  if (R.unsized || R.linked) return out;
  if (out.mode === 'head') {
    const [a, z] = R.ages, kids = pop.child * ((z - a) / 18), enrol = pick(R.enrol, R.enrolBy, scenario) * affinity;
    out.mean = kids * enrol; out.users = Math.ceil(out.mean - 1e-9); out.unit = 'children';
    out.parts.push({ group: 'child', P: pop.child, inBand: kids, present: enrol });
    return out;
  }
  if (out.mode === 'rate') {
    if (roomType === 'laundry') { let pairs = 0; for (const g of ADULTS) pairs += (g === 'parent' ? pop[g] / 2 : g === 'elder' ? pop[g] / 2.25 : g === 'all' ? pop[g] / 2.5 : pop[g]) * R.rate[g].value; out.mean = pairs * pick(R.scale, R.scaleBy, scenario) * affinity; out.unit = 'washer and dryer pairs'; }
    else if (roomType === 'guest') { out.mean = (pop.households * pick(R.nights, R.nightsBy, scenario) * affinity) / 365 * R.peakNights.value; out.unit = 'suites'; }
    else if (roomType === 'clinic') { out.mean = ((people(pop) - pop.elder) + pop.elder * R.elderFactor.value) / 1000 * R.perThousand.value * affinity; out.unit = 'rooms'; }
    out.users = Math.ceil(out.mean - 1e-9);
    return out;
  }
  const share = opts.share ?? pick(R.share, R.shareBy, scenario);
  const peak = (PEAK[R.activity] || PEAK.default).value;
  for (const g of [...ADULTS, 'child']) {
    if (!pop[g]) continue;
    const act = timeBudget(g, scenario).activities[R.activity];
    const hours = act.post * share * affinity; // hours per person per day in this kind of room
    const dwell = R.dwell.value, visits = hours / Math.max(1e-9, act.participation * dwell);
    const mean = out.mode === 'event' ? pop[g] * act.participation * share * affinity : (pop[g] * hours / open) * peak;
    out.parts.push({ group: g, P: pop[g], participation: act.participation, visits, dwell, open, peak: out.mode === 'event' ? 1 : peak, hours, mean });
    out.mean += mean;
  }
  out.users = out.mode === 'event' ? Math.ceil(out.mean - 1e-9) : poissonQuantile(out.mean);
  return out;
}

/**
 * Area the room needs: users x area per user + fixed, plus its support share, never less than the fixed minimum.
 * Returns { users, mean, perUser, raw, required, min, band: [0.85 x, 1.25 x], binding: 'demand' | 'minimum', perCapita (m2 per person served at this demand) }.
 */
export function requiredArea(roomType, pop0, opts = {}) {
  const R = ROOMS[roomType];
  const d = demand(roomType, pop0, opts);
  if (R.unsized || R.linked) return { ...d, required: null, band: null };
  const perUser = R.area.value, support = R.support ? R.support.value : 0, fixed = R.fixed ? R.fixed.value : 0, min = R.min ? R.min.value : 0;
  const users = opts.users ?? d.users;
  const raw = (users * perUser + fixed) * (1 + support);
  const required = Math.max(min, raw);
  // how many people it takes before demand, not the minimum, sets the size (for "who would fill this room?")
  const perHead = d.population ? (d.mean * perUser * (1 + support)) / d.population : 0;
  return { ...d, users, perUser, support, fixed, min, raw, required, binding: raw >= min ? 'demand' : 'minimum', band: [required * COMFORT.under.value, required * COMFORT.over.value], perHead };
}

/** low, central and high in one call. */
export const requiredAreas = (roomType, pop, opts = {}) => Object.fromEntries(SCENARIOS.map((s) => [s, requiredArea(roomType, pop, { ...opts, scenario: s })]));

/** Diversity: the peaks of different rooms do not coincide, and no more than PRESENT_CAP of the people can be in shared rooms at once. */
export function diversity(rows, served) {
  const sum = rows.filter((r) => r.mode === 'time').reduce((s, r) => s + r.mean, 0);
  const cap = served * PRESENT_CAP.value;
  return { sum, cap, factor: sum > cap && sum > 0 ? cap / sum : 1 };
}

// ------------------------------------------------------------------ 4. ratios between rooms

export const WATER_SHARE = c(1 / 1.76, 'share of a pool hall that is water', 'se-pools', 'derived', 'a 25 x 8.5 m tank in a 30 x 12.5 m hall');
export const CHANGED_AT_HOME = A(0.65, 'share', 'residents who come to a dry room (gym, studio, court, climbing) already changed: they live upstairs. Sport England allows 25-35% in public centres');
export const ROBED_FROM_HOME = A(0.5, 'share', 'residents who come down to the pools and sauna in a robe from their own flat, as hotel guests do; nobody from outside does');
/** The capacity of a wet or dry room as drawn (people at once), for the rooms that hang off it. `water` is measured tank area when the plan draws tanks. */
export function capacityOf(use, area, { water = null } = {}) {
  const R = ROOMS[use];
  if (!R || !R.area) return 0;
  if (use === 'pool') return (water ?? area * WATER_SHARE.value) / 3;
  return (area - (R.fixed ? R.fixed.value : 0)) / (1 + (R.support ? R.support.value : 0)) / R.area.value;
}
export const linkedRatios = {
  changing: { label: 'Changing to the pools, sauna and gym it serves', src: 'se-pools',
    formula: 'places = sum over wet rooms of (capacity x share who change here / hours per visit) / 4.5 changes per place per hour x 1.1, the same for dry rooms with their smaller share; area = places x 4.65 m2, at least 12 m2. Residents: half come to the water in a robe, 65% to a dry room already changed',
    turn: c(4.5, 'changes per place per hour', 'se-pools', 'fact', 'about 13 minutes to change, Table 7'), spare: c(1.1, 'x', 'se-pools', 'fact', '10% of places out of use'),
    wet: ['pool', 'spa', 'sauna'], dry: ['gym', 'studio', 'court', 'climbing'] },
  kitchen: { label: 'Kitchen to dining seats', src: 'bb103', formula: 'kitchen = 30 m2 + 0.08 m2 per seat x sittings (1.5)', base: c(30, 'm2', 'bb103', 'fact', 'p.33'), perDiner: c(0.08, 'm2 per diner', 'bb103', 'fact', 'p.33'), sittings: A(1.5, 'sittings per meal', '') },
  store: { label: 'Store to hall, court or studio', src: 'se-halls', formula: 'store = 12.5% of a ball court, 10% of a hall or studio', court: c(0.125, 'share', 'se-halls', 'fact', ''), hall: c(0.1, 'share', 'bb103', 'fact', 'pp.29-30; Sport England studios, p.28') },
  toilets: { label: 'Toilets to occupancy', src: 'ipc-2902', formula: 'one WC per 75 people in the shared rooms of a floor (the validator\'s `toilets` rule)', per: c(75, 'people per WC', 'ipc-2902', 'fact', '') },
  foyer: { label: 'Foyer and bar to seats', src: 'cv-theatre', formula: 'foyer, bar and café = 1 m2 per seat of the largest room', per: c(1, 'm2 per seat', 'cv-theatre', 'fact', '') },
  backstage: { label: 'Wings and dressing rooms to stage', src: 'cv-theatre', formula: 'wings = half the stage (2 x 2.5 m on a 10 m stage); dressing rooms = 4 m2 per performer', wings: c(0.5, 'share of stage', 'cv-theatre', 'derived', ''), dressing: c(4, 'm2 per performer', 'cv-theatre', 'fact', '') },
};

/** Changing places and area for a set of rooms: [{ use, area, water?, capacity? }]. */
export function changingFor(rooms, { residents = true } = {}) {
  const L = linkedRatios.changing;
  let places = 0;
  const parts = [];
  for (const r of rooms) {
    const wet = L.wet.includes(r.use), dry = L.dry.includes(r.use);
    if (!wet && !dry) continue;
    const cap = r.capacity ?? capacityOf(r.use, r.area, r), dwell = ROOMS[r.use].dwell.value;
    const visit = wet ? Math.max(dwell, 0.75) : dwell; // a sauna round is short but the visit is not
    const pl = (cap * (wet ? (residents ? 1 - ROBED_FROM_HOME.value : 1) : 1 - (residents ? CHANGED_AT_HOME.value : 0.3))) / visit / L.turn.value;
    parts.push({ ...r, capacity: cap, places: pl });
    places += pl;
  }
  places *= L.spare.value;
  const n = Math.ceil(places - 1e-9);
  return { places: n, area: Math.max(ROOMS.changing.min.value, n * ROOMS.changing.area.value), parts };
}
export const kitchenFor = (seats) => linkedRatios.kitchen.base.value + linkedRatios.kitchen.perDiner.value * seats * linkedRatios.kitchen.sittings.value;
export const storeFor = (use, area) => area * (use === 'court' ? linkedRatios.store.court.value : linkedRatios.store.hall.value);

// ------------------------------------------------------------------ 5. buildings

/** The resident groups of a resolved building (or of a part of it): head counts by group. */
export function groupsOf(model, { households = null, residents = null } = {}) {
  const sch = model.schedule;
  const H = households ?? sch.households, P = residents ?? sch.residents;
  const cohort = model.cohort || (model.civic ? 'all' : /famil/i.test(`${model.phase} ${model.id}`) || (H && P / H > 2.6) ? 'family' : /old|elder|garden house/i.test(`${model.phase} ${model.id} ${model.name}`) ? 'elder' : H && P / H > 1.6 ? 'elder' : 'young');
  const pop = { young: 0, parent: 0, child: 0, elder: 0, all: 0, households: H, cohort };
  if (cohort === 'family') { pop.parent = Math.min(P, 2 * H); pop.child = Math.max(0, P - pop.parent); }
  else if (cohort === 'all') pop.all = P;
  else pop[cohort] = P;
  return pop;
}
const scalePop = (pop, f) => ({ ...pop, young: pop.young * f, parent: pop.parent * f, child: pop.child * f, elder: pop.elder * f, all: pop.all * f, households: pop.households * f });

/**
 * Who a drawn space serves. `serves` is 'floor' | 'neighbourhood' | 'building' | 'public', or
 * { scope, households, people, catchment, group } (catchment: people from outside, on top of the residents).
 * Undeclared: the floor's own homes when the floor has homes, else the building; a civic building serves its declared catchment.
 */
export function servedBy(model, fl, sp) {
  const sch = model.schedule, base = groupsOf(model);
  const decl = sp.serves;
  const s = typeof decl === 'string' ? { scope: decl } : decl ? { ...decl } : null;
  const floorH = fl.units.filter((p) => p.isEntry).reduce((a, p) => a + p.base.households, 0), floorP = fl.units.filter((p) => p.isEntry).reduce((a, p) => a + p.base.occupants, 0);
  // undeclared: a small room on a floor of homes is taken to be that floor's own; anything larger, or wet, is the building's
  const scope = s ? s.scope || (s.catchment ? 'public' : 'building') : model.civic ? 'public' : floorH && sp.area <= 100 && !['pool', 'spa', 'sauna', 'changing'].includes(sp.type) && ROOMS[useOf(sp)]?.mode !== 'head' ? 'floor' : 'building';
  let pop, key, label;
  if (s && (s.households != null || s.people != null)) {
    const H = s.households ?? Math.max(1, Math.round((s.people / Math.max(1, sch.residents)) * sch.households)), P = s.people ?? (H / Math.max(1, sch.households)) * sch.residents;
    pop = groupsOf(model, { households: H, residents: P }); key = `${scope}:${H}:${Math.round(P)}`; label = `${H} households (${Math.round(P)} people)`;
  } else if (scope === 'floor') {
    pop = groupsOf(model, { households: floorH, residents: floorP }); key = `floor:${fl.id}`; label = floorH ? `this floor: ${floorH} homes, ${floorP} people` : 'this floor: no homes';
  } else if (scope === 'neighbourhood') {
    const nb = (model.neighbourhoods || []).find((n) => fl.levelList.some((l) => l >= n.levels[0] && l <= n.levels[1]));
    let H = 0, P = 0;
    if (nb) for (const f of model.floors) for (const l of f.levelList) if (l >= nb.levels[0] && l <= nb.levels[1]) for (const p of f.units) if (p.isEntry) { H += p.base.households; P += p.base.occupants; }
    if (!nb || !H) { pop = base; key = 'building'; label = `the building: ${sch.households} households (no neighbourhood is declared for this floor)`; }
    else { pop = groupsOf(model, { households: H, residents: P }); key = `nb:${nb.id}`; label = `${nb.name || nb.id}: ${H} households, ${P} people`; }
  } else { pop = base; key = 'building'; label = model.civic ? 'no residents' : `the building: ${sch.households} households, ${sch.residents} people`; }
  let catchment = s?.catchment ?? (scope === 'public' ? model.catchment ?? 0 : 0), inferred = false;
  if (!catchment && scope === 'public' && model.civic) { catchment = inferCatchment(audienceOf(model)); inferred = catchment > 0; }
  if (catchment) { pop = { ...pop, all: pop.all + catchment }; key += `+${catchment}`; label = people(pop) - catchment > 0 ? `${label} and ${catchment.toLocaleString('en-US')} people from outside` : `a catchment of ${catchment.toLocaleString('en-US')} people${inferred ? ` (what it takes to fill its ${audienceOf(model)} places; declare catchment on the building)` : ''}`; }
  return { scope, declared: !!decl, pop, key, label, affinity: s?.affinity ?? sp.affinity ?? 1 };
}

/** The largest audience a building is drawn for: building.audience, or the biggest declared occupancy of a theatre room. */
export function audienceOf(model) {
  if (model.audience) return model.audience;
  let m = 0;
  for (const fl of model.floors) for (const s of fl.spaces) if (s.cat === 'commons' && useOf(s) === 'theatre' && s.occupancy > m) m = s.occupancy;
  return m;
}
/** The people it takes to fill `seats` at a performance on an average day: seats / (share of people at an arts event that day x the room's share of them). */
export function inferCatchment(seats, scenario = 'central') {
  if (!seats) return 0;
  const a = timeBudget('all', scenario).activities.arts;
  return Math.round(seats / (a.participation * ROOMS.theatre.share.value) / 100) * 100;
}

const verdictOf = (ratio) => (ratio == null ? 'no standard' : ratio > COMFORT.error.value ? 'far too big' : ratio > COMFORT.over.value ? 'oversized' : ratio < 1 / COMFORT.error.value ? 'far too small' : ratio < COMFORT.under.value ? 'undersized' : 'fits');

/**
 * The drawn shared rooms of a resolved building against the maths. Rooms of one kind serving the same people are pooled:
 * their demand is one number, shared between them by area. Returns
 * { rows: [{ floor, id, name, use, serves, users, required, balanced, low, high, drawn, ratio, verdict, binding, fillsAt, n }], groups, linked, totals, undeclared, generosity }.
 * `required` is the absolute answer (the people's demand, or the minimum room). `balanced` keeps the proportions of demand but fills the area that
 * is drawn: every room sized by hours of use is multiplied by one generosity factor g (never below its minimum); rooms with a head-count or
 * per-household standard (nursery, school rooms, play, guest suites, clinic, laundry) are judged against the standard itself. Verdicts are on `balanced`.
 */
export function programmeReport(model, opts = {}) {
  const scenario = opts.scenario || 'central';
  const rows = [], pools = new Map(), undeclared = [];
  for (const fl of model.floors) {
    for (const sp of fl.spaces) {
      const use = useOf(sp);
      const outdoorPlay = sp.outdoor && use && ROOMS[use].countsOutdoor;
      if (sp.cat !== 'commons' && !outdoorPlay) continue;
      if (opts.filter && !opts.filter(sp, fl)) continue; // the tier report sizes residents' rooms and open rooms apart (tiers.js)
      const sv = servedBy(model, fl, sp);
      if (!sv.declared && sp.cat === 'commons') undeclared.push({ floor: fl.id, id: sp.id, name: sp.name });
      const R = use ? ROOMS[use] : null;
      const r = { floor: fl.id, floorName: fl.name, id: sp.id, name: sp.name, type: sp.type, use, label: R ? R.label : 'No programme type', serves: sv.label, scope: sv.scope, declared: sv.declared, n: fl.n, levels: fl.n, drawn: sp.area, outdoor: !!sp.outdoor, why: sp.programmeWhy || null, whyFrom: sp.programmeWhy ? sp.programmeWhyFrom || 'room' : null };
      rows.push(r);
      if (!R || R.unsized || R.linked) { r.verdict = R && R.linked ? 'linked' : 'no standard'; r.required = null; continue; }
      // a civic venue: only its performance rooms answer to the catchment; bars, kitchens and workshops serve the audience on the night (see the linked ratios)
      if (model.civic && use !== 'theatre' && !sv.declared) { r.verdict = 'serves the house'; r.required = null; continue; }
      const k = `${use}|${sv.key}|${sv.affinity}`;
      const pool = pools.get(k) || pools.set(k, { use, sv, rows: [], drawn: 0 }).get(k);
      pool.rows.push(r); pool.drawn += sp.area * r.n;
    }
  }
  // ---- the absolute answer (what the people need) and the balanced one (the same proportions, filling what is drawn)
  const groups = [];
  for (const pool of pools.values()) {
    const by = requiredAreas(pool.use, pool.sv.pop, { affinity: pool.sv.affinity });
    const q = by[scenario], R = ROOMS[pool.use];
    const times = pool.sv.scope === 'floor' ? Math.max(...pool.rows.map((r) => r.levels)) : 1; // a floor's own rooms repeat with the floor
    const perUser = R.area.value * (1 + (R.support ? R.support.value : 0));
    groups.push({ use: pool.use, label: R.label, mode: q.mode, serves: pool.sv.label, key: pool.sv.key, scope: pool.sv.scope, declared: pool.sv.declared, population: q.population, mean: q.mean, users: q.users, unit: q.unit,
      required: q.required, low: by.low.required, high: by.high.required, binding: q.binding, min: q.min, demandArea: q.mean * perUser, fixed: (R.fixed ? R.fixed.value : 0) * (1 + (R.support ? R.support.value : 0)), times,
      drawn: pool.drawn / times, drawnAll: pool.drawn, rooms: pool.rows, absolute: q.mode === 'head' || q.mode === 'rate', lowerOnly: !!R.countsOutdoor,
      fillsAt: q.perHead > 0 ? Math.round(pool.drawn / times / q.perHead) : null, why: pool.rows.map((r) => r.why).find(Boolean) || null, ...whyParts(pool.rows) });
  }
  // generosity: one factor g on every room sized by hours of use, so that they add up to what is drawn; a room never goes below its minimum
  const timed = groups.filter((g) => !g.absolute && !g.lowerOnly);
  const target = timed.reduce((s, g) => s + g.drawnAll, 0);
  const fill = (g) => timed.reduce((s, x) => s + Math.max(x.min, g * x.demandArea + x.fixed) * x.times, 0);
  let generosity = 1;
  // opts.absolute: judge every room against the people's need itself (the residents' tier), with no generosity
  if (!opts.absolute && timed.length && fill(1) < target) { let lo = 1, hi = 2; while (fill(hi) < target && hi < 1e6) hi *= 2; if (fill(hi) >= target) { for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (fill(mid) < target) lo = mid; else hi = mid; } generosity = hi; } }
  for (const g of groups) {
    g.balanced = g.absolute || g.lowerOnly ? g.required : Math.max(g.required, generosity * g.demandArea + g.fixed);
    g.absoluteRatio = g.drawn / g.required;
    // too small is judged against what the people need; too big against the room's fair share of what is drawn
    const small = g.absoluteRatio < COMFORT.under.value;
    g.ratio = small ? g.absoluteRatio : g.drawn / g.balanced;
    g.verdict = small ? verdictOf(g.absoluteRatio) : g.lowerOnly ? 'fits' : verdictOf(Math.max(1, g.ratio));
    for (const r of g.rooms) {
      const f = (r.drawn * r.n) / g.drawnAll * g.times / r.n; // this room's share of the pool, per level
      Object.assign(r, { users: g.users * f, mean: g.mean * f, unit: g.unit, required: g.required * f, balanced: g.balanced * f, low: g.low * f, high: g.high * f, ratio: g.ratio, absoluteRatio: g.absoluteRatio, verdict: g.verdict, binding: g.binding, pooled: g.rooms.length, fillsAt: g.fillsAt, absolute: g.absolute });
    }
    g.rooms = g.rooms.map((r) => ({ floor: r.floor, id: r.id, name: r.name, drawn: r.drawn, n: r.n }));
  }
  const linked = linkedReport(model);
  const sized = groups.filter((g) => !g.lowerOnly);
  const sch = model.schedule, H = Math.max(1, sch.households);
  const drawnSized = sized.reduce((s, g) => s + g.drawnAll, 0);
  const other = rows.filter((r) => r.required == null && !r.outdoor).reduce((s, r) => s + r.drawn * r.levels, 0);
  const sum = (k) => sized.reduce((s, g) => s + g[k] * g.times, 0);
  const required = sum('required');
  const totals = { households: sch.households, residents: sch.residents, commons: sch.total.commons, budget: sch.households ? BUDGET.value * sch.households : null, drawnSized, other, required, low: sum('low'), high: sum('high'), generosity,
    requiredPerHousehold: sch.households ? required / H : null, drawnPerHousehold: sch.households ? sch.total.commons / H : null,
    // how much of the budget the people's own demand takes up (rooms with no standard are taken as drawn)
    subscription: sch.households ? (required + other) / (BUDGET.value * H) : null, subscriptionLow: sch.households ? (sum('low') + other) / (BUDGET.value * H) : null, subscriptionHigh: sch.households ? (sum('high') + other) / (BUDGET.value * H) : null };
  const dist = (g) => Math.abs(Math.log(Math.max(1e-6, g.ratio)));
  return { scenario, absolute: !!opts.absolute, rows, groups: groups.sort((a, b) => dist(b) - dist(a)), linked, totals, undeclared, generosity };
}

/** Ratios between the rooms of each floor as drawn. Returns [{ rule, floor, of, need, have, ratio, verdict, msg }]. */
export function linkedReport(model) {
  const out = [];
  const tanks = (fl, sp) => { let w = 0; for (const it of fl.furniture || []) if (it.room === sp.id && /^(pool|hottub|plunge)/.test(it.kind)) w += it.w * it.d; return w || null; };
  for (const fl of model.floors) {
    const cs = fl.spaces.filter((s) => s.cat === 'commons' || s.cat === 'overhead').map((s) => ({ s, use: useOf(s) }));
    const of = (uses) => cs.filter((x) => uses.includes(x.use) && x.s.cat === 'commons');
    const add = (rule, ofRooms, need, have, haveRooms, extra = {}) => {
      const ratio = need > 0 ? have / need : null;
      const verdict = ratio == null || (extra.lowerOnly && ratio >= COMFORT.under.value) ? 'fits' : ratio > COMFORT.error.value ? 'far too big' : ratio > COMFORT.over.value ? 'oversized' : ratio < 1 / COMFORT.error.value ? 'far too small' : ratio < COMFORT.under.value ? 'undersized' : 'fits';
      out.push({ rule, floor: fl.id, floorName: fl.name, of: ofRooms.map((x) => `${x.s.name} (${Math.round(x.s.area)} m2)`), need, have, haveRooms: haveRooms.map((x) => `${x.s.name} (${Math.round(x.s.area)} m2)`), ratio, verdict, ...extra });
    };
    // changing against the wet and dry rooms of the floor
    const L = linkedRatios.changing, served = of([...L.wet, ...L.dry]), chg = of(['changing']);
    if (chg.length || of(L.wet).length) {
      const ch = changingFor(served.map((x) => ({ use: x.use, area: x.s.area, water: x.use === 'pool' ? tanks(fl, x.s) : null, capacity: x.s.occupancy != null && x.use !== 'pool' ? Math.min(x.s.occupancy, capacityOf(x.use, x.s.area)) : null })), { residents: !model.civic && !served.some((x) => x.s.zone === 'public') });
      if (served.length) add('changing', served, ch.area, chg.reduce((a, x) => a + x.s.area, 0), chg, { places: ch.places, parts: ch.parts });
    }
    // kitchen against seats
    const dine = of(['dining']), kit = cs.filter((x) => x.use === 'sharedkitchen');
    if (dine.length) {
      const seats = dine.reduce((a, x) => a + (x.s.occupancy ?? capacityOf('dining', x.s.area)), 0);
      add('kitchen', dine, kitchenFor(seats), kit.reduce((a, x) => a + x.s.area, 0), kit, { seats: Math.round(seats), lowerOnly: true });
    }
    // store against hall, court, studio
    const halls = of(['court', 'hall', 'studio']), stores = cs.filter((x) => x.s.type === 'store' || x.s.type === 'storage');
    if (halls.length) add('store', halls, halls.reduce((a, x) => a + storeFor(x.use, x.s.area), 0), stores.reduce((a, x) => a + x.s.area, 0), stores, { lowerOnly: true });
  }
  // foyer against the largest audience (a civic venue, or any floor with a theatre)
  const theatres = model.floors.flatMap((fl) => fl.spaces.filter((s) => useOf(s) === 'theatre' && s.cat === 'commons').map((s) => ({ s, fl })));
  if (theatres.length) {
    const seats = model.seatsDeclared || model.audience || Math.max(...theatres.map((x) => x.s.occupancy ?? capacityOf('theatre', x.s.area)));
    const foyers = model.floors.filter((fl) => fl.levelList.includes(0) || theatres.some((t) => t.fl === fl)).flatMap((fl) => fl.spaces.filter((s) => s.cat === 'commons' && ['cafe', 'lounge'].includes(useOf(s)) || (s.cat === 'circulation' && s.type === 'lobby')).map((s) => ({ s })));
    const have = foyers.reduce((a, x) => a + x.s.area, 0), need = seats * linkedRatios.foyer.per.value, ratio = have / need;
    out.push({ rule: 'foyer', floor: 'building', floorName: 'Building', of: [`largest audience ${Math.round(seats)}`], need, have, haveRooms: foyers.map((x) => `${x.s.name} (${Math.round(x.s.area)} m2)`), ratio, verdict: ratio < 0.5 ? 'far too small' : ratio < COMFORT.under.value ? 'undersized' : 'fits', lowerOnly: true, seats });
  }
  return out;
}

/** The default menu for a cohort, in the order rooms are given up when the budget is short. */
export const MENU = {
  young: ['dining', 'sharedkitchen', 'cafe', 'lounge', 'gym', 'laundry', 'workshop', 'cowork', 'library', 'guest', 'music', 'studio', 'games', 'quiet', 'growing', 'sauna', 'spa', 'hall', 'climbing', 'cinema', 'treatment', 'pool', 'court', 'theatre', 'clinic'],
  family: ['play', 'nursery', 'classroom', 'dining', 'sharedkitchen', 'lounge', 'library', 'laundry', 'guest', 'cafe', 'workshop', 'hall', 'music', 'gym', 'growing', 'cowork', 'games', 'studio', 'court', 'pool', 'quiet', 'clinic', 'climbing', 'sauna', 'spa', 'cinema', 'treatment', 'theatre'],
  elder: ['dining', 'lounge', 'cafe', 'clinic', 'gym', 'guest', 'library', 'growing', 'sharedkitchen', 'workshop', 'quiet', 'treatment', 'hall', 'spa', 'sauna', 'laundry', 'music', 'studio', 'games', 'pool', 'cowork', 'cinema', 'court', 'climbing', 'theatre'],
};
MENU.all = MENU.young;
/** Rooms worth building only when this many people would be in them at the peak hour on average (else the room stands empty). */
export const VIABLE = A(0.5, 'people present on average at the peak hour', 'below this a room of its own is not proposed; the activity shares another room');

/**
 * A balanced programme for a building's residents. `building` is a resolved model, or { households, residents, cohort } / a population.
 * For each room on the cohort's menu: demand at the scenario, the area it needs (with its linked changing rooms, kitchens and stores),
 * and whether it is viable. Rooms are added in menu order until the 185.81 m2 per household is spent; what is left over or left out is listed.
 * Returns { rows, linked, total, budget, perHousehold, fit: 'under' | 'over' | 'fits', slack, dropped, byScenario: { low, central, high } }.
 */
export function proposeProgramme(building, opts = {}) {
  const pop = building.schedule ? groupsOf(building) : building.cohort || building.households ? (() => { const H = building.households, P = building.residents ?? H; const m = { id: '', phase: '', name: '', cohort: building.cohort, schedule: { households: H, residents: P } }; return groupsOf(m); })() : population(building);
  const cohort = pop.cohort || (pop.child ? 'family' : pop.elder ? 'elder' : pop.all ? 'all' : 'young');
  const budget = opts.budget ?? BUDGET.value * pop.households;
  const one = (scenario) => {
    const rows = [];
    for (const use of MENU[cohort]) {
      const q = requiredArea(use, pop, { scenario, affinity: opts.affinity?.[use] ?? 1 });
      const viable = q.mode !== 'time' ? q.mean >= (q.mode === 'event' ? 20 : 0.5) || q.mode === 'head' && q.mean >= 1 : q.mean >= VIABLE.value;
      rows.push({ use, label: ROOMS[use].label, mode: q.mode, mean: q.mean, users: q.users, unit: q.unit, required: q.required, binding: q.binding, viable, perHead: q.perHead, fillsAt: q.perHead > 0 ? Math.round(q.min / q.perHead) : null });
    }
    const dv = diversity(rows.filter((r) => r.viable).map((r) => ({ mode: r.mode, mean: r.mean })), people(pop));
    const inRows = rows.filter((r) => r.viable);
    const linked = [];
    const ch = changingFor(inRows.filter((r) => [...linkedRatios.changing.wet, ...linkedRatios.changing.dry].includes(r.use)).map((r) => ({ use: r.use, capacity: r.users })));
    if (inRows.some((r) => linkedRatios.changing.wet.includes(r.use))) linked.push({ use: 'changing', label: ROOMS.changing.label, required: ch.area, places: ch.places });
    const dine = inRows.find((r) => r.use === 'dining');
    if (dine) linked.push({ use: 'kitchen', label: 'Kitchen for the dining room', required: kitchenFor(dine.users) });
    const wcPeople = inRows.filter((r) => r.mode === 'time' || r.mode === 'event').reduce((s, r) => s + r.users, 0);
    let total = 0;
    const kept = [], dropped = [];
    for (const r of [...inRows, ...linked]) { if (total + r.required <= budget + 1e-6) { kept.push(r); total += r.required; } else dropped.push(r); }
    return { scenario, rows, kept, linked, dropped, notViable: rows.filter((r) => !r.viable), total, wcs: Math.max(1, Math.ceil(wcPeople / linkedRatios.toilets.per.value)), diversity: dv,
      perHousehold: total / pop.households, demandOnly: rows.filter((r) => r.viable).reduce((s, r) => s + Math.min(r.required, (r.users || 0) * (ROOMS[r.use].area?.value || 0) * (1 + (ROOMS[r.use].support?.value || 0)) + (ROOMS[r.use].fixed?.value || 0)), 0) };
  };
  const byScenario = Object.fromEntries(SCENARIOS.map((s) => [s, one(s)]));
  const cur = byScenario[opts.scenario || 'central'];
  const need = cur.kept.reduce((s, r) => s + r.required, 0) + cur.dropped.reduce((s, r) => s + r.required, 0);
  return { cohort, population: pop, budget, budgetPerHousehold: budget / pop.households, ...cur, need, needPerHousehold: need / pop.households, slack: budget - need,
    fit: need > budget * 1.02 ? 'over' : need < budget * 0.98 ? 'under' : 'fits', share: need / budget, byScenario };
}

/** Every constant in this module, flattened, for the tests and for SCHEMA.md. */
export function constants() {
  const out = [];
  const walk = (o, path) => {
    if (!o || typeof o !== 'object' || o instanceof RegExp) return;
    if ('value' in o && 'src' in o && 'kind' in o) { out.push({ path, ...o }); return; }
    for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
  };
  walk({ BUDGET, COMFORT, SCENARIO, PEAK, OPEN_HOURS, PRESENT_CAP, DESIGN_QUANTILE, SPORT_SHARE, ROOMS, WATER_SHARE, CHANGED_AT_HOME, ROBED_FROM_HOME, linkedRatios, VIABLE }, '');
  for (const [k, v] of Object.entries(ATUS_ALL)) out.push({ path: `ATUS_ALL.${k}`, value: v.h, unit: 'h per day', src: v.src, kind: v.src === 'assumption' ? 'assumption' : 'fact' });
  return out;
}

// ------------------------------------------------------------------ 6. the report as text and as HTML

const f0 = (v) => (v == null ? '-' : v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 100 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString());
const escH = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
/**
 * A stated reason for a size (programmeWhy) belongs to a room, its floor or the whole building. The room's own is printed beside it; a
 * floor's or the building's is the same sentence for every room it covers, so it is printed once, under the table (it was printed beside
 * every residents' room on the floor). Returns { whyOwn, whyShared: [{ from, floor, floorName, why }] } for a list of rows.
 */
export function whyParts(rows) {
  const own = rows.find((r) => r.why && (r.whyFrom || 'room') === 'room');
  const shared = [];
  for (const r of rows) if (r.why && r.whyFrom && r.whyFrom !== 'room' && !shared.some((q) => q.why === r.why && q.floor === r.floor)) shared.push({ from: r.whyFrom, floor: r.floor, floorName: r.floorName, why: r.why });
  return { whyOwn: own ? own.why : null, whyShared: shared };
}
/** The reasons stated once for a floor or the building, gathered from report lines: [{ where, why }], one per distinct reason. */
export function sharedWhys(lines) {
  const by = new Map();
  for (const l of lines) for (const q of l.whyShared || []) {
    const e = by.get(q.why) || by.set(q.why, { why: q.why, building: false, floors: [] }).get(q.why);
    if (q.from === 'building') e.building = true; else if (!e.floors.includes(q.floorName)) e.floors.push(q.floorName);
  }
  return [...by.values()].map((e) => ({ why: e.why, where: e.building ? 'the whole building' : e.floors.join('; ') }));
}
/** One line per kind of room and the people it serves: the pooled rows of a report, largest area first. */
export function reportLines(report) {
  return report.groups.slice().sort((a, b) => b.drawnAll - a.drawnAll).map((g) => ({
    room: g.rooms.length > 1 ? `${g.label} (${g.rooms.length} rooms${g.times > 1 ? `, on each of ${g.times} floors` : ''})` : `${g.rooms[0].name}${g.times > 1 ? ` (on each of ${g.times} floors)` : ''}`,
    names: g.rooms.map((r) => r.name), use: g.use, serves: g.serves, declared: g.declared, users: g.users, mean: g.mean, unit: g.unit, required: g.required, low: g.low, high: g.high, balanced: g.balanced, drawn: g.drawn,
    ratio: g.ratio, absoluteRatio: g.absoluteRatio, verdict: g.verdict, binding: g.binding, fillsAt: g.fillsAt, why: g.why, whyOwn: 'whyOwn' in g ? g.whyOwn : g.why, whyShared: g.whyShared || [],
  }));
}
/** The programme report as plain text (check.mjs). */
export function programmeText(report, { max = 60 } = {}) {
  const t = report.totals, lines = [];
  const pad = (s, n) => String(s).padEnd(n).slice(0, n), num = (v, n = 8) => String(f0(v)).padStart(n);
  lines.push(`Does the space fit the people? (${report.scenario} demand; generosity ${f0(report.generosity)}x)`);
  if (t.budget) lines.push(`  budget ${f0(t.budget)} m2 (${BUDGET.value} x ${t.households} households); the people's demand asks for ${f0(t.required)} m2 (low ${f0(t.low)}, high ${f0(t.high)}) in rooms with a standard, plus ${f0(t.other)} m2 drawn in rooms with none: ${Math.round(t.subscription * 100)}% of the budget (${f0(t.requiredPerHousehold)} m2 per household against ${BUDGET.value})`);
  lines.push(`  ${pad('room', 44)} ${pad('serves', 30)} ${'peak'.padStart(6)} ${'need m2'.padStart(8)} ${'share m2'.padStart(8)} ${'drawn m2'.padStart(8)} ${'ratio'.padStart(6)}  verdict`);
  for (const r of reportLines(report).slice(0, max)) lines.push(`  ${pad(r.room, 44)} ${pad(r.serves, 30)} ${num(r.users, 6)} ${num(r.required)} ${num(r.balanced)} ${num(r.drawn)} ${String(Math.round(r.ratio * 100) / 100).padStart(6)}  ${r.verdict}${r.whyOwn ? ' (by choice: ' + r.whyOwn + ')' : ''}${r.declared ? '' : ' *'}`);
  if (report.undeclared.length) lines.push(`  * who the room serves is inferred, not declared (${report.undeclared.length} rooms)`);
  for (const q of sharedWhys(reportLines(report))) lines.push(`  by choice, for ${q.where}: ${q.why}`);
  for (const l of report.linked) lines.push(`  linked ${pad(l.rule, 9)} ${pad(l.floorName, 30)} needs ${num(l.need, 7)} m2, has ${num(l.have, 7)} m2  ${l.verdict}`);
  return lines.join('\n');
}
/** The reasons stated once for a floor or the building, as a short list under a table ('' when there are none). */
export function whyNotesHtml(lines) {
  const w = sharedWhys(lines);
  return w.length ? `<ul class="prog__why">${w.map((q) => `<li><strong>By choice, for ${escH(q.where)}:</strong> ${escH(q.why)}</li>`).join('')}</ul>` : '';
}
/** The programme report as an HTML fragment: a collapsible section with one row and a pair of bars per kind of room. */
export function programmeHtml(report, { id = 'b', tiers = null } = {}) {
  const t = report.totals, rows = reportLines(report);
  const cls = (v) => (v === 'fits' ? 'ok' : /far/.test(v) ? 'bad' : 'warn');
  if (tiers) {
    // the two kinds of shared space (tiers.js makes the body): residents' rooms against the residents, open rooms against their catchments
    const okOpen = tiers.open.filter((v) => v.verdict === 'fits').length;
    let h = `<details class="prog prog--tiers" id="prog-${escH(id)}" open><summary><span class="prog__q">Does the space fit the people?</span><span class="prog__a">${rows.filter((r) => r.verdict === 'fits').length} of ${rows.length} kinds of residents' room fit the residents · ${tiers.answer ? escH(tiers.answer) : `${okOpen} of ${tiers.open.length} open venues fit their catchment`}</span></summary>`;
    h += `<p class="sec-lede">A residents' room is sized from the hours the people who live here would spend in it: people served &times; share doing the activity that day &times; visits &times; (hours per visit &divide; 16 open hours) &times; a peak factor, then the space each person needs, never less than the smallest room of its kind. Hours are the American Time Use Survey 2025 at the <strong>high</strong> case (a tenth of paid work left, robots doing the chores, a quarter of television time moved out of the flat). An open room is sized from visits: the people in its catchment &times; the city model's visits per person a year &times; its post-scarcity multiplier, against what a venue of its kind takes in comfort in a day.${tiers.answer ? ' Under phase H6 a neighbourhood venue is a whole standard venue of that model, and a long-tail venue is sized from a published space standard for what it holds.' : ''}</p>`;
    h += tiers.html;
    if (report.linked.length) {
      h += `<div class="table-scroll" tabindex="0" role="region" aria-label="Rooms that depend on each other"><table class="sched prog__table"><caption>Rooms that depend on each other</caption><thead><tr><th scope="col">Rule</th><th scope="col">Floor</th><th scope="col">For</th><th scope="col" class="num">Needs</th><th scope="col" class="num">Drawn</th><th scope="col">Verdict</th></tr></thead><tbody>`;
      for (const l of report.linked) h += `<tr><th scope="row">${escH(linkedRatios[l.rule].label)}</th><td>${escH(l.floorName)}</td><td>${escH(l.of.join(', ')).replace(/ m2\)/g, ' m&sup2;)')}</td><td class="num">${f0(l.need)}</td><td class="num">${f0(l.have)}</td><td><span class="prog__v ${cls(l.verdict)}">${escH(l.verdict)}</span></td></tr>`;
      h += '</tbody></table></div>';
    }
    return h + '</details>';
  }
  let h = `<details class="prog" id="prog-${escH(id)}"><summary><span class="prog__q">Does the space fit the people?</span><span class="prog__a">${rows.filter((r) => r.verdict === 'fits').length} of ${rows.length} kinds of room fit${t.budget ? ` · the people's demand is ${Math.round(t.subscription * 100)}% of the shared budget` : ''}</span></summary>`;
  h += `<p class="sec-lede">Each shared room is sized from who uses it: people served &times; share doing the activity that day &times; visits &times; (hours per visit &divide; 16 open hours) &times; a peak factor, then the space each person needs, never less than the smallest room of its kind. Hours come from the American Time Use Survey 2025, with paid work cut to a fifth and the freed hours spent as people who do not work spend theirs, television left out (the central case). <strong>Need</strong> is that answer. <strong>Share</strong> spreads what is drawn across the rooms in the same proportions. The dark bar is what is drawn; the light bar is its share.</p>`;
  if (t.budget) h += `<p class="prog__sum">Budget ${f0(t.budget)} m&sup2; (${BUDGET.value} m&sup2; &times; ${t.households} households). Demand: ${f0(t.required + t.other)} m&sup2; at central (${f0(t.low + t.other)} low, ${f0(t.high + t.other)} high), which is ${f0((t.required + t.other) / Math.max(1, t.households))} m&sup2; per household: the budget is ${f0(1 / Math.max(1e-9, t.subscription))} times what the people's own use asks for.</p>`;
  h += `<div class="table-scroll" tabindex="0" role="region" aria-label="Rooms against the people they serve"><table class="sched prog__table"><caption>Rooms against the people they serve (m&sup2;)</caption><thead><tr><th scope="col">Room</th><th scope="col">Serves</th><th scope="col" class="num">At the peak</th><th scope="col" class="num">Need</th><th scope="col" class="num">Share</th><th scope="col" class="num">Drawn</th><th scope="col">Drawn against share</th><th scope="col">Verdict</th></tr></thead><tbody>`;
  for (const r of rows) {
    const m = Math.max(r.drawn, r.balanced, 1e-9), wd = Math.max(1, Math.round((r.drawn / m) * 100)), wb = Math.max(1, Math.round((r.balanced / m) * 100));
    h += `<tr><th scope="row">${escH(r.room)}${r.declared ? '' : ' <span class="tag" title="who it serves is inferred from its floor and size">inferred</span>'}</th><td>${escH(r.serves)}</td><td class="num">${f0(r.users)} <small>${escH(r.unit)}</small></td><td class="num">${f0(r.required)}</td><td class="num">${f0(r.balanced)}</td><td class="num">${f0(r.drawn)}</td>`
      + `<td><span class="prog__bars" role="img" aria-label="drawn ${f0(r.drawn)} square metres, share ${f0(r.balanced)}"><i class="d" style="width:${wd}%"></i><i class="s" style="width:${wb}%"></i></span></td><td><span class="prog__v ${cls(r.verdict)}">${escH(r.verdict)}</span> <small>&times;${Math.round(r.ratio * 100) / 100}${r.whyOwn ? ' · by choice: ' + escH(r.whyOwn) : ''}</small></td></tr>`;
  }
  h += '</tbody></table></div>' + whyNotesHtml(rows);
  if (report.linked.length) {
    h += `<div class="table-scroll" tabindex="0" role="region" aria-label="Rooms that depend on each other"><table class="sched prog__table"><caption>Rooms that depend on each other</caption><thead><tr><th scope="col">Rule</th><th scope="col">Floor</th><th scope="col">For</th><th scope="col" class="num">Needs</th><th scope="col" class="num">Drawn</th><th scope="col">Verdict</th></tr></thead><tbody>`;
    for (const l of report.linked) h += `<tr><th scope="row">${escH(linkedRatios[l.rule].label)}</th><td>${escH(l.floorName)}</td><td>${escH(l.of.join(', ')).replace(/ m2\)/g, ' m&sup2;)')}</td><td class="num">${f0(l.need)}</td><td class="num">${f0(l.have)}</td><td><span class="prog__v ${cls(l.verdict)}">${escH(l.verdict)}</span></td></tr>`;
    h += '</tbody></table></div>';
  }
  return h + '</details>';
}
