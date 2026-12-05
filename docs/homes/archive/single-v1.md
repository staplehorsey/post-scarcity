# The Stage tower: design rationale

Building `single`, phase H2. Data: `src/homes/buildings/single.js`. Validator: 0 errors, 0 warnings.

## Concept

A home of 418 m² needs about 70 m of window wall to be daylit, so the plate is shaped for light, not for compactness: a **cruciform tower**. A 28.8 m square hub carries lifts, stairs and landing rooms; four wings of 14.4 × 33.6 m stand off it, and **each wing is one home**, open to the air on both long sides and at the tip (81.6 m of facade per home). Four front doors share a landing. Below level 6 the plate fattens into a podium (a 48 m square with the wing ends standing out of it) that holds the public life of the building.

Tower plate: 2,764.8 m² (29,760 sq ft), 19% above the sim's 2,322.6 m² average. Podium plate: 3,686.4 m². 40 levels, 156 m.

## Why 120 households

The commons budget is what pays for the theatre. Sleep No More's McKittrick Hotel was roughly 100,000 sq ft over six storeys (five open to the audience) with around a hundred rooms. A venue of that size is the whole commons share of 50 households, so the building needs well over that to also have restaurants, workshops, baths and a library. At 120 households (30 dwelling floors of four) the theatre takes about 40% of the commons, the building stays under Dunbar's number, and the tower splits into three neighbourhoods of 40 homes (levels 7–16, 18–27, 29–38) separated by a bath house and a sky garden.

## Area schedule (computed by the toolkit)

| | Total m² | Per household |
|---|---|---|
| Private dwellings | 50,112 | 417.60 (4,495 sq ft, −0.11%) |
| Shared commons | 22,418 | 186.82 (2,011 sq ft, +0.54%) |
| Private terraces | 7,949 | 66.24 |
| Shared outdoor (sky garden, terraces, roof, site gardens) | 12,413 | 103.44 |
| Lifts, stairs, corridors, forecourts | 25,439 | 211.99 |
| Plant, stores, risers | 3,793 | 31.6 |

Every loft: outline 14.4 × 33.6 = 483.84 m², less a 66.24 m² terrace = 417.60 m². Commons by floor: street 1,722; Eat Street 2,491; theatre 2,923 + 2,604 + 2,719; the Works 2,517; library 1,878; baths 1,555; sky garden 899; landing rooms 103.68 × 30 = 3,110. Net to gross 0.71.

## The four lofts

- **A, Maker's**: a 72 m² north-lit workshop and timber store beside the front door, great room and full-width terrace at the tip.
- **B, Host's**: a 141 m² kitchen and dining hall (table for twelve) opening onto a 14 m herb terrace; pantry, larder; bedroom at the tip behind a dressing lobby.
- **C, Player's**: a 52 m² library gallery leading to a salon wrapped round a corner terrace, the piano 20 m from the bed.
- **D, Quiet** (step-free, `accessible`): 50 m² library, bathing room off the bedroom, winter garden, raised beds; turning circles, 0.9 m doors, a guest or carer room.

## Human principles

- **Daylight and air**: 90% of dwelling area is within 6 m of a window; every main room is lit from two or three sides; every home cross-ventilates across 14.4 m.
- **Intimacy gradient**: entry, then gallery, then social rooms; bedrooms open off the gallery or a dressing lobby, never off the entry or kitchen.
- **Threshold**: each door has a furnished forecourt on the landing (mat, bench, boot shelf) and an entry room with a store beside it. Four doors per landing.
- **Outdoor room**: 66 m² per home, 4.6 to 7.2 m deep.
- **Prospect and refuge**: a 30 m view down the wing; window seats, a reading alcove, studies.
- **Rooms that work**: storage 12–19%; work triangles 6.8–7.0 m; beds reachable from both sides; no furniture or door-swing warnings.
- **Commons on natural routes**: the residents' hall passes the bakery, post and bikes; the lifts open directly onto Eat Street and the Works crossing; every commons has a named host.
- **Privacy and sound**: no bedroom touches the hub. Venues are levels 0–5; the library floor (level 6) is a non-venue buffer under the first homes; the bath house and sky garden are not venues.
- **Safety**: two stairs 10 m apart on every floor, 10.7 m worst travel; five lift cars to the homes (three required), plus two public lifts and a scenery lift in the podium.
- **Biophilia**: glasshouse, orchard and meadow at level 28, roof beds and PV, four podium roof terraces, four site gardens, an open porch on every landing.

## Theatre operations

Three floors (2–4): the Hotel, the Town, the Edge. 74 audience rooms including the ballroom and forest (both double height) plus a cloakroom, 8,245 m² of commons on those floors; with the scenery shop, rehearsal rooms, costume and prop shops on level 5 it is about 9,300 m² (100,000 sq ft), the McKittrick's size. The public enter at the south-east corner, climb the grand stair to the cloakroom and the **Lantern Bar** on level 2, and are let into the warren from there; they leave the same way. Performers arrive by the residents' lifts into the hub, which on these floors is backstage (green room, dressing, stage management), and reach every quarter by a hidden 2.4 m passage down the middle of each wing. Scenery travels from the dock by a lift in the north-west corner, diagonal from the public stair, so the two never cross.

## Restaurant operations

Level 1 is an indoor street round the hub: three restaurants of 60–70 covers each with its own kitchen (line, pass, cold store, dish return), a 14-seat counter, the 250-seat Long Hall with a 207 m² kitchen, a bar and a café window. Goods come up the goods lift to cold rooms. Kitchens are handed to a new crew each season. On the street floor: market hall, a bakery that opens at six on the residents' way out, pantry shop and corner café.

## Sources

- Wikipedia, "McKittrick Hotel": roughly 100,000 sq ft, six storeys, around a hundred rooms, Manderley Bar on the second floor. https://en.wikipedia.org/wiki/McKittrick_Hotel
- Wikipedia, "Sleep No More (2011 play)": five audience floors. https://en.wikipedia.org/wiki/Sleep_No_More_(2011_play)

## Known compromises

- **Circulation is heavy**: 212 m² per household, mostly the four forecourts on each landing. It is the price of four-door landings and three-sided homes; a tighter hub would recover some.
- The plate is 19% larger than the sim average and the cross spans 96 m.
- Theatre rooms have no windows by design; hub rooms in the podium are internal.
- Podium travel distances and audience egress (about 240 people) are not validator-checked; four stairs serve each podium floor.
- In the Host’s loft the way to bed crosses the dining hall, deliberately.
- Toolkit workarounds are listed in the hand-off report.
