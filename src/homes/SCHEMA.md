# Reference Homes: schema, helpers, renderer and validator

A building is a plain ES module in `src/homes/buildings/` that default-exports data built with the
helpers in `src/homes/schema.js`. Register it in `src/homes/buildings/index.js` and it appears as a
tab on `homes.html`. The worked example is `buildings/sample.js`; read it alongside this file.

```
src/homes/geom.js        polygon area, point in polygon, overlap, shared edges, transforms
src/homes/schema.js      vocabulary, furniture sizes, authoring helpers, resolver, computed schedule
src/homes/furniture.js   the line drawing for each furniture kind
src/homes/plan.js        SVG renderer: renderUnit, renderFloor, renderSection, renderAxon, renderSchedule
src/homes/analysis.js    escape travel in a home, walkability, sightline ray casting, the sun study, occupancy
src/homes/validate.js    validateBuilding(b) -> { errors, warnings, metrics }
src/homes/programme.js   space programming: time budget, demand, required area, ratios between rooms, the solver, the report
src/homes/tiers.js       the two kinds of shared space: residents' rooms and open rooms, catchments, utilisation (reads src/data/services.js)
src/homes/symbol.js      the symbol check: a floor's outline against rotation and mirror images
src/homes/audit-programme.mjs   prints the tables of docs/homes/programme-audit.md
src/homes/buildings/load.js, index.js   the registry: each building file is loaded on its own; a broken one is listed in `broken`
src/homes/check.mjs      command line: validate and write SVGs
src/homes/app.js, homes.css, ../../homes.html   the page
```

## The loop for an architect

```
node src/homes/check.mjs family            # errors, warnings, metrics for buildings/family.js (once registered)
node src/homes/check.mjs family --svg      # also writes tests/out/family-*.svg (standalone, open in a browser)
node tests/homes.shot.mjs family           # screenshots of the page: tests/out/homes-family-*.png
node --test tests/homes.test.mjs           # the toolkit's own tests
node --test tests/programme.test.mjs tests/homes-fixes.test.mjs   # space programming; the fixes of phase H4b
node --test tests/homes-v3.test.mjs        # phase H5: access tiers, voting, angled geometry, skip-stop, structures, the symbol check
```

`check.mjs` prints, for each building, the validator's findings and the table "Does the space fit the people?". A building file that
cannot be loaded (mid-edit) is reported as BROKEN and the others are still checked. `check.mjs` exits non-zero while there are errors. Warnings are judgement calls: fix them or defend them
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
| Shared commons | 185.81 m² (2,000 sq ft) per household, **building total ÷ households, ± 2%** | every floor space in category `commons`, times the levels it repeats on. **Rooms you go to, not through**: see "Accounting" below |
| Lifts, stairs, corridors, landings, lobbies, galleries | outside both budgets, own schedule line | category `circulation`; roofed open-air access galleries are reported inside it as "open circulation" |
| Plant, risers, stores, structure | outside both budgets | category `overhead`, plus any plate area nothing claims |
| Terraces, gardens | on top, reported per household | `private-outdoor` and `shared-outdoor` |

Every space falls in exactly one category: `private`, `private-outdoor`, `commons`, `shared-outdoor`,
`circulation`, `overhead` or `void`. Rooms inside a unit are `private`, or `private-outdoor` when the
room type is outdoor (terrace, balcony, patio, garden) or the room has `outdoor: true`. A winter garden
is indoors (private) unless you mark it `outdoor: true` (open to the air). A floor space takes the
category of its type (table below). `cat: '...'` and `outdoor: true` can override that only with a
reason (`why: '...'`), and every override is listed in the report. **A `landing` is circulation**, however
it is furnished (this changed in phase H4a); the rooms that open off it are commons.

Gross internal area of a floor = plate area less open-air space and voids. Net to gross =
(private + commons) ÷ gross internal. A floor with `roof: true` is open air except for the rooms drawn on it.
The schedule and the page give the **enclosed gross per household and per person**, the largest plate and net to gross
beside the two budgets: the honest total the city has to build.

## Building

```js
import { building, floor, unit, level, room, space, core, door, entry, open, win, f, against, kitchenRun,
  array, place, note, route, stop, rect, mirrorX, mirrorY, frame, put, gridFill, windowRhythm, suite, sightline } from '../schema.js';

export default building({
  id: 'family',                    // used in URLs and file names
  name: 'The Courtyard cluster',
  phase: 'Family',                 // shown on the tab
  tagline: '...', description: '...',
  household: 4,                    // design household size (people); information only
  residents: 128, storeys: 9,      // optional cross-checks against what is drawn
  north: 0, latitude: 51.5,        // north: degrees clockwise from up; latitude drives the sun study
  civic: false, children: false, seats: false, sprinklered: true,   // see "Phase H4a additions"
  sections: [{ id, name, y }, { id, name, x }], destinations: [{ id, name, floor, space, max }], neighbours: [{ shape, height }],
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

A lift core takes `use: 'passenger' | 'goods' | 'robot'`, `car`, `evac`, `through`; a stair core `lobby: true`, `refuge: true`.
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

- `place(unitId, { at, rot, mirror, label })`: the unit is mirrored in its own frame (`'x'` left-right, `'y'` top-bottom, `'xy'` both), rotated clockwise by `rot` (**any angle**: 16 as readily as 90), then moved so **the top-left corner of its bounding box lands on `at`**. You never work out rotation origins. For a home set out along a curve, `place('A', bar(length, depth, { at, bearing }))` works `at` and `rot` out from the home's centre and the way it faces (see "Angled geometry").
- `space(id, type, shape, opts)`: `shape` is one polygon or an array of polygons (parts of one space; no walls are drawn between its parts, and the parts must join along at least 1.2 m). Options: `name`, `note` (a caption, in italics), `host` (who runs it), `cat` and `outdoor` (overrides: they need `why`), `walk: true` (escape routes and front doors may use it), `open: true` (circulation that is roofed but open to the air), `glazed: true`, `covered: true` (outdoor space known to have floors above), `landing: 'east'` (name the landing a piece of corridor belongs to, for the 8-door rule), `wall: false` (no walls round it; then say `guard: true` where its edge is a drop), `planting: false | number`, `label: false | 'text'` (`true` means "use the name"), `loud: true | 1 | 2 | 3`, `sleep: true`, `buffer: '...'` (the declared acoustic build-up), `occupancy: n` or `load: m² per person`, `zone: 'public'`, `sunny: true`, `accessible: true`, `access: 'residents' | 'open'` (which kind of shared space a commons room is: see "Two kinds of shared space"; a floor may give `access` as the default for its rooms), `serves` and `use` (who the room is for and which programme room it is: see "Space programming"), `affinity`, `programmeWhy`, `enclosed: true` (a walk space with walls to its walk neighbours), `rated: true` (a 1-hour fire-rated corridor).
- Floor `doors` join two space or core ids, or a space and `'out'` (the plate edge). Floor `windows` use the same `win()` as units.

### Space and room types (fixed vocabulary)

| Use | Types |
|---|---|
| Dwelling rooms, habitable (need a window) | `living` `kitchen` `dining` `bedroom` `guest` `study` `studio` `workshop` `playroom` |
| Dwelling rooms, other | `nook` `bath` `wc` `laundry` `utility` `entry` `hall` `storage` `dressing` `pantry` `wintergarden` |
| Private outdoor | `terrace` `balcony` `patio` `garden` |
| Commons (category `commons`) | `restaurant` `dininghall` `cafe` `bar` `sharedkitchen` `theatre` `rehearsal` `music` `cinema` `hallroom` `gym` `ballcourt` `climbing` `makerspace` `market` `library` `classroom` `nursery` `clinic` `care` `spa` `pool` `sauna` `changing` `lounge` `guestsuite` `cowork` `toollibrary` `toylibrary` `shop` `sharedlaundry` `park` `playground` `growing` (and any dwelling room type used as a floor space) |
| Circulation (category `circulation`) | `landing` `lobby` `vestibule` `corridor` `gallery` `cloister` `coveredwalk` (open by default) `link` (glazed) `stairlobby` `bridge` `circulation`, and cores `stair` `lift` |
| Overhead (category `overhead`) | `riser` `plant` `service` `refuse` `bikestore` `store` `storage` `utility` `toilets` `robotdepot` |
| Shared outdoor | `court` `roofgarden` `skypark` `pv`, or any type with `outdoor: true` (for example a `park` open to the air) |
| Not floor at all | `void`, `atrium` (a void that gives daylight: windows may borrow from it) |
| Inside a home only | `stair` (the internal stair of a home on several levels: one room of this type on each level, one over the other) |

Flags that matter to the validator: **sleep** (`bedroom`, `guest`, `guestsuite`, `care`, or `sleep: true` on anything);
**loud** (levels 1 to 3, table under "Sound"; `loud:` on any room or space overrides the default); **storage**
(`storage` `dressing` `pantry`); **wet** (tiled hatch: `bath` `wc` `laundry` `spa` `pool` `sauna` `sharedlaundry`);
**garden** (green tone and automatic planting: `wintergarden` `garden` `park` `playground` `growing` `court` `roofgarden` `skypark`);
**walk** (every circulation type above, and `court` `roofgarden` `skypark`).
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

**Windows** sit on a named edge of a room: the wall facing `'N'`, `'E'`, `'S'` or `'W'` (the squarest wall within 45° of it), an edge index, or `{ facing: degrees }` (a true bearing, clockwise from up the sheet) for a wall at any angle.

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

`against()` takes the room object you made with `room()` (or any rect or polygon). In a room square to the sheet it works from the bounding box, as it always has; on any other wall the piece stands with its back along the wall itself, `along` metres from the wall's start (see "Angled geometry").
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
The page lists every route of a building and of each home in a picker (keyboard: Tab to it, Enter to choose), with the
numbered stops beside the plan, and prints each home's routes again as a "life" strip of short stories. In a home on
several levels give each stop `lv: 0 | 1` (the level it is on). A leg that retraces an earlier one is drawn offset, so a
walk up and down a hall does not tangle.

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
homes are named from about 12.5 px per metre (or with `rooms: true`, the "Room names" button); below that each home gets one label.
Labels keep off door swings as well as furniture. More in "Renderer additions" below.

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
| `door-width` | error | clear width: front door 0.9 m, others 0.75 m; all 0.9 m in accessible units and at rooms marked `accessible: true` |
| `no-outdoor`, `outdoor-depth` | error | a private outdoor room at least `minOutdoorDepth` deep (2.4 m default) |
| `storage` | warning | storage rooms plus fitted storage furniture are at least 8% of private area |
| `work-triangle` | warning | sink, hob and fridge 4.0 to 7.9 m round the triangle (or not all three found) |
| `furniture-outside`, `furniture-overlap`, `door-swing`, `bed-access` | warning | furniture inside its room, not overlapping, clear of door swings (in homes and on shared floors); every double bed reachable from both sides (0.6 m; 0.75 m in accessible homes; 0.9 m for a profiling bed) |
| `step-free`, `turning-circle` | error | accessible units: no steps; a `turn` circle that fits clear of furniture in the kitchen, a bathroom and the main bedroom |
| `bath-from-bed`, `level-shower` | warning | accessible units: a bathroom reachable from the main bedroom without crossing a living room or kitchen; level showers |
| `two-stairs` | error | two stairs on every floor that is not a roof |
| `entry-not-on-circulation`, `travel-distance` | error | each front door opens onto walkable circulation and is within 45 m of a stair, measured along the corridor |
| `one-escape` | error above 11 m, else warning | only one stair can be reached from a front door |
| `landing-doors` | error | at most 8 front doors per landing (a landing is a connected run of walkable space, or the `landing` name you give) |
| `lift-count` | error | **passenger** lift cars against the rule of thumb below; goods and robot lifts are listed separately |
| `bedroom-lift`, `bedroom-venue` | error | no bedroom shares a wall (within 0.35 m) with a lift shaft or a venue room on its floor (see "Sound" for the general rule; `venue-stacking` is replaced by `sound-floor`) |
| `levels` | error | levels overlap or skip |
| `residents`, `storeys`, `unit-unused` | warning | typed cross-checks disagree with the drawings; a unit type is never placed |
| `schema` | error | unknown ids, types or furniture; a door whose rooms share no wall |

Metrics: `privatePerHousehold`, `commonsPerHousehold`, `outdoorPerHousehold` (and its private and shared parts),
`privatePerPerson`, `commonsPerPerson`, `outdoorPerPerson`, `netToGross`, `grossInternal`, `circulationArea`,
`overheadArea`, `litShare` (share of dwelling area within 6 m, in a straight line, of a window), `maxTravel`,
`maxDoorsPerLanding`, `lifts`, `storeys`, `height`, plus (H4a) `grossPerHousehold`, `grossPerPerson`, `plateArea`, `openCirculationArea`, `overrides`, `maxHomeTravel`, `maxEscapeTravel`, `maxDeadEnd`, `stairSeparation`, `maxCommonsTravel`, `occupancy` and `toilets` per floor, `sound`, `sightlines`, `sun`, `terraces`, `coveredOutdoor`, `destinations`, `evacuationLift`, and per unit (also `homeTravel`, `homeExits`, `protectedHall`, `kitchenAisle`, `worktop`, `blockedFurniture`, `sightlines`): areas, deviation from 418.06, `dualAspect`,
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
The count is the number of `cars` on **passenger** lift cores that reach the dwelling floors (`use: 'goods'` and `use: 'robot'` cores are reported on their own line).

## Phase H4a additions

Everything below was added after the first reviews (docs/homes/audit-numbers.md and the three review files).
Every number has its source in "Thresholds and their sources"; "Migrating the three buildings" says what now fails.

### Accounting (the lead's rulings)

- **Commons are rooms you go to, not through.** `landing`, `lobby`, `vestibule`, `gallery`, `cloister`, `corridor`, `coveredwalk`, `link`, `stairlobby` and `bridge` are circulation. A room that opens off a landing counts; the landing does not.
- `commons-is-route` (error) fires when (a) a front door opens straight into a commons space, (b) a stair, or the passenger lifts, can be reached from a front door only by crossing a commons space, or (c) on any floor a commons space flagged `walk: true` is the only link between a stair or lift and other rooms or the way out. The fix is always the same: type the walked-through part as circulation and count the rooms off it.
- **No silent overrides.** `cat: '...'` or `outdoor: true` that moves a space off the line its type belongs on is an error (`override-needs-why`) without `why: '...'`, a listed warning (`override`) with it, and appears in the schedule's "Category overrides" table and in `metrics.overrides` either way.
- **Open circulation.** `outdoor: true` on a circulation or overhead type does not move it: it becomes `open: true` (and still needs a `why`, or better, write `open: true`). A roofed open-air access gallery is `space(id, 'gallery', shape, { open: true })`: category circulation, drawn with decking, reported as "open circulation" inside the circulation line, and kept in the gross (it is slab the building has to build).
- **Windows onto a gallery or atrium.** A home's window that faces a space with `open: true`, an `atrium`, or a glazed `link` / `wintergarden` that has windows of its own is accepted as a second window. Each habitable room (or its open-plan zone) still needs one true outside window: `no-true-window` (error). A bedroom window on a gallery is a `bedroom-on-gallery` warning.
- **Lifts.** `core(id, 'lift', shape, { cars, use: 'passenger' | 'goods' | 'robot', car: 'standard' | 'large' | 'stretcher' | 'bed' | [w, d], evac: true, through: true })`. The lift rule counts passenger cars only; `metrics.lifts` is `{ cars, required, goods, robot }`. Cars are drawn at true size. `lift-shaft` (warning): the shaft per car must be about 0.5 m wider and 0.4 m deeper than the car. `lift-car` (error): no passenger car of 1.1 x 1.4 m; (warning) a building with care rooms or profiling beds and no stretcher-size car.
- **Suites inside a home** are part of that household. Nothing in the schema makes a suite a second household; `households` on a unit stays 1 and resident counts come from `occupants`.
- **The schedule** (`renderSchedule`, `model.schedule`) adds `perHousehold.gia` (enclosed gross), `perPerson.gia`, `plateMax`, `netToGross`, `total.openCirculation`, `total.pv`. Solar roofs (`pv`) are not counted as gardens (`perHousehold.outdoor` excludes them). Rooms are listed per floor in folded `<details>`.
- **Civic buildings.** `building({ civic: true })` has no households and no budgets (for the Playhouse): `private-area`, `commons-area` and `no-households` are skipped; occupancy, exits, toilets, travel, lifts (one passenger lift if anything is above ground), sound and guarding still apply.
- `id-collision` (error): a core and a space with the same id on one floor. `space-disconnected` (error): the parts of a multi-part space must share at least 1.2 m of edge; touching at a corner is not a connection. `window-between-outdoor` (error): a window between two outdoor spaces.

### Homes on several levels

```js
const D = unit({
  id: 'D', name: 'Maisonette', occupants: 3, floorToFloor: 3.6,
  levels: [
    level({ outline: rect(0, 0, 26.4, 8.4), rooms: [..., room('stair0', 'stair', rect(20.4, 2.1, 2.4, 4.8), { protected: true })], doors: [entry(...), ...], windows, furniture, notes }),
    level({ outline: rect(0, 0, 26.4, 8.4), rooms: [..., room('stair1', 'stair', rect(20.4, 2.1, 2.4, 4.8), { protected: true })], doors: [..., door('hall2', 'out', { escape: true, at: [26.4, 7.65] })], ... }),
  ],
  routes: [route('school', '...', [stop([5, 3], 'Up at seven', { lv: 1 }), stop([21.6, 4.6], 'Into the hall', { lv: 0 })])],
});
// two floor types, one per level of the home; the same at / rot / mirror on both
floor({ id: 'duplex-entry', levels: 3, units: [place('D', { at: [0, 0], part: 0 })] });
floor({ id: 'duplex-upper', levels: 4, units: [place('D', { at: [0, 0], part: 1 })] });
// a stack of them: floor({ levels: [3, 9], every: 2 }) and floor({ levels: [4, 10], every: 2 })
```

- Draw every level in the same frame, so the stair is at the same coordinates on each. Room ids are unique across the home.
- The internal stair is a room of type `stair` on each level, one exactly over the other (`stair-aligned`). `no-internal-stair` if two levels are not joined. `stair-size`: at least 0.8 m wide, and long enough to climb `floorToFloor` with risers of at most 0.22 m and goings of at least 0.22 m (a room two flights wide is read as a dog-leg and loses half a landing). The stair's own length (risers of 0.19 m, goings of 0.25 m, measured on the slope) is added to escape travel.
- **Area:** private area is the sum of the level outlines, less outdoor rooms and rooms of type `void` (double height). The stair counts on each level, as in any gross internal area.
- **Counting:** a home is counted where `part: 0` is placed. `duplex-stack` (error): every `part: k` must be placed on the level `k` above its `part: 0` with the same `at`, `rot` and `mirror`.
- **Escape:** travel runs from the far corner of the farthest room, down the stair, to the front door. An upper level needs its own exit (`door(room, 'out', { escape: true })`, which must open onto circulation on that floor: `escape-door`) or a protected stair (`protected: true` on both stair rooms): `duplex-escape`.
- **Drawing:** `renderUnit` lays the levels side by side with the stair aligned; a `void` room is labelled "Open to ... below". Floor plans draw the level placed on them.
- An accessible home may not depend on an internal stair (`step-free`).

### Escape and safety

| Rule id | Level | Check |
|---|---|---|
| `home-escape` | error | in a home with one exit, more than 9 m from the far corner of a habitable room to the front door needs a second exit (a second `entry()`, or `escape: true` on a door to `'out'`) or a protected internal hall: `protected: true` on the entry and hall rooms, every habitable room (or its open-plan zone) opening onto them through a door, not an `opening` or `open()` |
| `home-travel` | error | with one exit, no more than 38 m from the far corner to the door, whatever is protected |
| `exits-close` | warning | two exits closer than a third of the home's diagonal |
| `duplex-escape`, `escape-door` | error | see above |
| `travel-distance` | error over 45 m, warning over 30 m | front door to the nearest stair along circulation |
| `escape-travel` | error | far corner of the home to a stair (inside + outside) no more than 76 m |
| `one-escape` | error when the top dwelling floor is above 11 m, else warning | only one stair reachable from a front door |
| `dead-end` | error over 15 m, warning over 7.5 m | how far the routes to a home's two nearest stairs run together before they part |
| `stair-separation` | error | the stairs' doors must be at least a third of the floor's diagonal apart in a straight line, **or** along the corridor that joins them when that corridor is 1-hour fire-rated (`rated: true` on the corridor spaces, or `ratedCorridors: true` on the floor or building). `metrics.stairSeparationAlongCorridor` gives the distance used |
| `stairs-one-lobby` | error | every stair opens off one lobby, landing or hall and they are less than a third of the diagonal apart on foot |
| `stair-lobby` | warning | above 11 m, a stair that opens straight onto the space the front doors are on: add a `stairlobby` space or `lobby: true` on the core |
| `stair-final-exit` | warning | at ground level a stair with no door to `'out'` or to a lobby that has one |
| `corridor-width` | error | shared corridors, galleries and bridges at least 1.2 m wide |
| `assembly-exits` | error | a commons room for more than 49 people needs two exits, more than 500 three, more than 1,000 four. People = `occupancy` if declared, else area ÷ the type's load factor |
| `exit-separation`, `exit-width` | error | those exits at least a third of the room's diagonal apart; 5.1 mm of clear door width per person; one door of 0.813 m or more |
| `common-path` | error | a room with one door: no more than 23 m from its far corner to that door |
| `commons-travel` | error / warning | far corner of a shared room to a stair or a final exit no more than 76 m (warning when no route is found) |
| `toilets` | error / warning | a floor with a restaurant, cafe, bar, theatre, pool and so on, or 50 or more people in such rooms: at least one WC, an accessible WC, and (warning) one per 75 people. Count `f('wc.row')`, `f('wc.cubicle')`, `f('wc.accessible')`, `f('wc')`, or `toilets: n` on a space |
| `guarding` | error | a space drawn with `wall: false` whose edge is a void or the plate edge above ground: say `guard: true` or place `f('guardrail')`. Walled spaces, terraces and roof edges get a wall or a double-line rail automatically (1.1 m high) |
| `ramp-gradient` | error | `f('ramp', x, y, { d, rise })` steeper than 1:12 |
| `evacuation-lift`, `refuge` | warning | four or more storeys up and no lift core with `evac: true`; in a building with `sprinklered: false`, stairs without `refuge: true` |
| `public-into-landing` | error | a space with `zone: 'public'` opens straight onto a space that has front doors |
| `no-door` | warning | a room or service room with no door |
| `landing-daylight` | warning | a front door more than 12 m from any window on circulation (put `win()` on the landing, or the gallery is `open: true`) |
| `destination` | error | `building({ destinations: [{ id, name, floor, space, max: 60 }] })`: walking distance from every front door to the space, by corridor to a passenger lift and from the lift to its door (the ride is not counted). `require: false` makes it a warning |
| `seat-spacing` | warning | in a building with accessible homes or `seats: true`: every point of the corridors of a dwelling floor within 15 m of a seat (a seat every 30 m) |

### Sound

`loud` is 1 (lively), 2 (loud) or 3 (very loud); `sleep` marks rooms people sleep in. Set either on any room or space; defaults:

| Loud | Types |
|---|---|
| 3 | `theatre` `rehearsal` `music` `cinema` `hallroom` |
| 2 | `restaurant` `dininghall` `bar` `gym` `ballcourt` `climbing` `makerspace` `playground`, and `workshop` in a home |
| 1 | `cafe` `sharedkitchen` `classroom` `nursery` `spa` `pool` `sharedlaundry` `park` `market` `plant`, and `playroom` in a home |
| by furniture | a space takes the level of the loudest thing standing in it: `drums` `tablesaw` `stage` 3; `pingpong` `piano.*` `weights` `lathe` `bar.counter` `pitch.5v5` `goal` `climbing.wall` 2; `pooltable` `treadmill` `trampoline` `gym.rack` 1 |

- `sound-wall` (`bedroom-venue` when it is a home's bedroom against a venue): a sleeping room shares a wall (within 0.35 m) with a loud room that is not in the same home. Error at level 2 and 3, warning at 1.
- `sound-floor`: a loud room directly above or below a sleeping room (footprints overlap by 1 m² or more) on the next level, the levels of one home excepted. Error at 2 and 3, warning at 1. Baths and pools are level 1 and the message notes water.
- **Clearing it:** move one of them, put a buffer room between, or declare the build-up: `buffer: '...'` on the loud room or the sleeping room, or `acoustic: '...'` on either floor for everything above and below it. Cleared pairs are listed in `metrics.sound` and printed by `check.mjs`.

### Usability inside rooms

| Rule id | Level | Check |
|---|---|---|
| `room-blocked` | error in a home, warning on a shared floor | a room cannot be walked into along a clear path: 0.75 m wide, 0.9 m in an accessible home, in a room marked `accessible: true`, and on shared floors |
| `blocked-furniture` | warning | a piece of furniture whose use side cannot be reached along that path (listed by room). The use side is the front, opposite the wall side; tables, beds, sofas and the like may be reached from any side; plants, bedside tables and wall pieces are not checked. `noAccess: true` on an item exempts it |
| `window-blocked` | warning | a window that cannot be walked up to, unless a reachable desk, seat, bed or other low piece stands under it |
| `chair-pullout` | warning | 0.45 m clear behind the tucked-in chairs of a dining table (both long sides) or a desk |
| `bed-access` | warning | see the table above: every double bed, hospital bed and treatment couch |
| `appliance-clearance` | warning | room for the door to open: wardrobe 0.6 m, cupboard and lockers 0.5 m, fridge 0.7 m, oven, range and dishwasher 0.8 m, washer and dryer 0.6 m |
| `kitchen-aisle` | warning | the aisle in front of a worktop (and between an island and other kitchen pieces) at least 1.0 m, 1.2 m in an accessible home (`metrics.units[id].kitchenAisle`) |
| `worktop-length` | warning | accessible homes: fitted worktop (counters, islands) of 4.33 m for 2 people, 4.73 m for 3 or 4, 5.63 m for 5, 6.73 m for 6 to 8 |
| `room-proportion` | warning | a habitable room narrower than 2.4 m, or a rectangular one longer than 2.5:1 (halls, galleries and entries are exempt) |
| `turning-circle`, `door-width`, `step-free`, `level-shower` | error / warning | also checked per room: `room(..., { accessible: true })` in an ordinary home needs its own 0.9 m doors, level floor and, if it is a bedroom, bathroom or kitchen, a `turn` circle |
| `door-blocked`, `furniture-outside`, `furniture-overlap`, `door-swing` | warning | now also on shared floors: furniture through a wall, on another piece, in a door swing or standing in a doorway |

### Sightlines

```js
unit({ ..., sightlines: [sightline('sink', 'terrace', { name: 'The terrace from the sink' })] })
floor({ ..., sightlines: [
  sightline({ unit: 'A north-west', furniture: 'easel' }, { site: 'westcourt' }, { name: 'The court from the studio' }),
  sightline({ furniture: 'bar.counter', room: 'cafe' }, 'play', { name: 'Indoor play from the coffee bar' }),
] })
```

`from`: a point, a furniture tag or kind in the unit (`'sink'`, `'hob'`, `'island'`), `{ furniture, room }` on a floor, or `{ unit: label, furniture | at }` for a home placed on the floor.
`to`: a room or space id, a point, `{ site: id }` (a garden at ground level, seen from above in plan) or `{ floor, space }`.
The validator casts rays from the source to a lattice of points over the target. Solid walls stop a ray; windows, glazed
doors (`kind: 'glazed'` or `glazed: true`) and openings pass it; closed solid doors and furniture are not considered; `max` (default 60 m) limits the distance.
The result (`visible`, `fraction` of the target seen, nearest `distance`, levels `below`) is in `metrics.sightlines`, printed by `check.mjs` and listed on the page.
`sightline-blocked` (error) when nothing is seen, unless `require: false`. `sightline` (error) when the source or target does not exist.
`play-not-shown` (warning): `building({ children: true })` with no sightline declared. `renderUnit` / `renderFloor` with `sight: true` (the "Sightlines" button) draw the rays as a fine dashed fan.

### Sun and orientation

`building({ latitude: 51.5, north: 0, neighbours: [{ shape, height }] })`. `sunStudy(model)` (analysis.js) takes every shared outdoor space
(site gardens, courts, roof gardens, sky parks) and reports the share roofed over by floors above and the share in shade at solar noon
on the winter solstice, the equinox and midsummer, from the heights of the building's own floors and the neighbours, plus the number of
whole hours from 9 to 15 at the equinox when at least half of it is in sun. `renderSun(b)` draws it as three small plans; the page shows it with a table.

- `sunny-but-shaded` (warning): a space with `sunny: true`, or whose name or note mentions sun, that is more than half in shade at noon on the equinox.
- `covered-outdoor` (warning): an "open-air" space more than half under floors above; set `covered: true` to accept it. It is drawn with a hatch in plan and section and totalled in `metrics.coveredOutdoor`.
- `terrace-north` (warning): a home whose outdoor room has open sides facing north only (above the tropics). `metrics.terraces` lists which way every placed home's outdoor room faces.
- `latitude` (warning): no latitude given (45° north is assumed).
- When `north` is not 0, floor plans name the compass side of each margin ("north-west side"); `building({ sides: { top, bottom, left, right } })` sets your own wing names.

### Authoring helpers

```js
frame({ at: [x, y], rot: 90, mirror: 'x' }, [space(...), core(...), door(..., { at }), win(room, 'N', { at }), f(...), note(...), stop(...)])
put(room, 'table.round', { fx: 0.5, fy: 0.5, rot })            // the CENTRE of the piece at a fraction of the room's bounding box
gridFill(room, 'table.rest4', { dx: 3.2, dy: 3.2, margin: 0.9, rot, max, skip: (x, y, i, j) => false })
windowRhythm(room, 'N', { bay: 3.6, w: 1.8, kind })            // one window per bay; { id, shape } works for a part of a space
suite('guest', { at, rot, mirror, name, rooms: [room(...)], doors: [door('bed', 'bath'), door('sitting', '@street')], windows, furniture })
kitchenRun(room, 'N', 0.6, { w: 4.2, sink: 0.5, hob: 2.3, fridge: 'end', dishwasher: true })
```

- `frame` draws a group about the origin, mirrors it, turns it (clockwise) and moves it; nesting is kept. Window edges are re-pointed; position doors with `at`, not `offset`. Unit placements cannot go in a frame (use `place({ rot, mirror })`).
- `suite` subdivides floor-level commons like a unit: each room becomes a floor space `'<suite>.<room>'` in the category of its type; `'@id'` in a door names a space or core outside the suite. Put suites in `floor({ suites: [...] })`.
- **Per-level overrides and states:** `floor({ overrides: [{ levels: 12, name, description, spaces: { id: { name, note, host } }, furniture, notes }], states: [{ id: 'refit', name, spaces, furniture }] })`. Names, notes, hosts and furniture change; walls and areas do not. Furniture in an override replaces the type's furniture in the spaces it names. `renderFloor(b, id, { level, state })`; the page offers a level and a state picker.
- `building({ sections: [{ id, name, y }, { id, name, x }] })`: several section cuts, along either axis (`renderSection(b, { cut })`).
- `label: true` (use the name), `label: false` (none) and `label: 'text'` all work on rooms and spaces.

### Furniture added in H4a

| Group | Kinds (width x depth in metres) |
|---|---|
| Robots and service | `robot.dock` 0.8x0.7, `robot` 0.5x0.55, `parcel.hatch`, `gate` (a leaf with its swing), `guardrail`, `bollard`, `hood`, `cubicle.partition` |
| Toilets and care | `wc.cubicle` 0.9x1.6, `wc.row` (one cubicle per 0.9 m of width), `wc.accessible` 1.5x2.2 (corner pan, transfer space, turning circle), `nappy`, `bench.changing`, `crib.bedside`, `bed.hospital` 1.0x2.2 (profiling; needs 0.9 m each side), `hoist.track`, `hoist.pool`, `pool.ramp`, `pool.steps`, `scooter`, `scooter.bay`, `wheelchair`, `walker`, `grab.rail`, `call.point`, `couch.treatment` |
| Ground | `path`, `ramp` (give `rise`; the gradient is drawn and checked), `steps`, `stair.flight`, `hill`, `water.play`, `growbed.seated` 1.2x2.4 (knee space both sides), `growbed.standing` 0.9x2.4 |
| Play and sport | `pitch.5v5` 27x37 (the FA mini-soccer pitch for under 7s and 8s, drawn with its 3.66 m goals, areas and centre circle), `court.multi` 12x22 (a kickabout court, not a regulation size), `goal` 3.66 wide, `climbing.wall` |
| Shared life | `market.stall`, `oven.deck`, `costume.rail`, `piano.baby`, `piano.concert`, `piano.digital`, `seats.bank` (raked), `gym.rack`, `gym.bike`, `gym.rower`, `gym.bench`, `sauna.tier`, `sauna.stove`, `hearth`, `table.shared` 6.0x1.9, `table.refectory` 8.0x2.0, `lockers`, `rack.cargo`, `bike.cargo`, `pram.park` |

Flags in `FURNITURE` you can rely on: `seat` (counts for seat spacing), `loud`, `front` (clear depth for a door to open), `kit` (kitchen aisle), `pull` (chairs), `sides` (bed access), `use: 'any' | 'none'` (walkability), `wc`.

### Renderer additions

- `renderUnit`: several levels side by side; internal stairs with treads and an arrow; `sight: true`; `route: id` for any route.
- `renderFloor`: `level`, `state`, `sight`, `rooms: true`, `ghost: false`. Upper floors show the site gardens below as a dashed ghost ("West court, below"). A `void` is drawn with a dashed outline and a hatch and named for what it looks down on ("Void over tea point"). Adjoining walkable spaces keep a thin boundary line when they are not one circulation run. Grid columns that stand free in a room are drawn in outline at 7 px/m and above (solid where they land on a wall), so off-grid plans show. Lift cars are drawn at true size (goods cars with a cross and through doors, robot cars with a robot, an evacuation lift with a dot); a stair with `refuge: true` shows the refuge.
- `renderSection(b, { cut })`: open circulation with its rails; outdoor space with floors above hatched as covered.
- `renderSun(b)`, `renderSchedule(b)` as above.

### Thresholds and their sources

Each source below was opened and the figure found in it, unless marked as this project's own rule of thumb.

| Threshold | Value | Source |
|---|---|---|
| Travel inside a single-exit flat before a protected hall or second exit is needed | 9 m | Approved Document B vol. 1 (2019 edition), para 3.18: (a) protected entrance hall serving all habitable rooms, (b) 9 m from the entrance door to any point in a habitable room, (c) an alternative exit. https://leics-fire.gov.uk/uploads/building-regulations-2010-approved-document-b-volume-1-dwelling-(2019-edition)-6.pdf |
| Multi-storey flats: own exit per upper storey, or protected stair with sprinklers | rule | same document, para 3.21 (approaches 1 to 3) |
| Travel inside a single-exit home, absolute | 38 m (125 ft) | International Building Code Table 1006.2.1, group R-2 with sprinklers, common path of egress travel. Read in the Seattle Building Code 2018, ch. 10: https://www.seattle.gov/documents/Departments/SDCI/Codes/SeattleBuildingCode/2018SBCChapter10.pdf |
| Far corner of a home or shared room to a stair or final exit | 76 m (250 ft) | IBC Table 1017.2, groups A and R with sprinklers (same file) |
| Front door to a stair | 45 m error, 30 m warning | 45 m is the brief (HOMES_SPEC.md); 30 m is Approved Document B vol. 1 Table 3.1, escape in more than one direction |
| Routes to two stairs running together | 7.5 m warning, 15 m error | 7.5 m: Approved Document B vol. 1 Table 3.1, escape in one direction only. 15 m (50 ft): IBC 1020.4 exception 2, dead ends in sprinklered R-2 |
| Height above which every home needs two stairs | 11 m | Approved Document B vol. 1 para 3.28(a), small single-stair buildings |
| Separation of stairs, and of the exits of a room | one third of the diagonal | IBC 1007.1.1 exception 2 (sprinklered; one half otherwise) |
| Stairs joined by a rated corridor | measured along the corridor | IBC 1007.1.1 exception 1: "Where interior exit stairways or ramps are interconnected by a 1-hour fire-resistance-rated corridor conforming to the requirements of Section 1020, the required exit separation shall be measured along the shortest direct line of travel within the corridor." Read in the Seattle Building Code 2018, ch. 10, p. 369 (same file as above). The validator measures on its 0.3 m grid inside the spaces marked `rated` only |
| People in a room: load factors, m² per person | tables and chairs 1.4; chairs only 0.65; exercise, pools, workshops, reading rooms 4.6; classrooms 1.9; day care 3.25; kitchens 18.6 | IBC Table 1004.5 (15, 7, 50, 20, 35 and 200 sq ft), read at https://lawfilesext.leg.wa.gov/Law/WAC/WAC%20%2051%20%20TITLE/WAC%20%2051%20-%2054A%20CHAPTER/WAC%20%2051%20-%2054A-1004.htm. `market` 2.8 is this project's own figure |
| Exits by occupancy | 2 above 49, 3 above 500, 4 above 1,000 | IBC Table 1006.2.1 (assembly: 49) and 1006.2.1.1 |
| Exit width; least door | 5.1 mm per person; 0.813 m | IBC 1005.3.2 (0.2 in per occupant) and 1010.1.1 (32 in) |
| A room with one door | 23 m (75 ft) | IBC Table 1006.2.1, assembly, common path of egress travel |
| Lift for evacuation | four storeys up | IBC 1009.2.1 (an elevator as an accessible means of egress where an accessible floor is four or more storeys above the exit level). Areas of refuge are not required in sprinklered buildings under IBC 1009, hence `refuge` only when `sprinklered: false` |
| WCs | one per 75 people | International Plumbing Code Table 2902.1, restaurants and banquet halls (1 per 75 for each sex; bars 1 per 40, theatres 1 per 125 men and 1 per 65 women). https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20%2051%20-%2050%20%20CHAPTER/WAC%20%2051%20-%2050%20-2902.htm |
| Accessible WC | 1.5 x 2.2 m | the usual UK unisex compartment; this project's own figure, not checked against a source |
| Guarding | 1.1 m at external balconies and roof edges (0.9 m at stairs and internal floors in a home) | Approved Document K, Diagram 3.1. https://assets.publishing.service.gov.uk/media/60d5bdcde90e07716f516cfd/Approved_Document_K.pdf |
| Internal stair | rise 150 to 220 mm, going 220 to 300 mm, headroom 2.0 m | Approved Document K Table 1.1 (private stair) and para 1.11 |
| Ramp | no steeper than 1:12 | Approved Document K Diagram 2.1 and 2.2 |
| Lift cars | 1.1 x 1.4 m (630 kg), 1.4 x 2.4 m stretcher (1,600 kg), 1.8 x 2.7 m bed (2,500 kg) | NHS England, Health Technical Memorandum 08-02 "Lifts", paras 4.11, 4.15, 4.19 and Table 1: https://www.england.nhs.uk/wp-content/uploads/2021/05/Lifts.pdf. 1.1 x 1.4 m is also the least communal lift car of Approved Document M vol. 1 paras 2.16(c) and 3.16(c) |
| Shaft size per car | car + 0.5 m wide, + 0.4 m deep | this project's own rule of thumb |
| Walking path | 0.9 m accessible; 0.75 m otherwise | Approved Document M vol. 1 para 2.22(a): halls and landings at least 900 mm. 0.75 m is the reviewers' figure and matches the 750 mm access zone of para 2.25(b). https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/540330/BR_PDF_AD_M1_2015_with_2016_amendments_V3.pdf |
| Beside a double bed | 0.6 m; 0.75 m in an accessible home | 0.75 m: Approved Document M vol. 1 para 2.25(b). 0.6 m and the 0.9 m for a profiling bed are this project's own figures |
| Kitchen aisle | 1.0 m; 1.2 m accessible | NKBA Kitchen Planning Guideline 6: 42 in (1,067 mm) for one cook, 48 in (1,219 mm) for more: https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf. 1,200 mm clear in front of all kitchen units: Approved Document M vol. 1 para 2.24(b). The 1.0 m floor is 42 in rounded down |
| Worktop for a wheelchair user's home | 4.33 / 4.73 / 5.63 / 6.73 m for 2 / 3-4 / 5 / 6-8 people | Approved Document M vol. 1 Table 3.3 (wheelchair adaptable). Table 3.4 (wheelchair accessible) asks for 6.13 to 8.53 m |
| Shared corridor | 1.2 m | Approved Document M vol. 1 paras 2.9(c) and 3.9(b), communal approach routes |
| Chair pull-out, appliance door zones, room 2.4 m and 2.5:1, 0.8 m stair width | as listed | this project's own rules of thumb (from the reviews) |
| Mini-soccer pitch and goal | 37 x 27 m; 3.66 x 1.83 m | The FA, recommended pitch sizes, under 7s and 8s 5v5: https://thefa.com/-/media/cfa/cheshirefa/files/facilities/pitch-size-metric.ashx |
| Daily destinations; seats | 60 m; a seat every 30 m | 60 m is the brief. 30 m is the top of the 20 to 30 m range asked for in docs/homes/review-elder.md; not checked against a published standard |
| Daylit landing | a window within 12 m of each front door | this project's own figure |
| Sun | solar noon; declination ±23.44°; altitude = 90° − latitude + declination | standard solar geometry |

### How the new measurements are made

- **Escape inside a home** treats each room as open floor between its doors: from every corner, the straight line to a door, then door to door, then (in a multi-level home) the stair. Furniture is ignored. It is a few per cent short in L-shaped rooms.
- **Walkability** rasterises a level at 0.1 m (shared floors at 0.15 m): a cell is free if it is half the path width from every wall and solid piece of furniture (less a third of a cell, so a gap exactly wide enough passes). Doors of the minimum width or more are always passable unless furniture stands in them. The flood starts at the front door (and at the stair on upper levels; on shared floors, in the circulation).
- **Dead ends** trace the shortest grid path from a front door to each of its two nearest stairs and measure how long the two stay within 0.95 m of each other.
- **Sound through floors** compares footprints in plan between each pair of floor types that are stacked.
- **Sun** marches from each sample point towards the sun and asks whether any floor plate (less its voids and open-air spaces) or neighbour stands above the ray. It knows nothing about trees, balconies or parapets.

### Migrating the three buildings

`node src/homes/check.mjs single|family|elder` now fails, as intended. By rule:

**All three**

- `commons-area`: `landing` is circulation. Recount: single 158.3 m² per household (−14.8%), family 106.3 (−42.8%). Elder still counts its cloister (`wintergarden` with `walk: true`) and is caught by `commons-is-route` instead; retyped as `cloister` it drops to about 161. Add rooms that open off the landings, or more commons floors.
- `home-escape` (single 4 unit types, family 3, elder 2): the homes are 25 to 45 m long with one door. Mark a protected hall (`protected: true` on the entry and hall rooms, and doors, not openings, between it and the living rooms), or add a second exit (`door(room, 'out', { escape: true })` onto circulation; a back door through the laundry works well).
- `sound-floor` / `sound-wall`: restack, add a buffer, or declare the build-up (`acoustic:` on the floor, `buffer:` on the room). Family: parks and landings with play against bedrooms. Elder: conservatories with table tennis or a piano against bedrooms. Single: bath floor and rooms over lofts.
- `toilets`: no WC is drawn on any commons floor (single 9 floors, family and elder the ground floor). Draw `wc.row` and `wc.accessible`.
- `assembly-exits`, `common-path`, `exit-separation`: big rooms with one door or with their doors together (single 9 + 6 + 6, family 10 + 6, elder 2). Add a second door, or declare a lower `occupancy`.
- Warnings to work through: `blocked-furniture`, `room-blocked`, `door-swing`, `door-blocked`, `furniture-overlap` on shared floors (they were never checked before), `evacuation-lift` (set `evac: true`), `latitude` (set it), `kitchen-aisle`, `worktop-length`.

**single**: `space-disconnected` ×10 (the landing and forecourts on seven floor types, the residents' hall, Eat Street and the crossing are drawn in parts that touch only at corners: join them along 1.2 m or draw one ring); `stair-separation` ×6 (both stairs are in the hub, 11.8 m apart at most, where a third of the floor's diagonal is 45 m); `commons-travel` warnings where theatre rooms open only into each other; `covered-outdoor` on the sky-garden floor's "gardens" (they are under 12 floors); one `sunny-but-shaded`. Give the goods lift `use: 'goods'` (the passenger count becomes 4). The theatre moves to its own `civic: true` building.

**family**: `override-needs-why` ×4 (the mud rooms: drop `cat: 'commons'`); `landing-daylight` ×6; `room-blocked` ×19 and `blocked-furniture` ×47 (mostly the 0.9 m path on shared floors, and the family store). Use `level()` for a two-storey type, `sightline()` from the kitchens to the parks and court (`children: true` makes it a warning if there is none), `sections` for the two cuts asked for, and one goods lift per corner (`use: 'goods', through: true`).

**elder**: `override-needs-why` ×5 (the four galleries: replace `outdoor: true` with `open: true`; the growing room needs a `why` or its natural category); `no-true-window` ×8 (rooms lit only from the gallery: the gallery window is now accepted as a second window, so each needs one on the outer face too); `commons-is-route` (the cloister: type it `cloister`); `no-window` (the care suite, a room people sleep in); `space-disconnected` (the orchard court); `stair-final-exit` ×4; `terrace-north` ×4; `lift-car` (set `car: 'stretcher'` or `'bed'` and size the shaft). Add `destinations` for dining, garden and bath, benches for `seat-spacing`, `overrides` for the levels, and `sides` or rely on the compass names with `north: 45`.

## Space programming (`programme.js`): does the space fit the people?

Room sizes follow from who uses a room, how often, for how long, and how much space each use needs. `programme.js` holds the
numbers (every constant is `{ value, unit, src, kind }`, `kind` being `fact`, `derived` or `assumption`; `SOURCES` lists what was
opened) and the functions. The audit of the four buildings is `docs/homes/programme-audit.md`.

### Declaring who a room serves

```js
space('gym', 'gym', rect(...), { name: 'The gym', serves: 'building' })               // 'floor' | 'neighbourhood' | 'building' | 'public'
space('pool', 'pool', rect(...), { serves: { scope: 'public', catchment: 6000 } })    // residents plus 6,000 people from outside
space('wall', 'climbing', rect(...), { serves: 'neighbourhood', affinity: 8 })        // a cohort that chose this floor: 8 x the average demand (say why in the rationale)
space('den', 'lounge', rect(...), { use: 'games' })                                   // `use` names the programme room when the type does not
space('hall', 'hallroom', rect(...), { serves: { households: 24, people: 24 } })      // or the numbers themselves
floor({ ..., serves: 'floor' })
building({ ..., serves: 'building', cohort: 'young' | 'family' | 'elder', catchment: 26000, audience: 400,
           neighbourhoods: [{ id: 'makers', name: 'Makers', levels: [4, 10] }] })
```

`serves` on a floor or the building is the default for its rooms. `use` is one of: `pool spa sauna changing gym studio climbing court
dining cafe lounge games cinema library cowork workshop music theatre hall quiet sharedkitchen laundry growing nursery classroom play
clinic treatment guest` (and `things`, `care`, `backstage`, which have no standard and are listed, not judged). Without `use` the room
type and name decide (`useOf`). `programmeWhy: '...'` on a space, floor or building states a reason for a size the programme would not
choose: the room is then listed under `metrics.programme.waived` and in `check.mjs`, with no warning.

### The time budget

`timeBudget(group, scenario)` gives hours per day, the share of people doing each activity on a day, and hours for those who do, today
and post-scarcity, for `young` (ATUS ages 20-24 and 25-34), `parent` (adults with a household child), `elder` (65-74 and 75+), `child`
(the 15-19 row as a stand-in) and `all`. Today is the American Time Use Survey 2025 (Tables 1, 3, 8A, 11A, A-1, A-3).

    freed hours = paid work x (1 - workRemaining) + housework and laundry x choresFreed + television x tvCut
    freed work hours are re-spent as at retirement (ages 55-64 against 65-74, Table 3):
        leisure 64%, household 21%, civic 7%, purchasing 5%, eating 3%
    of the household share, cooking and gardening (45%) are kept; the cleaning part goes to leisure as far as robots clean
    leisure is split by what people who do not work do today (Table 11A):
        low:      the difference between non-workers and full-time workers, television included (62% of it)
        central:  non-workers' mix without television (sport 13%, socialising 21%, reading 13%, relaxing 15%, games 25%, other 14%)
        high:     as central, and a quarter of today's television hours move too
    participation' = participation x sqrt(k), capped at 95%; hours per participant take the rest (k = hours after / hours today)

| Scenario | workRemaining | choresFreed | tvCut | Leisure mix |
|---|---|---|---|---|
| low | 0.5 | 0 | 0 | non-workers' extra leisure as it is, television included |
| central | 0.2 | 0.5 | 0 | non-workers' leisure without television |
| high | 0.1 | 0.9 | 0.25 | the same |

All five parameters are assumptions; the shares and mixes are ATUS figures.

### The formula

    peak users (mean) = P x participation x visits per participant per day x (dwell hours / open hours) x peak factor x affinity
                        where participation x visits x dwell = the activity's hours per person per day x the room's share of them
    design users      = the 95th percentile of a Poisson with that mean (small populations are lumpy)
    required area     = max( fixed minimum, (design users x area per user + fixed) x (1 + support share) )
    comfort band      = 0.85 x to 1.25 x; more than 2 x or less than 0.5 x is an error

- Open hours are 16 (06:00 to 22:00). The peak factor is the share of people doing the activity at its busiest hour (Table A-3) over its
  hours per day spread across 16 hours: sport 1.41, eating 2.02, socialising 1.60, cooking 2.16, gardening 1.77; 1.6 where there is no row.
- Rooms where everyone comes at once (`theatre`, `hall`) use P x participation x share. Rooms for children (`nursery`, `classroom`, `play`)
  use the resident children in the age band (children are taken as evenly spread from 0 to 17). `laundry`, `guest` and `clinic` use a rate
  per household or per 1,000 people.
- Diversity: `diversity(rows, served)` scales peaks down if they add up to more than 60% of the people served.
- `requiredArea(room, population, { scenario, affinity, users })` returns `{ mean, users, required, band, binding: 'demand' | 'minimum', perHead }`;
  `requiredAreas` gives low, central and high. A population is a number (with `group`) or `{ young, parent, child, elder, all, households }`.

| Room | Hours it draws on (share in the shared room) | m² per user | Minimum | Source of the area |
|---|---|---|---|---|
| `pool` | sport, 8.5% (swimming's share of exercise hours, BLS) | 5.3 of hall (3 of water x 1.76) | 160 (learner tank; 375 for 25 m x 4 lanes) | Sport England, Swimming Pools, pp. 10, 29 |
| `spa` | sport, 3% (assumption) | 4.65 | 40 | IBC Table 1004.5 (pools, 50 sq ft); HSG282 for the 15 + 5 minute cycle |
| `sauna` | sport, 2% (assumption) | 1.5 | 8 | 0.6 m of bench each (Harvia); the cabin area per seat is derived |
| `gym` | sport, 9.7% (weights and cardio) | 5 per station | 25 | Sport England, Fitness and Exercise Spaces, pp. 15-16 |
| `studio` | sport, 4.2% (yoga, aerobics, dancing) | 5.4, + 10% store | 81 | same, pp. 25, 28 |
| `climbing` | sport, 1% (assumption) | 4.65 | 60 | IBC exercise rooms; CIMSPA says there is no formula |
| `court` | sport, 9.3% (court sports) | 34.5, + 12.5% store | 168 | Sport England Sports Halls via Continental; BB103 p. 23 |
| `dining` | eating, 15% / 30% / 50% (assumption) | 1.39 per seat | 30 | IBC tables and chairs, 15 sq ft |
| `cafe`, `lounge` | socialising, 25% each (assumption) | 1.39; 2.79 | 25; 15 | IBC; MBLC 25-35 sq ft per seat |
| `games`, `cinema` | games 15%; arts outings 30% (assumptions) | 4.65; 1.39 | 20; 30 | IBC game tables; tables and chairs |
| `library` | reading, 25% (assumption) | 2.79, + 30% shelves | 20 | MBLC p. 50 |
| `cowork` | remaining paid work, 15% (assumption) | 10 | 20 | BCO 10-12 m² per person |
| `workshop` | making, 60% (assumption; hours are an assumption too) | 4.65, + 15% store | 50 | IBC vocational rooms; BB103 workshop 104 m² for 24 |
| `music` | music, 70% (assumptions) | 2.67 | 8 | BB103 practice room, 8 m² for 3 |
| `theatre` | arts outings, 50% (assumption), all at once | 1.5 per seat + 150 stage and wings | 150 | Creative Victoria small theatre guide |
| `hall` | social events, 50% (assumption), all at once | 1.39, + 10% store | 60 | IBC; BB103 |
| `quiet` | religious and spiritual, 30% (assumption) | 2.79 | 15 | MBLC |
| `sharedkitchen` | cooking, 10% / 20% / 30% (assumption) | 4.65 | 30 | IBC vocational; BB103 kitchen base |
| `growing` | gardening, 30% (assumption) | 10 (assumption) | 30 | none found |
| `nursery` | under-fives x 30% / 50% / 80% present (assumption) | 2.82, + 30% support | 55 | EYFS para 3.83; BB103 |
| `classroom` | five to elevens | 2.07 | 55 | BB103 pp. 16-18 |
| `play` | every resident child, indoors or out | 10 | 100 | GLA Play and Informal Recreation SPG, paras 4.16, 4.24, Table 4.6 |
| `clinic` | 0.73 rooms per 1,000 people (x 2.5 for older people: assumption) | 16 per room, + 50% waiting | 16 | HBN 11-01 paras 3.17-3.21, 4.13-4.16 |
| `treatment` | personal care services, 50% (assumption) | 16 | 12 | HBN 11-01 |
| `laundry` | 1 pair per 12.5 / 10 / 32.5 households, x 0.25 / 0.5 / 1 (assumption) | 6 per pair (assumption) | 12 | Multi-housing Laundry Association |
| `guest` | 6 / 14 / 30 guest nights per household a year, x 3 at the peak (assumptions) | 35 per suite (assumption) | 35 | none found |

### Ratios between rooms (`linkedRatios`, rule `linked-ratio`)

| Ratio | Formula | Source |
|---|---|---|
| Changing to the pools, sauna, gym, studio, court and climbing wall on its floor | places = Σ (capacity x share who change here / hours per visit) / 4.5 changes per place per hour x 1.1; area = places x 4.65 m², at least 12 m². Capacity: water / 3 for a pool (measured from the tanks drawn, else 57% of the hall), area / m² per user otherwise, or the declared `occupancy` if lower. Residents: half come to the water in a robe (assumption), 65% to a dry room already changed (assumption; Sport England allows 25-35% in public centres) | Sport England, Swimming Pools, Table 7 (pp. 44-45): its example of 416 m² of water gives 46 places by this formula, 47 in the note. IBC locker rooms 50 sq ft; Sport England p. 38 (changing zone about equal to the water area) gives 4.8 m² per place |
| Kitchen to dining seats (lower limit only) | 30 m² + 0.08 m² x seats x 1.5 sittings | BB103 p. 33 (sittings: assumption) |
| Store to hall, court or studio (lower limit only) | 12.5% of a ball court; 10% of a hall or studio | Sport England Sports Halls; BB103 pp. 29-30; Sport England Fitness p. 28 |
| Foyer, bar and café to seats (lower limit only) | 1 m² per seat of the largest audience | Creative Victoria |
| Wings and dressing rooms to stage | wings half the stage; 4 m² per performer (reported, not enforced) | Creative Victoria |
| Toilets to occupancy | one WC per 75 people (the existing `toilets` rule) | IPC Table 2902.1 |

### The report and the rules

`programmeReport(model)` pools the rooms of one kind that serve the same people, and gives for each: peak users, **need** (the formula
above), **share** and what is drawn. The buildings draw 185.81 m² per household, which is several times what their residents' hours
ask for (see the audit), so two questions are kept apart:

- **Too small** is judged against need: drawn < 0.85 x need (error below 0.5 x).
- **Too big** is judged against the room's fair share of what the building draws. Every room sized by hours of use is given the same
  generosity g (its demand x g, never below its minimum, never below its need), with g solved so that the shares add up to what is
  drawn. Drawn > 1.25 x share is oversized (error above 2 x). Rooms with a head-count or per-household standard (nursery, school
  rooms, guest suites, clinic, laundry) are judged against the standard itself; play space only has a lower limit.

| Rule id | Level | Check |
|---|---|---|
| `no-population` | warning, one per floor | commons rooms that declare no `serves` (their own, their floor's or the building's). The report still sizes them, inferring: a room of 100 m² or less on a floor of homes serves that floor; wet rooms, children's rooms and anything larger serve the building; a civic building serves the catchment that fills its largest room |
| `programme-undersized`, `programme-oversized` | warning outside the band, error beyond 2 x | as above, only for rooms whose population is declared |
| `linked-ratio` | warning | the ratios above, floor by floor. Changing rooms are flagged both ways; kitchens, stores and foyers only when too small |
| `state-area` | error | a floor state that redraws the rooms changes the floor's commons or circulation area by more than 1 m² |

`metrics.programme` carries `{ scenario, generosity, totals, groups, linked, waived, undeclared }`. `totals.subscription` is the residents'
need (plus rooms with no standard, as drawn) over the 185.81 m² budget. The page shows the table under "Rooms and people" as a
collapsible section "Does the space fit the people?" with a pair of bars per room (drawn, share); `check.mjs` prints it as text.

`proposeProgramme(building | { cohort, households, residents }, { budget, scenario })` is the solver: it walks the cohort's menu in
priority order, keeps each room that has at least half a person in it at the peak hour, adds changing rooms and a kitchen by the ratios,
and stops when the budget is spent. It returns `{ kept, dropped, notViable, need, needPerHousehold, fit: 'under' | 'over' | 'fits', byScenario }`.

## Phase H4b: fixes reported by the architects

- **Registry.** `buildings/index.js` loads each file through `load.js`; `broken` lists the ones that failed. `check.mjs`, the tests,
  the screenshot script and the page go on with the rest.
- **`frame()`** now transforms plain group objects (`{ spaces, doors, windows, furniture, notes, cores, sightlines, stops }`) as well as lists.
- **`one-escape`** counts a declared `escape: true` door that opens onto circulation reaching another stair.
- **`commons-is-route`** no longer fires for a further stair beyond a shared room when two stairs are reached by circulation alone.
- **`room-blocked`** starts its walk from the circulation, from walkable roof gardens and courts, and from just inside every door to `'out'`.
- **Sun study.** A circulation space with `open: true` (gallery, bridge, covered walk) is a 0.4 m deck at each of its levels, not a storey of building.
- **`bedroom-lift`** is cleared by `buffer: '...'` on the bedroom or on the lift core, and listed under `metrics.sound`.
- **`landing-daylight`** measures to the nearest point of the glass (or of an open-air walk space), in a straight line or along the landing.
- **The use side of furniture.** A piece is walked up to from its **front**: the side opposite its wall side (at `rot: 0` the wall side is
  north and the front is south). `use: 'any'` pieces may be reached from any side; `use: 'none'` need no access. A `bath` is `'long'`:
  either long side, or the front. `shower`, `shower.level` and `wc.accessible` are `'any'`. `robot.dock` is `'none'`.
- **`table.rest4`** is drawn with four chairs.
- **Walkability.** A door's thread now runs on (up to 1.5 m, never through furniture) until it meets free floor, so a fixture 0.3 m from the jamb does not cut the doorway off.
- **States may redraw a floor.** `states: [{ id, name, spaces: [space(...), ...], doors, windows, furniture, notes }]`: `spaces` given as a
  list replaces the floor's spaces (and the lists beside it replace theirs); the floor is resolved again for that state, walls included.
  `spaces` given as an object keyed by id still only renames. `state-area` checks the totals.
- **Walls between walk spaces.** Two adjoining walk spaces still run into each other by default. `enclosed: true` on one of them gives it
  walls to its walk neighbours (an outside wall where one side is open air): they are drawn, `door()` or `open()` between the two
  makes the way through, and the travel grid crosses nowhere else.
- **Destinations.** `space: ['bath-east', 'bath-west']` (or `spaces: [...]`) is "the nearest of several"; they may be on different floors.
- **Sightlines** pass windows, glazed doors and openings. A `sliding` or `pocket` door is solid unless it is given `glazed: true`.
- **Zones.** On a floor that has a `zone: 'public'` or `zone: 'home'` space, each zone gets a light tone and a broken boundary line, and a legend line. `renderFloor(b, id, { zones: false })` turns it off.
- **`terrace-north`** counts a side of the outdoor room that faces an open-air gallery as well as a court or the open edge.
- **Schedule.** Per-household and per-person cells are dashes when there are no households. `label` on `f()` is drawn on the piece once
  it is 14 px long. At the default floor zoom a piece is drawn if it is 5 px long, not only if it covers 1.2 m².
- **Screenshots.** `tests/homes.shot.mjs` finds the homes section by its heading id and skips the unit pictures of a building with no homes.


## Phase H5: two kinds of shared space, voting, angled geometry, skip-stop access, several structures, the symbol check

### Two kinds of shared space (`access`, `tiers.js`)

HOMES_SPEC.md, "Two kinds of shared space": each household's 185.81 m² is split into **residents' rooms** (private to the people who live
there, re-fitted by their vote) and **open rooms** (the building's share of the city's local venues; neighbours come and go).

```js
space('lounge', 'lounge', rect(...), { access: 'residents' })                                   // serves: 'floor' | 'neighbourhood' | 'building', as before
space('restaurant', 'restaurant', rect(...), { access: 'open', serves: { people: 720, walkMinutes: 5 } })   // the catchment itself
space('baths', 'spa', rect(...), { access: 'open', serves: 'neighbourhood' })                   // one whole venue of that level, as the city counts them
space('pool', 'pool', rect(...), { access: 'open', serves: { level: 'district', people: 60000 } })
floor({ access: 'residents', ... })                                                              // the default for the commons rooms of a floor
```

- **The area rule is on the sum.** `commons-area` (185.81 m² ± 2%) counts every commons room, whichever kind it is. The schedule, the page and
  `check.mjs` give residents' m² and open m² per household and their split (`schedule.total.commonsResidents / commonsOpen`,
  `perHousehold.commonsResidents / commonsOpen`, `metrics.tiers`).
- **Residents' rooms** are sized by the programme maths for the residents (their `serves` scope, as before) at the **high** scenario, judged
  against need itself: no generosity factor. The band is 0.85 to 1.25 × need.
- **Open rooms** declare a catchment and are sized for it at the **central** scenario with the services model (src/data/services.js,
  src/services.js) where it has a matching venue type:

      visits a year      = people × visits per person × multiplier(scenario) × the level's share of the type's visits
      average open day   = that ÷ open days;   peak day = average × the type's peak-day factor
      m² per daily visit = the standard venue's area (areaHa × 10,000) ÷ its comfortable visitors a day (capPerDay)
      required area      = average day ÷ target utilisation × m² per daily visit          (band 0.85 to 1.25 ×)
      comfortable capacity of what is drawn = drawn m² ÷ m² per daily visit; crush capacity = that × the type's crush factor
      utilisation        = visits ÷ comfortable capacity, on the average day and on the peak day

  Where the services model has no such venue (a gym, a lounge, a cinema, a workroom) the programme's time budget is used for the catchment
  (`requiredArea(use, { all: people })`), with capacity = drawn m² ÷ m² per user and the assumed factors `PEAK_DAY_DEFAULT` (peak day 1.5 ×,
  crush 1.5 ×, target 0.6). The rows say which basis was used ("time budget").
- **A catchment** (`catchmentOf`): `{ people, walkMinutes }` is taken as given (a warning, `open-catchment`, if more people are claimed than live
  within that walk at the city's 21,125 per km²: 5 minutes is 5,500 people, 15 minutes 49,700). `{ walkMinutes }` alone, or a **named level**
  (`'neighbourhood'`, `'district'`, or any level name in the services hierarchy: `pocket`, `urban`, `city`, `metropolitan`, `regional`, `edge`),
  means *one whole venue of that level as the city model counts them*: its share of the people inside the level's catchment,
  `min(people within the catchment, city population ÷ venuesNeeded().count)`. A neighbourhood restaurant so declared serves 432 people and
  comes out at the standard 300 m²; a neighbourhood bath house 41,100 people and 380 m². A room with no venue type serves everyone within the
  walk (5 minutes for `neighbourhood`, 15 for `district`).
- **Status words** are the services model's own (`utilisation()` in src/services.js; the tests check the two agree): `empty` (average day
  under 25% of comfortable capacity), `comfortable`, `busy` (peak day over comfortable capacity), `crush` (peak day over crush capacity),
  `turned-away` (average day over crush capacity). Each open venue is also given a word for the average day and one for the peak day.
- **Support rooms** have no visits of their own: a changing room, a shared kitchen and a rehearsal or dressing room (`use: 'backstage'`)
  are counted into the open venue they serve, on their floor first, else anywhere in the building.
- **Summary line**: "this building hosts N open venues serving about P neighbours". N is the number of venue rows (rooms of one kind with
  one catchment are one venue); P is the largest catchment among them, to two figures (catchments overlap, so they are not added).

The one table that reconciles the two models (`VENUE_OF` in tiers.js). Scenario names are the same in both: `low`, `central`, `high`.

| Programme room (`use`) | Services venue type, level | Notes |
|---|---|---|
| `pool` | `pools`, neighbourhood (25 m pool hall; `district` = aquatics centre) | |
| `spa`, `sauna` | `thermal-baths`, neighbourhood (bath house) | |
| `climbing` | `canyon-park`, neighbourhood (climbing hall) | catchment is 15 minutes by bike in the services model |
| `court` | `sports`, neighbourhood (court; `district` = full-size field) | |
| `dining`, `cafe` | `restaurants`, neighbourhood | restaurant, dining hall, café and bar are one venue type |
| `library` | `libraries`, neighbourhood (branch; `district`, `city`) | |
| `workshop`, `hall` | `community-halls`, neighbourhood | the services type is "community hall and workshop" |
| `theatre` | `theatres`, neighbourhood (playhouse; `district` = concert hall) | capacity is seats, open days are performances |
| `quiet` | `worship`, neighbourhood | hall of worship or quiet |
| `growing` | `glasshouse`, district | the district conservatory is the smallest level |
| `nursery` | `nurseries`, neighbourhood | capacity is children |
| `classroom` | `primary-schools`, neighbourhood | capacity is pupils |
| `play` | `playgrounds`, neighbourhood | |
| `clinic`, `treatment` | `clinics`, neighbourhood | capacity is appointments a day |
| `things` (shops, markets) | `grocery`, neighbourhood (corner grocer; `district` = market hall) | libraries of things are listed, not judged |
| `changing` | support: `pools`, `thermal-baths`, `sports`, `canyon-park` | |
| `sharedkitchen` | support: `restaurants`, `community-halls` | |
| `backstage` | support: `theatres` | |
| `gym`, `studio`, `lounge`, `games`, `cinema`, `cowork`, `music` | none: programme time budget | the services model counts trips to pitches and courts, not to a gym; it has live performance only |
| `laundry`, `guest` | none: residents' rooms by nature (`open-catchment` error if declared open) | |
| `care` | none: no standard in either model | |

A known difference: the services model's venue area is the whole venue (a 25 m pool hall is 0.25 ha with changing, plant and café), so
its m² per visit is far more generous than the programme's m² per bather; count the support rooms into the venue, or declare the
smaller catchment the room really serves.

| Rule id | Level | Check |
|---|---|---|
| `no-access` | error once any room in the building declares `access`; else one warning for the building (not for a civic building) | a commons room that does not say `'residents'` or `'open'` (or says something else) |
| `open-catchment` | error | an open room whose `serves` is not a catchment (`'building'`, `'floor'`, a scope) or names a level the hierarchy does not have; a `laundry` or `guest` room declared open. Warning: more people than live within the walk |
| `residents-oversized` | warning | a residents' room (or the pooled rooms of one kind) drawn more than 1.25 × its need at the high scenario; the message gives the peak users, the need, the band, the ratio and the residents it would take to fill it |
| `open-undersubscribed` | warning | an open venue drawn more than 1.25 × the area that is busy but comfortable for its catchment; the message gives visits on an average and a peak day, comfortable capacity, both utilisations, the status word, the band and the people it would take to fill it |
| `programme-undersized` | warning; error when the status is `turned-away` | an open venue under 0.85 × that area; a residents' room under 0.85 × need (error under 0.5 ×), as before |
| `open-through-homes` | error | an open room a neighbour can reach from a street door at ground level only by passing a space that front doors open onto, a space with `zone: 'home'`, or a residents' room (or cannot reach at all). The route runs through doors, open sides and adjoining circulation on each floor and between floors by stairs and passenger lifts (`openThroughHomes(model)`) |

`programmeWhy` on the space, floor or building waives the three size rules, as before (`metrics.programme.waived`, `metrics.tiers.waived`).
In a building that declares no tier at all the programme rules run as they did (central scenario, generosity, `programme-oversized`).

On the page, "Does the space fit the people?" opens with the two tiers: a split bar, m² per household for each, the summary line, the
residents' rooms (drawn against need) and the open venues, each with a **utilisation bar**: the dark part is the average day, the light part
the peak day, the tick comfortable capacity and the end of the track crush capacity. Floor plans tint open rooms warm (the family of the
`zone: 'public'` tone) and residents' rooms cool, with a line of legend; `renderFloor(b, id, { tiers: false })` turns it off.
`tierReport(model)`, `tierText(report)`, `tierHtml(report)`; `validateBuilding()` returns the report as `tiers`.

### Voting and re-fit

A floor state may record that the residents voted it in. No new maths: `state-area` still holds a state that redraws rooms to the floor's areas.

```js
states: [{ id: 'refit', name: 'After this year’s re-fit', voted: 2031, by: 'the eight households of the landing', tally: { for: 6, against: 2 },
           spaces: { north: { name: 'Music corner' } }, furniture: [...] }]
```

`tally` is `{ for, against, abstain }`, `[for, against, abstain]` or a string. The page labels the state picker "The residents' choice",
puts a "voted in 2031" badge on the state's button and a line in the side panel; `renderFloor(b, id, { state })` adds a badge by the title
and "voted in 2031" to the subtitle. `voteOf(state)` gives `{ ok, year, by, tally, text }`; `metrics.votes` lists them. A `voted` that is
not a year is a `schema` error. `vote-scope` (warning): a voted state that renames or re-furnishes an open room (the vote re-fits the
residents' rooms; an open room answers to its catchment).

### Angled geometry

Nothing has to be square to the sheet any more. Units are still drawn in their own frame, square; they are **placed** at any angle.
Floor spaces, cores and plates may be any simple polygon, and `frame({ at, rot: 16 }, [...])` swings a whole group.

```js
place('A', { at: [40.8, 27.05], rot: 16, mirror: 'xy' })                    // any angle; `at` is still the top-left of the turned bounding box
place('A', { ...bar(26.4, 16.8, { at: [54, 35], bearing: 16 }), mirror: 'xy', label: 'A south-east' })   // by centre and bearing
arcPlacement(110, 6, arcStep(110, 29.03, 14.4)).map((p, i) => place('E', { ...bar(29.03, 14.4, p), label: `E${i + 1}` }))   // a faceted crescent
```

- `bar(lengthM, depthM, { at, bearing, anchor })`: a rectangular home placed tangent to a curve. `at` is its centre (or the middle of its
  outer or inner long face with `anchor: 'outer' | 'inner'`); `bearing` is the way its outer long face looks, in degrees clockwise from up
  the sheet (0 leaves the unit as drawn). Returns `{ at, rot, centre, corners, bearing, tangent }`; `at` and `rot` are what `place()` wants,
  `corners` (outer-left, outer-right, inner-right, inner-left) draw the plate.
- `arcPlacement(radius, count, stepDeg, { centre, mid, origin })`: `count` stations on a circle, `stepDeg` apart (or an array of bearings for
  unequal steps), each `{ at, bearing }` for `bar()`. `arcStep(radius, L, D)` is the step at which bars whose centres are on the circle touch
  at their inner corners: 16.07° for the Sun Crescent's 29.03 × 14.4 m bars on 110 m (they then open 4.03 m at the outer corners). The
  tests reproduce the massing study's corner coordinates.
- `win(room, 'N')` picks the wall facing most nearly north (walls within 26° first, as before; failing those, within 45°);
  `win(room, { facing: 106 })` is a true bearing; an edge index still works. In a `frame()` turned by a right angle edge names are
  re-pointed; at any other angle each window is given its true bearing (`facing`).
- `door(a, b)` finds the shared wall at any angle. `offset` and `hinge: 'start'` count from the wall's **start: its west end** (its north
  end when it runs straight up the sheet).
- `against(room, edge, kind, along)`, `kitchenRun()` and `windowRhythm()` take the same edge names, an edge index or `{ facing }`, and
  `at: [x, y]` to choose among several walls. On a slanting wall the piece's back lies on the wall, `along` metres from its start
  (`'c'` centres it, a negative number counts from the far end, `gap` stands it off). `wallOf(room, edge)` returns the wall
  (`{ a, b, len, n, dir, bearing }`).
- `put(room, kind, { fx, fy, rot })` and `gridFill(room, kind, ...)` in a rectangle turned at an angle work in the room's own frame
  (`fx` along its first side, `fy` along the next; the grid runs along its sides and pieces turn with it). In a room with slanting walls
  that is not a rectangle `gridFill` keeps only the pieces that stand wholly inside. Rooms square to the sheet are unchanged.
- **Sizes.** The readout gives a turned rectangle its true length × width ("12 × 7.2 m") and any other slanting shape "about" the sides of
  its smallest enclosing rectangle (`obb()` in geom.js). Unit plans (drawn in the unit's own frame) add a dimension along every outline
  wall that is not square, set parallel to the wall. `outdoor-depth`, `room-proportion`, `stair-size`, `corridor-width`, `lift-shaft` and
  `exit-separation` measure the room's own rectangle or diagonal, not its bounding box on the sheet.
- **Walls.** Poché is drawn on wall centre lines. Where walls meet square or run on in line each is carried half a thickness past the
  corner, as always. At any other angle the rectangles stop at the corner and the open side of the joint is filled with a **mitre**, out to
  where the two outer faces meet (a bevel when that point is more than 2.5 thicknesses away, as at a very sharp corner). Collinear wall
  pieces merge into one run at any angle.
- **Labels** in a room that stands at an angle are fitted in the room's own frame and set along it, never more than 45° off level; a home
  placed at an angle carries its labels with it. Cores and a home's own stairs at an angle are drawn in their own frame and turned; a core
  that is not a rectangle (a stair in a triangular joint) is clipped to its outline.
- **Analysis.** Walkability (0.1 m and 0.15 m grids), sightlines (ray casting), daylight, sound and the sun study work on polygons and wall
  segments, so they run unchanged on angled geometry; a grid cell misreads an edge by at most its own size.
- **Travel.** On a floor with any walk space, core or home that is not square to the sheet (`floorAngled(fl)`) the travel grid is **0.25 m
  with sixteen neighbours** (the eight round a cell and the eight knight's moves) instead of 0.3 m with eight. Accuracy, measured in the
  tests on a 60 m corridor at 13°, 16°, 27°, 37°, 45°, 60° and 81°: between 0.2% short and **2.8% long** (the worst case in theory is 2.8% long,
  at 13.3°; at 16° it reads 2.6% long), plus half a cell at each end. The eight-neighbour grid reads up to 8.2% long (7.2% at 16°). Floors
  square to the sheet are measured exactly as before, so no existing number moves.
- **Sun and orientation.** `terrace-north` is judged by the **true bearing** of each open side of the outdoor room (the edge's outward
  normal, corrected by `building.north`): a warning when every open side is within 67.5° of north. `metrics.terraceBearings` lists them.
- The floor's "overall diagonal" for `stair-separation` is the bounding box's for a plate square to the sheet (unchanged) and the plate's
  own greatest dimension when it stands at an angle.

### Skip-stop access (`entryLevel`)

A home on several levels whose front door is on an access deck, with rooms one private flight **up or down**:

```js
const W = unit({ id: 'W', entryLevel: 1, levels: [
  level({ outline: rect(0, 0, 24, 17.8), rooms: [..., room('stair0', 'stair', rect(0, 0, 1.8, 3), { protected: true })] }),       // level 0: the home, a flight below the deck
  level({ outline: rect(0, 0, 3, 3), rooms: [room('stair1', 'stair', rect(0, 0, 1.8, 3), { protected: true }), room('entry', 'entry', ...)], doors: [entry('entry', { at: [2.4, 0] })] }),   // level 1: the pod on the deck
] });
floor({ id: 'down', levels: 1, units: [place('W', { at: [3, 2.4], part: 0 })] });          // no corridor on this floor, and none needed
floor({ id: 'deck', levels: 2, units: [place('W', { at: [3, 2.4], part: 1 }), place('F', ...)], spaces: [space('deck', 'gallery', ..., { open: true })] });
```

- `entryLevel` is the level of the unit the front door is on (default: the first level with an `entry()`; 0 for a maisonette entered at
  the bottom). Level outlines may differ (the pod above is 3 × 3 m). `no-entry` if `entryLevel` and the drawn front door disagree.
- **Counting:** a home is counted on the floor where its entry level is placed (`placement.isEntry`), wherever that is in its stack.
- `duplex-stack`: part `k` must be placed on the level `k − entryLevel` above (or below) the entry level, with the same `at`, `rot`, `mirror`.
- **Escape:** travel inside the home runs from the far corner of the farthest room, along the private stair (its sloping length), to the
  front door on the deck; from there the corridor rules take over (`travel-distance`, `escape-travel` 76 m in all, `one-escape`, `dead-end`
  to two stairs, `stair-separation`, with `rated: true` for the corridor-measured alternative). `duplex-escape`: every level away from the
  door, above or below, needs the stair protected on every level it passes, or a way out of its own (`door(room, 'out', { escape: true })`
  onto circulation on that floor).
- **Step-free, level by level.** `metrics.units[id].stepFreeLevels` (the entry level is level with its deck; every other level is a flight
  away). `metrics.stepFree = { homes, of, levels: { level: { homes, stepFree, deck, liftStops } } }`: a step-free home is `accessible`, on
  one level, and has a passenger lift it can reach from its front door. `step-free` (error): an accessible home placed where no passenger
  lift can be reached from its door (a floor the lifts pass, or a deck they do not open onto).
- **Drawing:** the section marks every floor that carries front doors with a square beside its level number and every floor of rooms
  reached by a private flight with an arrow pointing to its deck (`data-deck`, `data-flight="up" | "down"` on the level), with a key; the
  floor labels say "access deck" or "a private flight down from the deck". Floor plans name the part ("W west, lower").

### Several structures in one building

A floor's plate may be several polygons. Polygons that share a wall (0.5 m or more) or overlap are one **structure**; a plate polygon that
is all `bridge` or `link` space, and a core standing in a gap, are **ties** that join structures and belong to none
(`floor.structures`: `[{ id, polys, area, diag, bbox, ties }]`, with `.ties = [{ polys, kind: 'bridge' | 'core', joins }]` and `.at(point)`).

- **Cores in a gap.** A `cores` entry that stands outside every plate polygon and touches one, or is declared `gap: true`, becomes a
  piece of the plate of its own: it is built, counted in the gross and drawn, and no longer a `space-outside-plate` error. A core may be
  any polygon (a triangular joint between two bars of a crescent).
- `two-stairs`: as before for the floor; and on a floor of several structures every structure with homes or shared rooms must be
  **served** by two stairs: those inside or against it, and those its people can walk to over the circulation, across a bridge if need be.
- `stair-separation`: per structure, the stairs that serve it against **that structure's own diagonal** ("the building or area to be
  served", IBC 1007.1.1), in a straight line or along a rated corridor. On a floor of one structure the rule reads as it always did.
- **Travel** runs across bridges: they are walk spaces on the same grid.
- **Section:** each structure the cut crosses is drawn as its own mass with its own façade lines; a run that is all bridge or link gets
  none and reads as the deck between two masses.
- Draw the piece of a deck that crosses a gap as a `bridge` (its own plate polygon); a `gallery` drawn as one polygon past several
  segments makes them one structure.

### The symbol check (`plan-symbol`, `symbol.js`)

A plan is also a figure seen from the air and on every sign. Ported from the massing study's automated test (tests/audit/massing.mjs;
docs/homes/massing-study.md). `symbolTest(polys, holes)` rasterises a silhouette on a 160 × 160 grid about its centroid and compares it
(intersection over union) with itself turned by 180°, 120°, 90°, 72° and 60° and with its best mirror image (180 axes, one per degree);
arms are the connected pieces outside 0.62 of the outer radius.

| Result | Level | Condition |
|---|---|---|
| banned | `plan-symbol` error | four-fold (IoU ≥ 0.9 at 90°) **and** no mirror axis (best mirror IoU < 0.9) **and** four or more arms |
| three-armed hooked figure (triskelion) | `plan-symbol` warning | three-fold, not six-fold, no mirror axis, three or more arms |
| six-fold whirl; S or Z figure | `plan-symbol` warning | six-fold, or two-fold only, with no mirror axis |

The validator tests the outline of **every floor type, the roof and the ground floor** (the floor's plate polygons less its `void` spaces;
identical outlines are tested once) and lists the results in `metrics.symbols`. The Pinwheel (the current `buildings/single.js`: 97% at
90°, best mirror 67%, four arms) fails on all sixteen floor types; a Greek cross (four-fold, four arms, mirror 100%) passes.

### What the four existing buildings now report

`node src/homes/check.mjs single|family|elder|playhouse` on the files as they stood when this phase was written:

- **single**: `plan-symbol` **error** (the Pinwheel, every floor, roof and ground); `no-access` warning (102 rooms); and, as before, 16 `no-population` and 2 `linked-ratio` warnings. Step-free homes 20 of 120.
- **family**: `no-access` warning (96 rooms); 11 `no-population`, 2 `linked-ratio`. No symbol on any of its seven outlines.
- **elder**: `no-access` warning (62 rooms); 4 `no-population`, 2 `linked-ratio`, 4 `terrace-north` (now with the bearing: 315° and 45°).
- **playhouse** (civic): no tier is asked of it; 5 `no-population`, 2 `linked-ratio`.

Once a building declares `access` on one room, every other commons room is a `no-access` **error** until it does too; open rooms then need
catchments (`open-catchment`), a route from the street (`open-through-homes`) and a size inside the band (`open-undersubscribed`,
`programme-undersized`), and residents' rooms are held to their need at the high scenario (`residents-oversized`): with 185.81 m² per
household and a need of 20 to 50 m², most of what is drawn has to become open rooms with real catchments.

## Phase H6: supply-led abundance (`abundance.js`, `src/data/venues-abundance.js`)

HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance". The 185.81 m² per household stays, and it is **supply**: the city builds
several times more shared space than today's habits would fill (docs/homes/audit-open-rooms.md: demand-sized venues fill about 40 m² of it).
Phase H5's open rooms declared their own catchments, and the audit showed that those catchments were back-solved from the drawn areas.
H6 replaces them. Every open room now says which of two kinds it is:

```js
// a neighbourhood venue: a whole standard venue of the services model, from the block's list; the catchment is the model's
space('restaurant', 'restaurant', shape, { access: 'open', basis: 'demand', venue: 'restaurants', count: 1 })
space('kitchen', 'sharedkitchen', shape, { access: 'open', basis: 'demand', venue: 'restaurants' })      // a second room of the same venue
// a long-tail venue: one of the catalogue's, for a stated capacity in its own unit; no catchment, no utilisation
space('alley', 'hall', shape, { access: 'open', basis: 'abundance', venue: 'bowling', capacity: 8 })
space('lab', 'workshop', shape, { access: 'open', basis: 'abundance', venue: 'chem-lab', capacity: 16, compartment: true })
space('hall', 'hall', shape, { ..., clearHeight: 7.8 })      // a double-height room declares its clear height (default: floor-to-floor less 0.6 m)
space('x', ..., { ..., instance: 'east' })                   // rooms of one venue on different floors (rooms with one venue id on one floor are one venue);
                                                             // a second venue of a kind, with segment: (see "A second of a kind" below)
```

**The block's list** (`blockVenues()`) is every services type and level whose people per venue, in the reference city at central demand, is
no more than the 5,522 people within a 5-minute walk (classes A and B of the audit). At this writing that is restaurants (one per 432 people,
300 m²), courts and playgrounds (park land), quiet halls (`worship`, 600 m²), nurseries (1,500 m²), full-size fields, primary schools (3,000 m²
indoor), corner grocers (300 m²) and community halls and workshops (1,000 m²). A demand venue is `count` whole standard venues of its
**indoor** area, drawn within 0.85 to 1.25 ×. Its catchment is `count ×` the model's people per venue, and the page shows it as "one per 432
people; 12.8 per 5-minute walk". Clinics, pools, bath houses, libraries, playhouses, climbing halls, conservatories and secondary schools
belong to civic buildings (classes C and D). In a home building they can appear only as long-tail venues at a catalogue size.

**The catalogue** (`src/data/venues-abundance.js`, 98 venues in 7 families (94 at first; four added since, below): making and manufacturing, science, play and sport, arts and
performance, food and social, quiet and care, growing and nature). Each entry gives:
`area(capacity) = fixed + perUnit × capacity`, the capacity range `cap: { min, typical, max }` with the literal `size` at each (the test
recomputes every one), `clear` height, floor `load` (kPa), `noise` (dB(A)), `separation` (`none` | `acoustic` | `buffer-floor`), `hazard`
(`none` | `low` | `moderate` | `high`), `goods` (`none` | `trolley` | `goods` | `ground`), `placement` (`any` | `ground` | `roof`), `minDims`,
power, water, extraction, vibration, `safety` rules, `robots` (the tasks robots do), `scale` (`home` | `civic`), and **`source`**:
`{ title, url, says }` for a page that was opened, or `null` with `basis: 'estimate'`. `basis: 'derived'` means the figure was worked out
from the source's numbers, and `says` shows the working. 38 entries are sourced (35 at first, and the learner pool, the bath house and the repair shop since): BB103 (school labs, workshops, studios, music rooms,
sports hall), CLEAPSS G14, the NIH lab module bulletin, the Fab Foundation, Striker and Topend (bowling), the Western Australian sports
dimensions guide (squash, judo, boxing, ice hockey), the IIHF, sportscotland (curling), Archery GB, Trackman, the LTA (padel), Brunswick
(billiards), WebJunction (library seats), the Independent Cinema Office, Ash-Dome, Creative Victoria (black box) and the Pittsburgh Glass
Center. The other 60 are estimates, and the page says so ("no source found: this project's estimate").

| Rule id | Level | Check |
|---|---|---|
| `open-basis` | error | an open room with no `basis`, or one that is not `'demand'` or `'abundance'`. It is still reported the H5 way (its declared catchment), so the old figures can be seen |
| `demand-venue` | error | a demand venue whose `venue` is not on the block's list |
| `demand-headcount` | error | a demand room that declares `serves` with `people`, `catchment` or `walkMinutes` (the head count is the model's, never the architect's) |
| `demand-count` | error | `count` that is not a whole number ≥ 1, or rooms of one venue that disagree |
| `demand-size` | error | the venue's rooms are outside 0.85 to 1.25 × `count` × the standard indoor area |
| `abundance-venue` | error | `venue` not in the catalogue; no `capacity`; a capacity outside `cap.min` to `cap.max`; rooms of one venue that disagree |
| `abundance-catchment` | error | a long-tail room that declares its own `serves` (one inherited from the floor or building is ignored) |
| `abundance-size` | error | the venue's rooms are outside 0.85 to 1.25 × `area(capacity)` |
| `abundance-height` | error | clear height (`clearHeight`, or floor-to-floor less `CLEAR_ALLOWANCE` = 0.6 m) below the venue's `clear` |
| `abundance-dims` | error | the venue's largest room cannot hold `minDims` (its oriented bounding box) |
| `abundance-hazard` | error | a moderate- or high-hazard venue directly under or over a bedroom (footprints overlapping 1 m² or more on the next level); a high-hazard venue directly under or over any room of a home. An acoustic floor does not clear it |
| `abundance-compartment` | error | a moderate- or high-hazard venue whose rooms do not say `compartment: true` |
| `abundance-noise` | error | an `acoustic` venue over or under a bedroom with no isolating floor declared (`acoustic:` on the floor, `buffer:` on the room); a `buffer-floor` venue over or under any bedroom at all |
| `abundance-goods` | error | a `goods` venue that is above the ground floor with no goods lift (`use: 'goods'`) on its floor; a `ground` venue that is not on the ground floor |
| `abundance-placement` | error | a `ground` venue off the ground floor, or a `roof` venue that is not on the roof or the top level |
| `abundance-scale` | error | a `civic` venue (ice rink, curling) in a building that is not `civic` |
| `abundance-variety` | error | the same venue id twice in a building unless the second is in a different segment, and never three times (or one venue on a floor type repeated on several levels, unless two levels in two neighbourhoods); 6 or more long-tail venues from fewer than 4 families |

`pickVenues(seed, areaBudget, constraints)` returns a seeded, varied assortment that fits an area:
`{ venues: [{ id, name, family, capacity, holds, area, band, source }], total, left, families }`. Constraints:
`clearHeight` (4.2), `maxHazard` (`'low'`), `maxSeparation` (`'acoustic'`), `goods` (true), `ground`, `roof`, `civic`, `exclude` (the
neighbours' ids), `families`, `maxVenues`, `maxFootprint: [L, W]`, and `prefer: 'many' | 'few'`. It works one family at a time in a seeded
order, seeds each capacity between min and typical (`'few'` takes the largest venues first, at their largest), then grows capacities to use
up what is left. The same seed always gives the same assortment, and different seeds give different buildings. `variety(list)` applies the
variety rule to a list. docs/homes/abundance-brief.md has an assortment for each building.

**Reports.** `tierReport()` adds `demand` (rows: `label`, `holds`, `count`, `standard`, `drawn`, `ratio`, `verdict` whole or too small or too
large, `perVenue`, `catchment`, `perBlock`), `abundance` (rows: `id`, `name`, `family`, `holds` such as "8 lanes", `capacity`, `standard`,
`band`, `ratio`, `clear`, `source`, `basis`, `safety`, `robots`, `checks`; deliberately no people and no utilisation), `findings` (the rules
above), `legacy` (the count of open rooms with no basis) and `area.demand`, `area.abundance` and `area.legacy`. The summary line becomes
"this building hosts N neighbourhood venues from the city model and M long-tail venues built because we can". `metrics.tiers` carries
`demand`, `abundance`, `demandArea` and `abundanceArea`.

**On the page** "Rooms and people" shows three groups once a building has H6 rooms: **residents' rooms** (need against drawn, as before),
**neighbourhood venues, from the city model** (each standard venue, what it holds, standard against drawn, and the model's people per
venue), and **"The long tail: built because we can"**. The long tail is one line per venue: what it holds ("8 lanes", "12 benches"), its
name and family, drawn area against the standard, and the source of the standard as a link, or "no source found: this project's estimate".
Above it stands one sentence: "This space is supply beyond measured demand: the city builds several times more shared room than today's
habits would fill, so no catchment and no utilisation is claimed for these venues." The split bar has five tones: residents, demand,
abundance, open with no basis, and undeclared.

**Fixes in this phase.**
- **Labels of H5 venues.** Rows printed the services model's standard venue name whatever was drawn ("Primary school, 450 pupils" for a
  school drawn for 118). `label` is now the type ("Primary school"), and `holds` (`drawnLabel(h, drawn)`) says what the drawn area
  holds: "Primary school: 118 pupils (0.26 of a standard 450-pupil school)", "Restaurant or cafe: 2.25 standard venues (300 m² each)".
- **"Enclosed gross" included roofed open-air decks.** The schedule now has `total.enclosed = gia − openCirculation` and
  `perHousehold.enclosed` (`metrics.enclosedPerHousehold`). Where a building has open-air galleries, the page and the schedule say
  "Gross floor area, with roofed open-air decks" for `gia` and "Enclosed gross, without the open-air decks" for the enclosed figure. A
  building with none keeps the single "Enclosed gross" line.

### Worked example (the sample, H6)

The sample's ground floor keeps its geometry. One room is a neighbourhood venue: the restaurant, 19.2 × 16.8 + 7.2 × 7.2 = 374.4 m², is one
whole standard restaurant (300 m²; band 255 to 375 m²; ratio 1.248), declared `basis: 'demand', venue: 'restaurants', count: 1`. Its
catchment is not declared; the model gives one per 432 people. Three rooms are long-tail venues, each checked against the catalogue:

| Room | Venue | Capacity | Standard (fixed + perUnit × capacity) | Drawn | Source |
|---|---|---|---|---|---|
| Test kitchen, 7.2 × 9.6 m | `test-kitchen` | 12 cooks | 15 + 4.3 × 12 = 66.6 m² (band 56.6 to 83.3) | 69.1 m² | BB103 food room, 104 m² for 24 |
| Bath house, 19.2 × 16.8 + 7.2 × 9.6 m | `sauna` | 40 bathers at once | 40 + 8 × 40 = 360 m² (306 to 450) | 391.7 m² | estimate |
| Reading room, 12 × 9.6 m (turned 16°) | `reading-room` | 40 reader seats | 10 + 2.6 × 40 = 114 m² (96.9 to 142.5) | 115.2 m² | WebJunction, 27.5 sq ft a seat |

None is hazardous beyond `low`. The test kitchen is `acoustic` (70 dB(A)), but only a flat's kitchen, pantry, laundry and gallery are above
it. The bath house has a bedroom and a guest room above it, and it is quiet enough (55 dB(A), `none`); the existing `sound-floor` rule is
cleared by the ground floor's declared transfer slab and floating floor. Every clear height (4.8 − 0.6 = 4.2 m) is above what the venues need (2.7 to 3.0 m). The
theatre room, the coffee bar, the health room, indoor play and the workshop became residents' rooms. The commons total is unchanged:
125.0 m² of residents' rooms and 59.4 m² of open rooms per household. The rule tests (tests/homes-h6.test.mjs) swap venues into two rooms of
the turned wing to show the rules at work. The reading room has only a flat's kitchen and living room above it, so a chemistry lab may go
there as its own compartment, while squash fails its 5.64 m clear height. The workshop has two bedrooms above it, so the chemistry lab
(moderate hazard) and squash (buffer floor) both fail there.

### The toolkit owner's pass after the four H6 revisions

**Catalogue additions** (98 venues now). Each is its own kind, so the buildings stop using a stand-in:

| id | Venue | Family | area(capacity) | Source (opened 2026-12-04) |
|---|---|---|---|---|
| `learner-pool` | Learner pool (teaching pool) | play | 25 + 9.3 × bathers (15 to 50; 30 = 304 m²); 3.5 m clear; min 17 × 11 m | Sport England, Swimming pools design guidance note (2013): "Learner pool 13 x 7m 91.00 m2", 2 m surrounds, 3 m² of water a bather, changing equal to the water area. 187 m² hall + 91 m² changing = 278 m² for 30 |
| `bath-house` | Bath house (thermal baths) | quiet | 40 + 8.9 × bathers (12 to 80); 3.0 m clear | Fluidra, a worked wellness centre: 65 users at once; water 338.84, temperature 117.84, relaxation 46.63 m² and two changing rooms of about 38 m² = 579 m² / 65 |
| `clock-repair` | Clock and instrument repair shop | making | 12 + 3.5 × benches (4 to 30); vibration-sensitive | H.S. Walsh, watchmaker's bench HB260: 1200 × 600 mm, 790 mm deep with armrests; 1.2 × 2.9 m a bench with the seat and aisle (this project's reading) |
| `winter-garden` | Winter garden (ground-floor glasshouse) | nature | 20 + 10 × planted beds (6 to 40); 4.0 m clear; ground floor | none found: an estimate (the roof `tropical-house` stays) |

A residents' treatment or physiotherapy room is not a venue: it stays a residents' room. The stand-ins were re-pointed (only the `venue:`
ids): the Family bath house's learner pool (`sauna` → `learner-pool`), the Garden house's bath house (`sauna` → `bath-house`) and its clock and
instrument repair (`electronics-lab` → `clock-repair`), the Crescent's sky baths (`sauna` → `bath-house`). All four still check with 0 errors.

**A second of a kind** (HOMES_SPEC.md, lead ruling on filling the long tail, point 3). Rooms of one venue share `instance`; a second venue of the
same id is another `instance`, and it is allowed **only in a different segment of the building, and at most twice** (`VARIETY.maxOfKind`).
A venue's segment is, in order: `segment:` on the room, `segment:` on its floor, or the declared neighbourhood (`building.neighbourhoods`) that
holds every level of its floor (`segmentOf(model, fl, sp)`). Two of a kind with no segment, one segment, or the same segment are an
`abundance-variety` error that says which; a third is an error whatever the segments. A floor type repeated on two levels is two venues: it
passes only when each level lies in a different neighbourhood. `variety(list)` takes `{ id, family, segment }`; without segments it behaves as
before.

```js
space('k2', 'sharedkitchen', shape, { access: 'open', basis: 'abundance', venue: 'test-kitchen', capacity: 24, instance: 'west', segment: 'west wing' })
floor({ id: 'club-a', ..., segment: 'north tower' })          // every room on the floor is in that segment
```

**Demand venues honour `instance` too.** Rooms of one services type are pooled across the building as one venue of `count` standard venues (as
before); rooms with an `instance` are a venue of their own, judged whole by themselves (two restaurants, each `count: 1`, on one floor).

**Across buildings.** `node src/homes/check.mjs --set` validates every registered building (the sample is left out; `--with-sample` puts it
in), lists each one's long-tail venue kinds, and prints a matrix: for each pair, the share of the smaller building's long-tail ids that the
other has too (`similarity(entries)` in abundance.js; the Jaccard index is printed beside it). A pair above 50% (`SIMILARITY_WARN`) is a
`venue-similarity` warning; the venues found in more than one building are listed. Demand venues are left out (every block needs them).
It exits 0 unless a building is broken. At this writing (buildings as redone in H6):

|  | crescent | family | elder | trefoil |
|---|---|---|---|---|
| crescent | · | 94% | 96% | 99% |
| family | 94% | · | 44% | 81% |
| elder | 96% | 44% | · | 83% |
| trefoil | 99% | 81% | 83% | · |

The playhouse (civic) has no long-tail venue. Five of six pairs are above the line: the Crescent and the Trefoil each used nearly the whole
catalogue (91 and 79 kinds), so every smaller neighbour is inside them. That is reported, not ruled on.

**Venue symbols** (furniture kinds, `src/homes/furniture.js`; sizes in `FURNITURE`, schema.js). At `rot: 0` the back is north. Existing
symbols are unchanged; the pottery wheel is `wheel`, the kiln `kiln`, the loom `loom`, the lathe `lathe`, a theatre's raked seating `seats.bank`.

| Kind | Size (m) | Draws |
|---|---|---|
| `bowling.lane` | 1.69 × 25.41 | one lane and its gutters (Striker: 3.38 m a pair): the pinsetter at the back, the ten pins on the deck, target arrows, the foul line, the approach; loud |
| `lab.bench` | 3.0 × 1.5 | an island bench with a service spine, gas taps, a sink at one end, stools both sides |
| `fume.cupboard` | 1.5 × 0.9 | carcass, sliding sash (dashed), the duct rising from the top; 0.9 m clear in front |
| `microscope.bench` | 2.4 × 0.75 | a bench of microscopes (stage, eyepieces), one every 0.8 m |
| `mill` | 1.6 × 1.4 | a milling machine: base, T-slot table and handwheels, the head; loud |
| `robot.cell` | 4.0 × 4.0 | a fenced CNC and robot-arm cell: the fence (dashed), the machine bed, the arm on its base, an interlocked gate in front; loud |
| `press.print` | 1.8 × 1.1 | a letterpress: the bed, the forme, the inking roller |
| `enlarger` | 0.9 × 0.7 | baseboard, column, the lens head, the easel |
| `brew.tun` | 1.4 round | a mash tun, kettle or fermenter: shell, manway, agitator, outlet |
| `archery.lane` | 1.2 × 21.0 | an 18 m lane: the shooting line in front, 5 m ticks, the target 3 m from the back netting (floor marking: `free`) |
| `archery.target` | 1.2 × 0.6 | the boss on its stand, the face to the front |
| `trampoline.bed` | 2.91 × 5.05 | a competition trampoline (FIG frame) with its bed and cross and the padded end decks |
| `court.squash` | 6.4 × 9.75 | squash floor markings: the front wall and tin at the back, the short line, the half-court line, the service boxes (`free`, loud) |
| `billiard.table` | 1.65 × 2.95 | a 9 ft table: cushions, cloth, six pockets, the baulk line and the D |
| `climbing.line` | 8.0 × 2.5 | the line of a climbing wall with holds and volumes, and the impact matting in front of it (`free`) |
| `telescope` | 1.2 round | pier, tube, counterweight |
| `dome` | 5.03 round | an observatory dome (Ash-Dome model R): the ring, the shutter slit, the telescope at the centre |
| `seats.cinema` | 6.0 × 4.4 | stepped rows of wide cinema seats with arms, the aisle at one side; the screen is to the north |
| `sim.rig` | 1.0 × 2.0 | a racing simulator: seat, wheel and pedals, three screens in an arc |
| `sim.golf` | 5.0 × 7.0 | a golf simulator bay: impact screen, hitting mat and tee, projector, the safety line |

**Fixes.**
- `checkOpen` ignored `instance` for demand venues (above).
- A floor's or the building's `programmeWhy` was printed beside every residents' room on that floor. Rooms still inherit it (it waives their
  size checks, as before), but a resolved space now says where its reason came from (`programmeWhyFrom`: `room`, `floor`, `building`); a room's
  own reason is printed on its row, and a floor's or the building's once, under the table ("By choice, for Club floor: ...").
  `programme.js` exports `whyParts`, `sharedWhys` and `whyNotesHtml`.
- `seat-spacing` read "21.8 m from a seat; put a bench at least every 30 m", which looked like a warning under its own limit. A seat every 30 m
  leaves nobody more than 15 m from one, which is what is tested; the message now says so.
- `tests/homes.shot.mjs` zoomed about the middle of the sheet and panned to a fixed south-east point, which was blank for court and arc plans.
  It now zooms (three double-clicks) on the densest drawn region (the 3 × 3 block of an 8 × 8 grid over the viewer with the most room hit
  areas; `floor-zoom-se` looks only in the south-east quarter), checks that rooms are in view, and lays the sticky tab bar flat while it
  photographs sections. It deletes a building's old `homes-<id>-*.png` before photographing it again.
- Long route titles wrap inside their buttons on a phone; the tiers and programme tables carry a scroll margin for the sticky tab bar (taller
  on a phone).
- Homes on two levels were captioned "Entry level" / "Upper level" in part order, so a walk-down home's lower level read as its entry.
  Captions now count from the front door (`levelCaption`: Entry, Upper or Lower level; Level +2, Level −1 beyond two), and a floor holding the
  lower levels of walk-down homes says "lower levels of the homes above" (`otherLevelsText`), not "upper levels of the homes below".
- `tests/homes-h6.test.mjs`: "the four H5 buildings fail H6" is now "the four redone buildings pass H6", and an H5-style fixture built from
  the sample (open rooms with catchments and no basis) proves `open-basis` still fires. tests/homes-h6-toolkit.test.mjs covers the rest.

### What the four H5 buildings reported before their H6 revisions

Every open room in them declared a catchment and no basis. `node src/homes/check.mjs <id>` at the start of H6:

| Building | Errors | of which `open-basis` | Open area to redo | Per household |
|---|---|---|---|---|
| crescent | 72 | 72 | 20,465 m² | 170.5 m² |
| trefoil | 68 | 68 | 19,158 m² | 159.6 m² |
| family | 36 | 36 | 7,820 m² | 144.8 m² |
| elder | 31 | 31 (plus 1 warning, as before) | 4,570 m² | 142.8 m² |

This was expected; docs/homes/abundance-brief.md told the architects how to redo the floors, and all four now check with 0 errors.

## Worked example

`buildings/sample.js` is a complete small building: an H-shaped plate (67.2 × 43.2 m with two open courts);
two flat types on a 26.4 × 16.8 m footprint (A, a corner house with a second exit through its laundry; B, step-free,
with a protected hall) on levels 1 and 2; eight maisonettes (D, 26.4 × 8.4 m on two levels with an internal stair) on
levels 3 and 4; a ground floor of commons; rooms and gardens on the roof; two site courts. It uses every helper:
`level`, `suite` (the guest suite), `frame` (the kitchen stations), `put`, `gridFill`, `windowRhythm`, `sightline`,
`overrides` and `states` on the floors of flats, three `sections`, three building routes, `destinations`, lift kinds.
Its numbers: 417.6 and 418.3 m² private per home, 184.4 m² commons per household (−0.75%), 800 m² enclosed gross per
household. It passes with no errors and no warnings.

Phase H5 in the sample. **The south-east wing is turned 16°** about its south-west corner, so the east court widens to its mouth: on the
floors of flats `A south-east` is placed with `bar(26.4, 16.8, { at, bearing: 16 })`, on the maisonette floors two `D` homes side by side
the same way, and on the ground floor and the roof the wing's rooms, doors, windows and furniture are drawn square, as if nothing had
turned, and swung into place as one group by a two-line helper built on `frame()` (`turnSE`). The wedge left between the wing and the
landing (4.6 m at the court, nothing at the south) is landing; the wing's front doors open onto it. **Every shared room declares its tier**:
the floors of homes and the roof are `access: 'residents'`. On the ground floor (phase H6, above) the restaurant is one whole standard
restaurant of the city model, and the test kitchen, the bath house and the reading room are long-tail venues from the catalogue; the
other rooms are the residents'. 125.0 m² of residents' rooms and 59.4 m² of open rooms per household. (In H5 the same rooms were seven
open venues with declared catchments, 83.9 + 100.5 m²; tests/homes-v3.test.mjs keeps that version as a fixture for the H5 machinery.) The residents' rooms are several times what sixteen households need even at the high scenario, and the building says
so with `programmeWhy` (it is a worked example of the area rule). The landing lounge's re-fit is a **voted** state (2031, 6 to 2).

How the arithmetic was done, which is the part worth copying: the flat outline is 26.4 × 16.8 = 443.52 m²; the terrace is
7.2 × 3.6 = 25.92 m²; 443.52 − 25.92 = 417.60 m², inside ± 1% of 418.06. A maisonette is 2 × 26.4 × 8.4 = 443.52 m² less
a 3.0 × 8.4 m terrace = 418.32 m². The commons were sized to 16 × 185.81 = 2,973 m² **without the landings**: 1,781 m² on
the ground, 196 m² of rooms off the landing on each of four floors, and 386 m² of rooms on the roof.

## Known limits

- Space programming sizes rooms from average American time use, shifted by stated assumptions. The share of an activity that happens in the shared room, rather than at home or elsewhere, is an assumption for every room except the sports rooms; it is the first number to argue with. Rooms of one kind serving the same people are pooled: the report does not say which of nine dining rooms is the surplus one.
- There are no curved walls: a curve is a run of facets (`arcPlacement`). Units are drawn square in their own frame and placed at an angle; a room inside a unit may be any polygon, but `put()` and the dimension chains along the top and left of a unit plan read bounding boxes unless the room is a turned rectangle.
- One structural grid per building, square to the sheet: columns in a wing that stands at an angle are drawn free-standing, in outline.
- The travel grid on an angled floor reads up to 3% long (see "Angled geometry"); walkability and daylight grids misread a slanting edge by up to a cell.
- An open room's size comes from the services model's whole-venue areas and comfortable daily capacities, pro rata by floor area. That is a planning standard, not a design: a room a tenth the size of the standard venue is assumed to take a tenth of its visitors.
- `open-through-homes` follows doors, not management: it does not know about a lift that is programmed to skip floors, or a lobby door that is locked to visitors.
- The symbol check sees plan outlines only (plate less voids); it does not look at elevations, at site plans of several buildings together, or at furniture.
- Wall thickness is drawn, not modelled: areas and clear widths are on centre lines.
- One building per module. A plate may be several polygons and they are read as separate structures tied by bridges and gap cores, floor by floor, but structures with their own level counts are still not modelled (give a floor type its own plate), and there is no site plan yet.
- A section is a straight cut at one x or y; it shows what the cut crosses, not elevations beyond.
- The fire rules are a plausibility check assembled from two codes (Approved Document B and the IBC), not a compliance check under either. Stair widths for the number of people, fire doors, smoke control and firefighting shafts are not modelled. A stair lobby is a flag or a space, not a checked size.
- Escape travel inside homes ignores furniture; in corridors it runs on a 0.3 m grid and reads a few per cent long.
- Sightlines are cast in plan: sill heights, balcony fronts, furniture and trees are ignored, and a view down to a court from an upper floor is the plan projection with the number of levels noted.
- The sun study is solar noon (and whole hours at the equinox), flat roofs, no trees. Private terraces are reported by orientation only.
- Walls are not checked against the structural grid; free-standing columns are drawn in outline so that off-grid plans show.
- On the page: a floor plan on a phone still falls back to a numbered key when rooms are small; the zoom buttons zoom about the centre of the sheet (double-click or pinch zooms about a point).
- The cross-building check compares long-tail venue ids only: two buildings with different ids of the same family (two kinds of workshop) read as different.
