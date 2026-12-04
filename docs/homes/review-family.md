# Review H3: the Courtyard cluster (family)

Reviewed: `src/homes/buildings/family.js`, `docs/homes/family.md`, every floor and unit drawing (desktop, two mobile), the standalone SVGs, and the furniture rectangles dumped from the data. Validator: 0 errors, 1 warning. Screenshot checks all pass. Coordinates below are in the unit frame (31.2 x 14.4 m, front door at x = 0) or the building frame, as in the data.

## Verdict

**Pass with required changes.** The parti (a car-free court, through homes with a loud half and a quiet half, loud parks stacked over ground-floor venues) is worth keeping. But the validator-clean result hides fourteen real faults: a single-ended 31 m home whose only way out is through its kitchen, climbing walls and a ball court on main-bedroom party walls, no shared toilet anywhere in the building, a "kitchen sees the play" claim that the geometry contradicts, a grandparent suite that cannot be walked across, and a commons total that is 43% landing. None needs a new parti; all need drawing.

## Scorecard (0 = fails, 1 = weak, 2 = sound, 3 = exemplary)

| Principle | A | B | C | D | Building | Reason |
|---|---|---|---|---|---|---|
| Area rule | 3 | 3 | 3 | 3 | 1 | Units exact. Commons hit 186.9 m² only because 36 landing rooms supply 4,355 m² (43%); without them 106 m² per household. |
| Daylight and air | 2 | 2 | 2 | 2 | 2 | Through plan, cross-ventilated, 91% within 6 m. Gallery (13.2 x 2.4) and entry have no window; the family room's second aspect is through a roofed loggia 6 m deep; court floor is in shade most of the year (see R9). |
| Intimacy gradient | 3 | 2 | 3 | 3 | n/a | Entry, loud half, one door, quiet half. B: the suite's lobby gives a second way in that bypasses it (intended). |
| Threshold | 2 | 1 | 2 | 2 | 2 | Entry with bench and mud room is right. B loses store and study and parks the pram in a 2.4 m entry. Landings are daylit but nobody overlooks them (no sidelight from any home). |
| Outdoor room | 2 | 2 | 2 | 1 | n/a | 5.2 x 6.0 m, table and sand fit. It is a loggia under nine others, not open sky. D's faces the street, not the court. |
| Prospect and refuge | 3 | 3 | 2 | 2 | n/a | 62 m view; the hide is the best idea in the plan. C loses the play room; D's kitchen has no court view. |
| Rooms that work | 2 | 1 | 2 | 2 | n/a | Good proportions. Kitchen aisle 1.92 m (too wide); family store doorway blocked by its own pram; laundry 25 to 30 m from every bedroom; B's suite is impassable (R5). |
| Children | 2 | 2 | 1 | 1 | 2 | Rooms of their own, loud and hiding places, no vehicle on the route. But the sandpit and play room cannot be seen from the sink (R4); sky parks are overlooked by no home; six-year-old's route depends on lifts and unwatched lobbies. |
| Older residents | n/a | 0 | n/a | n/a | 2 | B's suite: 0.8 and 0.85 m doors, stepped shower, no turning circle, bed reachable from one side. The four ground guest suites are properly step-free. |
| Commons that get used | n/a | n/a | n/a | n/a | 1 | Ground floor is convincing and hosted. Landings serve two households each and repeat four themes nine times. "Neighbourhoods of 18" have no physical existence: the four corners are not joined above ground. |
| Privacy and sound | 2 | 0 | 2 | 0 | 1 | No bedroom on a lift. But B (east) and D (south-east) have the main bedroom on the party wall of the ball court and the climbing wall; the big room is under a home; guest suite 1 shares a wall with the feast hall piano. |
| Safety and code sanity | 1 | 1 | 1 | 1 | 1 | Both stairs open off one lobby; about 34 m from the main bedroom to the front door through the kitchen zone; parks have one exit; roof play 2 m from a 40 m edge; quiet-wing walls are off the 5.2 m grid. |
| Biophilia | 2 | 2 | 2 | 2 | 2 | Real ground in the court, allotments, PV, tanks. Trees under a slab on 1.2 m of mounded soil over bedrooms need a section to be believed. |
| Imaginable detail | 3 | 2 | 1 | 1 | 2 | A is fully inhabited. C and D have no route and are A with labels changed. Dwelling floors read as blank rings at page size. |

## Required changes (in order of importance)

**R1. Give every home a second way out, and the parks a second exit.** Each home has one door, at one corner. From the far corner of the main bedroom (31, 14) to the front door is about 34 m (6.5 to the bedroom door, 12 along the gallery, 15.6 across family room, big table and entry), all of it through the open kitchen zone, then 9.7 m to a stair. The validator measures only the last 9.7 m. Both stairs of a corner open off the same 2 m lobby strip, and that lobby is open to a landing furnished with bookshelves, toy boxes and a workbench. Each park hall is 31.2 m long with one 2.4 m door at one end for a building with 129 children. Fix: a small escape stair at the middle of each wing (x = 45.6 on the north and south wings, y = 45.6 on east and west), on the street side of the party line, entered from the end of each gallery where "Linen and cases" (28.8 to 31.2, 6.0 to 8.4) now is, and from the far end of each park. Put a glazed fire screen and doors between each landing room and its lift lobby.

**R2. Take the loud parks off bedroom walls.** The validator misses this because `park` is not a venue type. Ball court (east wing, y 14.4 to 45.6, levels 1 to 3) ends on the party wall of B east, whose far end is the main bedroom and the younger child's room. The climbing hall's note reads "Climbing wall on the neighbour's side": the neighbour is D south-east and the wall is its main bedroom and studio, 9 m of bolt-on holds across three storeys of bedrooms. The same end-to-end geometry puts a main bedroom against all six parks (18 homes). Vertically, the hill (1.8 m mound, trampoline) and den wood on level 4 sit on homes at level 3, and the level 4 A-east home sits on the ball court's ceiling, which the nets reach. Fix: the mid-wing stair of R1 becomes the buffer (stair, park store and toilets in a 3 to 4 m band between park end and home end); climbing wall moves to that band or to the landing end; show a 0.6 m acoustic and drainage build-up under each park in the section; netting stops below a suspended ceiling.

**R3. Toilets.** There is not one shared WC in the building. Nursery (300 m², 0 WCs, no nappy change, no sleep room: five cots stand in the open room), two school rooms, feast hall for 72, big room, libraries, café, court, six parks: a child in the court or on the hill goes home by lift. BB103 expects [about one pupil toilet per 20 pupils, more for ages two to four, plus accessible toilets](https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf). Fix: a toilet and changing block opening off the court next to each gate (four); child WCs, nappy change and a sleep room inside the nursery; WCs between the school rooms; a block between feast hall and guest suite 1 (which also takes the piano off the guest's bedroom wall); one WC with nappy shelf in each park's buffer band.

**R4. Make "play visible from the kitchen" true, and stop claiming the sky parks are supervised from kitchens.** Inside the home: the sink is at x 6.6 to 7.5 on the north counter; the only glass from kitchen to outdoor room is the door at y 2.4 to 4.8 on x = 10.4. The sandpit (10.7 to 12.4, 0.45 to 2.15) sits entirely behind the solid part of that wall. The play room's glass (x = 15.6, y 2.2 to 4.2) is missed by any sightline from the counter: from the route's own kettle stop (8.2, 1.6) the line through the door jamb lands at y 4.3. Only someone standing at the south side of the island sees either. The caption "Sink window on the play" and route stop 3 are false as drawn. Fix: glaze the whole kitchen/outdoor-room wall, move the sandpit into the cone (y 2.6 to 4.6) and the table north, widen the play-room glass to the full wall. In D (south wing) the kitchen, outdoor room, play room and child's room all face the street; the rationale's "court from every kitchen or family room" should say family room, and D deserves its own plan (R12). The parks: a parent 62 m across the court and up to 30 m above or below can tell that children are there, not which child or whether one is hurt, and cannot call. Gehl's working distance for seeing people at all is [about 100 m](https://www.planetizen.com/node/125446); recognising a face needs far less (his 20 to 25 m figure is from memory, not checked). That is ambient presence, fine for over-eights and fiction for under-fives. No home has a window into any park; at park level the landing sees in through one door, and the hedge line at 8.6 m screens everything beyond the toddler corner. Fix: (a) say plainly that the parks are free-range places for sixes and over, with a keeper whenever the water garden is open; (b) end the gallery of each adjoining home in a glazed lookout into the park hall (through the buffer band of R2), which also gives the windowless gallery a window; on the park floor that lookout is a back door into the park; (c) glaze the landing wall to the park on the park floor, not only on the two floors above.

**R5. Redraw the three-generation suite so a grandparent can use it.** As drawn (B, bay 1): the desk (2.4 to 3.6, 11.3 to 12.45) leaves 0.24 m to the bed corner and 0.23 m to the wardrobe front; the kitchenette, armchair and window cannot be reached from the door except through those gaps. Route stop "Tea from her own kettle" is plotted inside the counter. Bed has 0.25 m on its south side. Doors are 0.80, 0.85 and 0.95 m; the lobby (1.6 x 2.6) has three door swings; the shower is a stepped 0.9 tray. It is the smallest sleeping room in a 418 m² house (19.8 m² against 24 to 28.8 for each child). Fix: mark the suite's rooms for the accessible checks; one 0.9 m door from a merged lobby; level shower and 1.5 m circle in a 2.4 m deep bathroom; bed clear both sides; lose the desk; take 1.2 m from the family entry side or the big table to reach about 36 m². Give B back a pram and scooter store (currently none).

**R6. The landings: stop padding, give the rooms a job.** 36 rooms x 121 m² = 4,355 m², 43% of commons, each for two households that already have 418 m² each with a play room, quiet room and study. The four themes repeat nine times. A third of each landing is the walking route to two doors. Fix: keep a 30 to 40 m² daylit threshold at each pair of doors and enclose the rest as a room with a door and a named use for the whole stair (13 or 14 households): per corner over nine floors, for example, a music practice room, a teen den (the Loft's 69 m² is the only indoor teen space for about 43 twelve-to-seventeens), a homework room, a soft-play room, a sewing and mending room, a sleepover bunk room, a small gym, a parents' co-working room by the level nearest the nursery, a baby clinic and weighing room. That is the same area, honestly commons, and it removes fire load from the escape route. If the count is then thought too high, the better use of 1,500 to 2,000 m² is a learner pool with changing (the building has 129 children and 20 cm of paddling water) and a ball hall of honest size (R7).

**R7. The ball court is not five-a-side.** It is 18 x 11 m. The FA's 5v5 pitch for under-sevens and eights is [36.57 x 27.43 m](https://www.sportsequip.co.uk/fa-recommended-football-pitch-sizes). The hall is 31.2 x 14.4. Fix: call it a kickabout cage (three-a-side), drop the under-fives corner from this one park to get 26 x 12, or move ball games to the big room slot and make this park something else. Quantity is not the problem: court plus parks give 51 m² per child against the London Plan's 10, and Fields in Trust's [0.25 ha of equipped play and 0.30 ha of other outdoor provision per 1,000 people](https://www.buckinghamshire.gov.uk/health-wellbeing-and-sports/parks-and-open-spaces/looking-after-our-parks-and-open-spaces/play-strategy-for-the-former-wycombe-district-area-2017-to-2022/appendix-3) comes to 615 + 738 m² for 246 residents. 54 households is a good number. Each sky park, at 449 m², is one equipped playground, not a park; the court is the park.

**R8. Close the court to toddlers leaving, and take bikes out of the gates.** The four gates are 3.6 m openings with no leaf at both ends: a two-year-old walks from the sandpit to the street. Each bike store (30 bikes, three cargo bikes) opens into the same 5.2 m passage as the lobby's double doors and the mud room. Fix: child-height latched gates at the court end; bike store doors on the street side. Say that the gates admit emergency vehicles: 3.6 m openings under a 4.5 m storey meet the usual [3.1 m gateway and 3.7 m clearance for a pump appliance](https://www.warwickshire.gov.uk/fire-safety-legislation/fire-safety-commercial-domestic-planning-applications/2) if the soffit is kept above 3.7 m; draw the wheels loop as the 3.7 m, 12.5 t fire path and mark drop bollards.

**R9. Sun in the court.** 40.1 m wings round a 62.4 m court: the south wing shades the whole court floor at noon whenever the sun is below 32.7 degrees. At 51.5 N that is early October to early March. At the equinox the noon shadow is 50 m, leaving a 12 m sunlit strip along the north edge; at midsummer it is 21 m, which still covers the feast terrace, the café tables, the stream and beach and most of the den wood (everything south of y = 55). In midwinter the north wing's court façade is in shade below 23 m, levels 1 to 5. (At 40 N: 34 m at the equinox, 12 m at midsummer, 9 m of façade shaded in winter.) Fix: state the latitude; put the beach, stream and café tables in the north half and the wood and the hill's north slope in the south; then either drop the south wing by three floors with its nine homes re-housed, or accept and say that the court is a shaded garden with a sunny north edge. Sun-facing parks (water garden, level 7 south) are well placed.

**R10. Roof guarding.** The Loft yard has a trampoline at y 86.6 to 89.6, 1.6 m from the south roof edge at 40 m, and loungers on the court-side strip. Meadow, allotments and four "lookouts" are open to all children. Fix: 1.8 m guarding or a 3 m planted set-back drawn on every roof edge children can reach; trampoline sunk and moved to the middle.

**R11. Ground-floor sound.** The big room (gym, dance, Saturday film) is under the level 1 home C west; the validator's one warning. Swap: big room (cut to 20.8 m) and music under the ball court on the east wing; tool library, toy library and swap shop under homes. Guest suite 1's bedroom shares a wall with the feast hall (fixed by the toilet block of R3).

**R12. Four homes, not one home relabelled.** B changes 28 m² (6.7%). C and D move no wall at all: C renames the play room and nursery as bedrooms, D renames a bedroom as a studio. All 54 homes are single-level, 31.2 m long, with one neighbour per floor. Levels 6 to 9 (24 homes, 44%) are above the fifth floor that the rationale's own Gehl citation gives as the limit of contact with the ground. Fix: (a) redraw D for the south wing with the family room and big table on the sunny street side opening to the outdoor room, and the kitchen able to see the court; (b) make at least one type a two-storey home, 15.6 x 14.4 m on two levels: bedrooms upstairs, 15 m instead of 34 m to the door, four front doors to a landing on alternate floors so a child has three neighbours, not one. This needs the toolkit (below). (c) give C and D a route each.

**R13. Lift-free route from the lower homes to the court, and an honest account of the neighbourhoods.** The corners are not joined above ground, so "neighbourhood one" (levels 1 to 3) is 18 households on four separate stairs; a level 2 north-west child reaches "their" ball court by lift, lobby, gate, court, gate, lobby, lift. The real unit is the stair: 13 or 14 households and the one or two parks on it (north-west and south-east have one each, at level 4, so "a park within three floors of every stair" is untrue for levels 8 and 9 there). On the way no window looks onto a landing, lobby, lift or stair. Fix: describe four houses, not three layers; add a level 1 ring walk on the court side, standing 3 m off the façades, joining the four landings, the ball court and the climbing hall, with two open stairs and a slide down to the court; put a glazed sidelight from each entry or study onto its landing; put windows in the stairs (both are on outside walls).

**R14. Structure.** "Cross walls at 5.2 m" holds for the loud half only. In the quiet wing the grid lines (20.8 and 26.0) fall in the middle of the older child's room, the spare room, the children's bath and the dressing room; walls are at 19.6, 20.4, 23.6, 24.0, 26.4, 26.8. A grid column also stands in the middle of the 3.6 m opening between the big table and the family room (10.4, 8.4). The toolkit draws columns only where grid meets wall, so none of this shows. The park halls span 14.4 m under six floors of homes. Fix: put the quiet-wing partitions on 20.8 and 26.0 so every cross wall can work as a storey-deep beam over the parks; move the opening off the column.

## Recommended changes

1. Kitchen: bring the island to y 2.0 (aisle 1.2 m, not 1.92); move the hob off the window; the fridge blocks the counter's west corner.
2. Laundry is at the front door, 25 to 30 m from every bed. Add a stacked washer-dryer in the children's bath or the linen store.
3. Night feeds: main bedroom to kitchen is 22 m each way. Draw the bedside cot in A's main bedroom (there is 2.1 m beside the bed), and a kettle and small fridge in the dressing room.
4. Quiet room: it backs onto the family room's TV wall and faces the play room's doorless 2.0 m opening across the gallery. Give the play room a door; put the TV on the west wall.
5. Family store (2.0 m wide): the pram is drawn in its own doorway and the aisle past the bikes is 0.69 m. Make it 2.6 m.
6. Bath and bed for two while dinner cooks only works with two adults: the tub is 17 m and a door from the hob. A deep tub in the mud room, or a glazed gallery door that holds open, would let one adult manage.
7. C: the "eldest's room, furthest from the grown-ups" is the nearest bedroom to the loud half and has a window onto the family's outdoor table. Recaption or swap with the fourth room.
8. Nursery: lobby the street door; "two teachers and a rota" for perhaps 30 under-fives is thin (EYFS ratios and the 3.5 / 2.5 / 2.3 m² per child figures are quoted from memory; the gov.uk file would not load). 300 m² is ample. The level 7 nest garden cannot be the nursery's daily garden (three lift trips each way); drop that caption.
9. School rooms: 150 m² for 20 is 2.5 times BB103's [55 to 62 m² for 30](https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf); the cohort arithmetic (about 43 children aged 6 to 11) fits two rooms. Add coats and a teachers' corner, and say where the 43 over-elevens go.
10. Plant: 75 m² for 37,400 m² of building is about a tenth of what it needs. Use part of the freed landing or bike area, or a basement.
11. Feast hall party for 20: works once R3 is done; add a coat and pram wall and move the fire pit away from the hall doors.
12. Captions to fix: "six steps to the pantry" is 10 m; "Nursery uses it till three"; "Sink window on the play"; "past forty kitchen windows" (the south wing's nine kitchens face the street).

## Robots (direction change, point 3)

Nothing here is sized as staff quarters, and the hosts named (nursery teachers, playworker, librarian, café keeper) are people doing it by choice, which the brief keeps. What should change:

- **Reception desks** in the tool library, toy library, swap shop and homework library (four) are staffed-counter thinking. Make three self-service with a robot shelver; keep the librarian's table.
- **Laundry and café (150 m²):** every home has a washer and dryer, and robots do the duvets. Halve the machine wall, add a robot folding and delivery hatch on the street side, give the space to the café.
- **Feast kitchen:** keep the six cooking places; add a 10 m² robot scullery with a dish-return hatch on the street side, so 72 covers are not washed by hand.
- **Recycling (37 m²):** robot sorting; collection stays on the street.
- **Robot depot:** the west wing's north end is already the service end (plant and recycling, street doors on the west façade). Put a 40 to 50 m² depot there with charging docks, parts and the parcel sort, opening only to the street.
- **Goods lift:** each corner has two passenger cars (eight for 54 homes; two are required). Make one car in each corner a through-car goods and robot lift with a second door straight onto the street at ground level; the lift shaft is already on the outside wall. Robots then never enter the lobby, the gate or the court at ground level.
- **Floor docks:** a 1.6 x 2.4 m dock niche beside each riser, off the lift lobby (not in the landing room), 36 in all, for the floor's cleaning robot.
- **Service routes:** ground level, the street perimeter only: every shared room runs through from court to street, so each gets a street-side service door (the big room, libraries and east-wing rooms lack one). Upper floors: lift lobby, then a marked 1.2 m strip along the lobby edge of the landing to the two front doors, clear of the toddler corner. Deliveries go through a hatch from the landing into the family store or mud room, which are on the landing wall, so no robot enters a home. Park gardening and cleaning at night, from the landing door.
- **Court:** no robot traffic by day. The wheels loop belongs to children.

## Things done well that must be kept

- The court: real ground, no vehicle, ringed by 54 families, with nursery and school opening straight onto it.
- Loud half, one door, quiet half; work by the front door; the mud room first on the left.
- The hide between two children's rooms.
- Loud parks on level 1 over the workshop, music room and feast hall.
- A ground floor of hosted rooms: swap shop run by twelve-year-olds, the parents' quiet room, laundry as café, mud rooms between gate and lift.
- Step-free guest suites with their own doors on the court.
- The Loft: heard, not seen.
- Deliveries and refuse on the street side; exact areas; A's school-morning route.

## Walk-throughs

**(a) 5.30 pm, pushchair, four-year-old, four bags.** Street door of the corner lobby (1.8 m double) or the gate; lift takes pushchair and bags; landing; 1.0 m front door; bags on the bench; pushchair into the store, where it blocks the door to the bikes; 10 m to the counter through a 1.6 m opening. No step, no road. Works. In B there is no store and the pushchair stands in the entry. In the gate she shares 5.2 m with bikes leaving the store (R8).

**(b) 6 am toddler.** Younger child's door is 2.4 m across the gallery from the parents': good. They go to the play room; the opening has no door, so bricks are heard along the gallery and in the quiet room; the older child's wardrobe wall buffers a little. Parent at the kettle sees the south-east corner of the outdoor room and neither the play room nor the sandpit (R4). Getting to the toddler is 14 m round through the family room, or 5 m across the outdoor room in dressing gown.

**(c) Six-year-old alone to the nearest park.** Own stair's park: front door, landing, fire door, stair, fire door, landing, park door; nobody can see any of it. Nearest park on another stair: add lift, lobby door, gate, court (well watched), gate, lobby door, lift. Home types differ only in what faces the court: from D nobody at the kitchen sees her arrive. Inside the park she is behind a hedge at 8.6 m from the only door.

**(d) Nine-year-old, friend three floors up.** Same stair (one chance in four): 54 steps in a closed stair, two fire doors. Other stairs: down, across the court, up; about 120 m and two lift rides. Friendly, safe, but the building works as four towers.

**(e) Fourteen-year-old.** Own 24 m² room, the hide, the swap shop, the music room, the Loft by lift. In B, the suite door lets her leave unseen, by design. Parent knows "the Loft" and no more; gardeners hear. In winter the Loft is 69 m² for about 43 teenagers, and the yard's edge is unguarded (R10).

**(f) Bath and bed while dinner cooks.** Tub for two, two basins, bath next to the children's rooms: good. The hob is 17 m and a closed door away, so it needs two adults (recommended 6).

**(g) Grandparent, one week.** In a ground guest suite: own door on the court, level shower, 3 m from bed to WC, benches on the way, step-free to the daughter's table; 80 to 90 m and two heavy lobby doors; suite 1 is beside the feast hall piano. In B's suite: private door both ways and an en-suite 3 m from the bed, but she cannot reach her window (R5).

**(h) Birthday for 20 in the feast hall.** Room, kitchen, stage and terrace are right; the terrace is in shade all year at noon; no toilet nearer than a guest's bathroom or a lift ride home (R3); the fire pit is 5 m from the doors.

**(i) Sick child, parent working at home.** Child's bed is 25 m and two doors from the study. In practice the child moves to the family room sofa and the parent to the big table, 6 m apart: fine. B has no study.

**(j) Newborn, three months.** Cot fits beside the bed but is not drawn; the "nursery" is two doors along (6 m); night kitchen run 22 m each way; laundry 28 m from the changing table; the mud room copes with the volume.

**(k) Noise.** Ball court and climbing wall on main-bedroom walls (R2). 129 children in a hard-walled court under every child's bedroom window, admitted. Music at 8 pm: box in a box under the ball court, nobody asleep above; fine. Big room under a home (R11).

## Drawings as communication

Unit A can be lived in from the drawing; its route convinces, except stop 3. B's route puts gran inside a worktop. C and D have no route and one differing caption each. Dwelling floors at page width show six labelled rectangles and four landings; the court is blank on every upper floor, so the reader loses the thing the homes look at. The ground floor is the best drawing in the set. The park drawings name things (camp circle, loose parts shed, the beach) and read well; none shows a door, a toilet, a tap or a keeper's hut. Filler captions: "Lift lobby", "Suite door", "Solar roof", four identical landing hosts ("The two households on the floor"). Four of the five building routes, including the nine-year-old's and the teenager's, never appear on the page.

## Toolkit issues

1. `app.js` shows only `routes[0]` for a building (line 269) and a unit (line 332). Needs a route picker; four of five routes are invisible.
2. No multi-level units (R12b): a unit needs floors of its own, an internal stair kind and a per-level outline.
3. `bedroom-venue` and `venue-stacking` ignore `park` and `dining` used as a hall, and `guestsuite` is not a sleeping room: add a `loud: true` / `sleep: true` flag on any space, and check walls and floors above and below.
4. `travel-distance` starts at the front door; it should start at the farthest point of the farthest room. `two-stairs` accepts two stairs off one lobby; check separation and that each home reaches two. No exit count for assembly spaces.
5. `furniture-overlap` passes rooms that cannot be crossed. Add a walkability check: every door, bed side, window and worktop reachable through 0.75 m clear (0.9 m in accessible rooms). Allow accessible checks per room, not only per unit.
6. No sightline tool. Add an overlay and a rule: from sink, hob and island through glazing to named play spaces.
7. No sun study; `north` is unused. A noon shadow overlay at solstices and equinox for courts, and a flag for outdoor rooms that are roofed.
8. Columns are drawn only where grid meets walls, which hides off-grid plans; nothing checks walls against the grid. Draw all columns faintly and warn.
9. `landing` counts the whole room, walking route included, as commons, with no report of its share. Report landing share and warn above, say, 20%.
10. Floor plans at page width do not name rooms inside homes, and upper floors do not show the court below. Show the site outdoor spaces faintly on every level.
11. Floor-level furniture is not checked against walls, doors or edges (roof trampoline, feast hall piano).
12. Missing kinds: gate leaf (door kind), guard rail, goal and net, climbing wall, WC cubicle row, nappy change, parcel hatch, robot dock, goods lift (a core kind with a second door), bollard, bedside crib.
13. One section cut only; this building needs one through a park and one through the court.

## Sources checked

- FA pitch sizes: https://www.sportsequip.co.uk/fa-recommended-football-pitch-sizes
- Fields in Trust benchmarks as tabulated by Buckinghamshire Council: https://www.buckinghamshire.gov.uk/health-wellbeing-and-sports/parks-and-open-spaces/looking-after-our-parks-and-open-spaces/play-strategy-for-the-former-wycombe-district-area-2017-to-2022/appendix-3
- BB103 Area Guidelines for Mainstream Schools: https://assets.publishing.service.gov.uk/media/5f23ec238fa8f57acac33720/BB103_Area_Guidelines_for_Mainstream_Schools.pdf
- Fire appliance access figures (from Approved Document B, as given by Warwickshire Fire and Rescue): https://www.warwickshire.gov.uk/fire-safety-legislation/fire-safety-commercial-domestic-planning-applications/2
- Gehl's social field of view: https://www.planetizen.com/node/125446
- Not verified online: EYFS space and ratio figures, Gehl's 20 to 25 m and fifth-floor figures, the London Plan 10 m² figure (taken from the architect's rationale). Sun angles are my own arithmetic from 40.1 m and 62.4 m.
