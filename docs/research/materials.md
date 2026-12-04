# Materials: from one household to all 137.1 million

Data and model: `src/data/materials.js`. Check: `node tests/materials.test.mjs` (14 tests; it recomputes
the totals from the raw intensities with its own arithmetic and agrees within 0.5%). All sources were opened
on 2026-12-04; ids in brackets are keys in `SOURCES`.

## Result in three sentences

Housing every US household at 733 m² of enclosed floor area in concrete towers takes about **850 t of
concrete, 138 t of cement, 43 t of steel and 0.9 t of copper per household**, and **116 Gt of concrete, 19 Gt
of cement, 5.9 Gt of steel and 123 Mt of copper** for the country. That cement is 225 years of current US
output, about three times what China used in its 2011 to 2013 boom, and the build would emit about 29 Gt of
CO2 before anyone moves in. The home itself is over 90% of every bulk material; streets, a metro, power
plants and batteries are small beside it.

## Method

1. **Home.** Mass per m² of gross floor area, by building type, times 733 m² (the audit's blended gross
   figure; range 676 to 845 m²). Structure comes from the RASMI ranges for US multifamily buildings [rasmi]
   and from ten measured Toronto concrete towers of 20 to 67 storeys in the Heeren and Fishman database
   [hf-db]. Glass, aluminum, plastics, gypsum board, insulation and ceramics come from the same two files.
   Copper comes from the Copper Development Association's per-home figures [cda-home], because the building
   databases hold almost no modern North American copper data. Lifts [kone] and heat pumps are added per
   household. Default mix: 70% of floor area high-rise, 30% mid-rise, no timber.
2. **Furnishings.** EPA's yearly discard of furniture, appliances, carpets and electronics (170 kg per
   household) times an assumed service life and size factor [epa-durable].
3. **City share.** Land per household follows the sim's own rule (118 m²) [readme]. Streets, pipes, a metro
   (Chinese subway intensities [subway]), 30 m² of non-residential floor per household and grid lines are
   added. Most inputs here are assumptions.
4. **Operating electricity.** Passive House heating and cooling limits (15 + 15 kWh/m² a year) [passivhaus]
   through a heat pump at a seasonal COP of 3, plus 6 kWh/m² for lighting and fans: **16 kWh/m² a year**.
   To that are added today's non-heating household use from RECS (5,124 kWh) [recs-ce5.3a], transport
   (2,000 kWh, assumed) and city services (1,000 kWh; water alone is 646 [epa-water]).
5. **Energy system.** Capacity = share × demand / (8,760 h × capacity factor [wna]) × 1.15 overbuild for
   solar and wind. Material per MW: JRC for solar and wind [jrc], NREL for wind upper values [nrel-rempd],
   Peterson for nuclear [peterson]. Batteries hold 2, 6 or 12 hours of average load [te-battery].
6. **Roll-up and expansion.** Household × 137.1M. Expansion factor = 1 + (total / build years) / current US
   output, with today's demand unchanged. "Net of scrap" removes the share that scrap can meet.
7. **Embodied energy and carbon.** ICE v2 factors, cradle to gate [ice2], with Hammond and Jones 2008 low
   values [hj2008] and EPiC high values [epic]. Stored carbon in timber is not credited.

Low and high bills take every intensity at its low or high end at once, so they are outer bounds.

## Intensities (kg per m² of gross floor area)

| Item | Low | Central | High | Source |
|---|---|---|---|---|
| Concrete, high-rise | 959 | 1,125 | 1,300 | Toronto towers, median and maximum [hf-db]; low is the RASMI US median [rasmi] |
| Concrete, mid-rise | 708 | 959 | 1,265 | RASMI p25, p50, p75 [rasmi] |
| Concrete, mass timber building | 169 | 305 | 595 | RASMI timber p50, p75; a Toronto timber block [rasmi, hf-db] |
| Steel, concrete buildings | 34 to 36 | 51 | 100 | RASMI p50, p75; Toronto median as low [rasmi, hf-db] |
| Timber, mass timber building | 71 | 149 | 231 | Brock Commons [brock]; RASMI EU p50, US p95 [rasmi] |
| Timber, concrete buildings | 8.8 | 19 | 39 | RASMI [rasmi] |
| Copper | 0.61 | 1.02 | 1.36 | wire only; single-family; multifamily [cda-home] |
| Aluminum | 0.49 | 1.07 | 4.82 | RASMI p50, p75, p95 [rasmi] |
| Glass | 3.0 | 4.8 | 8.7 | RASMI p50, p75, p95 [rasmi] |
| Gypsum board | 20 | 29 | 31 | quartiles, 54 buildings [hf-db] |
| Cement in concrete | 13% | 16% | 20% | 10 to 15% by volume [nrmca] |
| Aggregate in concrete | 66% | 75% | 83% | 60 to 75% by volume [nrmca] |

Energy system, tonnes per MW (central): solar 58 concrete, 65 steel, 45 glass, 7.2 aluminum, 4.5 copper, 2.75
silicon [jrc]; wind 369 concrete, 120 steel, 2.9 copper [jrc, iea-minerals]; nuclear 307 concrete, 44 steel,
0.9 copper [peterson, wna]. Batteries: 0.10 kg lithium per kWh [te-battery].

## Headline results (central, with the low to high bounds)

Tonnes unless stated. The reference building is one 30-floor tower on the sim's plate (95 households).

| | Per person | Per household | Per building | Per million households (Mt) | All 137.1M (Mt) |
|---|---|---|---|---|---|
| Concrete | 340 | 849 (612 to 1,236) | 80,700 | 849 | 116,300 (83,900 to 169,400) |
| Cement | 55 | 138 (80 to 240) | 13,100 | 138 | 18,900 (10,900 to 32,900) |
| Sand, gravel, stone | 262 | 653 (413 to 1,063) | 62,100 | 653 | 89,600 (56,600 to 145,700) |
| Steel | 17 | 43 (26 to 101) | 4,090 | 43 | 5,900 (3,530 to 13,840) |
| Copper | 0.36 | 0.90 (0.45 to 1.5) | 86 | 0.90 | 123 (62 to 205) |
| Aluminum | 0.36 | 0.90 (0.37 to 4.6) | 85 | 0.90 | 123 (51 to 630) |
| Glass | 1.6 | 3.9 (2.1 to 8.5) | 369 | 3.9 | 532 (290 to 1,160) |
| Timber | 6.3 | 15.8 (6.3 to 39) | 1,500 | 15.8 | 2,170 (870 to 5,320) |
| Gypsum | 8.9 | 22 (14 to 28) | 2,100 | 22 | 3,030 (1,870 to 3,830) |
| Embodied energy | 1,046 GJ | 2,607 GJ (1,132 to 9,443) | 248 TJ | 2.5 quads | 339 quads (147 to 1,227) |
| Embodied CO2 | 85 | 212 (89 to 605) | 20,200 | 212 Mt | 29.1 Gt (12.2 to 83) |
| Electricity per year | 7,960 kWh | 19,850 kWh (12,700 to 46,100) | 1.9 GWh | 19.9 TWh | 2,722 TWh (1,747 to 6,323) |

Where one household's bulk goes: home 788 t of concrete and 38 t of steel; city share 59 t and 3.3 t;
furnishings 0.9 t of steel; power plants and batteries 1.3 t of concrete, 0.6 t of steel and 33 kg of copper
(balanced mix). The energy mix barely moves the totals: solar-heavy needs 49 kg of copper per household for
generation and storage, nuclear-heavy 16 kg, against 820 kg in the home.

Operating electricity of 2,722 TWh a year is 61% of 2025 US generation (4,430 TWh) [eia-gen]. It covers homes,
commons, household transport and city services, not industry or other workplaces. The balanced mix needs
572 GW of solar, 306 GW of wind, 110 GW of nuclear and 1,860 GWh of batteries.

Embodied energy is 339 quads, 3.5 years of US primary energy use (96.5 quads) [eia-mer]: 12% of yearly US
energy for 30 years. Embodied carbon is 290 kg CO2 per m², inside the 200 to 500 kg published for structures
[dewolf]; concrete is 52% of it and steel 28%.

## Production expansion (central)

Factor = US output needed during the build ÷ output now. US output: cement 84 Mt, raw steel 82 Mt, mined
copper 1.0 Mt, aluminum 4.26 Mt, aggregates 2,370 Mt, gypsum 37 Mt [USGS MCS 2026].

| Material | Total (Mt) | Years of US output | Years of world output | 10 yr | 20 yr | 30 yr | 50 yr | Share of world output, 20 / 30 yr | Net of scrap, 20 / 30 yr |
|---|---|---|---|---|---|---|---|---|---|
| Cement | 18,900 | 225 | 5.0 | 23.5x | 12.2x | 8.5x | 5.5x | 25% / 17% | same |
| Raw steel | 5,900 | 72 | 3.1 | 8.2x | 4.6x | 3.4x | 2.4x | 16% / 10% | 4.0x / 3.0x |
| Copper (mine) | 123 | 123 | 5.4 | 13.3x | 7.2x | 5.1x | 3.5x | 27% / 18% | 5.3x / 3.9x |
| Aluminum | 123 | 29 | 1.7 | 3.9x | 2.4x | 2.0x | 1.6x | 8% / 6% | 2.0x / 1.7x |
| Sand, gravel, stone | 89,600 | 38 | no world figure | 4.8x | 2.9x | 2.3x | 1.8x | n/a | same |
| Gypsum | 3,030 | 82 | 19 | 9.2x | 5.1x | 3.7x | 2.6x | 95% / 63% | same |
| Glass | 532 | 44 | 4.7 | 5.4x | 3.2x | 2.5x | 1.9x | 24% / 16% | same |
| Lumber and panels | 2,170 | 47 | 4.6 | 5.7x | 3.3x | 2.6x | 1.9x | 23% / 15% | same |
| Lithium | 0.19 | US output withheld | 0.64 | | | | | 3% / 2% | |

Range of the 20-year factors (low to high bill): cement 7.5x to 20.6x, steel 3.2x to 9.4x, copper 4.1x to 11.3x.

Yardsticks: China used 6.6 Gt of cement in three years and the US 4.5 Gt in the whole 20th century
[china-cement]; this build needs 18.9 Gt. All US buildings standing in 2020 held 4.78 Gt of concrete and
1.13 Gt of steel [arehart]; this build is 24 times and 5 times that. North America already has 144 t of road
pavement per person [roads]; the megacity's streets need about 11 t per person.

## Binding constraints

1. **Cement and its CO2.** 8.5 times US output for 30 years, when US clinker capacity is 100 Mt and the
   country already imports 21% [usgs-cement]. Limestone is not scarce; kilns, permits and emissions are.
   Concrete is half of the 29 Gt of embodied CO2.
2. **Copper.** 123 Mt is 5.4 years of world mine output and, net of scrap, 9% of world reserves (980 Mt)
   [usgs-copper]. The US mines 1.0 Mt a year and imports 57% of what it uses. A fivefold rise in supply for
   30 years is a mining problem, not a manufacturing one.
3. **Steel and gypsum board.** Steel needs 3.4 times US output for 30 years (capacity today is 105 Mt
   [usgs-steel]); only 17% can come from scrapping every existing US building. Gypsum looks worse on paper
   (19 years of world output) because few countries line every wall with it; the rock is plentiful, so this
   is board-plant capacity.

Sand and stone (2.3x for 30 years) are a matter of quarries and haulage. Lithium, silicon and nickel are not
constraints here. Skilled labour and construction capacity are not modelled and may bind before any material.

## What substitution changes

- **Timber for concrete.** Half the floor area in mass timber cuts cement from 18.9 to 12.5 Gt and CO2 from
  29 to 26.5 Gt, but needs 8.7 Gt of wood: 7.2 times US lumber and panel output for 30 years, 62% of world
  industrial roundwood. Timber moves the constraint to forests.
- **Aluminum for copper in wiring.** Replacing 70% of building wire (0.61 of the 1.02 kg/m²) cuts copper to
  about 79 Mt. Aluminum demand rises by about half that mass.
- **Low-clinker cement.** Moving the clinker ratio from 0.71 to 0.57 [iea-cement] cuts clinker and its
  process CO2 by about 20%.
- **Smaller homes.** Everything in the home scales linearly with area: 400 m² gross cuts the concrete bill by 43%.

## Verified and assumed

Verified against an opened source: every structural and finish intensity; copper per home; energy-system
intensities; all production, reserve and energy figures; embodied factors; the yardsticks. RASMI and the
Heeren and Fishman database were downloaded and their percentiles recomputed, not read from a summary.

Assumed (22 entries, listed in `ASSUMED`): street share and pavement build-up, pipe masses, metro length,
grid aluminum and copper per household, non-residential floor area, lift height factor, heat pumps per
household, furnishing life and size factor, heat pump COP, lighting and fan load, transport electricity,
overbuild, and two densities. The city share and furnishings that rest on them are about 7% of the concrete and 11% of the steel; the lift assumption adds 2% more steel.

Weak spots: the Toronto towers may leave out some finishes and their steel (36 kg/m²) is well below the
RASMI median used; aluminum's high value is a p95 from a small global sample; ceramics rests on nine
buildings; battery copper is a vehicle proxy; glass output figures are rough proxies; the IEA's own per-MW
table was read through a republished copy; US household electricity end uses are averages over the
households that have each use.

## Against the earlier rough pass

| | Earlier | Now (central blend) | Why |
|---|---|---|---|
| Concrete | 960 kg/m² | 1,075 | 960 is the US multifamily median; measured towers of 20 or more storeys run 956 to 1,300 |
| Steel | 60 kg/m² | 51 | RASMI median; towers in the database range from 29 to 100 |
| Copper | 2.5 kg/m² | 1.02 | CDA's figures give 1.0 to 1.4; no opened source supports 2.5 |
| Embodied energy | 5,000 MJ/m² | 3,560 (1,670 to 11,200) | process-based ICE factors; hybrid factors would roughly double it |
| Basis | 4,500 sq ft per person | 733 m² gross per household | per household is 2.5 times less floor area than per person |
