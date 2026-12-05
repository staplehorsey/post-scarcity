# The Pinwheel: design rationale

Building `single`, phase H4b (redesign). Data: `src/homes/buildings/single.js`. First draft archived at `docs/homes/archive/single-v1.js` and `single-v1.md`. Validator: 0 errors, 0 warnings; `tests/homes.test.mjs` 179 of 179.

## Concept

A tower for 120 young people living alone (about 22 to 32). The theatre has left for the Playhouse; the shared rooms now belong to the residents.

**Form.** Four wings of 33.6 × 14.4 m stand round a 28.8 m hub like the sails of a pinwheel, each sliding 9.6 m past the next, with an open slot between every wing end and its neighbour. One wing is one home, or two interlocking two-storey homes. A loft has 76.8 m of outside wall: its long side, both ends and part of its inner flank. The plate fits a 57.6 m square, so stairs at opposite corners of the hub are 31.5 m apart, more than a third of the diagonal; the draft's 96 m cruciform could not do that.

**Stack.** 40 levels, 154 m. Levels 0 to 3: street, the Table, the Works, the quiet floor. Levels 4 to 38: five neighbourhoods of seven storeys, each 24 lofts on six floors with a club floor in the middle, at most three flights from a door. Level 39: an open roof.

## What changed from the draft

Cruciform to pinwheel, because the stairs had to be far apart; a landing of rectangles touching at corners to one connected landing of four daylit porches (20.3 m worst walk to a stair, 4.8 m shared run); the front door moved from the end of the home to three fifths along it, which ends the 17 m corridor; circulation 212 to 121.7 m² per household; three neighbourhoods of 40 to five of 24, a size that can know itself; a seven-level podium with a theatre to four levels without.

## Schedule (computed by the toolkit)

| | Total m² | Per household |
|---|---|---|
| Private dwellings | 50,112 | 417.60 (−0.11%) |
| Shared commons, rooms you go to | 22,141 | 184.51 (−0.70%) |
| Circulation (landings, lobbies, stairs, lifts, guest corridor) | 14,599 | 121.66 |
| Overhead (robot docks, stores, bike rooms, toilets, risers, depot) | 13,856 | 115.46 |
| **Enclosed gross** | 100,708 | **839.23** (net to gross 0.717) |
| Private terraces | 7,949 | 66.24 |
| Open roof decks | 3,560 | 29.66 (plus 449 m² of PV) |

Commons: street 1,544; Table 2,062; Works 2,062; quiet floor 1,950; club floors 2,110 × 5; home floors 127 × 30; roof 174. Lifts: four passenger (three required), one goods, fire and evacuation, one robot.

## Lofts

A Maker's (69 m² workshop, materials store by a 1.1 m door); B Host's (cook's kitchen, table for twelve, herb loggia, larder filled through a hatch); C Player's (salon, piano on a floating floor, box-in-box practice room); D Quiet, step-free (winter garden, workroom, sit-down island, chair park); E Mover's and F Night owl's, two-storey lofts that interlock in one wing (19.2 m + 14.4 m, and the reverse). All have a second bedroom, a protected entry and hall, a WC within 8 m of the table, 9.5 to 11.5% storage and a parcel hatch. The four single-level types share one sleeping wing, so bathrooms stack and bedrooms lie only over bedrooms; loud rooms are all west of that line.

**Orientation (latitude 40.7).** Types are assigned to wings by where their outdoor room falls: no terrace faces north alone (no `terrace-north`).

## Club floors and the re-fit

Two wings are the neighbourhood's own, one is open to the whole tower, one is a kitchen and a table for 24.

| Level | Neighbourhood | Own wings this year (after the re-fit) | Open to all |
|---|---|---|---|
| 7 | Makers | assembly hall, robot lab (boat shed, print shop) | materials library |
| 14 | Cooks and hosts | test kitchen, ferment room (chocolate room, smokehouse) | supper club, 48 seats |
| 21 | Players and night owls | game den, band rooms (film studio, dance floor) | 48-seat black box, late bar |
| 28 | Movers | bouldering and gym, 20 m pool (dojo, teaching pool) | warm baths and sauna |
| 35 | Growers and the quiet | glasshouse, potting shed and still room (aquaponics, apothecary) | tea house |

A wing is a column-free serviced shell with floor boxes, a wet and extract spine and demountable partitions. Each New Year the 24 vote and robots re-fit in a week; `states` on each club floor show both fits.

## Review items

| | Answer |
|---|---|
| R1 | Theatre gone; the Front room's east door faces the Playhouse, 90 m across the square |
| R2, R3 | One connected landing; no door reached through a room; nothing in an opening |
| R4 | Four WCs, one accessible, on every floor; accessible changing at the baths |
| R5 | 3 m porches, a window within 6.5 m of every door |
| R6 | Only the roof is called open (0% roofed in the sun study); 2.4 m glass wind screens, as captions |
| R7 | Baths on the Movers' floor, with a declared floating build-up |
| R8 | Separated lobbied stairs discharging to the courts, evacuation lift, protected hall in every loft |
| R9 | Extract riser; goods lift opens into a robot dock on every floor; street depot |
| R10, R11 | Counts taken from the drawn furniture by script; one dining hall of 126 seats for 120 residents |
| R12, R13 | 13.8 m hall from a mid-plan entry; WC 3 to 8 m from the table |
| R14 | Ovens, dishwashers, hoods, 1.2 to 1.3 m aisles |
| R15, R16 | Wing assignment, above; D rebuilt without retirement furniture |
| R17, R18 | C's practice box. Grid drawn at 4.8 m; walls not fitted to it (not met) |

## Sources checked

- International Building Code 1007.1.1, exception 2 (exits one third of the diagonal apart when sprinklered) and 1007.1.1.1, read in the Seattle Building Code 2018, chapter 10: https://www.seattle.gov/documents/Departments/SDCI/Codes/SeattleBuildingCode/2018SBCChapter10.pdf
- Other thresholds are the toolkit's (`SCHEMA.md`); not re-opened.

## Known compromises

- **Gross is 839 m² per household, barely below the draft's 848.** The stair rule fixes the hub at 28.8 m; what the landing no longer uses became robot-kept stores, bike rooms and docks (115 m² of overhead per household). A 7.2 m slot would save about 40 m² at the cost of daylight.
- A bedroom end faces a neighbour's flank across a 9.6 m slot; screens are not drawn.
- The north-wing door is 26 m from the lifts.
- States change furniture and names, not walls; wind screens are captions.
