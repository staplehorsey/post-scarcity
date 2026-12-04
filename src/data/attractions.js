// Large public recreation for the megacity: real things today, scaled to what a
// post-scarcity city of 341.8 million could afford. Research notes: docs/research/attractions.md
//
// Units: areas in hectares. Acre figures are converted exactly with 1 acre = 0.404686 ha.
// perCapitaCountFor341M: the city houses the whole US population, so today's per-capita
// rate applied to 341.8 M people gives back today's US count. simCount is a legible
// "smattering" of flagship-size instances, not the full count.
// null = no figure found in a source that was opened (see the research note).

const ac = (acres) => Math.round(acres * 0.404686 * 100) / 100;

export const CITY_POPULATION = 341.8e6;
export const CITY_LAND_KM2 = 11600;

export const ATTRACTIONS = [
  {
    id: 'safari',
    name: 'Open-range safari park',
    glyph: 'zoo',
    footprintHa: 1450, // San Diego Zoo Safari Park (728 ha) x2
    simCount: 6,
    usToday: { count: 229, annualVisits: 209e6, src: 'aza-stats' }, // AZA-accredited US facilities; visits are AZA-wide (12 countries)
    perCapitaCountFor341M: 229,
    references: [
      { name: 'San Diego Zoo Safari Park', areaHa: ac(1800), annualVisitors: 1.6e6, src: 'wp-safari-park' },
      { name: 'The Wilds, Ohio', areaHa: ac(9154), annualVisitors: 100000, src: 'wp-the-wilds' },
    ],
    placement: { nearWater: 0.3, onHills: 0.5, atCityEdge: 0.9, nearCore: 0.0, needsFlat: 0.3, minSpacingKm: 30 },
    blurb: 'Herds roam open grassland the size of a small town, and visitors cross it by tram, on foot and on raised walkways.',
    whyNotNow: 'An open-range park needs land by the square kilometre: San Diego Zoo Safari Park covers 1,800 acres and the whole country has only 229 AZA-accredited zoos and aquariums, about one per 1.5 million people. Inside a city that much land is priced for building, so the big ones sit well out of town.',
    underground: false,
  },
  {
    id: 'theme-park',
    name: 'Theme park resort',
    glyph: 'coaster',
    footprintHa: 1200, // four Magic Kingdom-size gates (4 x 43 ha) inside a wooded buffer; about 1/9 of the Walt Disney World property
    simCount: 6,
    usToday: { count: 1273, annualVisits: 300e6, src: 'bls-amusement' }, // visits: IAAPA forecast for North America, 2024 (src 'iaapa-2024')
    perCapitaCountFor341M: 1273,
    references: [
      { name: 'Walt Disney World Resort (whole property)', areaHa: ac(27000), annualVisitors: 49.102e6, src: 'wp-wdw' },
      { name: 'Magic Kingdom (one gate)', areaHa: ac(107), annualVisitors: 17.836e6, src: 'wp-magic-kingdom' },
    ],
    placement: { nearWater: 0.4, onHills: 0.1, atCityEdge: 0.7, nearCore: 0.1, needsFlat: 0.9, minSpacingKm: 25 },
    blurb: 'Several ride parks around a lake and a forest, reached by train and free at the gate.',
    whyNotNow: 'Walt Disney World holds about 27,000 acres and draws some 49 million visits a year, and it is one company\'s private estate with a ticket booth. A public resort on that scale next to where people live would need land and upkeep that no city budget carries today.',
    underground: false,
  },
  {
    id: 'glasshouse',
    name: 'Botanical garden under glass',
    glyph: 'glasshouse',
    footprintHa: 260, // Kew (132 ha) x2, with about 20 ha under glass (Eden Project biomes, 2.2 ha, x9)
    simCount: 24,
    usToday: { count: 500, annualVisits: 134586870, src: 'apga-impact' }, // APGA member institutions (src 'wp-apga'); a few are outside the US
    perCapitaCountFor341M: 500,
    references: [
      { name: 'Royal Botanic Gardens, Kew', areaHa: ac(326), annualVisitors: 2250355, src: 'wp-kew' },
      { name: 'Eden Project (two biomes only)', areaHa: 2.21, annualVisitors: 1010095, src: 'wp-eden' },
      { name: 'Gardens by the Bay, Singapore', areaHa: 105, annualVisitors: 6.4e6, src: 'wp-gardens-bay' },
    ],
    placement: { nearWater: 0.5, onHills: 0.3, atCityEdge: 0.2, nearCore: 0.7, needsFlat: 0.4, minSpacingKm: 12 },
    blurb: 'A garden of every climate, with rainforest, desert and alpine meadow under glass domes you can walk through in winter.',
    whyNotNow: 'Gardens by the Bay cost about S$1.035 billion to build, land not included, and about $58 million a year to run, of which $28 million goes on the cooled conservatories alone. Very few cities can keep even one such glasshouse going.',
    underground: false,
  },
  {
    id: 'marine-lagoon',
    name: 'Aquarium and marine lagoon',
    glyph: 'aquarium',
    footprintHa: 120, // Georgia Aquarium covered space (5.1 ha) x4 in halls, plus a 100 ha open tidal lagoon
    simCount: 12,
    usToday: { count: 65, annualVisits: null, src: 'aza-stats' }, // 56 aquariums + 9 combined zoo-aquariums, AZA-wide; no aquarium-only visit total found
    perCapitaCountFor341M: 65,
    references: [
      { name: 'Georgia Aquarium (covered space at opening)', areaHa: 5.11, annualVisitors: 2.9e6, src: 'wp-georgia-aquarium' },
      { name: 'Monterey Bay Aquarium (floor space)', areaHa: 2.99, annualVisitors: 2.08e6, src: 'wp-monterey' },
    ],
    placement: { nearWater: 1.0, onHills: 0.0, atCityEdge: 0.2, nearCore: 0.6, needsFlat: 0.6, minSpacingKm: 20 },
    blurb: 'A sheltered sea lagoon with reefs and kelp you can snorkel in, and deep-water halls beside it for the animals that need them.',
    whyNotNow: 'Georgia Aquarium holds more than 11 million gallons and opened only because one donor gave $250 million. Tanks that size are rare gifts today, and a living lagoon open to the public costs still more to keep clean.',
    underground: false,
  },
  {
    id: 'surf-lagoon',
    name: 'Surf lagoon and city beach',
    glyph: 'wave',
    footprintHa: 80, // The Wave, Bristol site (28 ha) x3; about 12 Tropical Islands halls (6.6 ha) of water and sand
    simCount: 40,
    usToday: { count: 1222, annualVisits: null, src: 'hn-waterparks' }, // waterparks, US and Canada together, Feb 2024
    perCapitaCountFor341M: 1222,
    references: [
      { name: 'Tropical Islands, Germany (dome floor)', areaHa: 6.6, annualVisitors: 1.2e6, src: 'tropical-islands' },
      { name: 'The Wave, Bristol (site; lagoon 300 m x 100 m)', areaHa: ac(70), annualVisitors: null, src: 'wp-the-wave' },
    ],
    placement: { nearWater: 0.8, onHills: 0.0, atCityEdge: 0.2, nearCore: 0.5, needsFlat: 0.9, minSpacingKm: 8 },
    blurb: 'A warm freshwater bay with machine-made surf at one end and a sandy swimming beach at the other.',
    whyNotNow: 'A single wave lagoon costs an estimated 25 to 40 million euros to develop, and Tropical Islands needs about 1.25 million paying visitors a year to break even. That is why surf pools today are small, ticketed and rare.',
    underground: false,
  },
  {
    id: 'rewilded-reserve',
    name: 'Rewilded reserve',
    glyph: 'reserve',
    footprintHa: 3200, // half of Rocky Mountain Arsenal NWR (6,470 ha)
    simCount: 3,
    usToday: { count: 101, annualVisits: 67.03e6, src: 'fws-refuges' }, // urban wildlife refuges; visits are for the whole refuge system (570+ refuges)
    perCapitaCountFor341M: 101,
    references: [
      { name: 'Rocky Mountain Arsenal National Wildlife Refuge, Denver', areaHa: ac(15988), annualVisitors: 950000, src: 'wp-rocky-arsenal' },
      { name: 'Rouge National Urban Park, Toronto', areaHa: 7910, annualVisitors: null, src: 'wp-rouge' },
    ],
    placement: { nearWater: 0.7, onHills: 0.6, atCityEdge: 0.6, nearCore: 0.0, needsFlat: 0.0, minSpacingKm: 40 },
    blurb: 'Wild land left alone inside the city, with bison, wetlands and night skies, and only footpaths and boardwalks through it.',
    whyNotNow: 'Denver has a 15,988-acre refuge 8 miles from downtown only because the land was a chemical weapons plant, and cleaning it up cost $2.1 billion. Cities almost never get to set aside that much ground on purpose.',
    underground: false,
  },
  {
    id: 'stadium-grounds',
    name: 'Grand stadium and festival grounds',
    glyph: 'stadium',
    footprintHa: 300, // SoFi Stadium district (121 ha) x2.5: a 100,000-seat bowl plus a festival meadow half the size of Glastonbury
    simCount: 10,
    usToday: { count: 30, annualVisits: 18770950, src: 'wp-nfl-stadiums' }, // NFL stadiums; 2025 regular-season home attendance (src 'espn-nfl-2025')
    perCapitaCountFor341M: 30,
    references: [
      { name: 'SoFi Stadium and Hollywood Park, Inglewood', areaHa: ac(298), annualVisitors: null, src: 'wp-sofi' },
      { name: 'Glastonbury Festival, Worthy Farm', areaHa: ac(1500), annualVisitors: 210000, src: 'wp-glastonbury' },
    ],
    placement: { nearWater: 0.2, onHills: 0.0, atCityEdge: 0.4, nearCore: 0.5, needsFlat: 1.0, minSpacingKm: 20 },
    blurb: 'A great bowl for games and concerts set in a meadow that turns into a festival town a few weeks a year.',
    whyNotNow: 'SoFi Stadium cost about $5.5 billion, the most ever spent on a stadium, and the whole country has 30 NFL grounds. Glastonbury needs 1,500 acres of farmland for a single weekend, which no city keeps free.',
    underground: false,
  },
  {
    id: 'dark-sky',
    name: 'Observatory and dark-sky park',
    glyph: 'telescope',
    footprintHa: 1200, // Griffith Park scale (1,220 ha): a lights-out bowl in the hills, about 36 Cherry Springs
    simCount: 4,
    usToday: { count: 99, annualVisits: null, src: 'wp-dark-sky' }, // DarkSky-certified places in the US, counted from the list (approximate)
    perCapitaCountFor341M: 99,
    references: [
      { name: 'Griffith Observatory and Griffith Park, Los Angeles', areaHa: ac(3015), annualVisitors: 1.6e6, src: 'griffith-about' },
      { name: 'Cherry Springs State Park, Pennsylvania', areaHa: ac(82), annualVisitors: 52229, src: 'wp-cherry-springs' },
    ],
    placement: { nearWater: 0.0, onHills: 1.0, atCityEdge: 0.9, nearCore: 0.0, needsFlat: 0.0, minSpacingKm: 40 },
    blurb: 'A hilltop observatory with public telescopes, in a valley where the city agrees to keep its lights off.',
    whyNotNow: 'Griffith Observatory welcomes 1.6 million people a year but sits under the glow of Los Angeles, while a truly dark site such as Cherry Springs is 82 acres deep in rural Pennsylvania. Only about 99 places in the country are certified dark, nearly all far from where people live.',
    underground: false,
  },
  {
    id: 'canyon-park',
    name: 'Climbing and canyon park',
    glyph: 'climb',
    footprintHa: 500, // U.S. National Whitewater Center scale (526 ha)
    simCount: 8,
    usToday: { count: 700, annualVisits: null, src: 'cbj-gyms' }, // "nearly 700" commercial climbing gyms
    perCapitaCountFor341M: 700,
    references: [
      { name: 'U.S. National Whitewater Center, Charlotte', areaHa: ac(1300), annualVisitors: null, src: 'wp-usnwc' },
      { name: 'Red Rock Canyon National Conservation Area, Nevada', areaHa: ac(197349), annualVisitors: 3e6, src: 'wp-red-rock-canyon' },
    ],
    placement: { nearWater: 0.5, onHills: 1.0, atCityEdge: 0.5, nearCore: 0.1, needsFlat: 0.0, minSpacingKm: 20 },
    blurb: 'Real cliffs and a cut canyon with bolted routes, via ferrata, a whitewater channel and trails for every level.',
    whyNotNow: 'Climbers in most cities make do with one of nearly 700 indoor gyms, because real rock is where geology put it: Red Rock Canyon covers 197,349 acres of desert outside Las Vegas. Carving a canyon or building a whitewater river near homes takes hundreds of hectares that are worth more as building plots.',
    underground: false,
  },
  {
    id: 'underground-ski',
    name: 'Underground ski resort',
    glyph: 'ski',
    footprintHa: 40, // surface portal and base village only; the slopes are below ground. Stub: see the dedicated ski research.
    simCount: 3,
    usToday: { count: 492, annualVisits: 61.5e6, src: 'sam-nsaa' }, // outdoor ski areas operating in 2024-25
    perCapitaCountFor341M: 492,
    references: [
      { name: 'Ski Dubai (indoor snow area)', areaHa: 2.25, annualVisitors: null, src: 'wp-ski-dubai' },
      { name: 'Big Snow American Dream, New Jersey', areaHa: ac(4), annualVisitors: null, src: 'wp-big-snow' },
    ],
    placement: { nearWater: 0.0, onHills: 1.0, atCityEdge: 0.3, nearCore: 0.3, needsFlat: 0.0, minSpacingKm: 30 },
    blurb: 'Ski runs that start at a hillside door and carry on down through cold tunnels inside the mountain, open all year.',
    whyNotNow: 'The 492 ski areas in the country all depend on mountains and winter, and the first indoor slope in North America covers just 4 acres with a 160-foot drop. Boring and chilling kilometres of tunnel for sport is beyond any budget today.',
    underground: true,
  },
  {
    id: 'thermal-baths',
    name: 'Hot-spring baths',
    glyph: 'bath',
    footprintHa: 45, // Therme Erding scale (43 ha)
    simCount: 30,
    usToday: { count: 1702, annualVisits: null, src: 'noaa-springs' }, // natural thermal spring locations (23 states), not bath houses
    perCapitaCountFor341M: 1702,
    references: [
      { name: 'Therme Erding, Germany', areaHa: 43, annualVisitors: 1.85e6, src: 'wp-therme-erding' },
      { name: 'Hot Springs National Park, Arkansas', areaHa: ac(5550), annualVisitors: 2646133, src: 'wp-hot-springs-np' },
      { name: 'Blue Lagoon, Iceland', areaHa: null, annualVisitors: 1.3e6, src: 'wp-blue-lagoon' },
    ],
    placement: { nearWater: 0.4, onHills: 0.5, atCityEdge: 0.2, nearCore: 0.6, needsFlat: 0.3, minSpacingKm: 8 },
    blurb: 'Public bath houses with warm outdoor pools, saunas and gardens, heated from deep wells.',
    whyNotNow: 'Natural hot water comes up in only 23 states, at 1,702 mapped springs, most of them far from any city. The big bath complex at Erding near Munich fills 43 hectares and is a ticketed business with 1.85 million guests a year.',
    underground: false,
  },
  {
    id: 'quarry-amphitheater',
    name: 'Quarry amphitheater',
    glyph: 'stage',
    footprintHa: 60, // Dalhalla quarry (7 ha) plus woodland around it; about a quarter of Red Rocks Park
    simCount: 12,
    usToday: { count: null, annualVisits: null, src: null }, // no national count of outdoor amphitheaters found
    perCapitaCountFor341M: null,
    references: [
      { name: 'Red Rocks Park and Amphitheatre, Colorado (landmarked area)', areaHa: ac(659), annualVisitors: 1.75e6, src: 'wp-red-rocks-park' },
      { name: 'Dalhalla, Sweden (quarry 400 m x 175 m)', areaHa: 7, annualVisitors: null, src: 'wp-dalhalla' },
    ],
    placement: { nearWater: 0.2, onHills: 1.0, atCityEdge: 0.4, nearCore: 0.3, needsFlat: 0.0, minSpacingKm: 15 },
    blurb: 'An open-air stage at the bottom of a rock bowl, where the stone walls carry the sound.',
    whyNotNow: 'Red Rocks seats 9,525 and still hosted 204 concerts and 1.75 million people in 2025, because there is nowhere else like it. Places with that sound come from lucky geology or an abandoned quarry, and you cannot order one.',
    underground: false,
  },
  {
    id: 'sculpture-park',
    name: 'Sculpture park',
    glyph: 'sculpture',
    footprintHa: 200, // Storm King scale (202 ha)
    simCount: 12,
    usToday: { count: 257, annualVisits: null, src: 'wp-sculpture-list' }, // entries in Wikipedia's list, approximate; includes small museum gardens
    perCapitaCountFor341M: 257,
    references: [
      { name: 'Storm King Art Center, New York', areaHa: ac(500), annualVisitors: 222000, src: 'tan-storm-king' },
      { name: 'Yorkshire Sculpture Park, England', areaHa: ac(500), annualVisitors: 250000, src: 'wp-ysp' },
    ],
    placement: { nearWater: 0.3, onHills: 0.6, atCityEdge: 0.4, nearCore: 0.3, needsFlat: 0.1, minSpacingKm: 12 },
    blurb: 'Fields and woods with very large works of art set far apart, so you walk to each one.',
    whyNotNow: 'Storm King needs 500 acres to give its sculptures room, and about 222,000 people a year make the trip out to the Hudson Valley to see it. Open land on that scale close to homes is the first thing to be built on.',
    underground: false,
  },
  {
    id: 'greenway-loop',
    name: 'Greenway loop',
    glyph: 'loop',
    footprintHa: 600, // a 60 km loop averaging 100 m wide; Atlanta BeltLine (35 km, 526 ha of green space) x1.7 in length
    simCount: 5,
    usToday: { count: 2423, annualVisits: null, src: 'rtc-us' }, // rail-trails, 25,934 miles in total
    perCapitaCountFor341M: 2423,
    references: [
      { name: 'Atlanta BeltLine (22-mile loop; planned green space)', areaHa: ac(1300), annualVisitors: null, src: 'wp-beltline' },
      { name: 'High Line, New York (2.33 km)', areaHa: null, annualVisitors: 8e6, src: 'wp-high-line' },
    ],
    placement: { nearWater: 0.5, onHills: 0.2, atCityEdge: 0.1, nearCore: 0.8, needsFlat: 0.5, minSpacingKm: 25 },
    blurb: 'A car-free ring of parkland around a district, wide enough for walkers, bikes, a tram and a line of orchards.',
    whyNotNow: 'Atlanta is turning old rail lines into a 22-mile loop, and 16.7 miles of the main trail were open by mid-2026. The High Line raised more than $150 million for its first two sections, part of a park only 2.33 km long, because a continuous strip through a built city has to be bought one parcel at a time.',
    underground: false,
  },
];

export const ATTRACTION_SOURCES = [
  { id: 'aza-stats', title: 'AZA: Zoo and Aquarium Statistics', url: 'https://www.aza.org/zoo-and-aquarium-statistics', accessed: '2026-12-04' },
  { id: 'wp-safari-park', title: 'Wikipedia: San Diego Zoo Safari Park (area cross-checked with the SDZWA fact sheet)', url: 'https://en.wikipedia.org/wiki/San_Diego_Zoo_Safari_Park', accessed: '2026-12-04' },
  { id: 'sdzwa-fact-sheet', title: 'San Diego Zoo Wildlife Alliance: Safari Park fact sheet', url: 'https://sandiegozoowildlifealliance.org/pressroom/san-diego-zoo-safari-park-fact-sheet', accessed: '2026-12-04' },
  { id: 'wp-the-wilds', title: 'Wikipedia: The Wilds (Ohio)', url: 'https://en.wikipedia.org/wiki/The_Wilds_(Ohio)', accessed: '2026-12-04' },
  { id: 'bls-amusement', title: 'BLS Spotlight: A look at a thrilling industry, amusement and theme parks', url: 'https://www.bls.gov/spotlight/2025/a-look-at-a-thrilling-industry-amusement-and-theme-parks', accessed: '2026-12-04' },
  { id: 'iaapa-2024', title: 'IAAPA: Attraction industry leaders report strong outlook (2024 forecast)', url: 'https://iaapa.org/about/press-room/attraction-industry-leaders-report-strong-outlook-summer-travel-numbers-and-industry-trends', accessed: '2026-12-04' },
  { id: 'wp-wdw', title: 'Wikipedia: Walt Disney World', url: 'https://en.wikipedia.org/wiki/Walt_Disney_World', accessed: '2026-12-04' },
  { id: 'wp-magic-kingdom', title: 'Wikipedia: Magic Kingdom', url: 'https://en.wikipedia.org/wiki/Magic_Kingdom', accessed: '2026-12-04' },
  { id: 'apga-impact', title: 'American Public Gardens Association: Collective Impact of Public Gardens', url: 'https://publicgardens.org/collective-impact', accessed: '2026-12-04' },
  { id: 'wp-apga', title: 'Wikipedia: American Public Gardens Association', url: 'https://en.wikipedia.org/wiki/American_Public_Gardens_Association', accessed: '2026-12-04' },
  { id: 'wp-kew', title: 'Wikipedia: Royal Botanic Gardens, Kew', url: 'https://en.wikipedia.org/wiki/Royal_Botanic_Gardens,_Kew', accessed: '2026-12-04' },
  { id: 'wp-eden', title: 'Wikipedia: Eden Project', url: 'https://en.wikipedia.org/wiki/Eden_Project', accessed: '2026-12-04' },
  { id: 'wp-gardens-bay', title: 'Wikipedia: Gardens by the Bay', url: 'https://en.wikipedia.org/wiki/Gardens_by_the_Bay', accessed: '2026-12-04' },
  { id: 'wp-georgia-aquarium', title: 'Wikipedia: Georgia Aquarium', url: 'https://en.wikipedia.org/wiki/Georgia_Aquarium', accessed: '2026-12-04' },
  { id: 'wp-monterey', title: 'Wikipedia: Monterey Bay Aquarium', url: 'https://en.wikipedia.org/wiki/Monterey_Bay_Aquarium', accessed: '2026-12-04' },
  { id: 'hn-waterparks', title: 'Hospitality Net: Waterparks Maintain Momentum in 2024', url: 'https://www.hospitalitynet.org/news/4121400.html', accessed: '2026-12-04' },
  { id: 'tropical-islands', title: 'Tropical Islands: company profile', url: 'https://company.tropical-islands.de/en/press/company-profile/', accessed: '2026-12-04' },
  { id: 'wp-tropical-islands', title: 'Wikipedia: Tropical Islands Resort', url: 'https://en.wikipedia.org/wiki/Tropical_Islands_Resort', accessed: '2026-12-04' },
  { id: 'wp-the-wave', title: 'Wikipedia: The Wave (company)', url: 'https://en.wikipedia.org/wiki/The_Wave_(company)', accessed: '2026-12-04' },
  { id: 'wavegarden-business', title: 'Wavegarden: Proven Business', url: 'https://wavegarden.com/proven-business/', accessed: '2026-12-04' },
  { id: 'fws-refuges', title: 'US Fish and Wildlife Service: National Wildlife Refuge System, About Us', url: 'https://www.fws.gov/program/national-wildlife-refuge-system/about-us', accessed: '2026-12-04' },
  { id: 'wp-rocky-arsenal', title: 'Wikipedia: Rocky Mountain Arsenal National Wildlife Refuge', url: 'https://en.wikipedia.org/wiki/Rocky_Mountain_Arsenal_National_Wildlife_Refuge', accessed: '2026-12-04' },
  { id: 'wp-rouge', title: 'Wikipedia: Rouge National Urban Park', url: 'https://en.wikipedia.org/wiki/Rouge_National_Urban_Park', accessed: '2026-12-04' },
  { id: 'wp-nfl-stadiums', title: 'Wikipedia: List of current NFL stadiums', url: 'https://en.wikipedia.org/wiki/List_of_current_NFL_stadiums', accessed: '2026-12-04' },
  { id: 'espn-nfl-2025', title: 'ESPN: NFL Attendance 2025', url: 'https://www.espn.com/nfl/attendance/_/year/2025/', accessed: '2026-12-04' },
  { id: 'wp-sofi', title: 'Wikipedia: SoFi Stadium', url: 'https://en.wikipedia.org/wiki/SoFi_Stadium', accessed: '2026-12-04' },
  { id: 'wp-glastonbury', title: 'Wikipedia: Glastonbury Festival', url: 'https://en.wikipedia.org/wiki/Glastonbury_Festival', accessed: '2026-12-04' },
  { id: 'wp-dark-sky', title: 'Wikipedia: Dark-sky preserve (list of certified places)', url: 'https://en.wikipedia.org/wiki/Dark-sky_preserve', accessed: '2026-12-04' },
  { id: 'darksky-2025', title: 'DarkSky International: International Dark Sky Places 2025 annual report', url: 'https://darksky.org/news/international-dark-sky-places-2025-annual-report/', accessed: '2026-12-04' },
  { id: 'griffith-about', title: 'Griffith Observatory: About (visitors); park area from Wikipedia: Griffith Observatory', url: 'https://griffithobservatory.lacity.gov/about/', accessed: '2026-12-04' },
  { id: 'wp-griffith', title: 'Wikipedia: Griffith Observatory', url: 'https://en.wikipedia.org/wiki/Griffith_Observatory', accessed: '2026-12-04' },
  { id: 'wp-cherry-springs', title: 'Wikipedia: Cherry Springs State Park', url: 'https://en.wikipedia.org/wiki/Cherry_Springs_State_Park', accessed: '2026-12-04' },
  { id: 'cbj-gyms', title: 'Climbing Business Journal: 5 insights from the 2026 Climbing Gym Market Report', url: 'https://climbingbusinessjournal.com/building-a-gym-5-insights-from-cbjs-2026-climbing-gym-market-report-and-dashboard/', accessed: '2026-12-04' },
  { id: 'wp-usnwc', title: 'Wikipedia: U.S. National Whitewater Center', url: 'https://en.wikipedia.org/wiki/U.S._National_Whitewater_Center', accessed: '2026-12-04' },
  { id: 'wp-red-rock-canyon', title: 'Wikipedia: Red Rock Canyon National Conservation Area', url: 'https://en.wikipedia.org/wiki/Red_Rock_Canyon_National_Conservation_Area', accessed: '2026-12-04' },
  { id: 'sam-nsaa', title: 'Ski Area Management: US ski areas report 61.5M skier visits for 2024-25 (NSAA)', url: 'https://www.saminfo.com/news/sam-headline-news/u-s-ski-areas-report-61-5m-skier-visits-for-2024-25-second-best-season-on-record', accessed: '2026-12-04' },
  { id: 'wp-ski-dubai', title: 'Wikipedia: Ski Dubai', url: 'https://en.wikipedia.org/wiki/Ski_Dubai', accessed: '2026-12-04' },
  { id: 'wp-big-snow', title: 'Wikipedia: Big Snow American Dream', url: 'https://en.wikipedia.org/wiki/Big_Snow_American_Dream', accessed: '2026-12-04' },
  { id: 'noaa-springs', title: 'NOAA: Thermal Springs List for the United States', url: 'https://repository.library.noaa.gov/view/noaa/13426', accessed: '2026-12-04' },
  { id: 'wp-therme-erding', title: 'Wikipedia: Therme Erding', url: 'https://en.wikipedia.org/wiki/Therme_Erding', accessed: '2026-12-04' },
  { id: 'wp-hot-springs-np', title: 'Wikipedia: Hot Springs National Park', url: 'https://en.wikipedia.org/wiki/Hot_Springs_National_Park', accessed: '2026-12-04' },
  { id: 'wp-blue-lagoon', title: 'Wikipedia: Blue Lagoon (geothermal spa)', url: 'https://en.wikipedia.org/wiki/Blue_Lagoon_(geothermal_spa)', accessed: '2026-12-04' },
  { id: 'wp-red-rocks-park', title: 'Wikipedia: Red Rocks Park (area); attendance from CBS Colorado', url: 'https://en.wikipedia.org/wiki/Red_Rocks_Park', accessed: '2026-12-04' },
  { id: 'cbs-red-rocks-2025', title: 'CBS Colorado: Red Rocks Amphitheatre 2025 by the numbers', url: 'https://www.cbsnews.com/colorado/news/colorado-red-rocks-amphitheatre-2025-numbers-music-food-wildlife', accessed: '2026-12-04' },
  { id: 'wp-red-rocks-amph', title: 'Wikipedia: Red Rocks Amphitheatre', url: 'https://en.wikipedia.org/wiki/Red_Rocks_Amphitheatre', accessed: '2026-12-04' },
  { id: 'wp-dalhalla', title: 'Wikipedia: Dalhalla', url: 'https://en.wikipedia.org/wiki/Dalhalla', accessed: '2026-12-04' },
  { id: 'wp-sculpture-list', title: 'Wikipedia: List of sculpture parks', url: 'https://en.wikipedia.org/wiki/List_of_sculpture_parks', accessed: '2026-12-04' },
  { id: 'tan-storm-king', title: 'The Art Newspaper: Storm King Art Center redesign preview (visitors); area from stormking.org', url: 'https://www.theartnewspaper.com/2022/08/03/storm-king-art-center-45m-redesign-preview', accessed: '2026-12-04' },
  { id: 'storm-king-about', title: 'Storm King Art Center: About', url: 'https://stormking.org/about/', accessed: '2026-12-04' },
  { id: 'wp-ysp', title: 'Wikipedia: Yorkshire Sculpture Park', url: 'https://en.wikipedia.org/wiki/Yorkshire_Sculpture_Park', accessed: '2026-12-04' },
  { id: 'rtc-us', title: 'Rails-to-Trails Conservancy: United States', url: 'https://railstotrails.org/united-states', accessed: '2026-12-04' },
  { id: 'wp-beltline', title: 'Wikipedia: Atlanta Beltline', url: 'https://en.wikipedia.org/wiki/Atlanta_Beltline', accessed: '2026-12-04' },
  { id: 'wp-high-line', title: 'Wikipedia: High Line', url: 'https://en.wikipedia.org/wiki/High_Line', accessed: '2026-12-04' },
];
