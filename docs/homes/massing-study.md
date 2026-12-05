# Massing study: a new form for the young people's tower

Building `single`, after the Pinwheel was rejected (four arms turning about a hub read as a swastika). Script: `tests/audit/massing.mjs`. Every number below is computed by it; `node tests/audit/massing.mjs --png` redraws the sheets. No existing file was changed.

![Contact sheet](../../tests/out/massing-sheet.png)

Single cards: `tests/out/massing-{trefoil,trio,hill,crescent,petals,fan,twin,pinwheel}.png` (and `.svg`). Symbol sheet: `tests/out/massing-symbols.png`. Raw numbers: `tests/out/massing.json`.

## Recommendation

**Build the Sun Crescent (D). Runner-up: the Trefoil (A), built as the Twin Trefoil (G) if 176 m is too tall.**

The study's one finding is that a 418 m² home wants to be a bar 14.4 m deep with both long sides in the open. Only three forms give that with nothing opposite: the crescent, the trefoil and its twin. Wedge towers (E, F) have more wall than any, but more than half of it looks into a slot at a neighbour.

Why the crescent over the trefoil:

- Same daylight (87% of the floor within 6 m of a window wall, all of it within 8 m) at 6 homes a floor and 104 m, not 3 a floor and 176 m.
- Every home faces the sun: 8 hours on 21 December for the worst home, against 3.3.
- 94 m² of circulation per home against 180 (the Pinwheel has 207).
- The front door stays on the long north flank, where the Pinwheel lofts A to D already have it. In a trefoil the door moves to the wing's root and the 17 m hall the last review removed comes back.
- Four stairs pass the toolkit's rule as drawn. The trefoil passes only with two stair towers on 10.7 m bridges.
- No arcs: six plain rectangles turned 16° to each other.

What it costs: it is a slab 215 m long, not a point tower. See the risks in the brief.

## Research

Opened and read on 2026-12-04. "n.s." means the source opened does not state it; nothing is filled in from memory.

| Precedent | What the source says | Lesson used |
|---|---|---|
| [Lake Point Tower](https://en.wikipedia.org/wiki/Lake_Point_Tower) | Three arms 120° apart (four were first drawn), 70 floors, 197 m; a triangular core 59 ft wide with nine lifts and three stairs; curved walls for several views per flat | A: three wings, stairs in the core |
| [Burj Khalifa](https://www.som.com/projects/burj-khalifa/), [Wikipedia](https://en.wikipedia.org/wiki/Burj_Khalifa) | Y plan; each wing buttresses the others through a six-sided hub; each wing has its own escape stairs; 27 spiralling setbacks so that wind vortices cannot organise | A: stiff in torsion; stairs can leave the hub |
| [Marina City](https://en.wikipedia.org/wiki/Marina_City) | 65 storeys, 179 m; 16 sector flats a floor round a 9.8 m core; each ends in a 16.3 m² half-round balcony | E: petals; one outside wall each |
| [Vancouver floor-plate bulletin](https://guidelines.vancouver.ca/bulletins/bulletin-residential-tower-floor-plates.pdf), [Vancouverism](https://en.wikipedia.org/wiki/Vancouverism) | Plates of 510 to 700 m², 605 m² the norm, up to 745 m² in mass timber; slim towers on a podium for light between them | A point tower's plate holds 1.5 of our homes: the type does not scale to 418 m² |
| [Unité d'Habitation](https://archeyes.com/unite-d-habitation-de-marseille-le-corbusiers-visionary-masterpiece/), [Wikipedia](https://en.wikipedia.org/wiki/Unit%C3%A9_d%27habitation) | 137 × 24 × 56 m, 337 flats; an inside street every third floor; each flat on two levels, running the full depth; long axis north to south | D: skip-stop, through homes |
| [Park Hill](https://en.wikipedia.org/wiki/Park_Hill,_Sheffield) | 995 homes; decks about 3 m wide on every third storey, a flat below and a maisonette at and above; ranges at obtuse angles, linked by bridges | D: kinked slab, decks |
| [Robin Hood Gardens](https://en.wikipedia.org/wiki/Robin_Hood_Gardens) | 213 flats, 7 and 10 storeys; decks every third floor; bedrooms on the quiet side | D: decks on the noisy side |
| [Kanchanjunga](https://charlescorreafoundation.org/2022/03/13/kanchanjunga/) | 21 m square, 84 m high, 32 flats; interlocking sections; two-storey corner gardens; faces east and west for breeze, verandahs as the second defence | Deep gardens cut into the corners |
| [Habitat 67](https://en.wikipedia.org/wiki/Habitat_67) | 354 boxes of 11.7 × 5.3 m make 146 homes on up to 12 storeys; each has a garden of 20 to 90 m² on a roof below | C |
| [Mountain Dwellings](https://en.wikipedia.org/wiki/Mountain_Dwellings) | 80 homes on 11 floors facing south, each with a garden on the roof in front; 480 cars underneath; inclined lift | C: the hollow must hold something |
| [VIA 57 West](https://en.wikipedia.org/wiki/VIA_57_West), [8 House](https://en.wikipedia.org/wiki/8_House) | 142 m "courtscraper", 709 homes round a court; 8 House pushed down at the south-west so sun reaches the court | A court tower needs its south side cut away; not carried forward |
| [The Interlace](https://en.wikipedia.org/wiki/The_Interlace), [Pinnacle@Duxton](https://en.wikipedia.org/wiki/The_Pinnacle@Duxton) | 31 six-storey bars stacked on a hexagonal grid; seven 50-storey towers linked at floors 26 and 50 by two 500 m sky gardens | B, G: bridges at club floors |
| [Linked Hybrid](https://en.wikipedia.org/wiki/Linked_Hybrid), [Gasometers](https://en.wikipedia.org/wiki/Gasometer,_Vienna) | 750 flats, 21 floors (bridges n.s. on the page); gasometers 60 m across, 70 m high | Ring considered and dropped: a court under 60 m wide gets no winter sun at 104 m |
| [Absolute World](https://en.wikipedia.org/wiki/Absolute_World) | 56 floors turning 209° base to top | Rejected: a turning stack draws a whirl in roof plan |
| [Mjøstårnet](https://en.wikipedia.org/wiki/Mj%C3%B8st%C3%A5rnet) | 18 storeys, 85.4 m, glulam frame, CLT for cores and balconies, concrete floors on the top seven | Timber is proven to 18 storeys, not 29 |

Plate depths, homes per core and façade per flat are n.s. in most of these pages; the candidates' figures are measured instead.

**Stair separation.** [IBC 1007.1.1, read in the Seattle Building Code 2018, chapter 10](https://www.seattle.gov/documents/Departments/SDCI/Codes/SeattleBuildingCode/2018SBCChapter10.pdf): exits are placed apart by half "the maximum overall diagonal dimension of the building or area to be served measured in a straight line". Exception 2 makes it a third when sprinklered. Exception 1: where stairs "are interconnected by a 1-hour fire-resistance-rated corridor ... the required exit separation shall be measured along the shortest direct line of travel within the corridor." The toolkit applies exception 2 in a straight line; it could also accept exception 1. Both are reported below.

## Candidates

All have 120 homes of 418.1 m² and one home shape. Sun is self-shading only: no neighbouring towers.

| | A Trefoil | B Three Sisters | C Hill | **D Sun Crescent** | E Six Petals | F Sun Fan | G Twin Trefoil | X Pinwheel |
|---|---|---|---|---|---|---|---|---|
| Homes a floor × floors | 3 × 40 | 6 × 20 | 6 × 20 | **6 × 20** | 6 × 20 | 5 × 24 | 6 × 20 | 4 × 30 |
| Levels, height | 49, 176 m | 29, 104 m | 20, 72 m | **29, 104 m** | 29, 104 m | 34, 122 m | 29, 104 m | 40, 144 m |
| Outside wall per home | 72.5 m | 58.5 | 57.8 | **72.5** | 76.0 | 77.2 (least 69.1) | 72.5 | 67.8 |
| …with 18 m clear ahead | 66.0 m | 58.5 | 34.5 | **59.0** | 29.9 | 31.7 | 66.0 | 47.9 |
| Floor within 6 m / 8 m of it | 87 / 100% | 67 / 80% | 66 / 79% | **87 / 100%** | 86 / 98% | 87 / 99% | 87 / 100% | 78 / 93% |
| Deepest point | 7.2 m | 12.3 | 14.1 | **7.2** | 9.2 | 8.6 | 7.2 | 9.9 |
| Compass sides | 3 | 3 | 3 | **3** | 3 | 3 | 3 | 4 |
| Homes with 2 h sun, 21 Dec / equinox | 100 / 100% | 100 / 100% | 100 / 100% | **100 / 100%** | 78 / 100% | 100 / 100% | 100 / 100% | 100 / 100% |
| Hours of sun 21 Dec, mean (least) | 7.0 (3.3) | 6.7 (2.0) | 8.3 (8.3) | **8.2 (8.0)** | 5.9 (1.3) | 6.7 (3.5) | 6.9 (2.5) | 6.6 (3.5) |
| Open horizon, mean (least) | 293° (290) | 294° (285) | 194° (165) | **305° (305)** | 240° | 246° (220) | 276° (260) | 270° |
| Circulation per home | 180 m² | 119 | 126 | **94** | 106 | 135 | 180 | 207 |
| Door to lift / stair / second stair | 11 / 34 / 34 m | 5 / 15 / 15 | 18 / 18 / 18 | **22 / 22 / 55** | 13 / 33 / 33 | 22 / 36 / 36 | 11 / 34 / 34 | 17 / 22 / 32 |
| Stairs apart, of ⅓ diagonal needed | 39.0 of 37.3 ✓ | 19.5 of 18.2 ✓ | 213 of 73 ✓ | **196 of 69 ✓** | 39.0 of 37.4 ✓ | 36.0 of 34.6 ✓ | 39.0 of 37.3 ✓ | 31.4 of 27.2 ✓ |
| …how | stair towers on bridges; in the hub 16 m, fails both readings | per tower | 7 stair lanes | **4 stairs on the deck** | stair towers close 2 slots; in the hub 30 m, fails | native, north bar | as A | native |
| Slenderness (least width) | 2.4 (73 m) | 1.2 | 0.6 | **1.8 (57 m)**; one segment alone 7.2 | 1.3 | 2.0 | 1.4 | 2.5 |
| Home-floor plate; hub and stairs | 1,939; 487 m² | 3,621; 717 | 5,550; 649 | **3,210; 296** | 3,520; 619 | 3,053; 673 | 3,878; 975 | 2,765; 829 |
| Footprint | 87 × 100 m | 118 × 95 | 216 × 116 | **215 × 79** | 89 × 89 | 92 × 68 | 200 × 86 | 58 × 58 |
| Club floor net; podium needed per level (3 levels, 75% net) | 1,416; 6,764 m² | 3,854; 1,344 | band behind homes, 31,100 in all | **3,232; 2,729** | 2,868; 3,537 | 2,380; 3,563 | 3,213; 2,771 | 1,935; 4,207 |
| Terrace; wind index | prow; 1.62 | end balcony; 1.30 | 139 m² roof garden; 0.92 | **south balcony 68 m²; 0.87** | outer balcony; 1.23 | outer balcony; 1.27 | prow; 1.45 | prow; 1.56 |
| Drawable now | needs 120° placement | yes, three plates | yes | **needs 16° placement; no arcs** | needs 60° | needs free angles | needs 120° | yes |

Rules used. Outside wall: walls facing open air, sampled at 0.5 m. Sun: 15-minute steps at 40.7° N, a home counts when 3 m of wall is lit, sun over 5° and more than 10° off the wall; lowest, middle and top home floors. Open horizon: 5° directions clear for 300 m. Distances run along a hand-drawn corridor graph; homes on a floor without a deck add 8 m for their flight. Wind index: (mean terrace height ÷ 10 m)^0.22 × exposure (prow 1.0, balcony 0.85 to 0.9, walled garden 0.7, lee of the arc 0.6); a proxy, not a wind study.

Notes. **B** halves the height but its homes are 16.8 m deep: worse daylight than the Pinwheel. **C** gives every home a 139 m² garden and all-day sun, but one aspect, a 2.5 ha footprint and a slab leaning 91 m. **E** fails the winter sun test for the two northern petals. **F** is the only wedge form that passes the stair rule natively and puts no home to the north.

## Symbol check

![Symbol sheet](../../tests/out/massing-symbols.png)

Test (`symbolTest`): the silhouette is rasterised and compared with itself turned 180°, 120°, 90° and 60° and with its best mirror image. **Banned: four-fold, no mirror axis, four or more arms.** Any other turning figure without a mirror axis is flagged. Home floor, roof plan, club floor and podium are each tested. Controls: the Pinwheel is caught (r4 1.00, mirror 0.66); a made-up three-armed pinwheel is flagged as a triskelion; a Greek cross passes the hate-symbol test.

| Form | Test | Read by eye |
|---|---|---|
| A, G | clear (mirror 1.00) | A plain Y; twinned, a W. Safe only while the wings are radial: slide them past the hub and it becomes a triskelion, which the test flags. Keep the two stair towers symmetrical. |
| B | clear | Three blocks; with bridges, an arch. No reading. |
| C | clear | A comb, then a stepped rectangle. |
| D | clear | A crescent. Not a hate symbol; with a star it is a religious and national emblem, so put no star-shaped pavilion in its focus. |
| E | clear | A six-bladed flower. Flared blades in fours would make a cross pattée (the Iron Cross): never reduce it to four. |
| F | clear | A scallop or hand fan. |
| X | **BANNED** | The rejected plan. |

## Brief for the architect: the Sun Crescent

Coordinates in metres, x east, **y north** (flip y for the toolkit), origin at the middle of the south face. `node tests/audit/massing.mjs --brief crescent` prints them all.

**Plate.** Six rectangles of 29.03 × 14.4 m tangent to a circle of 110 m radius centred at (0, −110), concave side south, in three segments of two.

| Home | Centre bearing from (0, −110) | Corners (south-west, north-west, north-east, south-east) |
|---|---|---|
| c0 | −45.2° | (−83.2, −47.8) (−93.4, −37.7) (−72.9, −17.1) (−62.7, −27.2) |
| c1 | −29.1° | (−62.7, −27.2) (−69.7, −14.7) (−44.3, −0.5) (−37.3, −13.1) |
| c2 | −8.0° | (−28.7, −10.2) (−30.8, 4.0) (−2.0, 8.1) (0, −6.2) |
| c3 to c5 | +8.0°, +29.1°, +45.2° | mirror images in x |

- **Joints:** in each segment the homes touch at their south corners and open 4 m on the north: triangles of 28.7 m² at (−62.7, −27.2) (−69.7, −14.7) (−72.9, −17.1); (0, −6.2) (2, 8.1) (−2, 8.1); and the mirror. Each holds two private flights, a platform lift and the risers.
- **Gaps:** 9.6 m between segments at bearings ±18.6°. North half: a core of 7.8 × 7.7 m (stair, two lifts, robot dock), centre (±36.4, −1.7). South half open on home floors.
- **End stairs:** 5.8 × 7.7 m with one evacuation lift, centres (±93.5, −44.8).
- **Deck:** 2.4 m, open, on the north face from end stair to end stair, 0.9 m off the wall on brackets so north windows have a planted gap. Front doors at about three fifths along the north flank.

**Stack, 29 levels.** 0 to 2 podium; then five neighbourhoods of five levels (base 3 + 5n): walk-down homes, deck homes, **club floor**, deck homes, walk-up homes; level 28 roof. A neighbourhood is 24 homes; nobody is more than two levels from their club. A deck stretch between cores serves 4 doors.

**Home types.** Deck floors: lofts A, B, C and the step-free D almost as drawn (wing frame: long side south, door north). Put D beside a gap core. Walk-up and walk-down floors: the same plans entered through the joint at the north corner, 8 m from the deck door. The four homes beside a gap have a third open side, 9.6 m from the neighbour: bedrooms there need screens. Terraces are 2.4 × 28.2 m on the south; recess part of each home to make one outdoor room 4 m deep.

**Club floors.** The whole arc, 3,232 m² net; the gaps become glazed winter gardens on the route between lifts. Each of the three segments is a column-free shell of 870 m²: two for the neighbourhood, one open to all, as now.

**Podium.** 2,729 m² gross a level is enough. Put it inside the curve as a south forecourt building of three levels with the arc's ground floor open through at the gaps.

**Known risks.**
1. It is a wall 215 m long and 104 m high. On 21 December at noon its shadow runs about 215 m north. It must stand on the north edge of the life cluster; the sun figures assume open ground to the south.
2. A segment alone is 7.2 slender. The gap cores must work as radial fins and the club floors as belts across all three.
3. A concave south face gathers southerly wind at the base; test before promising still terraces.
4. Deck past north windows: kitchens and workrooms there, bedrooms south or at the ends.
5. Half the homes are a flight from the deck. Step-free homes are on deck floors only (60 of 120).
6. Middle homes have their second stair 55 m away, the first 22 m. Routes part at the door.
7. Gross area will still be near 800 m² a household until the overhead is redesigned.

## What the toolkit needs

- `place()` at any angle (now 0, 90, 180, 270), with `win()` and `against()` working on walls that are not N, E, S or W. Arcs are not needed.
- `stair-separation` per structure, with the corridor-measured alternative of IBC 1007.1.1 exception 1.
- A home entered from a deck on another level (skip-stop) in the escape rules.
- For B and G: several structures in one building.
- `symbolTest` as a validator rule (`plan-symbol`) on every floor and the roof.
