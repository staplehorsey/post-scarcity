# Reference Homes: schema, helpers, renderer and validator

A building is a plain ES module in `src/homes/buildings/` that default-exports data built with the
helpers in `src/homes/schema.js`. Register it in `src/homes/buildings/index.js` and it appears as a
tab on `homes.html`. The worked example is `buildings/sample.js`; read it alongside this file.

```
src/homes/geom.js        polygon area, point in polygon, overlap, shared edges, transforms
src/homes/schema.js      vocabulary, furniture sizes, authoring helpers, resolver, computed schedule
src/homes/furniture.js   the line drawing for each furniture kind
src/homes/plan.js        SVG renderer: renderUnit, renderFloor, renderSection, renderAxon, renderSchedule
src/homes/validate.js    validateBuilding(b) -> { errors, warnings, metrics }
src/homes/check.mjs      command line: validate and write SVGs
src/homes/app.js, homes.css, ../../homes.html   the page
```

## The loop for an architect

```
node src/homes/check.mjs family            # errors, warnings, metrics for buildings/family.js (once registered)
node src/homes/check.mjs family --svg      # also writes tests/out/family-*.svg (standalone, open in a browser)
node tests/homes.shot.mjs family           # screenshots of the page: tests/out/homes-family-*.png
node --test tests/homes.test.mjs           # the toolkit's own tests
```

`check.mjs` exits non-zero while there are errors. Warnings are judgement calls: fix them or defend them
in your rationale. Look at your screenshots.

## Conventions

- **Metres.** x runs east (right), **y runs south (down)**, as on screen. North is up unless `building.north` (degrees clockwise) says otherwise.
- **Angles are clockwise.** Furniture at `rot: 0` has its back (headboard, sofa back, the wall side of a worktop) to the north; 90 to the east; 180 south; 270 west.
- **Geometry is to wall centre lines.** The renderer gives walls thickness (0.30 m outside and party walls, 0.12 m inside a home, 0.18 m between shared rooms), centred on the lines you draw. So a room drawn 3.6 m wide is about 3.4 m clear. Areas are computed on the centre lines.
- **A polygon** is an array of `[x, y]` points, not closed. `rect(x, y, w, h)` makes one. Any simple polygon works for rooms, outlines, plates and spaces (L shapes, notches); curves do not exist.
- **Nothing is typed twice.** Areas, the schedule, residents, levels and wall positions are computed. `residents` and `storeys` on the building are optional cross-checks (a warning if they disagree with the drawings).

## The area rule (what the validator enforces)

| Budget | Rule | How it is measured |
|---|---|---|
| Private dwelling | 418.06 m² (4,500 sq ft) per household, **each unit type ± 1%** | area of the unit `outline` less its outdoor rooms |
| Shared commons | 185.81 m² (2,000 sq ft) per household, **building total ÷ households, ± 2%** | every floor space in category `commons`, times the levels it repeats on |
| Lifts, stairs, corridors | outside both budgets, own schedule line | category `circulation` |
| Plant, risers, stores, structure | outside both budgets | category `overhead`, plus any plate area nothing claims |
| Terraces, gardens | on top, reported per household | `private-outdoor` and `shared-outdoor` |

Every space falls in exactly one category: `private`, `private-outdoor`, `commons`, `shared-outdoor`,
`circulation`, `overhead` or `void`. Rooms inside a unit are `private`, or `private-outdoor` when the
room type is outdoor (terrace, balcony, patio, garden) or the room has `outdoor: true`. A winter garden
is indoors (private) unless you mark it `outdoor: true` (open to the air). A floor space takes the
category of its type (table below); override with `cat: '...'`. A daylit landing designed as a room is
type `landing`: it counts as commons and people may walk through it.

Gross internal area of a floor = plate area less open-air space and voids. Net to gross =
(private + commons) ÷ gross internal. A floor with `roof: true` is all open air.

## Building

```js
import { building, floor, unit, room, space, core, door, entry, open, win, f, against, kitchenRun,
  array, place, note, route, stop, rect, mirrorX, mirrorY } from '../schema.js';

export default building({
  id: 'family',                    // used in URLs and file names
  name: 'The Courtyard cluster',
  phase: 'Family',                 // shown on the tab
  tagline: '...', description: '...',
  household: 4,                    // design household size (people); information only
  residents: 128, storeys: 9,      // optional cross-checks against what is drawn
  north: 0,                        // degrees clockwise from up
  minOutdoorDepth: 3.0,            // minimum depth of the private outdoor room (default 2.4; families 3.0)
  plate: [...polygon...],          // default floor plate; a floor may give its own. An ARRAY of polygons is allowed
                                   // (several volumes on one level, joined by `bridge` or `gallery` spaces drawn inside a plate polygon)
  grid: { x: [0, 7.2, ...], y: [0, 7.2, ...], column: 0.5, columns: 'walls' | 'all' | false },
  cores: [ core('s1', 'stair', rect(...)), core('l1', 'lift', rect(...), { cars: 2 }), core('r1', 'riser', rect(...)) ],
  units: { A, B },                 // unit types, by id
  floors: [ground, home, roof],    // floor TYPES, any order
  outdoor: [ space('court', 'court', rect(...), { name, note }) ],   // site-level gardens, drawn on the ground-floor plan
  siteFurniture: [ f('tree', x, y), ... ],
  section: { y: 6 },               // where the section cuts (a y coordinate); default mid-depth
  routes: [ route('saturday', 'A Saturday in the house', [ stop([x, y], 'Coffee at the bar', { floor: 'ground', time: '09:20', via: [[x, y], ...] }), ... ]) ],
});
```

Cores belong to the building and appear on every floor (give a core `levels: [from, to]` to stop it
short, or give a floor its own `cores`). A stair is anything of kind `stair`; a lift core has `cars`.

## Floor types

```js
const home = floor({
  id: 'home', name: 'Dwelling floor',
  levels: [1, 4],                  // inclusive range this type repeats on, or a single number. Ground is 0. Levels must be contiguous across types.
  height: 3.6,                     // floor to floor
  roof: false,                     // true: open to the sky, nothing counts as internal area
  plate: [...],                    // optional: this floor's own outline(s)
  description: '...',
  units: [ place('A', { at: [0, 0] }), place('B', { at: [40.8, 0], mirror: 'x', label: 'B north-east' }) ],
  spaces: [ space('street', 'gallery', [rect(...), rect(...)], { name: 'Landing' }), space('north', 'landing', rect(...), { name, note, host }) ],
  doors: [ door('street', 'north', { kind: 'opening', w: 1.8, at: [28.8, 9.6] }), door('lobby', 'out', { kind: 'double', w: 1.8, at: [33.6, 0] }) ],
  windows: [ win('north', 'N', { full: true }) ],
  furniture: [ f('table.round', 28, 1.6), ... ],     // floor coordinates
  notes: [ note('Front door', [33.6, 1.0]) ],
});
```

- `place(unitId, { at, rot, mirror, label })`: the unit is mirrored in its own frame (`'x'` left-right, `'y'` top-bottom, `'xy'` both), rotated clockwise by `rot` (0, 90, 180, 270), then moved so **the top-left corner of its bounding box lands on `at`**. You never work out rotation origins.
- `space(id, type, shape, opts)`: `shape` is one polygon or an array of polygons (parts of one space; no walls are drawn between its parts). Options: `name`, `note` (a caption, in italics), `host` (who runs it), `cat` (override the category), `walk: true` (escape routes and front doors may use it), `landing: 'east'` (name the landing a piece of corridor belongs to, for the 8-door rule), `wall: false` (no walls round it), `planting: false | number` (auto planting off, or a density), `outdoor: true`, `label: false`.
- Floor `doors` join two space or core ids, or a space and `'out'` (the plate edge). Floor `windows` use the same `win()` as units.

### Space and room types (fixed vocabulary)

| Use | Types |
|---|---|
| Dwelling rooms, habitable (need a window) | `living` `kitchen` `dining` `bedroom` `guest` `study` `studio` `workshop` `playroom` |
| Dwelling rooms, other | `nook` `bath` `wc` `laundry` `utility` `entry` `hall` `storage` `dressing` `pantry` `wintergarden` |
| Private outdoor | `terrace` `balcony` `patio` `garden` |
| Commons (category `commons`) | `restaurant` `cafe` `bar` `sharedkitchen` `theatre` `rehearsal` `music` `cinema` `hallroom` `gym` `makerspace` `library` `classroom` `nursery` `clinic` `care` `spa` `pool` `sauna` `lounge` `landing` `guestsuite` `cowork` `toollibrary` `toylibrary` `shop` `sharedlaundry` `park` `playground` `growing` (and any dwelling room type used as a floor space) |
| Circulation (category `circulation`) | `lobby` `corridor` `gallery` `bridge` `circulation`, and cores `stair` `lift` |
| Overhead (category `overhead`) | `riser` `plant` `service` `refuse` `bikestore` `store` `storage` `utility` |
| Shared outdoor | `court` `roofgarden` `skypark` `pv`, or any type with `outdoor: true` (for example a `park` open to the air) |
| Not floor at all | `void` |

Flags that matter to the validator: **sleep** (`bedroom`, `guest`); **venue**, meaning loud (`restaurant` `bar`
`theatre` `rehearsal` `music` `cinema` `hallroom` `gym` `makerspace` `playground`); **storage**
(`storage` `dressing` `pantry`); **wet** (tiled hatch: `bath` `wc` `laundry` `spa` `pool` `sauna` `sharedlaundry`);
**garden** (green tone and automatic planting: `wintergarden` `garden` `park` `playground` `growing` `court` `roofgarden` `skypark`);
**walk** (`lobby` `corridor` `gallery` `bridge` `circulation` `landing` `court`).
Use `name` freely ("Bath house", "Toy library"); the type drives the rules, the name is what people read.

## Unit types

```js
const A = unit({
  id: 'A', name: 'Corner house',
  occupants: 2,                    // people (for residents and per-person metrics)
  accessible: false,               // true switches on the step-free, door and turning-circle checks
  description: '...',
  outline: rect(0, 0, 26.4, 16.8), // the dwelling outline, terraces included. Default: the bounding box of the rooms
  rooms: [ room('living', 'living', rect(7.2, 0, 8.4, 6.6), { name: 'Living room', note: 'Long view north' }), ... ],
  doors: [...], windows: [...], furniture: [...],
  notes: [ note('Morning coffee', [3.6, 2.7]) ],
  routes: [ route('morning', 'A weekday morning at home', [ stop([9.6, 13.4], 'Wake to light from the court', { time: '06:50' }), ... ]) ],
});
```

Draw the unit in its own frame with its top-left at the origin. Rooms should tile the outline exactly
(the validator reports gaps and overlaps). Room options: `name`, `note`, `main: true` (the main
bedroom), `outdoor: true`, `level` (a step, in metres; breaks step-free), `habitable: false` to waive the window rule for one room.

**Doors** are found on the wall two rooms share; you never give both end points.

```js
entry('entry', { at: [26.4, 14.6], w: 1.0, hinge: 'end' })   // the front door, on the unit outline
door('gallery', 'bed1', { w: 0.9, offset: 0.4, into: 'bed1' })
door('living', 'terrace', { kind: 'glazed', w: 2.4 })         // sliding glass: also counts as a window
door('entry', 'gallery', { kind: 'opening', w: 2.0 })         // a gap in the wall, no leaf
open('living', 'kitchen')                                     // no wall at all between the two
```

- Position along the wall: `offset` (metres from the wall's **start**, its west or north end, to the near jamb), or `at: [x, y]` (a point on the wall; also picks which wall when the rooms share several), or `pos` (0 to 1), default centred.
- `w` is the clear width. `hinge: 'start' | 'end'` (which jamb). `into`: the room the leaf swings into (default the second room; front doors swing in).
- `kind`: `hinged` (default), `double`, `sliding`, `pocket`, `glazed`, `opening`. `step: 0.02` records a threshold step.
- Rooms joined by `open()` or by an `opening` 1.8 m or wider share daylight (one daylight zone).

**Windows** sit on a named edge of a room: the wall facing `'N'`, `'E'`, `'S'` or `'W'` (or an edge index for odd polygons).

```js
win('living', 'N', { full: true })          // the whole wall less 0.3 m each end
win('studio', 'W', { count: 3, w: 1.8 })    // three, evenly spaced
win('pantry', 'N', { w: 0.9, kind: 'high' })// clerestory (dashed glass line)
win('bed1', 'S', { w: 3.0, offset: 1.5 })   // or pos, or at: [x, y]
```

A window must face the outside: beyond the unit outline (and, once placed, beyond the plate or onto an
outdoor space), or onto one of the unit's own outdoor rooms, or into a winter garden that itself has a window.

**Furniture** comes from a library with real sizes (`FURNITURE` in `schema.js`).

```js
f('bed.king', x, y, { rot: 270 })                 // (x, y) is the TOP-LEFT of the footprint as drawn, whatever the rotation
against(bed1, 'W', 'bed.king', 3.0)               // back to the west wall, 3.0 m along it from its north end
against(living, 'S', 'bookshelf', 4.2, { w: 3.6 })// widths and depths can be overridden with w and d
against(room, 'N', 'sofa.3', 'c')                 // centred; a negative number measures from the far end; gap: 0.1 stands it off the wall
kitchenRun(kitchen, 'S', 0.3, { w: 3.6, sink: 0.5, hob: 2.3, fridge: 'end' })   // worktop + sink + hob + fridge, tagged for the work triangle
array(f('table.rest4', 1.4, 1.4), { nx: 4, ny: 2, dx: 3.0, dy: 3.0 })           // repeats; works on furniture, spaces and placements
f('armchair', 13.3, 1.4, { rot: 50 })             // free angles turn about the centre of the footprint
```

`against()` takes the room object you made with `room()` (or any rect) and only suits rectangular rooms.
Nested arrays are flattened, so helpers that return several items can go straight into the list.

The library (width × depth in metres at `rot: 0`):

| Group | Kinds |
|---|---|
| Beds | `bed.single` 0.9×2.0, `bed.double` 1.5×2.0, `bed.queen` 1.6×2.0, `bed.king` 1.8×2.0, `bed.cot`, `bed.bunk`, `bedside` |
| Seating | `sofa.2` 1.6×0.9, `sofa.3` 2.2×0.95, `sofa.corner` 2.7×2.0, `armchair`, `rocker`, `chair`, `stool`, `bench`, `bench.park`, `windowseat`, `lounger`, `beanbag` |
| Tables (drawn with chairs and places set; the footprint includes the chairs) | `table.dining4` 1.3×1.9, `table.dining6` 1.9×1.9, `table.dining8` 2.5×2.0, `table.dining10`, `table.long` 3.6×1.9, `table.round` 2.1×2.1, `table.rest2`, `table.rest4`, `table.cafe`, `table.coffee`, `table.side`, `desk` 1.5×1.25, `desk.homework`, `schooldesk` |
| Storage (counts toward the 8%) | `wardrobe`, `bookshelf`, `shelves`, `cupboard`, `locker`, `bootbench`, `coats`, `toybox`, `toolwall`; also `bike`, `bikerack`, `pram` |
| Kitchen | `counter`, `sink`, `hob`, `range`, `fridge`, `oven`, `dishwasher`, `island`, `island.stools`, `kitchen.pass` |
| Bath and laundry | `bath` 0.8×1.75, `shower` 0.9×0.9, `shower.level` 1.2×1.2 (no step), `wc`, `basin`, `basin.double`, `washer`, `dryer`, `sink.utility`, `airer` |
| Work and play at home | `workbench`, `easel`, `drawingtable`, `sewing`, `loom`, `wheel`, `kiln`, `piano.upright`, `piano.grand`, `drums`, `tv`, `fireplace`, `stove`, `rug`, `playmat` |
| Access | `turn`: a 1.5 m wheelchair turning circle (dashed terracotta) |
| Planting | `plant`, `planter`, `hedge`, `herbbed`, `herbbed.high` (standing height), `tree`, `tree.small`, `lawn`, `greenhouse`, `compost`, `beehive`, `raintank`, `pergola`, `pv` |
| Children | `sandpit`, `swing`, `slide`, `climber`, `playhouse`, `den`, `trampoline`, `seesaw`, `hopscotch`, `cot` |
| Venues and commons | `bar.counter`, `stage`, `seats`, `set.flat`, `set.door`, `set.bed`, `set.table`, `screen`, `mirrorwall`, `barre`, `pool`, `pool.lap`, `hottub`, `plunge`, `fountain`, `sauna.bench`, `massage`, `couch.exam`, `blackboard`, `reception`, `mailboxes`, `firepit`, `treadmill`, `weights`, `mat`, `pingpong`, `pooltable`, `printer`, `lathe`, `tablesaw` |

Items marked free in the library (`rug`, `turn`, `shower.level`, `tree`, `pergola`, `stage`, `playmat`...) do not block
anything. A missing kind is one entry in `FURNITURE` (size) plus one function in `furniture.js` (drawing); the tests check both exist.

**Captions and routes.** `note` on a room or space is a short caption in italics under its label ("morning sun",
"homework table"); it also shows in the hover card. `note(text, [x, y])` puts a free caption anywhere.
A `route` is a numbered walk with a caption and a time at each stop; `via` points bend the path through
doors. Unit routes are in unit coordinates; building routes name a `floor` per stop and can run over several floors.
The page shows them under "A day at home" and "A day in the life".

**Variants.** `mirrorX(A, 'A2', { name })` and `mirrorY(...)` make a mirrored unit type. Usually you do not
need them: `place('A', { mirror: 'x' })` mirrors one placement.

## Renderer (`plan.js`)

All functions are pure and return strings. Options: `width` (the pixel width it will be shown at; labels
and line weights are laid out for that) or `pxPerM`; `standalone: true` embeds the stylesheet; `furniture`,
`dims`, `daylight`, `labels`, `notes`, `grid`, `route`, `title`.

- `renderUnit(b, unitId, opts)`: walls with thickness and poché, door swings, windows as three lines with a blue glass line, furniture, hatches (decking on terraces, tiles in wet rooms, stipple in gardens), room names and areas, optional dimension strings, daylight shading (more than 6 m from a window), route, title, scale bar, north arrow.
- `renderFloor(b, floorId, opts)`: the plate with units placed, shared rooms, cores, structural grid and columns, site gardens on the ground floor.
- `renderSection(b, opts)`: every level to scale; each level is a button. `renderAxon(b, opts)`: the floor types as an exploded stack.
- `renderSchedule(b)`: HTML tables (m² with sq ft).

Labels never collide: each is tried on one line, wrapped, smaller, and name-only; then as a leader to the
margin if the room is at the edge of the drawing; otherwise it becomes a numbered key with a legend under
the plan. More labels open out as the drawing gets bigger or is zoomed. On a floor plan the rooms inside
homes are named from about 15 px per metre; below that each home gets one label.

## Validator (`validate.js`)

`validateBuilding(b)` returns `{ errors, warnings, metrics }`; each message is `{ rule, where, msg }`.

| Rule id | Level | Check |
|---|---|---|
| `private-area` | error | each unit's private area = 418.06 m² × households ± 1% |
| `commons-area` | error | building commons ÷ households = 185.81 m² ± 2% |
| `room-outside`, `room-overlap` | error | rooms inside the unit outline, not overlapping (1 cm tolerance) |
| `unit-gap` | warning | part of the outline belongs to no room |
| `unit-outside-plate`, `unit-overlap`, `unit-overlap-core`, `space-overlap`, `space-outside-plate`, `floor-overfull` | error | units inside the plate; units, cores and spaces do not overlap |
| `floor-unassigned` | warning | more than 4% of a plate belongs to nothing |
| `no-window` | error | every habitable room has a window to the outside (its own, or one in its open daylight zone; rooms lit only through the zone are listed in `metrics.units[id].borrowedLight`) |
| `window-interior`, `window-not-exterior` | error | a window faces a room or the inside of the building |
| `living-one-side` | warning | the living space is lit from one side only (rooms lit from two sides are listed in `dualAspect`) |
| `cross-ventilation` | warning | all of a home's windows face one way |
| `daylight-depth` | warning | a habitable room is deeper than 2.5 × clear height (7.5 m at 3.0 m clear) from its windows and is not lit from two sides |
| `no-entry`, `unreachable` | error | every room can be reached from the front door through doors |
| `bedroom-off-entry`, `bedroom-through-kitchen` | error | intimacy gradient: no bedroom opens straight off the entry, none is reached only through a kitchen |
| `no-threshold` | warning | the front door opens into something other than an `entry` or `hall` |
| `door-width` | error | clear width: front door 0.9 m, others 0.75 m; all 0.9 m in accessible units |
| `no-outdoor`, `outdoor-depth` | error | a private outdoor room at least `minOutdoorDepth` deep (2.4 m default) |
| `storage` | warning | storage rooms plus fitted storage furniture are at least 8% of private area |
| `work-triangle` | warning | sink, hob and fridge 4.0 to 7.9 m round the triangle (or not all three found) |
| `furniture-outside`, `furniture-overlap`, `door-swing`, `bed-access` | warning | furniture inside its room, not overlapping, clear of door swings; main-bedroom beds reachable from both sides (0.6 m) |
| `step-free`, `turning-circle` | error | accessible units: no steps; a `turn` circle that fits clear of furniture in the kitchen, a bathroom and the main bedroom |
| `bath-from-bed`, `level-shower` | warning | accessible units: a bathroom reachable from the main bedroom without crossing a living room or kitchen; level showers |
| `two-stairs` | error | two stairs on every floor that is not a roof |
| `entry-not-on-circulation`, `travel-distance` | error | each front door opens onto walkable circulation and is within 45 m of a stair, measured along the corridor |
| `one-escape` | warning | only one stair can be reached from a front door |
| `landing-doors` | error | at most 8 front doors per landing (a landing is a connected run of walkable space, or the `landing` name you give) |
| `lift-count` | error | lift cars against the rule of thumb below |
| `bedroom-lift`, `bedroom-venue` | error | no bedroom shares a wall (within 0.35 m) with a lift shaft or a venue room on its floor |
| `venue-stacking` | warning | a floor with venue rooms directly above or below dwellings |
| `levels` | error | levels overlap or skip |
| `residents`, `storeys`, `unit-unused` | warning | typed cross-checks disagree with the drawings; a unit type is never placed |
| `schema` | error | unknown ids, types or furniture; a door whose rooms share no wall |

Metrics: `privatePerHousehold`, `commonsPerHousehold`, `outdoorPerHousehold` (and its private and shared parts),
`privatePerPerson`, `commonsPerPerson`, `outdoorPerPerson`, `netToGross`, `grossInternal`, `circulationArea`,
`overheadArea`, `litShare` (share of dwelling area within 6 m, in a straight line, of a window), `maxTravel`,
`maxDoorsPerLanding`, `lifts`, `storeys`, `height`, and per unit: areas, deviation from 418.06, `dualAspect`,
`borrowedLight`, `depth` per room, `storageShare`, `workTriangle`, `litShare`.

How some of them are measured, so you can argue with them:

- Travel distance runs on a 0.3 m grid over every space with `walk` (corridors, galleries, bridges, lobbies, landing rooms, courts), from just outside each front door to the edge of the nearest stair core. Grid paths run a few per cent long, which errs on the safe side.
- Daylight depth and the 6 m share are straight-line distances to the nearest window, ignoring furniture and inner walls.
- Storage counts rooms of type `storage`, `dressing`, `pantry` and the footprints of storage furniture outside those rooms.

### The lift rule of thumb

`liftsRequired()` asks for:

1. one lift as soon as any home is above the ground floor;
2. two when 30 or more homes are above ground, or the top dwelling floor is more than 18 m up;
3. at least one car per 60 households above ground;
4. one more for every 20 storeys, or part, beyond 20.

Points 1 and 2 follow UK practice as summarised by Stannah, "Lift requirements in residential buildings UK"
(https://www.stannahlifts.co.uk/news/lifts-for-housing-developments): BS 8300-2:2018 calls for at least one
accessible passenger lift and schemes with 30 or more flats above ground should consider a minimum of two;
BS 9991:2024 asks for firefighting and evacuation lifts above 18 m, which in practice means two cars.
Points 3 and 4 are this project's own rough capacity figures, not taken from a standard: households here
are large and the commons draw people up and down all day, so 60 homes per car is deliberately generous,
and tall buildings lose time to travel. A real design would run a traffic analysis (CIBSE Guide D).
The count is the number of `cars` on lift cores that reach the dwelling floors. Add goods or venue lifts as you see fit.

## Worked example

`buildings/sample.js` is a complete small building: an H-shaped plate (67.2 × 43.2 m with two open courts),
two unit types on the same 26.4 × 16.8 m footprint (A, a corner house; B, a step-free version with turning
circles), four homes per floor on levels 1 to 4, a ground floor of commons (restaurant, theatre room, bath
house, clinic, classroom, workshop, garden room, a covered play court), a roof garden, two site courts,
captions and two routes. Its numbers: 417.6 m² private per home (−0.11%), 186.8 m² commons per household (+0.55%),
25.9 m² terrace per home. It passes with no errors and one deliberate warning (`venue-stacking`: the theatre
is under the first dwelling floor).

How the arithmetic was done, which is the part worth copying: the unit outline is 26.4 × 16.8 = 443.52 m²;
the terrace is 7.2 × 3.6 = 25.92 m²; 443.52 − 25.92 = 417.60 m², inside ± 1% of 418.06. The commons were then
sized to 16 × 185.81 = 2,973 m²: 322.6 m² of landing rooms per dwelling floor × 4, and the rest on the ground.

## Known limits

- Rectilinear plans are the happy path. Any simple polygon is accepted and measured correctly, but `against()`, dimension strings and the room-size readout assume rectangles, and there are no curved walls.
- Wall thickness is drawn, not modelled: areas and clear widths are on centre lines.
- One building per module. A plate may be several polygons (separate volumes on a level, with `bridge` spaces inside a plate polygon joining them), but separate structures with their own level counts are not modelled, and there is no site plan yet (phase H5).
- The section is a straight cut at one y; it shows what the cut crosses, not elevations beyond.
- Stairs and lifts are symbols in a core rectangle; the validator does not check stair geometry, lobby sizes or door clearances at cores. Floor-level furniture is not checked against walls (unit furniture is).
- Daylight is distance to a window, not a sun study. Orientation is recorded (`north`) and drawn, but no rule uses it.
- Columns are drawn where grid lines meet walls (`columns: 'all'` draws every intersection). Nothing checks that walls sit on the grid.
