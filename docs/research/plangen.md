# plangen: procedural floor plans for any building footprint

Feasibility prototype for Post Scarcity Sim, 2026-12-04. Code in `src/plangen/`, explorer at `plangen.html`,
tests in `tests/plangen.test.mjs`, screenshots from `tests/plangen.shot.mjs`, raw harness output in
`tests/out/plangen-harness.json`.

The question: the city draws thousands of building outlines; can any of them be opened, floor by floor, down to
furnished homes you can look into and walk through?

**Answer: yes, for the shapes the city draws today and most of the massing study's forms, at about 0.4 s a
building, with honest limits.** Over 352 generated buildings in 22 footprint shapes, every one produced a plan;
85% passed the reference homes validator with no error as first generated and 97% after a cheap repair loop; every
home has its 418.06 m² (99.9% within 1%), a window in every habitable room and a front door on a corridor.

Home interiors are **archetype-driven**: a library of 16 designed, parametric layouts (a great room with a quiet
wing, a courtyard home, a loft, an enfilade, homes that wrap a corner, a wing tip, a bay-window home for blunt
corners, a through home for access galleries, a terrace home for stepped tiers) is fitted to each plot, and the
earlier generic strip planner is the fallback (8.2% of homes). Judged by how a home would be to live in, with an
**honest corridor test** (section 3: a corridor is a long, unlit, unfurnished space that mainly gives access, whatever
its name or width), **73.6% of the 1,372 homes are ones you would live in, 26.2% are valid but awkward, 0.1% broken.**
The earlier figure of 87% was inflated: designers had widened halls past the old 2.2 m cut-off and called them
galleries; on those same plans the honest test gives 57.5%. The generated homes are
plausible and furnished; section 6 says where they still fall short of the hand-designed reference homes.

## 1. Survey: what was considered

| Method | Good at | Why not (alone) here |
|---|---|---|
| Squarified treemaps, recursive subdivision ([Marson and Musse 2010](https://library.kab.ac.ug/Record/doaj-art-5d41cd5786c04764877690fe15272ffd/Description)) | Real-time room layouts with good aspect ratios inside a rectangle; rooms carry semantics | Rectangular outlines; corridors and windows are afterthoughts. A 418 m² home in a deep plan needs every habitable room on a window wall, which a treemap does not know about |
| Room growth on a grid ([Lopes, Tutenel, Smelik, de Kraker, Bidarra 2010](https://graphics.tudelft.nl/~rafa/myPapers/bidarra.GAMEON10.pdf)) | Rooms seeded by weight and grown into rectangles, then L shapes; handles L-shaped outlines; adjacency constraints; a 4-room plan in under 100 ms, a villa in about a second | The authors' own limits: room dimensions cannot be constrained, L rooms appear where not wanted, walking routes are not always sensible, and a grid cannot follow walls at arbitrary angles. Our footprints are turned, curved and wedge-shaped |
| Corridor-first variants ([Mirahmadi and Shami 2012](https://arxiv.org/abs/1211.5842v1)) | Places the corridor by optimisation to waste little space, then rooms | Suburban houses; rectangular |
| Straight skeleton / medial axis for corridors | The right structure for irregular footprints: the skeleton is the natural spine, offsets give constant-depth bands | A full straight skeleton is fiddly to implement robustly; but only its first wavefront (one mitred inset) is needed for constant-depth homes |
| Slicing floorplans, rectangular duals (graph to layout) | Guarantee adjacencies from a bubble diagram | Rectangular; the search is combinatorial; our adjacency graph is nearly a chain anyway |
| Wave function collapse / room modules | Fast, varied, tileable | Works on a grid of modules; cannot hit an area to 1% inside a wedge, and module seams fight angled walls |
| Annealing / optimisation on adjacency and area | Any objective you can score | Hundreds of validator calls per home at 0.1 to 0.5 s each: too slow as the generator. Kept as the repair loop |
| Learned: [House-GAN](https://arxiv.org/abs/2003.06988), [Graph2Plan](https://arxiv.org/abs/2004.13204) | Realistic small-flat layouts from a bubble graph (House-GAN: axis-aligned boxes from a relational GAN trained on 117,000 plans) or from a boundary plus a graph (Graph2Plan: a 128 × 128 raster and boxes, trained on RPLAN's 80,000 graphs) | Context only. Trained on ordinary flats a fifth of our size, axis-aligned boxes or coarse rasters, no furniture, no rule guarantees, a model to ship and run. Nothing to train on for 418 m² homes |

**Chosen: a hybrid that reduces the problem to one dimension.** Inset the footprint once by the home depth (the first
wavefront of a straight skeleton, mitred at corners). What lies between facade and inset is a band of constant depth;
what lies inside is the corridor. Then *everything* is a slice of that band between two cuts perpendicular to the
facade: home plots (cut by area, so facade is shared in proportion to area), core slots, shared rooms, and, inside a
home, three parallel strips (window rooms, hall, service rooms) sliced the same way. Area targets become a
one-dimensional bisection, exact to machine precision. Rooms away from corners are rectangles at whatever angle the
facade runs; at a corner a room is a kite or an L; on a curve, rooms bend with it. It is a slicing floor plan in band
coordinates, with the validator-driven repair standing in for optimisation.

## 2. The generator, stage by stage

Files: `poly.js` (geometry kit), `footprints.js` (22 shapes, and footprints from the map's records), `zoning.js`
(stage a), `programme.js` (households and shared rooms), `home.js` (b), `furnish.js` (c), `building.js` (d, floors,
the compact form), `index.js` (repair, classification, city entry point), `harness.js` (stage 3), `cutaway.js`,
`walk.js`, `worker.js`, `app.js` (stage 4). No libraries except the three.js already vendored (walk-through only).
Every function is pure and deterministic from the spec; nothing but `app.js` and `walk.js` touches the DOM.

### a. Floor zoning (`zoning.js`)

1. **Inset.** Each facade edge is pushed in by depth D (tried 11.7 to 15.3 m; 12.3 to 12.9 m is preferred). An edge
   may instead get depth 0: the corridor then runs along that facade as an open gallery (thin slabs, courtyard rings).
   The inset is rejected if an edge flips or the corridor would be under 1.8 m anywhere; the search then tries other
   depths and gallery arrangements and keeps the plan with the most homes, then the least waste.
2. **Corners.** A convex corner over 35° is a *corner*: no cut is allowed within its mitre zone, so one room owns it
   (the living room: light from two sides). A re-entrant corner over 35° leaves a windowless kite, which becomes a
   store. Gentler bends (a 16-gon, a crescent's arcs) are simply spanned by rooms.
3. **Circulation and cores.** If the inside of the band is fat (the 48 m city plate, hexagons, drums, blobs), a ring
   corridor runs round a centre that holds two stairs at opposite corners, the lifts, risers and an atrium. If it is
   thin (slabs, L, T, U, Y, crescents, rings), the inside *is* the corridor and cores go into the band as slots: a stair,
   lifts, and a landing that runs to the facade for daylight with two small rooms off it. Slots are placed farthest-first
   along the corridor graph (the two ends of its diameter, then wherever is more than 30 m from a stair), then nudged so
   the stretches between them divide into whole homes. Stair doors must be a third of the plate diagonal apart.
4. **Plots.** Each stretch between slots is cut into homes of 418.06 m² plus a loggia of 20 to 64 m², by bisection on
   area, each cut snapped to the nearest legal position. What does not divide becomes a shared room (or, past a third of
   the budget, a covered sky garden).
5. **Storeys.** Level 0: entrances and open rooms. Then club floors (as many as the 185.81 m² per household needs),
   then dwelling floors, then a roof of gardens and solar. Lift cars from the toolkit's `liftsRequired`. A stepped
   tower keeps the indoor plate constant and gives lower tiers deeper garden decks (the roof of the tier below).
6. **Three kinds of shared room** (phase H6 of the toolkit, `venues.js`; HOMES_SPEC.md, "The 2,000 sq ft is kept:
   supply-led abundance"). The 185.81 m² a household is supply, and every open room says what it is. See
   "Shared floors under phase H6" below.

### Shared floors under phase H6 (`venues.js`, 2026-12-05)

Until this pass every open room declared its own catchment (`serves: { people, walkMinutes }`, scaled until the
toolkit's demand model said it "fits"), and every generated building failed the toolkit's `open-basis` rule; the map
tolerated that rule so "Look inside" still drew. The rule is no longer tolerated (`TOLERATED` in `city.js` is empty):
a building with any validator error is not shown.

**What a building gets.** `venueProgramme()` builds one list per building, seeded from its id:

- **Residents' rooms**: the toolkit's programme maths (`proposeProgramme`, high scenario), as before, on the top shared
  floor and downwards.
- **City-model venues** (`basis: 'demand'`): whole standard venues from `blockVenues()`, never more of a kind than the
  block's list allows (`floor(perBlock)`): a restaurant (or two or three: each room a restaurant of its own, "Canteen",
  "Noodle bar"...), a corner grocer on the street (four buildings in five), and by size a nursery, a community hall and
  workshop, a quiet hall or an indoor play hall; a primary school only in towers with over 26,000 m² to place. A venue
  is cut into rooms of about 300 m² and its `count` is what was drawn (0.85 to 1.25 of `count` × the standard indoor
  area); one that cannot be finished (one venue in one of 21 sample map buildings) becomes residents' rooms rather
  than a fraction of a venue.
- **The long tail** (`basis: 'abundance'`): seeded assortments from `pickVenues(seed, area, constraints)`. The first two
  rounds draw from a seeded half of the catalogue, so two neighbours (each planned alone, from its own id) do not start
  from the same venues; later rounds may take the rest. Each venue is drawn for the capacity its
  room actually holds: the room is cut first, then `fitCapacity` picks the capacity whose standard area is nearest
  (inside 0.86 to 1.24, a margin inside the validator's band). A room that cannot hold the planned venue (too big,
  too small, too short for its minimum dimensions) takes the first unused catalogue venue that fits it.
- **What is left** goes to more city-model venues (restaurants at most six), and last to residents' common rooms
  (`meta.padding` says how many m²). A venue no floor can take (a goods venue when the ground floor is full, a tall one
  when the double-height floor is) is given back and the next pick fills its area. Up to 40 storeys the common rooms
  are 0 to 6% of the shared area (21 sample map buildings). **The catalogue runs out in the tallest towers**: 50 to 59
  long-tail venues are drawn, and 24 to 27% of a 64-storey tower's shared area, 35 to 48% of an 81-storey one's, is
  residents' common rooms. That is the shortfall the lead's ruling asks to report, not a design: what limits it is the
  one ground floor (every venue that needs goods access or a street door stands there) and the size of the catalogue.
  Those towers need a goods lift, a larger catalogue (or the higher maxima for making, film, ice and hall sports the
  ruling allows), or a civic building beside them.

| Map building | Long-tail venues | City-model venues | Common rooms (padding) | Double-height floor |
|---|---|---|---|---|
| 8 storeys | 10 to 15 | 1 to 2 | 0 to 2% | no |
| 14 storeys | 21 to 25 | 2 to 3 | 0 to 3% | yes |
| 24 storeys | 35 to 39 | 3 to 4 | 0 to 1% | yes |
| 40 storeys | 39 to 41 | 6 | 3 to 6% | yes |
| 64 storeys | 50 to 57 | 6 to 7 | 24 to 27% | yes (a second one is allowed per eight shared floors) |
| 81 storeys | 55 to 59 | 6 to 7 | 35 to 48% | yes |

Six neighbours on the map (ids 20.5.1 to 20.5.6, 10 to 40 storeys) share 8 to 16 of their 20 to 42 long-tail venues
with the one before (16 of 29 for two 18-storey towers side by side). Neighbours are planned independently, from their
own ids, so the generator cannot exclude a neighbour's venues; the seeded half of the catalogue in the first rounds
keeps two mid-size towers apart on about half their venues, and a tower that needs most of the catalogue shares most
of it with anyone. (A first version drew the same half for every building: FNV-1a's lowest bit is only the parity of
the characters. The hash now ends with a mixing step.)

**The catalogue's rules the generator honours.** Each shared floor is a floor type of its own (no repeated club-floor
runs: a venue on a repeated floor type would be several venues), named by what is on it ("Bowling alley and the test
kitchen", "Ground floor: gallery, the restaurant and 5 more"; "(double height)" where it is). Shared floors are 4.3 m
(3.7 m clear: a dwelling floor stays 3.6 m), the ground floor 5.6 m (5.0 m clear: foundry, boat shed, stone yard, black box, bouldering fit). A
venue that needs more (squash, padel, badminton, trampoline, circus, film stage, planetarium) makes the lowest free
club floor **double height** (8.6 m, 8.0 m clear); the cutaway draws it as a thicker slab in a darker tone and cuts
its walls twice as high. The top shared floor stands under the homes and the one below it under the residents' guest
rooms: both are **quiet** (no moderate or high hazard, nothing that needs a buffer floor); every shared floor declares
an isolating floor, so 'acoustic' venues stand anywhere. A venue that needs **goods access** or a street door stands on
the ground floor (a generated core has no goods lift; the square city plate has a single lift core). Moderate and
high-hazard venues are their own fire compartment. Roof and civic venues are never chosen.

**Furnishing.** `furnishVenue` in `furnish.js` has a rule for every catalogue venue (lanes, courts, benches, kilns,
looms, tanks, screens and seat banks, counted from the capacity, at most 16 of a kind), turned a quarter for deep
narrow rooms, with a label once per kind of thing. Symbols the toolkit adds are used when present (`fume.cupboard`,
`court.squash`, `dome`, `enlarger` were there at this writing) and the rule falls back to library pieces otherwise.

**The explorer** lists the building's venues under the plans ("What the shared floors hold": level, name, what it holds,
"8 lanes", "12 benches"), and a click goes to that floor. The rail names shared floors by what is on them.

### b. Home layout (`home.js`)

Three strips: 0 to 7.5 m window rooms, a 1.5 to 2.7 m hall, the rest (2.7 to 5 m) service rooms on the corridor.
The living room is the anchor, at the corner if there is one, else mid-plot. Two arms run out from it: dining and
kitchen (open to each other) on one, the loggia beside the living room on the other, then rooms in order of privacy,
the main bedroom last with its dressing room and bathroom across the full depth. Which rooms go on which arm is an
exhaustive search (at most 2^8 assignments) on stretch. The entry is the service bay behind the living room (beside
the corner pocket, which becomes the cloakroom); a back hall at the end of the longer arm is the second way out.
The loggia's far wall is found by bisection so the private area is exactly 418.06 m². Households: one person, older
couple (step-free: 0.95 m doors, turning circles, level showers), families of 3, 4 and 5 to 6; plots with more free
window wall get the bigger programmes. Works on rectangles, L (corner) plots, trapezoids, wedges and bent plots.

### b2. Home archetypes (`archetypes/`), the default since the second review

The strip planner above gives every home the same diagram: window rooms, a corridor the length of the home, service
rooms behind. It validates, and it reads as an office floor. Homes are now chosen from a library of designed layouts,
and the strip planner is kept only for plots nothing fits.

**Format.** An archetype is one data file: a row of *bays* along the window wall, each a full-depth slice with
`[min, ideal, max]` width; inside a bay, *rows* stacked from window to corridor at set depths, optionally split into
side-by-side *cols*; a list of *links* between rooms (`open`, `opening`, `door`, `sliding`, `double`, `glazed`); the
entry room and the back-door room; the households and plot kinds it suits. One row is the loggia. Bays can be
conditional on the household, optional, or the corner bay. Rooms can be marked `flex` (a study that becomes a child's
room). The full format and a worked example are in [`plangen-archetypes.md`](plangen-archetypes.md).

**Solver** (`fitArchetype` in `archetypes/engine.js`): classifies the plot (`single`, `corner`, `end`); shares the
plot's length among the bays within their limits, dropping optional bays on short plots; pins corner bays to the
corner zones; snaps walls to legal positions on bent facades; solves the loggia's depth by bisection so the private
area is 418.06 m²; makes each link on the longest shared wall; puts the two exits as far apart as their walls allow;
and rejects with a reason when a limit, a link or the area cannot be met. Both directions along the facade are tried.

**Choice** (`chooseHome`): every archetype that suits the household and plot is fitted and furnished, scored for
livability (below), penalised for repeating a design already used on the floor, and the choice is drawn from those
within 7 points of the best. The chosen home is run through `validateUnit`; one with errors is discarded and the
draw repeats. A candidate the validator failed is out of the draw. If nothing scores 38 or fits, the strip planner
draws the home. On a stepped tier only archetypes with a `deck` are tried; on an access-gallery plot the archetypes
drawn for galleries are tried first.

**The library** (16): the great room; the corner great room; the courtyard home; the loft with a wet core; the
enfilade; the family split (loud and quiet halves either side of the entry); the studio home (workroom with its own
door to the landing); the two-wing home (a suite at each end, shared middle); the short loop (step-free, bed to bath
to kitchen in one circuit); the prow (a corner at one end of a long arm, its arm two short landings round a lit
playroom and a parents' end through a sitting nook); the headland (the end of a wing, three window walls); the wing
tip; the bay-window home (blunt corners: an octagon's end or a blob's corner); the fan home (drums); the through home
(access galleries, chosen first there); the terrace home (stepped tiers only, glass doors on to the roof garden).
Sheet of all of them: `tests/out/plangen-archetypes.png`.

**Livability** (`livability` in `engine.js`, 0 to 100), used to choose and reported by the harness:

| Measure | How it is measured | Aim |
|---|---|---|
| Open-plan share | area of living rooms joined by removed walls or openings of 1.8 m or more, over private area | 26 to 50% |
| Corridor share | circulation spaces by the honest test below, less what is open to a living room | under 6% full marks; none at 14% |
| Corridor run | longest stretch of a circulation space not open to a living room | 9 m; minus up to 10 points by 15 m |
| Doors off halls | hinged and sliding doors with a hall or a circulation space on one side | 6 or fewer |
| Room sizes | bedroom 12 to 45 m², bathroom 4 to 16, WC 2 to 7, dressing room up to 15, stores and pantry up to 12 | 5 points per room fully outside, at most 14 |
| Prospect | longest straight line across the main open space | 16 m |
| Refuge | a nook, or a study of 16 m² or less | at least one |
| Light | main space has windows facing two ways, or glass onto the loggia | two ways |
| Privacy gradient | doors between the front door and the main bedroom (an opening counts half) | 2.5 |
| Kitchen, table, outdoors | kitchen linked to the table; loggia off the main space | both |
| Conversation groups | sofa group, dining table, kitchen island present | all three |
| Variety | distinct designs per home on a floor (harness only) | higher is better |

**Authoring in parallel.** `node src/plangen/archetypes/preview.js <id | file.js>` lints one archetype, fits it to a
panel of 11 real plots for each household both ways round, validates and scores each fit, and writes a sheet of
furnished plans. A design agent adds a file and one line in `archetypes/index.js`; the engine is not touched.

**Shared floors.** Residents' rooms are never narrower than one 6.6 m bay of the band (about 80 to 100 m²); a venue
room is never under 3.4 × the band depth (about 40 to 50 m²), and catalogue venues too small for that are not drawn.

### c. Furnishing (`furnish.js`)

Each room gets the largest rectangle that fits it, aligned with its facade (scan-line largest-rectangle), and rules
place library pieces in that rectangle's own coordinates; the frame rides along as a transform, so the rules work at
any angle. A piece is placed only if it is inside, clear of other pieces and their use zones, and clear of door
openings. Beds have both sides free, the sofa faces the window wall, fridge-sink-hob are in line (triangle about 6 m),
dining chairs can pull out, wardrobes can open, loggias get planters, a table and a lounger. A few captions are drawn
from lists by seed.

### d. Output (`building.js`)

- **The toolkit schema**: `building({ ... })` with one unit type per home, floors, spaces, cores, doors, windows and
  furniture, so `validateBuilding` scores it and `plan.js` draws it unchanged.
- **A compact record** for the map: outline, cores, floors and every home's rooms as polygons in integer centimetres;
  `packCompact` puts it in one `Int16Array` plus a small header. A 12-storey tower is 6 KB packed (2 KB gzipped); a
  60-storey one 16 KB; the full toolkit JSON is 110 to 350 KB.

## 3. Measured quality

Harness: `node src/plangen/harness.js` (22 shapes × 2 sizes × 4 household mixes × 2 seeds = 352 buildings of 7 or 12
storeys, 1,372 distinct home plans). `--legacy-choice` lets the chooser use the old score, to regenerate the old
plans; every run reports both scores on whatever plans it made. Final runs 2026-12-04, third review: raw output in
`tests/out/plangen-harness.json` (current engine) and `tests/out/plangen-harness-sameplans.json` (the plans as the
designers left them, chosen by the old score, judged by both).

| | Archetype engine, third review | Phase H6 shared floors (2026-12-05) |
|---|---|---|
| Buildings that produced a plan | 352 of 352 | 352 of 352 |
| No validator error, as generated | 300 (85.2%), not counting `open-basis` (every building failed it) | 305 (86.6%), every rule counted |
| No validator error, after repair | 340 (96.6%), the same | 341 (96.9%) |
| Homes within 1% of 418.06 m² | 99.9% (two strip-plan homes on the blob, after repair) | 99.9% |
| Homes broken / would live there | 0.1% / 73.5% | 0.1% / 73.5% (the homes are unchanged) |
| Habitable rooms without a window | 0 | 0 |
| Living rooms lit from two sides (validator's test) | 98.5% | 98.5% |
| Plate area inside homes on a dwelling floor | 52% |

### Pass rate per rule (errors), before and after repair

| Rule | Buildings failing before | after | Phase H6 (2026-12-05): before | after |
|---|---|---|---|---|
| `open-basis` (an open room with no basis) | 352 | 352 | 0 | 0 |
| any other H6 rule (`abundance-*`, `demand-*`) | | | 1 (`abundance-variety`: 6 venues from 3 families) | 0 |
| `commons-area` (185.81 m² ± 2%) | 30 | 2 | 24 | 0 |
| `unreachable` | 13 | 0 | 13 | 0 |
| `room-blocked` | 13 | 0 | 13 | 0 |
| `common-path` (shared room needs a second door) | 8 | 8 | 8 | 8 |
| `home-escape` | 6 | 0 | 6 | 0 |
| `assembly-exits` | 1 | 0 | 0 | 0 |
| `programme-undersized` | 1 | 1 | 2 | 1 |
| `private-area` (418.06 m² ± 1%) | 0 | 2 | 0 | 2 |

The `programme-undersized` left (an enlarged city rectangle, 12 storeys) is a sky garden judged as the building's only
play space for its children; `common-path` is unchanged (one shared room on the enlarged city plate). Two faults of
the shared-room door rule showed up with the new venues and were fixed: a room for over 500 people put its three exits
evenly along the corridor wall, closer together than a third of its diagonal (now the two farthest points and the
others between), and a room posted for 49 people because its two doors were too close was posted for 500 again by
the exit-width step.

**Clean before repair.** On the designers' tree it was 82.7% on this matrix (291 buildings; 81.8% before they
started), not the 79 to 80% reported, which I could not reproduce on the full matrix. One engine fault did cost
buildings: the chooser validated a candidate, found errors, docked its score, and then chose it anyway if the random
draw picked it a second time. So a headland with one exit and no protected hall (`home-escape`, 11 buildings on the
fan and blob) went through. A candidate the validator has failed is now out of the draw. `home-escape` fell from 17
buildings to 6, and clean-before rose to 85.2%. What is left is not archetype work: `commons-area` (trefoil and
octagon zoning leaves the shared rooms short), `unreachable`/`room-blocked` (the strip planner on blob corners) and
`common-path` (one shared room on the enlarged city plate). Repair swaps 2 blob homes' unit errors for a
`private-area` error (the strip planner's variant): fewer errors, but not better.

### The repair loop

`generate(spec, { repair: true })` in `index.js`, with the validator as the fitness function:

1. Every home with an error on its own unit is planned again with other options (arms swapped; a leaner programme;
   no suite; living room mid-plot instead of in the corner; another household) and the first variant with no unit
   error is kept. Each try costs one `validateUnit`.
2. If floor-level errors remain, the zoning is tried again (tighter or looser stair spacing, other depths, a wider
   corridor), but never at the price of more than 15% of the homes.

### The honest corridor score (third review)

The second review counted a hall as corridor only if it was under 2.2 m wide. Designers widened halls to 2.25 to
2.35 m and called them galleries. The prow's "Long gallery" was 52.6 m², 23 m long, with six doors, and the old
score counted none of it (`tests/out/archetype-prow-long-gallery-U.png`). The test now looks at shape and use, not
at name or width (`circulation()` in `archetypes/engine.js`):

- **A space** is the pieces of one room id that are open to each other. Two landings with the same name, apart, are
  two spaces.
- **It is circulation** when all of these hold:
  - it is elongated: length over width above 2.4, or under 1.6 m wide and over 2.4 m long;
  - it has no window of its own;
  - it holds at most one piece of dwelling furniture (sofa, armchair, chair, table, desk, bed, island; bookshelves
    and benches do not count);
  - it gives access to at least three other rooms, or two if nothing in it is furniture.
- **Open to a living room** (an `open` side, or an opening of 1.2 m or more, to a living, dining, kitchen, nook,
  playroom, studio or winter garden): the open length × its width counts as that room. Only the rest is corridor.
  In an open-plan zone, a circulation space adds only that part to the open-plan share.
- **A run** is the longest stretch along the space that is not open to a living room. Over 9 m it costs up to
  10 points (all 10 at 15 m). Over 12 m the home is "awkward".
- **Doors off halls** counts doors with a hall or a circulation space on one side.
- **Room sizes** outside sane ranges cost up to 14 points: bedroom 12 to 45 m², bathroom 4 to 16, WC 2 to 7,
  dressing room up to 15, stores and pantry up to 12. This is so the chooser stops trading silly room sizes for
  fewer hall doors. It changes the score only, not the class.

The three classes are as in `classifyHomes` (`index.js`). **Broken** means any validator error on the home. **Awkward
but valid** means one of: corridor over 12%, a run over 12 m, more than 12 doors off halls, open-plan under 22% or
over 55%, a view under 11 m, one-sided light, the bedroom close to the front door, no kitchen-table link, too few
bedrooms, livability under 70, and the practical tests (blocked rooms, triangle, storage under 8%, a loggia over
64 m², a roof garden not counted). **Would live there** means none of these.

**Old and new score on the same plans** (the designers' plans, chosen by the old score):

| Same 1,372 plans | Old score | Honest score |
|---|---|---|
| Would live there | **86.8%** | **57.5%** |
| Livability, mean | 91.4 | 78.7 |
| Corridor share, mean | 3.3% | 8.0% |
| Homes with corridor over 12% | | 15.0% |
| Homes with a run over 9 m / over 12 m | | 61.8% / 30.5% |

**After the fixes** (prow, enfilade, courtyard and through home redesigned, chooser on the honest score):

| Current engine, 1,372 plans | Old score | Honest score |
|---|---|---|
| Would live there | 83.7% | **73.6%** |
| Livability mean / median / 10th percentile | 92.2 | 84.3 / 87 / 66 |
| Corridor share, mean | 3.0% | 4.6% (over 12%: 3.6% of homes) |
| Runs over 9 m / over 12 m | | 40.6% / 12.8% |
| Doors off halls, mean | 7.0 | 7.1 |
| Open-plan share | | 37% (75% of homes in the 30 to 45% band) |
| Storage share, mean | | 12.1% (6.9% of homes under 8%) |
| Strip-plan fallback | | 8.2% |
| Small room to retreat to / kitchen, table and loggia together | | 69% / 99% |
| Distinct designs per home on a floor / floors all one design | | 0.66 / 9.9% |

Why homes are still awkward (a home can have several reasons): livability under 70 (13.5% of all homes); a corridor
run over 12 m (13.1%); storage under 8% (6.9%); fewer bedrooms than the household needs (3.8%); corridor over 12%
(3.6%); no kitchen triangle (2.2%).

Per design, current engine (honest / old score):

| Design | Homes | Share | Would live there | Livability | Corridor | Mean run | Storage |
|---|---|---|---|---|---|---|---|
| The prow | 381 | 27.8% | 88% / 86% | 93 / 97 | 1.5% / 0.1% | 3.4 m | 13.6% |
| The through home | 133 | 9.7% | 54% / 85% | 79 / 96 | 6.5% / 0.2% | 8.3 m | 11.7% |
| The corner great room | 123 | 9.0% | 73% / 94% | 79 / 88 | 5.7% / 5.7% | 10.6 m | 12.0% |
| Strip plan (fallback) | 112 | 8.2% | 2% / 30% | 59 / 75 | 11.6% / 9.5% | 23.1 m | 9.5% |
| The bay window home | 95 | 6.9% | 83% / 96% | 81 / 93 | 3.7% / 4.2% | 9.3 m | 15.0% |
| The wing tip | 94 | 6.9% | 100% / 100% | 93 / 94 | 5.0% / 4.0% | 8.7 m | 9.4% |
| The two-wing home | 74 | 5.4% | 81% / 95% | 82 / 87 | 5.3% / 5.6% | 7.2 m | 14.2% |
| The loft | 62 | 4.5% | 89% / 89% | 89 / 95 | 2.2% / 2.6% | 3.1 m | 11.3% |
| The great room | 57 | 4.2% | 65% / 74% | 87 / 94 | 2.9% / 2.5% | 7.2 m | 10.0% |
| The courtyard home | 51 | 3.7% | 98% / 100% | 89 / 93 | 7.1% / 0.6% | 8.5 m | 10.7% |
| The headland | 39 | 2.8% | 64% / 85% | 82 / 87 | 7.8% / 8.8% | 12.1 m | 9.7% |
| The enfilade | 38 | 2.8% | 89% / 74% | 89 / 91 | 4.4% / 0% | 3.9 m | 11.4% |
| The studio home | 35 | 2.6% | 63% / 74% | 87 / 97 | 4.1% / 3.7% | 10.3 m | 10.2% |
| The short loop | 33 | 2.4% | 76% / 76% | 81 / 89 | 4.3% / 4.3% | 10.0 m | 9.2% |
| The family split | 23 | 1.7% | 39% / 91% | 85 / 95 | 4.4% / 4.3% | 11.9 m | 11.8% |
| The fan home | 22 | 1.6% | 91% / 100% | 74 / 91 | 4.1% / 4.1% | 9.5 m | 17.8% |

The terrace home now plans only on the stepped tiers, where it has a roof garden. Before, it won 259 ordinary corner
homes and displaced the prow; 0 now.

By shape (16 buildings each), current engine, honest score (old score on the same plans in brackets):

| Shape | Clean before / after | Homes a floor | Would live there | Corridor | Mean run | Fallback |
|---|---|---|---|---|---|---|
| square (the city plate) | 16 / 16 | 4 | 100% (100%) | 3.7% | 8.1 m | 0% |
| cityRect | 8 / 8 | 4 | 100% (100%) | 4.3% | 8.9 m | 0% |
| cityWing | 16 / 16 | 3 | 100% (100%) | 2.3% | 3.8 m | 0% |
| thin slab (gallery) | 11 / 14 | 1 | 100% (100%) | 3.1% | 5.9 m | 0% |
| U | 16 / 16 | 6.5 | 96% (100%) | 4.0% | 6.2 m | 0% |
| Y | 16 / 16 | 2.5 | 95% (95%) | 4.2% | 7.4 m | 0% |
| wedge | 16 / 16 | 5.5 | 94% (94%) | 2.6% | 5.0 m | 0% |
| slab | 16 / 16 | 3 | 92% (98%) | 5.3% | 8.0 m | 0% |
| trapezoid | 16 / 16 | 4.5 | 85% (74%) | 3.3% | 5.5 m | 0% |
| T | 8 / 16 | 3.5 | 84% (93%) | 5.8% | 9.1 m | 4% |
| L | 16 / 16 | 3 | 83% (83%) | 4.6% | 8.2 m | 17% |
| octagon | 8 / 16 | 3.5 | 82% (96%) | 3.5% | 9.7 m | 0% |
| trefoil | 7 / 16 | 2.1 | 76% (79%) | 4.1% | 9.5 m | 24% |
| crescent | 12 / 16 | 5 | 68% (73%) | 6.1% | 11.0 m | 20% |
| fan | 16 / 16 | 4.5 | 63% (72%) | 6.4% | 11.4 m | 22% |
| terrace (stepped) | 16 / 16 | 3.5 | 63% (63%) | 2.4% | 5.7 m | 0% |
| hexagon | 16 / 16 | 3 | 63% (94%) | 5.1% | 12.3 m | 17% |
| honeycomb | 15 / 16 | 5.4 | 60% (93%) | 4.6% | 6.9 m | 3% |
| round (16 sides) | 16 / 16 | 3.5 | 50% (46%) | 3.4% | 7.3 m | 0% |
| cityRound (24 sides) | 16 / 16 | 3.5 | 46% (55%) | 3.7% | 8.3 m | 0% |
| ring (court gallery) | 16 / 16 | 7 | 38% (88%) | 6.7% | 9.0 m | 16% |
| blob | 7 / 14 | 4.3 | 32% (47%) | 8.2% | 14.4 m | 49% |

What remains weak: **the ring** (its court-side plots are galleries and now all get the through home, whose
service rooms come out oversized in a 15 m deep band; its corners have two arms of 8 to 9 m that nothing fits),
**the blob** (half its homes still fall back to the strip planner: corners whose two arms are both long, and end
plots), **drums** (round, cityRound: the fan and loft homes score under 70 on short curved plots), and the
**hexagon** and **honeycomb** (blunt-corner homes whose bedroom wing runs past 12 m).

### Timings

Planning a whole building (all floors, homes, furniture, both schema forms): **median 314 ms, 95th percentile 0.70 s**
in the final run (the second review measured 342 ms and 0.76 s on the same matrix). `validateBuilding`: median 0.49 s,
95th percentile 1.2 s. Repair: 95th percentile 1.6 s, worst 12.9 s.

With the phase H6 shared floors (2026-12-05) the harness measures planning at median 307 ms, 95th percentile 654 ms;
validation median 497 ms, 95th percentile 1.08 s; repair 95th percentile 1.7 s, worst 11.8 s. **The map's "Look
inside"** (`planCity`: generate, validate, repair if needed), on 30 map buildings of 8 to 81 storeys and every form, in
Node on this two-core machine after the worker's warm-up plan: **median 1.00 s, 95th percentile 1.55 s, worst 1.57 s**
(1.63 s and 1.79 s on a busier run), none failed (the same 30 before this pass, with `open-basis` tolerated: median 0.94 s, 95th percentile 1.15 s). The
test suite's six records run 0.56 to 1.0 s each. The cost of the pass is validation: every shared floor is now a
floor type of its own (up to 19 in a 64-storey tower, against 7 before), and the walk test runs once per floor type.
Two things kept it under the 2.5 s budget: the club-floor count is estimated from two tries and scanned upward from
the estimate (two or three builds instead of four to six), and a venue gets at most 16 pieces of a kind of furniture. So: **planning is fast enough to do on a click;
validating is not something to do for every building in the city.**

## 4. What fails

- **Footprints too thin or too small**: under about 15 m across nothing fits (clear failure with a reason). Round
  plates under about 27 m radius cannot hold two stairs a third of a diagonal apart round a central core, and their
  edges are too short for core slots: the map's smaller drums would fail (of 30 made-up records in the map's format, not real map output, 8 failed: 7 drums
  of 22 to 26 m radius, and one 52 × 27 m slab of 36 floors whose lifts would not fit).
- **Wings whose length does not suit**: a wing end plus less than a home's length of straight wall leaves 150 to
  500 m² of band that becomes shared rooms or sky gardens. T, Y and trefoil plans keep only 29 to 40% of the plate in
  homes. This is a footprint problem (section 7), not a bug.
- **Acute corners**: a corner sharper than about 60° makes a corner zone tens of metres long; the generator copes
  (the wedge plans cleanly) but the service strip there is deep and dark.
- **Stepped tiers** only when the cores are in the centre; otherwise the tiers are ignored (reported in `meta`).
- **More than 8 front doors on one landing** is not handled (it did not occur: the most was 8).
- **Large open rooms**: a few deep rooms keep one door (`common-path`), and rooms that cannot have two exits a third of
  their diagonal apart are posted for 49 people (`occupancy: 49`), which is a declared cap, not a design.
- **No curves**: arcs are polylines.
- **Blunt corners**: the bay-window home now takes an octagon's twice-bent end and, flattened, a blob's single blunt
  corner (95 homes). Blob corners whose two arms are both long, and blob end plots, still fall back to the strip
  planner (49% of blob homes).
- **Stepped tiers** plan with the terrace home (roof garden, glass doors to it) where it fits; other tier plots get
  the strip planner with its deck. **Gallery plots** go to the through home first. On the ring that means every
  court-side home is the same design, and in a deep band its service rooms are oversized.
- **Long bedroom wings**: by the honest test, 12.8% of homes still have a corridor run over 12 m. The worst are the
  great corner, headland, family split and studio home, each with a bedroom hall of 10 to 12 m on average. They want
  the prow's treatment: a lit room part way along.

## 5. Looked at, round by round

Screenshots in `tests/out/plangen-*.png` (made by `node tests/plangen.shot.mjs`; 17 shapes, every kind of floor, the
cutaway, a home, the walk-through, the outline editor).

1. First render of the square plate: plan structure right at once; sofas and dining tables missing (door clearances
   were discs as wide as the opening), no fridge, 22 m² ensuite with no dressing room. Fixed: clearance along the door
   line; fridge first in the kitchen run; a walk-through dressing room.
2. L, crescent, round: rooms with no wall on the hall (a kite touches the hall only at its inside corner), so no
   door. Fixed: a corner room runs on past the corner; service rooms with no door wall fold into a neighbour; the
   corner pocket became the cloakroom with the entry in the next bay.
3. Cutaway: strokes in metres not pixels, and the upper floors hid the lifted one. Fixed: non-scaling strokes, the
   upper stack floats a plate's depth above.
4. The page and the walk-through: dollhouse framing, dark ceilings (lighting), sticky bar over the plan; whole-building
   explorer with a floor rail and scrubber after the lead's direction.
5. Crescent and comparison sheet: bathrooms squeezed to 1.4 m (now take width from the store beside them); halls at 14
   to 17% of the home (narrowed to 1.5 m); child's beds across narrow rooms (now lengthwise).

6. After the second review ("looks like an office building"): strip-plan homes replaced by archetypes. First
   renders showed kitchens at the back of an open room with no furniture (the rules assumed window-side strips; new
   rules read which sides of a room are open, glazed or solid), a 35 m² empty "garden hall" in the courtyard home
   (became the dining room, glazed onto the court), a 15 m² kitchen in the corner pocket (moved to the window arm;
   the pocket became the pantry), and a livability measure that called the strip plan's corridor "open-plan" because
   it had no wall to the living room (narrow halls now count as corridor unless open along their long side).
7. Harness by design: corner homes were flagged for corridor and bedroom count; flex rooms (a study becomes a child's
   room when a bay is dropped), one store for two children's bays, openings no longer counted as doors.

8. Third review (the lead: "the livability score is being gamed"). The prow's arm was a 23 m, 52 m² "Long gallery"
   that the old 2.2 m cut-off did not count. Now the hall stops at a reading corner by the loggia; the children's
   rooms open off a short landing that gives on to a playroom with a window; a second landing; then the parents' sitting
   nook, with the main bedroom through it (`archetype-prow-stub-U-family6-m.svg`). The enfilade's library gallery is
   open along the day rooms, and the bedrooms have their own short hall. The courtyard and through homes open their
   halls along the room they run behind. Worst homes seen after the fixes, rendered as
   `tests/out/plangen-worst-*.png`: a strip-plan family home on the blob (32 m corridor, a 66 m² bedroom); a headland
   on a blob end (63 m² bedroom, 33 m² store, a 14 m book gallery); a through home on the ring court (14 m² WC, 21 m²
   pantry, 13 m run); a corner great room on a honeycomb (28 m² bathroom, only 25% open-plan); the fan home on a blob
   (a 38 m² bathroom and a 27 m² pantry in the deep point of the fan).

Before and after the archetypes, same plots, households and seed: `plangen-compare-old-new-homes.png`,
`plangen-compare-old-new-floor-square.png`. Every archetype on one sheet: `plangen-archetypes.png`.

Best: `plangen-explore-home.png` and `plangen-gallery-square.png` (the city plate: four corner homes round an
atrium core, no errors, all four "would live there"), `plangen-gallery-ring.png`, `plangen-floor-crescent.png`,
`plangen-home-and-walk.png`. Worst: `plangen-drawn-irregular.png` (a nine-sided hand-drawn outline: three homes
in 3,360 m², a 730 m² gallery, 400 m² sky gardens, and homes drawn by the strip planner because gallery plots there fit no archetype), `plangen-floor-Y.png` and
`plangen-floor-T.png` (wings that do not divide), `plangen-floor-round.png` (a 390 m² landing round the core).

## 6. Against a hand-designed home

`tests/out/plangen-compare-hand-designed.png` puts the Garden house's unit A and the young people's loft beside two
generated homes, same renderer, same scale. The list below was written about the strip planner; a note after it says
what the archetypes changed. Where the generated ones fell short:

- **One window wall.** The hand-designed home is 14.4 m deep with rooms on both long sides (garden front and court
  gallery), so the workshop, kitchen and winter garden have daylight and the hall is lit across. The generated home
  puts every habitable room on one facade: a straight plot is 44 m long and 12.3 m deep, its hall is 40 m of
  windowless corridor, and every bathroom, store and the entry are artificially lit.
- **Room shape.** Window rooms are 3.05 to 4.5 m wide and 7.5 m deep: legal (2.5:1) but deep; hand-designed rooms
  are closer to square.
- **No ideas.** The hand-designed home has a loggia facing a winter garden across the hall, a studio with its own
  door to the gallery, a wet room in sight of the pillow, a porch where neighbours stop. The generator has one
  parti. Its variety is in the outline, the household and the seed, not in the idea of the home.
- **Service strip by formula**: stores, linen, cellar store, drying room in a row; storage swings from under 8% to
  over 18%.
- **Furniture is sparse and generic** in big rooms (a 74 m² living room with one sofa group), captions are from a
  list, there are no routes, sightlines or stories.
- **Kitchens** are a single run and an island; the hand-designed ones are fitted to their users.

**What the archetypes changed.** "No ideas" is the one they answer: sixteen partis instead of one, each with an idea
a resident would name, and a floor is a mix of them. The 40 m corridor is gone from most homes (by the honest test,
corridor 4.6% of the home on average; the strip planner's is 11.6%). Still true: one window wall on a straight plot, so kitchens at the back of a great room
and every bathroom are away from the glass; rooms cut from a band are rectangles and kites, never the shaped rooms a
designer draws; furniture is by rule per room type; an archetype is fitted, not composed for its site, so it does
not know where the sun or the view is.

What it does as well: area to the rule, light from two sides in corner homes, the intimacy gradient, a real entry,
two ways out, the suite, beds and tables that can be used, and it does it for a trapezoid or a crescent.

## 7. Integration plan (not implemented)

### The centre: a whole-building explorer

`plangen.html` is now that explorer in prototype: pick a building, see the stack as a cutaway, scrub or click
through every level (ground with entrances and open rooms, club floors, home floors, roof), each laid out with homes,
shared rooms, cores and corridors; click a home for its furnished plan; jump in. The map should open the same view
for a real building.

### The data contract (what the map passes)

```js
{
  id: '31.7.4',                 // the map's stable building id (chunk.block.slot): the cache key and the seed
  footprint: {                  // metres, in a local frame with the building's centre at the origin, y south
    outer: [[x, y], ...],       // one simple polygon, any orientation
    holes: [[[x, y], ...]],     // courts, optional
    tiers: [{ deck: 7.2 }, { deck: 3.6 }, { deck: 0 }],   // optional setbacks, bottom tier first
  },
  floors: 14,                   // storeys above ground, ground included
  type: 'terraced' | 'podium' | 'court' | 'round' | ...,   // the map's building type (form); advisory
  mix: 'families' | 'singles' | 'elders' | 'mixed',        // or households: ['family4', 'couple', ...] per plot
  seed: 0x9e3779b9,             // optional; default hash('city', id)
  north: 0,                     // degrees clockwise from up on the map, if the frame is turned
}
```

`generateForCity(rec)` in `index.js` already takes the map's present record (`form, hu, hv, angle, wing, floors`) and
builds this from it; when footprints come from the honeycomb blocks, the map passes the polygon itself. Returned:
`{ ok, building (toolkit schema), compact(), meta: { homesPerFloor, households, tiers, D, config, turn, issues },
validation?, classes? }` or `{ ok: false, reason }`.

### Staged path

- **(a) "Look inside" on the building card.** The card gets a link `plangen.html#id=...` (or an overlay) and the page
  reads the building's record from the map's chunk cache (or the URL carries the contract). `app.js` needs an `id`
  route and the map needs `buildingInfo()` to return the outline polygon it draws. Small: a day.
- **(b) Always the same.** The plan is a pure function of the contract and the seed is the hash of the id, so
  nothing needs storing; cache for speed only. In memory: an LRU of compact records keyed by id (6 to 16 KB each; 500
  buildings is 5 MB) and of the last few full results (110 to 350 KB each). Across sessions: IndexedDB keyed by
  `id + generator version`. Bump the version when the generator changes, since plans will change with it.
- **(c) Cutaway at the highest map zooms.** At street zoom, ask the worker for the compact record of each building
  in view (plan only, no validation: about 0.1 to 0.3 s each, queued nearest first), and draw the top dwelling floor's
  room polygons into the building's roof outline on the map canvas when the roof is "lifted" (hover or a toggle):
  a few hundred polygons a building. The SVG cutaway in the explorer costs 70 to 200 ms and is made on demand.
- **(d) Interiors lazily, floor by floor.** Today one call plans every floor type. Split it: `zone(contract)` (the
  expensive 40 to 230 ms, shared by all floors) then `floorPlan(zone, level)` (homes 5 to 15 ms each, a shared floor
  10 to 30 ms) and `furnish(home)` on demand. The explorer asks for the level under the scrubber and its neighbours.
  This is also the route to "the full building": different households, re-fits and furniture on every level rather
  than one typical floor repeated, seeded by `hash(id, level, plot)`.

Validation stays out of the map's path (0.5 to 3 s a building). Run it in the explorer, in the harness, and in a
nightly sweep over a sample of real city footprints; ship a repaired-options table per shape class if needed.

### What the map's footprints must do to be plan-friendly

- **Width**: 24 to 33 m wherever homes face both ways (2 × 11.7 to 15.3 m + a 1.8 m corridor), or 15 to 19 m for a
  gallery plan. Today's 48.2 m square plate is right for a central core: four corner homes a floor.
- **Round plates**: radius at least 27.5 m (the 2,322.6 m² plate is 27.2 m: marginal; at 30 m four homes fit).
- **Wing lengths**: about `D + n × 36 m + 8 m` for n homes a side beyond the end pair; a wing of 42 m wastes a third.
- **Corners**: at least 30 m between corners; avoid corners under 60°; chamfer acute tips.
- **Edges**: straight runs of at least 8 m between bends, or bends under 35° (a curve as a polyline of 7 to 11 m chords
  works).
- **Courts**: at least 20 m across, with the ring 15 to 19 m deep.
- **Area**: at least about 1,500 m², or two homes and two stairs do not fit.

The honeycomb street blocks suit this: a six-sided ring 17.4 m deep round a court plans at 5.5 homes a floor with 57%
of the plate in homes (`honeycomb` in the harness).

### Hand-designed and generated buildings together

The reference buildings stay the standard and the showcase: a building type in `CONFIG.buildings.types` may carry
`plans: 'homes.html#family'` and the explorer opens the hand-designed building for it. Everything else is generated.
Both are toolkit buildings, so the same renderer, validator, cutaway and walk-through serve both. The massing
study's forms (crescent, trefoil, fan) can be seeded into the generator as footprints now; designed versions replace
them one by one.

### From prototype to production, and the risks

1. Split planning per floor and per home (stage d above); move it behind the worker with a queue. *Risk: low.*
2. A second home parti for deep and gallery plans: habitable rooms on the gallery side sharing daylight through an
   open plan (as the Garden house does), winter gardens, a wider shallower plot. This is where most of the 43%
   "awkward" would go. *Risk: medium; it is design work, not code.*
3. Two-corner plots: let the plot boundary sit on a corner's mitre, or give wing ends their own plan. *Medium.*
4. Cores at re-entrant corners, scissor stairs for small round plates, more than 8 doors a landing. *Medium.*
5. Sub-divided bays for small residents' rooms; changing rooms and WCs by the linked ratios; furniture for odd shared
   rooms. *Low to medium.*
6. Per-level variety and richer furnishing; routes and captions with some life. *Open-ended.*
7. **The toolkit moves.** During this work the validator gained programme, tier and symbol rules that turned passing
   plans into failing ones twice in an afternoon. The generator should pin a toolkit version or be part of its test
   suite. *Risk: high if ignored.*
8. Honesty at city scale: generated buildings come out at about 850 m² enclosed gross per household against the 731 m²
   the sim assumes (6,500 sq ft × 1.21), and hold 2.5 to 7 homes a floor depending on shape. The sim's household
   counts per building should come from the generator's `meta.households`, or the footprints should be tuned until
   the two agree.

## 8. Toolkit gaps found (not changed)

- `stair-separation` measures against the axis-aligned bounding box of the plate, so the same plate turned 17° needs
  stairs 25% further apart. plangen plans every footprint turned to its own axes and carries the turn in `north`.
- `room-proportion` and `outdoor-depth` also use axis-aligned boxes: lenient for turned rooms.
- A plate cannot have a hole; a court must be drawn as two polygons (the seam shows faintly).
- `against()`, `kitchenRun()`, `put()` and `gridFill()` assume rooms square to the sheet. Furniture does accept a
  transform (`T`), which is what plangen uses; it is not documented outside `frame()`.
- `win(room, edgeIndex)` on a multi-part space matches that edge index on every part; `at` disambiguates.
- Doors are found on walls shared to 10⁻⁶ m, so generated geometry must not be rounded.
- `landing-daylight` does not count a landing lit by an atrium unless a `win()` is declared onto it.
- `renderUnit` draws a home in sheet axes: a home on a diagonal facade is drawn tilted (an option to turn the unit to
  its window wall would help).
- No cheap validation: `validateBuilding` is 0.5 to 3 s (0.1 m walk grids for every home). A fast mode, or a way to
  ask for chosen rules, would let the repair loop run in the browser.
- One unit type per home makes the schedule long; a "generated" flag to group them would help.
- Lounges and cafes are loaded at 1.4 m² a person, so any shared room over 68 m² needs two exits a third of its
  diagonal apart: correct for assembly, heavy for a residents' sitting room.
- `access` is read by the validator but is not in SCHEMA.md's space options yet; a second room of one use in one
  building is pooled with the first only if its declared people match exactly.
- The residents' demand model asks for 15 to 30% of the 185.81 m² budget; the rest is only justifiable as open rooms.
  A generator can do the arithmetic, but who runs sixteen thousand m² of venues per city block is a programme
  question, not a geometry one.

## 9. Recommendation

Put it in, in this order: (1) the "Look inside" link from the building card to the explorer for rectangular plates
and blocks with a wing, which plan cleanly today; (2) the per-floor split and the worker queue, then the cutaway on the
map at street zoom from compact records; (3) fix the footprints the map draws to the rules in section 7 (drums of at
least 27.5 m, wing lengths), since that removes most failures at no cost to variety; (4) grow the archetype library
in parallel with the guide and the preview command. Next: give the long-winged corner designs (great corner,
headland, family split, studio home) the prow's lit room part way down the arm; a second gallery design so the ring's
court is not one design; a home for corners with two short arms (the ring's) and for blob ends. Judge every change by
the honest score, which reads shape and use, not names. Keep the
hand-designed buildings as what a home here is like, and label generated plans as generated.
