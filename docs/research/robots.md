# Robots: the work, the fleet, and robots building robots

Data and model: `src/data/robots.js`. Check: `node tests/robots.test.mjs` (19 tests; every stored
headline is recomputed with separate formulas and must agree within 0.5%). Sources accessed
2026-12-04. Every number is tagged **fact** (read on the cited page, or arithmetic on such facts),
**projection** (a company's or analyst's statement about the future) or **assumption** (ours).

This is arithmetic on stated inputs, not a forecast.

## 1. How much work is the build?

**Floor area.** 137.1 M households × 733 m² enclosed gross = **100.5 billion m²**.

**Hours per m², on site.** One supertall is not representative, so the range rests on four kinds
of building.

| Reference | Published figure | Hours per m² | Kind |
|---|---|---|---|
| Burj Khalifa | 22 M man-hours; 309,473 m² tower floor area | **71.1** | fact, derived |
| Burj Khalifa, on the fact sheet's 5.67 M sq ft "built-up area" | same hours | 41.8 | fact, derived |
| Singapore landed houses, 2021 | 0.204 m² per 8-hour man-day | 39.2 | fact |
| Singapore private apartment towers, 2021 | 0.395 m² per man-day | **20.3** | fact |
| Singapore public housing towers, 2021 | 0.554 m² per man-day | 14.4 | fact |
| US single-family houses, 1969 (BLS) | 82 h per 100 sq ft | 8.83 | fact |
| US multifamily, 1971 (BLS) | 64.8 h per 100 sq ft | **6.98** | fact |
| Mini Sky City, 57 storeys, factory-built | 1,200 site workers × 19 days; 1,800 factory workers × 4.5 months; 180,000 m² | 1.0 on site, about 10.4 with the factory | assumption (8-hour shifts, 208 factory hours a month) |

Burj Khalifa as verified: 22 million man-hours and "over 12,000" workers a day at peak (official
fact sheet); January 2004 to 1 October 2009, opened 4 January 2010; 330,000 m³ of concrete;
39,000 t of rebar officially (Wikipedia: 55,000 t); 132,190 m² of curtain wall.

**Chosen range: 7 / 20 / 71 h per m²**.

**Upstream work.** The BLS surveys found 1.5 (multifamily) and 1.6 (single-family) off-site hours
per on-site hour. Range 1.0 / **1.5** / 2.0; the ends are ours.

**The city.** Streets, parks, transit and utilities are added as 8% / **15%** / 30% on top of
building hours. This is an unsourced assumption. The energy system is not included.

| Result | Best | Central | Worst |
|---|---|---|---|
| On-site hours | 0.76 trillion | **2.31 trillion** | 9.28 trillion |
| All hours, with upstream | 1.52 trillion | **5.78 trillion** | 27.8 trillion |
| Person-years (2,054 h) | 0.74 billion | **2.81 billion** | 13.5 billion |
| Years of today's whole US construction workforce (8.372 M × 39.5 h), on-site part | 44 | **134** | 539 |
| Years of all US paid work (157.7 M × 38.3 h = 314 billion h/yr) | 4.8 | **18.4** | 89 |

Central is 42,100 hours per household.

**Upkeep once built** (human-hours per year, central):

| Item | Basis | Hours per year |
|---|---|---|
| Maintenance and repair | 65,000 gross sq ft per maintenance FTE (office median; quartiles 73,000 and 50,000) = 0.344 h/m² | 34.6 billion |
| Cleaning | 19,500 sq ft per janitor (range 35,000 to 9,000) = 1.15 h/m², over the whole gross area | 115.4 billion |
| Streets, parks, transit | 15% of the two above (assumption) | 22.5 billion |
| Dishes, laundry, deliveries, gardens, care lifting | 1 h per household per day (assumption; Americans spend 0.71 h a day each on food preparation and cleanup) | 50.0 billion |
| **Total** | 4.4 h per household per day | **222 billion** (range 128 to 484) |

That is 71% of all US paid work today: every household has 733 m² cleaned to a commercial standard.

## 2. How many robots, and what do they need?

**One robot-year.** 20 h a day × 365 × 90% availability = 6,570 robot-hours; at half a human's
pace, less 3% of fleet time spent repairing robots, that is 3,186 human-hours: **1.55 construction
workers**. The pace is UBTech's January 2026 figure for its factory humanoid ("30–50% of human
productivity" stacking boxes); no figure exists for construction, so 0.3 / 0.5 / 1.0 is an assumption.

| Robots needed | Best | Central | Worst |
|---|---|---|---|
| Build in 10 years | 19 M | **181 M** | 2.16 billion |
| Build in 20 years | 9.6 M | **91 M** | 1.08 billion |
| Build in 30 years | 6.4 M | **60 M** | 719 M |
| Upkeep, steady state | 16 M | **70 M** | 375 M |

Central: 0.66 robots per household for a 20-year build, 0.51 for upkeep afterwards.

**Life cycle** (central, 20-year build fleet of 90.7 M):

| Item | Value | Basis |
|---|---|---|
| Battery | 2.3 kWh | fact: Optimus 2022 prototype and Figure 03 |
| Draw while working | 0.46 kW | Figure 03: 2.3 kWh for "about 5 hours at peak performance" |
| Energy per robot | 3,813 kWh/yr (10.4 kWh/day) | plus 0.1 kW idle, 85% charging efficiency (assumptions) |
| Fleet electricity | **346 TWh/yr**, 39 GW average | 7.8% of US generation (4,429 TWh, 2025) |
| Upkeep fleet electricity | 266 TWh/yr | |
| Battery replaced every | 2.3 years | 1,314 cycles a year, 3,000-cycle pack (assumption) |
| Batteries | 209 GWh in the fleet, 91 GWh/yr | 6% of 2025 world battery demand |
| Service life | 10 years (5 to 15) | assumption; the IFR counts fixed industrial robots at 12 |
| Replacement | 9.1 M robots a year | fleet ÷ life |
| Mass | 65 kg each, 5.9 Mt in the fleet | Optimus plan 57, Figure 03 61, Optimus 2022 73, Digit 76 |
| Aluminium | 21 kg each, 1.90 Mt | CRU: 17–25 kg; one third of a year of US consumption |
| Copper | 6 kg each, 0.54 Mt | CRU: 4–8 kg; a quarter of a year of US consumption |
| Battery metals | 6 kg each, 0.54 Mt | CRU: 4–8 kg |
| Rare earths | 1.5 kg each, **136,000 t** | CRU: 1–2 kg; 35% of a year of world rare-earth output (390,000 t) |

## 3. Robots building robots

**What Tesla has said, and what has happened**

| Date | Statement (as reported) | Kind |
|---|---|---|
| Apr 2022 | Production-ready robots hoped for by 2023 | projection, missed |
| Sep 2022 | Walking prototype: 73 kg, 2.3 kWh; price aim "less than $20,000" | fact |
| Jun 2024 | Limited production in 2025, over 1,000 robots in Tesla's factories | projection, missed |
| 29 Jan 2025 | "The normal internal plan calls for roughly 10,000 Optimus robots to be built this year… will we succeed in making several thousand? Yes, I think we will." Then lines for 10,000 and 100,000 a month; "it doesn't take very many years before we're making 100 million of these things a year"; cost "less than $20,000" at a million a year | projection, 2025 part missed |
| Nov 2025 | Pay plan milestone: one million robots delivered within ten years | projection |
| 28 Jan 2026 | "It's not in usage in our factories in a material way." "I'm confident that we'll get to a million units a year in Fremont" | fact / projection |
| 3 Feb 2026 | "Optimus will be the first Von Neumann machine, capable of building civilization by itself on any viable planet." | projection |
| 22 Apr 2026 | Fremont line designed for 1 million a year; Texas line for 10 million a year from 2027; 2026 output "literally impossible" to predict | projection |
| 21 Oct 2026 | "Started what I'd call early production on a high-volume line in Fremont." No unit count. 20,000 a week by end of 2027; outside deliveries around end of 2027; "still quite a lot of work to do with regard to the AI" | fact / projection |

No Optimus has reached an outside customer; no production specifications are published.

**Context.** Figure had built 1,000 robots by July 2026 on a 12,000-a-year line; about 16,000
humanoids were installed worldwide in 2025. Goldman Sachs (September 2026) forecasts shipments of
75,000 in 2026, 890,000 in 2030 and 6.5 million in 2035; Morgan Stanley, over 1 billion in use by 2050.

**The model.** Start 1 January 2027 with no robots. A factory makes 1 million robots a year
(Tesla's Fremont design) and takes 100 million human-hours to build and equip (assumption: a
Texas-sized plant at central intensity, doubled for tooling): 31,400 robot-years, 3% of a year's
output, so labour never limits replication. Up to 20% of the fleet builds factories; the rest
builds the city. Robots retire after 10 years. The fleet aims for the 10-year build size (181 M)
plus upkeep robots as the city fills.

*Scenario A, the rule at Texas pace (`literal`).* "After we get one, robots can build the next factory, and
that factory can build two more, and so on" is formalised as: people build factory 1 (full rate
after 1 year, Tesla's end-2027 target); its robots build one more; from then on every new factory
builds two more, once. Each generation takes 2 years (Gigafactory Texas took 21 months from
groundbreaking to deliveries). New factories per generation are 1, 1, 2, 4, 8…; factories running
are 1, 2, 4, 8, 16…, so **the count doubles every 2 years**. Materials, chips, power and sites are
assumed to be there. Generations stop once the fleet reaches 181 M.

*Scenario B, today's supply growth (`conservative`, alias `todaysSupply`).* The first factory takes 4 years. Output grows at most 35% a year (the
rate world battery demand grew in 2025; doubling in 2.3 years). Output is capped at 26 M robots a
year, what 10% of today's world rare-earth production supplies at 1.5 kg each. Expansion stops when
capacity × life covers the fleet.

| Year | A: factories | A: robots | A: built | B: factories | B: robots | B: built |
|---|---|---|---|---|---|---|
| 2028 | 1 | 0 | 0% | 0 | 0 | 0% |
| 2030 | 2 | 2 M | 0.1% | 0 | 0 | 0% |
| 2032 | 4 | 6 M | 0.5% | 1.4 | 1.2 M | 0% |
| 2034 | 8 | 14 M | 1.5% | 2.5 | 4.8 M | 0.3% |
| 2036 | 16 | 30 M | 3.7% | 4.5 | 11.5 M | 1.1% |
| 2038 | 32 | 62 M | 8.3% | 8.2 | 23.7 M | 2.8% |
| 2040 | 64 | 124 M | 17.5% | 14.9 | 46 M | 6.2% |
| 2042 | 128 | 205 M | 35% | 25.2 | 85 M | 12.5% |
| 2045 | 128 | 226 M | 65% | 25.2 | 154 M | 30% |
| 2048 | 128 | 247 M | 95% | 25.2 | 214 M | 56% |
| 2052 | 128 | 131 M | 100% | 25.2 | 242 M | 95% |

| Milestone | A: literal | B: conservative |
|---|---|---|
| Fleet for a 30-year build (60 M) | late 2037 | late 2040 |
| Fleet for a 20-year build (91 M) | late 2038 | early 2042 |
| Fleet for a 10-year build (181 M) | **late 2040** | **early 2046** |
| Whole build complete | **mid 2048** | **mid 2052** |
| Peak fleet | 251 M | 242 M |

**Sensitivity** (year the build completes; one parameter moved at a time):

| Parameter (low / high) | A: literal | B: conservative |
|---|---|---|
| Generation time 1 / 4 years | 2044.3 / 2056.5 | not used |
| Supplier growth 20% / 86% a year | not used | 2057.5 / 2048.8 |
| Factory output 0.1 M / 10 M a year | 2055.3 / 2042.6 | 2060.3 / 2046.2 |
| On-site hours 7 / 71 per m² | 2046.1 / 2052.0 | 2049.4 / 2072.7 |
| Robot productivity 0.3 / 1.0 | 2050.0 / 2046.6 | 2059.5 / 2050.3 |
| First factory 1 / 4 years | 2048.6 / 2051.6 | 2049.5 / 2052.5 |
| Service life 5 / 15 years | 2049.0 / 2048.5 | 2061.4 / 2053.8 |
| Rare-earth share 5% / 25% | not used | 2061.8 / 2052.5 |

In A, ten times the hours per m² adds about six years. In B the cap is brittle: at Burj Khalifa
intensity, a 5-year life or a 5% rare-earth share, the 10-year fleet is never reached.

## 4. Shanghai pace, and robots building the supply chain (default headline)

The user's premise: Tesla's fastest factory sets the pace, and robots also mine, refine and build
plants, so suppliers are never short of labour.

**Giga Shanghai, verified** (Wikipedia unless noted; all facts)

| Event | Date | From groundbreaking |
|---|---|---|
| Land lease won (86 ha, CN¥973 M) | 17 Oct 2018 | |
| Groundbreaking | 7 Jan 2019 | 0 |
| Acceptance certificate ("built in ten months") | 19 Aug 2019 | 224 days |
| General assembly running | October 2019 | about 267 days |
| First cars, to employees | 30 Dec 2019 | **357 days** |
| First customer deliveries | 7 Jan 2020 | 365 days |
| About 1,000 a week | early 2020 | |
| Line capacity about 8,000 a week | end of 2020 | about 2 years |
| 450,000 a year; over 750,000 a year | Apr 2021; Jul 2023 | |
| 4,000,000 built | 8 Dec 2025 | |
| Megapack factory next door (Jiemian) | May 2024 to 11 Feb 2025 | under 9 months |

Minimum investment US$2 billion. For contrast: Texas 21 months to deliveries, Berlin about 2.1
years to opening, Nevada about 2.5 years to cells.

**Scenarios.** *Shanghai pace* is the literal rule with a 1-year generation and a 1-year
straight-line ramp to full rate; up to half the fleet may build factories. *Compounding* differs
in one thing: every factory builds two more every year, not once. "Two more, once" already
doubles the count each generation (1, 2, 4, 8); "two more, every year" triples it (1, 3, 9, 27).
*Robot-built supply chain* drops the 35% growth cap and the rare-earth share cap: each robot a year
of new capacity costs 0.126 robot-years (the factory plus three times as much again for mines,
refineries and parts plants, an assumption) and arrives 2.25 years after the work, the build time
of the slowest link.

Real lead times: a mine takes 17.8 years from discovery (S&P), of which over 12 are exploration
and studies and 4 to 5 are construction (IEA); a fab 584 days (Japan) to 736 (US); a steel mill
about 1.5 years; a cement line 2.2; a battery plant under 9 months at best. **Assumption:** robots
halve the construction phase by working round the clock, and exploration, permitting and financing
are waived for known deposits. That waiver is the premise, not a finding.

| | Shanghai pace (default) | Compounding | Robot supply chain | Texas pace (old literal) | Today's supply growth (old conservative) |
|---|---|---|---|---|---|
| Doubling time | **1.0 yr** | 0.63 yr | 0.86 yr (long run) | 2.0 yr | 2.3 yr, capped |
| Factories 2030 / 2032 / 2034 | 4 / 16 / 64 | 9 / 81 / 729 | 1 / 7 / 33 | 2 / 4 / 8 | 0 / 1.4 / 2.5 |
| Robots 2030 | 2 M | 2.5 M | 2 M | 2 M | 0 |
| Robots 2032 | 11 M | 26.5 M | 7.6 M | 6 M | 1.2 M |
| Robots 2034 | 47 M | 188 M | 42 M | 14 M | 4.8 M |
| Fleet for 30-year build | 2034.4 | 2032.8 | 2034.5 | 2038.0 | 2040.9 |
| Fleet for 20-year build | 2035.0 | 2033.2 | 2035.0 | 2039.0 | 2042.3 |
| Fleet for 10-year build | **2036.0** | 2033.8 | 2035.9 | 2041.0 | 2046.3 |
| Build complete | **2044.7** | 2043.1 | 2044.8 | 2048.6 | 2052.5 |
| Peak factories | 256 | 729 | 144 | 128 | 25 |

Faster replication brings the fleet forward five years but the finish only four, because once the
fleet exists the build itself takes nine years. Aim for the 5-year fleet (363 M) instead and
Shanghai pace finishes in 2040.7, compounding in 2038.8.

**What physically binds.** Nothing at world scale.

| Limit | Need (robots + city) | World reserves | Share |
|---|---|---|---|
| Rare earths | 0.49 Mt | over 85 Mt | 0.6% |
| Copper | 88 Mt (86 for the city, net of scrap) | 980 Mt | 9% |
| Lithium | 0.52 Mt | 37 Mt | 1.4% |

Reserves would allow 57 billion robots. The first limit met is **US copper reserves (47 Mt)**: the
build needs 1.9 times that, passed around 2040, so copper must be imported or drawn from resources
not yet counted as reserves. Rates are the real stretch: peak robot output takes 47% of today's
world rare-earth output and 43% of lithium, and the fleet plus the city draw 3,680 TWh a year, 83%
of US generation.

**City materials** (`materialsCapacity`, needs from `computeBill`). A 10-year build needs new
capacity of 1,888 Mt a year of cement (23 times US output), 490 Mt of steel and 8.6 Mt of copper.
At 2, 7 and 200 human-hours per tonne-a-year (assumptions; only steel has a cost basis) that is
2.8 million robot-years. A tenth of the fleet funds it by 2032.9; copper mines, the slowest, are
ready in 2035.1. Under Shanghai pace the build is **fleet-limited** (materials ready 0.8 years
early); under compounding it is **materials-limited** by about half a year.

## Bottlenecks

- **Magnets and actuators.** 30 to 40 motors per robot, each with rare-earth magnets. China's April
  2025 export controls held up Optimus ("Hopefully, we'll get a license"). The 181 M fleet holds
  272,000 t of rare earths, 70% of a year of world output.
- **Batteries.** Small: 91 GWh a year against 1,500 GWh of world demand.
- **Chips.** Goldman: $3,000 to $6,000 of semiconductors per robot. No wafer figure was found.
- **Power.** 346 TWh a year for the 20-year fleet; factories and data centres are not modelled.
- **Parts count.** 10,000 unique parts; the line "will move as fast as the least lucky, slowest,
  dumbest part" (Musk).
- **Site work.** No humanoid has been shown doing structural or wet-trade work on a building site.

## What could not be verified

- Mass, battery, runtime, power draw and price of the production Optimus; any count of robots built.
- Whether the Burj Khalifa's 22 million hours include fit-out, and the rebar discrepancy.
- Current US hours per m²: the BLS surveys are from 1969 and 1971; NAHB publishes build time
  (25.3 weeks), not hours; RSMeans was not accessible.
- Labour for streets, parks and transit (an assumed share) and per MW of energy system (left out).
- Upkeep benchmarks are for offices, not homes; humanoid life, repair and battery cycles are unpublished.
- NdFeB mass per robot and world NdFeB tonnage; rare-earth figures count all rare earths, of
  which magnet metals are a minority.
- Hours to build a robot factory, cement plant, steel mill or copper mine: only cost, capacity and
  calendar time were found. Shanghai's 950,000-a-year rate and the S&P phase split were not readable.
