# Audit: the open rooms of the four H5 buildings against the services model

Independent numbers audit (4 December 2026) of `crescent`, `trefoil`, `family` and `elder`: their `access: 'open'` rooms, the catchments those rooms declare (`serves`), and the 185.81 m² of commons per household. **Every number below comes from `node tests/audit/open-rooms.mjs`** (parts 1–5, or `--json` for the raw rows). The script imports the buildings, `validateBuilding`, `tierReport` (src/homes/tiers.js) and the services model (src/services.js, src/data/services.js). It edits nothing under src/. Assumptions are stated where they are used. The full output of the script is reproduced after the findings.

## Findings

1. **The catchments are back-solved: they are an output of the drawn area, not an input.** Of the 80 open venues, 37 are drawn within ±1% of the area their declared catchment needs, 56 within ±3% and 64 within ±5%. The validator would accept anything from 0.85 to 1.25. The 60% / 90% figures are what that produces mechanically. When drawn = need, average use equals the model's target utilisation (0.6 for restaurants, libraries, pools and conservatories) and peak use equals that × the peak-day factor (1.5, giving 90%). 43 of the 58 services-model venues sit at their target utilisation ±1.5 points, and 15 sit at exactly 60 / 90. family.js says so itself: "The catchments below were chosen so that each venue is busy but comfortable on an average day". The validator has no check that a catchment exists. It accepts any `{ people }` up to 1.25 × the people within the walk, so it cannot catch this.
2. **The catchments bear no relation to the model's people per venue.** 48 of the 58 services venues differ from it by more than 25%. Seven venues are district-level (four district conservatories, the "kitchen garden under glass" and two "thermal baths with gardens"). The model needs one of each per 457,000 people, which is one per 3,806 buildings of 120 people. The two climbing halls are neighbourhood level in name only: their catchment is 15 minutes by bike, and the model needs one per 304,000 people. The Crescent declares 141,000 people for its climbing hall, 1,175 times its residents. 22 venues have no services type at all (gym, studio, music, games, cinema, cowork, lounge), so nothing checks their catchment; 17 of them claim more people than live within a 5-minute walk. The Trefoil's planetarium (49,700 people) is typed `cinema` for exactly this reason. The model does have a planetarium (dark-sky / district): one per 1.8 million people, reached in 30 minutes by transit. The Trefoil's 41,109-person library is honest, because it is exactly one whole model branch library (`serves: 'neighbourhood'`). The problem is that one 120-person tower holds 343 towers' worth of library, and the Crescent next door claims another 38,000 people for its own.
3. **Double counting, building by building.** If every building in a neighbourhood copied the open rooms of the one it sits beside, demand would be met **207× over (Crescent), 170× (Trefoil), 14× (Family) and 175× (Elder)** (area-weighted). By type the figure runs from 4× (the Family nurseries) to 1,186× (the Crescent climbing hall). The figure does not depend on the size of the neighbourhood.
4. **City-wide.** Open rooms of 142.8–170.5 m² per household, across 137.1 M households, make **19,600–23,400 km² of floor**. The model's neighbourhood venues of the same types need 1,622 km² (whole-venue area, 11.8 m² per household) or about 1,033 km² of indoor floor (7.5 m² per household). That is **12–14× over on whole-venue area and 19–23× over on indoor floor**. Every venue in the model except parks comes to 5,539 km² (40.4 m² per household), or 3,287 km² indoor (24.0). The "3,335 km²" is land (`count × landHa`) and excludes every venue the model already puts inside buildings, so it is not a floor figure. **185.81 m² per household is far more than the services model needs**: roughly 4.6× everything it counts except parks, and about 16× the neighbourhood venues the open rooms are meant to be.
5. **What households need** (Part 3, indoor floor, m² per household). Residents' rooms at HIGH need 14.1 (Crescent), 21.1 (Trefoil), 42.2 (Family) and 27.6 (Elder); about 9 of each is guest suites. The fair share of neighbourhood venue floor that a household brings is 1.6 (one person), 25.1 (the Family building's 4.31 people, 2.31 of them children) and 3.6 (an older couple, 2.25 people). Drawn open rooms are 107×, 100×, 6× and 40× those shares.
6. **Arithmetic in the rationales holds.** 47 figures were checked (45 schedule figures and 2 summary lines); the only two mismatches are rounding by 0.05. The Crescent writes circulation as 150.4 m² per household where the figure is 150.35, and the Family building writes enclosed gross as 801.2 where it is 801.15. The two "N open venues serving about P neighbours" lines match. **"Enclosed gross" is mislabelled.** It is the schedule's `gia`, and that includes roofed open-air decks and galleries: 43.3 m² per household in the Crescent and 97.2 in the Elder house. Truly enclosed, the figures are 781.2, 831.9, 780.8 and 736.2.
7. **The wrong labels on the Family building** come from tiers.js, not from family.js. `tierReport` sets `label = dem.venueName` (tiers.js line 237), and `openDemand` takes `h.name` from the services hierarchy (src/data/services.js line 315 `'Primary school, 450 pupils'`, line 331 `'Nursery, 80 children'`). The standard venue's name is printed whatever share of a venue is drawn. The drawn school holds 118 pupils pro rata (the rationale says 115), and the nursery 28 children (the rationale says 27). The same fault mislabels 16 other venues. Examples: "Clinic, 12 clinicians" for 5.5–9.3 clinicians; "Playhouse, 400 seats" for rooms of 67–101 seats; "District conservatory (about 0.5 ha under glass in a 2 ha garden)" for 418–1,008 m² rooms; "25 m pool hall" for the Family building's 399 m² teaching pool. The fix belongs in tiers.js (src/, not edited here): print the type plus the drawn capacity, for example "Primary school: 118 pupils (0.26 of a standard 450-pupil school)".

## Recommended rule for the lead

**R1. Open rooms are chosen from the block's venue list, not declared freely.** A block is everyone within a 5-minute walk (5,522 people at the reference density, about 23 towers of the sim's average). Its list is `venuesNeeded(blockPopulation)` for the types whose people per venue is no more than a 5-minute walk (classes A and B in Part 5):

| Type | Venues per block |
|---|---|
| Restaurant or café | 12.8 |
| Quiet hall | 2.4 |
| Nursery | 2.4 |
| Primary school | 1.3 |
| Corner grocer | 1.2 |
| Community hall and workshop | 1.2 |
| Courts, playgrounds and a field | on park land |

That comes to about 14,200 m² of indoor venue floor, **2.6 m² per person**. The buildings of a block divide this list between them.

**R2. A building can declare an open venue only in whole standard venues of the list**, as `serves: { level, count }`. Its catchment is then `count × people per venue` and its area `count × the standard area` (± the band), so neither is a free parameter. The validator should reject a declared head count, and should warn when a block's buildings together claim more than the list.

**R3. Class C belongs in one neighbourhood civic building per 15-minute walk**, like the Playhouse: clinic, 25 m pool hall, bath house, branch library, playhouse, climbing hall (one per 15,000–300,000 people). It can be the podium of a single designated building, counted once. **Class D** (conservatories, thermal baths with gardens, concert halls, planetarium, market hall, aquatics centre, secondary schools) goes in district and city civic buildings. **Classes C and D sit outside the household budgets**, as the Playhouse already does.

**R4. Rooms with no services type (gym, studio, music, games, cinema, cowork, lounge) are residents' rooms**, sized by the programme maths. If they are opened to neighbours, their catchment is capped at the building's block share.

**R5. What then sits inside the building, per household** (residents' rooms at HIGH plus the block share of A+B indoor venues):

| Household | m² per household |
|---|---|
| One person | **15–22** |
| Family | **66** |
| Older couple | **31** |

Elsewhere in the city, in civic buildings (C+D):

| Household | m² per household |
|---|---|
| One person | 2.8 |
| Family | 12.1 |
| Older couple | 6.4 |

Plus courts, playgrounds and fields on park land (3.5, 30.5 and 7.8). That leaves **120–170 m² per household of the 185.81 with no demand behind it** in either model. The audit recommends reporting that remainder openly, as unprogrammed reserve (adaptable shells) or as a question for the user about the 2,000 sq ft figure. It should not be given invented catchments.

Caveats: indoor floor is an estimate (`areaHa − landHa`; areaHa where the model gives no split). Child shares use the model's 18.2% of residents under 15. The services model's central multipliers already assume part of meals and exercise stay in the building (`BUILDING_INTERFACE`, src/data/services.js line 590), which would shrink the open need further.

---

# Script output (`node tests/audit/open-rooms.mjs`)

## Part 1. Every open venue against the services model

Reference city: 341,800,000 people, 21125 per km²; within a 5-minute walk 5,522 people, within 15 minutes 49,701.
`per 100k` and `people per venue` are `venuesNeeded(REF.population, { exact: true })` at the level the validator resolved (src/services.js); `1 in N` is how many buildings of this one's population share one such venue in the model.
`std venues` is the drawn area over the model's standard venue area at that level (areaHa × 10,000).

### crescent (120 residents, 120 households): 28 open venues, 20,465 m²

| Venue | Declared serves | Model type / level | Catchment people | Drawn m² | Need m² | Drawn ÷ need | Use avg / peak | Per 100k | People per venue | Declared vs model | Std venues | 1 in N buildings | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Community hall and workshop (8 rooms) | `{"people":17000,"walkMinutes":15}` | community-halls / neighbourhood | 17,000 | 2,400 | 2,329 | 1.03 | 49% / 73% | 21.9 | 4,568 | +272% | 2.40 | 38 | catchment +272% vs model |
| Restaurant or cafe (6 rooms) | `{"people":2700,"walkMinutes":5}` | restaurants / neighbourhood | 2,700 | 1,896 | 1,875 | 1.01 | 59% / 89% | 231 | 432 | +525% | 6.32 | 4 | catchment +525% vs model; drawn = need ±3% |
| Branch library (5 rooms) | `{"people":38000,"walkMinutes":15}` | libraries / neighbourhood | 38,000 | 1,632 | 1,326 | 1.23 | 49% / 73% | 2.43 | 41,109 | −8% | 1.09 | 343 |  |
| Games room, screen den (3 rooms) | `{"people":12000,"walkMinutes":15}` | games / none in model; beyond a 5-min walk | 12,000 | 1,080 | 1,088 | 0.99 | 90% / 136% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Restaurant or cafe (5 rooms) | `{"people":1450,"walkMinutes":5}` | restaurants / neighbourhood | 1,450 | 1,008 | 1,007 | 1.00 | 60% / 90% | 231 | 432 | +236% | 3.36 | 4 | catchment +236% vs model; drawn = need ±3% |
| 25 m pool hall (4 rooms) | `{"level":"neighbourhood","people":10800}` | pools / neighbourhood | 10,800 | 1,008 | 1,000 | 1.01 | 60% / 119% | 3.7 | 27,000 | −60% | 0.40 | 225 | catchment −60% vs model; drawn = need ±3% |
| District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | `{"level":"district","people":31000}` | glasshouse / district | 31,000 | 1,008 | 1,003 | 1.00 | 60% / 119% | 0.219 | 456,765 | −93% | 0.05 | 3,806 | catchment −93% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Climbing hall (2 rooms) | `{"level":"neighbourhood","people":141000}` | canyon-park / neighbourhood (by bike) | 141,000 | 936 | 927 | 1.01 | 59% / 107% | 0.329 | 304,167 | −54% | 0.47 | 2,535 | catchment −54% vs model; neighbourhood level reached by bike (15 min); drawn = need ±3% |
| Studio (dance, yoga, sprung floor) and rehearsal room (5 rooms) | `{"people":49000,"walkMinutes":15}` | studio / none in model; beyond a 5-min walk | 49,000 | 908 | 778 | 1.17 | 74% / 112% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Workroom, study desks (2 rooms) | `{"people":7200,"walkMinutes":15}` | cowork / none in model; beyond a 5-min walk | 7,200 | 864 | 810 | 1.07 | 78% / 118% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Clinic, 12 clinicians (2 rooms) | `{"people":10000,"walkMinutes":15}` | clinics / neighbourhood | 10,000 | 691 | 684 | 1.01 | 74% / 89% | 6.84 | 14,616 | −32% | 0.69 | 122 | catchment −32% vs model; drawn = need ±3% |
| Playhouse, 400 seats (immersive venue) (2 rooms) | `{"level":"neighbourhood","people":15700}` | theatres / neighbourhood | 15,700 | 605 | 646 | 0.94 | 91% / 91% | 2.43 | 41,109 | −62% | 0.24 | 343 | catchment −62% vs model |
| Thermal bath with gardens (2 rooms) | `{"level":"district","people":16400}` | thermal-baths / district | 16,400 | 605 | 606 | 1.00 | 60% / 108% | 0.219 | 456,765 | −96% | 0.03 | 3,806 | catchment −96% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Music practice and band rooms (6 rooms) | `{"people":49000,"walkMinutes":15}` | music / none in model; beyond a 5-min walk | 49,000 | 600 | 558 | 1.08 | 83% / 124% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Bath house (3 rooms) | `{"people":49700,"walkMinutes":15}` | thermal-baths / neighbourhood | 49,700 | 516 | 459 | 1.12 | 53% / 96% | 2.43 | 41,109 | +21% | 1.03 | 343 |  |
| Thermal bath with gardens (2 rooms) | `{"level":"district","people":13700}` | thermal-baths / district | 13,700 | 504 | 506 | 1.00 | 60% / 108% | 0.219 | 456,765 | −97% | 0.03 | 3,806 | catchment −97% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| The Market | `{"people":6300,"walkMinutes":15}` | grocery / neighbourhood | 6,300 | 504 | 409 | 1.23 | 49% / 68% | 21.9 | 4,568 | +38% | 1.68 | 38 | catchment +38% vs model |
| Quiet room | `{"people":1250,"walkMinutes":5}` | worship / neighbourhood | 1,250 | 432 | 432 | 1.00 | 80% / 96% | 43.2 | 2,315 | −46% | 0.54 | 19 | catchment −46% vs model; drawn = need ±3% |
| Repair café | `{"people":600,"walkMinutes":5}` | restaurants / neighbourhood | 600 | 432 | 417 | 1.04 | 58% / 87% | 231 | 432 | +39% | 1.44 | 4 | catchment +39% vs model |
| Kitchen garden under glass | `{"level":"district","people":13300}` | glasshouse / district | 13,300 | 432 | 430 | 1.00 | 60% / 120% | 0.219 | 456,765 | −97% | 0.02 | 3,806 | catchment −97% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Late bar and open stage | `{"people":640,"walkMinutes":5}` | restaurants / neighbourhood | 640 | 432 | 444 | 0.97 | 62% / 93% | 231 | 432 | +48% | 1.44 | 4 | catchment +48% vs model; drawn = need ±3% |
| Night café | `{"people":620,"walkMinutes":5}` | restaurants / neighbourhood | 620 | 432 | 431 | 1.00 | 60% / 90% | 231 | 432 | +44% | 1.44 | 4 | catchment +44% vs model; drawn = need ±3% |
| Gym | `{"people":14000,"walkMinutes":15}` | gym / none in model; beyond a 5-min walk | 14,000 | 432 | 445 | 0.97 | 86% / 129% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| The Hall | `{"people":2800,"walkMinutes":5}` | community-halls / neighbourhood | 2,800 | 380 | 384 | 0.99 | 50% / 76% | 21.9 | 4,568 | −39% | 0.38 | 38 | catchment −39% vs model; drawn = need ±3% |
| Restaurant or cafe (2 rooms) | `{"people":450,"walkMinutes":5}` | restaurants / neighbourhood | 450 | 343 | 313 | 1.10 | 55% / 82% | 231 | 432 | +4% | 1.14 | 4 |  |
| Cinema | `{"people":42000,"walkMinutes":15}` | cinema / none in model; beyond a 5-min walk | 42,000 | 216 | 218 | 0.99 | 88% / 132% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Juice bar | `{"people":120,"walkMinutes":5}` | restaurants / neighbourhood | 120 | 84 | 83 | 1.01 | 59% / 89% | 231 | 432 | −72% | 0.28 | 4 | catchment −72% vs model; drawn = need ±3% |
| Night lounge | `{"people":1000,"walkMinutes":5}` | lounge / none in model; within a 5-min walk | 1,000 | 84 | 98 | 0.86 | 87% / 130% | – | – | – | – | – | no services type: catchment unchecked |

### trefoil (120 residents, 120 households): 27 open venues, 19,158 m²

| Venue | Declared serves | Model type / level | Catchment people | Drawn m² | Need m² | Drawn ÷ need | Use avg / peak | Per 100k | People per venue | Declared vs model | Std venues | 1 in N buildings | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Restaurant or cafe (7 rooms) | `{"people":2500,"walkMinutes":15}` | restaurants / neighbourhood | 2,500 | 1,728 | 1,736 | 1.00 | 60% / 90% | 231 | 432 | +479% | 5.76 | 4 | catchment +479% vs model; drawn = need ±3% |
| Workroom, study desks (4 rooms) | `{"people":15300,"walkMinutes":15}` | cowork / none in model; beyond a 5-min walk | 15,300 | 1,544 | 1,640 | 0.94 | 93% / 140% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Branch library (4 rooms) | `"neighbourhood"` | libraries / neighbourhood | 41,109 | 1,544 | 1,434 | 1.08 | 56% / 84% | 2.43 | 41,109 | +0% | 1.03 | 343 |  |
| Community hall and workshop (4 rooms) | `{"people":11300,"walkMinutes":15}` | community-halls / neighbourhood | 11,300 | 1,498 | 1,548 | 0.97 | 52% / 78% | 21.9 | 4,568 | +147% | 1.50 | 38 | catchment +147% vs model |
| District conservatory (about 0.5 ha under glass in a 2 ha garden) (4 rooms) | `{"people":30000,"walkMinutes":15}` | glasshouse / district | 30,000 | 968 | 971 | 1.00 | 60% / 120% | 0.219 | 456,765 | −93% | 0.05 | 3,806 | catchment −93% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Community hall and workshop (4 rooms) | `{"people":6100,"walkMinutes":15}` | community-halls / neighbourhood | 6,100 | 835 | 836 | 1.00 | 50% / 75% | 21.9 | 4,568 | +34% | 0.84 | 38 | catchment +34% vs model; drawn = need ±3% |
| Restaurant or cafe (4 rooms) | `{"people":1200,"walkMinutes":5}` | restaurants / neighbourhood | 1,200 | 835 | 833 | 1.00 | 60% / 90% | 231 | 432 | +178% | 2.78 | 4 | catchment +178% vs model; drawn = need ±3% |
| Clinic, 12 clinicians (3 rooms) | `{"people":11300,"walkMinutes":15}` | clinics / neighbourhood | 11,300 | 772 | 773 | 1.00 | 75% / 90% | 6.84 | 14,616 | −23% | 0.77 | 122 | drawn = need ±3% |
| Music practice and band rooms (2 rooms) | `{"level":"urban","people":66000}` | music / none in model; beyond a 5-min walk | 66,000 | 772 | 742 | 1.04 | 87% / 130% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Games room, screen den (2 rooms) | `{"people":9000,"walkMinutes":15}` | games / none in model; beyond a 5-min walk | 9,000 | 772 | 828 | 0.93 | 95% / 142% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Quiet hall | `{"people":2300,"walkMinutes":5}` | worship / neighbourhood | 2,300 | 772 | 795 | 0.97 | 82% / 99% | 43.2 | 2,315 | −1% | 0.96 | 19 | drawn = need ±3% |
| Restaurant or cafe (3 rooms) | `{"people":1100,"walkMinutes":5}` | restaurants / neighbourhood | 1,100 | 772 | 764 | 1.01 | 59% / 89% | 231 | 432 | +155% | 2.57 | 4 | catchment +155% vs model; drawn = need ±3% |
| Studio (dance, yoga, sprung floor) and rehearsal room (2 rooms) | `{"people":43600,"walkMinutes":15}` | studio / none in model; beyond a 5-min walk | 43,600 | 726 | 701 | 1.04 | 83% / 124% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Gym (2 rooms) | `{"people":26400,"walkMinutes":15}` | gym / none in model; beyond a 5-min walk | 26,400 | 726 | 800 | 0.91 | 97% / 145% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment |
| Playhouse, 400 seats (immersive venue) (2 rooms) | `{"people":15000,"walkMinutes":15}` | theatres / neighbourhood | 15,000 | 634 | 618 | 1.03 | 83% / 83% | 2.43 | 41,109 | −64% | 0.25 | 343 | catchment −64% vs model; drawn = need ±3% |
| Branch library (2 rooms) | `{"people":13900,"walkMinutes":15}` | libraries / neighbourhood | 13,900 | 484 | 485 | 1.00 | 60% / 90% | 2.43 | 41,109 | −66% | 0.32 | 343 | catchment −66% vs model; drawn = need ±3% |
| Music practice and band rooms (2 rooms) | `{"people":36000,"walkMinutes":15}` | music / none in model; beyond a 5-min walk | 36,000 | 418 | 419 | 1.00 | 88% / 131% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Climbing hall (2 rooms) | `{"level":"neighbourhood","people":63000}` | canyon-park / neighbourhood (by bike) | 63,000 | 418 | 414 | 1.01 | 60% / 107% | 0.329 | 304,167 | −79% | 0.21 | 2,535 | catchment −79% vs model; neighbourhood level reached by bike (15 min); drawn = need ±3% |
| Branch library (2 rooms) | `{"people":12000,"walkMinutes":15}` | libraries / neighbourhood | 12,000 | 418 | 419 | 1.00 | 60% / 90% | 2.43 | 41,109 | −71% | 0.28 | 343 | catchment −71% vs model; drawn = need ±3% |
| Playhouse, 400 seats (immersive venue) (2 rooms) | `{"people":10000,"walkMinutes":15}` | theatres / neighbourhood | 10,000 | 418 | 412 | 1.01 | 84% / 84% | 2.43 | 41,109 | −76% | 0.17 | 343 | catchment −76% vs model; drawn = need ±3% |
| District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | `{"people":13000,"walkMinutes":15}` | glasshouse / district | 13,000 | 418 | 421 | 0.99 | 60% / 121% | 0.219 | 456,765 | −97% | 0.02 | 3,806 | catchment −97% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Studio (dance, yoga, sprung floor) and rehearsal room (2 rooms) | `{"people":22000,"walkMinutes":15}` | studio / none in model; beyond a 5-min walk | 22,000 | 366 | 374 | 0.98 | 83% / 124% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Community hall and workshop (2 rooms) | `{"people":2300,"walkMinutes":15}` | community-halls / neighbourhood | 2,300 | 311 | 315 | 0.99 | 51% / 76% | 21.9 | 4,568 | −50% | 0.31 | 38 | catchment −50% vs model; drawn = need ±3% |
| Sky studio | `{"people":16000,"walkMinutes":15}` | studio / none in model; beyond a 5-min walk | 16,000 | 276 | 279 | 0.99 | 80% / 120% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Planetarium | `{"people":49700,"walkMinutes":15}` | cinema / none in model; beyond a 5-min walk | 49,700 | 259 | 254 | 1.02 | 87% / 130% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Bike kitchen | `{"people":1850,"walkMinutes":5}` | community-halls / neighbourhood | 1,850 | 253 | 253 | 1.00 | 50% / 75% | 21.9 | 4,568 | −59% | 0.25 | 38 | catchment −59% vs model; drawn = need ±3% |
| Star lounge | `{"people":2700,"walkMinutes":5}` | lounge / none in model; within a 5-min walk | 2,700 | 225 | 237 | 0.95 | 88% / 132% | – | – | – | – | – | no services type: catchment unchecked |

### family (233 residents, 54 households): 13 open venues, 7,820 m²

| Venue | Declared serves | Model type / level | Catchment people | Drawn m² | Need m² | Drawn ÷ need | Use avg / peak | Per 100k | People per venue | Declared vs model | Std venues | 1 in N buildings | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Playground (5 rooms) | `{"people":4400,"walkMinutes":5}` | playgrounds / neighbourhood | 4,400 | 1,966 | 1,929 | 1.02 | 49% / 98% | 43.8 | 2,281 | +93% | 1.97 | 10 | catchment +93% vs model; drawn = need ±3% |
| Primary school, 450 pupils (4 rooms) | `{"people":1100,"walkMinutes":5}` | primary-schools / neighbourhood | 1,100 | 1,572 | 1,536 | 1.02 | 98% / 98% | 23.3 | 4,296 | −74% | 0.26 | 18 | catchment −74% vs model; drawn = need ±3% |
| Community hall and workshop (4 rooms) | `{"people":5000,"walkMinutes":15}` | community-halls / neighbourhood | 5,000 | 685 | 685 | 1.00 | 50% / 75% | 21.9 | 4,568 | +9% | 0.69 | 20 | drawn = need ±3% |
| Restaurant or cafe (3 rooms) | `{"people":970,"walkMinutes":5}` | restaurants / neighbourhood | 970 | 674 | 674 | 1.00 | 60% / 90% | 231 | 432 | +125% | 2.25 | 2 | catchment +125% vs model; drawn = need ±3% |
| Nursery, 80 children (4 rooms) | `{"people":780,"walkMinutes":5}` | nurseries / neighbourhood | 780 | 524 | 500 | 1.05 | 95% / 95% | 42.8 | 2,339 | −67% | 0.35 | 10 | catchment −67% vs model |
| Clinic, 12 clinicians (7 rooms) | `{"people":6700,"walkMinutes":15}` | clinics / neighbourhood | 6,700 | 460 | 458 | 1.00 | 75% / 90% | 6.84 | 14,616 | −54% | 0.46 | 63 | catchment −54% vs model; drawn = need ±3% |
| 25 m pool hall (2 rooms) | `{"people":4300,"walkMinutes":15}` | pools / neighbourhood | 4,300 | 399 | 398 | 1.00 | 60% / 120% | 3.7 | 27,000 | −84% | 0.16 | 116 | catchment −84% vs model; drawn = need ±3% |
| The Loft | `{"people":3900,"walkMinutes":15}` | games / none in model; within a 5-min walk | 3,900 | 393 | 381 | 1.03 | 81% / 121% | – | – | – | – | – | no services type: catchment unchecked |
| Roof café and winter room | `{"people":540,"walkMinutes":5}` | restaurants / neighbourhood | 540 | 374 | 375 | 1.00 | 60% / 90% | 231 | 432 | +25% | 1.25 | 2 | drawn = need ±3% |
| Branch library (2 rooms) | `{"people":8500,"walkMinutes":15}` | libraries / neighbourhood | 8,500 | 300 | 296 | 1.01 | 59% / 89% | 2.43 | 41,109 | −79% | 0.20 | 176 | catchment −79% vs model; drawn = need ±3% |
| The corner café | `"neighbourhood"` | restaurants / neighbourhood | 432 | 300 | 300 | 1.00 | 60% / 90% | 231 | 432 | +0% | 1.00 | 2 | drawn = need ±3% |
| Parents’ workroom | `{"people":650,"walkMinutes":15}` | cowork / none in model; within a 5-min walk | 650 | 86 | 100 | 0.86 | 71% / 107% | – | – | – | – | – | no services type: catchment unchecked |
| Swap shop | `{"people":1300,"walkMinutes":5}` | grocery / neighbourhood | 1,300 | 86 | 84 | 1.02 | 59% / 82% | 21.9 | 4,568 | −72% | 0.29 | 20 | catchment −72% vs model; drawn = need ±3% |

### elder (72 residents, 32 households): 12 open venues, 4,570 m²

| Venue | Declared serves | Model type / level | Catchment people | Drawn m² | Need m² | Drawn ÷ need | Use avg / peak | Per 100k | People per venue | Declared vs model | Std venues | 1 in N buildings | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | `{"people":28000,"walkMinutes":15}` | glasshouse / district | 28,000 | 904 | 906 | 1.00 | 60% / 120% | 0.219 | 456,765 | −94% | 0.05 | 6,344 | catchment −94% vs model; ABOVE NEIGHBOURHOOD (district); drawn = need ±3% |
| Community hall and workshop (4 rooms) | `{"people":6300,"walkMinutes":15}` | community-halls / neighbourhood | 6,300 | 864 | 863 | 1.00 | 50% / 75% | 21.9 | 4,568 | +38% | 0.86 | 63 | catchment +38% vs model; drawn = need ±3% |
| Restaurant or cafe (3 rooms) | `{"people":900,"walkMinutes":5}` | restaurants / neighbourhood | 900 | 621 | 625 | 0.99 | 60% / 91% | 231 | 432 | +108% | 2.07 | 6 | catchment +108% vs model; drawn = need ±3% |
| Clinic, 12 clinicians (7 rooms) | `{"people":8200,"walkMinutes":15}` | clinics / neighbourhood | 8,200 | 564 | 561 | 1.01 | 75% / 89% | 6.84 | 14,616 | −44% | 0.56 | 203 | catchment −44% vs model; drawn = need ±3% |
| Bath house (7 rooms) | `"neighbourhood"` | thermal-baths / neighbourhood | 41,109 | 399 | 380 | 1.05 | 57% / 103% | 2.43 | 41,109 | +0% | 0.80 | 571 |  |
| Playground (2 rooms) | `{"people":700,"walkMinutes":5}` | playgrounds / neighbourhood | 700 | 302 | 307 | 0.99 | 51% / 101% | 43.8 | 2,281 | −69% | 0.30 | 32 | catchment −69% vs model; drawn = need ±3% |
| Café | `{"people":300,"walkMinutes":5}` | restaurants / neighbourhood | 300 | 207 | 208 | 1.00 | 60% / 90% | 231 | 432 | −31% | 0.69 | 6 | catchment −31% vs model; drawn = need ±3% |
| Library | `{"walkMinutes":5}` | libraries / neighbourhood | 5,522 | 207 | 193 | 1.08 | 56% / 84% | 2.43 | 41,109 | −87% | 0.14 | 571 | catchment −87% vs model |
| Corner shop and swap room | `{"people":2400,"walkMinutes":5}` | grocery / neighbourhood | 2,400 | 156 | 156 | 1.00 | 60% / 84% | 21.9 | 4,568 | −47% | 0.52 | 63 | catchment −47% vs model; drawn = need ±3% |
| Dance studio | `{"people":8100,"walkMinutes":15}` | studio / none in model; beyond a 5-min walk | 8,100 | 156 | 154 | 1.01 | 72% / 108% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |
| Winter room | `{"people":1100,"walkMinutes":5}` | lounge / none in model; within a 5-min walk | 1,100 | 104 | 106 | 0.98 | 77% / 116% | – | – | – | – | – | no services type: catchment unchecked; drawn = need ±3% |
| Music room | `{"people":6400,"walkMinutes":15}` | music / none in model; beyond a 5-min walk | 6,400 | 86 | 88 | 0.98 | 75% / 113% | – | – | – | – | – | no services type: catchment unchecked; district-scale catchment; drawn = need ±3% |

### Summary of part 1

| Measure | Count |
|---|---|
| Open venues (validator rows) in the four buildings | 80 |
| … sized with the services model / with the time budget (no services type) | 58 / 22 |
| Drawn within ±1% of the area the declared catchment needs | 37 |
| Drawn within ±3% | 56 |
| Drawn within ±5% | 64 |
| Validator band allows (0.85 to 1.25 × need); venues outside ±5% | 16 |
| Services venues whose average-day use is the model's target utilisation ±1.5 points | 43 of 58 |
| … of which exactly 60% average / 90% peak (restaurants, branch libraries, pools, conservatories, halls at util 0.6, peak × 1.5) | 15 |
| Services venues whose declared catchment differs from the model's people per venue by more than 25% | 48 of 58 |
| Venues above neighbourhood level (district conservatory, thermal bath with gardens) | 7 |
| Neighbourhood-level venues whose catchment is 15 minutes by bike (climbing hall) | 2 |
| Time-budget venues claiming more people than a 5-minute walk holds | 17 |

The Trefoil's planetarium is typed `cinema` (time budget), but the services model has a planetarium: dark-sky / district, "Planetarium and roof observatory", 0.05479 per 100,000 = one per 1,825,151 people, catchment 30 minutes by transit; one per 15,210 buildings of 120 people.

| Lead's example | Catchment | How it was produced | Model people per venue | Residents of the building | Catchment ÷ residents |
|---|---|---|---|---|---|
| trefoil: Planetarium | 49,700 | `{"people":49700,"walkMinutes":15}` → time budget, no services type | – | 120 | 414× |
| trefoil: Branch library (4 rooms) | 41,109 | `"neighbourhood"` → services model | 41,109 | 120 | 343× |
| crescent: Climbing hall (2 rooms) | 141,000 | `{"level":"neighbourhood","people":141000}` → services model | 304,167 | 120 | 1,175× |
| crescent: Bath house (3 rooms) | 49,700 | `{"people":49700,"walkMinutes":15}` → services model | 41,109 | 120 | 414× |

## Part 2. Double counting

If every building hosted the same open rooms, each building's residents would be served by their own building, and everything else is surplus. `times over` = people the drawn rooms serve at the model's target use (drawn ÷ need per head, the validator's `fillsAt`), summed over the rooms of that type, ÷ the building's residents. The ratio does not depend on the size of the neighbourhood: a 5-minute walk at the reference density (5,522 people) holds 46 Crescents or Trefoils, 24 Family buildings or 77 Elder houses, and each of them would supply the same multiple.

| Venue type | crescent (120 people) | trefoil (120 people) | family (233 people) | elder (72 people) |
|---|---|---|---|---|
| (cinema: no services type) | 397× | 476× |  |  |
| (cowork: no services type) | 77× | 137× | 4× |  |
| (games: no services type) | 111× | 79× | 21× |  |
| (gym: no services type) | 136× | 228× |  |  |
| (lounge: no services type) | 10× | 26× |  | 20× |
| (music: no services type) | 492× | 975× |  | 118× |
| (studio: no services type) | 549× | 827× |  | 157× |
| canyon-park | 1,186× | 529× |  |  |
| clinics | 84× | 94× | 29× | 115× |
| community-halls | 169× | 176× | 21× | 88× |
| glasshouse | 371× | 357× |  | 388× |
| grocery | 65× |  | 6× | 33× |
| libraries | 390× | 584× | 37× | 83× |
| nurseries |  |  | 4× |  |
| playgrounds |  |  | 19× | 10× |
| pools | 91× |  | 19× |  |
| primary-schools |  |  | 5× |  |
| restaurants | 56× | 40× | 8× | 17× |
| theatres | 122× | 213× |  |  |
| thermal-baths | 716× |  |  | 599× |
| worship | 10× | 19× |  |  |
| **all open rooms (area-weighted)** | **207×** | **170×** | **14×** | **175×** |

### City-wide: open space implied by the buildings against the services model

Services model, self-consistent city (`cityWithServices`): 19,410 km² of city land and **3,335 km² of service and recreation land** (the "3,335 km²"). That figure is `count × landHa`: only venues on their own land. Every venue the model puts inside a building (restaurants, clinics, nurseries, halls, branch libraries, pool halls, bath houses, climbing halls) has `landHa = 0` and is **not in it**, so the 3,335 km² cannot be compared with floor area directly. The audit converts with `count × areaHa` (the model's whole-venue area, an upper bound) and with an indoor floor estimate (`areaHa − landHa` where the model gives a yard; courts, fields, playgrounds, parks and greenways count 0; parks are left out of both). Counts here are the self-consistent city's, so coverage-bound venues are about 17% more numerous than in Part 1.

| Floor or land | Whole-venue km² | m²/hh | Indoor km² | Indoor m²/hh |
|---|---|---|---|---|
| Venues of the types open rooms stand in for (VENUE_OF), neighbourhood level | 1,622 | 11.8 | 1,033 | 7.5 |
| … the same types at district, city and regional level | 1,304 | 9.5 | 501 | 3.7 |
| All other venue types except parks (stadiums, zoos, hospitals, universities, secondary schools, greenways …) | 2,613 | 19.1 | 1,753 | 12.8 |
| **All venues except parks** | **5,539** | **40.4** | **3,287** | **24.0** |
| Service and recreation land (the 3,335 km², for reference; land, not floor) | 3,335 | 24.3 |  |  |
| If every household lived in a building like **crescent**: its open rooms × 137.1 M households | 23,381 | 170.5 | 23,381 | 170.5 |
| If every household lived in a building like **trefoil**: its open rooms × 137.1 M households | 21,888 | 159.6 | 21,888 | 159.6 |
| If every household lived in a building like **family**: its open rooms × 137.1 M households | 19,853 | 144.8 | 19,853 | 144.8 |
| If every household lived in a building like **elder**: its open rooms × 137.1 M households | 19,580 | 142.8 | 19,580 | 142.8 |
| Commons budget, 185.81 m² × 137.1 M households | 25,475 | 185.8 | 25,475 | 185.8 |

Open rooms of 142.8–170.5 m² per household against the model's neighbourhood venues of the same types: **12.1–14.4× over** on whole-venue area, **18.9–22.6× over** on indoor floor. Against every venue in the model except parks, 3.5–4.2× (whole) and 6.0–7.1× (indoor).

Per type, the model's neighbourhood venues (central demand, self-consistent city):

| Type | Venue | Count | Whole venue m² | Indoor m² | People per venue | Indoor floor km² | Indoor m² per household | Indoor m² per person |
|---|---|---|---|---|---|---|---|---|
| canyon-park | Climbing hall | 1,124 | 2,000 | 2,000 | 304,093 | 2.2 | 0.02 | 0.01 |
| thermal-baths | Bath house | 9,974 | 500 | 500 | 34,269 | 5.0 | 0.04 | 0.01 |
| playgrounds | Playground | 149,830 | 1,000 | 0 | 2,281 | 0.0 | 0.00 | 0.00 |
| sports | Court (ball court, tennis, pickleball) | 234,110 | 600 | 0 | 1,460 | 0.0 | 0.00 | 0.00 |
| pools | 25 m pool hall | 12,659 | 2,500 | 2,500 | 27,001 | 31.6 | 0.23 | 0.09 |
| libraries | Branch library | 9,974 | 1,500 | 1,500 | 34,269 | 15.0 | 0.11 | 0.04 |
| primary-schools | Primary school, 450 pupils | 89,767 | 6,000 | 3,000 | 3,808 | 269.3 | 1.96 | 0.79 |
| nurseries | Nursery, 80 children | 146,120 | 1,500 | 1,500 | 2,339 | 219.2 | 1.60 | 0.64 |
| clinics | Clinic, 12 clinicians | 23,385 | 1,000 | 1,000 | 14,616 | 23.4 | 0.17 | 0.07 |
| grocery | Corner grocer | 89,767 | 300 | 300 | 3,808 | 26.9 | 0.20 | 0.08 |
| restaurants | Restaurant or cafe | 791,204 | 300 | 300 | 432 | 237.4 | 1.73 | 0.69 |
| community-halls | Community hall and workshop | 89,767 | 1,000 | 1,000 | 3,808 | 89.8 | 0.65 | 0.26 |
| worship | Hall of worship or quiet, 300 seats | 147,620 | 800 | 600 | 2,315 | 88.6 | 0.65 | 0.26 |
| theatres | Playhouse, 400 seats (immersive venue) | 9,974 | 2,500 | 2,500 | 34,269 | 24.9 | 0.18 | 0.07 |

## Part 3. Per household type: residents' own need and the fair share of open venue floor

Model neighbourhood-level venue floor of the VENUE_OF types (classes A–C of Part 5, central demand): indoor 1.59 m² per person for everyone's venues plus 7.85 m² per child under 15 for nurseries and primary schools (whole-venue area: 4.44 and 14.59, with school yards and playgrounds). Children under 15 are taken as 18.2% of residents (src/data/services.js). A household's fair share = people × the first + children × the second. Residents' need is `tierReport().residents` (programmeReport at HIGH with `absolute: true`, the validator's own figure) summed over room groups; "low" is the same rooms at the low scenario.

| Building | People per household | Residents' need, low m²/hh | Residents' need, HIGH m²/hh | … of which guest suites | Residents' rooms drawn m²/hh | Fair share of venue floor, indoor m²/hh | Fair share, whole venue m²/hh | Open rooms drawn m²/hh | Open ÷ fair share (indoor) |
|---|---|---|---|---|---|---|---|---|---|
| crescent | 1.00 | 7.3 | 14.1 | 8.8 | 14.6 | 1.59 | 4.44 | 170.5 | 107× |
| trefoil | 1.00 | 14.1 | 21.1 | 8.8 | 23.7 | 1.59 | 4.44 | 159.6 | 100× |
| family | 4.31 (2.31 children) | 34.7 | 42.2 | 9.1 | 40.1 | 25.05 | 52.93 | 144.8 | 6× |
| elder | 2.25 | 21.0 | 27.6 | 8.8 | 41.5 | 3.59 | 9.99 | 142.8 | 40× |

## Part 4. Rationale schedules against the validator; venue labels

Claimed figures are parsed from the "Schedule" table of each docs/homes/<id>.md (line numbers given); computed figures are `validateBuilding(b).model.schedule` (`total` and `perHousehold`). A claim matches when it equals the computed figure rounded to the precision it is written in (±half a unit in its last place).

| Building | Figure | Where | Claimed | Computed | Verdict |
|---|---|---|---|---|---|
| crescent | private (m² per household) | line 25 | 419.04 | 419.04 | matches |
| crescent | commons (m² per household) | line 26 | 185.14 | 185.14 | matches |
| crescent | commonsResidents (m² per household) | line 26 | 14.6 | 14.60 | matches |
| crescent | commonsOpen (m² per household) | line 26 | 170.5 | 170.54 | matches |
| crescent | circulation (m² per household) | line 27 | 150.4 | 150.35 | **MISMATCH** (0.05) |
| crescent | overhead (m² per household) | line 28 | 70.0 | 70.00 | matches |
| crescent | gia (m² per household) | line 29 | 824.5 | 824.53 | matches |
| trefoil | private (total m²) | line 35 | 50,112 | 50,112.00 | matches |
| trefoil | private (m² per household) | line 35 | 417.60 | 417.60 | matches |
| trefoil | commons (total m²) | line 36 | 22,006 | 22,006.07 | matches |
| trefoil | commons (m² per household) | line 36 | 183.38 | 183.38 | matches |
| trefoil | commonsResidents (total m²) | line 37 | 2,848 | 2,848.31 | matches |
| trefoil | commonsResidents (m² per household) | line 37 | 23.7 | 23.74 | matches |
| trefoil | commonsOpen (total m²) | line 38 | 19,158 | 19,157.76 | matches |
| trefoil | commonsOpen (m² per household) | line 38 | 159.6 | 159.65 | matches |
| trefoil | circulation (total m²) | line 39 | 28,785 | 28,784.64 | matches |
| trefoil | circulation (m² per household) | line 39 | 239.9 | 239.87 | matches |
| trefoil | overhead (total m²) | line 40 | 1,656 | 1,655.96 | matches |
| trefoil | overhead (m² per household) | line 40 | 13.8 | 13.80 | matches |
| trefoil | gia (total m²) | line 41 | 102,559 | 102,558.66 | matches |
| trefoil | gia (m² per household) | line 41 | 854.7 | 854.66 | matches |
| family | private (total m²) | line 124 | 22,576 | 22,576.32 | matches |
| family | private (m² per household) | line 124 | 418.08 | 418.08 | matches |
| family | commons (total m²) | line 125 | 9,984 | 9,983.68 | matches |
| family | commons (m² per household) | line 125 | 184.88 | 184.88 | matches |
| family | commonsResidents (total m²) | line 125 | 2,164 | 2,164.16 | matches |
| family | commonsResidents (m² per household) | line 125 | 40.1 | 40.08 | matches |
| family | commonsOpen (total m²) | line 125 | 7,820 | 7,819.52 | matches |
| family | commonsOpen (m² per household) | line 125 | 144.8 | 144.81 | matches |
| family | circulation (total m²) | line 128 | 8,256 | 8,255.76 | matches |
| family | circulation (m² per household) | line 128 | 152.9 | 152.88 | matches |
| family | overhead (total m²) | line 129 | 2,446 | 2,446.20 | matches |
| family | overhead (m² per household) | line 129 | 45.3 | 45.30 | matches |
| family | gia (total m²) | line 130 | 43,262 | 43,261.96 | matches |
| family | gia (m² per household) | line 130 | 801.2 | 801.15 | **MISMATCH** (0.05) |
| family | summary line | text | 13 venues, about 8,500 | 13 venues, 8,500 (this building hosts 13 open venues serving about 8,500 neighbours) | matches |
| elder | private (total m²) | line 125 | 13,378.6 | 13,378.56 | matches |
| elder | private (m² per household) | line 125 | 418.08 | 418.08 | matches |
| elder | commons (total m²) | line 126 | 5,899.2 | 5,899.17 | matches |
| elder | commons (m² per household) | line 126 | 184.35 | 184.35 | matches |
| elder | circulation (total m²) | line 127 | 6,642.1 | 6,642.09 | matches |
| elder | circulation (m² per household) | line 127 | 207.57 | 207.57 | matches |
| elder | overhead (total m²) | line 128 | 749.0 | 748.98 | matches |
| elder | overhead (m² per household) | line 128 | 23.41 | 23.41 | matches |
| elder | gia (total m²) | line 129 | 26,668.8 | 26,668.80 | matches |
| elder | gia (m² per household) | line 129 | 833.4 | 833.40 | matches |
| elder | summary line | text | 12 venues, about 41,000 | 12 venues, 41,109 (this building hosts 12 open venues serving about 41,000 neighbours) | matches |

2 mismatch(es).

"Enclosed gross" on the pages and in the rationales is the schedule's `gia` = private + commons + circulation + overhead, and `circulation` includes the roofed but open-air decks and galleries (`openCirculation`). The truly enclosed figure is lower:

| Building | Labelled "enclosed gross" m²/hh | of which open-air circulation | Enclosed, without open-air circulation | Check: private + commons + circulation + overhead |
|---|---|---|---|---|
| crescent | 824.5 | 43.3 | 781.2 | 824.5 |
| trefoil | 854.7 | 22.7 | 831.9 | 854.7 |
| family | 801.1 | 20.3 | 780.8 | 801.1 |
| elder | 833.4 | 97.2 | 736.2 | 833.4 |

### Venue labels: the services model's standard venue name printed for a fraction of a venue

`tierReport` sets `label = dem.venueName` (src/homes/tiers.js line 237), and `openDemand` takes `venueName` from `h.name`, the hierarchy row in src/data/services.js (`L('neighbourhood', 'Primary school, 450 pupils', …)` at line 315, `'Nursery, 80 children'` at line 331). The page (`tierHtml`, the small line under each venue) and check.mjs (`tierText`, any pooled venue) print it whatever the catchment. Every services venue whose label names a capacity different from what is drawn:

| Building | Room(s) | Label printed | Drawn m² | Standard venue m² | Fraction of a standard venue | Drawn holds (at the model's m² per place) | Declared catchment |
|---|---|---|---|---|---|---|---|
| crescent | 25 m pool hall (4 rooms) | 25 m pool hall | 1,008 | 2,500 | 0.40 | 484 visits a day | 10,800 |
| crescent | District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 1,008 | 20,000 | 0.05 | 76 visits a day | 31,000 |
| crescent | Clinic, 12 clinicians (2 rooms) | Clinic, 12 clinicians | 691 | 1,000 | 0.69 | 8 clinicians | 10,000 |
| crescent | Playhouse, 400 seats (immersive venue) (2 rooms) | Playhouse, 400 seats (immersive venue) | 605 | 2,500 | 0.24 | 97 seats | 15,700 |
| crescent | Quiet room | Hall of worship or quiet, 300 seats | 432 | 800 | 0.54 | 162 seats | 1,250 |
| crescent | Kitchen garden under glass | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 432 | 20,000 | 0.02 | 32 visits a day | 13,300 |
| trefoil | District conservatory (about 0.5 ha under glass in a 2 ha garden) (4 rooms) | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 968 | 20,000 | 0.05 | 73 visits a day | 30,000 |
| trefoil | Clinic, 12 clinicians (3 rooms) | Clinic, 12 clinicians | 772 | 1,000 | 0.77 | 9 clinicians | 11,300 |
| trefoil | Quiet hall | Hall of worship or quiet, 300 seats | 772 | 800 | 0.96 | 289 seats | 2,300 |
| trefoil | Playhouse, 400 seats (immersive venue) (2 rooms) | Playhouse, 400 seats (immersive venue) | 634 | 2,500 | 0.25 | 101 seats | 15,000 |
| trefoil | Playhouse, 400 seats (immersive venue) (2 rooms) | Playhouse, 400 seats (immersive venue) | 418 | 2,500 | 0.17 | 67 seats | 10,000 |
| trefoil | District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 418 | 20,000 | 0.02 | 31 visits a day | 13,000 |
| family | Primary school, 450 pupils (4 rooms) | Primary school, 450 pupils | 1,572 | 6,000 | 0.26 | 118 pupils | 1,100 |
| family | Nursery, 80 children (4 rooms) | Nursery, 80 children | 524 | 1,500 | 0.35 | 28 children | 780 |
| family | Clinic, 12 clinicians (7 rooms) | Clinic, 12 clinicians | 460 | 1,000 | 0.46 | 6 clinicians | 6,700 |
| family | 25 m pool hall (2 rooms) | 25 m pool hall | 399 | 2,500 | 0.16 | 192 visits a day | 4,300 |
| elder | District conservatory (about 0.5 ha under glass in a 2 ha garden) (2 rooms) | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 904 | 20,000 | 0.05 | 68 visits a day | 28,000 |
| elder | Clinic, 12 clinicians (7 rooms) | Clinic, 12 clinicians | 564 | 1,000 | 0.56 | 7 clinicians | 8,200 |

## Part 5. Numbers behind the recommended rule

Expected venues per building = people in the building ÷ the model's people per venue (PER100K in src/data/services.js, reference density). A building hosts a type as a matter of course only when that is near 1 or more; below that, only one building in N can.

| Type | Level | Standard venue | People per venue | Venues per 72 people | Venues per 120 people | Venues per 233 people | Venues per 5,522 people | Indoor m² | Class |
|---|---|---|---|---|---|---|---|---|---|
| restaurants | neighbourhood | Restaurant or cafe | 432 | 0.17 | 0.28 | 0.54 | 12.78 | 300 | A |
| sports | neighbourhood | Court (ball court, tennis, pickleball) | 1,460 | 0.05 | 0.08 | 0.16 | 3.78 | 0 | B |
| playgrounds | neighbourhood | Playground | 2,281 | 0.03 | 0.05 | 0.10 | 2.42 | 0 | B |
| worship | neighbourhood | Hall of worship or quiet, 300 seats | 2,315 | 0.03 | 0.05 | 0.10 | 2.39 | 600 | B |
| nurseries | neighbourhood | Nursery, 80 children | 2,339 | 0.03 | 0.05 | 0.10 | 2.36 | 1,500 | B |
| sports | district | Full-size field | 3,407 | 0.02 | 0.04 | 0.07 | 1.62 | 0 | B |
| primary-schools | neighbourhood | Primary school, 450 pupils | 4,296 | 0.02 | 0.03 | 0.05 | 1.29 | 3,000 | B |
| grocery | neighbourhood | Corner grocer | 4,568 | 0.02 | 0.03 | 0.05 | 1.21 | 300 | B |
| community-halls | neighbourhood | Community hall and workshop | 4,568 | 0.02 | 0.03 | 0.05 | 1.21 | 1,000 | B |
| clinics | neighbourhood | Clinic, 12 clinicians | 14,616 | 0.00 | 0.01 | 0.02 | 0.38 | 1,000 | C |
| secondary-schools | district | Secondary school, 1,200 pupils | 24,272 | 0.00 | 0.00 | 0.01 | 0.23 | 5,000 | D |
| pools | neighbourhood | 25 m pool hall | 26,998 | 0.00 | 0.00 | 0.01 | 0.20 | 2,500 | C |
| thermal-baths | neighbourhood | Bath house | 41,102 | 0.00 | 0.00 | 0.01 | 0.13 | 500 | C |
| libraries | neighbourhood | Branch library | 41,102 | 0.00 | 0.00 | 0.01 | 0.13 | 1,500 | C |
| grocery | district | Market hall | 41,102 | 0.00 | 0.00 | 0.01 | 0.13 | 4,000 | D |
| theatres | neighbourhood | Playhouse, 400 seats (immersive venue) | 41,102 | 0.00 | 0.00 | 0.01 | 0.13 | 2,500 | C |
| universities | district | College, 5,000 students | 149,903 | 0.00 | 0.00 | 0.00 | 0.04 | 20,000 | D |
| hospitals | district | District hospital, 400 beds | 251,193 | 0.00 | 0.00 | 0.00 | 0.02 | 30,000 | D |
| canyon-park | neighbourhood | Climbing hall | 304,136 | 0.00 | 0.00 | 0.00 | 0.02 | 2,000 | C |
| pools | district | Aquatics centre (50 m and leisure pools) | 359,971 | 0.00 | 0.00 | 0.00 | 0.02 | 15,000 | D |
| libraries | district | District library | 430,108 | 0.00 | 0.00 | 0.00 | 0.01 | 6,000 | D |
| theatres | district | Concert hall or opera, 2,000 seats | 442,674 | 0.00 | 0.00 | 0.00 | 0.01 | 15,000 | D |
| glasshouse | district | District conservatory (about 0.5 ha under glass in a 2 ha garden) | 456,830 | 0.00 | 0.00 | 0.00 | 0.01 | 20,000 | D |
| thermal-baths | district | Thermal bath with gardens | 456,830 | 0.00 | 0.00 | 0.00 | 0.01 | 20,000 | D |
| universities | regional | University, 30,000 students | 599,520 | 0.00 | 0.00 | 0.00 | 0.01 | 300,000 | D |
| hospitals | regional | Medical centre, 1,200 beds | 1,130,327 | 0.00 | 0.00 | 0.00 | 0.00 | 100,000 | D |
| glasshouse | regional | Kew-scale botanical garden with climate houses | 3,513,703 | 0.00 | 0.00 | 0.00 | 0.00 | 1,300,000 | D |
| thermal-baths | regional | Hot-spring resort (Therme Erding scale) | 3,513,703 | 0.00 | 0.00 | 0.00 | 0.00 | 450,000 | D |
| libraries | city | Central library | 3,513,703 | 0.00 | 0.00 | 0.00 | 0.00 | 20,000 | D |
| canyon-park | regional | Canyon and whitewater park | 9,124,088 | 0.00 | 0.00 | 0.00 | 0.00 | 5,000,000 | D |

- A. inside one building (≤ 1,000 people per venue)
- B. on the block: one or more per 5-minute walk
- C. neighbourhood civic building (one per 15-minute walk or wider)
- D. district or city civic building

A block = the people within a 5-minute walk (5,522). Its venues of classes A and B (model, reference density):

| Type | Level | Venues per block | Indoor m² per block | Open ground m² per block |
|---|---|---|---|---|
| restaurants | neighbourhood | 12.78 | 3,835 | 0 |
| sports | neighbourhood | 3.78 | 0 | 2,269 |
| playgrounds | neighbourhood | 2.42 | 0 | 2,421 |
| worship | neighbourhood | 2.39 | 1,431 | 477 |
| nurseries | neighbourhood | 2.36 | 3,541 | 0 |
| sports | district | 1.62 | 0 | 12,966 |
| primary-schools | neighbourhood | 1.29 | 3,857 | 3,857 |
| grocery | neighbourhood | 1.21 | 363 | 0 |
| community-halls | neighbourhood | 1.21 | 1,209 | 0 |

Block total: 14,236 m² of indoor venue floor for 5,522 people = 2.58 m² per person (reference-density counts; Part 3 uses the self-consistent city's).

Per household: what sits inside the residential building under the rule, and what sits elsewhere (indoor floor, m² per household, central demand; residents' rooms at HIGH):

| Household | Residents' rooms (need at HIGH) | Open rooms: block share, classes A+B | **Inside the building** | Class C civic (15-min walk) | Class D civic (district, city) | Open ground (courts, playgrounds, fields) | Commons budget | Budget less inside |
|---|---|---|---|---|---|---|---|---|
| one-person (Crescent, HIGH) | 14.1 | 1.3 | **15.4** | 0.3 | 2.5 | 3.5 | 185.8 | 170.4 |
| one-person (Trefoil, HIGH) | 21.1 | 1.3 | **22.4** | 0.3 | 2.5 | 3.5 | 185.8 | 163.4 |
| family (Family building, 4.31 people, 2.31 children) | 42.2 | 23.8 | **66.0** | 1.3 | 10.8 | 30.5 | 185.8 | 119.8 |
| older (Elder house, 2.25 people) | 27.6 | 2.9 | **30.5** | 0.7 | 5.7 | 7.8 | 185.8 | 155.3 |

