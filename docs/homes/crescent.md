# The Sun Crescent: design rationale

Building `crescent`, phase H6 (homes, decks, cores and residents' rooms unchanged from H5; every open room redone). Data: `src/homes/buildings/crescent.js`. Validator: `node src/homes/check.mjs crescent`: 0 errors, 0 warnings.

## Concept

This is massing form D, built as drawn. Six bars of 30 × 16.8 m stand tangent to a 110 m circle, with the hollow facing south. They come in three segments of two. In a segment the bars touch at their south corners and turn 16.8° to each other. Each pair leaves a 4.9 m **joint** on the north side, which carries the wet risers. Between segments there is a **gap** 9.6 m wide at the inner face. Its north half is a core: a stair, two passenger lifts, a goods and robot lift, toilets, a robot dock and a passage through. Its south half is open on the home floors and is a room on the shared floors. Each end has a stair with an evacuation lift.

Each bar holds one home per floor. Every home has 30 m of wall facing north and 30 m facing south, and 85% of its floor lies within 6 m of a window. The terraces face between 132° and 228°, so the sun study gives no `terrace-north` finding.

**Stack, 29 levels.** Levels 0–2 are the podium of open rooms: the street (6.0 m floor to floor), the tall floor (8.1 m, 7.5 m clear) and the hall floor (5.1 m). Club floors are now 4.6 m (4.0 m clear, for the cinema, choir room and brewhouse) and the roof 4.6 m. Above it are five neighbourhoods of 24 homes, one every 5 levels (base b = 3, 8, 13, 18, 23):

- b: walk-down homes
- b+1: the lower deck
- b+2: the **club floor**
- b+3: the upper deck
- b+4: walk-up homes

Level 28 is the roof. Nobody lives more than two levels from their club. The access is skip-stop: each deck serves its six deck homes plus the entry pods of the six homes one private flight below or above it. Twelve doors open onto each deck, in four-door stretches between cores.

## Schedule (computed)

| | per household |
|---|---|
| Private | 419.04 m² (deck homes 417.60, −0.11%; skip-stop 420.48, +0.58%) |
| Shared rooms | **184.14 m² (−0.90%)** = residents' 14.6 + neighbourhood venues 38.7 + long tail 130.8 |
| Circulation (decks and galleries open air) | 150.7 |
| Overhead | 71.5 |
| **Gross / enclosed gross** | **825.4 / 782.0 m²** |

The building is now 118.8 m tall (the taller podium and club floors). Lifts as before: 6 passenger cars against 3 required, plus 2 goods and robot lifts, which serve every floor (the catalogue's goods rule).

## The lofts

All six share one band plan, so each kind of room stacks over its own kind. The **living volume** runs from the north window to the south loggia (x 0–12). The **threshold band** holds the entry, a protected hall, a cloakroom WC 3–6 m from the table, and the type's own room. The **sleeping wing** has two bedrooms, a dressing room and two bathrooms on the joint risers. A loud room is never above or below another home's bedroom. Every home has a pantry or larder, a parcel hatch at the door and 8.0–8.7% storage.

- **A Maker** (deck): a 63 m² workshop with south light, opening off the hall and onto the living room by a sliding wall. The front door is 1.2 m wide for sheet goods.
- **B Host** (deck): a cook's kitchen with two ovens, a pass and a pastry bench, a supper room with a table for twelve, and a wine-and-china store.
- **D the quiet one, step-free** (deck, beside the gap cores): doors 0.9 m and wider, turning circles, a knee-space kitchen, a garden studio with a loom. Twenty step-free homes in all.
- **C Player** (walk-down, and C2 walk-up): a 52 m² box-in-box music room with a declared build-up.
- **E Mover** (walk-up): a sprung studio, a gear room for bikes and boards, and a rinse room.
- **F Night owl** (walk-down): a blackout night room with a desk wall and a server cupboard.

## Open rooms under H6: supply, not demand

The H5 catchments were back-solved from the drawn areas (docs/homes/audit-open-rooms.md) and are gone. No open room declares `serves`. Each is either a whole standard venue of the city's services model from the block's list (`basis: 'demand'`), or a long-tail venue from `src/data/venues-abundance.js` (`basis: 'abundance'`) with a `capacity`. The capacity is the largest the catalogue's standard fits in the drawn room (`capFor`), so every long-tail room is 1.00–1.25 × its standard, and the furniture draws that capacity: nine lanes, four squash courts, 160 seats. Rationales make no claim about visitors or use for these rooms.

### Neighbourhood venues (4,647 m², 38.7 per household)

| Venue | Rooms | Standard → drawn |
|---|---|---|
| Restaurant or cafe × 9 | Long Kitchen + stall kitchens (street), Supper room (club 2), Late bar (club 3), Night café (club 5), Roof café, and four gap cafés and bars | 2,700 → 2,640 |
| Community hall and workshop × 1 | The Hall, its store-side kitchen, repair café, tool library, meeting room (hall floor) | 1,000 → 980 |
| Hall of worship or quiet × 1 | Hall of quiet, ante-room, garden room (club 5) | 600 → 723 |
| Corner grocer × 1 | street | 300 → 302 |

Nine restaurants is the largest judgement call: the block needs 12.8 within a 5-minute walk, and this building, with the food hall on the Sun Court, hosts most of them. The catchment is the model's (one per 432 people), not ours.

### The long tail (15,698 m², 91 venues, all seven families)

Every home-scale venue in the catalogue except padel is here, once. By floor:

- **Street (no homes above or below; ground; goods straight off the service lane on the north).** The hot shop: foundry (3 pouring stations), forge (4), glass hot shop (5 workstations) — high hazard, each its own compartment, robots charging furnaces and pouring. The Works: machine shop (24 workplaces), CNC and robot-arm cell (4 fenced cells, people program from outside), woodshop (24 benches), fab lab (2 machine sets), stone yard (8 bankers), boat shed (2 hulls). Bouldering room (30 climbers, 4.8 m clear).
- **Tall floor, 7.5 m clear, no homes above or below.** Roller rink (76 skaters), bowling (9 lanes, concourse in the west gap), badminton (2 courts), circus (6 rigging points), film stage (2), trampolines (14), squash (4 courts), drone cages (2), black box (160 seats), planetarium (60 seats, east gap). The impact-loud venues (lanes, rink, squash, trampolines) are here because no slab clears them.
- **Hall floor, 4.5 m clear, first homes above.** Skate bowl and boxing ring (buffer-floor) stand only in bar x 0–19.2, under the homes' living rooms; dance studio, batting nets (4), drama studio, dojo (2 contest areas), fencing (4 pistes).
- **Club 1, the Makers: making and science.** Pottery (30), jewellery (16), electronics (25), looms (25); chemistry lab (30) with a locked, ventilated prep store, print shop (8 presses), bike workshop (12), leather (12); small-batch food kitchen (4 lines), materials lab (6 rigs), bindery (12), darkroom (8); wet biology lab (16), physics (30), microscopes (12), radio (8); aquarium (20), hydroponics (20 racks), mushrooms (16), seed library (24), potting shed (8); aquaponics and a writing room in the gaps. Pottery, jewellery and chemistry (moderate hazard) stand in x 0–19.2, never over or under a bedroom.
- **Club 2, the Cooks.** Test kitchen (24), bakery school (20), wine cellar (28), ferment kitchen (10), roastery (3, moderate, x 0–7.2), brewhouse (12 barrels), supper club (60), billiards (8), tea house (30), model railway (3), reading room (60), nap room (16), float rooms (4), contemplation room (40), listening room (gap).
- **Club 3, the Players.** Band rooms (8, buffer-floor, x 0–11.4), practice rooms (12), recording studio, podcast booths, choir and orchestra room (80), puppet theatre (80), escape rooms (4), board games (24), painting studio (30), crazy golf (18 holes), karaoke (gap).
- **Club 4, the Movers.** Table tennis (4 tables), spin and rowing (30, buffer-floor, x 0–9.6), golf simulators (4 bays), racing rigs (16), e-sports (40), VR arena (16), archery (12 lanes, 18 m) with its changing room, steam room (gap).
- **Club 5, the Lantern.** Sky gallery (160 m of wall), cinema (150 seats).
- **Roof.** Tropical room (16 benches), observatory (2 domes), honey room (4), weather station (3 masts); sky baths = the sauna and bathing room (50 bathers, warm pool, sauna, plunges, changing).

The pools, bath house and climbing hall of H5 are re-declared at catalogue sizes: there is no swimming pool in the catalogue, so the bath is the sauna-and-bathing venue at 504 m² on the roof; the triple-height climbing hall became a 202 m² bouldering room.

### What could not be filled, and catalogue maximums to raise

Total shared rooms are 184.14 m² per household (−0.9%, inside the band) only because nine restaurants and every catalogue venue are used. Two club bars (club 4 east, club 5 east) are left as open-air sky porches (outdoor, not counted) rather than shells: the catalogue had nothing left. Proposed higher maximums for the toolkit owner (no precedent was opened for this revision, so none is cited; the owner should find one before raising anything): the machine shop (24 places) and robot cell (4 cells), so a building this size can hold one real manufacturing floor instead of using up the whole catalogue; padel, which needs a 6 m, 24 × 11 m room and was the one venue left out.

## Residents' rooms (need at HIGH → drawn)

| Room | Serves | Need → drawn |
|---|---|---|
| Guest suites (25) | building | 1,050 → 994 (0.95) |
| Table | per neighbourhood | 30 → 36.5 |
| Club kitchen | per neighbourhood | 30 → 34.2 |
| Lounge | per neighbourhood | 15 → 18.2 |
| Laundry | per neighbourhood | 12 → 14.3 |
| Roof room | building | 22.3 → 25.9 |

Cohort rooms, sized with a stated affinity:

| Room | Need → drawn |
|---|---|
| Makers' bench room | 50 → 56 |
| Cooks' herb room | 30 → 34 |
| Players' booth | 10.7 → 13.1 |
| Players' late den | 27.9 → 34.2 |
| Movers' morning gym | 25 → 30.8 |
| Quiet floor reading room | 20 → 23.9 |
| Quiet floor workroom | 20 → 23.9 |

All are inside 0.85–1.25 and unchanged in H6. All five club floors have a voted second state that re-fits the cohort room, for example the 2031 boat shed won 17 to 5. No vote touches an open room.

## The earlier review, item by item

- **Stairs and lifts.** Four stairs are 204 m apart, each with a stair lobby. The two end stairs have evacuation lifts with stretcher-size cars.
- **Escape from the homes.** Every home has a protected hall, and protected stairs run to the pods. The longest distance from a far corner to the front door is 27.9 m. From a door to a stair it is at most 28.8 m, and no dead end is over 0.6 m.
- **Toilets.** Every shared floor has toilets with an accessible WC: 4–6 accessible WCs per floor, more than the occupancy needs.
- **Landings, decks and terraces.**
  - The decks are open-air, and every lift lobby has a north window.
  - The galleries hang 0.9 m off the wall over a planted slot, so the rooms behind keep true north windows.
  - The covered terraces are captioned as covered, not as sunny.
- **Sound and hazard (H6).** Impact-loud and moderate-hazard venues on the floors between homes stand only in bar x 0–19.2, clear of the sleeping wings above and below (x 19.2–30, y 7.2–14.4); high-hazard hot work is only on the street floor. Acoustic venues are cleared by the declared floating floors on the hall, club and roof floors. Guest suites keep their wall buffer.
- **Robots.** Every core has robot docks and goods lifts on every floor; the street depot sits beside the hot shop. Robots charge the glass furnace, pour bronze, tend the CNC cells, load bar stock, service the pinsetters and move kegs and sacks. There are no staff rooms.
- **Captions.** Capacities and seat counts in captions come from the drawn rooms (96 places in the Long Kitchen, 9 lanes, 160 seats, 12 bike racks).
- **Routes.** Six: an evening that starts at the lanes and ends in the machine shop (new), a new arrival's week, a Friday from the residents' table to the sky baths, a neighbour's Saturday (grocer, board games, Roof café), a maker's day (pottery, chemistry lab, machine shop, repair café), and a robot's night in the hot shop.
- **Wind.** Glass screens at the balcony ends, and loggias recessed 4.5–4.8 m.

## Sources

Repository documents only: HOMES_SPEC.md, SCHEMA.md (phase H6), abundance-brief.md, audit-open-rooms.md, massing-study.md. Every space standard comes from `src/data/venues-abundance.js` (35 sourced, the rest marked as estimates there) and `src/data/services.js`.

## Known compromises

- The enclosed gross is 824.5 m² per household. A third of the circulation is open-air deck and gallery.
- The guest suites are 5% under their need (0.95).
- 92% of the shared rooms are open rooms: 21% of them standard venues, 79% long tail. The building uses 91 of 92 home-scale catalogue venues, so a neighbouring building cannot avoid repeating them.
- The changing room on club 4 is drawn as part of the archery venue; the archery range sits 0.94 × its standard on its own (a 14.4 m deep bar cannot hold twelve 1.2 m lanes plus run-off).
- The club hall behind the guest suites is an internal 30 m corridor.
- The open rooms on the club floors share the residents' passenger lifts. The lift count rule does not test visitor traffic.
- The slab is 205 m long and 114 m tall, and its winter shadow falls on whatever stands north of it.
- The joint slots between sleeping wings (0.7–4.9 m) have no windows.
