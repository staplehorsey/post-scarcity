// The long tail: venues a post-scarcity neighbourhood builds because it can, not because measured demand asks for them.
// HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance" (user ruling, 2026-12-04 21:57): "keep it there should be random
// things like bowling alleys or chem labs or manufacturing centers". The shared budget of 185.81 m2 per household is SUPPLY. What the
// services model asks for (docs/homes/audit-open-rooms.md) fills about 40 m2 of it; the rest is filled from this catalogue.
//
// One entry is one kind of venue, sized for a stated CAPACITY in its own unit (lanes, benches, machines, seats, courts...):
//
//   area(capacity) = fixed + perUnit x capacity                    m2, rounded to 0.1
//   size           = { min, typical, max }: area at cap.min, cap.typical, cap.max (literal; the test recomputes every one)
//   fixed          the support area that does not grow with capacity: plant, stores, changing, control room, spectators
//   clear          clear height needed (m, floor to the underside of structure or grid)
//   load           imposed floor load to design for (kPa); 5 is an ordinary assembly floor
//   noise          typical level inside when in use, dB(A) (an estimate unless the source says otherwise)
//   separation     what the noise asks of homes above and below:
//                    'none'          nothing beyond an ordinary separating floor
//                    'acoustic'      an isolating floor or box-in-box, declared (acoustic: on the floor or buffer: on the room)
//                    'buffer-floor'  no bedroom directly above or below at all: impact and low-frequency noise beat any slab
//   hazard         'none' | 'low' | 'moderate' (hot work, flammable dust, chemicals in quantity, guarded machinery)
//                  | 'high' (molten metal, open fire, gas-fired furnaces, refrigerant plant)
//                  moderate and high: never directly under or over a bedroom, its own fire compartment (compartment: true);
//                  high: never directly under or over any home, and goods access
//   goods          'none' | 'trolley' (a passenger lift will do) | 'goods' (a goods lift or the ground floor) | 'ground' (a door
//                  straight to the street: boats, stone, forge fuel)
//   placement      'any' | 'ground' | 'roof'
//   minDims        [length, width] m: the smallest rectangle the venue's main room must hold (lanes, courts, ranges); null if any shape
//   scale          'home': fits in a home building at the sizes given; 'civic': needs a civic building (or a whole podium of its own)
//   source         { title, url, says } for the SPACE STANDARD, a page that was opened on 2026-12-04; null when none was found
//   basis          'source' (the area is the source's figure), 'derived' (worked from the source's figures, as `says` explains),
//                  'estimate' (no source for the area was opened: this project's estimate, and it says so)
//   refs           other pages opened for this entry's servicing or safety (not for its area)
//
// Plain data; no imports. Helpers at the bottom: areaFor(), bandFor(), VENUE_BY_ID, FAMILIES.

/** Sources opened for this catalogue (2026-12-04). Each entry quotes what it took in `says`. */
export const SOURCES = {
  bb103: { title: 'Department for Education, Building Bulletin 103: Area guidelines for mainstream schools (2014)', url: 'https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf' },
  cleapss: { title: 'CLEAPSS G14, Designing and planning laboratories', url: 'https://science.cleapss.org.uk/Resource/G014-Designing-and-Planning-Laboratories.pdf' },
  nih: { title: 'NIH Office of Research Facilities, Lab module design considerations (Technical Bulletin, December 2013)', url: 'https://orf.od.nih.gov/TechnicalResources/Documents/Technical%20Bulletins/13TB/Lab%20Module%20Design%20Considerations%20December%202013%20Bulletin_508.pdf' },
  fab: { title: 'Fab Foundation, Getting started', url: 'https://fabfoundation.org/getting-started' },
  striker: { title: 'Striker Bowling Solutions, Preplanning guide', url: 'https://strikerbowling.com/wp-content/uploads/2017/05/Preplanning-Guide.pdf' },
  topend: { title: 'Topend Sports, Ten-pin bowling facilities and sizes', url: 'https://www.topendsports.com/sport/tenpin/dimensions.htm' },
  squash: { title: 'Government of Western Australia, Sports dimensions guide: squash', url: 'https://cdn.dlgsc.wa.gov.au/sport-and-recreation/sports-dimensions-guide/squash' },
  judo: { title: 'Government of Western Australia, Sports dimensions guide: judo', url: 'https://cdn.dlgsc.wa.gov.au/sport-and-recreation/sports-dimensions-guide/judo' },
  boxing: { title: 'Government of Western Australia, Sports dimensions guide: boxing', url: 'https://cdn.dlgsc.wa.gov.au/sport-and-recreation/sports-dimensions-guide/boxing' },
  ice: { title: 'Government of Western Australia, Sports dimensions guide: ice hockey', url: 'https://cdn.dlgsc.wa.gov.au/sport-and-recreation/sports-dimensions-guide/ice-hockey' },
  tabletennis: { title: 'Government of Western Australia, Sports dimensions guide: table tennis', url: 'https://cdn.dlgsc.wa.gov.au/sport-and-recreation/sports-dimensions-guide/table-tennis' },
  iihf: { title: 'IIHF Ice Rink Guide', url: 'https://blob.iihf.com/iihf-media/iihfmvc/media/downloads/projects/ice%20rink%20guide/iihf_ice_rink_guide_web_pdf.pdf' },
  curling: { title: 'sportscotland, Curling sheet layout (facility guidance 040)', url: 'https://sportscotland.org.uk/media/5fkb0tjk/040-curling-sheet.pdf' },
  archery: { title: 'Archery GB, Archery facilities: guidance and specifications (2013)', url: 'https://archerygb.org/files/FacilityrequirementsandspecificationsFinalLOWRES-16543.pdf' },
  trackman: { title: 'Trackman support, TM4 simulator room dimension requirements', url: 'https://support.trackmangolf.com/hc/en-us/articles/5089892716699-TM4-Simulator-Room-Dimension-Requirements' },
  padel: { title: 'LTA, Rules of padel (FIP rules)', url: 'https://www.lta.org.uk/490bb5/siteassets/compete/padel/file/rules-of-padel.pdf' },
  billiards: { title: 'Brunswick Billiards, Room size requirements for your pool table', url: 'https://brunswickbilliards.com/blogs/buying-guides-inspiration/room-size-requirements' },
  boulder: { title: 'Sportsafe UK, Safety surfaces for climbing and bouldering walls', url: 'https://sportsafeuk.com/blog/safety-surfaces-for-climbing-bouldering-walls/' },
  library: { title: 'WebJunction, Space planning simplified (public library space needs)', url: 'https://www.webjunction.org/content/dam/WebJunction/Documents/webJunction/Space-Planning-Simplified.pdf' },
  cinema: { title: 'Independent Cinema Office, How to start a cinema: building design', url: 'https://www.independentcinemaoffice.org.uk/advice-support/how-to-start-a-cinema/building-design/' },
  ashdome: { title: 'Ash-Dome, Observatory domes: products', url: 'https://ashdome.com/products/' },
  victheatre: { title: 'Creative Victoria, Creative space design guides part 3: small multi-use theatre', url: 'https://creative.vic.gov.au/__data/assets/pdf_file/0020/2244800/Creative-Space-Design-Guides-PART-3-Small-multi-use-theatre.pdf' },
  brew: { title: 'Brew Your Own, Infrastructure needs for nanos', url: 'https://byo.com/articles/infrastructure-needs-for-nanos/' },
  float: { title: 'Government of Western Australia Department of Health, Guidelines for float tanks', url: 'https://smhs.health.wa.gov.au/~/media/Files/Corporate/general-documents/water/PDF/Guidelines-for-Float-Tanks.pdf' },
  skutt: { title: 'Skutt, General kiln installation', url: 'https://skutt.com/skutt-resources/resources-just-for-you/architectural-specifications/installation/' },
  glass: { title: 'Pittsburgh Glass Center, Hot shop', url: 'https://www.pittsburghglasscenter.org/hot-shop/' },
};
const src = (k, says) => ({ ...SOURCES[k], says });

export const FAMILIES = {
  making: 'Making and manufacturing',
  science: 'Science',
  play: 'Play and sport',
  arts: 'Arts and performance',
  food: 'Food and social',
  quiet: 'Quiet and care',
  nature: 'Growing and nature',
};
export const HAZARDS = ['none', 'low', 'moderate', 'high'];
export const SEPARATIONS = ['none', 'acoustic', 'buffer-floor'];
export const GOODS = ['none', 'trolley', 'goods', 'ground'];

// defaults for every entry; each entry overrides what differs
const D = { clear: 2.7, load: 5, noise: 60, separation: 'none', hazard: 'none', goods: 'trolley', placement: 'any', minDims: null, power: 'single', water: 'none',
  extraction: null, vibration: 'none', safety: [], robots: [], scale: 'home', refs: [] };
/** One entry: id, name, family, [unit, one], perUnit m2, fixed m2, [min, typical, max] capacity, the rest, source or null, basis, holds. */
const V = (id, name, family, [unit, one], perUnit, fixed, [min, typical, max], spec, source, basis, size) =>
  ({ id, name, family, unit, one, perUnit, fixed, cap: { min, typical, max }, ...D, ...spec, source, basis, size });

// The literal sizes (size: { min, typical, max }) were written by areaFor() and are checked by tests/venues-abundance.test.mjs.
export const VENUES = [
  // ================================================================ making and manufacturing
  V('machine-shop', 'Machine shop', 'making', ['workplaces', 'workplace'], 4.6, 30, [8, 16, 24],
    { clear: 3.5, load: 7.5, noise: 90, separation: 'buffer-floor', hazard: 'moderate', goods: 'goods', power: '3-phase', extraction: 'coolant-mist and dust extraction at the lathes and mills', vibration: 'high',
      safety: ['machines bolted to a slab designed for them', 'emergency stops on a common circuit', 'swarf and oily rags in metal bins'], robots: ['loading bar stock', 'clearing swarf'] },
    src('bb103', 'Resistant-materials workshop with heat bay (DAT46): 111 m2 for 24 workplaces, so 4.6 m2 a workplace; DT preparation and storage room at least 30 m2 (the fixed area).'), 'derived', { min: 66.8, typical: 103.6, max: 140.4 }),
  V('fab-lab', 'Fab lab', 'making', ['machine sets', 'machine set'], 37, 103, [1, 1, 3],
    { clear: 3.0, load: 5, noise: 78, separation: 'acoustic', hazard: 'low', power: '3-phase', extraction: 'laser cutters ducted to a roof extract', safety: ['laser cutters interlocked; never left running unattended'], robots: ['restocking sheet stock'] },
    src('fab', '"For a laboratory with one of each machine, 1500 square feet, or 140 square meters should be sufficient"; the Chicago lab with two of each is about 177 m2. 140 = 103 + 37, 177 = 103 + 2 x 37.'), 'derived', { min: 140, typical: 140, max: 214 }),
  V('robot-cell', 'CNC and robot-arm cell', 'making', ['cells', 'cell'], 30, 20, [1, 2, 4],
    { clear: 3.5, load: 10, noise: 85, separation: 'buffer-floor', hazard: 'moderate', goods: 'goods', power: '3-phase', extraction: 'dust extraction at the router', vibration: 'high',
      safety: ['each cell fenced, with an interlocked gate and light curtain', 'people program from outside the fence'], robots: ['all machine tending inside the fence', 'tool changes on the router'] },
    null, 'estimate', { min: 50, typical: 80, max: 140 }),
  V('foundry', 'Small foundry (bronze and aluminium casting)', 'making', ['pouring stations', 'pouring station'], 25, 40, [1, 2, 3],
    { clear: 5.0, load: 10, noise: 85, separation: 'buffer-floor', hazard: 'high', goods: 'ground', placement: 'ground', power: '3-phase', extraction: 'canopy hoods over the furnaces, ducted above the roof', vibration: 'low',
      safety: ['sand floor in the pouring area', 'no water near molten metal', 'its own fire compartment and a direct exit'], robots: ['lifting and pouring crucibles', 'knocking out moulds'] },
    null, 'estimate', { min: 65, typical: 90, max: 115 }),
  V('glass-hot-shop', 'Glass-blowing hot shop', 'making', ['workstations', 'workstation'], 32, 70, [2, 4, 8],
    { clear: 4.5, load: 7.5, noise: 80, separation: 'acoustic', hazard: 'high', goods: 'goods', power: '3-phase', extraction: 'hoods over the furnace, glory holes and annealers', vibration: 'none',
      safety: ['gas shut-off at the door', 'no combustible finishes within reach of the glory holes'], robots: ['charging the furnace with batch and cullet'] },
    src('glass', 'The Pittsburgh Glass Center hot shop "spans 3,500 square feet" (325 m2) with "eight workstations, each equipped with a glory hole and workbench" and two furnaces: 70 + 8 x 32 = 326 m2.'), 'derived', { min: 134, typical: 198, max: 326 },
    ),
  V('pottery', 'Pottery studio with kiln room', 'making', ['wheels and benches', 'wheel or bench'], 3.2, 15, [8, 16, 30],
    { clear: 3.0, load: 7.5, noise: 65, hazard: 'moderate', goods: 'goods', power: '3-phase', water: 'clay-trap sinks', extraction: 'kiln vents ducted outside', vibration: 'none',
      safety: ['kilns at least 18 in (0.46 m) from walls, no shelves above them', 'the kiln room is its own compartment'], robots: ['carrying 25 kg sacks of clay', 'loading kiln shelves'],
      refs: [src('skutt', 'Kilns "at least 18 inches from any wall"; vents to outside air; "Either phase power supply will work".')] },
    src('bb103', '3D art room (DAT03): 97 m2 for 30, so 3.2 m2 a place; the kiln room (15 m2) is this project\'s estimate.'), 'derived', { min: 40.6, typical: 66.2, max: 111 }),
  V('woodshop', 'Woodshop', 'making', ['benches', 'bench'], 4.3, 30, [6, 12, 24],
    { clear: 3.5, load: 7.5, noise: 95, separation: 'buffer-floor', hazard: 'moderate', goods: 'goods', power: '3-phase', extraction: 'local exhaust ventilation on every machine', vibration: 'high',
      safety: ['dust extraction interlocked with the machines', 'finishing booth separate from the machines'], robots: ['breaking down sheet stock on the panel saw', 'sweeping'] },
    src('bb103', 'Resistant-materials workshop (DAT43): 104 m2 for 24, so 4.3 m2 a bench; DT preparation and storage room at least 30 m2.'), 'derived', { min: 55.8, typical: 81.6, max: 133.2 }),
  V('textile-loom', 'Textile and loom room', 'making', ['looms and machines', 'loom or machine'], 3.3, 10, [6, 12, 25],
    { noise: 72, separation: 'acoustic', hazard: 'low', safety: ['fibre dust kept down by wet cleaning'], robots: [] },
    src('bb103', 'Constructional textiles (DAT25): 83 m2 for 25, so 3.3 m2 a place; 10 m2 of yarn store is this project\'s estimate.'), 'derived', { min: 29.8, typical: 49.6, max: 92.5 }),
  V('electronics-lab', 'Electronics lab', 'making', ['benches', 'bench'], 3.3, 10, [6, 12, 25],
    { noise: 55, hazard: 'low', extraction: 'solder-fume extraction at each bench', safety: ['earth-leakage protection on every bench circuit'] },
    src('bb103', 'Electronics and control systems (DAT28): 83 m2 for 25, so 3.3 m2 a bench.'), 'derived', { min: 29.8, typical: 49.6, max: 92.5 }),
  V('bike-workshop', 'Bike building and repair shop', 'making', ['work stands', 'work stand'], 8, 20, [3, 6, 12],
    { noise: 75, separation: 'acoustic', hazard: 'low', goods: 'goods', safety: ['solvent-free degreasing'], robots: ['wheel truing'] },
    null, 'estimate', { min: 44, typical: 68, max: 116 }),
  V('boatyard', 'Boat-building shed', 'making', ['hulls on the stocks', 'hull'], 60, 40, [1, 2, 3],
    { clear: 5.0, load: 10, noise: 85, separation: 'buffer-floor', hazard: 'moderate', goods: 'ground', placement: 'ground', minDims: [9, 5], power: '3-phase', extraction: 'resin and solvent extract', vibration: 'low',
      safety: ['resins and solvents in a flammables cabinet', 'a door wide enough to launch a 6 m hull'], robots: ['lifting and turning hulls'] },
    null, 'estimate', { min: 100, typical: 160, max: 220 }),
  V('food-production', 'Small-batch food production kitchen', 'making', ['production lines', 'production line'], 40, 30, [1, 2, 4],
    { load: 7.5, noise: 72, separation: 'acoustic', hazard: 'low', goods: 'goods', power: '3-phase', water: 'floor drains with grease trap', extraction: 'canopy hoods', safety: ['food-safety zoning: raw, cooked, packed'], robots: ['washing up', 'palletising'] },
    null, 'estimate', { min: 70, typical: 110, max: 190 }),
  V('brewery', 'Brewery (small brewhouse)', 'making', ['barrels of brewhouse', 'barrel of brewhouse'], 12, 40, [3, 7, 15],
    { clear: 4.0, load: 10, noise: 75, separation: 'acoustic', hazard: 'low', goods: 'goods', power: '3-phase', water: 'sloped floor to a trench drain', extraction: 'boil-kettle vent to outside', vibration: 'low',
      safety: ['CO2 alarm in the cold room'], robots: ['moving kegs and malt sacks'],
      refs: [src('brew', 'Plan on about 6 kW per barrel of brewhouse capacity; the boil kettle must vent to the exterior; a floor drain within squeegee reach.')] },
    null, 'estimate', { min: 76, typical: 124, max: 220 }),
  V('print-shop', 'Print shop (letterpress and risograph)', 'making', ['presses', 'press'], 10, 25, [2, 4, 8],
    { load: 7.5, noise: 78, separation: 'acoustic', hazard: 'low', goods: 'goods', extraction: 'general extract for inks and wash-up', safety: ['solvent wash-up in a ventilated sink'], robots: ['moving paper pallets'] },
    null, 'estimate', { min: 45, typical: 65, max: 105 }),
  V('jewellery', 'Jewellery and metalsmith bench room', 'making', ['benches', 'bench'], 4, 12, [4, 8, 16],
    { noise: 75, separation: 'acoustic', hazard: 'moderate', extraction: 'bench extraction for polishing and soldering', safety: ['torches on a gas manifold with shut-off', 'pickle and acids in a ventilated cabinet'] },
    null, 'estimate', { min: 28, typical: 44, max: 76 }),
  V('forge', 'Forge', 'making', ['forges', 'forge'], 20, 20, [1, 2, 4],
    { clear: 4.0, load: 10, noise: 100, separation: 'buffer-floor', hazard: 'high', goods: 'ground', placement: 'ground', power: '3-phase', extraction: 'forge hoods ducted above the roof', vibration: 'high',
      safety: ['anvils on their own foundations', 'quench tanks lidded'], robots: ['power-hammer feeding'] },
    null, 'estimate', { min: 40, typical: 60, max: 100 }),
  V('leather-upholstery', 'Leather and upholstery workroom', 'making', ['benches', 'bench'], 5, 10, [3, 6, 12],
    { noise: 65, hazard: 'low', extraction: 'extract at the adhesive bench', safety: [] },
    null, 'estimate', { min: 25, typical: 40, max: 70 }),
  V('bookbinding', 'Bookbinding and paper room', 'making', ['benches', 'bench'], 4, 8, [3, 6, 12],
    { noise: 55, safety: [] },
    null, 'estimate', { min: 20, typical: 32, max: 56 }),
  V('stone-yard', 'Stone-carving yard (covered)', 'making', ['bankers', 'banker'], 12, 20, [2, 4, 8],
    { clear: 4.0, load: 15, noise: 95, separation: 'buffer-floor', hazard: 'moderate', goods: 'ground', placement: 'ground', extraction: 'on-tool water suppression and dust extraction for silica', vibration: 'high',
      safety: ['wet cutting only', 'RPE for anyone inside'], robots: ['lifting blocks onto the bankers'] },
    null, 'estimate', { min: 44, typical: 68, max: 116 }),
  V('drone-cage', 'Drone and robot test cage', 'making', ['cages', 'cage'], 60, 10, [1, 1, 2],
    { clear: 4.5, noise: 75, separation: 'acoustic', hazard: 'low', minDims: [8, 6], safety: ['netted on all sides and overhead'] },
    null, 'estimate', { min: 70, typical: 70, max: 130 }),

  // ================================================================ science
  V('chem-lab', 'Chemistry teaching lab', 'science', ['workplaces', 'workplace'], 2.83, 20, [8, 16, 30],
    { clear: 3.0, load: 5, noise: 60, hazard: 'moderate', goods: 'goods', water: 'lab sinks and gas', extraction: 'ducted fume cupboards rising above roof level', vibration: 'none',
      safety: ['a separate, lockable, ventilated chemical store off the prep room', 'flammables in a lockable cabinet; gas cylinders stored apart', 'accessible shut-offs for gas, electricity and water'], robots: ['carrying stock from the store'],
      refs: [src('bb103', 'General science laboratory (SCI05): 83 m2 for 30.')] },
    src('cleapss', '"For 30 pupils at key stages 3 and 4, 85 m2 is recommended" (2.83 m2 a place); "a separate, lockable, ventilated, chemical store is highly desirable, preferably opening off the preparation room"; fume-cupboard "ducts must rise to above roof level". The 20 m2 prep room and store is this project\'s estimate.'), 'derived', { min: 42.6, typical: 65.3, max: 104.9 }),
  V('bio-lab', 'Wet biology lab (BSL-1)', 'science', ['bench places', 'bench place'], 10, 25, [4, 8, 16],
    { clear: 3.0, load: 5, noise: 60, hazard: 'low', goods: 'goods', water: 'hand-wash sink by the door', extraction: 'a biosafety cabinet', vibration: 'low',
      safety: ['hand-wash sink by the exit', 'autoclave for waste', '5 ft (1.5 m) clear between a biosafety cabinet and the opposite bench'], robots: ['autoclave runs', 'media prep'] },
    src('nih', 'The 11 ft (3.35 m) module is "the ideal module width for most biomedical research labs", with a 5 ft 6 in aisle between 30 in benches. A 3.35 x 9 m module (30 m2) taken as three bench places is this project\'s reading (10 m2 a place); 25 m2 of autoclave, cold room and cabinet space is an estimate.'), 'derived', { min: 65, typical: 105, max: 185 }),
  V('physics-lab', 'Physics and optics lab', 'science', ['workplaces', 'workplace'], 3.0, 10, [8, 16, 30],
    { clear: 3.0, noise: 55, hazard: 'low', vibration: 'sensitive', safety: ['class 3B and 4 lasers behind an interlocked door'], robots: [] },
    src('bb103', 'Specialist science laboratory (SCI11): 90 m2 for 30, so 3 m2 a place; a 10 m2 dark optics bay is this project\'s estimate.'), 'derived', { min: 34, typical: 58, max: 100 }),
  V('observatory', 'Observatory dome', 'science', ['domes', 'dome'], 20, 15, [1, 1, 2],
    { clear: 4.0, load: 5, noise: 40, placement: 'roof', minDims: [5.1, 5.1], vibration: 'sensitive', safety: ['red lighting on the stair'], robots: [] },
    src('ashdome', 'Ash-Dome Model R is sized "for smaller telescopes" at 16 ft 6 in (5.03 m) diameter: pi x 2.5^2 = 20 m2 a dome. The 15 m2 warm room is this project\'s estimate.'), 'derived', { min: 35, typical: 35, max: 55 }),
  V('materials-lab', 'Materials testing lab', 'science', ['test rigs', 'test rig'], 15, 20, [2, 4, 6],
    { clear: 3.5, load: 15, noise: 80, separation: 'acoustic', hazard: 'low', goods: 'goods', power: '3-phase', vibration: 'high', safety: ['guards on the tensile frame'], robots: ['loading specimens'] },
    null, 'estimate', { min: 50, typical: 80, max: 110 }),
  V('hydroponics', 'Hydroponics and vertical-farm lab', 'science', ['racks', 'rack'], 6, 15, [4, 10, 20],
    { clear: 3.0, load: 7.5, noise: 55, hazard: 'low', water: 'floor drains and a nutrient room', safety: ['electrics above flood level'], robots: ['harvesting', 'moving racks'] },
    null, 'estimate', { min: 39, typical: 75, max: 135 }),
  V('microscopy', 'Microscopy room', 'science', ['microscopes', 'microscope'], 5, 8, [4, 8, 12],
    { noise: 45, vibration: 'sensitive', safety: [] },
    null, 'estimate', { min: 28, typical: 48, max: 68 }),
  V('radio-room', 'Radio room (amateur radio and SDR)', 'science', ['operating positions', 'operating position'], 5, 6, [2, 4, 8],
    { noise: 55, placement: 'any', safety: ['antennas on the roof, earthed'] },
    null, 'estimate', { min: 16, typical: 26, max: 46 }),
  V('planetarium-small', 'Small planetarium dome', 'science', ['seats', 'seat'], 1.0, 30, [20, 40, 60],
    { clear: 6.0, noise: 75, separation: 'acoustic', minDims: [7.5, 7.5], safety: [] },
    null, 'estimate', { min: 50, typical: 70, max: 90 }),
  V('aquarium-lab', 'Aquarium and freshwater biology room', 'science', ['tanks', 'tank'], 4, 10, [4, 10, 20],
    { load: 10, noise: 50, hazard: 'low', water: 'floor drains', safety: ['bunded floor'] },
    null, 'estimate', { min: 26, typical: 50, max: 90 }),
  V('weather-station', 'Weather and air-quality station', 'science', ['instrument masts', 'instrument mast'], 10, 10, [1, 2, 3],
    { noise: 40, placement: 'roof', safety: [] },
    null, 'estimate', { min: 20, typical: 30, max: 40 }),

  // ================================================================ play and sport
  V('bowling', 'Bowling alley', 'play', ['lanes', 'lane'], 61, 60, [2, 6, 12],
    { clear: 3.66, load: 5, noise: 90, separation: 'buffer-floor', hazard: 'none', goods: 'goods', minDims: [26.9, 3.4], power: '3-phase', vibration: 'high',
      safety: ['pinsetter service aisle behind the machines, robot access only while running'], robots: ['pinsetter maintenance', 'lane oiling'],
      refs: [src('topend', 'Foul line to head pin 60 ft; lane 41-42 in wide; lane and gutters 60-60 1/4 in; an approach of at least 15 ft.')] },
    src('striker', 'Add 11 ft 1 1/4 in (3.38 m) for each pair of lanes; lane with pinsetter and approach 83 ft 4 1/2 in (25.41 m), 5 ft behind the pinsetters, a 30 ft concourse preferred: 36.07 m long. 3.38 x 36.07 / 2 = 61 m2 a lane. Ceiling 10-12 ft above the lane (12 recommended). The 60 m2 of side aisles, ball and shoe store is this project\'s estimate.'), 'derived', { min: 182, typical: 426, max: 792 }),
  V('racing-sims', 'Racing simulators', 'play', ['rigs', 'rig'], 6, 15, [4, 8, 16],
    { noise: 78, separation: 'acoustic', vibration: 'low', power: 'single', safety: ['motion rigs on their own isolated plinths'] },
    null, 'estimate', { min: 39, typical: 63, max: 111 }),
  V('squash', 'Squash courts', 'play', ['courts', 'court'], 75, 20, [1, 2, 4],
    { clear: 5.64, load: 5, noise: 88, separation: 'buffer-floor', minDims: [9.75, 6.4], vibration: 'high', safety: ['glass back wall, toughened'] },
    src('squash', 'Singles court 9.75 x 6.4 m (62.4 m2), minimum clear height 5.64 m. Walls, the glass back and a strip of gallery behind it bring a court to about 75 m2 (this project\'s allowance); 20 m2 of changing is an estimate.'), 'derived', { min: 95, typical: 170, max: 320 }),
  V('bouldering', 'Bouldering room', 'play', ['climbers on the wall', 'climber'], 6, 20, [10, 20, 40],
    { clear: 4.8, load: 5, noise: 75, separation: 'acoustic', vibration: 'low', safety: ['wall no higher than 4.5 m', 'at least 300 mm of impact matting under the whole wall'], robots: ['resetting problems overnight'],
      refs: [src('boulder', 'A "minimum depth of 300mm of matting should be installed where a maximum climbing height of 4.5 metres is possible".')] },
    null, 'estimate', { min: 80, typical: 140, max: 260 }),
  V('golf-sims', 'Golf simulators', 'play', ['bays', 'bay'], 35, 10, [1, 2, 4],
    { clear: 3.35, noise: 70, separation: 'acoustic', minDims: [6.5, 4.5], safety: ['impact screen with 0.3 m behind it'] },
    src('trackman', 'Ceiling minimum 9 ft (2.75 m), recommended 11 ft (3.35 m); hitting area to the impact screen 10-12 ft, 1 ft behind the screen. A bay 7 x 5 m (35 m2, with the tee box and a sofa) is this project\'s reading: the page gives no width.'), 'derived', { min: 45, typical: 80, max: 150 }),
  V('archery', 'Archery range (18 m)', 'play', ['lanes', 'lane'], 36, 30, [4, 8, 12],
    { clear: 3.0, noise: 60, minDims: [30, 5], safety: ['no door into the range forward of the shooting line', 'backstop netting hung loose, 3 m behind the targets', 'window shields below 2 m'] },
    src('archery', 'Shooting distance 18 m; lanes of 1.2 m in the drawings (80 cm a minimum); 3 m behind the targets for netting; equipment, waiting and shooting zones of 3 m each; "about 30-36 m" of room for 18 m; internal clearance of 3 m. 1.2 x 30 = 36 m2 a lane; 30 m2 of bow store is an estimate.'), 'derived', { min: 174, typical: 318, max: 462 }),
  V('ice-rink', 'Ice rink', 'play', ['ice pads', 'ice pad'], 2500, 0, [1, 1, 1],
    { clear: 6.0, load: 10, noise: 85, separation: 'buffer-floor', hazard: 'moderate', goods: 'ground', placement: 'ground', minDims: [56, 26], power: '3-phase', vibration: 'low', scale: 'civic',
      safety: ['refrigeration plant room of its own (ammonia or CO2), with gas detection', 'ice resurfacer room vented'], robots: ['resurfacing the ice'],
      refs: [src('ice', 'IIHF pad 26-30 x 56-60 m with corners of 7-8.5 m radius.')] },
    src('iihf', 'At least one ice pad of 26-30 x 56-60 m; the example training rinks are 2,420-2,590 m2 in all; a mechanical room for compressors of 45.5 m2 and an ice-resurfacer room of 47 m2; "minimum free space between the ice surface and the bottom of steel trusses should be at least 5-7 meters".'), 'source', { min: 2500, typical: 2500, max: 2500 }),
  V('curling', 'Curling sheets', 'play', ['sheets', 'sheet'], 240, 60, [1, 2, 4],
    { clear: 4.0, load: 10, noise: 70, separation: 'acoustic', hazard: 'moderate', goods: 'goods', placement: 'ground', minDims: [45.72, 5], power: '3-phase', scale: 'civic',
      safety: ['refrigeration plant in its own room with gas detection'], robots: ['pebbling and scraping the ice'] },
    src('curling', 'Sheet 45.72 x 5 m ideal (44.50 x 4.42 minimum); no space is needed between adjoining sheets. 45.72 x 5 = 229 m2, taken as 240 with the hack ends; 60 m2 of plant and warm room is an estimate.'), 'derived', { min: 300, typical: 540, max: 1020 }),
  V('trampoline', 'Trampoline hall', 'play', ['trampolines', 'trampoline'], 12, 30, [6, 12, 24],
    { clear: 6.0, noise: 88, separation: 'buffer-floor', vibration: 'high', safety: ['pads over every frame and spring', 'one jumper per bed'] },
    null, 'estimate', { min: 102, typical: 174, max: 318 }),
  V('esports', 'E-sports arena', 'play', ['stations', 'station'], 3, 40, [10, 20, 40],
    { noise: 82, separation: 'acoustic', power: '3-phase', safety: ['cooling sized for the machines'] },
    null, 'estimate', { min: 70, typical: 100, max: 160 }),
  V('billiards', 'Billiards room', 'play', ['tables', 'table'], 23.4, 10, [2, 4, 8],
    { load: 5, noise: 65, minDims: [5.5, 4.3], safety: [] },
    src('billiards', 'A 9 ft table with a standard 58 in cue: "Recommended room size: 14\' x 18\'" (4.27 x 5.49 m = 23.4 m2 a table); 10 m2 for the cue rack and seats is an estimate.'), 'derived', { min: 56.8, typical: 103.6, max: 197.2 }),
  V('skate-bowl', 'Indoor skate bowl', 'play', ['bowls', 'bowl'], 250, 50, [1, 1, 2],
    { clear: 4.5, load: 7.5, noise: 90, separation: 'buffer-floor', vibration: 'high', minDims: [16, 12], safety: ['flat run-off around the coping'] },
    null, 'estimate', { min: 300, typical: 300, max: 550 }),
  V('dojo', 'Dojo (judo and aikido mat)', 'play', ['contest areas', 'contest area'], 196, 30, [1, 1, 2],
    { clear: 3.5, load: 5, noise: 80, separation: 'acoustic', vibration: 'low', minDims: [14, 14], safety: ['sprung, matted floor wall to wall'] },
    src('judo', '"The contest area is a minimum of 8m x 8m"; "The outer zone is the safety area and is a minimum of 3m wide"; the competition area is "a minimum of 14m x 14m" (196 m2). 30 m2 of changing is an estimate.'), 'derived', { min: 226, typical: 226, max: 422 }),
  V('boxing', 'Boxing gym', 'play', ['rings', 'ring'], 139, 60, [1, 1, 2],
    { clear: 3.5, load: 7.5, noise: 88, separation: 'buffer-floor', vibration: 'high', minDims: [11.8, 11.8], safety: [] },
    src('boxing', '"The ring is 6.10m square inside the line of the ropes", the platform "7.80m squared". With 2 m clear round the platform: 11.8 x 11.8 = 139 m2 a ring; 60 m2 of bag and skipping floor is an estimate.'), 'derived', { min: 199, typical: 199, max: 338 }),
  V('table-tennis', 'Table tennis hall', 'play', ['tables', 'table'], 98, 15, [1, 2, 6],
    { clear: 4.0, noise: 70, separation: 'acoustic', minDims: [14, 7], safety: [] },
    null, 'estimate', { min: 113, typical: 211, max: 603 },
    ),
  V('padel', 'Padel court', 'play', ['courts', 'court'], 260, 20, [1, 1, 3],
    { clear: 6.0, load: 5, noise: 85, separation: 'buffer-floor', minDims: [24, 11], safety: ['no obstacle within 2 x 4 m outside each opening, 3 m high'] },
    src('padel', 'Court "10 metres wide by 20 metres long"; "Minimum height must be 6 metres" (8 suggested for new courts); a clear zone at least 2 m wide and 4 m long outside each side. About 24 x 11 m with run-off = 260 m2 (this project\'s allowance).'), 'derived', { min: 280, typical: 280, max: 800 }),
  V('fencing', 'Fencing salle', 'play', ['pistes', 'piste'], 63, 15, [1, 2, 4],
    { clear: 3.5, noise: 70, separation: 'acoustic', minDims: [18, 3.5], safety: [] },
    null, 'estimate', { min: 78, typical: 141, max: 267 }),
  V('dance-studio', 'Dance studio', 'arts', ['dancers', 'dancer'], 3.5, 15, [20, 30, 40],
    { clear: 3.5, load: 5, noise: 85, separation: 'acoustic', vibration: 'low', minDims: [10, 8], safety: ['sprung floor'] },
    src('bb103', 'Activity or dance studio: "at least 120 m2, minimum internal width 10 m, height at least 3.5 m, sprung floor"; for a class of 30 that is 15 + 30 x 3.5 = 120 m2.'), 'derived', { min: 85, typical: 120, max: 155 }),
  V('badminton', 'Badminton hall', 'play', ['courts', 'court'], 148.5, 30, [1, 2, 4],
    { clear: 7.5, load: 5, noise: 75, separation: 'acoustic', minDims: [18, 8.25], safety: [] },
    src('bb103', 'Sports hall "18 m x 33 m (four courts) x 7.5 m high": 594 m2 for four badminton courts, 148.5 m2 a court; 30 m2 of store is an estimate.'), 'derived', { min: 178.5, typical: 327, max: 624 }),
  V('roller-rink', 'Roller-skating rink', 'play', ['skaters at once', 'skater'], 5, 60, [20, 40, 80],
    { clear: 4.0, noise: 88, separation: 'buffer-floor', vibration: 'high', safety: [] },
    null, 'estimate', { min: 160, typical: 260, max: 460 }),
  V('batting-cages', 'Batting and bowling nets', 'play', ['nets', 'net'], 80, 15, [1, 2, 4],
    { clear: 4.5, noise: 80, separation: 'acoustic', minDims: [22, 3.6], safety: ['netted overhead'] },
    null, 'estimate', { min: 95, typical: 175, max: 335 }),
  V('circus', 'Circus and aerial studio', 'play', ['rigging points', 'rigging point'], 25, 30, [2, 4, 8],
    { clear: 7.0, load: 5, noise: 75, separation: 'acoustic', safety: ['rated rigging points tested yearly', 'crash mats under every point'] },
    null, 'estimate', { min: 80, typical: 130, max: 230 }),
  V('mini-golf', 'Indoor crazy golf', 'play', ['holes', 'hole'], 15, 20, [6, 9, 18],
    { noise: 65, safety: [] },
    null, 'estimate', { min: 110, typical: 155, max: 290 }),
  V('escape-rooms', 'Escape rooms', 'play', ['rooms', 'room'], 25, 15, [1, 2, 4],
    { noise: 65, safety: ['every lock opens from inside in an alarm'] },
    null, 'estimate', { min: 40, typical: 65, max: 115 }),
  V('vr-arena', 'Free-roam VR arena', 'play', ['players at once', 'player'], 10, 20, [4, 8, 16],
    { noise: 65, minDims: [8, 8], safety: ['clear floor, padded walls'] },
    null, 'estimate', { min: 60, typical: 100, max: 180 }),
  V('board-games', 'Board-game and chess room', 'play', ['tables', 'table'], 4, 10, [6, 12, 24],
    { noise: 60, safety: [] },
    null, 'estimate', { min: 34, typical: 58, max: 106 }),
  V('model-railway', 'Model railway room', 'play', ['layouts', 'layout'], 30, 10, [1, 2, 3],
    { noise: 55, safety: [] },
    null, 'estimate', { min: 40, typical: 70, max: 100 }),
  V('spin-studio', 'Spin and rowing studio', 'play', ['bikes and ergs', 'bike or erg'], 3.5, 15, [10, 20, 30],
    { noise: 92, separation: 'buffer-floor', vibration: 'high', safety: [] },
    null, 'estimate', { min: 50, typical: 85, max: 120 }),

  // ================================================================ arts and performance
  V('recording-studio', 'Recording studio', 'arts', ['musicians in the live room', 'musician'], 2.25, 8, [4, 8, 16],
    { clear: 3.0, noise: 100, separation: 'acoustic', power: 'single', safety: ['box-in-box construction, floated floor'] },
    src('bb103', 'Recording studio (RES15): 9 m2 for 4 (2.25 m2 a musician); control room for recording (RES14): 8 m2 for 3 (the fixed area).'), 'derived', { min: 17, typical: 26, max: 44 }),
  V('band-rooms', 'Band rehearsal rooms', 'arts', ['rooms', 'room'], 16, 6, [2, 4, 8],
    { clear: 3.0, noise: 105, separation: 'buffer-floor', safety: ['box-in-box rooms; lobbies between doors'] },
    src('bb103', 'Extensive music practice room "incl. drums" (RES13): 16 m2 for up to 7; 6 m2 of instrument store is an estimate.'), 'derived', { min: 38, typical: 70, max: 134 }),
  V('practice-rooms', 'Music practice rooms', 'arts', ['rooms', 'room'], 8, 4, [3, 6, 12],
    { noise: 90, separation: 'acoustic', safety: [] },
    src('bb103', 'Music practice / group room (RES12): 8 m2 for 3.'), 'derived', { min: 28, typical: 52, max: 100 }),
  V('black-box', 'Black-box theatre', 'arts', ['seats', 'seat'], 1.5, 205, [60, 100, 160],
    { clear: 5.0, load: 7.5, noise: 95, separation: 'acoustic', minDims: [12, 10], safety: ['two exits from the auditorium', 'rated rigging grid'], robots: ['rigging and flying'] },
    src('victheatre', '"Allow 1.5 sqm per person for seating"; stage "minimum 10m wide x 10m deep" with an offstage area 2.5 x 10 m (125 m2); two dressing rooms at 4 m2 an occupant, a 20 m2 control room and about 45 m2 of stores bring the fixed area to about 205 m2; "minimum 5m from finished floor level to the underside of the technical grid"; stage floor 7.5 kPa.'), 'derived', { min: 295, typical: 355, max: 445 }),
  V('cinema', 'Cinema', 'arts', ['seats', 'seat'], 1.1, 45, [20, 60, 150],
    { clear: 4.0, noise: 88, separation: 'acoustic', safety: ['raked seating with handrails'] },
    src('cinema', 'Auditorium area "75 seats: 125 m2", "150 seats: 190 m2", "200 seats: 270 m2", at 1.10-1.20 m rows and 550-600 mm seats: 45 + 1.1 x seats fits all three within 11%. The 4.0 m clear height for a small room is this project\'s estimate.'), 'derived', { min: 67, typical: 111, max: 210 }),
  V('darkroom', 'Darkroom', 'arts', ['enlargers', 'enlarger'], 4, 10, [2, 4, 8],
    { noise: 45, hazard: 'low', water: 'sinks with silver recovery', extraction: 'general extract for chemistry', safety: ['light lock, not a door'] },
    null, 'estimate', { min: 18, typical: 26, max: 42 }),
  V('gallery', 'Gallery', 'arts', ['metres of hanging wall', 'metre of hanging wall'], 2.5, 15, [20, 60, 160],
    { clear: 3.5, noise: 45, goods: 'goods', safety: [] },
    null, 'estimate', { min: 65, typical: 165, max: 415 }),
  V('film-stage', 'Film and photo stage', 'arts', ['stages', 'stage'], 120, 40, [1, 1, 2],
    { clear: 6.0, load: 7.5, noise: 50, separation: 'acoustic', goods: 'goods', power: '3-phase', minDims: [12, 10], safety: ['rated lighting grid'] },
    null, 'estimate', { min: 160, typical: 160, max: 280 }),
  V('painting-studio', 'Painting and life-drawing studio', 'arts', ['easels', 'easel'], 2.77, 10, [8, 16, 30],
    { clear: 3.0, noise: 50, hazard: 'low', water: 'sinks', extraction: 'extract for solvents', safety: ['solvents in a flammables cabinet'] },
    src('bb103', 'General art room (DAT02): 83 m2 for 30 (2.77 m2 a place); 10 m2 of store is an estimate.'), 'derived', { min: 32.2, typical: 54.3, max: 93.1 }),
  V('puppet-theatre', 'Puppet theatre', 'arts', ['seats', 'seat'], 1.0, 40, [30, 50, 80],
    { clear: 3.5, noise: 75, separation: 'acoustic', safety: [] },
    null, 'estimate', { min: 70, typical: 90, max: 120 }),
  V('choir-room', 'Choir and orchestra rehearsal room', 'arts', ['players and singers', 'player or singer'], 2.77, 15, [20, 40, 80],
    { clear: 4.0, noise: 95, separation: 'acoustic', safety: [] },
    src('bb103', 'Music recital / drama studio (PER04): 83 m2 for 30 (2.77 m2 a place); 15 m2 of instrument store is an estimate.'), 'derived', { min: 70.4, typical: 125.8, max: 236.6 }),
  V('podcast-booths', 'Podcast and voice booths', 'arts', ['booths', 'booth'], 6, 4, [2, 4, 8],
    { noise: 60, separation: 'acoustic', safety: [] },
    null, 'estimate', { min: 16, typical: 28, max: 52 }),
  V('karaoke', 'Karaoke rooms', 'arts', ['rooms', 'room'], 12, 6, [2, 4, 8],
    { noise: 95, separation: 'acoustic', safety: [] },
    null, 'estimate', { min: 30, typical: 54, max: 102 }),
  V('drama-studio', 'Drama studio', 'arts', ['players', 'player'], 3, 0, [10, 20, 30],
    { clear: 4.0, noise: 85, separation: 'acoustic', safety: [] },
    src('bb103', 'Drama studio (PER05): 90 m2 for 30, so 3 m2 a player.'), 'derived', { min: 30, typical: 60, max: 90 }),

  // ================================================================ food and social
  V('test-kitchen', 'Test kitchen', 'food', ['cooks', 'cook'], 4.3, 15, [6, 12, 24],
    { clear: 2.7, load: 5, noise: 70, separation: 'acoustic', hazard: 'low', goods: 'trolley', power: '3-phase', water: 'sinks and a grease trap', extraction: 'canopy hoods ducted to the roof',
      safety: ['gas interlocked with the canopy extract'], robots: ['washing up', 'restocking'] },
    src('bb103', 'Food room (DAT35): 104 m2 for 24, so 4.3 m2 a cook; 15 m2 of pantry and cold store is an estimate.'), 'derived', { min: 40.8, typical: 66.6, max: 118.2 }),
  V('supper-club', 'Supper club', 'food', ['covers', 'cover'], 1.4, 30, [16, 30, 60],
    { noise: 72, separation: 'acoustic', hazard: 'low', extraction: 'canopy over the open kitchen', safety: [] },
    null, 'estimate', { min: 52.4, typical: 72, max: 114 }),
  V('tea-house', 'Tea house', 'food', ['guests', 'guest'], 2, 10, [8, 16, 30],
    { noise: 45, safety: [] },
    null, 'estimate', { min: 26, typical: 42, max: 70 }),
  V('bakery-school', 'Bakery school', 'food', ['bakers', 'baker'], 4.3, 25, [6, 12, 20],
    { load: 7.5, noise: 68, hazard: 'low', goods: 'goods', power: '3-phase', extraction: 'hood over the deck oven', safety: ['flour dust kept down; no open flame by the flour store'], robots: ['moving sacks', 'washing up'] },
    src('bb103', 'Food room (DAT35): 104 m2 for 24, so 4.3 m2 a baker; 25 m2 of deck oven, prover and flour store is an estimate.'), 'derived', { min: 50.8, typical: 76.6, max: 111 }),
  V('wine-cellar', 'Wine cellar and tasting room', 'food', ['tasting seats', 'tasting seat'], 2, 30, [8, 16, 30],
    { noise: 50, load: 10, safety: [] },
    null, 'estimate', { min: 46, typical: 62, max: 90 }),
  V('roastery', 'Coffee roastery', 'food', ['roasters', 'roaster'], 25, 20, [1, 2, 3],
    { noise: 75, separation: 'acoustic', hazard: 'moderate', goods: 'goods', power: '3-phase', extraction: 'roaster flue with afterburner, above the roof', safety: ['chaff collector emptied daily'] },
    null, 'estimate', { min: 45, typical: 70, max: 95 }),
  V('ferment-kitchen', 'Fermentation and preserving kitchen', 'food', ['stations', 'station'], 6, 15, [3, 6, 10],
    { noise: 60, hazard: 'low', water: 'sinks', safety: [] },
    null, 'estimate', { min: 33, typical: 51, max: 75 }),

  // ================================================================ quiet and care
  V('reading-room', 'Reading room', 'quiet', ['reader seats', 'reader seat'], 2.6, 10, [12, 30, 60],
    { noise: 35, safety: [] },
    src('library', 'General reader seats: "Multiply by 25 to 30 square feet per seat" (reference seating 27.5 sq ft = 2.6 m2); 10 m2 of shelving and desk is an estimate.'), 'derived', { min: 41.2, typical: 88, max: 166 }),
  V('writing-room', 'Writing room', 'quiet', ['carrels', 'carrel'], 4, 6, [4, 10, 20],
    { noise: 35, safety: [] },
    src('library', 'Oversized study carrels: 40 to 45 sq ft (about 4 m2) each.'), 'derived', { min: 22, typical: 46, max: 86 }),
  V('sauna', 'Sauna and bathing room', 'quiet', ['bathers at once', 'bather'], 8, 40, [6, 20, 50],
    { clear: 3.0, load: 7.5, noise: 55, hazard: 'low', water: 'pools, showers and floor drains', extraction: 'humidity extract', safety: ['heater guard and a timer', 'non-slip floors'], robots: ['cleaning and water testing'] },
    null, 'estimate', { min: 88, typical: 200, max: 440 }),
  V('float-rooms', 'Float rooms', 'quiet', ['tanks', 'tank'], 12, 10, [1, 2, 4],
    { load: 10, noise: 40, hazard: 'low', water: 'a shower in every room', extraction: '10 L/s of fresh air a person', safety: ['floors designed for half a tonne of Epsom salt a tank'],
      refs: [src('float', '"Epsom salts used in each tank (500-550kg)"; "Minimum required ventilation rates are 10L/s of fresh air per person"; floors "suitable to bear the combined weight".')] },
    null, 'estimate', { min: 22, typical: 34, max: 58 }),
  V('chapel', 'Contemplation room', 'quiet', ['seats', 'seat'], 1.2, 10, [10, 20, 40],
    { noise: 35, safety: [] },
    null, 'estimate', { min: 22, typical: 34, max: 58 }),
  V('listening-room', 'Music listening room', 'quiet', ['seats', 'seat'], 2.5, 15, [6, 12, 24],
    { noise: 85, separation: 'acoustic', safety: [] },
    null, 'estimate', { min: 30, typical: 45, max: 75 }),
  V('hammam', 'Steam room and hammam', 'quiet', ['bathers at once', 'bather'], 5, 25, [6, 12, 20],
    { load: 7.5, noise: 50, hazard: 'low', water: 'floor drains', extraction: 'humidity extract', safety: ['non-slip floors'] },
    null, 'estimate', { min: 55, typical: 85, max: 125 }),
  V('nap-room', 'Nap room', 'quiet', ['pods', 'pod'], 4, 6, [4, 8, 16],
    { noise: 30, safety: [] },
    null, 'estimate', { min: 22, typical: 38, max: 70 }),

  // ================================================================ growing and nature
  V('tropical-house', 'Tropical glasshouse room', 'nature', ['benches', 'bench'], 6, 10, [4, 8, 16],
    { clear: 4.0, load: 7.5, noise: 40, placement: 'roof', water: 'misting and drains', safety: [] },
    null, 'estimate', { min: 34, typical: 58, max: 106 }),
  V('mushroom-room', 'Mushroom growing room', 'nature', ['racks', 'rack'], 3, 8, [4, 8, 16],
    { noise: 45, water: 'humidifier and drain', safety: [] },
    null, 'estimate', { min: 20, typical: 32, max: 56 }),
  V('honey-room', 'Beekeeping and honey room', 'nature', ['extraction stations', 'extraction station'], 8, 10, [1, 2, 4],
    { noise: 50, placement: 'roof', water: 'sinks', safety: [] },
    null, 'estimate', { min: 18, typical: 26, max: 42 }),
  V('seed-library', 'Seed library and herbarium', 'nature', ['cabinets', 'cabinet'], 1.5, 15, [6, 12, 24],
    { noise: 35, safety: [] },
    null, 'estimate', { min: 24, typical: 33, max: 51 }),
  V('aquaponics', 'Aquaponics room', 'nature', ['fish tanks with beds', 'fish tank with beds'], 10, 10, [2, 4, 8],
    { load: 10, noise: 50, water: 'bunded floor and drains', safety: [] },
    null, 'estimate', { min: 30, typical: 50, max: 90 }),
  V('potting-shed', 'Potting shed and tool store', 'nature', ['benches', 'bench'], 5, 8, [2, 4, 8],
    { noise: 45, water: 'sinks', safety: [] },
    null, 'estimate', { min: 18, typical: 28, max: 48 }),
];

// ------------------------------------------------------------------ helpers

export const VENUE_BY_ID = Object.fromEntries(VENUES.map((v) => [v.id, v]));
const r1 = (x) => Math.round(x * 10) / 10;
/** The standard area of a venue at a capacity: fixed + perUnit x capacity (m2, to 0.1). */
export function areaFor(v, capacity) {
  const e = typeof v === 'string' ? VENUE_BY_ID[v] : v;
  return r1(e.fixed + e.perUnit * capacity);
}
/** The band a drawn venue may sit in: 0.85 to 1.25 x the standard area (the validator's comfort band, used for every venue). */
export const SIZE_BAND = [0.85, 1.25];
export function bandFor(v, capacity) {
  const a = areaFor(v, capacity);
  return [r1(a * SIZE_BAND[0]), r1(a * SIZE_BAND[1])];
}
/** "8 lanes", "1 lane". */
export function holdsText(v, capacity) {
  const e = typeof v === 'string' ? VENUE_BY_ID[v] : v;
  return `${capacity} ${capacity === 1 ? e.one : e.unit}`;
}
