# Reference Homes: numbers audit (phase H3)

Auditor: independent, did not design the buildings or the toolkit. Nothing in `src/` was edited.
Script: `tests/audit/areas.mjs` (`node tests/audit/areas.mjs [id] [--spaces] [--doors] [--json]`). It imports each
building module and recomputes everything from the raw polygons with its own shoelace area, level counting,
placement transform, category table and overlap test. The toolkit is imported only at the end, for comparison.

## Verdict

| Building | Private 418.06 ± 1% | Commons, generous reading (as declared) | Commons, strict reading | Arithmetic vs toolkit |
|---|---|---|---|---|
| single, the Stage tower | PASS, 417.60 (−0.11%) | PASS, 186.82 (+0.54%) | **FAIL, 158.30 (−14.8%)** | identical |
| family, the Courtyard cluster | PASS, 418.08 (+0.005%) | PASS, 186.93 (+0.60%) | **FAIL, 104.59 (−43.7%)** | identical |
| elder, the Garden house | PASS, 418.08 (+0.005%); see the suite note | PASS, 187.29 (+0.80%) | **FAIL, 160.83 (−13.4%)** | identical |

The toolkit adds up correctly. Every total it reports matches my recompute to the last decimal, and the rationales
quote those totals faithfully. The open question is what was allowed to count as commons, plus one loophole that
moves the elder building's access decks out of circulation. The sim's 6,500 sq ft per household is 12% to 40%
short of the enclosed floor area these designs need (section 5).

## 1. Recompute: claimed vs toolkit vs audit

No difference over 0.1% between toolkit and audit on any line, in any building. "Claimed" is the rationale.

### single (120 households, 120 residents, 40 levels, 156.0 m)

| | Claimed | Toolkit | Audit |
|---|---|---|---|
| Private total / per household | 50,112 / 417.60 | 50,112.00 / 417.600 | 50,112.00 / 417.600 |
| Each unit type A, B, C, D | 483.84 − 66.24 = 417.60 | 417.60 | 417.60 (sum of indoor rooms also 417.60, no gaps) |
| Commons total / per household | 22,418 / 186.82 | 22,417.92 / 186.816 | 22,417.92 / 186.816 |
| Private terraces | 7,949 / 66.24 | 7,948.80 | 7,948.80 |
| Shared outdoor, site included | 12,413 / 103.44 | 12,412.80 | 12,412.80 (5,529.6 of it is the four site gardens) |
| Circulation | 25,439 / 211.99 | 25,439.04 | 25,439.04 |
| Overhead | 3,793 / 31.6 | 3,792.96 | 3,792.96 |
| Voids | not quoted | 449.28 | 449.28 |
| Plate: tower / podium | 2,764.8 / 3,686.4 | same | same |
| Gross internal | not quoted | 101,761.92 | 101,761.92 |
| Net to gross | 0.71 | 0.713 | 0.713 |
| Storeys / height | 40 / 156 m | 40 / 156.0 | 40 / 156.0 (39 enclosed; roof deck at 153.0 m; top home at 149.4 m) |

Commons by floor (1,722; 2,491; 2,923 + 2,604 + 2,719; 2,517; 1,878; 1,555; 899; 103.68 × 30 = 3,110) all confirmed.

### family (54 households, 246 residents, 11 levels, 40.1 m)

| | Claimed | Toolkit | Audit |
|---|---|---|---|
| Private total / per household | 22,576 / 418.08 | 22,576.32 / 418.080 | 22,576.32 / 418.080 |
| Each unit type A, B, C, D | 449.28 − 31.20 = 418.08 | 418.08 | 418.08 |
| Units placed A / B / C / D | 21 / 9 / 15 / 9 | same | same |
| Commons total / per household | 10,094 / 186.93 | 10,094.40 / 186.933 | 10,094.40 / 186.933 |
| Landings / parks / ground / Loft | 4,355 / 2,696 / 2,975 / 69 | | 4,354.56 / 2,695.68 / 2,975.04 / 69.12 |
| Private outdoor | 1,685 / 31.2 | 1,684.80 | 1,684.80 |
| Shared outdoor (court 3,894, roof 4,154) | 8,047 / 149 | 8,047.36 | 8,047.36 |
| Circulation | 4,172 / 77 | 4,171.52 / 77.25 | 4,171.52 / 77.25 |
| Overhead | 588 / 11 | 588.48 / 10.90 | 588.48 / 10.90 |
| Voids over the parks | not quoted | 5,391.36 | 5,391.36 |
| Plate | 4,423.7 | 4,423.68 | 4,423.68 |
| Gross internal | not quoted | 37,430.72 | 37,430.72 |
| Storeys / height | 11 / 40 m | 11 / 40.1 | 11 / 40.1 (10 enclosed; roof deck at 36.9 m) |

### elder (32 households, 72 residents, 6 levels, 22.8 m)

| | Claimed | Toolkit | Audit |
|---|---|---|---|
| Private total / per household | 13,378.6 / 418.08 | 13,378.56 / 418.080 | 13,378.56 / 418.080 |
| Units placed A / B / C | 8 / 8 / 16 | same | same |
| Commons: ground / home floors / roof | 4,481.3 / 4 × 276.5 / 406.1 | | 4,481.28 / 4 × 276.48 / 406.08 |
| Commons total / per household | 5,993.3 / 187.29 | 5,993.28 / 187.290 | 5,993.28 / 187.290 |
| Circulation | 1,598.4 / 49.95 | 1,598.40 | 1,598.40 (4,708.8 / 147.15 with the access galleries, see 2.3) |
| Overhead | 639.4 / 19.98 | 639.36 | 639.36 |
| Loggias | 998.4 / 31.2 | 998.40 | 998.40 |
| Shared outdoor | 11,139.8 / 348.1 | 11,139.84 | 11,139.84 (3,110.4 of it is the access galleries, 1,658.9 is off-plate site) |
| Plate / open court / enclosed home floor | 7,465 / 2,540 / 3,898 | 7,464.96 | 7,464.96 / 2,540.16 / 3,897.60 |
| Gross internal | not quoted | 21,609.60 | 21,609.60 |
| Storeys / height / top front door | 6 / 22.8 / 15.6 m | 6 / 22.8 | 6 / 22.8 / 15.6 |

### Own geometry checks (not the toolkit's)

Zero problems in all three: rooms inside their unit outline, rooms not overlapping, no unclaimed outline area;
placed units, cores and spaces inside the plate and not overlapping each other on any floor type; no space's
parts overlap themselves; levels contiguous with no level claimed twice; no floor claims more than its plate.
Terraces and loggias are flagged outdoor and correctly left out of private area. Winter gardens inside units
(single D 25.9, elder A/B 31.2, elder C 21.6) are counted as private, which the schema allows for glazed rooms.

## 2. Categorisation

### 2.1 How multi-storey spaces and voids are counted (no double counting found)

- Family sky parks are three storeys high. Each is counted once (449.28 on levels 1, 4, 7); the two levels above
  are `void` and add nothing. Correct. They do use three storeys of building volume: 5,391 m² of plate-levels.
- Single ballroom and forest are double height and counted once; `nVOID` (L3) and `wVOID` (L4) are voids.
- Elder court void (2,540.16 × 5 levels) is excluded from everything.
- Landing rooms that repeat are multiplied by their level count, which is right because each level has its own floor.

### 2.2 Strict and generous readings of commons

Generous = everything the architects put in category `commons`. Strict = only rooms with a named use and a door;
landings, cloisters, corridors, lobbies and vestibules out. Target 185.81 ± 2% (182.09 to 189.53).

| | single | family | elder |
|---|---|---|---|
| Generous total m² | 22,417.9 | 10,094.4 | 5,993.3 |
| Generous per household | 186.82 (+0.54%) PASS | 186.93 (+0.60%) PASS | 187.29 (+0.80%) PASS |
| Excluded under strict m² | 3,421.4 | 4,446.7 | 846.7 |
| Strict total m² | 18,996.5 | 5,647.7 | 5,146.6 |
| Strict per household | 158.30 (−14.8%) FAIL | 104.59 (−43.7%) FAIL | 160.83 (−13.4%) FAIL |
| Shortfall to reach 182.09 | 2,854 m² | 4,185 m² | 680 m² |
| Borderline items kept in strict | 1,630.1 | 2,787.8 | 1,671.8 |

What strict excludes, and why:

| Building | Space ids | Type | Levels | m² | Reason |
|---|---|---|---|---|---|
| single | `ne`, `sw` on `homes-low/mid/high` ("Morning room", "Evening room") | `landing` | 7–16, 18–27, 29–38 | 51.84 × 2 × 30 = 3,110.4 | Corner alcoves of the hub, joined to the landing gallery by two 3.6 m openings each, no door (`single.js:433–440`). Not on the route home, so they are the mildest case of the three. |
| single | `ne`, `sw` on `library`, `baths`, `skygarden` | `landing` | 6, 17, 28 | 311.0 | Same alcoves under other names (Newspaper corner, Towel room, Seed library...). |
| family | `ld-nw/ne/sw/se` on all six dwelling floor types | `landing` | 1–9 | 120.96 × 36 = 4,354.6 | The lift lobby is joined to it with `open()` (no wall, `family.js:377`), and both front doors and the park door are on it. It is the only way home. 43% of the building's commons, 80.6 m² per household. |
| family | `mud-*` | `utility` forced with `cat: 'commons'` | 0 | 92.2 | Boot-wash vestibule with a door to the gate and a door to the lobby (`family.js:423`). `utility` is an overhead type. |
| elder | `cloister` | `wintergarden`, `walk: true` | 0 | 777.6 | A ring 3.6 m wide and 216 m round. All four lift lobbies and nearly every ground-floor room open off it and nowhere else (`elder.js:409`, doors `454–499`). It is the ground floor's corridor. The rationale declares this openly. |
| elder | `spa` ("Bath house door") | `spa` | 0 | 69.1 | The vestibule between the south lift lobby, the changing room and the lounge (`elder.js:432`, `475`, `480`). |

Borderline items I left in the strict total (subtract them if you read more strictly still):

- single: theatre back-of-house in the hub, `back-n/e/s/w` on levels 2 to 4 (green room, dressing rooms, stage management, props, company office, physio), 1,267.2; changing and showers on the bath floor, 241.9; box office, 69.1; post and parcels, 51.8.
- family: the six sky parks, 2,695.7 (the spec names children's parks and gardens under cover as commons; they are roofed and glazed, with a door from the landing); the Loft on the roof level, 69.1; guest showers, 23.0.
- elder: 16 conservatories, 1,105.9 (each is a dead-end room with its own door off the lift lobby, `elder.js:352`, so it is a room and not a landing); enclosed roof rooms and guest rooms, 406.1; changing, 138.2; care wet rooms, 21.6.

The spec does list "daylit landings designed as rooms" as commons, so the generous reading is the one the brief
permits. Under it all three pass. The family building depends on that sentence far more than the others: without
its landings it has 106 m² per household, without landings and parks 56 m².

Nothing counted as commons is unroofed, is a void, or is plant. The single tower types its podium circulation
honestly (residents' hall 846.7, Eat Street 397.4, the crossing 576.0 are all circulation). On the theatre
floors the audience moves through the set rooms themselves, so there is no audience circulation to count; only
performers' passages and the backstage ring are circulation.

### 2.3 Circulation moved out of the count: elder access galleries

`gal-n/e/s/w` on the elder home floor are type `gallery` (a circulation type) with `outdoor: true`
(`elder.js:347`), which the resolver turns into `shared-outdoor` (`schema.js:598–599`). They are the only access
to all eight front doors on each floor. Effect:

- 777.6 m² per floor × 4 = 3,110.4 m² is reported as shared outdoor space and is missing from circulation and from gross internal area.
- Honest circulation is 4,708.8 m² (147.2 m² per household), not 1,598.4 (49.95).
- The rationale says why: the gallery is meant to have glass screens, but the validator only accepts a kitchen window onto outdoor space. So it is drawn as open air to pass the window rule.
- "Shared outdoor 348 m² per household" includes those decks; without them and without the off-plate site gardens it is 199 m².

### 2.4 Private area

- **Elder unit C has a second dwelling inside it.** 16 of the 32 homes contain a suite with its own front door (`sEntry`), sitting room, bedroom and shower: 86.4 m² (the rationale says 85). It is offered to "a carer, a relative or a student lodger". If the lodger is a separate household the main home is 331.7 m² (−20.7%) and the building holds up to 48 households, which would also drop commons to 124.9 m² per household. Counted as one household it passes. The reviewer should decide which it is.
- Elder C is entered as 3 occupants, so the 72 residents include 16 suite occupants. With the suites empty it is 56 people. The spec's reference older household is 2; this building averages 2.25.
- Family B's suite also has its own front door (`slobby`) but is described as for a grandparent or teenager of the same family. No issue.
- Family average household is 4.56 people (spec reference 4), because C is entered as 6.
- Private area is measured to wall centre lines, as the spec says. Nothing is deducted for structure anywhere: every floor has 0.0 m² unassigned plate, so "structure" has no line in any schedule.

### 2.5 Checker loopholes (toolkit, not edited)

1. `cat:` on a space overrides its type with no warning (`schema.js:599`). Used once: family mud rooms.
2. `outdoor: true` on a circulation type removes it from circulation and from gross internal area with no warning (`schema.js:598`). Used once: elder galleries.
3. `landing` is a commons type that is also `walk`, so the room people walk through to get home counts in full. This follows the spec, but nothing caps the share of commons it may supply.
4. The lift rule counts every car on a core that reaches the homes, goods lifts included (single: 5 "cars to the homes" are 4 passenger and 1 goods).
5. Travel distance starts outside the front door and stops at the nearest stair. Distance inside the home and distance to the second stair are not measured.

## 3. Derived claims

Checked by the script's `CLAIMS` table or by hand from coordinates. Rounding-only differences are not listed.

| Claim | Where | Finding |
|---|---|---|
| 120 households = 30 floors × 4; three neighbourhoods of 40 | single.md | Correct. |
| Theatre "8,245 m²" on levels 2–4 | single.md:50 | Correct (8,245.44). 1,267 of it is backstage; audience rooms are 6,978 m² (75,100 sq ft). |
| "about 9,300 m² (100,000 sq ft)" with the level 5 shops | single.md:50 | 9,190 m² with the five rooms named (−1.2%); 9,409 if the costume store is added. 9,300 m² = 100,104 sq ft is a correct conversion. |
| Theatre "about 40% of the commons" | single.md | 36.8% for levels 2–4, 41.0% with level 5. Fair. |
| 74 audience rooms plus a cloakroom | single.md:50 | Correct (26 + 24 + 24). |
| 100,000 sq ft = commons share of 50 households | single.md | Correct. |
| Tower plate 29,760 sq ft, 19% over the sim plate | single.md | Correct (29,760.0; 1.190). |
| Room sizes: A workshop 72, B kitchen and hall 141, C gallery 52, D library 50, hall kitchen 207 | single.md | Correct (72.0, 141.1, 51.8, 50.4, 207.4). |
| Terraces 4.6 to 7.2 m deep; storage 12–19%; triangles 6.8–7.0; 90% lit | single.md | Correct. |
| "three restaurants of 60–70 covers", "250-seat Long Hall" | single.md:54 | Captions, not computed. The drawn tables seat about 92, 92 and 76, and the Long Hall about 168. The room sizes would take the claimed numbers; the drawings do not show them. |
| "two stairs 10 m apart", 10.7 m travel | single.md:45 | Stair rectangles are 4.9 m apart edge to edge, 11.7 m centre to centre. Front doors are 7.2 to 10.3 m in a straight line from the nearest stair, so 10.7 m walking is consistent. Both stairs are in the one hub, and a loft is 33.6 m long, so the far end of a home is about 44 m from a stair. |
| Five lift cars to the homes, three required | single.md:45 | 4 passenger cars and 1 goods car. 30 residents per passenger car, 40 storeys. |
| 246 people | family.md:9 | Correct: 21×4 + 9×5 + 15×6 + 9×3. |
| "about 129 children" | family.md:9 | Reproduced only with 2 children in A and B, 4 in C, 1 in D. Not in the data; C is described as "five or six". With C at 5 it is 114. |
| "more than twice" Alexander's 54 children | family.md:9 | 2.39×. Correct. |
| "Each stair serves 13 or 14 households" | family.md:9 | The four corners serve 15, 12, 15 and 12 (front doors by landing, all nine floors). |
| "each landing two" front doors | family.md | Two homes; three doors where a B is present (the suite door). Toolkit says 3. |
| Court 1.5 times as wide as the wings are high | family.md | 62.4 / 40.1 = 1.56. Correct. |
| Commons without parks 137 m² | family.md | Correct (137.01). |
| Play space 51 m² per child | family.md | (2,695.7 + 3,893.8) / 129 = 51.1. Correct, and it depends on the 129. |
| Storage "9.9 to 12.5%" | family.md:33 | 9.9 to 12.4%. |
| 9.7 m travel, eight lifts | family.md | Consistent: straight-line 4.1 to 9.3 m. 8 cars, 30.8 people or 6.75 homes per car. |
| 72 people | elder.md | Correct: 8×2 + 8×1 + 16×3. See 2.4. |
| "85 m² suite" | elder.md:26 | 86.4 m². |
| "Every front door is within 22 m of a lift" | elder.md:37 | Main doors: 5.8 or 20.4 m along the gallery. Correct. The 16 suite doors are 21.1 m in a straight line and 27.0 m along the gallery. |
| Dining room "about 35 m from each lift lobby", "roughly 60 m of every door" | elder.md:37 | From the four lobby doors to the nearest dining room door: 27 to 33 m in a straight line, 38 to 46 m at right angles, so "about 35 m" is fair. With the gallery that is roughly 33 to 66 m from a main door and up to about 73 m from a suite door, plus the lift. |
| 15.8 m travel, four stairs | elder.md:40 | Consistent: the farthest door is 15.6 m in a straight line from a stair. |
| "four bed-sized lifts" | elder.md:40 | Each core is 2.4 × 3.0 m on centre lines, about 2.1 × 2.7 m inside the walls. A bed lift car is normally 1.4 × 2.4 m and wants a larger shaft. One car per corner, 18 residents and 8 homes each, no second car at any corner. |
| Cloister 777.6 m², 163 m² per household without it, 16 conservatories | elder.md | Correct. |
| Heights 156 / 40.1 / 22.8 m | all | Correct from floor heights. The single and family figures include an open roof storey of 3.0 and 3.2 m. |
| Conversions at 10.7639 | all | 417.60 = 4,495; 418.08 = 4,500; 186.82 = 2,011; 186.93 = 2,012; 2,764.8 = 29,760. All correct. |
| Validator status | all | single 0 errors 0 warnings; family 0 and 1; elder 0 and 1. As stated. |

### External citations

| Claim | Source given | Status |
|---|---|---|
| McKittrick Hotel roughly 100,000 sq ft (9,300 m²), six storeys, around a hundred rooms, Manderley bar on the second floor | Wikipedia, McKittrick Hotel | Verified on the page. |
| Sleep No More: five audience floors | Wikipedia, Sleep No More (2011 play) | Verified ("five audience-accessible floors"). |
| London Plan S4: 10 m² of play space per child, overlooked, reachable by children alone | kirby.wa-insight.com page | Verified. |
| Alexander pattern 68: 64 households, 54 children, five playmates, no traffic crossing | patterns-dev.github.io | Verified. The pattern's 54 is the number of children in a 64-household group. |
| Alterlaa: Harry Glück, 1975–1986, kindergartens, schools, playgrounds, highest tenant satisfaction in Vienna (2008) | Wikipedia, Alterlaa | Verified. |
| Hogeweyk: houses of six or seven; café-restaurant open to the public | Wikipedia, Hogeweyk | Verified. |
| Humanitas Deventer: students housed free for 30 hours a month | WBUR | Verified. |
| HAPPI ten design criteria | housinglin.org.uk | Verified (ten criteria listed). |
| 1500 mm turning circle, Approved Document M | labc.co.uk page | **Not supported by the cited page.** It fetched on the second try and does not mention a turning circle. The figure is the standard one in Approved Document M, but this link does not show it. |
| Gehl, contact with the ground fades above about the fifth floor | "from memory of the book, not checked online" | **Unverified**, as the rationale itself says. |
| "Dunbar's number" | single.md, no source | Uncited. |
| Lift rule: one accessible lift; consider two at 30 or more flats above ground; lifts for fire above 18 m | SCHEMA.md, Stannah | Verified. The page says schemes "should always consider" two lifts, which is softer than a requirement, and SCHEMA.md words it that way. |

## 4. The megacity sim

The sim takes floor area = households × 6,500 sq ft (603.87 m²) and divides it by floors × 2,322.6 m². It has no
allowance for circulation, plant or structure: the whole plate is treated as home and commons.

| | single | family | elder |
|---|---|---|---|
| Households / residents | 120 / 120 | 54 / 246 | 32 / 72 |
| Private + commons per household | 604.42 | 605.01 | 605.37 |
| Circulation per household | 211.99 | 77.25 | 49.95 (147.15 with the galleries) |
| Overhead per household | 31.61 | 10.90 | 19.98 |
| **Enclosed gross per household** | **848.02 m² (9,128 sq ft)** | **693.16 m² (7,461 sq ft)** | **675.30 m² (7,269 sq ft)** |
| Ratio to the sim's 6,500 sq ft | 1.40 | 1.15 | 1.12 |
| Net to gross | 0.713 | 0.873 | 0.896 |
| Enclosed gross per person | 848.0 m² | 152.2 m² | 300.1 m² |
| Built slab per household (adds terraces, loggias, open galleries and porches; excludes voids, top roof and ground gardens) | 949.73 m² (10,223 sq ft) | 724.36 m² (7,797 sq ft) | 803.70 m² (8,651 sq ft) |
| Ratio to 6,500 sq ft | 1.57 | 1.20 | 1.33 |
| Plate vs the sim's 2,322.6 m² | tower 2,764.8 (1.19×), podium 3,686.4 (1.59×) | ring 4,423.7 (1.90×) | 7,465.0 with court (3.21×); 4,924.8 built footprint (2.12×) |
| Storeys | 40 | 11 (10 enclosed) | 6 |
| Equivalent sim plates of enclosed area | 43.8 | 16.1 | 9.3 |

Other mismatches with the sim worth knowing:

- The sim's floor range is 15 to 150 with a default of 30. The family and elder buildings are 11 and 6 levels.
- One sim tower at 30 floors holds 115 households at 6,500 sq ft on its 9,290 m² of land. On a comparable site the family building holds 54 and the elder building 32.
- The sim averages 2.49 people per household. These buildings hold 1.0, 4.56 and 2.25.

## 5. The number the sim should use

Total gross per household = private + commons + circulation + overhead, enclosed:

- single 848 m² (9,128 sq ft), family 693 m² (7,461 sq ft), elder 675 m² (7,269 sq ft).
- A blend needs an assumption about the mix. With the Census one-person share the sim already cites (30%) for the single tower and the rest split evenly between family and elder: **733 m², about 7,900 sq ft per household, 1.21 × the 6,500 now used (net to gross 0.82).** Weighted by the households actually drawn (120 / 54 / 32) it is 781 m² (8,400 sq ft).
- If the sim's plate is read as the whole slab, terraces and open access decks included, the same blend is 820 m², about 8,800 sq ft (1.36 ×).

So the tower count and land the sim reports for the household scenario are low by about a fifth on enclosed area
alone. The single tower drives most of that: its circulation is 212 m² per household, more than its commons.

## 6. Existing checks

- `node src/homes/check.mjs single`: 0 errors, 0 warnings.
- `node src/homes/check.mjs family`: 0 errors, 1 warning (`venue-stacking`).
- `node src/homes/check.mjs elder`: 0 errors, 1 warning (`venue-stacking`).
- `node --test tests/homes.test.mjs`: 78 tests, 78 pass.
- `node tests/audit/areas.mjs`: all toolkit comparisons ok; 0 geometry problems.

## 7. What needs a decision or a fix

1. **Commons definition.** Decide whether landings that are the route home, and the elder cloister, count. If not, family needs about 4,200 m² more commons, single about 2,850, elder about 680.
2. **Elder galleries** (`elder.js:347`): count them as circulation and in gross. This needs the validator to accept a window onto a glazed gallery, or the schedule to report them on the circulation line.
3. **Elder C suites**: state whether a suite occupant is a separate household.
4. **Family mud rooms** (`family.js:423`): drop the `cat: 'commons'` override (92 m²; the building still passes at 185.2, −0.3%).
5. **Sim**: use about 7,900 sq ft enclosed gross per household, or apply a net-to-gross of about 0.82 to the 6,500.
6. Text corrections: family "13 or 14 households per stair" (12 or 15), storage "12.5%" (12.4), state the assumption behind 129 children; elder "85 m²" suite (86.4), the turning-circle link; single "about 9,300 m²" (9,190 as described), the restaurant and Long Hall seat counts against the drawings, "five lift cars" (four passenger, one goods).
