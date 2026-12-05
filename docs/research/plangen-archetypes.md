# How to author a home archetype

Post Scarcity Sim plans every home by fitting one of a library of designed layouts (archetypes) to the plot the zoning gives it.
An archetype is one data file. You do not touch the engine to add one.

- Library: `src/plangen/archetypes/*.js`, listed in `src/plangen/archetypes/index.js`
- Engine (do not edit; ask its owner): `src/plangen/archetypes/engine.js`
- Check and preview one archetype on its own: `node src/plangen/archetypes/preview.js <id | path/to/file.js>`

## The plot you are designing for

Every home is a slice of a band of constant depth `D` (11.7 to 15.3 m) that runs along the facade.
The window wall is on one long side, the building's corridor on the other. Private area is always 418.06 m², so a straight plot is about 36 to 40 m of window wall.

| Plot kind | What it is | Window wall |
|---|---|---|
| `single` | straight or gently curved | one side, 36 to 49 m |
| `gallery` | straight, entered from an open access gallery | both long sides (the gallery side gets windows) |
| `corner` | wraps one corner of the building | two sides; each arm 0 to 37 m |
| `end` | wraps the end of a wing | three sides; a short middle between two corners |

## The format

An archetype is a row of **bays** along the window wall. Each bay is a full-depth slice, and inside it **rows** stack from the window to the corridor.

```js
export default {
  id: 'long-table', name: 'The long table',
  idea: 'One sentence a resident would recognise.',
  households: ['couple', 'single', 'family3'],   // best suited first: single, couple (step-free), family3, family4, family6
  plots: ['single'],                             // single | gallery | corner | end
  bays: [ { id, w: [min, ideal, max], rows: [...] }, ... ],
  links: [ [roomA, roomB, kind, { w, optional, at }], ... ],
  entry: 'entry',                                // the room with the front door
  back: 'backhall',                              // the room with the second exit (optional)
};
```

**Bays.** `w` is the width along the window wall in metres. The solver shares the plot's length among the bays, as near the ideals as it can, never under a minimum, and up to a fifth over the maxima.
- `when: (hh) => …` includes the bay only for some households (a child's bay).
- `optional: true` lets the solver drop the bay when the plot is short. Optional bays go in reverse order of declaration; `optional: 2` (any number) goes before those with a smaller number (the prow drops its playroom before a child's room).
- `corner: true` marks the bay that takes the corner. A `corner` archetype has one, an `end` archetype two. It needs no `w`; it takes the corner and whatever its neighbours leave.
- `fits: (plot) => …` on the archetype can refuse a plot by its numbers (`plot.arms`, `plot.length`, `plot.depth`).

**Rows.** Each row is `{ id, type, name, till }`. `till` is where the row ends, in metres from the window, or `'D'` for the corridor. The last row of every bay must reach `'D'`.
- `type` is a toolkit room type: `living dining kitchen bedroom guest study studio workshop playroom nook wintergarden bath wc utility pantry storage dressing hall entry`.
- `cols: [{ id, type, name, share }]` splits a row into rooms side by side. In a corner bay a row of cols has exactly three: the arm before the corner, the corner itself, the arm after.
- Exactly one row in the archetype is `{ terrace: true }`, first in its bay. It is the loggia. Its depth is solved so the private area comes to 418.06 m².
- `optional: true` with `min` lets a row vanish when the loggia leaves it no depth.
- The same `id` at the same depths in adjacent bays makes one room. That is how a hall runs past several bays.
- `main: true` marks the main bedroom. `flex: true` marks a room that becomes a child's room when the household is short of bedrooms.
- `note: '…'` is the caption drawn in the room.

**Links.** `open` removes the wall. `opening` is a wide gap (default 2.4 m). `door`, `sliding`, `double` and `glazed` are doors; `glazed` is for the loggia.
A link to a room that a `when` left out is skipped. A link marked `optional` is skipped when the two rooms share no wall. Any other link that cannot be made rejects the fit, with the reason.

## What makes a home rather than an office

The engine scores every fit (0 to 100) and the harness reports the same measures:

| Measure | Aim |
|---|---|
| Open-plan share of the home | 26 to 50% (best 30 to 45%) |
| Corridor share (any long, unlit, unfurnished space that mainly gives access, whatever its name or width; see below) | under 6% full marks; over 12% is flagged |
| Longest run of corridor past closed doors | 9 m or less; over 12 m is flagged |
| Room sizes | bedroom 12 to 45 m², bathroom 4 to 16, WC 2 to 7, dressing room and stores (pantry too) up to 12 to 15 |
| Doors off the halls | 6 or fewer is free; over 12 is flagged |
| Longest view inside the main room | 16 m or more |
| A small room to retreat to | at least one nook or study |
| Light | main room lit from two sides, or glass onto the loggia |
| Privacy | at least two doors between the front door and the main bedroom |
| Kitchen, table, outdoors | kitchen open to the table; the loggia off the main room |

**The corridor test does not read names or widths.** A space (the pieces of one room id that are open to each other) is
circulation when it is long (length over width above 2.4, or under 1.6 m wide), has no window of its own, holds at
most one piece you would sit, eat, sleep or work at, and opens to three or more rooms (two if it holds nothing). If it
is open along its side to a living room (an `open` link, or an opening of 1.2 m or more), the open length times its
width counts as that room; the rest is corridor. A 2.35 m "Long gallery" with six doors is a corridor. To shorten a
run, break it with a room you would actually sit in (a playroom or a nook with a window), or open the hall along the
living room it runs behind.

So: put kitchen, table and sitting in one space joined by `open`. Put bedrooms behind a door. Give stores a door from a room, not from the hall. Make a hall wide enough to be a room, or leave it out.

## Worked example

The whole file is `docs/research/plangen-archetype-example.js`. Its bays and links:

```js
bays: [
  { id: 'sleep', w: [4.6, 5.2, 6.4], rows: [
    { id: 'bed1', type: 'bedroom', name: 'Bedroom', main: true, till: 7.5 },
    { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
  { id: 'kid', optional: true, when: (hh) => (hh.children || 0) >= 1, w: [3.1, 3.8, 4.8], rows: [
    { id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 },
    { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 },
    { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
  { id: 'room', w: [9.5, 12, 17], rows: [
    { till: 7.5, cols: [{ id: 'living', type: 'living', name: 'Sitting room', share: 1.1 }, { id: 'dining', type: 'dining', name: 'The long table', share: 1 }] },
    { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 0.8 }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.5 }] }] },
  { id: 'loggia', w: [3.3, 4.4, 8], rows: [
    { terrace: true, id: 'terrace', name: 'Loggia' },
    { id: 'snug', type: 'nook', name: 'Snug', till: 7.5, optional: true, min: 1.8 },
    { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
  { id: 'work', w: [4.2, 5.2, 8], rows: [
    { id: 'workroom', type: 'studio', name: 'Workroom', flex: true, till: 7.5 },
    { id: 'lobby', type: 'hall', name: 'Lobby', till: 9 },
    { till: 'D', cols: [{ id: 'store', type: 'storage', name: 'Store' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
],
links: [
  ['entry', 'living', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.8 }], ['living', 'dining', 'open'], ['kitchen', 'dining', 'open'],
  ['entry', 'dressing', 'door', { optional: true }], ['entry', 'wing', 'door'], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'dressing', 'door'],
  ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
  ['dining', 'terrace', 'glazed'], ['snug', 'terrace', 'glazed'], ['dining', 'snug', 'opening', { w: 1.5 }], ['kitchen', 'laundry', 'sliding'],
  ['laundry', 'lobby', 'sliding', { optional: true }], ['snug', 'lobby', 'door', { optional: true }], ['dining', 'workroom', 'double', { optional: true }],
  ['lobby', 'workroom', 'opening', { w: 1.5 }], ['lobby', 'store', 'sliding'], ['lobby', 'backhall', 'opening', { w: 1.2 }],
],
```

Running the preview on it prints one line per plot, household and direction:

```
$ node src/plangen/archetypes/preview.js docs/research/plangen-archetype-example.js
plot    kind    household  way  result
slab    single  couple     a>b  fits  livability  92  open 45%  corridor 3%  view 20 m  door-to-bed 1.5  validator clean (1 warnings)
slab    single  family3    a>b  fits  livability  96  open 39%  corridor 4%  view 18 m  door-to-bed 2.5  validator clean (1 warnings)
curve   single  couple     a>b  fits  livability  92  open 46%  corridor 2%  view 20 m  door-to-bed 1.5  validator 4 ERRORS (1 warnings)
curve   single  family3    b>a  no fit: wing and bath share no wall for a door
round   single  couple     a>b  no fit: plot of 49.1 m does not fit the bays
13 fits of 18 tries, 9 free of validator errors. Sheet: tests/out/archetype-long-table.html
```

Read it like this:
- **`no fit` with a reason** is normal on some plots. Widen a `max`, mark a bay `optional`, or mark a link `optional` if you want that plot.
- **`ERRORS`** lists the validator rule under the line. The engine never chooses a fit with errors while a clean one exists, so errors on a few plots are acceptable. Errors on every plot are not.
- **The sheet** (`tests/out/archetype-<id>.html`) shows every fit furnished. Open it and look: the numbers do not catch a room that is simply ugly.
- The command exits 1 when the form is wrong, nothing fits, or no fit is clean. A form error names the room or link at fault.

## Adding it to the library

1. Save the file as `src/plangen/archetypes/<id>.js`.
2. Add one import and one entry in `src/plangen/archetypes/index.js`.
3. Run `node src/plangen/archetypes/preview.js <id>` and then `node --test tests/plangen.test.mjs`. The tests lint every archetype and require each to fit at least one plot cleanly.

Useful preview flags: `--household family4`, `--plot slab|curve|round|corner|corner-wide|stub|stub-U|end|end-T|obtuse|obtuse-end|gallery|octagon|blob|terrace-deck`, `--out <dir>`.

## Limits to know

- A corner room (the middle col of a corner bay) touches only its two neighbours in the same row, so it is reached through them, not from the hall behind.
- Rooms are slices of the band: no diagonal walls, no room inside another, no free-standing island room. The "freestanding core" of the loft is a bay col with doors on two sides.
- Furniture comes from rules per room type (`src/plangen/furnish.js`). An archetype names rooms; it does not place pieces.
- **Stepped tiers.** On a tier with a roof garden only archetypes that declare `deck: { from: [room ids], name, note }`
  are tried. The engine adds the roof garden as an outdoor room in front of the window wall, glass doors to it from
  the rooms in `from` (the window of that wall moves aside), and an opening from the loggia. `fits` sees `plot.deck`
  (metres; 0 on an ordinary floor), so `fits: (p) => p.deck > 0` keeps a design to the tiers (the terrace home does).
- **Access galleries.** A `gallery` plot is tried first with the archetypes that list `gallery` (the through home);
  single-front ones only if none fits. Rooms that reach the gallery get windows on it: ordinary ones for rooms you
  live in, high ones for wet and service rooms, none within 0.6 m of the front or back door.
- **One archetype, two plot kinds.** A corner bay with `flat: { w: [min, ideal, max], rows }` becomes an ordinary bay
  on a plot with fewer corners, so an `end` archetype can also list `corner` (the bay window home does).
- **Side-by-side cols** whose wall finds no legal position reject the fit (`no legal wall between a and b`).
- The preview panel also has `gallery`, `octagon`, `blob` and `terrace-deck` (a stepped-tier corner with its deck).
