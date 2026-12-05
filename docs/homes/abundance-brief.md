# Brief for the architects: redoing the open floors under phase H6

HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance" (the user's ruling, 4 December 2026, 21:57: "yeah keep it there should be random things like bowling alleys or chem labs or manufacturing centers"). The shared budget stays at 185.81 m² per household. It is **supply, not demand**. docs/homes/audit-open-rooms.md showed that the catchments in the four buildings were back-solved from the drawn areas. Phase H6 bans invented catchments. Every open room is now one of two kinds:

| Kind | Declare | Sized by | Shown on the page |
|---|---|---|---|
| **Neighbourhood venue** | `access: 'open', basis: 'demand', venue: '<services id>', count: 1` | `count` × the services model's standard indoor area, 0.85 to 1.25 × | the model's people per venue. Declaring `serves` with a head count is an **error** |
| **Long-tail venue** | `access: 'open', basis: 'abundance', venue: '<catalogue id>', capacity: N` | the catalogue's `fixed + perUnit × capacity`, 0.85 to 1.25 × | what it holds ("8 lanes") and the source of its space standard. **No** catchment, **no** utilisation |

The block's list for demand venues is printed by `blockVenues()`. These are the services types the city needs at least once per 5-minute walk: `restaurants` (300 m²), `worship` (quiet hall, 600 m²), `nurseries` (1,500 m²), `primary-schools` (3,000 m² indoor), `grocery` (corner grocer, 300 m²) and `community-halls` (1,000 m²). Courts, playgrounds and fields belong on park land. Pools, bath houses, libraries, clinics, playhouses and climbing halls belong in civic buildings. They may sit in a home building only as long-tail venues at a catalogue size.

The catalogue is `src/data/venues-abundance.js`: 94 venues in seven families. It gives each venue's space standard, clear height, floor load, noise, separation, hazard, goods access, placement, minimum footprint and source. 35 entries have a space standard taken from a page that was opened; 59 are this project's estimates and say so (`source: null, basis: 'estimate'`). `pickVenues(seed, areaBudget, constraints)` in `src/homes/abundance.js` returns a seeded, varied assortment for an area. The assortments below come from it (`prefer: 'few'`, which takes the largest venues first). They are a starting point, not a design: swap anything as long as the rules hold.

## How to redo a floor

1. **Keep the residents' rooms** as they are. They are sized by the programme maths at HIGH, and nothing changes.
2. **Pick the demand venues first.** Choose one or two whole standard venues from the block's list (a restaurant almost everywhere; a nursery in the family building; a quiet hall in the Garden house), put them on the ground floor, and draw each one whole. A restaurant with its kitchen is one 300 m² venue: declare `basis: 'demand', venue: 'restaurants'` on both rooms and `count` once. Do not declare `serves`.
3. **Fill the rest of each open floor from the catalogue.** Run `pickVenues('<building>/<floor>/<level>', m², constraints)` with that floor's constraints (below). Then draw each venue as a room, or as a group of rooms with the same `venue` id on one floor, and declare its `capacity`. Use the capacity that the drawn area honestly holds; the validator checks the area against the catalogue's band.
4. **One of each kind per building.** The `abundance-variety` rule allows no venue id twice, and needs at least 4 families once a building has 6 or more long-tail venues. A floor type repeated on several levels counts as several venues: give each level its own floor type, or keep repeated floors residents-only. Neighbours should not repeat either: pass the next building's ids to `exclude`.
5. **Write the honest sentence.** The page says that this space is supply beyond measured demand. Rationales must not claim visitors, catchments or how busy a long-tail venue will be. Say what it holds and why it is a good room to have.

## Safety constraints that decide where labs and manufacturing can go

The validator enforces these on every long-tail venue (`checkOpen` in src/homes/abundance.js). Each line names the rule id.

- **Hazard** (`abundance-hazard`). A *moderate* venue never stands directly under or over a bedroom. That covers the chemistry lab, machine shop, woodshop, robot cell, pottery kilns, jewellery torches, roastery, stone yard and boatyard, and also the ice and curling plant. A *high* venue never stands directly under or over any room of a home. That covers the foundry, forge and glass hot shop. "Directly" means footprints overlapping by 1 m² or more on the next level. An acoustic slab or a compartment does not clear it. Put these venues on podium floors with commons above and below, or under rooms that are not slept in. In the sample, the reading room has only a kitchen and a living room above it, so a chemistry lab could go there; the workshop next door has two bedrooms above, so it could not.
- **Fire compartment** (`abundance-compartment`). Every moderate- or high-hazard venue says `compartment: true`, which means fire-resisting walls and floor and self-closing doors. The catalogue lists what each one also needs: ducted fume cupboards rising above roof level and a ventilated, lockable chemical store off the prep room (chemistry lab, from CLEAPSS G14); hoods over furnaces and glory holes (glass); kiln vents to outside, with kilns at least 18 in from walls (Skutt); dust extraction interlocked with the machines (woodshop).
- **Noise** (`abundance-noise`). *Acoustic* venues (70 to 94 dB(A)) under or over bedrooms need a declared isolating floor (`acoustic:` on the floor or `buffer:` on the room). *Buffer-floor* venues need no bedroom directly above or below at all, whatever the slab. These are the bowling alley, squash, padel, trampolines, boxing, skate bowl, roller rink, spin studio, band rooms, forge, woodshop, machine shop and robot cell: impact and low-frequency noise beat any slab.
- **Clear height** (`abundance-height`). The clear height is floor-to-floor less 0.6 m, unless a room declares `clearHeight` (a double-height void). A floor of 4.5 m (3.9 m clear) takes neither squash (5.64 m) nor a black box (5.0 m to the grid). Bowling needs 3.66 m. Padel and trampolines need 6 m and badminton 7.5 m: these belong in double-height podium rooms only.
- **Footprint** (`abundance-dims`). The largest room of the venue must hold the catalogue's minimum rectangle: bowling 26.9 × 3.4 m (Striker), an 18 m archery range 30 × 5 m (Archery GB), a squash court 9.75 × 6.4 m, a judo mat 14 × 14 m and a padel court 24 × 11 m.
- **Goods and placement** (`abundance-goods`, `abundance-placement`). Venues marked `goods` need a goods lift on their floor (`core` with `use: 'goods'`) or the ground floor. All four buildings have goods lifts on every floor. Venues marked `ground` need a door straight to the street: foundry, forge, boatyard, stone yard and ice. The observatory, the tropical house, the honey room and the weather station go on the roof.
- **Scale** (`abundance-scale`). The ice rink and curling sheets need a civic building. Under ruling 4, district-scale venues may sit in a home building only at a size the catalogue allows.
- **Robots** do the dangerous work. The catalogue lists the robot-only tasks for each venue: loading crucibles and pouring, charging the glass furnace, tending machines inside the fence of the robot cell, and breaking down sheet stock on the panel saw. Show their route and dock.

## What the numbers say before you start

Each long-tail venue appears once per building, and the catalogue's sizes are honest ones. The whole home-scale catalogue at its largest capacities is 16,760 m², or about 21,000 m² at the top of the band. A 120-household tower has about 20,000 m² of open floor to fill. **The Crescent and the Trefoil cannot be filled from the catalogue without repeats.** The assortments below run out with 10,257 m² (Crescent) and 5,291 m² (Trefoil) still to place, after 64 and 79 venues. The Courtyard cluster takes 48 venues for 54 households, and the Garden house 17 for 32. There are three ways out, and they are the lead's call, not the architects': larger maximum capacities in the catalogue for the venues that scale (bowling, galleries, halls); allowing a second venue of a kind under a stated `instance` on a different floor; or more residents' rooms or civic space. Until the lead decides, leave the remainder as declared adaptable shells, and do not give it invented catchments.

## The Sun Crescent (crescent)

- 120 households, 120 residents. Open rooms today: **20,465.1 m²** (170.5 m² per household) in 72 rooms, every one of them now an `open-basis` error (72 errors in all, 0 warnings).
- Suggested neighbourhood venues (basis: 'demand'): 1 × restaurant or cafe (`restaurants`, 300 m²) = 300 m², on the ground floor.
- **Area to refill with long-tail venues: 20,165.1 m²** (168 m² per household).
- The seeded assortment below takes **64 venues** and leaves **10,257 m²** unfilled.

| Floor | Levels | Open m² | Clear height | Homes directly above or below the open rooms | Ground / roof | What may go there |
|---|---|---|---|---|---|---|
| street (Street floor: the Yard, the Long Kitchen, the Market, the climbing hall) | 0 | 2,520 | 4.8 m | none | ground | hazard up to high, noise up to buffer-floor |
| water (Water floor: two pools, the Long Room library, the studios) | 1 | 2,567.3 | 4.2 m | none | – | hazard up to high, noise up to buffer-floor |
| warmth (Warmth floor: the Hall, the bath house, the music hall, bodywork) | 2 | 2,276.4 | 4.2 m | 363 m² of bedroom, 2108 m² of home | – | hazard up to low, noise up to acoustic |
| club1 (Club floor 1: the Makers (the Bench)) | 5 | 2,328.2 | 3.9 m | 778 m² of bedroom, 4320 m² of home | – | hazard up to low, noise up to acoustic |
| club2 (Club floor 2: the Cooks and hosts (the Table)) | 10 | 2,328.2 | 3.9 m | 778 m² of bedroom, 4320 m² of home | – | hazard up to low, noise up to acoustic |
| club3 (Club floor 3: the Players (the Loud floor)) | 15 | 2,328.2 | 3.9 m | 778 m² of bedroom, 4320 m² of home | – | hazard up to low, noise up to acoustic |
| club4 (Club floor 4: the Movers (the Gym floor)) | 20 | 2,276.4 | 3.9 m | 726 m² of bedroom, 4216 m² of home | – | hazard up to low, noise up to acoustic |
| club5 (Club floor 5: the Night owls and the quiet (the Lantern)) | 25 | 2,328.2 | 3.9 m | 778 m² of bedroom, 4320 m² of home | – | hazard up to low, noise up to acoustic |
| roof (Roof: the glasshouse and the gardens) | 28 | 1,512 | 3.9 m | 233 m² of bedroom, 1512 m² of home | roof | hazard up to low, noise up to acoustic |

**water** (level 1, 2,567.3 m² to fill, seed `crescent/water/1`): Gallery: 160 metres of hanging wall (415 m2); Sauna and bathing room: 50 bathers at once (440 m2); Aquaponics room: 8 fish tanks with beds (90 m2); Wet biology lab (BSL-1): 16 bench places (185 m2); Brewery (small brewhouse): 15 barrels of brewhouse (220 m2); Bowling alley: 12 lanes (792 m2); Test kitchen: 24 cooks (118.2 m2); Choir and orchestra rehearsal room: 80 players and singers (236.6 m2); Reading room: 23 reader seats (69.8 m2).

**street** (level 0, 2,220 m² to fill, seed `crescent/street/0`): Hydroponics and vertical-farm lab: 20 racks (135 m2); Glass-blowing hot shop: 8 workstations (326 m2); Table tennis hall: 6 tables (603 m2); Steam room and hammam: 20 bathers at once (125 m2); Cinema: 150 seats (210 m2); Mushroom growing room: 16 racks (56 m2); Supper club: 60 covers (114 m2); Materials testing lab: 6 test rigs (110 m2); Fab lab: 3 machine sets (214 m2); Indoor skate bowl: 1 bowl (300 m2); Writing room: 5 carrels (26 m2).

**club1** (level 5, 2,328.2 m² to fill, seed `crescent/club1/5`): Dance studio: 40 dancers (155 m2); Physics and optics lab: 30 workplaces (100 m2); Small-batch food production kitchen: 4 production lines (190 m2); Bakery school: 20 bakers (111 m2); Music listening room: 24 seats (75 m2); Seed library and herbarium: 24 cabinets (51 m2); Archery range (18 m): 12 lanes (462 m2); Puppet theatre: 80 seats (120 m2); Aquarium and freshwater biology room: 20 tanks (90 m2); Bike building and repair shop: 12 work stands (116 m2); Wine cellar and tasting room: 30 tasting seats (90 m2); Nap room: 16 pods (70 m2); Potting shed and tool store: 8 benches (48 m2); Dojo (judo and aikido mat): 2 contest areas (422 m2); Karaoke rooms: 8 rooms (102 m2); Microscopy room: 12 microscopes (68 m2); Print shop (letterpress and risograph): 3 presses (55 m2).

**club2** (level 10, 2,328.2 m² to fill, seed `crescent/club2/10`): Radio room (amateur radio and SDR): 8 operating positions (46 m2); Fermentation and preserving kitchen: 10 stations (75 m2); Contemplation room: 40 seats (58 m2); Electronics lab: 25 benches (92.5 m2); Music practice rooms: 12 rooms (100 m2); Indoor crazy golf: 18 holes (290 m2); Tea house: 30 guests (70 m2); Float rooms: 4 tanks (58 m2); Textile and loom room: 25 looms and machines (92.5 m2); Painting and life-drawing studio: 30 easels (93.1 m2); Fencing salle: 4 pistes (267 m2); Leather and upholstery workroom: 12 benches (70 m2); Podcast and voice booths: 8 booths (52 m2); Billiards room: 8 tables (197.2 m2); Bookbinding and paper room: 12 benches (56 m2); Recording studio: 16 musicians in the live room (44 m2); Free-roam VR arena: 16 players at once (180 m2); Darkroom: 8 enlargers (42 m2); E-sports arena: 40 stations (160 m2); Golf simulators: 4 bays (150 m2); Escape rooms: 4 rooms (115 m2).

**club3** (level 15, 2,328.2 m² to fill, seed `crescent/club3/15`): Racing simulators: 16 rigs (111 m2); Board-game and chess room: 24 tables (106 m2); Model railway room: 3 layouts (100 m2) — **2,011.2 m² left over**.

**club5** (level 25, 2,328.2 m² to fill, seed `crescent/club5/25`): nothing in the catalogue is left that fits — **2,328.2 m² left over**.

**warmth** (level 2, 2,276.4 m² to fill, seed `crescent/warmth/2`): Drama studio: 30 players (90 m2) — **2,186.4 m² left over**.

**club4** (level 20, 2,276.4 m² to fill, seed `crescent/club4/20`): nothing in the catalogue is left that fits — **2,276.4 m² left over**.

**roof** (level 28, 1,512 m² to fill, seed `crescent/roof/28`): Weather and air-quality station: 3 instrument masts (40 m2); Beekeeping and honey room: 4 extraction stations (42 m2) — **1,430 m² left over**.


## The Trefoil (trefoil)

- 120 households, 120 residents. Open rooms today: **19,157.8 m²** (159.6 m² per household) in 68 rooms, every one of them now an `open-basis` error (68 errors in all, 0 warnings).
- Suggested neighbourhood venues (basis: 'demand'): 1 × restaurant or cafe (`restaurants`, 300 m²) = 300 m², on the ground floor.
- **Area to refill with long-tail venues: 18,857.8 m²** (157.1 m² per household).
- The seeded assortment below takes **79 venues** and leaves **5,290.8 m²** unfilled.

| Floor | Levels | Open m² | Clear height | Homes directly above or below the open rooms | Ground / roof | What may go there |
|---|---|---|---|---|---|---|
| street (Level 0: the street) | 0 | 1,658.9 | 6.6 m | none | ground | hazard up to high, noise up to buffer-floor |
| library (Level 1: the library and the clinic) | 1 | 2,315.5 | 4.8 m | none | – | hazard up to high, noise up to buffer-floor |
| halls (Level 2: the halls) | 2 | 2,269.4 | 4.8 m | none | – | hazard up to high, noise up to buffer-floor |
| movement (Level 3: the studios, the gym and the games hall) | 3 | 2,223.4 | 4.8 m | none | – | hazard up to high, noise up to buffer-floor |
| work (Level 4: the workrooms and the quiet hall) | 4 | 2,315.5 | 4.8 m | 212 m² of bedroom, 1451 m² of home | – | hazard up to low, noise up to acoustic |
| club-makers (Club floor: The Makers) | 9 | 835.2 | 4.2 m | 297 m² of bedroom, 1670 m² of home | – | hazard up to low, noise up to acoustic |
| club-players (Club floor: The Players) | 18 | 835.2 | 4.2 m | 301 m² of bedroom, 1670 m² of home | – | hazard up to low, noise up to acoustic |
| club-movers (Club floor: The Movers) | 27 | 783.4 | 4.2 m | 270 m² of bedroom, 1567 m² of home | – | hazard up to low, noise up to acoustic |
| club-hosts (Club floor: The Cooks and hosts) | 36 | 835.2 | 4.2 m | 297 m² of bedroom, 1670 m² of home | – | hazard up to low, noise up to acoustic |
| club-growers (Club floor: The Growers and the quiet) | 45 | 835.2 | 4.2 m | 301 m² of bedroom, 1670 m² of home | – | hazard up to low, noise up to acoustic |
| sky-dining (Level 50: the tea room and the dining room) | 50 | 1,451.5 | 5.4 m | 222 m² of bedroom, 1452 m² of home | – | hazard up to low, noise up to acoustic |
| sky-garden (Level 51: the conservatory and the planetarium) | 51 | 1,451.5 | 5.4 m | none | – | hazard up to high, noise up to buffer-floor |
| sky-hall (Level 52: the sky halls and the sky library) | 52 | 1,347.8 | 5.4 m | none | – | hazard up to high, noise up to buffer-floor |

**library** (level 1, 2,315.5 m² to fill, seed `trefoil/library/1`): Sauna and bathing room: 50 bathers at once (440 m2); Test kitchen: 24 cooks (118.2 m2); Wet biology lab (BSL-1): 16 bench places (185 m2); Aquaponics room: 8 fish tanks with beds (90 m2); Bowling alley: 12 lanes (792 m2); Glass-blowing hot shop: 8 workstations (326 m2); Gallery: 139 metres of hanging wall (362.5 m2).

**work** (level 4, 2,315.5 m² to fill, seed `trefoil/work/4`): Reading room: 60 reader seats (166 m2); Table tennis hall: 6 tables (603 m2); Supper club: 60 covers (114 m2); Choir and orchestra rehearsal room: 80 players and singers (236.6 m2); Brewery (small brewhouse): 15 barrels of brewhouse (220 m2); Mushroom growing room: 16 racks (56 m2); Hydroponics and vertical-farm lab: 20 racks (135 m2); Steam room and hammam: 20 bathers at once (125 m2); Archery range (18 m): 12 lanes (462 m2); Bakery school: 20 bakers (111 m2); Cinema: 38 seats (86.8 m2).

**halls** (level 2, 2,269.4 m² to fill, seed `trefoil/halls/2`): Seed library and herbarium: 24 cabinets (51 m2); Writing room: 20 carrels (86 m2); Indoor skate bowl: 2 bowls (550 m2); Materials testing lab: 6 test rigs (110 m2); Fab lab: 3 machine sets (214 m2); Coffee roastery: 3 roasters (95 m2); Dance studio: 40 dancers (155 m2); Potting shed and tool store: 8 benches (48 m2); Music listening room: 24 seats (75 m2); Roller-skating rink: 80 skaters at once (460 m2); Chemistry teaching lab: 30 workplaces (104.9 m2); Small-batch food production kitchen: 4 production lines (190 m2); Wine cellar and tasting room: 30 tasting seats (90 m2); Band rehearsal rooms: 2 rooms (38 m2).

**movement** (level 3, 2,223.4 m² to fill, seed `trefoil/movement/3`): Fermentation and preserving kitchen: 10 stations (75 m2); Physics and optics lab: 30 workplaces (100 m2); Nap room: 16 pods (70 m2); Puppet theatre: 80 seats (120 m2); Machine shop: 24 workplaces (140.4 m2); Dojo (judo and aikido mat): 2 contest areas (422 m2); Tea house: 30 guests (70 m2); Aquarium and freshwater biology room: 20 tanks (90 m2); Float rooms: 4 tanks (58 m2); Karaoke rooms: 8 rooms (102 m2); CNC and robot-arm cell: 4 cells (140 m2); Boxing gym: 2 rings (338 m2); Microscopy room: 12 microscopes (68 m2); Contemplation room: 40 seats (58 m2); Music practice rooms: 12 rooms (100 m2); Woodshop: 24 benches (133.2 m2); Batting and bowling nets: 1 net (95 m2); Radio room (amateur radio and SDR): 7 operating positions (41 m2).

**street** (level 0, 1,358.9 m² to fill, seed `trefoil/street/0`): Black-box theatre: 160 seats (445 m2); Padel court: 3 courts (800 m2); Boat-building shed: 1 hull (100 m2).

**sky-dining** (level 50, 1,451.5 m² to fill, seed `trefoil/sky-dining/50`): Indoor crazy golf: 18 holes (290 m2); Drone and robot test cage: 2 cages (130 m2); Painting and life-drawing studio: 30 easels (93.1 m2); Fencing salle: 4 pistes (267 m2); Bike building and repair shop: 12 work stands (116 m2); Drama studio: 30 players (90 m2); Bouldering room: 40 climbers on the wall (260 m2); Print shop (letterpress and risograph): 8 presses (105 m2); Podcast and voice booths: 8 booths (52 m2); Golf simulators: 1 bay (45 m2).

**sky-garden** (level 51, 1,451.5 m² to fill, seed `trefoil/sky-garden/51`): Recording studio: 16 musicians in the live room (44 m2); Billiards room: 8 tables (197.2 m2); Pottery studio with kiln room: 30 wheels and benches (111 m2); Darkroom: 8 enlargers (42 m2); Free-roam VR arena: 16 players at once (180 m2); Textile and loom room: 25 looms and machines (92.5 m2); E-sports arena: 40 stations (160 m2); Electronics lab: 25 benches (92.5 m2); Spin and rowing studio: 30 bikes and ergs (120 m2); Jewellery and metalsmith bench room: 16 benches (76 m2); Escape rooms: 4 rooms (115 m2); Leather and upholstery workroom: 12 benches (70 m2); Racing simulators: 16 rigs (111 m2); Bookbinding and paper room: 8 benches (40 m2).

**sky-hall** (level 52, 1,347.8 m² to fill, seed `trefoil/sky-hall/52`): Board-game and chess room: 24 tables (106 m2); Model railway room: 3 layouts (100 m2) — **1,141.8 m² left over**.

**club-makers** (level 9, 835.2 m² to fill, seed `trefoil/club-makers/9`): nothing in the catalogue is left that fits — **835.2 m² left over**.

**club-players** (level 18, 835.2 m² to fill, seed `trefoil/club-players/18`): nothing in the catalogue is left that fits — **835.2 m² left over**.

**club-hosts** (level 36, 835.2 m² to fill, seed `trefoil/club-hosts/36`): nothing in the catalogue is left that fits — **835.2 m² left over**.

**club-growers** (level 45, 835.2 m² to fill, seed `trefoil/club-growers/45`): nothing in the catalogue is left that fits — **835.2 m² left over**.

**club-movers** (level 27, 783.4 m² to fill, seed `trefoil/club-movers/27`): nothing in the catalogue is left that fits — **783.4 m² left over**.


## The Courtyard cluster (family)

- 54 households, 233 residents. Open rooms today: **7,819.5 m²** (144.8 m² per household) in 36 rooms, every one of them now an `open-basis` error (36 errors in all, 0 warnings).
- Suggested neighbourhood venues (basis: 'demand'): 1 × nursery (`nurseries`, 1,500 m²) and 1 × restaurant or cafe (`restaurants`, 300 m²) = 1,800 m², on the ground floor.
- **Area to refill with long-tail venues: 6,019.5 m²** (111.5 m² per household).
- The seeded assortment below takes **48 venues** and leaves **17.4 m²** unfilled.

| Floor | Levels | Open m² | Clear height | Homes directly above or below the open rooms | Ground / roof | What may go there |
|---|---|---|---|---|---|---|
| ground (Ground floor, court and the square front) | 0 | 3,513.9 | 3.9 m | 204 m² of bedroom, 1572 m² of home | ground | hazard up to low, noise up to acoustic |
| L1 (Level 1) | 1 | 786.2 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |
| L2 (Level 2) | 2 | 786.2 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |
| L3 (Level 3) | 3 | 786.2 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |
| L4 (Level 4) | 4 | 786.2 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |
| L5 (Level 5) | 5 | 786.2 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |
| L6 (Level 6) | 6 | 374.4 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |

**ground** (level 0, 1,713.9 m² to fill, seed `family/ground/0`): Wet biology lab (BSL-1): 16 bench places (185 m2); Dojo (judo and aikido mat): 2 contest areas (422 m2); Aquaponics room: 8 fish tanks with beds (90 m2); Test kitchen: 24 cooks (118.2 m2); Gallery: 160 metres of hanging wall (415 m2); Fab lab: 3 machine sets (214 m2); Sauna and bathing room: 28 bathers at once (264 m2).

**L1** (level 1, 786.2 m² to fill, seed `family/L1/1`): Mushroom growing room: 16 racks (56 m2); Archery range (18 m): 12 lanes (462 m2); Reading room: 60 reader seats (166 m2); Supper club: 51 covers (101.4 m2).

**L2** (level 2, 786.2 m² to fill, seed `family/L2/2`): Hydroponics and vertical-farm lab: 20 racks (135 m2); Seed library and herbarium: 24 cabinets (51 m2); Karaoke rooms: 8 rooms (102 m2); Small-batch food production kitchen: 4 production lines (190 m2); Indoor crazy golf: 18 holes (290 m2); Radio room (amateur radio and SDR): 2 operating positions (16 m2).

**L3** (level 3, 786.2 m² to fill, seed `family/L3/3`): Billiards room: 8 tables (197.2 m2); Bakery school: 20 bakers (111 m2); Potting shed and tool store: 8 benches (48 m2); Bike building and repair shop: 12 work stands (116 m2); Steam room and hammam: 20 bathers at once (125 m2); Music practice rooms: 12 rooms (100 m2); Physics and optics lab: 26 workplaces (88 m2).

**L4** (level 4, 786.2 m² to fill, seed `family/L4/4`): Print shop (letterpress and risograph): 8 presses (105 m2); Aquarium and freshwater biology room: 20 tanks (90 m2); Free-roam VR arena: 16 players at once (180 m2); Wine cellar and tasting room: 30 tasting seats (90 m2); Writing room: 20 carrels (86 m2); Painting and life-drawing studio: 30 easels (93.1 m2); Electronics lab: 25 benches (92.5 m2); Microscopy room: 8 microscopes (48 m2).

**L5** (level 5, 786.2 m² to fill, seed `family/L5/5`): Fermentation and preserving kitchen: 10 stations (75 m2); Music listening room: 24 seats (75 m2); E-sports arena: 40 stations (160 m2); Podcast and voice booths: 8 booths (52 m2); Textile and loom room: 25 looms and machines (92.5 m2); Tea house: 30 guests (70 m2); Nap room: 16 pods (70 m2); Escape rooms: 4 rooms (115 m2); Recording studio: 16 musicians in the live room (44 m2); Leather and upholstery workroom: 4 benches (30 m2).

**L6** (level 6, 374.4 m² to fill, seed `family/L6/6`): Bookbinding and paper room: 12 benches (56 m2); Float rooms: 4 tanks (58 m2); Darkroom: 8 enlargers (42 m2); Racing simulators: 16 rigs (111 m2); Contemplation room: 40 seats (58 m2); Board-game and chess room: 9 tables (46 m2).


## The Garden house (elder)

- 32 households, 72 residents. Open rooms today: **4,570.1 m²** (142.8 m² per household) in 31 rooms, every one of them now an `open-basis` error (31 errors in all, 1 warning).
- Suggested neighbourhood venues (basis: 'demand'): 1 × hall of worship or quiet (`worship`, 600 m²) and 1 × restaurant or cafe (`restaurants`, 300 m²) = 900 m², on the ground floor.
- **Area to refill with long-tail venues: 3,670.1 m²** (114.7 m² per household).
- The seeded assortment below takes **17 venues** and leaves **1.4 m²** unfilled.

| Floor | Levels | Open m² | Clear height | Homes directly above or below the open rooms | Ground / roof | What may go there |
|---|---|---|---|---|---|---|
| ground (Ground floor: the shared house) | 0 | 4,171.6 | 4.2 m | 510 m² of bedroom, 2889 m² of home | ground | hazard up to low, noise up to acoustic |
| home1 (First floor: homes and the bath house) | 1 | 398.5 | 3 m | homes on the next level, none over the open rooms | – | hazard up to low, noise up to acoustic |

**ground** (level 0, 3,271.6 m² to fill, seed `elder/ground/0`): Test kitchen: 24 cooks (118.2 m2); Aquaponics room: 8 fish tanks with beds (90 m2); Table tennis hall: 6 tables (603 m2); Brewery (small brewhouse): 15 barrels of brewhouse (220 m2); Sauna and bathing room: 50 bathers at once (440 m2); Gallery: 160 metres of hanging wall (415 m2); Wet biology lab (BSL-1): 16 bench places (185 m2); Supper club: 60 covers (114 m2); Mushroom growing room: 16 racks (56 m2); Dojo (judo and aikido mat): 2 contest areas (422 m2); Fab lab: 3 machine sets (214 m2); Reading room: 60 reader seats (166 m2); Choir and orchestra rehearsal room: 77 players and singers (228.3 m2).

**home1** (level 1, 398.5 m² to fill, seed `elder/home1/1`): Small-batch food production kitchen: 4 production lines (190 m2); Bakery school: 20 bakers (111 m2); Billiards room: 3 tables (80.2 m2); Podcast and voice booths: 2 booths (16 m2).

## Reproducing these numbers

The tables above were printed by a throwaway script that called `validateBuilding()`, `blockVenues()` and `pickVenues(seed, m², { clearHeight, maxHazard, maxSeparation, ground, roof, goods, exclude, maxFootprint, prefer: 'few' })`. It used each floor's clear height (floor-to-floor less 0.6 m) and its largest open room. The hazard allowed was *high* where the next level has no bedrooms and no home room overlaps the open rooms, *moderate* where home rooms overlap but the next level has no bedrooms, and *low* wherever the next level has any bedroom. That last case is conservative: room by room, a moderate venue can still go under a kitchen, as the sample's reading room shows. The noise allowed was *buffer-floor* where the next level has no bedrooms and *acoustic* otherwise. The excludes are chained through the building, so nothing repeats. The same seeds give the same assortments.
