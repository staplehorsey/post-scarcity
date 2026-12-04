// Breckenridge Ski Resort (Colorado) and what it would take to rebuild it under a flat city.
// Research data for the "underground ski slope" recreation feature.  Derivation and caveats:
// docs/research/breckenridge-underground.md.  Check: node tests/breck.test.mjs (recomputes every
// derived number in `underground` from `underground.assumptions` and compares within 1%).
// Every figure carries a `src` id (see `sources`) or a formula comment.  Accessed 2026-12-04.

const FT = 0.3048;
const m = (ft) => Math.round(ft * FT);            // feet -> whole metres

// ---- runs --------------------------------------------------------------------------------
// Names and grouping: the resort's own terrain-status page as printed on 2022-01-01 (src
// 'status2022', 186 trails in 10 groups, no explicit ratings).  Ratings: skirun.org (src
// 'skirun'), which lists the same 186 names plus "Snowbirds" = 187, the official trail count.
// Per-run length and vertical were not obtainable from any source we could open (OpenStreetMap /
// Overpass / OpenSkiMap were unreachable), so both are null for every run.  Nothing is invented.
const runs = [];
const add = (peak, pod, difficulty, names) => {
  for (const name of names) runs.push({ name, peak, pod, difficulty, lengthM: null, verticalM: null });
};
// Peak 8, 6-Chair "Back Bowls" (14)
add('peak8', '6-Chair', 'black', ["Upper 4 O'Clock", 'Adios', 'Amen', 'Boneyard', 'Double Barrel', 'Hombre', 'Lobo',
  'No Name', 'Psychopath', 'Quandary', 'Snowbirds', 'Solitude', 'Too Much', 'Way Out']);
// Peak 10, Falcon SuperChair (16)
add('peak10', 'Falcon SuperChair', 'black', ['Bronc', 'Centennial', 'Cimarron', 'Corsair', 'Crystal', 'Doublejack',
  'Flapjack', 'Grits', 'Spitfire', 'The Burn']);
add('peak10', 'Falcon SuperChair', 'double-black', ['Blackhawk', 'Dark Rider', 'Elan', 'Mustang', 'Quiver', 'Trinity']);
// Peak 6, Kensho SuperChair (33)
add('peak6', 'Kensho SuperChair', 'blue', ["Barton's Breezeway", 'Bliss', 'Daydream', 'Deja Vu', 'Delirium',
  'Elysian Fields', 'Euphoria', 'Lost Horizon', 'Nirvana', 'Reverie']);
add('peak6', 'Kensho SuperChair', 'black', ['Intuition', 'Wanderlust', 'Xanadu']);
add('peak6', 'Kensho SuperChair', 'double-black', ['Behold', 'Beyond Bowl', 'Breathless', 'Chi', 'Contact', 'E.S.P',
  'Echo', 'Epiphany', 'Felicity', 'Irie', 'Rapture', 'Respite', 'Sanctuary', 'Savor', 'South Col', 'Sublime', 'Whiff',
  'Whiskey River', 'Wonderland', 'Yugen']);
// Peak 7, Independence SuperChair (10)
add('peak7', 'Independence SuperChair', 'blue', ["Angel's Rest", 'Fort Mary B', 'Lincoln Meadows', 'Monte Cristo',
  'Peak 6 Parkway', 'Pioneer', 'Swan City', 'Wirepatch', 'Lower Forget-Me-Not']);
add('peak7', 'Independence SuperChair', 'black', ['Ore Bucket']);
// Peak 7 alpine, reached from Imperial Express (8)
add('peak7', 'Imperial Express (Peak 7 Alpine)', 'double-black', ["Art's Bowl", "C.J.'s", "Debbie's Alley",
  'Magic Carpet', 'Peak 7 Bowl', 'The Dunes', 'Vertigo', 'Y-Chute']);
// Peak 8 Imperial (10)
add('peak8', 'Imperial Express', 'double-black', ['9 Lives', 'Easy Street', "George's Thumb", 'Imperial Bowl',
  'Imperial Ridge', 'Lake Chutes', 'Snow White', "Wacky's Chute", "Whale's Tail", 'Zoot Chute']);
// Peak 8 front side, Colorado / Rocky Mountain / Five SuperChairs (35)
add('peak8', 'Colorado SuperChair', 'green', ['Dyersville', 'Gondola Ski Back', "Lower 4 O'Clock", "Lowest 4 O'Clock",
  'Park Lane', 'Powerline', 'Swinger', "Trygve's", 'Twister']);
add('peak8', 'Colorado SuperChair', 'blue', ["4 O'Clock", 'Claimjumper', 'Columbine', 'Crescendo', 'Crosscut', 'Freeway',
  "Lower Duke's Run", 'Northstar', 'Pathfinder', 'Springmeier']);
add('peak8', 'Colorado SuperChair', 'black', ['Boreas', "Callie's Alley", "Duke's Run", "Frosty's Freeway",
  'High Anxiety', 'Little Johnny', 'Lower Boneyard', 'Lower Psychopath', 'Rendezvous', 'Rounders', 'Spruce', 'Tunnel']);
add('peak8', 'Colorado SuperChair', 'double-black', ['Goodbye Girl', 'Mach 1', 'Southern Cross', 'Tiger']);
// Peak 9, Mercury / Beaver Run / Quicksilver / A / C / E (43)
add('peak9', 'Mercury SuperChair', 'green', ['A Lift Line', 'Eldorado', 'Frontier', "King's Way", 'Lower American',
  'Lower Bonanza', 'Lower Lehman', 'Lower Sawmill', 'Lower Sundown', 'Red Rover', 'Sawmill', 'Silverthorne',
  'Snowflake', 'Sundown Access']);
add('peak9', 'Mercury SuperChair', 'blue', ['Bonanza', 'Briar Rose', 'Cashier', 'Columbia', 'Country Boy', 'Gold King',
  'Little Burn', 'Lower Cashier', 'Lower Peerless', 'Peak 8 Transfer', 'Sundown', 'Upper Lehman']);
add('peak9', 'Mercury SuperChair', 'black', ['American', 'Peerless', 'Shock', 'Sizzler', 'Volunteer']);
add('peak9', 'Mercury SuperChair', 'double-black', ["Devil's Crotch", 'E-Lift Line', 'Hades', 'Inferno', 'Mine Shaft',
  "Needle's Eye", 'Purgatory', 'The Back 9', "Tom's Baby", "Tom's Mom", 'Twin Chutes', 'Windows']);
// Peak 8, Horseshoe Bowl T-Bar (18)
add('peak8', 'Horseshoe Bowl T-Bar', 'black', ['Alpine Alley', 'Forget-Me-Not', 'Pika', 'Ptarmigan', 'White Crown']);
add('peak8', 'Horseshoe Bowl T-Bar', 'double-black', ['Boundary Chutes', "Brill's Thrill", 'Cucumber Bowl',
  "Eagle's Nest", 'Humbug', 'Joker', 'King', 'Lulu', 'Mule', 'Outlaw', 'Queen', 'Rustler', 'Stampede']);
// Terrain parks (4, listed separately by skirun.org; not part of the 187)
add('peak8', 'Colorado SuperChair', 'terrain-park', ['Freeway Terrain Park', 'Toyota Banked Slalom']);
add('peak9', 'Mercury SuperChair', 'terrain-park', ['American Terrain Park', 'Eldorado Terrain Park']);

// ---- lifts -------------------------------------------------------------------------------
// Chairlifts, gondola, T-bar and platters: Liftblog's Breckenridge table (src 'liftblog';
// vertical rise and slope length in feet, capacity in people per hour, motor horsepower).
// Carpets: names from the resort status page (src 'status2022'); lengths, where the name matches,
// from steepseeker.com (src 'steepseeker').  null = not published in a source we could open.
const L = (name, type, peak, lengthFt, verticalFt, capacityPph, hp = null, note) => ({
  name, type, peak,
  lengthM: lengthFt == null ? null : m(lengthFt),
  verticalM: verticalFt == null ? null : m(verticalFt),
  capacityPph, hp, ...(note ? { note } : {}),
});
const lifts = [
  L('Imperial Express SuperChair', 'high-speed quad', 'peak8', 2714, 939, 1800, 400, 'Top at 12,840 ft, the highest chairlift in North America.'),
  L('6-Chair', 'double', 'peak8', 3400, 990, 1200),
  L('Horseshoe Bowl T-Bar', 't-bar', 'peak8', 3954, 1230, 1200),
  L('Colorado SuperChair', 'high-speed six', 'peak8', 6194, 1325, 3600, 900),
  L('Rocky Mountain SuperChair', 'high-speed quad', 'peak8', 5455, 1214, 2800, 600),
  L('Five SuperChair', 'high-speed quad', 'peak8', 3309, 720, 2400, 500, 'Replaced 5-Chair in 2023.'),
  L("Rip's Ride", 'high-speed quad', 'peak8', 1711, 306, 2000, 250),
  L('Peak 8 SuperConnect', 'high-speed quad', 'peak8', 8377, 1424, 2800, 900, 'Runs from the Peak 9 base to Peak 8 with a mid-station and turn.'),
  L('Snowflake', 'double', 'peak8', 5322, 631, 1200, 250, 'Peak 9 neighbourhoods to Peak 8, mid-station and 70-degree turn.'),
  L('BreckConnect Gondola', 'gondola (8)', 'peak8', 7595, 391, 2800, 1000, 'Town to Peak 7 and Peak 8 bases; two mid-stations.'),
  L("Trygve's Platter", 'platter', 'peak8', 729, 76, 350, 5.5),
  L('Independence SuperChair', 'high-speed six', 'peak7', 7149, 1320, 3000, 900),
  L('Freedom SuperChair', 'high-speed quad', 'peak7', 5727, 1036, 2400, 700),
  L('Kensho SuperChair', 'high-speed six', 'peak6', 5902, 1502, 3000, 900, 'Top at 12,302 ft.'),
  L('Zendo Chair', 'quad', 'peak6', 2582, 338, 2000, 150, 'Links Peak 7 to the bottom of Kensho.'),
  L('Mercury SuperChair', 'high-speed quad', 'peak9', 7559, 1466, 2800, 800),
  L('Beaver Run SuperChair', 'high-speed quad', 'peak9', 9048, 1590, 2800, 770, 'Longest lift and largest vertical rise.'),
  L('Quicksilver Super6', 'high-speed six', 'peak9', 5577, 632, 3600, 700),
  L('A-Chair', 'triple', 'peak9', 4684, 621, 1800),
  L('C-Chair', 'double', 'peak9', 5796, 1253, 1130, 200),
  L('E-Chair', 'double', 'peak9', 3075, 940, 1200),
  L('Camelback Platter', 'platter', 'peak9', 583, 54, 400),
  L('El Dorado Platter', 'platter', 'peak9', null, null, null),
  L('Falcon SuperChair', 'high-speed six', 'peak10', 5787, 1400, 3000, 800),
  L('Castle Carpet 1', 'carpet', 'peak8', null, null, null),
  L('Castle Carpet 2', 'carpet', 'peak8', null, null, null),
  L('Admin Carpet 1', 'carpet', 'peak8', 125, null, null),
  L('Admin Carpet 2', 'carpet', 'peak8', 79, null, null),
  L('Tweener Carpet', 'carpet', 'peak8', 86, null, null),
  L('Camel Carpet', 'carpet', 'peak9', null, null, null),
  L('Village Carpet A', 'carpet', 'peak9', 91, null, null),
  L('Village Carpet B', 'carpet', 'peak9', 61, null, null),
  L('BR Kids Carpet', 'carpet', 'peak9', 40, null, null),
  L('BR Adult Carpet', 'carpet', 'peak9', 62, null, null),
  L('El Dorado Carpet', 'carpet', 'peak9', 336, null, null),
];

const A = (value, unit, why, src) => ({ value, unit, why, ...(src ? { src } : {}) });

export const BRECK = {
  stats: {
    name: 'Breckenridge Ski Resort', location: 'Breckenridge, Summit County, Colorado, USA', operator: 'Vail Resorts',
    skiableAcres: 2908,          // src official, wikipedia, onthesnow
    skiableKm2: 11.77,           // = 2908 acres x 4046.86 m2
    trails: 187,                 // src official ('onthesnow' says 188; the live status feed counts 226 status rows)
    lifts: 35,                   // src official (24 chairlift/gondola/T-bar/platter rows on Liftblog + 11 carpets)
    liftMix: { gondola: 1, highSpeedSix: 5, highSpeedQuad: 7, triple: 1, double: 6, surface: 15 }, // src onthesnow
    peaks: 5,
    baseElevFt: 9600, baseElevM: 2926,        // src official
    summitElevFt: 12998, summitElevM: 3962,   // src official: hike-to summit of Peak 8
    topLiftElevFt: 12840, topLiftElevM: 3914, // src official: top of Imperial Express SuperChair
    verticalFt: 3398, verticalM: 1035.7,      // = summit - base
    longestRun: { name: "Four O'Clock", lengthMi: 3.5, lengthM: 5633, src: 'wikipedia',
      note: "Top of Imperial Express to town; a chain of Upper / 4 O'Clock / Lower / Lowest 4 O'Clock." },
    pisteKm: 153,                // src skiresort: 28 easy + 60 intermediate + 65 difficult km of marked runs
    difficultyPct: {
      official: { beginner: 11, intermediate: 31, advanced: 24, expert: 34, basis: 'share of terrain', src: 'official' },
      wikipedia: { beginner: 14, intermediate: 31, advanced: 19, expert: 36, basis: 'older split, also in the 2012-13 fact sheet', src: 'wikipedia' },
      onthesnow: { beginner: 12, intermediate: 21, advanced: 27, expert: 40, basis: 'share of run count', src: 'onthesnow' },
      chosen: 'official',
    },
    aboveTreelinePct: 40,        // src official
    bowlAcres: 772,              // src fastfacts2012 (before Peak 6 added about 550 acres)
    terrainParks: 3,             // src official (status page names Freeway, Park Lane, Gold Run)
    avgSnowfallIn: 355, avgSnowfallCm: 901,   // src official ('onthesnow' measures 275 in)
    snowmakingAcres: 600,        // src wikipedia, onthesnow (2012-13 fact sheet: 540 and 650)
    snowmakingWaterM3PerYr: 746000,           // = 197 million US gal/yr x 3.785 L; src cbs
    season: { typicalOpen: 'early-mid November', typicalClose: 'late April to May', daysOpenLastYear: 204, projectedDays: 199, src: 'onthesnow' },
    skierVisits: { value: 1600750, season: '2012-13', src: 'snowbrains',
      note: 'Latest resort-level figure found; Vail Resorts no longer publishes visits per resort.' },
    liftCapacityPph: { liftblogSum: 49280, officialFastFacts2012: 37880,
      note: 'Sum of Liftblog design capacities for the 23 lifts that list one; the 2012-13 fact sheet gave 37,880 for the 29 lifts of the time.', src: 'liftblog' },
    comfortableCarryingCapacity: { value: 16170, before: 14920, src: 'usfs',
      note: 'US Forest Service Peak 6 decision: CCC rises from 14,920 to 16,170 guests.' },
    runCount: { official: 187, achievedRuns: 187, achievedTerrainParks: 4,
      byDifficulty: { green: 23, blue: 41, black: 50, 'double-black': 73, 'terrain-park': 4 },
      withLength: 0, withVertical: 0 },
  },

  envelope: {
    ewKm: 4.67,   // official "2.9 miles east-west" (src fastfacts2012); checks against summit-to-town longitude span
    nsKm: 5.2,    // official "2.3 miles north-south" (3.70 km) for Peaks 7-10 in 2012, plus ~1.5 km for Peak 6 (2013).
                  // Estimate, range 5.0-5.6: Tenmile summits are ~1.65 km apart (Peak 8 to Peak 10 = 3.3 km of latitude).
    nsKmPrePeak6: 3.70,
    bboxKm2: 24.3,            // = nsKm x ewKm
    skiableKm2: 11.77,        // = 2908 acres
    baseLonLat: [-106.067, 39.480],       // Peak 8 base, src wikipedia (article coordinate)
    summitLonLat: [-106.1023, 39.4727],   // Peak 8 summit, src summitpost
    bases: [
      { name: 'Peak 8 base', lonLat: [-106.067, 39.480], approx: false, src: 'wikipedia' },
      { name: 'Peak 7 base', lonLat: [-106.071, 39.489], approx: true },
      { name: 'Peak 9 base (Village / Quicksilver)', lonLat: [-106.050, 39.475], approx: true },
      { name: 'Beaver Run base', lonLat: [-106.053, 39.471], approx: true },
      { name: 'Gondola, town station', lonLat: [-106.048, 39.486], approx: true },
    ],
    note: 'approx:true coordinates are from memory of the map, good to a few hundred metres, not verified online.',
  },

  peaks: [
    { id: 'peak6', name: 'Peak 6', summitElevM: m(12573), notes: 'Opened 2013: 407 lift-served + 143 hike-to acres. Kensho SuperChair tops out at 12,302 ft (3,750 m). Summit height src summitpost.' },
    { id: 'peak7', name: 'Peak 7', summitElevM: m(12655), notes: 'Opened 2002. Blue cruisers off Independence and Freedom; alpine bowls reached from Imperial Express.' },
    { id: 'peak8', name: 'Peak 8', summitElevM: m(12998), notes: 'The original 1961 mountain and resort high point: 12,998 ft per the resort (USGS 12,987 ft, lidar 13,005 ft). Imperial Express tops out at 12,840 ft (3,914 m).' },
    { id: 'peak9', name: 'Peak 9', summitElevM: m(13195), notes: 'Opened 1971. Beginner terrain low down, North Chutes off E-Chair. Lifts stop well below the summit.' },
    { id: 'peak10', name: 'Peak 10', summitElevM: m(13633), notes: 'Opened 1985. Only the lower flank is skied, from Falcon SuperChair; the summit is higher than the resort high point.' },
  ],

  runs,
  lifts,

  underground: {
    design: 'A: one continuous inclined room-and-pillar hall that follows the terrain surface; the visitor enters a small pavilion above the summit station and skis down into the ground.',
    assumptions: {
      // geometry
      rockCoverM: A(60, 'm', 'Rock left above the cavern crown at the shallow (summit) end: about one clear span. Gjovik has 25-55 m over a 61 m span.', 'gjovik'),
      clearHeightM: A(50, 'm', 'Floor to roof. Clears lift towers (10-20 m) and mature spruce (20-30 m) and puts the roof far enough away to read as sky. Range 40-60; Gjovik is 25 m, Sarawak Chamber up to 115 m.', 'sarawak'),
      sumpM: A(30, 'm', 'Base-lodge basement, melt-water sump and plant below the lowest snow.'),
      openAreaFactor: A(1.15, 'x skiable area', 'Excavated plan area = skiable area plus 15% for lift lines, base areas, lodges and run-outs.'),
      clearSpanM: A(60, 'm', 'Unsupported roof span between pillars; Gjovik Olympic Cavern Hall, the widest public rock cavern, spans 61 m.', 'gjovik'),
      rockDensityKgM3: A(2700, 'kg/m3', 'Granite / gneiss; Gotthard spoil works out at 28.2 Mt / 13.3 Mm3 = 2,120 kg/m3 loose.', 'gotthard'),
      gMS2: A(9.81, 'm/s2', 'Standard gravity.'),
      pillarAllowMPa: A(60, 'MPa', 'Allowable average pillar stress in strong crystalline rock, about a third of a 150-200 MPa lab strength. Engineering judgement, not a design value.'),
      minPillarShare: A(0.16, 'fraction', 'Geometric floor: 40 m pillars on a 100 m grid with 60 m clear spans.'),
      funicularTunnels: A(4, 'count', 'Inclined service / funicular / escape tunnels from summit end to base, one per base area.'),
      funicularTunnelM2: A(60, 'm2', 'Cross-section of a twin-track funicular tunnel.'),
      shafts: A(8, 'count', 'Vertical shafts to the surface for lifts, air, power and spoil.'),
      shaftRadiusM: A(5, 'm', 'Ten-metre-diameter shafts, typical of deep mine hoisting shafts.'),
      galleryWidthM: A(60, 'm', 'Option B: each run in its own gallery at the Gjovik span.', 'gjovik'),
      galleryHeightM: A(30, 'm', 'Option B: arched gallery, a little taller than Gjovik (25 m).', 'gjovik'),
      // excavation
      excavationFastTPerYr: A(149.65e6, 't/yr', 'Bingham Canyon open pit moves 410,000 t of material a day; x 365.', 'bingham'),
      excavationSlowTPerYr: A(26.9e6, 't/yr', 'Kiruna, the largest underground iron mine, hoisted 26.9 Mt in 2018.', 'kiruna'),
      // heat
      gradientCPerKm: A(27.5, 'C/km', 'Mid-point of the 25-30 C/km typical of continental crust.', 'geotherm'),
      crustHeatFlowWm2: A(0.065, 'W/m2', 'Mean continental heat flow, 65 mW/m2.', 'geotherm'),
      surfaceGroundTempC: A(12, 'C', 'Ground temperature near the surface = mean annual air temperature of a temperate US site. Site dependent (5-20 C).'),
      hallTempC: A(-3, 'C', 'Air held just below freezing; Ski Dubai runs -1 C by day and -7 C when making snow.', 'alfalaval'),
      rockConductivityWmK: A(3.0, 'W/m/K', 'Granite / gneiss thermal conductivity, textbook value 2.5-3.5.'),
      rockHeatCapJkgK: A(800, 'J/kg/K', 'Specific heat of granite, textbook value.'),
      fluxYear: A(10, 'yr', 'Design point for the cooling rock: flux falls with the square root of time, so year 10 stands for a mature hall.'),
      // light
      lux: A(2000, 'lux', 'Top of a "typical overcast day, midday" (1,000-2,000 lux) and about what a broadcast stadium gets. Direct sun is 111,000 lux.', 'daylight'),
      ledLmPerW: A(172, 'lm/W', 'Good commercial LED tube today; best listed lamp is 217, theory 260-300.', 'efficacy'),
      lightUtilisation: A(0.7, 'fraction', 'Share of emitted light that lands on the snow (fixture and aiming losses).'),
      // people and machines
      cccSkiers: A(16170, 'skiers', 'Comfortable carrying capacity of the real resort with Peak 6.', 'usfs'),
      metabolicW: A(300, 'W/person', 'Average of riding lifts (~150 W) and skiing (~500 W).'),
      liftLoadFactor: A(0.6, 'fraction', 'Average draw as a share of the 8.0 MW of installed lift motors (10,726 hp on Liftblog).', 'liftblog'),
      ventLPerSPerson: A(10, 'L/s/person', 'Fresh-air rate for an active sports space, the order of ASHRAE 62.1 gym rates.'),
      ventEnthalpyKJkg: A(35, 'kJ/kg', 'Cooling and drying outside air to -3 C: about 23 kJ/kg from 12 C, 60 from a 30 C summer day.'),
      airDensityKgM3: A(1.2, 'kg/m3', 'Air at about sea level.'),
      fanPressurePa: A(3000, 'Pa', 'Main-fan pressure for kilometre-deep shafts, typical of mine ventilation.'),
      fanEfficiency: A(0.7, 'fraction', 'Fan and motor.'),
      arrivalHours: A(2, 'h', 'Everyone arrives, or must be able to leave, within two hours.'),
      personKg: A(100, 'kg', 'Skier with boots, skis and clothing.'),
      hoistEfficiency: A(0.8, 'fraction', 'Hoist drive; ignores energy recovered from people riding down.'),
      // snow
      snowDepthM: A(1.0, 'm', 'Packed base depth; resorts open on ~0.5 m and carry 1-1.5 m mid-winter.'),
      snowDensityKgM3: A(450, 'kg/m3', 'Groomed machine-made snow (400-500).'),
      snowTopUpKgM2Night: A(1.556, 'kg/m2/night', 'Ski Dubai replaces 30-40 t a night over 22,500 m2: 35,000 / 22,500.', 'alfalaval'),
      snowEnergyKJkg: A(382, 'kJ/kg', 'Heat to remove per kg of snow made: 10 C water to 0 (42) + freezing (334) + ice to -3 C (6).'),
      // plant
      cop: A(3.0, 'W/W', 'Refrigeration COP between a -10 C evaporator and ~35 C heat rejection at the surface (Carnot 5.8). Range 2.5-4.'),
      dutyFraction: A(0.5, 'fraction', 'Lit and open 12 hours a day, every day; dark and empty otherwise.'),
      // demand
      realSeasonDays: A(200, 'days', 'Real season length (199-204 days) used to turn visits into visits per day.', 'onthesnow'),
      usSkierVisits: A(61.5e6, 'visits/yr', 'US skier visits 2024-25, NSAA preliminary; second-highest on record.', 'nsaa'),
      breckSnowmakingGalPerYr: A(197e6, 'US gal/yr', 'Breckenridge snowmaking diversion, of which about 80% runs back to the river.', 'cbs'),
    },

    depth: {
      summitFloorM: 110,      // = rockCover + clearHeight: the top station, where visitors arrive
      toBaseFloorM: 1146,     // = summitFloor + vertical (1,035.7 m)
      toBaseFloorFt: 3759,
      totalM: 1176,           // = toBaseFloor + sump
      totalFt: 3857,
    },
    hall: {
      planKm2: 18.2,          // gross footprint = openKm2 / (1 - pillarShare)
      openKm2: 13.53,          // excavated plan area = skiable 11.77 km2 x 1.15
      clearHeightM: 50,
      pillarSpacingM: 121,     // centre to centre = pillarWidth + 60 m clear span
      pillarWidthM: 61,      // w = span x r / (1 - r), r = sqrt(pillarShare)
      pillarShare: 0.255,      // mean = rho g z / allowable stress at the mean crown depth (60 + 1035.7/2 m)
      pillarShareAtBase: 0.484, // same at the deepest crown (1,096 m): nearly half the plan is rock
      pillarCount: 1236,       // = gross area / spacing^2
    },
    galleryOption: {         // option B, for comparison: one 60 m x 30 m gallery per marked run
      volumeM3: 275.4e6,       // = 153 km x 60 m x 30 m
      planKm2: 9.18,         // = 153 km x 60 m
      verdict: 'About 40% of the hall volume, but it cannot hold the bowls: 40% of the real terrain is open, above treeline and wider than any gallery.',
    },
    accessVolumeM3: 1.89e6,    // 4 inclined tunnels (hypot(4,670, 1,146) m x 60 m2) + 8 shafts (1,176 m x pi x 5^2)
    volumeM3: 679e6,         // = openKm2 x clearHeight + access
    volumeRangeM3: { low: 471e6, high: 1087e6 }, // low: 11.77 km2 x 40 m; high: bbox 24.3 km2 x (1 - pillarShare) x 60 m
    rockTonnes: 1.83e9,       // = volume x 2.7 t/m3
    excavationYears: { low: 12.2, high: 68.1 }, // rock / Bingham rate ... rock / Kiruna rate
    geothermal: {
      gradientCPerKm: 27.5,
      rockTempAtBaseC: 43.5,   // = 12 + 27.5 x 1.146
      rockTempMeanC: 29.3,     // at the mean floor depth (110 + 518 m)
      rockSurfaceKm2: 42.2,    // floor + roof (2 x open) + pillar walls (count x 4 x width x height)
      heatFluxMW: 110,         // year 10: k dT / sqrt(pi alpha t) x surface, dT = mean rock temp - (-3)
      heatFluxRangeMW: { low: 63.6, high: 348 }, // year 30 ... year 1
      steadyStateMW: 1.18,     // 65 mW/m2 x gross footprint: the long-run floor, negligible
    },
    loads: {                 // MW of heat or power
      peopleMW: 4.85,        // 16,170 x 300 W
      liftMW: 4.8,           // 10,725.5 hp x 0.7457 kW x 0.6
      ventilationMW: 6.79,   // 161.7 m3/s x 1.2 kg/m3 x 35 kJ/kg
      fanMW: 0.69,           // 161.7 m3/s x 3 kPa / 0.7
      transportMW: 3.16,     // 8,085 people/h x 100 kg x g x 1,146 m / 0.8
      snowmakingMW: 80.9,    // annual top-up x 382 kJ/kg / seconds per year (heat to remove)
      heatLoadMW: 312,       // rock + snowmaking + duty x (lighting + people + lifts + ventilation)
    },
    refrigerationMW: 104,    // electrical = heatLoad / COP
    lightingMW: 225,         // = lux x open area / (lm/W x utilisation)
    lightingRangeMW: { low: 112, high: 2250, note: 'low: 1,000 lux (dull overcast); high: 20,000 lux (open shade under a clear sky, recalled from the same table, not re-verified).' },
    totalPowerMW: 337,      // while open: lighting + refrigeration + lifts + transport + fans
    annualGWh: 1930,         // (duty x (lighting + lifts + transport + fans) + refrigeration) x 8,760 h
    snow: {
      initialTonnes: 5.30e6,   // skiable 11.77 km2 x 1.0 m x 450 kg/m3
      waterM3: 5.30e6,
      annualTopUpTonnes: 6.68e6, // skiable area x 1.556 kg/m2/night x 365; almost all of it re-melted and reused
      note: 'Top-up rate is 568 kg/m2/yr, close to what falls naturally at Breckenridge (9.0 m of snow at ~80 kg/m3 = 720 kg/m2/yr).',
    },
    capacity: {
      skiersAtOnce: 16170,      // src usfs
      perYear: 2.92e6,         // real 1,600,750 visits / 200 days x 365 days (same daily crowding, no off-season)
      perYearAtCCC: 5.90e6,    // 16,170 x 365: full every day
      ventilationM3s: 162,    // 16,170 x 10 L/s
      transportPph: 8085,       // 16,170 / 2 h
      kWhPerVisit: 662,        // annualGWh / perYear
      note: 'Visitors enter 110 m down at the summit station, as deep as the deepest metro station, and ski in. Reaching the base lodge directly takes a 1,146 m ride: two stages of the longest lift in Burj Khalifa (504 m), about 2 minutes at 10 m/s.',
    },
    comparisons: [
      // ratio = ours / value.  oursKey names the recomputed quantity (see tests/breck.test.mjs).
      { label: 'Hongyancun station, Chongqing: deepest metro station', value: 116, unit: 'm', ours: 110, oursKey: 'm lobby', ratio: 0.948, src: 'hongyancun' },
      { label: 'Burj Khalifa height', value: 828, unit: 'm', ours: 1146, oursKey: 'm depth', ratio: 1.384, src: 'burj' },
      { label: 'Kiruna mine main haulage level', value: 1365, unit: 'm', ours: 1146, oursKey: 'm depth', ratio: 0.840, src: 'kiruna' },
      { label: 'Gotthard Base Tunnel, deepest rock cover', value: 2450, unit: 'm', ours: 1146, oursKey: 'm depth', ratio: 0.468, src: 'gotthard' },
      { label: 'Mponeng gold mine, current workings', value: 3800, unit: 'm', ours: 1146, oursKey: 'm depth', ratio: 0.3016, src: 'mponeng' },
      { label: 'Kola Superdeep Borehole', value: 12262, unit: 'm', ours: 1146, oursKey: 'm depth', ratio: 0.09346, src: 'kola' },
      { label: 'Gjovik Olympic Cavern Hall roof span', value: 61, unit: 'm', ours: 60, oursKey: 'm span', ratio: 0.984, src: 'gjovik' },
      { label: 'Gjovik Olympic Cavern Hall, rock excavated', value: 140000, unit: 'm3', ours: 679e6, oursKey: 'm3', ratio: 4850, src: 'gjovik' },
      { label: 'Great Pyramid of Giza volume', value: 2.6e6, unit: 'm3', ours: 679e6, oursKey: 'm3', ratio: 261, src: 'pyramid' },
      { label: 'Sarawak Chamber, largest cave chamber by area', value: 9579205, unit: 'm3', ours: 679e6, oursKey: 'm3', ratio: 70.9, src: 'sarawak' },
      { label: 'Sarawak Chamber floor area', value: 0.164459, unit: 'km2', ours: 13.53, oursKey: 'km2', ratio: 82.3, src: 'sarawak' },
      { label: 'Gotthard Base Tunnel, all rock excavated', value: 28.2e6, unit: 't', ours: 1.83e9, oursKey: 't rock', ratio: 64.9, src: 'gotthard' },
      { label: 'Bingham Canyon mine, material moved per day', value: 410000, unit: 't', ours: 1.83e9, oursKey: 't rock', ratio: 4463, src: 'bingham' },
      { label: 'Ski Dubai snow stock', value: 6000, unit: 't', ours: 5.30e6, oursKey: 't snow', ratio: 883, src: 'alfalaval' },
      { label: 'Breckenridge snowmaking water per year', value: 746000, unit: 'm3', ours: 5.30e6, oursKey: 'm3 water', ratio: 7.10, src: 'cbs' },
      { label: 'Ski Dubai indoor ski area', value: 0.0225, unit: 'km2', ours: 13.53, oursKey: 'km2', ratio: 601, src: 'skidubai' },
    ],
    perMegacityCount: {
      value: 21, exact: 21.05, atFullCCC: 10.4,
      basis: 'US skier visits (61.5 million, NSAA 2024-25) / visits one underground Breckenridge serves a year at real daily crowding. The megacity holds the whole US population (341.8 million), so demand = national visits, 0.18 per person per year.',
    },
  },

  sources: [
    { id: 'official', title: 'Breckenridge Mountain Information (Vail Resorts)', url: 'https://www.breckenridge.com/the-mountain/about-the-mountain/mountain-info.aspx', accessed: '2026-12-04' },
    { id: 'status', title: 'Breckenridge Terrain and Lift Status (35 lifts; feed counts 226 trail rows)', url: 'https://www.breckenridge.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx', accessed: '2026-12-04' },
    { id: 'status2022', title: 'Ski Lift and Terrain Status, Breckenridge Resort, printed 2022-01-01 (186 trails by group, 35 lifts)', url: 'https://static1.squarespace.com/static/5e7a324590664f18b1bfea0c/t/61d0bdcb87d562059bf0093f/1641070028756/Ski+Lift+and+Terrain+Status+_+Breckenridge+Resort.pdf', accessed: '2026-12-04' },
    { id: 'skirun', title: 'Skirun.org: Breckenridge ski runs (187 runs + 4 terrain parks, rating and lift)', url: 'https://www.skirun.org/ski-runs/colorado/breckenridge', accessed: '2026-12-04' },
    { id: 'steepseeker', title: 'Steepseeker: Breckenridge interactive trail map (OSM-derived, 209 trail segments, lift lengths)', url: 'https://steepseeker.com/interactive-map/CO/Breckenridge', accessed: '2026-12-04' },
    { id: 'fastfacts2012', title: 'Vail Resorts: Breckenridge Winter Fast Facts 2012-13', url: 'https://news.vailresorts.com/2011-09-08-Breckenridge-Winter-Fast-Facts-2012-13', accessed: '2026-12-04' },
    { id: 'wikipedia', title: 'Wikipedia: Breckenridge Ski Resort', url: 'https://en.wikipedia.org/wiki/Breckenridge_Ski_Resort', accessed: '2026-12-04' },
    { id: 'onthesnow', title: 'OnTheSnow: Breckenridge', url: 'https://www.onthesnow.com/colorado/breckenridge/ski-resort', accessed: '2026-12-04' },
    { id: 'skiresort', title: 'Skiresort.info: Breckenridge (153 km of slopes)', url: 'https://www.skiresort.com/en/ski-resort/breckenridge/', accessed: '2026-12-04' },
    { id: 'liftblog', title: 'Liftblog: Breckenridge, CO lift table', url: 'https://liftblog.com/breckenridge-co/', accessed: '2026-12-04' },
    { id: 'usfs', title: 'US Forest Service: Breckenridge Ski Resort Peak 6 Development Project (CCC 14,920 to 16,170)', url: 'https://www.fs.usda.gov/r02/whiteriver/projects/archive/23387', accessed: '2026-12-04' },
    { id: 'summitpost', title: 'SummitPost: Peak 8 (coordinates; Tenmile summit heights)', url: 'https://www.summitpost.org/mountain/rock/153067/peak-8.html', accessed: '2026-12-04' },
    { id: 'snowbrains', title: 'SnowBrains: Top 10 most popular US ski resorts by skier visits (2012-13 figures)', url: 'https://snowbrains.com/top-10-most-popular-us-ski-resorts', accessed: '2026-12-04' },
    { id: 'nsaa', title: 'Summit Daily: US ski resorts report 61.5 million visits in 2024-25 (NSAA)', url: 'https://www.summitdaily.com/news/u-s-ski-resorts-report-61-5-million-visits-in-2024-25-second-highest-showing-on-record', accessed: '2026-12-04' },
    { id: 'cbs', title: 'CBS Colorado: snowmaking water use (Breckenridge 197 million gallons a year)', url: 'https://www.cbsnews.com/colorado/news/colorado-skiing-snowmaking-gallons-water-use', accessed: '2026-12-04' },
    { id: 'gjovik', title: 'Wikipedia: Gjovik Olympic Cavern Hall (61 m span, 91 m long, 25 m high)', url: 'https://en.wikipedia.org/wiki/Gj%C3%B8vik_Olympic_Cavern_Hall', accessed: '2026-12-04' },
    { id: 'sarawak', title: 'Wikipedia: Sarawak Chamber (600 x 435 x 115 m, 9.58 million m3)', url: 'https://en.wikipedia.org/wiki/Sarawak_Chamber', accessed: '2026-12-04' },
    { id: 'mponeng', title: 'Wikipedia: Mponeng Gold Mine (about 3.8 km deep, 66 C rock)', url: 'https://en.wikipedia.org/wiki/Mponeng_Gold_Mine', accessed: '2026-12-04' },
    { id: 'gotthard', title: 'Wikipedia: Gotthard Base Tunnel (28.2 Mt, 13.3 million m3 excavated)', url: 'https://en.wikipedia.org/wiki/Gotthard_Base_Tunnel', accessed: '2026-12-04' },
    { id: 'kiruna', title: 'Wikipedia: Kiruna Mine (26.9 Mt in 2018, haulage level 1,365 m)', url: 'https://en.wikipedia.org/wiki/Kiruna_Mine', accessed: '2026-12-04' },
    { id: 'bingham', title: 'Wikipedia: Bingham Canyon Mine (410,000 t of material a day)', url: 'https://en.wikipedia.org/wiki/Bingham_Canyon_Mine', accessed: '2026-12-04' },
    { id: 'kola', title: 'Wikipedia: Kola Superdeep Borehole (12,262 m)', url: 'https://en.wikipedia.org/wiki/Kola_Superdeep_Borehole', accessed: '2026-12-04' },
    { id: 'pyramid', title: 'Wikipedia: Great Pyramid of Giza (2.6 million m3)', url: 'https://en.wikipedia.org/wiki/Great_Pyramid_of_Giza', accessed: '2026-12-04' },
    { id: 'hongyancun', title: 'Wikipedia: Hongyancun station (116 m below street level)', url: 'https://en.wikipedia.org/wiki/Hongyancun_station', accessed: '2026-12-04' },
    { id: 'burj', title: 'Wikipedia: Burj Khalifa (828 m; lifts 10 m/s, 504 m travel)', url: 'https://en.wikipedia.org/wiki/Burj_Khalifa', accessed: '2026-12-04' },
    { id: 'geotherm', title: 'Wikipedia: Geothermal gradient (25-30 C/km; 65 mW/m2)', url: 'https://en.wikipedia.org/wiki/Geothermal_gradient', accessed: '2026-12-04' },
    { id: 'alfalaval', title: 'Alfa Laval: Skiing in the desert (Ski Dubai: 22,500 m2, 6,000 t of snow, 30-40 t a night)', url: 'https://www.alfalaval.com/media/stories/cooling/skiing-in-the-desert/', accessed: '2026-12-04' },
    { id: 'skidubai', title: 'Wikipedia: Ski Dubai (22,500 m2, 85 m vertical, 400 m run)', url: 'https://en.wikipedia.org/wiki/Ski_Dubai', accessed: '2026-12-04' },
    { id: 'daylight', title: 'Wikipedia: Daylight (illuminance table)', url: 'https://en.wikipedia.org/wiki/Daylight', accessed: '2026-12-04' },
    { id: 'efficacy', title: 'Wikipedia: Luminous efficacy (LED lamps 102-217 lm/W)', url: 'https://en.wikipedia.org/wiki/Luminous_efficacy', accessed: '2026-12-04' },
  ],

  notes: [
    'Run count: 187 named runs + 4 terrain parks, against the official 187. Names come from the resort status page of 2022-01-01 (186) plus "Snowbirds" (a status-page heading that skirun.org lists as a run).',
    'Run ratings are skirun.org labels. Their mix by count (12/22/27/39%) matches OnTheSnow (12/21/27/40%). The official 11/31/24/34% split is by terrain, not run count.',
    'Ratings to treat with care, because the grouping order on the official status page hints at a different class: Upper 4 O\'Clock (maybe blue), Boneyard and Double Barrel (maybe double-black), Lower Forget-Me-Not (maybe black), Tunnel (maybe green), Tom\'s Mom (maybe black), Park Lane (a terrain park on the official site). Crystal, Centennial, Doublejack and Flapjack on Peak 10 are groomed and often described as blue-black.',
    'Per-run length and vertical: none verified, all null. OpenStreetMap, Overpass, OpenSkiMap and skimap.org could not be reached from this environment; steepseeker.com publishes only a steepness score per trail.',
    'Lift vertical, length, capacity and motor power are Liftblog figures converted from feet. Eleven carpets and the El Dorado platter have no published capacity.',
    'Skier visits (1,600,750) are from 2012-13; no newer resort-level figure was found. Lift count was 29 then, 35 now.',
    'Envelope: east-west is the official figure; north-south with Peak 6 is an estimate (5.0-5.6 km). Base-area coordinates marked approx were not verified.',
    'No published energy figure for Ski Dubai or any indoor slope could be verified (the operator says only "less than a 120-room hotel"), so the power estimate has no real-world cross-check. Snow stock and turnover are checked against Ski Dubai instead.',
    'Largest uncertainties underground: lighting level (1,000-20,000 lux moves total power 0.2-2.7 GW), pillar strength at 1.1 km depth, the cooling-rock heat flux (falls from year 1 to year 30 by a factor of 5.5), and the surface ground temperature of the chosen site.',
    'The pillar check is tributary-area theory with a judged 60 MPa allowable stress. It shows the main difference from Gjovik: a 60 m span is fine near the surface, but 1.1 km down nearly half the plan must stay as rock.',
  ],
};
