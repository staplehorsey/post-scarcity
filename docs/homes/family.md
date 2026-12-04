# The Courtyard cluster: design rationale

Phase H2, family building. Data: `src/homes/buildings/family.js`. Validator: 0 errors, 1 warning (justified below).

## Concept

A square ring, 91.2 m a side, round a 62.4 m court that no vehicle enters. Four wings 14.4 m deep hold eight slots of 31.2 x 14.4 m; four corner houses hold two stairs, two lifts and a landing room. Every home runs from court to street, with 31 m of window on each side. Nine dwelling floors make three neighbourhoods of three floors; in each, two slots are a sky park three storeys (10.8 m) high, glazed both sides and opening off a landing.

**54 households, 246 people, about 129 children.** Why 54: Alexander's "Connected Play" (pattern 68) reckons a child needs about 64 ordinary households, roughly 54 children, within reach without crossing traffic to find five playmates. Every household here has children, so 54 homes give more than twice that. Each stair serves 13 or 14 households, each landing two. At 11 storeys (40 m) the court is 1.5 times as wide as the wings are high.

## Area schedule (computed by the toolkit)

| | Total m² | Per household |
|---|---|---|
| Private dwellings (54 x 418.08) | 22,576 | 418.08 m² (4,500 sq ft, +0.005%) |
| Shared commons | 10,094 | 186.93 m² (2,012 sq ft, +0.60%) |
| Private outdoor rooms | 1,685 | 31.2 m² |
| Shared outdoor (court 3,894, roof 4,154) | 8,047 | 149 m² |
| Lifts, stairs, lobbies, gates | 4,172 | 77 m² |
| Plant, risers, bike and pram stores | 588 | 11 m² |

Plate 4,423.7 m² (a ring; the sim's 2,322.6 m² is an average). Unit arithmetic: 31.2 x 14.4 = 449.28, less the 5.2 x 6.0 outdoor room = 418.08. Units: A court house (4 people) x 21, B three-generation house with suite (5) x 9, C long-table house (5 to 6) x 15, D workshop house (3) x 9.

Commons are 36 landing rooms (4,355), six sky parks (2,696), ground rooms (2,975) and the Loft (69). The parks count because they are inside the frame, roofed and glazed ("gardens under cover"); without them commons would be 137 m² per household. Court and roof are not counted.

## Principles

- **Daylight.** Every habitable room has a window; 91% of each home is within 6 m of one. Kitchen, big table and family room are one zone lit from both façades.
- **Intimacy gradient.** Landing, entry, the loud half, then one door to the gallery and the quiet half.
- **Threshold.** A 1.0 m door into an entry with boot bench and pegs; mud room and laundry first left, a store for pram and bikes, pantry six steps on. Two front doors to a landing, which is a 121 m² room with windows.
- **Outdoor room.** 5.2 x 6.0 m, glazed to kitchen, family room and play room. South-wing homes are turned so it faces the sun.
- **Prospect and refuge.** A 62 m view from the sink; "the hide" between the children's rooms.
- **Rooms that work.** Work triangle 7.08 m; storage 9.9 to 12.5%; a children's bath with a tub for two.
- **Children.** Play room and outdoor room are seen from the kitchen, the court from every kitchen or family room. A room each; a loud family room and a quiet room. The main bedroom is at the far end, across the gallery from the youngest.
- **Route to play.** Front door, landing, lift, lobby, gate, court. Streets stay outside the ring.
- **Ages.** Under-fives: a toddler corner on every landing and in every park, the nest garden. Sixes to twelves: den wood, hill, ball court, climbing hall, the court. Teenagers: the Loft.
- **Commons that get used.** Laundry café by the south-west door, mud rooms between gate and lift; each room has a host.
- **Sound.** No bedroom touches a lift. The two loud parks stand on level 1 over workshop, music room and feast hall.
- **Safety.** Two stairs and two lifts per corner, 9.7 m travel, cross walls at 5.2 m, wet rooms stacked.
- **Biophilia.** Trees in 1.2 m of soil mounded on the park slabs; real ground in the court; allotments, PV and rain tanks on the roof.

## Supervised, not policed

Nobody is employed to watch. The court is seen from a kitchen or family room in all 54 homes, and from the laundry café, school rooms and nursery. Each sky park has a landing room with a glass wall on its short side and two more landings looking down. The Loft is the deliberate exception: a room and yard behind a 2 m hedge beside the allotments, where gardeners hear but cannot see. London Plan policy S4 asks for 10 m² of play space per child, overlooked and reachable by children alone; the parks and court give 51 m².

## Sources

- London Plan 2021, Policy S4: https://kirby.wa-insight.com/planning-policy-map/the-london-plan-s4-play-and-informal-recreation
- Alexander et al., *A Pattern Language*, 68 Connected Play: https://patterns-dev.github.io/patterns/clean2/apl68/apl68.htm (also 112, 127, 159, 163)
- Alterlaa, Vienna (Harry Glück, 1975 to 1986): kindergartens, schools and playgrounds in the estate; highest tenant satisfaction in Vienna (2008): https://en.wikipedia.org/wiki/Alterlaa
- Jan Gehl, *Cities for People* (2010): contact with the ground fades above about the fifth floor (from memory of the book, not checked online).

## Warning and known compromises

- **venue-stacking (justified).** Music room and workshop are under a level-1 park. Only the big room is under a home; the storey is 4.5 m and it closes at nine.
- **Single-level homes, not maisonettes**: the schema draws a unit on one level. Separation is by length and one door.
- **The suite is small** (19.8 m² plus shower), typed `studio` because the validator forbids a bedroom off an entry.
- **The gallery has no window.**
- **Children's rooms face the court**: noisy on summer evenings.
- **Sky parks are seen closely only from their landings**; kitchens are 15 to 60 m away across the court.
- **South-wing kitchens face the street**; the family room watches the court.
- **Park halls are 14.4 m clear spans** three storeys high.
- **Eight lifts for 54 homes** is generous on purpose.
