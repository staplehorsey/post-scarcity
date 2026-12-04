# The Garden house: design rationale

Building id `elder`, data in `src/homes/buildings/elder.js`. All figures below are computed by `node src/homes/check.mjs elder`.

## Concept

A Dutch *hofje* grown up: four wings round an orchard court, 86.4 m square, six levels. Ground: a shared house open to the street. Levels 1 to 4: eight homes each, off an open garden gallery that loops the court. Roof: guest house, glasshouse, growing beds. `north` is 45°, so no wing faces due north.

## Why 32 households

Each home is a 31.2 × 14.4 m bar with two long window walls. Eight fit round a court; four floors keep the top front door 15.6 m up. Thirty-two households (72 people) can know every name and, with the street sharing, keep a pool and dining room busy. Hogeweyk works at a similar grain: houses of six or seven, and a café-restaurant the public uses.

## Area schedule (computed)

| | m² | per household |
|---|---|---|
| Private, 32 homes at 418.08 | 13,378.6 | 418.08 (+0.00%) |
| Commons: ground 4,481.3, home floors 4 × 276.5, roof 406.1 | 5,993.3 | 187.29 (+0.80%) |
| Lifts, stairs, lobbies | 1,598.4 | 49.95 |
| Plant, stores, service | 639.4 | 19.98 |
| Private loggias | 998.4 | 31.2 |
| Shared outdoor (court gardens, galleries, roof, site) | 11,139.8 | 348.1 |

Plate: 7,465 m² gross including the 2,540 m² open court; 3,898 m² enclosed on a home floor. Height 22.8 m.

Unit types: **A** garden home for two (8), **B** the same shell for one person (8), **C** corner home with an 85 m² suite behind its own front door (16).

## The principles, one by one

- **Daylight and air.** Every habitable room has its own window; rooms are 6 m deep. Kitchen, crossing and living room are one space lit from both faces. 87–89% of floor is within 6 m of a window.
- **Intimacy gradient.** Entry, living rooms, then a hall to the bedrooms.
- **Threshold.** An entry room with seat, shelf and walker space; a bench outside each door; three doors to a landing; the kitchen sink window looks onto the gallery.
- **Outdoor room.** A 5.2 × 6.0 m loggia, plus a winter garden indoors.
- **Prospect and refuge.** Long view from the living room; a library or study with a window seat.
- **Rooms that work.** No furniture warnings; work triangles 4.44–5.24 m; storage 9.4–11.3%.
- **Universal design.** Step-free; every door 0.9 m or more, most sliding; clear 1.5 m circles in kitchen, both bathrooms and main bedroom. The wet room opens directly off the main bedroom. A second bedroom is next door; in C it takes a care bed and has its own door to the bathroom.
- **Distances.** Every front door is within 22 m of a lift. The dining room stands in the middle of the orchard, about 35 m from each lift lobby, so it is within roughly 60 m of every door. Gardens are closer: a conservatory on every landing. Seats every 12–14 m on galleries and cloister.
- **Commons that get used.** Each lift opens beside a conservatory; ground-floor rooms open off the cloister and have named hosts.
- **Privacy.** Bedrooms face the gardens, not the gallery; lifts abut entries and stores.
- **Safety.** Four stairs, 15.8 m maximum travel, four bed-sized lifts (two required).
- **Structure.** Four bearing lines per wing (0 / 6.0 / 8.4 / 14.4 m), 6 m spans.
- **Children.** A corner shared with the nursery, a toy library, a swing in sight of the café.
- **Biophilia.** Orchard, kitchen garden (standing and seated beds), 16 conservatories, growing roof, solar roofs.

## Care without an institution

Care comes to the door. The C suite houses a carer, a relative or a student lodger on the Humanitas Deventer pattern (students housed free for 30 hours a month of neighbourliness). Downstairs are a clinic, a physiotherapy gym and three short-stay care rooms, each with its own wet room and a sofa for family. The nurse base is a kitchen table. The memory garden beside the care suite is a single 60 m loop with no dead ends and a landmark at each turn; one of its doors leads into the dining room. Hoists are ceiling tracks. There are no nurse stations and no corridors: the galleries are porches.

## Warnings

One, justified: `venue-stacking`. The Street Room, workshops, gym and music room sit under homes. The ground storey is 4.8 m with a transfer floor and floating floors above; the music room has a sprung box-in-box floor and closes at ten.

## Known compromises

- **The bath house is not within 60 m of every door.** It is beside the south lift. Homes at the north and east corners walk about 100 m, level and under cover, with a seat every 12 m. Every home has its own long bath.
- **The cloister (777.6 m²) is counted as commons**, as a glazed winter garden and walking loop. Without it commons would be 163 m² per household. A reviewer who reads it as a corridor should say so.
- The gallery is open air (glass screens described, not modelled): the validator only accepts a kitchen window onto outdoor space. Walks to the dining pavilion are pergolas, not rooms.
- Half the homes have their garden side to the north-west or north-east.
- C has a study but no workshop, and its suite is 25 m from the main bedroom.
- Two of three treatment rooms have no window.
- C is entered as three occupants (couple plus suite); the suite may be empty.

## Sources

- Hogeweyk: https://en.wikipedia.org/wiki/Hogeweyk
- Humanitas Deventer: https://www.wbur.org/hereandnow/2015/04/07/dutch-students-nursing-home
- HAPPI ten design criteria: https://www.housinglin.org.uk/Topics/browse/Design-building/HAPPI/
- 1500 mm turning circle, UK Approved Document M: https://labc.co.uk/news/building-regulations-approved-document-part-m-in-a-nutshell
- Alexander, *A Pattern Language*, patterns 112, 127, 159, 163.
