# The Trefoil: design rationale

Building `trefoil`. Data: `src/homes/buildings/trefoil.js`. Validator: `node src/homes/check.mjs trefoil` gives 0 errors and 0 warnings (phase H6).

## Concept, and why one tower rather than two

This is a tower in a park for 120 young people who live alone. It has three straight wings at 120° round a six-sided hub, which is form A of the massing study. Each wing holds one 418 m² home per floor, so every home has light on both long sides and at its tip. The wings run straight out from the hub and are never hooked or offset. Every floor outline is mirror-symmetric, and the `plan-symbol` check reports all of them as clear (mirror 1.00).

The other option was the Twin Trefoil: two towers of 60 homes, bridged at the club floors. The numbers below come from `node tests/audit/massing.mjs`:

| | Single | Twin |
|---|---|---|
| Height | 176 m in the study (217.8 m as drawn, roof pavilions included) | 104 m |
| Least hours of sun on 21 December, worst home | **3.3 h** | 2.5 h |
| Open horizon, mean | **293°** | 276° |
| Footprint | **87 × 100 m** | 200 × 86 m |
| Hub and core area per floor | **487 m²** | 975 m² |
| Wind index at the terraces | 1.62 | **1.45** |

The twin is lower and less windy. But it doubles the cores and the footprint, and each tower's wings face the other's, which takes 17° off the view. The brief asks for "a tower in the sky with long views … a small footprint in a park". So I chose the single tower and paid for the wind with glass screens, drawn on every terrace and sky garden. The tower is drawn 42 m taller than the study's figure because the 185.81 m² of shared rooms per household have to go somewhere on a 2,006 m² plate, and the study's 6,764 m² podium would have broken the "small footprint" brief.

## Stack (54 levels, 217.8 m)

- **Levels 0–4, the roots.** At the bottom the wings run 55.2 m out into the park as three low arms, 14.4 m wide. Each arm ends in its own escape stair. Levels 0–3 have no homes above or below them, so the heavy, hot and loud venues live here, by the goods lift and the street. On level 4 the homes stand over the inner 33.6 m of each arm only; the hazardous rooms are in the outer ends, under the planted roof.
- **Levels 5–49, five neighbourhoods of 24 homes:** the Makers, Players, Movers, Cooks and hosts, and Growers. Each is 4 floors of homes, its club floor (levels 9, 18, 27, 36, 45), then 4 more floors of homes. Each club floor keeps one wing for its residents and opens the other two to anyone.
- **Levels 50–52, the sky top**, reached by the two sky lifts: the supper club, tea house and screens (50, on the top floor of homes behind a floating floor, 4.8 m); the courts (51, 6.6 m); the planetarium and the studios (52, 6.6 m).
- **Level 53, the roof**: the observatory, the weather station, a tropical glasshouse room, a honey room and two open decks (a 3.6 m pavilion storey).

**Height: kept at 217.8 m, not brought down to the study's 176 m.** The 185.81 m² of shared rooms per household is a fixed floor area, and the honest assortment below fills the same floors the H5 venues did (19,150 m² of open rooms against 19,158). The 176 m of the massing study assumed a 6,764 m² podium, which would break the "small footprint in a park" brief. Within the same total I re-cut the floor heights to what the venues need: the street 7.2 → 6.6 m (the film stage needs 6.0 m clear), level 50 6.0 → 4.8 m (nothing there needs more than 3 m), levels 51 and 52 6.0 → 6.6 m (squash 5.64 m, padel, trampolines and the planetarium 6.0 m clear) and the roof 3.0 → 3.6 m (the weather station and honey room need 2.7 m). Net change: none.

Lifts, stairs and escape are unchanged from H5: 4 large passenger cars (one the evacuation lift), 2 sky cars, 1 goods/robot car with a dock on every floor, two lobbied stair towers on open bridges 39 m apart, and a stair at the tip of each arm (levels 0–4). The roof now has the bridges too, so the domes have a way down. Worst figures: front door to a stair 24.5 m; escape from a home 53 m; far corner of a shared room to a stair 70.7 m (limit 76).

## Schedule (computed)

| | m² | per household |
|---|---|---|
| Private | 50,112 | 417.60 (−0.11%) |
| Shared rooms | 21,998 | **183.32 (−1.34%)** |
| of which residents' rooms | 2,848 | 23.7 |
| of which neighbourhood venues (city model) | 6,172 | 51.4 |
| of which long-tail venues (catalogue) | 12,978 | 108.2 |
| Circulation (2,779 of it open-air bridges) | 29,640 | 247.0 |
| Overhead | 1,454 | 12.1 |
| **Enclosed gross** | | **836.9** |
| Private terraces / shared outdoor | 7,949 / 2,420 | 66.2 / 20.2 |

Circulation rose by 7 m² per household against H5: every wing of small venues now has a 1.5 m corridor down one flank, so nobody walks through a chemistry lab to reach a studio and every big room has two ways out. To pay for it, five of the ten open club wings were glazed to the tip (their covered loggias, 100% shaded, became the venues' tip rooms); every club floor keeps two sky gardens, the residents' and one open.

## The homes (each 14.4 × 33.6 m less a 66.24 m² outdoor room)

Each wing faces a different way at 40.7° N, so each has its own plan.

- **North wing** (flanks east and west, tip north; the worst winter sun, the study's 3.3 h). **A, the Maker's loft**: a 62 m² workshop by the entry court, a short gallery lit by a window bay, the great room across the tip with the work table in north light. **D, the Open loft**, the same plan step-free (0.9 m doors, 2.4 m gallery, turning circles). Terrace open at 0°, 90° and 270°.
- **West wing** (tip 240°, left flank 150°, the sunniest wall). **B, the Host's** and **C, the Player's** (box-in-box practice room): a 4.8 × 13.8 m court cut into that flank and walled on three sides, a gallery beside it, a glass lantern at the tip.
- **East wing** (tip 120°, the morning wing). **E, the Mover's** (a flight up) and **F, the Night owl's** (a flight down): two-storey skip-stop homes. A 6 × 6 m entry court and stair at the root; the whole wing on the other floor, in the order asked for: great room across the wing, cross hall, bedrooms, tip terrace. Each main floor has its own back door onto the landing.

All six have a second bedroom, a protected hall or two exits (far corner 21.6–29 m), 8.0–9.0% storage, a WC a few steps from the table, oven and dishwasher (work triangle 6.5 m) and a parcel hatch. Bedrooms stack over bedrooms, wet rooms over wet rooms.

## Residents' rooms: need at HIGH demand against drawn

Guest rooms: need 30 rooms, 1,050 m²; drawn 1,099 m² (×1.05), one on the sunny south face of every floor of homes, shared by its three homes. Each club floor's residents' wing, for 24 people, is drawn at ×1.08–1.21 of need: club room 71 (need 60), workshop 54 (50), table and kitchen 36 each (30), gym 30 (25), library, workroom and games 24 (20), lounge and quiet room 18 (15), laundry 14 (12). Voted second states: Players 2031, film room (17 to 5); Cooks and hosts 2032, preserving room (15 to 7); Growers 2033, mushroom room (20 to 3).

## Open rooms under phase H6

Every open room says which kind it is. No catchment is declared anywhere; the H5 table (a planetarium "for 49,700 people", a library "for 41,109") is gone. This building hosts **5 neighbourhood venues from the city model and 79 long-tail venues built because we can**.

**Neighbourhood venues** (`basis: 'demand'`, whole standard venues from the block's list; catchments are the model's):

| Venue | Where | Drawn | Ratio |
|---|---|---|---|
| Primary school (450 pupils, 3,000 m² indoors) | north and east arms of levels 1–2: hall and dining room, class bases, library and art room, science and music rooms, staff and nurse | 3,087 m² | 1.03 |
| Four restaurants (300 m² each) | the café on the street; the Sunset dining room (50) and the Top table (52), each with its kitchen | 1,212 m² | 1.01 |
| Community hall and workshop (1,000 m²) | west arm of level 1 (hall for 300, kitchen, workshop) and the big-build bay on level 2 | 893 m² | 0.89 |
| Quiet hall (worship, 600 m²) | west arm of level 4, for any faith or none | 668 m² | 1.11 |
| Corner grocer (300 m²) | east arm of the street | 311 m² | 1.04 |

The school is the one large choice. It is on the block's list (1.3 per five-minute walk) and it is the only way to fill the building honestly: the whole home-scale catalogue, less what the Sun Crescent takes, is about 14,100 m² at its largest capacities. Its playground is the park and the south court; its own door is the north arm's stair.

**Long-tail venues** (`basis: 'abundance'`, catalogue venue and capacity; drawn 0.94–1.22 × the catalogue's standard). By family:

- **Science (11):** observatory, 2 domes (roof); weather station, 3 masts (roof); planetarium, 60 seats (52, 6 m clear, under the domes); physics and optics lab, 30 workplaces (52); radio room, 8 positions (52); chemistry lab, 30 workplaces (4, outer end, own compartment, chemical store); materials testing lab, 5 rigs (2, a 15 kPa floor low down); wet biology lab, 16 bench places; microscopy, 12; freshwater aquarium room, 20 tanks; hydroponics, 20 racks (Growers' club).
- **Making (12):** fab lab, 3 machine sets; electronics lab, 25 benches; loom room, 25 (Makers, morning wing); print shop, 8 presses; bindery, 12; leather and upholstery, 12 (Makers, evening wing); bike shop, 12 stands, and two drone and robot cages (street, north arm tip); pottery, 30 wheels, own compartment (4); jeweller's room, 16 benches, own compartment (3); brewery, 15 barrels (4, by the goods lift); small-batch food production, 4 lines (Cooks and hosts).
- **Arts (15):** black-box theatre, 160 seats, with its foyer (street); film stage (street, dock doors, 6 m clear); gallery, 160 m of wall (4); cinema, 120 seats; choir and orchestra room, 80 (Players); drama studio, 30; puppet theatre, 80 seats; practice rooms, 12; podcast booths, 8 (Players); karaoke, 8 rooms (Cooks and hosts); dance studio, 40 (Movers); recording studio, 16 in the live room; band rooms, 8; painting studio, 30 easels; darkroom, 8 enlargers (52).
- **Play and sport (22):** skate bowl, 2 bowls (2); boxing, 2 rings; roller rink, 80; bouldering, 40; table tennis, 5; crazy golf, 18 holes; batting nets, 4 (the sports floor, 3); dojo, 2 contest areas (4); fencing, 4 pistes; golf simulators, 4 bays; billiards, 8 tables (Movers); board games, 24 tables; escape rooms, 4 (Cooks and hosts); VR arena, 16; e-sports, 40 stations; racing simulators, 16 rigs (50); archery, 12 lanes at 18 m; spin, 30; padel, 1 court; squash, 4 courts; trampolines, 12 (51); model railway, 3 layouts (Makers).
- **Food (7):** bakery school, 20 (street); roastery, 2 roasters, own compartment (3); fermenting kitchen, 10; wine cellar, 30 seats (Cooks and hosts); test kitchen, 24 cooks; supper club, 60 covers; tea house, 30 guests (50).
- **Quiet (6):** reading room, 32 seats (4, beyond the quiet hall); writing room, 20 carrels; contemplation room, 40 (52); listening room, 24 (52); nap room, 16 pods; float rooms, 4 tanks (50).
- **Growing (6):** tropical glasshouse room, 16 benches; honey room, 4 stations (roof); aquaponics, 8 tanks; mushroom farm, 16 racks; seed library, 24 cabinets; potting shed, 8 benches (Growers).

**Safety placement.** Every moderate-hazard venue (chemistry, pottery, jewellery, roastery) is its own fire compartment and stands where no bedroom is above or below: level 3 has no homes, and on level 4 they are in the arm ends beyond the tower. Every buffer-floor venue (skate bowl, boxing, roller rink, band rooms, spin, padel, squash, trampolines) is on level 2, 3, 51 or 52, none with homes next to it. The club floors and level 50 take only low-hazard, acoustic-or-quieter venues behind the declared box-in-box floors. Goods venues (gallery, chemistry, pottery, brewery, materials, bakery school, food production, bike shop) have the goods lift or the street. Loads at height: the float tanks and aquaponics (10 kPa) are single bays on level 50 and the Growers' floor, the wine cellar (10 kPa) one bay on level 36; the materials lab (15 kPa) is on level 2.

**Not taken**, left to the Sun Crescent: bowling, sauna, hammam, the hot shop, forge, foundry, machine shop, woodshop, robot cell, boatyard, stone yard. Not placeable here: circus (7 m clear), badminton (7.5 m), ice and curling (civic). That leaves nothing in the home-scale catalogue unused that this building could hold, so the building is full, and the neighbours will repeat some of these kinds: the variety rule cannot stop that across buildings.

**One waiver**, shown on the page: on levels 1–3, the Movers' floor and levels 50–51 the programme asks for separate stores and changing beside halls and courts. The catalogue's fixed area already holds each venue's stores and changing, and the community hall's store is inside the model's 1,000 m², so none is drawn twice (`programmeWhy`).

## Routes

A Maker's Saturday (home, club, fab lab, café, bike shop); **a night that starts at the telescope and ends in the recording studio** (the roof's reflector dome, the planetarium below it, the optics lab, the darkroom, the recording studio at the glazed east tip); a neighbour goes up (tea house, padel, the west deck at sunset); a parcel by robot; a night at the black box; the Players' vote and the late film; the alarm at night.

## The earlier review's requirements

Separated, lobbied stairs (above); a WC block with an accessible WC in the hub of every shared floor, plus 8 WCs and an accessible WC beside the black box's foyer, WCs inside the school's class bases, the hall's workshop and the cinema, at least one per 75 people; landings lit from three glazed faces; floating floors declared on the club floors and under the sky top; no staff rooms; a robot depot of 19 docks, a goods lift and a dock on every landing; glass wind screens drawn on every terrace and deck.

## Sources actually opened

The repository's own `HOMES_SPEC.md`, `SCHEMA.md` (phase H6), `docs/homes/abundance-brief.md`, `docs/homes/audit-open-rooms.md`, `src/data/venues-abundance.js` (whose sources, BB103, CLEAPSS G14, the LTA, Trackman, Archery GB and others, give the space standards the page links), `docs/homes/massing-study.md` with its script output, `programme-audit.md`, `programme.js`, `tiers.js`, `docs/research/services-mobility.md` and `review-single.md`. I opened no outside source for this building. Every figure here was computed by the toolkit or the massing script.

## Known compromises

Circulation is 247 m² and enclosed gross 837 m² per household: the 389 m² hub serves three doors a floor, the price of a point tower with detached stairs. Lofts A–D keep a protected gallery of 10–11 m (only E and F avoid one). The club sky gardens are loggias under the floor above, labelled so; five of the open ones became glazed venue tips. The corridor wings put several small venues off one 1.5 m corridor; some rooms still open one into the next (the trampolines through the squash gallery, the rink through the boxing gym, the hot labs through the gallery). 51 of the 79 long-tail space standards are the catalogue's estimates and the page says so. No catalogue maximum was raised: the building used every home-scale venue it could hold. The roots reach 66 m from the centre (2,940 m² built on). Wind screens are drawn, not tested; no lift traffic analysis was run.
