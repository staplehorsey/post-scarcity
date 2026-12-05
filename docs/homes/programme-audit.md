# Programme audit: do the shared rooms fit the people?

Written by the space-programming analyst, 4 December 2026. The buildings were **not edited**; this is the maths the architects resize against.
Regenerate every table below with `node src/homes/audit-programme.mjs`. The method, formulas, constants and sources are in
`src/homes/SCHEMA.md` ("Space programming") and `src/homes/programme.js` (`SOURCES`, and `{ value, unit, src, kind }` on every constant).

## The question

Looking at the Movers' club floor of the young people's tower, the user saw a changing room (225 m²) about the size of the baths and sauna
(259 m²) and asked for room sizes grounded in "the amount of space needed for each of these things given the populations involved", with
use raised for a world where work looks very different.

## Short answers

1. **The changing room is about twice too big, and the baths are the smaller problem.** By Sport England's own method a changing room
   follows the *throughput* of the wet rooms, not their floor area. For the floor as drawn (pool hall 484 m², warm baths and sauna 259 m²,
   strength studio 225 m², bouldering 259 m²) and residents who live upstairs, it comes to 24 places, **112 m²**, against 225 m² drawn.
   For a public pool with nobody arriving in a robe the same rooms would want 58 places, 270 m²: the drawn room is sized like a
   municipal leisure centre's. For the people who actually live in the tower (two swimmers and one bather at the peak hour) one
   accessible changing room of 12 m² would do.
2. **Every building draws far more shared room than its residents' hours can use.** At central demand the residents' own use
   asks for **10 m² per household in the young people's tower, 47 m² in the family building and 11 m² in the older people's house**,
   against a budget of 185.81 m². Taking the rooms as they are drawn (many small rooms, each with a minimum size) the figures are
   15%, 26% and 22% of the budget. A ceiling test says the same thing without any time-use data: all 120 residents of the tower out
   of their homes at the same moment with 10 m² each is 1,200 m², and the tower has 22,141 m² of commons.
3. **So 2,000 sq ft per household is more than the maths asks for, in every group**: about 18 times for one-person households, 4
   times for families, 17 times for older couples at central demand (12, 3.5 and 12 times at high). The budget is per household
   whatever its size, so it is most out of scale where households are smallest. It fits only if the rooms serve people from outside:
   the tower's 484 m² pool hall is in use at design density with about 20,000 people behind it, and the Playhouse's 400 places need
   a catchment of about 26,000.
4. **Within each building the proportions are off in a consistent way**: workshops, cafés, dining rooms, music rooms, clinics and
   single-purpose rooms on each floor are over-provided relative to the hours people spend in them; guest suites in the tower are
   under-provided; play space for children is the one large room type that the standard supports at close to its drawn size.

What follows is the evidence. Read the caveats in "What could not be sourced" before quoting any single number.

## How the numbers are made

    peak users = P x share doing it that day x visits x (hours per visit / 16 open hours) x peak factor     (mean at the busiest hour)
    design users = 95th percentile of a Poisson with that mean
    need = max(minimum room, design users x m² per user + fixed, with its store)

- **P** is the people the room serves. No room in the four buildings declares `serves` yet, so it is inferred: a room of 100 m² or
  less on a floor of homes serves that floor; wet rooms, children's rooms and anything larger serve the building; the Playhouse
  serves the catchment that fills its largest room.
- **Hours** are the American Time Use Survey 2025 by age group, with paid work cut to 50% / 20% / 10% of today (low / central /
  high) and the freed hours re-spent the way people who do not work spend theirs (the table below).
- **m² per user** and **minimums** come from design guidance (Sport England, BB103, EYFS, the GLA play standard, HBN 11-01, the IBC
  occupant load table and others).
- **Need** is the absolute answer. **Fair share** takes the area the building actually draws and spreads it over the rooms in
  proportion to their demand, never below a room's minimum: it is the corrected size if the 185.81 m² budget is kept. A room is
  called too small against need and too big against its fair share.

## Time budget (hours per day)

| Group | Activity | Today | Low | Central | High | Share doing it on a day, today -> central | Hours for those who do, central |
|---|---|---|---|---|---|---|---|
| Young adults living alone | work | 4.34 | 2.17 | 0.87 | 0.43 | 47% -> 9% | 9.15 |
| Young adults living alone | sport | 0.35 | 0.41 | 0.69 | 0.84 | 24% -> 33% | 2.08 |
| Young adults living alone | social | 0.56 | 0.63 | 1.13 | 1.38 | 30% -> 42% | 2.66 |
| Young adults living alone | eat | 1.13 | 1.20 | 1.24 | 1.25 | 94% -> 95% | 1.30 |
| Young adults living alone | cook | 0.54 | 0.70 | 0.80 | 0.83 | 57% -> 69% | 1.16 |
| Young adults living alone | read | 0.15 | 0.27 | 0.50 | 0.65 | 12% -> 22% | 2.27 |
| Young adults living alone | games | 0.97 | 1.12 | 1.63 | 1.92 | 34% -> 44% | 3.72 |
| Young adults living alone | tv | 1.95 | 2.80 | 1.95 | 1.46 | 64% -> 64% | 3.04 |
| Young adults living alone | make | 0.05 | 0.05 | 0.10 | 0.12 | 3% -> 4% | 2.30 |
| Young adults living alone | music | 0.03 | 0.03 | 0.06 | 0.07 | 2% -> 3% | 2.07 |
| Young adults living alone | arts | 0.05 | 0.06 | 0.11 | 0.14 | 2% -> 3% | 3.60 |
| Young adults living alone | garden | 0.14 | 0.19 | 0.21 | 0.22 | 9% -> 11% | 2.02 |
| Young adults living alone | volunteer | 0.06 | 0.13 | 0.17 | 0.18 | 4% -> 6% | 2.66 |
| Young adults living alone | religious | 0.07 | 0.14 | 0.18 | 0.19 | 7% -> 11% | 1.62 |
| Young adults living alone | education | 0.57 | 0.57 | 0.57 | 0.57 | 10% -> 10% | 5.91 |
| Young adults living alone | housework | 0.42 | 0.62 | 0.37 | 0.08 | 31% -> 27% | 1.35 |
| Young adults living alone | grooming | 0.69 | 0.69 | 0.69 | 0.69 | 81% -> 81% | 0.85 |
| Parents with children at home | work | 4.15 | 2.08 | 0.83 | 0.42 | 46% -> 9% | 8.95 |
| Parents with children at home | sport | 0.35 | 0.40 | 0.69 | 0.84 | 24% -> 33% | 2.07 |
| Parents with children at home | social | 0.61 | 0.67 | 1.18 | 1.43 | 31% -> 43% | 2.72 |
| Parents with children at home | eat | 1.21 | 1.27 | 1.31 | 1.32 | 97% -> 95% | 1.38 |
| Parents with children at home | cook | 0.91 | 1.08 | 1.19 | 1.22 | 74% -> 84% | 1.41 |
| Parents with children at home | read | 0.17 | 0.28 | 0.52 | 0.68 | 13% -> 22% | 2.33 |
| Parents with children at home | games | 0.55 | 0.69 | 1.22 | 1.51 | 25% -> 38% | 3.22 |
| Parents with children at home | tv | 1.72 | 2.54 | 1.72 | 1.29 | 60% -> 60% | 2.85 |
| Parents with children at home | make | 0.04 | 0.05 | 0.09 | 0.12 | 3% -> 4% | 2.27 |
| Parents with children at home | music | 0.03 | 0.03 | 0.06 | 0.07 | 2% -> 3% | 2.05 |
| Parents with children at home | arts | 0.05 | 0.06 | 0.11 | 0.14 | 2% -> 3% | 3.56 |
| Parents with children at home | garden | 0.13 | 0.15 | 0.17 | 0.17 | 8% -> 9% | 1.80 |
| Parents with children at home | volunteer | 0.11 | 0.17 | 0.20 | 0.22 | 5% -> 7% | 2.95 |
| Parents with children at home | religious | 0.12 | 0.18 | 0.22 | 0.23 | 9% -> 12% | 1.80 |
| Parents with children at home | education | 0.29 | 0.29 | 0.29 | 0.29 | 7% -> 7% | 4.20 |
| Parents with children at home | childcare | 1.20 | 1.20 | 1.20 | 1.20 | 32% -> 32% | 3.80 |
| Parents with children at home | housework | 0.60 | 0.79 | 0.45 | 0.09 | 37% -> 28% | 1.61 |
| Parents with children at home | grooming | 0.65 | 0.65 | 0.65 | 0.65 | 79% -> 79% | 0.83 |
| Older people | work | 0.70 | 0.35 | 0.14 | 0.07 | 19% -> 4% | 3.68 |
| Older people | sport | 0.31 | 0.31 | 0.42 | 0.61 | 22% -> 26% | 1.61 |
| Older people | social | 0.56 | 0.57 | 0.74 | 1.07 | 30% -> 34% | 2.16 |
| Older people | eat | 1.38 | 1.39 | 1.40 | 1.40 | 99% -> 95% | 1.47 |
| Older people | cook | 0.98 | 1.00 | 1.02 | 1.02 | 76% -> 78% | 1.30 |
| Older people | read | 0.54 | 0.56 | 0.66 | 0.86 | 23% -> 25% | 2.61 |
| Older people | games | 0.45 | 0.48 | 0.67 | 1.06 | 23% -> 28% | 2.40 |
| Older people | tv | 4.31 | 4.45 | 4.31 | 3.24 | 96% -> 95% | 4.54 |
| Older people | make | 0.05 | 0.05 | 0.07 | 0.10 | 3% -> 4% | 1.96 |
| Older people | music | 0.03 | 0.03 | 0.04 | 0.06 | 2% -> 2% | 1.76 |
| Older people | arts | 0.06 | 0.06 | 0.08 | 0.12 | 2% -> 3% | 3.06 |
| Older people | garden | 0.26 | 0.27 | 0.27 | 0.27 | 12% -> 12% | 2.28 |
| Older people | volunteer | 0.19 | 0.20 | 0.20 | 0.21 | 7% -> 7% | 2.96 |
| Older people | religious | 0.20 | 0.22 | 0.22 | 0.22 | 12% -> 12% | 1.81 |
| Older people | education | 0.01 | 0.01 | 0.01 | 0.01 | 2% -> 2% | 0.96 |
| Older people | housework | 0.77 | 0.80 | 0.41 | 0.08 | 42% -> 23% | 1.82 |
| Older people | grooming | 0.67 | 0.67 | 0.67 | 0.67 | 80% -> 80% | 0.84 |

## The solver: a balanced programme from the people alone

### single: 120 one-person households

Budget 22,297 m² (185.81 x 120). The programme needs **1,204 m²** at central demand (517 low, 1,827 high): **10.0 m² per household**, 5% of the budget. Ceiling test: every resident out of their home at once with 10 m² each is 1,200 m².

| Room | People there at the peak hour (mean) | Designed for | m² | Set by | In the programme? |
|---|---|---|---|---|---|
| Restaurant or dining hall | 5.62 | 10 people | 30 | minimum | yes |
| Shared kitchen (cooking together) | 2.60 | 5 people | 30 | minimum | yes |
| Café, bar, tea house | 3.39 | 7 people | 25 | minimum | yes |
| Lounge, sitting room, winter garden | 3.39 | 7 people | 20 | demand | yes |
| Gym | 0.71 | 2 people | 25 | minimum | yes |
| Shared laundry | 4.80 | 5 washer and dryer pairs | 30 | demand | yes |
| Workshop, makerspace, studio | 0.68 | 2 people | 50 | minimum | yes |
| Workroom, study desks | 1.47 | 4 people | 40 | demand | yes |
| Library, reading and homework rooms | 1.49 | 4 people | 20 | minimum | yes |
| Guest suites | 13.81 | 14 suites | 490 | demand | yes |
| Music practice and band rooms | 0.48 | 2 people | 8 | minimum | no: under half a person at the peak |
| Studio (dance, yoga, sprung floor) and rehearsal room | 0.31 | 1 people | 81 | minimum | no: under half a person at the peak |
| Games room, screen den | 2.94 | 6 people | 28 | demand | yes |
| Quiet room | 0.80 | 2 people | 15 | minimum | yes |
| Glasshouse and growing beds | 0.85 | 3 people | 30 | demand | yes |
| Sauna and steam | 0.15 | 1 people | 8 | minimum | no: under half a person at the peak |
| Hot and cold pools | 0.22 | 1 people | 40 | minimum | no: under half a person at the peak |
| Big room, hall for meetings and parties | 1.65 | 2 people | 60 | minimum | no: under half a person at the peak |
| Bouldering and climbing | 0.07 | 1 people | 60 | minimum | no: under half a person at the peak |
| Cinema, screening room | 0.41 | 2 people | 30 | minimum | no: under half a person at the peak |
| Treatment rooms (massage, hair, feet) | 0.13 | 1 people | 16 | demand | no: under half a person at the peak |
| Swimming pool hall | 0.62 | 2 people | 160 | minimum | yes |
| Ball court | 0.69 | 2 people | 168 | minimum | yes |
| Black box, studio theatre, hall | 1.90 | 2 people | 153 | demand | no: under half a person at the peak |
| Clinic rooms | 0.09 | 1 rooms | 24 | demand | no: under half a person at the peak |
| Changing, showers, lockers (linked) | | 1 places | 12 | ratio | yes |
| Kitchen for the dining room (linked) | |  | 31 | ratio | yes |

### family: 54 households, 233 people

Budget 10,034 m² (185.81 x 54). The programme needs **2,513 m²** at central demand (2,365 low, 2,862 high): **46.5 m² per household**, 25% of the budget. Ceiling test: every resident out of their home at once with 10 m² each is 2,330 m².

| Room | People there at the peak hour (mean) | Designed for | m² | Set by | In the programme? |
|---|---|---|---|---|---|
| Play: parks, soft play, sky parks | 125.00 | 125 children | 1,250 | demand | yes |
| Nursery | 17.36 | 18 children | 66 | demand | yes |
| School and teaching rooms | 48.61 | 49 children | 101 | demand | yes |
| Restaurant or dining hall | 11.05 | 17 people | 30 | minimum | yes |
| Shared kitchen (cooking together) | 4.47 | 8 people | 37 | demand | yes |
| Lounge, sitting room, winter garden | 5.53 | 10 people | 28 | demand | yes |
| Library, reading and homework rooms | 1.77 | 4 people | 20 | minimum | yes |
| Shared laundry | 2.70 | 3 washer and dryer pairs | 18 | demand | yes |
| Guest suites | 6.21 | 7 suites | 245 | demand | yes |
| Café, bar, tea house | 5.53 | 10 people | 25 | minimum | yes |
| Workshop, makerspace, studio | 1.31 | 3 people | 50 | minimum | yes |
| Big room, hall for meetings and parties | 3.19 | 4 people | 60 | minimum | no: under half a person at the peak |
| Music practice and band rooms | 0.91 | 3 people | 8 | demand | yes |
| Gym | 1.51 | 4 people | 25 | minimum | yes |
| Glasshouse and growing beds | 0.94 | 3 people | 30 | demand | yes |
| Workroom, study desks | 1.52 | 4 people | 40 | demand | yes |
| Games room, screen den | 5.08 | 9 people | 42 | demand | yes |
| Studio (dance, yoga, sprung floor) and rehearsal room | 0.66 | 2 people | 81 | minimum | yes |
| Ball court | 1.46 | 4 people | 168 | minimum | yes |
| Swimming pool hall | 1.33 | 3 people | 160 | minimum | yes |
| Quiet room | 2.06 | 5 people | 15 | minimum | yes |
| Clinic rooms | 0.17 | 1 rooms | 24 | demand | no: under half a person at the peak |
| Bouldering and climbing | 0.16 | 1 people | 60 | minimum | no: under half a person at the peak |
| Sauna and steam | 0.31 | 1 people | 8 | minimum | no: under half a person at the peak |
| Hot and cold pools | 0.47 | 2 people | 40 | minimum | no: under half a person at the peak |
| Cinema, screening room | 0.78 | 2 people | 30 | minimum | yes |
| Treatment rooms (massage, hair, feet) | 0.20 | 1 people | 16 | demand | no: under half a person at the peak |
| Black box, studio theatre, hall | 3.66 | 4 people | 156 | demand | no: under half a person at the peak |
| Changing, showers, lockers (linked) | | 2 places | 12 | ratio | yes |
| Kitchen for the dining room (linked) | |  | 32 | ratio | yes |

### elder: 32 households, 72 people

Budget 5,946 m² (185.81 x 32). The programme needs **356 m²** at central demand (285 low, 508 high): **11.1 m² per household**, 6% of the budget. Ceiling test: every resident out of their home at once with 10 m² each is 720 m².

| Room | People there at the peak hour (mean) | Designed for | m² | Set by | In the programme? |
|---|---|---|---|---|---|
| Restaurant or dining hall | 3.82 | 7 people | 30 | minimum | yes |
| Lounge, sitting room, winter garden | 1.34 | 3 people | 15 | minimum | yes |
| Café, bar, tea house | 1.34 | 3 people | 25 | minimum | yes |
| Clinic rooms | 0.13 | 1 rooms | 24 | demand | no: under half a person at the peak |
| Gym | 0.26 | 1 people | 25 | minimum | no: under half a person at the peak |
| Guest suites | 3.68 | 4 suites | 140 | demand | yes |
| Library, reading and homework rooms | 1.18 | 3 people | 20 | minimum | yes |
| Glasshouse and growing beds | 0.65 | 2 people | 30 | minimum | yes |
| Shared kitchen (cooking together) | 1.98 | 5 people | 30 | minimum | yes |
| Workshop, makerspace, studio | 0.30 | 1 people | 50 | minimum | no: under half a person at the peak |
| Quiet room | 0.59 | 2 people | 15 | minimum | yes |
| Treatment rooms (massage, hair, feet) | 0.09 | 1 people | 16 | demand | no: under half a person at the peak |
| Big room, hall for meetings and parties | 0.85 | 1 people | 60 | minimum | no: under half a person at the peak |
| Hot and cold pools | 0.08 | 1 people | 40 | minimum | no: under half a person at the peak |
| Sauna and steam | 0.05 | 1 people | 8 | minimum | no: under half a person at the peak |
| Shared laundry | 0.49 | 1 washer and dryer pairs | 12 | minimum | no: under half a person at the peak |
| Music practice and band rooms | 0.21 | 1 people | 8 | minimum | no: under half a person at the peak |
| Studio (dance, yoga, sprung floor) and rehearsal room | 0.11 | 1 people | 81 | minimum | no: under half a person at the peak |
| Games room, screen den | 0.73 | 2 people | 20 | minimum | yes |
| Swimming pool hall | 0.23 | 1 people | 160 | minimum | no: under half a person at the peak |
| Workroom, study desks | 0.14 | 1 people | 20 | minimum | no: under half a person at the peak |
| Cinema, screening room | 0.18 | 1 people | 30 | minimum | no: under half a person at the peak |
| Ball court | 0.25 | 1 people | 168 | minimum | no: under half a person at the peak |
| Bouldering and climbing | 0.03 | 0 people | 60 | minimum | no: under half a person at the peak |
| Black box, studio theatre, hall | 0.97 | 1 people | 152 | demand | no: under half a person at the peak |
| Kitchen for the dining room (linked) | |  | 31 | ratio | yes |


## The user's example: the Movers' club floor (single, level 28)

120 residents, central demand; the floor is taken to serve the whole tower.

| Room | Drawn m² | People at the peak hour (mean / design) | Need m² | Fair share of the tower's commons m² | Reading |
|---|---|---|---|---|---|
| The pool (hall) | 484 | 0.6 / 2 | 160 (a learner tank; 375 for 25 m x 4 lanes) | 584 | about right as the tower's one pool; it is the minimum, not the bathers, that sets its size |
| Warm baths and sauna | 259 | 0.2 / 1 | 40 | 181 | 1.4 times its share: oversized |
| Sauna (roof) | 63 | 0.15 / 1 | 8 | 39 | 1.6 times its share, and no changing or shower beside it |
| Strength and sprung studio + The gym | 225 + 484 | 0.7 / 2 | 25 | 630 | fits |
| Bouldering room | 259 | 0.07 / 1 | 60 | 60 | 4.3 times: one climber in fourteen hours, unless the cohort is climbers |
| **Changing** | **225** | | **12** for the people; **112** for the rooms as drawn (24 places); 102 at fair-share sizes (22 places) | | **2.0 times too big** |

Changing arithmetic for the rooms as drawn (Sport England, Swimming Pools, Table 7; residents' shares are assumptions):

- pool: 484 m² of hall is about 275 m² of water, 92 bathers at 3 m² each; half change here; 0.75 h each; 4.5 changes per place per hour: 13.6 places
- warm baths and sauna: 49 people (its declared occupancy); half change here; 1 h each: 5.4 places
- strength studio: 45 people, 35% change here, 0.8 h: 4.4 places; bouldering: 49 people, 35%, 1.5 h: 2.5 places
- 25.9 places x 1.1 for places out of use = 29 places, 135 m², on these round figures; the validator, which measures the water from the
  tanks drawn where it can and caps each room at its declared occupancy, gets 24 places, 112 m² at 4.65 m² per place. Either way the
  room drawn is 1.7 to 2 times the size.

Corrected proportions for this floor, keeping the budget: changing about **100 to 110 m²** (not 225), baths and sauna about **180 m²**
(not 259), bouldering **60 m²** unless a climbing cohort is declared. Changing then stands at about 0.6 of the baths, not 0.9.

If the Movers' neighbourhood really is a cohort of athletes, declare it: with `affinity: 10` (ten times the average rate of sport)
the pool has 6 swimmers at the peak hour and 11 at design, the gym needs 60 m², the baths 5 people; the pool hall is still the
minimum size and the changing room for those people is about 25 m² (5 places).


## The buildings as drawn

Each row is the rooms of one kind that serve the same people, pooled.

### The Pinwheel (single)

120 households, 120 people. Commons drawn: 22,141 m² (184.5 m² per household). Demand of the residents in the rooms as drawn: 2,225 m² central (1,966 low, 2,782 high) in rooms with a standard, plus 1,205 m² drawn in rooms with none: **14% / 15% / 18% of the 185.81 m² budget** (low / central / high). Generosity: the rooms sized by hours of use are drawn at 177 times their demand.

| Room | Serves | At the peak | Need m² (low / central / high) | Fair share of what is drawn m² | Drawn m² | Drawn / need | Drawn / share | Verdict |
|---|---|---|---|---|---|---|---|---|
| Workshop, makerspace, studio (8 rooms) | the building: 120 households, 120 people (inferred) | 2 people | 50 / 50 / 50 | 646 | 2,678 | 53.6x | 4.14x | far too big |
| Restaurant or dining hall (9 rooms) | the building: 120 households, 120 people (inferred) | 10 people | 30 / 30 / 30 | 1,380 | 2,609 | 87.0x | 1.89x | oversized |
| Shared kitchen (cooking together) (11 rooms) | the building: 120 households, 120 people (inferred) | 5 people | 30 / 30 / 37 | 2,136 | 2,501 | 83.4x | 1.17x | fits |
| Café, bar, tea house (6 rooms) | the building: 120 households, 120 people (inferred) | 7 people | 25 / 25 / 25 | 833 | 1,774 | 71.0x | 2.13x | far too big |
| Lounge, sitting room, winter garden (19 rooms) | the building: 120 households, 120 people (inferred) | 7 people | 15 / 20 / 22 | 1,672 | 1,532 | 78.5x | 0.92x | fits |
| Library, reading and homework rooms (5 rooms) | the building: 120 households, 120 people (inferred) | 4 people | 20 / 20 / 20 | 953 | 1,094 | 54.7x | 1.15x | fits |
| Gym (2 rooms) | the building: 120 households, 120 people (inferred) | 2 people | 25 / 25 / 25 | 630 | 708 | 28.3x | 1.12x | fits |
| Glasshouse | the building: 120 households, 120 people (inferred) | 3 people | 30 / 30 / 30 | 1,507 | 484 | 16.1x | 0.32x | fits |
| Game and code den | the building: 120 households, 120 people (inferred) | 6 people | 23 / 28 / 33 | 2,410 | 484 | 17.3x | 0.20x | fits |
| Music practice and band rooms (2 rooms) | the building: 120 households, 120 people (inferred) | 2 people | 8 / 8 / 8 | 226 | 484 | 60.5x | 2.14x | far too big |
| The pool | the building: 120 households, 120 people (inferred) | 2 people | 160 / 160 / 160 | 584 | 484 | 3.0x | 0.83x | fits |
| Quiet room (2 rooms) | the building: 120 households, 120 people (inferred) | 2 people | 15 / 15 / 15 | 392 | 449 | 30.0x | 1.15x | fits |
| Workroom, study desks (2 rooms) | the building: 120 households, 120 people (inferred) | 4 people | 70 / 40 / 20 | 2,603 | 449 | 11.2x | 0.17x | fits |
| Laundry in the sun (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 washer and dryer pairs | 12 / 12 / 12 | 12 | 63 | 5.3x | 5.28x | far too big |
| Nap room (on each of 5 floors) | this floor: 3 homes, 3 people (inferred) | 0 people | 15 / 15 / 15 | 15 | 63 | 4.2x | 4.22x | far too big |
| Sun room (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 people | 15 / 15 / 15 | 56 | 63 | 4.2x | 1.14x | fits |
| Tea kitchen (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 people | 15 / 15 / 15 | 56 | 63 | 4.2x | 1.14x | fits |
| Long breakfast (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 people | 15 / 15 / 15 | 56 | 63 | 4.2x | 1.14x | fits |
| Breakfast room (on each of 5 floors) | this floor: 5 homes, 5 people (inferred) | 1 people | 15 / 15 / 15 | 70 | 63 | 4.2x | 0.91x | fits |
| Laundry café (on each of 5 floors) | this floor: 5 homes, 5 people (inferred) | 1 washer and dryer pairs | 12 / 12 / 12 | 12 | 63 | 5.3x | 5.28x | far too big |
| Paper room (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 0 people | 20 / 20 / 20 | 32 | 63 | 3.2x | 1.99x | oversized |
| Mending table (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 0 people | 20 / 20 / 20 | 87 | 63 | 3.2x | 0.73x | fits |
| Games table (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 people | 20 / 20 / 20 | 80 | 63 | 3.2x | 0.79x | fits |
| Listening room (on each of 5 floors) | this floor: 4 homes, 4 people (inferred) | 1 people | 15 / 15 / 15 | 56 | 63 | 4.2x | 1.14x | fits |
| Screen den (on each of 5 floors) | this floor: 3 homes, 3 people (inferred) | 1 people | 20 / 20 / 20 | 60 | 63 | 3.2x | 1.05x | fits |
| Guest suites (7 rooms) | the building: 120 households, 120 people (inferred) | 14 suites | 210 / 490 / 1,050 | 490 | 302 | 0.6x | 0.62x | undersized |
| Black box | the building: 120 households, 120 people (inferred) | 2 people | 153 / 153 / 155 | 654 | 259 | 1.7x | 0.40x | fits |
| Warm baths and sauna | the building: 120 households, 120 people (inferred) | 1 people | 40 / 40 / 40 | 181 | 259 | 6.5x | 1.43x | oversized |
| Clinic and physio | the building: 120 households, 120 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 259 | 10.8x | 10.80x | far too big |
| Bouldering room | the building: 120 households, 120 people (inferred) | 1 people | 60 / 60 / 60 | 60 | 259 | 4.3x | 4.29x | far too big |
| Sauna | the building: 120 households, 120 people (inferred) | 1 people | 8 / 8 / 8 | 39 | 63 | 7.9x | 1.63x | oversized |

Not judged (9 rooms, 1,205 m²): Parcel hall and library of things (no standard); The pantry (no standard); Tool crib (no standard); Materials library (no standard); Pan store (no standard); Cable store (no standard); Kit lockers (no standard); Changing (linked); Tool shed (no standard).

| Linked ratio | Floor | For | Needs m² | Drawn m² | Verdict |
|---|---|---|---|---|---|
| Kitchen to dining seats | The Table | Supper room (225 m2), The Long table (380 m2) | 50 | 363 | fits |
| Kitchen to dining seats | Makers’ club | Table for 24 (259 m2) | 34 | 225 | fits |
| Kitchen to dining seats | Cooks’ and hosts’ club | Two tables for twelve (225 m2), The supper club (484 m2), Table for 24 (259 m2) | 43 | 968 | fits |
| Kitchen to dining seats | Players’ and night owls’ club | Table for 24 (259 m2) | 34 | 225 | fits |
| Changing to the pools, sauna and gym it serves | Movers’ club | Bouldering room (259 m2), Strength and sprung studio (225 m2), The pool (484 m2), Warm baths and sauna (259 m2) | 112 (24 places) | 225 | far too big |
| Kitchen to dining seats | Movers’ club | Table for 24 (259 m2) | 34 | 225 | fits |
| Kitchen to dining seats | Growers’ club and the quiet floor | Table for 24 (259 m2) | 34 | 225 | fits |
| Changing to the pools, sauna and gym it serves | The roof | Sauna (63 m2) | 33 (7 places) | 0 | far too small |
| Foyer and bar to seats | Building | largest audience 49 | 49 | 962 | fits |

### The Courtyard cluster (family)

54 households, 233 people. Commons drawn: 9,968 m² (184.6 m² per household). Demand of the residents in the rooms as drawn: 2,111 m² central (1,974 low, 2,465 high) in rooms with a standard, plus 535 m² drawn in rooms with none: **25% / 26% / 30% of the 185.81 m² budget** (low / central / high). Generosity: the rooms sized by hours of use are drawn at 28 times their demand.

| Room | Serves | At the peak | Need m² (low / central / high) | Fair share of what is drawn m² | Drawn m² | Drawn / need | Drawn / share | Verdict |
|---|---|---|---|---|---|---|---|---|
| Play: parks, soft play, sky parks (10 rooms) | the building: 54 households, 233 people (inferred) | 125 children | 1,250 / 1,250 / 1,250 | 1,250 | 2,688 | 2.2x | 2.15x | fits |
| Lounge, sitting room, winter garden (2 rooms) | the building: 54 households, 233 people (inferred) | 10 people | 20 / 28 / 31 | 439 | 618 | 22.1x | 1.41x | oversized |
| Café, bar, tea house (2 rooms) | the building: 54 households, 233 people (inferred) | 10 people | 25 / 25 / 25 | 219 | 524 | 21.0x | 2.40x | far too big |
| School and teaching rooms (3 rooms) | the building: 54 households, 233 people (inferred) | 49 children | 101 / 101 / 101 | 101 | 449 | 4.4x | 4.43x | far too big |
| Kickabout hall | the building: 54 households, 233 people (inferred) | 4 people | 168 / 168 / 168 | 1,607 | 393 | 2.3x | 0.24x | fits |
| Climbing and bounce hall | the building: 54 households, 233 people (inferred) | 1 people | 60 / 60 / 60 | 60 | 393 | 6.6x | 6.55x | far too big |
| Learner pool | the building: 54 households, 233 people (inferred) | 3 people | 160 / 160 / 160 | 200 | 300 | 1.9x | 1.50x | oversized |
| Guest suites (8 rooms) | the building: 54 households, 233 people (inferred) | 7 suites | 105 / 245 / 490 | 245 | 262 | 1.1x | 1.07x | fits |
| Nursery (2 rooms) | the building: 54 households, 233 people (inferred) | 18 children | 55 / 66 / 103 | 66 | 250 | 3.8x | 3.78x | far too big |
| Feast hall | the building: 54 households, 233 people (inferred) | 17 people | 30 / 30 / 36 | 437 | 225 | 7.5x | 0.51x | fits |
| Workshop | the building: 54 households, 233 people (inferred) | 3 people | 50 / 50 / 50 | 199 | 150 | 3.0x | 0.75x | fits |
| Homework library | the building: 54 households, 233 people (inferred) | 4 people | 20 / 20 / 20 | 183 | 150 | 7.5x | 0.82x | fits |
| Music room | the building: 54 households, 233 people (inferred) | 3 people | 8 / 8 / 8 | 69 | 150 | 18.7x | 2.16x | far too big |
| Glasshouse and seed room | the building: 54 households, 233 people (inferred) | 3 people | 30 / 30 / 30 | 266 | 150 | 5.0x | 0.56x | fits |
| The big room | the building: 54 households, 233 people (inferred) | 4 people | 60 / 60 / 60 | 139 | 150 | 2.5x | 1.08x | fits |
| Lounge, sitting room, winter garden (3 rooms) | this floor: 6 homes, 25 people (inferred) | 2 people | 15 / 15 / 15 | 47 | 144 | 9.6x | 3.03x | far too big |
| Lounge, sitting room, winter garden (3 rooms) | this floor: 8 homes, 35 people (inferred) | 3 people | 15 / 15 / 15 | 66 | 144 | 9.6x | 2.18x | far too big |
| Library, reading and homework rooms (2 rooms) | this floor: 8 homes, 35 people (inferred) | 1 people | 20 / 20 / 20 | 27 | 115 | 5.7x | 4.21x | far too big |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 8 homes, 35 people (inferred) | 3 people | 15 / 15 / 15 | 66 | 115 | 7.7x | 1.75x | oversized |
| Library, reading and homework rooms (2 rooms) | this floor: 4 homes, 17 people (inferred) | 1 people | 20 / 20 / 20 | 20 | 115 | 5.7x | 5.74x | far too big |
| Library, reading and homework rooms (2 rooms) | this floor: 4 homes, 17 people (inferred) | 1 people | 20 / 20 / 20 | 20 | 115 | 5.7x | 5.74x | far too big |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 8 homes, 35 people (inferred) | 3 people | 15 / 15 / 15 | 66 | 115 | 7.7x | 1.75x | oversized |
| Music practice room | this floor: 8 homes, 35 people (inferred) | 1 people | 8 / 8 / 8 | 10 | 86 | 10.8x | 8.24x | far too big |
| Music practice room | this floor: 8 homes, 35 people (inferred) | 1 people | 8 / 8 / 8 | 10 | 86 | 10.8x | 8.24x | far too big |
| Music practice room | this floor: 8 homes, 35 people (inferred) | 1 people | 8 / 8 / 8 | 10 | 86 | 10.8x | 8.24x | far too big |
| Parents' workroom | the building: 54 households, 233 people (inferred) | 4 people | 70 / 40 / 20 | 432 | 86 | 2.1x | 0.20x | fits |
| Baby clinic and weighing room | the building: 54 households, 233 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 86 | 3.6x | 3.58x | far too big |
| Baby room | this floor: 8 homes, 35 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 86 | 3.6x | 3.58x | far too big |
| Baby room | this floor: 8 homes, 35 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 86 | 3.6x | 3.58x | far too big |
| Baby room | this floor: 8 homes, 35 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 86 | 3.6x | 3.58x | far too big |
| Small gym | this floor: 4 homes, 17 people (inferred) | 1 people | 25 / 25 / 25 | 25 | 86 | 3.4x | 3.44x | far too big |
| Small gym | this floor: 4 homes, 17 people (inferred) | 1 people | 25 / 25 / 25 | 25 | 86 | 3.4x | 3.44x | far too big |
| Small gym | this floor: 4 homes, 17 people (inferred) | 1 people | 25 / 25 / 25 | 25 | 86 | 3.4x | 3.44x | far too big |
| Homework room | this floor: 8 homes, 35 people (inferred) | 1 people | 20 / 20 / 20 | 27 | 86 | 4.3x | 3.15x | far too big |
| Workroom | this floor: 4 homes, 17 people (inferred) | 1 people | 20 / 20 / 20 | 32 | 86 | 4.3x | 2.70x | far too big |
| Sleepover room | this floor: 4 homes, 17 people (inferred) | 1 suites | 35 / 35 / 35 | 35 | 86 | 2.5x | 2.46x | far too big |
| Sleepover room | this floor: 4 homes, 17 people (inferred) | 1 suites | 35 / 35 / 35 | 35 | 86 | 2.5x | 2.46x | far too big |
| Sleepover room | this floor: 6 homes, 25 people (inferred) | 1 suites | 35 / 35 / 70 | 35 | 86 | 2.5x | 2.46x | far too big |
| Parents' quiet room | the building: 54 households, 233 people (inferred) | 5 people | 15 / 15 / 15 | 163 | 86 | 5.7x | 0.53x | fits |
| Workroom | this floor: 6 homes, 25 people (inferred) | 1 people | 20 / 20 / 20 | 48 | 86 | 4.3x | 1.81x | oversized |
| Sewing and mending room | this floor: 4 homes, 17 people (inferred) | 1 people | 50 / 50 / 50 | 50 | 86 | 1.7x | 1.72x | oversized |
| Sewing and mending room | this floor: 4 homes, 17 people (inferred) | 1 people | 50 / 50 / 50 | 50 | 86 | 1.7x | 1.72x | oversized |
| Sewing and mending room | this floor: 4 homes, 17 people (inferred) | 1 people | 50 / 50 / 50 | 50 | 86 | 1.7x | 1.72x | oversized |
| Workroom | this floor: 8 homes, 35 people (inferred) | 1 people | 20 / 20 / 20 | 64 | 86 | 4.3x | 1.34x | oversized |
| Music practice room | this floor: 8 homes, 35 people (inferred) | 1 people | 8 / 8 / 8 | 10 | 86 | 10.7x | 8.24x | far too big |
| Baby room | this floor: 4 homes, 17 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 86 | 3.6x | 3.58x | far too big |
| Small gym | this floor: 4 homes, 17 people (inferred) | 1 people | 25 / 25 / 25 | 25 | 86 | 3.4x | 3.44x | far too big |
| Sleepover room | this floor: 8 homes, 35 people (inferred) | 1 suites | 35 / 35 / 70 | 35 | 86 | 2.5x | 2.46x | far too big |
| Sewing and mending room | this floor: 6 homes, 25 people (inferred) | 1 people | 50 / 50 / 50 | 50 | 86 | 1.7x | 1.72x | oversized |
| Workroom | this floor: 8 homes, 35 people (inferred) | 1 people | 20 / 20 / 20 | 64 | 86 | 4.3x | 1.34x | oversized |
| Feast kitchen | the building: 54 households, 233 people (inferred) | 8 people | 30 / 37 / 51 | 592 | 75 | 2.0x | 0.13x | fits |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 4 homes, 17 people (inferred) | 2 people | 15 / 15 / 15 | 32 | 58 | 3.8x | 1.79x | oversized |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 4 homes, 17 people (inferred) | 2 people | 15 / 15 / 15 | 32 | 58 | 3.8x | 1.79x | oversized |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 4 homes, 17 people (inferred) | 2 people | 15 / 15 / 15 | 32 | 58 | 3.8x | 1.79x | oversized |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 4 homes, 17 people (inferred) | 2 people | 15 / 15 / 15 | 32 | 58 | 3.8x | 1.79x | oversized |
| Lounge, sitting room, winter garden (2 rooms) | this floor: 8 homes, 35 people (inferred) | 3 people | 15 / 15 / 15 | 66 | 58 | 3.8x | 0.88x | fits |
| Reading room | this floor: 4 homes, 17 people (inferred) | 1 people | 20 / 20 / 20 | 20 | 29 | 1.4x | 1.44x | oversized |
| Reading room | this floor: 6 homes, 25 people (inferred) | 1 people | 20 / 20 / 20 | 20 | 29 | 1.4x | 1.44x | oversized |
| Reading room | this floor: 4 homes, 17 people (inferred) | 1 people | 20 / 20 / 20 | 20 | 29 | 1.4x | 1.44x | oversized |
| Reading room | this floor: 8 homes, 35 people (inferred) | 1 people | 20 / 20 / 20 | 27 | 29 | 1.4x | 1.06x | fits |

Not judged (4 rooms, 535 m²): Swap shop (no standard); Tool library (no standard); Toy and kit library (no standard); Changing village (linked).

| Linked ratio | Floor | For | Needs m² | Drawn m² | Verdict |
|---|---|---|---|---|---|
| Changing to the pools, sauna and gym it serves | Ground floor and court | Learner pool (300 m2) | 28 (6 places) | 150 | far too big |
| Kitchen to dining seats | Ground floor and court | Feast hall (225 m2) | 42 | 75 | fits |
| Store to hall, court or studio | Ground floor and court | The big room (150 m2) | 15 | 100 | fits |
| Store to hall, court or studio | Level 1 | Kickabout hall (393 m2) | 49 | 0 | far too small |

### The Garden house (elder)

32 households, 72 people. Commons drawn: 5,952 m² (186.0 m² per household). Demand of the residents in the rooms as drawn: 851 m² central (781 low, 991 high) in rooms with a standard, plus 486 m² drawn in rooms with none: **21% / 22% / 25% of the 185.81 m² budget** (low / central / high). Generosity: the rooms sized by hours of use are drawn at 97 times their demand.

| Room | Serves | At the peak | Need m² (low / central / high) | Fair share of what is drawn m² | Drawn m² | Drawn / need | Drawn / share | Verdict |
|---|---|---|---|---|---|---|---|---|
| Lounge, sitting room, winter garden (4 rooms, on each of 3 floors) | this floor: 8 homes, 18 people (inferred) | 1 people | 15 / 15 / 15 | 90 | 276 | 18.4x | 3.07x | far too big |
| Workshop, makerspace, studio (2 rooms) | the building: 32 households, 72 people (inferred) | 1 people | 50 / 50 / 50 | 154 | 484 | 9.7x | 3.14x | far too big |
| The Long Table | the building: 32 households, 72 people (inferred) | 7 people | 30 / 30 / 30 | 513 | 387 | 12.9x | 0.76x | fits |
| Lounge, sitting room, winter garden (4 rooms) | the building: 32 households, 72 people (inferred) | 3 people | 15 / 15 / 15 | 361 | 358 | 23.9x | 0.99x | fits |
| Lounge, sitting room, winter garden (5 rooms) | this floor: 8 homes, 18 people (inferred) | 1 people | 15 / 15 / 15 | 90 | 306 | 20.4x | 3.39x | far too big |
| Shared kitchen (cooking together) (2 rooms) | the building: 32 households, 72 people (inferred) | 5 people | 30 / 30 / 30 | 892 | 292 | 9.7x | 0.33x | fits |
| Guest suites (12 rooms) | the building: 32 households, 72 people (inferred) | 4 suites | 70 / 140 / 280 | 140 | 276 | 2.0x | 1.97x | oversized |
| Children’s corner and toy library | the building: 32 households, 72 people (inferred) | 0 children | 55 / 55 / 55 | 55 | 242 | 4.4x | 4.40x | far too big |
| The Street Room | the building: 32 households, 72 people (inferred) | 1 people | 60 / 60 / 60 | 125 | 242 | 4.0x | 1.93x | oversized |
| Music and dance room | the building: 32 households, 72 people (inferred) | 1 people | 8 / 8 / 8 | 54 | 242 | 30.2x | 4.49x | far too big |
| Warm pool | the building: 32 households, 72 people (inferred) | 1 people | 160 / 160 / 160 | 160 | 233 | 1.5x | 1.46x | oversized |
| Café | the building: 32 households, 72 people (inferred) | 3 people | 25 / 25 / 25 | 180 | 207 | 8.3x | 1.15x | fits |
| Physiotherapy gym | the building: 32 households, 72 people (inferred) | 1 people | 25 / 25 / 25 | 125 | 207 | 8.3x | 1.66x | oversized |
| Studio | the building: 32 households, 72 people (inferred) | 1 people | 20 / 20 / 20 | 138 | 207 | 10.4x | 1.50x | oversized |
| Treatment rooms (massage, hair, feet) (4 rooms) | the building: 32 households, 72 people (inferred) | 1 people | 16 / 16 / 16 | 142 | 190 | 11.9x | 1.34x | oversized |
| Clinic rooms (3 rooms) | the building: 32 households, 72 people (inferred) | 1 rooms | 24 / 24 / 24 | 24 | 167 | 7.0x | 6.96x | far too big |
| Hot and cold pools (2 rooms) | the building: 32 households, 72 people (inferred) | 1 people | 40 / 40 / 40 | 40 | 143 | 3.6x | 3.56x | far too big |
| Library | the building: 32 households, 72 people (inferred) | 3 people | 20 / 20 / 20 | 414 | 138 | 6.9x | 0.33x | fits |
| Glasshouse and growing beds (2 rooms) | the building: 32 households, 72 people (inferred) | 2 people | 30 / 30 / 30 | 629 | 121 | 4.0x | 0.19x | fits |
| Quiet room | the building: 32 households, 72 people (inferred) | 2 people | 15 / 15 / 15 | 159 | 95 | 6.3x | 0.60x | fits |
| Games room | the building: 32 households, 72 people (inferred) | 2 people | 20 / 20 / 20 | 328 | 69 | 3.5x | 0.21x | fits |
| Sauna | the building: 32 households, 72 people (inferred) | 1 people | 8 / 8 / 8 | 8 | 29 | 3.6x | 3.64x | far too big |

Not judged (10 rooms, 486 m²): Corner shop and swap room (no standard); Care room 1 (no standard); Care room 2 (no standard); Care room 3 (no standard); South-east robe room (linked); South-west robe room (linked); North-west robe room (linked); North-east robe room (linked); Changing Places room (linked); Sky bath: robe room (linked).

| Linked ratio | Floor | For | Needs m² | Drawn m² | Verdict |
|---|---|---|---|---|---|
| Kitchen to dining seats | Ground floor: the shared house | The Long Table (387 m2) | 44 | 292 | fits |
| Store to hall, court or studio | Ground floor: the shared house | The Street Room (242 m2) | 24 | 78 | fits |
| Changing to the pools, sauna and gym it serves | First floor: homes and the bath house | Hot pool and cold plunge (39 m2), Warm pool (233 m2), Sauna (29 m2) | 56 (12 places) | 136 | far too big |
| Changing to the pools, sauna and gym it serves | Roof: guest house, sky bath and gardens | Sky bath (104 m2) | 12 (2 places) | 69 | far too big |

### The Playhouse (playhouse)

A civic building: no households, no budget. 7,944 m² of rooms.

| Room | Serves | At the peak | Need m² (low / central / high) | Fair share of what is drawn m² | Drawn m² | Drawn / need | Drawn / share | Verdict |
|---|---|---|---|---|---|---|---|---|
| Black box, studio theatre, hall (81 rooms) | a catchment of 25,800 people (what it takes to fill its 400 places; declare catchment on the building) (inferred) | 400 people | 621 / 750 / 825 | 5,208 | 5,208 | 6.9x | 1.00x | fits |

Not judged (30 rooms, 2,736 m²): Cloak and mask room (serves the house); The Lantern Bar (serves the house); The Understudy (serves the house); The Long Table (serves the house); Kitchen (serves the house); Costume workshop (serves the house); Rehearsal room one (serves the house); Rehearsal room two (serves the house); Quiet room (serves the house); Scenic and prop workshop (serves the house); Wardrobe (linked); Dressing room A (linked); Dressing room B (linked); Green room (serves the house); ....

| Linked ratio | Floor | For | Needs m² | Drawn m² | Verdict |
|---|---|---|---|---|---|
| Kitchen to dining seats | Street floor: foyer, bar, restaurant, studio and workshops | The Long Table (230 m2) | 38 | 92 | fits |
| Store to hall, court or studio | Street floor: foyer, bar, restaurant, studio and workshops | Rehearsal room one (104 m2), Rehearsal room two (69 m2), Warm-up room (36 m2) | 21 | 0 | far too small |
| Kitchen to dining seats | Roof: the Lamp Room, the sky studio and the garden | The Lamp Room (253 m2) | 43 | 115 | fits |
| Store to hall, court or studio | Roof: the Lamp Room, the sky studio and the garden | Sky studio (138 m2) | 14 | 0 | far too small |
| Foyer and bar to seats | Building | largest audience 400 | 400 | 828 | fits |

## The most mis-sized rooms

| Building | Room | Serves | Drawn m² | Need m² | Drawn / need | Fair share m² | Verdict |
|---|---|---|---|---|---|---|---|
| single | Workshop, makerspace, studio (8 rooms) | the building: 120 households, 120 people | 2,678 | 50 | 53.6x | 646 | far too big |
| single | Clinic and physio | the building: 120 households, 120 people | 259 | 24 | 10.8x | 24 | far too big |
| family | Climbing and bounce hall | the building: 54 households, 233 people | 393 | 60 | 6.6x | 60 | far too big |
| single | Restaurant or dining hall (9 rooms) | the building: 120 households, 120 people | 2,609 | 30 | 87.0x | 1,380 | oversized |
| single | Café, bar, tea house (6 rooms) | the building: 120 households, 120 people | 1,774 | 25 | 71.0x | 833 | far too big |
| family | School and teaching rooms (3 rooms) | the building: 54 households, 233 people | 449 | 101 | 4.4x | 101 | far too big |
| elder | Workshop, makerspace, studio (2 rooms) | the building: 32 households, 72 people | 484 | 50 | 9.7x | 154 | far too big |
| elder | Clinic rooms (3 rooms) | the building: 32 households, 72 people | 167 | 24 | 7.0x | 24 | far too big |
| single | Bouldering room | the building: 120 households, 120 people | 259 | 60 | 4.3x | 60 | far too big |
| elder | Music and dance room | the building: 32 households, 72 people | 242 | 8 | 30.2x | 54 | far too big |
| elder | Children’s corner and toy library | the building: 32 households, 72 people | 242 | 55 | 4.4x | 55 | far too big |
| elder | Lounge, sitting room, winter garden (5 rooms) | this floor: 8 homes, 18 people | 306 | 15 | 20.4x | 90 | far too big |
| family | Nursery (2 rooms) | the building: 54 households, 233 people | 250 | 66 | 3.8x | 66 | far too big |
| family | Café, bar, tea house (2 rooms) | the building: 54 households, 233 people | 524 | 25 | 21.0x | 219 | far too big |

Ranked by how far the room is from its verdict line, weighted by its size.

## What the architects should do with this

1. Declare `serves` (and `use` where the type is ambiguous) on every commons room; until then the validator only warns (`no-population`)
   and the report infers. Once declared, `programme-oversized` and `programme-undersized` become warnings outside the band and errors
   beyond twice.
2. Fix the linked ratios first: they need no population. Changing rooms in all three residential buildings are 2 to 5 times too big
   for the wet rooms they serve; the roof sauna of the tower, the Kickabout hall, and the Playhouse's rehearsal rooms have no changing
   or store at all.
3. Move area from the far-too-big rows to the rows below their share (in the tower: guest suites, the games den, workrooms, the
   glasshouse, the black box) rather than shrinking the commons: the 185.81 m² rule still binds.
4. The lead should decide the larger question this audit raises: whether the per-household commons budget should scale with the
   people in the household, or whether the surplus is to be opened to the neighbourhood (`serves: { scope: 'public', catchment }`),
   which is what makes a pool, a black box or a climbing hall busy.

## What could not be sourced (assumptions, all marked `kind: 'assumption'` in `programme.js`)

- **The share of an activity that happens in the shared room** rather than at home or elsewhere: every room except the sports rooms
  (whose split comes from the BLS list of exercise by type). This is the largest lever in the model after the population.
- **How much paid work remains** (50% / 20% / 10%), how much cleaning robots take, and whether television gives way.
- **Hours spent making things and playing music**: the ATUS publishes neither separately. 0.05 and 0.03 hours a day today are guesses.
- **Children's time**: the ATUS starts at 15. Children's rooms are sized by head count and published space standards instead, with
  children taken as evenly spread from 0 to 17 and half the under-fives in the nursery at once.
- **Sauna and hot-pool use** (no ATUS row), **the cabin area per sauna seat** (0.6 m of bench is sourced; 1.5 m² is derived),
  **climbing** (CIMSPA says there is no formula; the IBC exercise load factor is used).
- **Residents arriving in a robe (50%) or already changed (65%)**: these two numbers decide the changing-room answer. Sport England
  allows 25 to 35% for dry sports in public centres; nothing published covers a pool at the bottom of one's own lift.
- **Guest nights** (6 / 14 / 30 per household a year) and the 35 m² suite; **growing space per gardener** (10 m²); **laundry space per
  machine pair** (6 m²); the 1.5 sittings in the kitchen ratio; the 2.5 times clinic use of older people.
- **Restaurant kitchen area per seat**: the restaurant design text opened gives none; the school kitchen formula of BB103 is used as a floor.
- **Not opened, so not used**: Fields in Trust (the GLA play standard is used instead), FINA / World Aquatics, CIBSE and BS guides,
  Neufert and the Metric Handbook, the ACSM facility standards, the London Plan cycle-parking table (bike rooms are not judged),
  Sport England's own sports-hall note (quoted through a supplier's briefing note that cites it).
- Promenade theatre (the Playhouse's 81 set rooms) has no seat standard: the report treats the house as 400 places at 1.5 m² plus a
  stage, which makes the set floors look seven times too big. Read that row as "no standard", not as a finding.
