# The Garden house: design rationale (phase H6 revision: supply-led abundance)

Building id `elder`, data in `src/homes/buildings/elder.js`. Every figure below comes from `node src/homes/check.mjs elder` or from the route helper in the module (`metres()`), which measures the paths as drawn. Result: **0 errors, 1 warning** (the pavilion stair, justified under "Warnings"). No `open-basis`, `demand-*` or `abundance-*` finding. `node --test tests/homes.test.mjs tests/programme.test.mjs tests/homes-fixes.test.mjs tests/homes-v3.test.mjs tests/homes-h6.test.mjs`: 256 of 257 pass; the one failure is the H6 test that asserts this building still *fails* H6 ("the four H5 buildings fail H6, as expected"), which is now out of date (see "Toolkit notes").

## What this revision is for

HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance". The user: *"yeah keep it there should be random things like bowling alleys or chem labs or manufacturing centers"*. The audit (docs/homes/audit-open-rooms.md) showed that the H5 open rooms' catchments were back-solved from their drawn areas (this building's restaurant claimed 900 people, its glasshouses 28,000, its clinic 8,200). H6 bans invented catchments. The homes, landings, bed lifts, the 60 m destinations, the care suite, the memory garden, the fob doors and the residents' rooms are unchanged. Every open room was redone:

- **Neighbourhood venues** (`basis: 'demand'`): whole standard venues from the block's list, catchment from the model, no head count declared.
- **The long tail** (`basis: 'abundance'`): a catalogue venue (src/data/venues-abundance.js) for a stated capacity, inside the catalogue's 0.85 to 1.25 band, meeting its clear height, noise, hazard, goods and placement rules. No catchment and no utilisation is claimed for any of them: this is supply beyond measured demand.

The character is the residents': older people with a lifetime of skills and time. So the long tail is mostly making, mending and quiet pleasure, everything step-free and usable sitting down.

## The split (per household: 32 households)

| | m² | per household | share |
|---|---|---|---|
| Residents' rooms (`access: 'residents'`, unchanged) | 1,329.1 | 41.5 | 23% |
| Neighbourhood venues (`basis: 'demand'`) | 897.5 | 28.0 | 15% |
| The long tail (`basis: 'abundance'`, 24 venues) | 3,672.6 | 114.8 | 62% |
| **Commons, rooms only** | **5,899.2** | **184.35 (−0.79%, inside ±2%)** | |

"This building hosts 2 neighbourhood venues from the city model and 24 long-tail venues built because we can." No shortfall: the open floor was already drawn and every open room now holds a whole venue, so the lead ruling's last resort (report what is left) is not needed. The geometry of the floors is the same as in H5 (the same plate, the same open area of 4,570.1 m²); the wings were re-partitioned to venue sizes.

## Neighbourhood venues, from the city model

| Venue | Rooms | Standard | Drawn | Ratio | From the model |
|---|---|---|---|---|---|
| Restaurant or café, `count: 2` | The Long Table (350) and its kitchen (29) in the court; the café on the square (242) | 2 × 300 m² | 621.0 | 1.04 | one per 432 people; 12.8 per 5-minute walk |
| Corner grocer | the grocer on the square, wrapped round the public WCs | 300 m² | 276.5 | 0.92 | one per 4,568 people |

The validator pools demand rooms by service, so the two restaurants are declared as one venue of `count: 2`. The brief's suggested quiet hall (600 m², 510 to 750) was not used: no single place on this plan holds 510 m² without taking a residents' link or the memory garden. The clinic, the physiotherapy gym, the library, the bath house as a "neighbourhood thermal bath", the children's corner and the glasshouses are not on the block's list (clinics, libraries, baths and conservatories are civic in the city model; a playground is 1,000 m²), so they went or became catalogue venues.

## The long tail: built because we can

Capacity is what the room holds, in the catalogue's unit. Standard = `fixed + perUnit × capacity`. "Above" is what stands directly over it on the first floor.

| Venue (family) | Holds | Standard / drawn m² | Ratio | Where, and what is above |
|---|---|---|---|---|
| **Making and manufacturing** | | | | |
| Woodshop (`woodshop`) | 24 benches | 133.2 / 138.2 | 1.04 | lane; moderate hazard, buffer floor: own fire compartment, only A's living room and kitchen above, no bedroom |
| Pottery (`pottery`) | 28 wheels and benches, 2 kilns | 104.6 / 103.7 | 0.99 | lane; moderate hazard: own compartment, kiln bay vented out, only A's loggia and winter garden above |
| Clock and instrument repair (`electronics-lab`) | 25 benches at sitting height | 92.5 / 103.7 | 1.12 | square; low hazard, quiet; C's suite bedroom over part (allowed) |
| Loom room (`textile-loom`) | 25 looms and machines | 92.5 / 103.7 | 1.12 | square; acoustic, under C's living room and study only |
| Print shop (`print-shop`) | 8 presses | 105 / 121.0 | 1.15 | square; acoustic, no bedroom above |
| Preserving kitchen (`food-production`) | 3 production lines | 150 / 138.2 | 0.92 | lane, beside goods in; the orchard's jams, sold at the grocer |
| Bookbinding room (`bookbinding`) | 12 benches | 56 / 60.5 | 1.08 | evening garden, its own garden door, no door to the care side; no hazard |
| **Science** | | | | |
| Microscope room (`microscopy`) | 12 microscopes | 68 / 69.1 | 1.02 | the naturalists' room, evening garden |
| Radio room (`radio-room`) | 8 operating positions | 46 / 51.8 | 1.13 | evening garden |
| **Play and sport** | | | | |
| Bowling alley (`bowling`) | 6 lanes, ball ramps for chair bowlers | 426 / 437.3 | 1.03 | court, south-east quarter (was the Fern house): 32.4 m long holds the 26.9 × 3.4 m minimum; 4.2 m clear (needs 3.66); buffer floor: nothing but a planted roof above |
| Indoor putting course (`mini-golf`) | 16 holes, level | 260 / 241.9 | 0.93 | nursery garden (was the children's corner): the nursery next door and grandchildren still come |
| Billiards room (`billiards`) | 8 tables | 197.2 / 207.4 | 1.05 | nursery garden |
| Card and chess room (`board-games`) | 24 tables | 106 / 103.7 | 0.98 | nursery garden |
| Model railway room (`model-railway`) | 3 layouts at wheelchair height | 100 / 103.7 | 1.04 | nursery garden |
| **Arts and performance** | | | | |
| Orangery gallery (`gallery`) | 160 m of hanging wall (10 screens and the walls) | 415 / 466.6 | 1.12 | court, south-west quarter, top-lit; the lemon trees stay |
| Dance studio (`dance-studio`) | 40 dancers | 155 / 155.5 | 1.00 | tea dance, tai chi, seated exercise; no bedroom above |
| Darkroom (`darkroom`) | 8 enlargers | 42 / 46.1 | 1.10 | evening garden, light lock to the tea house |
| **Food and social** | | | | |
| Test kitchen (`test-kitchen`) | 24 cooks, half the stations seated | 118.2 / 138.2 | 1.17 | lane; acoustic, under C's bedroom: cleared by the ground storey's declared acoustic floor |
| Bakery school (`bakery-school`) | 20 bakers | 111 / 103.7 | 0.93 | lane; bakes the Long Table's bread |
| Tea house (`tea-house`) | 30 guests | 70 / 86.4 | 1.23 | evening garden; the one public room with a (fob) door to the care cloister, for the care suite's families |
| **Quiet and care** | | | | |
| Bath house (`sauna`) | 45 bathers at once | 400 / 398.5 | 1.00 | first floor over the Long Table, seven rooms (warm pool, hot pool and plunge, sauna, rest, two changing rooms, Changing Places); 3.0 m clear, as asked |
| Reading room (`reading-room`) | 56 reader seats | 155.6 / 155.5 | 1.00 | lane |
| Listening room (`listening-room`) | 24 seats | 75 / 86.4 | 1.15 | nursery garden; acoustic, no bedroom above |
| **Growing and nature** | | | | |
| Seed library (`seed-library`) | 24 cabinets | 51 / 51.8 | 1.02 | lane, through the reading room |

24 venues from all 7 families; no id twice. Nothing above low hazard stands under a bedroom; the two moderate venues (woodshop, pottery) are on the lane, as far from the care suite as the plan allows, and each is its own compartment. Every buffer-floor venue (woodshop, bowling) has no bedroom above. Nothing in the north-west (care) wing is above low hazard or louder than 55 dB(A). Sources for the standards are the catalogue's: 12 of the 24 come from opened pages (BB103, Striker, Brunswick, WebJunction); the rest are the catalogue's estimates, and the page says so.

### What happened to the glasshouses

The Fern house (437 m²) and the Orangery (467 m²) were H5 glasshouses declared as a share of a *district* conservatory for 28,000 people, drawn to fill the budget. The catalogue has no ground-floor glasshouse (the tropical house is a roof venue, at most 16 benches, about 106 m²), so neither stands as a real venue at that size. They became whole catalogue venues instead: the south-east quarter a six-lane **bowling alley** (on the public arcade, next to the arcade link), the south-west quarter the top-lit **Orangery gallery**, which keeps the citrus in tubs and its glazed door to the Long Table. The residents' glasshouse on the roof (36.5 m², residents' own) is unchanged.

### Home D's central hall

D's hall and crossing were 46 m² of corridor (8.4 + 10.8 m, 2.4 m wide). The living room now takes the west 7.2 m of the crossing: it is 7.2 × 8.4 = 60.5 m², with the garden window on one side and the porch's 2.4 m glass doors on the other, two armchairs in the court's sun, and the front door opening into it through the entry. What is left of the crossing is an 8.6 m² lobby to the study, the WC and the suite. D now has light from two sides in the living room as well as bed1; private area, exits (2), storage (10.1%), work triangle (4.04 m) and every universal-design check are unchanged. The hall to the bedrooms (20.2 m²) keeps its bench and night lights.

## Resized, merged, cut (H5 → H6)

| H5 open room(s) | H6 |
|---|---|
| Restaurant (Long Table, its kitchen, teaching kitchen; "900 people") and Café ("300 people") | Long Table + kitchen + café: 2 whole restaurants. The teaching kitchen became the test kitchen, the bakery school and (with the studio) the preserving kitchen |
| Community hall and workshop ("6,300 people"): Street Room, repair café, workshop, studio | repair café → loom room + repair shop (+ café growth); Street Room → print shop + part of the grocer; workshop → woodshop + pottery |
| Corner shop and swap room (156 m²) | corner grocer, 276.5 m², one whole standard venue |
| Library ("5,522 people") | reading room (56 seats) + seed library |
| Clinic ("8,200 people"): waiting, consulting, hair and feet, physio gym, massage | civic in the city model: gone. Waiting and consulting rooms → tea house, microscope room, radio room; hair → darkroom; gym → billiards; massage rooms → model railway |
| Children's corner and toy library ("700 people") | indoor putting course; the toy library → bookbinding room |
| Winter room, dance studio, music room (time budget) | card and chess room, dance studio (40 dancers), listening room |
| Fern house and Orangery ("28,000 people") | bowling alley, Orangery gallery |
| Bath house ("neighbourhood thermal bath, 41,109 people") | the same seven rooms, the catalogue's sauna and bathing room for 45 bathers |

## Dignity and safety with the public inside (drawn with zone tones)

- **Three zones are drawn** with the toolkit's zone rendering (`zone: 'public'`, residents' by default, `zone: 'home'`): public (orange) is every open room, the arcade, the arcade link, the foyer and the bath hall; home (green) is every landing, landing bay and gallery; residents' is the rest. The tiers are drawn too (warm open rooms, cool residents' rooms).
- **The neighbours' way**: every ground-floor open room has its own street door, or is reached from one without passing a residents' space: the square → café → **the arcade** (the south-east side of the cloister, now public) → **arcade link** → **foyer** → the Long Table, the Orangery gallery, and the pavilion's own stair and stretcher lift to the **bath hall** upstairs. `open-through-homes` finds no open room that needs a landing or a residents' room on the way. The public never uses a residents' lift or landing.
- **Fob doors** (captioned on the plans): between the arcade and the residents' cloister at both corners; from every landing to the cloister; from the public rooms on the other wings to the cloister (residents come in, the public cannot go out that way). In the care cloister only the tea house has such a door; the microscope room, radio room and darkroom are reached from the evening garden or through the tea house, and the bookbinding room only from the garden; on all four bridge doors into the bath house; on the Long Table's door to the residents' orchard.
- **Dementia**: the care suite, the residents' rooms and the memory garden open only onto the **care cloister** (north-west), which is `enclosed` with a fob door at each end. The memory garden has one door, from the care cloister opposite the care suite, and one looped path. A resident with dementia cannot reach a public room or the street without a fob.
- **The residents' quiet route to the baths**: the four glass bridges from the first-floor landings, at all hours, in a robe if they like, straight onto the pool side (north-west, north-east), into the rest room (south-west) or the bath hall (south-east). **Residents' hours: 07:00 to 09:00 and 20:00 to 22:00** (on the plan and in the swim route). The sky bath on the roof is theirs alone.
- **Voted states**: the residents' rooms answer to their vote, shown with `voted`: on floors 2 to 4 the herb floor's card room became a music room and its reading room a sewing room (2031, 11 to 5, 2 abstaining); on the ground the residents' sitting room became a music room while a second vote kept the quiet room (2030, 41 to 19); on the roof the games room is a craft room for two years (2032, 38 to 22). No vote touches an open room.

## Kept from the first review and H4b

Destinations within 60 m with seats (validator): **Long Table 50.1 m** (C east corner, through the arcade link and foyer), **bath house 52.8 m** (C east corner, over the bridge, through the bath hall and a changing room), **a garden (roof walk) 24.5 m**; no `seat-spacing` warning. Four bed lifts (1.8 × 2.7 m cars, evacuation lifts) and the goods and robot lift; the pavilion adds a stretcher lift for the public. Call points by every bed, wet room, entry, landing, changing room and pool; night-care robot docks. Each ground landing keeps its own 1.5 m door to the outside (paramedics: 15 m kerb to lift, 24 m lift to door, 20 m to the bedside). Sound: the declared 0.6 m acoustic transfer floor over the ground storey; the bowling alley, woodshop, pottery, dance studio, listening room and print shop have no bedroom above; no loud room touches a sleeping room (the Small Table is typed `dining` and the residents' kitchen `kitchen` so the family room beside them is quiet). Accessible kitchens (the M4(3) worktop, 1.2 m aisles, turning circles), robots' routes (goods in from the lane, the goods lift, the robot way to the Long Table's kitchen, an enclosed corridor behind the bowling alley).

**Fixed**: the four `terrace-north` warnings (eight corner homes on the two northern wings whose loggia got no winter sun) are gone: those corners are now **home D** (below). The hand-typed "8 m from the lift" in "A daughter in the suite" is now measured (`metres()` of the path from the suite door to the lift).

## Home plans: open and closed

- **A and B** (the middle homes): the double door between the gallery hall and the winter garden is gone (`open('hall', 'wg')`): halfway down the home the hall widens into a 31 m² garden room, so the spine reads as rooms, not a hotel corridor. The living room, crossing and kitchen were already one open space; bedrooms, library and the guest wing stay behind doors.
- **Home D** (the corner home of the north-west and north-east wings, 8 of 32 homes): the same shell and suite as C, but the outdoor room is a **porch on the court side** beside the front door (it faces south-east or south-west on those wings), and the kitchen takes the loggia's place on the garden front, **open to the living room**: kitchen, table and sofa in one room 12.4 m long. In H6 the living room also took the west 7.2 m of the crossing (above), so it reaches the porch. It is the open-plan home of the four; bedrooms, study and suite are behind doors. 418.08 m² private, step-free, 2 exits, worktop 5.8 m, work triangle 4.04 m, every universal-design check passes; it has its own route ("Tea on the porch").
- **C** is unchanged on the two southern wings.

Private area: every home 418.08 m² (0.00%).

## Computed schedule

| | Total m² | Per household |
|---|---|---|
| Private, 32 homes (A ×8, B ×8, C ×8, D ×8) | 13,378.6 | 418.08 (+0.00%) |
| Commons, rooms only (residents' 1,329.1, neighbourhood venues 897.5, long tail 3,672.6) | 5,899.2 | **184.35 (−0.79%)** |
| Circulation (of which roofed open galleries 3,110.4) | 6,642.1 | 207.57 (97.2 open) |
| Plant, stores, docks, toilets | 749.0 | 23.41 |
| **Enclosed gross** | 26,668.8 | **833.4** (370.4 per person) |
| Private loggias and porches | 998.4 | 31.2 |
| Gardens (court, roof, site) / solar roof | 8,067.8 | 252.1, of which 28.1 solar |

72 residents (A 2, B 1, C and D 3). Net to gross 0.723. Height 22.8 m, six levels. Four passenger bed lifts (two required), one goods and robot lift, and the pavilion's stretcher lift (ground and first floor). Circulation rose by 718 m² (the landing bays in front of the smaller landing rooms, the arcade link and foyer); gardens fell by the two glazed quarters.

## Routes

Seven building routes, every distance measured from the drawn path: a morning swim from the farthest home in the residents' hours (D west corner, across the bridge, straight onto the pool side); the widower now spends the morning at a bench in the clock and instrument repair shop; on wheels by the residents' cloister to the orchard and back by the foyer; the widower, whose floor's post is in the next landing's reading room; a granddaughter's wet Sunday through the café, the bakery school and a family swim by the public stair; paramedics; and **a neighbour from two streets away** (new): Rosa, 71, from the square through the café, the arcade and the arcade link to the foyer lift (75 m), a changing room, the warm pool, lunch at the Long Table and this month's show in the Orangery gallery, passing no front door, landing or fob door.

## Warnings

`stair-final-exit` × 1, the pavilion's bath house stair (`s-pav`). **Why accepted:** the stair exists so that neighbours never use a residents' landing; it stands in the middle of the court, 14.4 m from any façade, and discharges into the Long Table's foyer, which opens onto the arcade link and the arcade and so to the café's street doors (about 30 m). The validator only accepts an outside door one walk space away. Escape from the bath house does not depend on it: the four bridges lead to the four wing stairs, each with a final exit through its door hall, and the house is sprinklered.

## Known compromises

- No clinic, physiotherapy or children's room is left in the house: the city model puts clinics in civic buildings and a playground is a 1,000 m² park venue. The house nurse and the care suite stay; the putting course and model railway keep the nursery next door and the grandchildren coming.
- The two restaurants are pooled by the validator as one venue of count 2, 26 m apart through the arcade.
- The test kitchen (70 dB(A)) is under C's main bedroom on the lane; the catalogue allows an acoustic venue there with the ground storey's declared acoustic floor, and it closes at nine.
- The tea house is at 1.23 of its standard and the test kitchen 1.17: inside the band but generous, because the wing's 14.4 m depth sets the room sizes.
- The bath house shares its pool hall: residents have it to themselves only 07:00 to 09:00 and 20:00 to 22:00, and the sky bath (46 m²) the rest of the time.
- The bowling alley sits in the court's shadiest quarter, which suits it; the court has two gardens open to the sky (the orchard and the memory garden).
- The care suite (295 m²) has no standard in either model and is listed, not judged.
- Fob doors, residents' hours and the lift that only the public uses are management, not geometry; the validator follows doors.
- The furniture library has no bowling lane, microscope, press or enlarger: lanes are drawn as `path` strips, presses and enlargers as `printer`, layouts as `workbench`, each labelled.

## Toolkit notes (not edited; worked around in this file)

0. **H6:** `tests/homes-h6.test.mjs`, "the four H5 buildings fail H6, as expected", asserts that `elder` still has `open-basis` errors. It now has none, so that test fails; it should drop the buildings that have been redone. `checkOpen` pools demand rooms by service and ignores `instance`, so two restaurants on one floor must be one venue of `count: 2`. The furniture library lacks lanes, microscopes, presses and enlargers.

1. `linkedRatios` (changing) chooses the residents' robe discount by `zone === 'public'` on the served rooms, not by `access: 'open'`: an open bath house without `zone: 'public'` would be given residents' changing ratios. Every open room here carries both.
2. `destination` counts a door "through that room's own doors" only one room deep: the first plan (bridge → rest room → hot pool → pool) read as 74 m because the two-room path was not found; the rest room was made to touch the pool.
3. `stair-final-exit` accepts only a door to `'out'` one walk space away; a stair in a court pavilion cannot satisfy it. The core option `final: true` silences it but is not documented in SCHEMA.md; not used here.
4. `useOf` reads a lounge whose name contains "paper" as a library (the Winter room, "the papers"); `use: 'lounge'` is set explicitly.
5. `enclosed: true` on a cloister also walls it off from its own glazed link; an `opening` door between them is needed, which is easy to miss (the first run read 72.7 m to the Long Table).
6. `tests/homes.shot.mjs` produces `floor-zoom-se` as a blank image for this building (its fixed zoom point lands off the plate).

## Sources opened for this revision

- HOMES_SPEC.md (supply-led abundance and the lead ruling), src/homes/SCHEMA.md Phase H6, docs/homes/abundance-brief.md, src/data/venues-abundance.js (every space standard and safety rule above is the catalogue's).
- docs/homes/programme-audit.md, src/homes/programme.js and src/homes/tiers.js (the formulas, constants and their sources: ATUS 2025, Sport England, BB103, HBN 11-01, the IBC load table).
- docs/research/services-mobility.md and src/data/services.js (visit rates, venue capacities, catchments; read through `catchmentOf` and `openDemand`).
- From earlier revisions, still relied on: NHS England HTM 08-02 Lifts (car sizes): https://www.england.nhs.uk/wp-content/uploads/2021/05/Lifts.pdf; Approved Document M vol. 1 (M4(3) kitchens): https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/540330/BR_PDF_AD_M1_2015_with_2016_amendments_V3.pdf; Changing Places guidance: https://www.arun.gov.uk/changing-places-toilets-guidance
