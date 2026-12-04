# Services and mobility: who goes where, how often, and how they get there

Data: `src/data/services.js` (36 sources in `SOURCES`, all opened 2026-12-04). Functions:
`src/services.js`. Check: `node tests/services.test.mjs` (22 tests, all pass).

The sim places a token number of each attraction: 24 gardens for 341.8 million people. This note
replaces that with demand, capacity, catchments and movement. Bottom line: the city needs about
**3,300 km² of recreation and service land, six times today's 558 km²**, spread over a hierarchy of
about two million venues, and a three-tier rail network of about **25,000 route-km**.

## Method

For each type:

1. **Today's use**: a published US total divided by 341.8 M (`kind: 'fact'`), or a stated judgement
   (`'assumption'`).
2. **Post-scarcity multiplier**, low / central / high. Evidence used:
   - Free entry: visits to the UK national museums that used to charge rose about 150% in ten
     years (2.5×).
   - Free time: leisure is 7.4 h a day at 75+ against 3.9 h at 35–44 (BLS time-use survey).
   - Access: Austria has about 1.9 domestic skier visits a head, 10.4× the US 0.18, which supports
     the 10× ski rule. Japan logs 1.0 overnight hot-spring stay a head.
   - A caution: people over 65 made 3.2 trips a day in 2017 against 3.7 at 36–65. Free time alone
     does not add trips.
3. **Capacity**: comfortable visitors per open day, from real venues (Magic Kingdom averages 48,900
   a day on 43 ha; Kew 6,200; Gardens by the Bay 17,500). Crush capacity and peak day are factors
   on top.
4. **Hierarchy and catchment**. Radii at the stated speeds: 5-minute walk 0.29 km, 15-minute walk
   0.87 km, 15 minutes by bike 2.9 km, 30 minutes by metro 8 km, 60 minutes regional 53 km.
5. **Count per level** is the larger of two numbers. Demand:
   `visits × share / (capacity × open days × target utilisation)`. Coverage: one venue per
   catchment, `1.209 × city land / πr²`. Where coverage binds, venues are smaller and emptier.

`venuesNeeded(population, opts)` scales this to any city. Standards are stored per 100,000
residents at the reference density (21,125 people per km²; New York City has 11,314).
`utilisation(type, counts, population)` gives the HUD its supply-against-demand meter with a
status: empty, comfortable, busy, crush or turned-away.

## Venues needed, central demand

Counts are for the self-consistent city: service land raises city land from 16,180 to
**19,410 km²** (157 km across), which in turn raises coverage counts. At 16,180 km² the
coverage-bound counts are 17% lower (748 district venues, 97 per metro catchment).

| Type | Visits per person today | Multiplier L/C/H | Venues needed | Land km² | Use, average / peak day % | Sim now |
|---|---|---|---|---|---|---|
| Zoos, safari | 0.46 | 1.5/2.5/4 | 273 city farms + 117 zoos + 37 safari parks (728 ha) | 338 | 55–60 / 92–121 | 6 × 1,450 ha |
| Theme parks | 0.88 | 1.5/3/5 | 137 pleasure gardens + 21 single gates + 5 resorts | 84 | 60–72 / 108–129 | 6 × 1,200 ha |
| Gardens under glass | 0.39 | 2/3/5 | 898 district conservatories (2 ha) + 117 Kew-scale (130 ha) | 170 | 35–37 / 69–74 | 24 × 260 ha |
| Aquarium, lagoon | 0.15 (a) | 1.5/2.5/4 | 117 halls + 18 lagoons | 22 | 49–60 / 98–119 | 12 × 120 ha |
| Surf, beach | 0.25 (a) | 2/4/8 | 898 lidos + 117 surf lagoons (50 ha) | 67 | 35–40 / 87–100 | 40 × 80 ha |
| Wild land | 1.14 | 1/1.5/2.5 | 12 in-city reserves + 155 edge gateways | 384 | 50 / 125 | 3 × 3,200 ha |
| Stadiums | 0.43 | 1.5/2.5/4 | 117 arenas + 34 stadiums + 15 grand stadiums | 66 | 66–82 of seats | 10 × 300 ha |
| Dark sky | 0.05 (a) | 2/4/8 | 187 planetariums + 9 dark parks + 100 edge observatories | 108 | 40 / 120 | 4 × 1,200 ha |
| Climbing, canyon | 0.12 (a) | 2/4/6 | 1,124 halls + 37 canyon parks | 185 | 51–60 / 91–108 | 8 × 500 ha |
| Underground ski | 0.18 | 10/10/20 | **211** resorts | 84 | 49 / 99 | 3 |
| Hot-spring baths | 1.01 (Japan) | 1/2/4 | 9,974 bath houses + 898 thermal baths + 117 resorts | 71 | 38–42 / 68–76 | 30 × 45 ha |
| Open-air stages | 0.25 (a) | 1.5/2.5/4 | 1,831 park stages + 97 quarry amphitheaters | 58 | 70–85 of seats | 12 × 60 ha |
| Sculpture parks | 0.05 (a) | 2/3/5 | 176 art gardens + 59 parks | 127 | 40 / 100 | 12 × 200 ha |
| Greenways | 7.4 (a) | 1/1.5/2 | 8,713 km district greenway + 65 loops of 60 km | 390 | 60 / 120 | 5 loops |
| Parks | 16 | 1.5/2.5/4 | 99,352 pocket + 33,780 neighbourhood + 2,710 district + 381 urban + 84 forest | park budget | 31 / 77 | 14% of land |
| Playgrounds | 8 (a) | 1/1.5/2.5 | 149,830 | in parks | 50 / 100 | none |
| Fields and courts | 12 (a) | 1.5/2.5/4 | 234,110 courts + 100,333 fields | 401 | 60–70 / 108–126 | none |
| Pools | 3 (a) | 2/4/6 | 12,659 halls + 949 aquatics centres | 14 | 60 / 120 | none |
| Libraries | 4.3 | 1/1.5/2.5 | 9,974 branches + 898 district + 117 central | 2 | 45–53 / 68–80 | none |
| Primary schools | 10,474 pupils per 100k | 1 | 89,767 (450 pupils) | 269 | 89 | none |
| Secondary schools | 4,944 per 100k | 1 | 14,083 (1,200 pupils) | 141 | 100 | none |
| Nurseries | 5.7% under 5 (a) | 0.7/1/1.3 | 146,120 (80 children) | in buildings | 100 | none |
| Universities | 5,559 students per 100k | 1/1.5/2.5 | 2,280 colleges + 570 universities | 239 | 100 | none |
| Clinics | 3.2 | 1/1.2/1.5 | 23,385 | in buildings | 75 / 90 | none |
| Hospitals | 265 beds per 100k | 0.8/1/1.2 | 1,361 (400 beds) + 302 (1,200 beds) | 71 | beds as today | none |
| Grocers, markets | 33 (a) | 0.7/1.2/2 | 89,767 grocers + 9,974 market halls | in buildings | 46–49 / 64–69 | none |
| Restaurants, cafés | 100 (a) | 1/1.5/2.5 | 791,204 | in buildings | 60 / 90 | none |
| Community halls | 6 (a) | 1.5/2.5/4 | 89,767 | in buildings | 26 / 39 | none |
| Worship or quiet | 16.2 | 0.8/1/1.5 | 147,620 (300 seats) | 30 | 80 / 96 on the weekly peak | none |
| Theatres | 0.8 (a) | 2/4/8 | 9,974 playhouses (400 seats) + 898 concert halls | 13 | 48–73 of seats | none |

(a) = judgement, no national total found. Totals: about 2.09 million venues, **3,335 km²**
(recreation 2,154, everyday 1,181) against 558 km² now. Low demand needs 2,300 km², high 4,900.
All venue visits together make 1.1 visits per person per day.

## Movement

**Trips.** From the 2017 household travel survey (3.37 trips a day), each purpose is scaled:
work × 0.25, work errands × 0.5, shopping and errands × 0.8, school and worship × 1.4, leisure and
visiting × 2.0. Central: **3.73 trips per person per day**, 1.28 billion a day (low 2.66, high
4.95). Venue visits fit inside this, purpose by purpose (tested).

**Lengths** are a design target that follows the hierarchy: 38% within a 5-minute walk, 27% within
15 minutes on foot, 18% within the district, 11.5% within a 30-minute metro ride, 4% regional,
1.5% across the city. Mean 3.5 km; 13.2 km per person per day against 58 km today.

**Mode split** by trips: walk 62%, bike and micromobility 14%, shuttles 4%, local metro and tram
15%, regional express 3.5%, trunk rail 1.4%. Rail carries 257 million trips and 3.4 billion
passenger-km a day.

**Network for one city** (19,410 km², radius 79 km). Peak hour 9% of the day, 55% in the heavier
direction, average load half the peak-point load:

| Tier | Top speed, stop spacing | Average speed | Route-km | Lines | Stations | Grid spacing | Peak-point load / design |
|---|---|---|---|---|---|---|---|
| Local metro and tram | 80 km/h, 0.8 km | 35 km/h | 19,410 | 486 | 24,262 | 2 km | 7,000 / 20,000 |
| Regional express | 160 km/h, 5 km | 91 km/h | 3,235 | 27 | 647 | 12 km | 31,600 / 40,000 |
| Trunk | 320 km/h, 25 km | 209 km/h | 2,777 | 23 | 111 | 14 km | 25,000 / 25,000 |

Loads are passengers per hour per direction. The local grid is set by coverage (a line within
330 m of the average home) and runs at a third of capacity. The trunk tier is set by capacity:
**the 1.5% of trips that cross the city generate 29% of rail passenger-km**. Each extra percentage
point of cross-city trips costs about 1,700 km of trunk line.

**Times, door to door.** Edge to centre: 53 minutes by trunk, 95 by express alone. Across the
city: 76 minutes by trunk, 160 without. A 60-minute crossing needs about 400 km/h with a single
stop at the centre. A 45-minute edge-to-centre trip needs a non-stop run at about 410 km/h. Access
time (16 minutes of walking and waiting, 8 of changes) matters as much as speed.

**Split cities** are much easier:

| City | People | Across | Route-km | Edge to centre | Across | Top speed for a 60-minute crossing |
|---|---|---|---|---|---|---|
| One city | 341.8 M | 157 km | 25,400 | 53 min | 76 min | 400 km/h |
| 55% | 188 M | 106 km | 11,900 | 46 | 61 | 260 |
| 40% | 137 M | 91 km | 8,700 | 44 | 57 | 220 |
| 25% | 85 M | 72 km | 5,400 | 41 | 51 | 170 |

**Yardsticks.**

| | Megacity | Greater Tokyo | New York subway | Guangzhou Metro |
|---|---|---|---|---|
| Route-km per million people | 74 | 131 | 46 | – |
| Stations per million | 73 | 61 | 55 | – |
| Rides per person per day | 0.75 | 1.1 | 0.41 | – |
| Riders per route-km per day | 10,100 | 8,500 | 8,800 | 11,900 |

The megacity has about 1.3 stations per km². Tokyo has one per 4.1 km² of developed land.

**Streets.** Comfortable people per hour per direction: boulevard (46 m: 12 m walking, 6 m cycle,
tram, two shuttle lanes, robot lanes, trees) 29,600; avenue (26 m) 15,200; street (14 m) 9,800.
Walking never limits the fabric: an average lane carries about 200 people in the peak hour against
a comfortable 5,900. Crowding appears only at stations and venue gates.

**Surges.** A 100,000-seat stadium clearing in an hour puts 85,000 an hour on rail. That takes
three local lines or two express lines through the station, and a 51 m concourse (22 m at
crush). A four-gate theme resort emptying 240,000 over two hours needs slightly more. Such venues
belong on express crossings, not on a boulevard end. A ski resort (8,085 an hour) is no problem.

**Goods.** 22.37 billion US parcels a year is 0.45 per household per day. At 3× plus grocery drops:
1.46 deliveries per household per day, 200 million a day, about 4.2 million delivery robots, 470
robot passes per street-km per day. That is far below one robot lane.

## The flow model

`aggregateZones(grid, 40)` collapses 4 million cells to 2,500 zones and keeps the growth tree.
`assignFlows(zones, venues, network, params)` runs a production-constrained gravity model with
decay `exp(−d/λ)` per level (λ = 0.4, 1.15, 4, 18 km). It puts short trips on the tree and metro
and express trips on the zone lattice, half row-first and half column-first. It returns link
volumes, volume over capacity, venue loads and the busiest places. **About 0.4 s for 4 million
cells** (tested under 1 s).

Simplifications: zone-level distances with a 1.25 detour; no congestion feedback; venues do not
turn people away; a pure tree overstates trunk loads, so long trips are kept off it; the first
level stays inside its zone.

## Ten changes for the sim

1. Replace 24 giant gardens with about 900 district conservatories and about 117 Kew-scale ones.
2. Ski: 3 → 211 resorts, one every 9 to 10 km.
3. Drive every attraction count from `venuesNeeded`, with local, district and regional sizes.
4. Raise recreation and service land from 558 to about 3,300 km², and city land to about 19,400 km².
5. Wild land: 12 in-city reserves and 155 edge gateways to the emptied country.
6. Parks: 14% gives 66 ha per 100,000 people against a US median of 405. It works at central
   demand (77% on a peak day) and is over comfortable capacity at high demand (147%). Fields at
   today's rate would take 40% of park land, so put half on roofs.
7. Add everyday services as ground-floor programme: a nursery per 2,300 people, a grocer and a
   hall per 3,800, a primary school per 3,800, about 790,000 restaurants.
8. Draw rail as three tiers; put stadiums and theme resorts on express crossings.
9. Add the flow layer and "busiest places" from `assignFlows`.
10. Show cross-city time as a cost of the one-city choice (76 minutes against 51–61 when split).

## Verified and assumed

Verified from opened pages: every figure tagged `fact`: travel survey rates, time use, national
totals for parks, national parks, libraries, schools, hospitals, office visits, supermarkets,
parcels, league attendance, Broadway, skier visits by country, Japan's hot-spring stays, rail
systems, heavy-rail capacity range, walkway levels of service.

Assumed: every multiplier; visits per person for 14 types marked (a); all design-day capacities
(derived from annual visits, not operator figures); trip-length shares and mode split; peak-hour
share; tram, trunk, shuttle, bike-lane and robot capacities; freight mass. `UNVERIFIED` in the
data file lists what could not be opened.

**Building programme.** `src/homes/programme.js` did not exist when this was written, so nothing is
read from it. Scenario names here are low, central and high, and the time-use source is the BLS
release. The catalog counts only trips out of the building. City venues pick up what a building's
commons cannot hold: lane swimming, team sport, performances, eating out, libraries.
`BUILDING_INTERFACE` in the data file states the rule for avoiding double counting.
