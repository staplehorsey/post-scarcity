# The Courtyard cluster: design rationale (phase H6: supply-led abundance)

Data: `src/homes/buildings/family.js`. Validator: **0 errors, 0 warnings** (`node src/homes/check.mjs family`). Tests
(`homes`, `programme`, `homes-fixes`, `homes-v3`, `homes-h6`): 256 of 257 pass. The one failure is the H6 fixture test "the four H5
buildings fail H6, as expected", which asserts that this building still has `open-basis` errors; it has none now, so `family` should
leave that test's list (a toolkit file, not mine to edit). The homes, the court, escape, the safeguarding gates and the residents' rooms
are unchanged from H5; this revision redoes every open room under phase H6.

## What changed and why

HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance" (the user, 4 December 2026: "yeah keep it there should be random things
like bowling alleys or chem labs or manufacturing centers"). The H5 file declared catchments "chosen so that each venue is busy but
comfortable"; the audit (docs/homes/audit-open-rooms.md) showed such catchments are back-solved from the drawn area. They are gone. Every
open room is now one of two kinds:

- **Neighbourhood venues** (`basis: 'demand'`): whole standard venues of the block's list in the services model, catchment from the
  model. Three: **one nursery, one primary school, one restaurant.** H5 had three eating places (corner café, restaurant on the square,
  roof café); one is enough for a 5-minute walk's share. The clinic, the children's library, the pool, the Loft, the play halls, the
  swap shop and the parents' workroom were civic or invented-catchment venues and are gone or re-cast below.
- **Long-tail venues** (`basis: 'abundance'`): sixteen kinds from `src/data/venues-abundance.js`, one of each, each sized for the
  capacity it states. No catchment and no utilisation is claimed: the city builds them because it can. This is the children's and
  families' house, so the long tail is what families would love.

| | m² | per household | share |
|---|---|---|---|
| Residents' rooms (unchanged) | 2,164 | 40.1 | 22% |
| Neighbourhood venues (demand) | 4,521 | 83.7 | 45% |
| Long-tail venues (abundance) | 3,274 | 60.6 | 33% |
| **Shared rooms in all** | **9,959** | **184.4** (−0.75%, inside ±2%) | |

Every home is still 418.08 m² (0.00%). There is **no shortfall**: the building's open area is filled without repeats or padding.

## The residents' rooms (sized at HIGH for 233 people: 108 parents, 125 children)

Need is `programme.js` at the high scenario for the whole building (every residents' room declares `serves: 'building'`); children's
rooms by head count (10 m² of play per child, GLA). Band 0.85–1.25 × need.

| Room | Where | Drawn m² | Need m² | Ratio | Basis |
|---|---|---|---|---|---|
| Play: 9 climbing rooms + the Loop (588, outdoor) | corners L2/6 (two storeys high), NE L8 | 1,362 | 1,250 | 1.09 | 125 children × 10 m² |
| Guest: 4 ground suites, 3 guest flats, sleepover room | e2 ground; NW L4, SW L4, NW L8; SW L9 | 569 | 490 | 1.16 | 30 guest nights/household/yr × 3 peak: 14 suites × 35 m² |
| Sky studio (yoga, telescope) | roof | 86.4 | 81 | 1.07 | minimum studio, 9 × 9 m |
| Party room | NE L9 | 63.2 | 60 | 1.05 | hall minimum |
| Residents' kitchen | NE L1 | 51.0 | 51.2 | 1.00 | 11 cooks at the peak |
| Feast table (18 seats) | NE L1 | 35.0 | 36.1 | 0.97 | 26 diners at the peak; kitchen ratio needs 32, has 51 |
| Teen den | SE L8 | 48.5 | 46.5 | 1.04 | 10 at the peak |
| Sewing and mending | SE L4 | 48.5 | 50 | 0.97 | workshop minimum |
| Laundry and drying room | NE L4 | 39.3 | 36 | 1.09 | 6 washer–dryer pairs |
| Glasshouse | roof | 35.4 | 30 | 1.18 | 3 gardeners |
| Film room | NE L5 | 30.1 | 30 | 1.00 | minimum |
| Sitting room | W back room L4 | 28.8 | 30.7 | 0.94 | 11 at the peak |
| Small gym | SE L5 | 28.2 | 25 | 1.13 | minimum |
| Homework nook / Workroom | N L3 / E L5 back rooms | 21.6 / 21.6 | 20 / 20 | 1.08 | |
| Quiet room | N L6 back room | 17.3 | 15 | 1.15 | |
| Drum box | SE L9 | 8.8 | 8 | 1.10 | BB103 practice room |
| Tool, toy and kit libraries | NW, SW, SE L1 | 258 | no standard | | listed, not judged |

**What became of the dwelling-floor rooms.** The 36 corner rooms (3,096 m²) and 23 back rooms (662 m²) were 4 to 8 times what the stairs
use. Each corner now holds, by floor (`CPLAN`): a whole residents' room where the numbers ask for one; a smaller room plus the **stair
store** (prams, sledges; robots fetch from it through the dock) where they ask for less; a store alone (4); or **nothing**: over each of
the eight climbing rooms the floor is a void, so they are two storeys of nets (−688 m² of building). No sleeping room is over or under a
loud one; each corner room declares its build-up. Nineteen back rooms are back-stair stores; back rooms touch main bedrooms, so only
quiet uses stay in them.

**Voted states (the residents' choice).** L2: the north-west climbing room becomes a homework room (2034, 11–2–1, "the climbers grew up").
L1: the south-west toy library becomes a teen bike workshop (2036, 9–3–1). Both re-fit residents' rooms only (no `vote-scope`).

## Neighbourhood venues (the services model's standards; no head count declared)

| Venue | Rooms | Standard | Drawn | Ratio | The model says |
|---|---|---|---|---|---|
| Nursery, 80 children | four houses round the north-west of the court (baby house n1, toddler house n2, big house e1, garden house w2) with their nap, rest, paint and quiet rooms, and the two north corner rooms (front room; kitchen and staff room) | 1,500 | 1,395 | 0.93 | one per 2,339 people |
| Primary school, 450 pupils | the park wing: L2 (Reception–Y1, Y2–3), L3 (the indoor yard: den wood, hill and orchard), L4 (Y4–5; Y6, library and music), L5 west (school hall) | 3,000 | 2,752 | 0.92 | one per 4,296 people |
| Restaurant | the roof restaurant and its kitchen on the park roof, L6 | 300 | 374 | 1.25 | one per 432 people |

The page reads the school as "413 pupils (0.92 of a standard school)": 14 class bases of 30 are drawn (12 double desks and a carpet
each), which is the two-form entry that area holds. BB103 gross for 450 pupils is 2,195–2,425 m², so the drawn school is 1.13–1.25 ×
BB103 because its indoor yard stands in for land the city cannot give.

## The long tail (catalogue venues; what each holds)

| Family | Venue | Where | Holds | Standard / drawn m² | Rule that placed it |
|---|---|---|---|---|---|
| Play and sport | Bowling alley | ground, s1 (under the park wing) | 6 lanes, robot pinsetters, bumpers | 426 / 449 | buffer-floor and 3.66 m clear: no bedroom above, 3.9 m clear |
| Play and sport | Archery range (18 m) | L1, s2 | 10 lanes, shot from the stair end towards the corner wall | 390 / 393 | 30 × 5 m footprint (hall 31.2 m); doors only behind the line |
| Play and sport | Crazy golf | L1, s1 | 18 holes | 290 / 272 | — |
| Play and sport | Trampoline hall | square front, east | 12 sunk trampolines | 174 / 173 | 6.0 m clear: the square front has nothing above, so its roof rises to 7.2 m (`clearHeight: 6.6`) |
| Play and sport | Bouldering room | square front, east | 30 climbers, walls on three sides, full crash mat | 200 / 202 | 4.8 m clear, same raised roof |
| Arts | Black-box theatre | square front, west | 110 seats on two retractable banks | 370 / 374 | 5.0 m to the grid: roof at 6.6 m (`clearHeight: 6.0`); 12 × 10 m floor |
| Making | Woodshop | ground, w1 | 24 bench places, saw, lathe, dust extraction; robot at the panel saw | 133 / 161 | moderate hazard + buffer-floor: under the tall houses' living floors (L1 has no bedroom over w1) |
| Making | Bike-building shop | ground, w1 | 12 work stands | 116 / 138 | the low-hazard room put nearest the nursery (across the west back door) |
| Making | Pottery and kiln room | ground, SW corner | 22 places: 7 wheels, a hand-building table, wedging bench; 2 kilns in the vented bay | 85.4 / 86 | moderate: under the residents' toy library, no home above; compartment |
| Food | Bakery school | ground, SE corner | 14 bakers, 2 deck ovens | 85.2 / 86 | goods: ground floor |
| Food | Test kitchen | L1, s1 | 24 cooks at six islands | 118 / 121 | — |
| Science | Chemistry teaching lab (with prep room and locked chemical store) | L5, s1 | 30 workplaces, 2 fume cupboards ducted above the roof | 105 / 106 | moderate: no home above or below the park wing; compartment; four floors from the nursery |
| Science | Children's science lab (physics and optics) | L5, s1 | 30 workplaces | 100 / 101 | — |
| Science | Aquarium and pond room | L5, s1 | 20 tanks | 90 / 106 | — |
| Science | Microscopy room | L5, s1 | 12 microscopes | 68 / 81 | — |
| Quiet and care | Family bath house (catalogue "sauna and bathing room") | ground, s2 | 45 bathers: a warm 13 × 7 m learner pool, a sauna | 400 / 424 | changing (75 m²) also serves the trampolines and the wall (linked ratio 74.4 needed) |

Six families, sixteen kinds, none twice. **Not placed, and why:** the skate bowl (16 × 12 m, 4.5 m clear, buffer floor) and the black box
compete for the only tall, unbuilt-over roofs; the black box won. Ice is civic in the catalogue. The **teaching pool** is not in the
catalogue: it is drawn as the catalogue's "sauna and bathing room" (8 m² a bather covers a warm bathing pool, as in the sample's bath
house); a learner-pool entry (Sport England 13 × 7 m) should be added by the toolkit owner. High-hazard hot work (foundry, forge, glass)
was left out of a children's house on purpose.

**Safety placements.** Hazardous rooms (woodshop, pottery, chemistry lab) are never over or under a bedroom (`abundance-hazard` passes)
and never beside the nursery: the nearest is the woodshop, 14 m away beyond the bike shop and the west back door. The bowling alley,
trampolines, bouldering and woodshop (buffer-floor venues) have no bedroom above or below. The level-1 rooms behind the raised square
front lose their south glass and take light from the court through the promenade; that is why archery, crazy golf and the test kitchen
are there and the classrooms are not.

## Safeguarding: gates and zones (unchanged in principle)

- **Public side**: the park wing (all six floors), the ground-floor venues with street doors, the square front. Visitors come up the
  park stair or the park lift (levels 0–6), which open only on the park landings.
- **Residents' side**: the court, the corner doors, gates and back doors (fob), every landing with front doors, the Loop, the roof,
  the stair rooms. No open room opens onto a landing with front doors: each promenade starts at a glazed residents' door (fob in, fire
  exit out). Court doors of open rooms (nursery houses, woodshop, bike shop, bowling, bath house, the park door) are fob doors from the
  court and push-bar exits from inside, so no route leads a visitor into the court or a residents' sky park.

## Computed schedule

| | Total m² | Per household |
|---|---|---|
| Private dwellings | 22,576 | 418.08 (0.00%) |
| Shared rooms | 9,959 | **184.42** (−0.75%): residents' 2,164 (40.1), neighbourhood venues 4,521 (83.7), long tail 3,274 (60.6) |
| Enclosed gross | | 780.8 (801.2 with the open-air decks) |

Plates and heights unchanged (11 storeys, 40.1 m); the square front's roof rises to 6.6 and 7.2 m over the black box, the trampolines
and the bouldering room (one storey, nothing above). Sun unchanged: north lawn 16% shaded at midwinter noon; water roof 6 of 7 sunny
equinox hours.

## Homes: open and closed plan

Each type already has an open loud half (kitchen, table and family or living room in one daylight zone, the outdoor room through a glass
wall) and closed rooms off a short gallery. The galleries were the corridor-like part. Changed: in A and B the play room now opens to the
gallery through a 1.8 m glazed slider (the gallery borrows its court light); in C the upstairs gallery opens to the stair through 2.0 m (was
1.1) and to the room for the two youngest through a 1.4 m glazed slider, so it reads as their landing. All sightlines, escape and areas
unchanged (C far corner to a door now 15.7 m).

## Routes

Updated for the new rooms: the six-year-old's Saturday (archery on L1, science club on L5, a birthday at the bowling alley, her dad in
the woodshop); the school morning (park door, park lift, Year 2 on L2); **Maya, seven, from across the square** (Year 2, break in the
den wood, lunch and PE in the school hall on L5, a swimming lesson in the bath house, out the way she came without passing a front
door, a residents' landing or the court); the fifteen-year-old's Friday (chemistry lab club on L5, two lanes of bowling, the roof yard);
the grandparent (cooks the nursery's lunch, the nursery rota, the bath house, the roof restaurant); the nine-year-old alone; the robots.

## Known compromises

- **The school is drawn at 0.92 and the nursery at 0.93 of the standard**, the fraction the toolkit allows; the restaurant at 1.25.
- **The bath house stands in for a teaching pool** under the catalogue's sauna entry (see above).
- **Level 1 of the park wing has no south glass** behind the raised square-front roofs.
- **The court is residents' only**, so the nursery garden and the court doors of open rooms rely on fobs and a hedge, not walls.
- Neighbours were not coordinated: other buildings are being redone at the same time, so the lead should check repeats across the
  cluster (this building's ids: bowling, archery, mini-golf, trampoline, bouldering, black-box, woodshop, bike-workshop, pottery,
  bakery-school, test-kitchen, chem-lab, physics-lab, aquarium-lab, microscopy, sauna).
