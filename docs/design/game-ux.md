# The game layer: from a web panel to a city builder

Design for the play layer of the sim, with a working mock. Written 2026-12-04.

- **Mock:** [`design/hud-mock.html`](../../design/hud-mock.html) (with `hud-mock.css`, `hud-mock.js`, `icons.svg`, `backdrops/`). Serve the repo and open it: `python3 -m http.server 8151`, then `http://localhost:8151/design/hud-mock.html`. It needs http, not `file://`, because it reads pixels from its images.
- **Screenshots:** `tests/out/hud-*.png` (31 states; regenerate with `node tests/hud-shots.mjs`). The ones used below are copied to `docs/design/img/`.
- **Words:** the interface wording follows [`copy-deck.md`](copy-deck.md) and `src/copy.js`. The working name here is **Everyone Fits**. Where the mock's lines differ from the deck, the deck wins.
- **Scope:** nothing in `index.html`, `src/` or the existing tests was edited. New files only.

![The HUD by day](img/hud-desktop-day.jpg)

## 1. What is wrong today, in one paragraph

The app is a map with a form beside it. The left panel holds the pitch, the stats table, the presets, the pins, the dials and the day and night switch, so the first screen is mostly numbers, the map is a third of the window, and the things a player would want to *do* (found a city, pour people into it, walk it) are rows in a list. The day and night switch is a small radio group in the panel header, which is why it was not found. Nothing moves while the city grows except a progress bar.

The fix is not a restyle of the panel. It is to remove the panel: the map fills the window, the actions become tools in a dock, the population becomes an object you handle, the stats shrink to chips that sit on the things they describe, and every number keeps its source one click away.

## 2. What the best builders do (pattern research)

Each pattern below was read from the linked source on 2026-12-04 and is followed by what we take from it.

| Source | What it does | What we take |
|---|---|---|
| SimCity (2013): [interview with lead designer Stone Librande](https://bldgblog.com/2013/05/sim-city-an-interview-with-stone-librande/) | He says he has to see the simulation "live and moving" to understand a city; earlier versions computed "a bunch of snapshots". Player feedback was that SimCity 4 "was already too complicated for a lot of people". The clock "pulls you forward". | Growth is shown as growth, never as a bar. A build clock on screen. Fewer controls visible at once. |
| SimCity (2013): [beta walkthrough of menus and HUD](https://simcityversity.blogspot.com/2013/01) | The HUD is icons along the screen borders. Thirty data maps live in one pop-up menu in a corner, grouped in rows; several have hotkeys and you can cycle them. Speed runs from pause to "cheetah". | Layers in one rail on the right edge with a hotkey each and a cycle key (L). Speed control beside the clock. |
| Cities: Skylines II: [info views guide](https://gameplay.tips/guides/cities-skylines-ii-info-views-guide.html) | One Info button opens the views; each view pairs map colouring with a side panel of figures; the matching view opens by itself when you open a related build menu. Colour pairs differ by subject. | The legend always carries one number. Picking Found turns on "Where land is good" by itself; dragging the Parks dial turns on "Walk to a park". |
| Cities: Skylines II: [progression dev diary](https://colossalorder.fi/news/development-diary-10-game-progression/) | Twenty milestones from Tiny Village to Megapolis, earned by points for growth and for actions rather than by population alone; a summary appears when one is reached. | A short Goals tray with a stamp when one lands. Goals are about what the player did (protected a forest, served 10× the skiing), not only headcount. |
| Cities: Skylines: [controls](https://skylines.paradoxwikis.com/Controls) | W A S D move, Q and E rotate, Z and X zoom, Space pauses, 1 2 3 set speed, Esc leaves a tool, one key toggles info views. | The same camera keys. Because the map cannot rotate, Q and E cycle cities. Digits pick tools, as the dock is the main thing; speed moves to comma and period. |
| Cities: Skylines II: [photo mode](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/cinematic-camera-photo-mode) | A button in the corner of the main UI; tabs for camera, lens, colour, weather and time of day; the UI hides during playback. | Postcard is a dock tool, hides the HUD, and has a time of day control. We keep it to a frame, a size and "golden hour", because the output is a share image, not a film. |
| Townscaper: [how it works](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making) and [its designer on "radically casual"](https://www.pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint) | "More of a toy than a game"; the player does very little and the system fills in the rest; blocks appear first and their detail fills in after. Its designer avoided a score because players then "play to the score". | One click founds a whole city. The front of construction arrives first and the detail follows. Goals are optional and there is no score. |
| Mini Motorways: [interview](https://gamedeveloper.com/audio/-i-mini-motorways-i-and-the-delicate-art-of-marrying-complexity-and-minimalism), [press kit](https://dinopoloclub.com/press/mini-motorways/) | Mechanics should be "transparent to the player"; the look borrows from tourist maps; the games "rely very heavily on color", so a colour-blind mode shipped from the start. Night mode, a photo mode that exports images and GIFs, and a soundtrack that changes as the city grows. | A colour-blind palette is a first-release setting, not a later one. Night is a mode of the whole interface. Sound follows the size of the city. |
| Dorfromantik: [design interview](https://www.gamedeveloper.com/disciplines/sparking-joy-through-tile-placement-in-idyllic-village-builder-i-dorfromantik-i-), [art interview](https://80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design) | The most frequent action should feel as good as possible, with small animations and sounds that do not break the calm; quests give a goal beyond placing; palettes are checked in greyscale. | The pin drop, the grip drag and Regrow get the most polish. Every data ramp must also read in grey. |
| Islanders: [design summary](https://en.wikipedia.org/wiki/Islanders_(video_game)) | The score a building would earn is previewed before you place it; one gauge at the bottom; the team cut features by asking whether the game was still fun without them; photo mode hides the interface. | The Found cursor shows the site's score before you click. The Bounds and Protect tools show "height needed" before you let go. |
| Anno 1800: visual feedback devblog (read through the [Anno Union archive page](https://anno-union.com/author/bb_volty/page/12) that carries it) | "Actually seeing what is going on makes everything easier and faster to grasp." | State lives on the map: a glowing construction front, hatched protected land, dimmed land outside the bounds. |
| Fly-to: [d3-interpolate zoom](https://d3js.org/d3-interpolate/zoom) (van Wijk and Nuij, "Smooth and efficient zooming and panning") | A flight between two views rises, travels and descends on one curve; the method also gives a recommended duration from the length of the path. | All camera moves (city cards, Wonders, tours, Atlas) use this curve with its own duration, capped at 2.5 s. Leaflet's `flyTo` already implements it. |
| [Game accessibility guidelines, basic tier](https://gameaccessibilityguidelines.com/basic/) | Speed adjustment, large well-spaced touch targets, no information by colour alone, text at the player's pace, settings remembered, start without wading through menus. | Section 9 maps each to a control. |

Not opened, so not relied on: a primary source for SimCity's bottom toolbar layout, Anno's HUD layout, and Google Earth's own fly-to documentation.

## 3. The core loop

**Scout → Found → Shape → Walk → Share.** Each is a tool in the dock; the loop is the dock read left to right.

| Step | The player | The map answers | Tool |
|---|---|---|---|
| Scout | Flies the bare relief map, clicks land to ask "why here" | A card: comfortable days, sunny days, a score out of 100 | Scout (1) |
| Found | Clicks a site | A pin drops; the city grows outward in time-lapse while the year counter runs | Found (2) |
| Shape | Pours people between cities; fences the city in or protects land; turns dials | The cities swell and shrink live; "height needed" updates as the line is drawn | the pool, Protect (3), Bounds (4), Shape (5) |
| Walk | Drops to the street, clicks buildings, visits a wonder or a home | A card per building; Open House; the mountain | Walk (6), Wonders (R) |
| Share | Frames a postcard | An image with two or three true numbers and the link, and a line of text under 280 characters | Postcard (7) |

Two rules keep it a toy before it is a spreadsheet:

1. **The middle of the screen belongs to the map.** No panel may cover the centre during play. Everything docks to an edge and can be hidden with H.
2. **One line of words at a time.** Explanations come from the guide (Wren), one sentence, at the moment they are useful. Anything longer lives behind a number or in "What everyone gets".

### The first 60 seconds

No text wall, no form. The only words on arrival are the offer.

| Time | What is on screen | What the player does |
|---|---|---|
| 0 s | The title card over a finished city, already moving through a slow day: "A 4,500 sq ft home for every household." Three figures. Two buttons: **Drop a pin**, **Pick a place**. | Reads eleven words. Presses Drop a pin. |
| 3 s | The city dissolves to open land. The Found tool is already selected. Good land glows green and yellow; two rings pulse on the best sites. The pool at the top is one hatched bar: 341.8M waiting. Wren: "Open land, and 341.8 million people waiting. Click a good site to found a city." | Moves the pointer. A ghost pin follows it, with the site's score. |
| 8 s | Click. The pin drops with a bounce. The first segment of the pool fills in the pin's colour. The year counter starts. | Watches. |
| 8 to 25 s | The city grows out from the pin along its real growth order, a gold line at its edge, landmarks popping in as their ground is reached. Builders and materials tick. | May press 2× or 4×, or scrub. |
| 25 s | Built. The city card slides in: people, "about the size of", three chips. The hatched remainder of the pool is still there. Wren: "Alder Bay is built. 153.8 million people are still waiting: found a second city." | Clicks the second ring, or drags the brass grip to pour everyone into the first city. |
| 40 s | Second city grows; the two meet. A stamp: "Goal reached: Grown together". | |
| 50 s | Wren: "Scroll in, or press 6 to walk its streets." | Scrolls. District, then street. Clicks a building. |
| 60 s | A building card: 13 floors, 41 households, a market hall on the ground floor. **Open House**. | |

![Open land with the Found tool](img/hud-desktop-found.jpg)
![Growing: the build clock at year 14](img/hud-desktop-growing.jpg)

Returning players skip the title card (their last city loads from the link or from local storage) and get one line: "Welcome back."

## 4. The HUD

![Annotated desktop wireframe](img/wire-desktop.svg)

| # | Part | Where | Job |
|---|---|---|---|
| 1 | Name plate | top left | Name, Atlas, Wonders, save, settings. The things that are not play. |
| 2 | People pool | top centre | Everyone, as one bar you divide. |
| 3 | What every household gets | under the pool | The offer, always on screen; opens the explainer. |
| 4 | Build clock | top right | Year, speed, scrub, builders, materials. |
| 5 | Sun dial | top right corner | Time of day. The largest single control on screen. |
| 6 | City cards | left edge | One per pin. |
| 7 | Layer rail | right edge | Nine views of the same city. |
| 8 | Legend | beside the rail | What the colours mean, and one number. |
| 9 | Wren | above the tray | One line from the guide. |
| 10 | Tray | above the dock | The current tool's controls, and nothing else. |
| 11 | Dock | bottom centre | Seven tools with hotkeys. |
| 12 | Minimap and zoom ladder | bottom left | Where you are; Region, District, Street. |
| 13 | Goals | bottom right | Next goal and a count; opens upward. |

### 4.1 The people pool

341.8 million people are a single bar. Each city owns a segment in its pin's colour, labelled with its name and its people. Between segments sit brass grips. The last part of the bar is hatched: people who are **still waiting**.

- Drag a grip: the city to its left grows, its right-hand neighbour (or the waiting remainder) shrinks. The map follows *while you drag*, because shrinking a city is only a threshold on the growth order the engine already computed. Growing a city past what was last grown shows the pending state and regrows on release.
- Founding a city takes people from the waiting remainder first; if nobody is waiting it takes its share from the others, in proportion.
- Arrow keys on a focused grip move it by 1% (Shift: 5%).
- The right-hand label reads "Everyone has a home" or "12.4M still waiting" in the warning colour. That remainder is the game's only failure state, and it is never hidden.

![Pouring people out of both cities: the remainder shows](img/hud-desktop-split.jpg)

### 4.2 City cards

One per pin: number badge in the pin's colour, name, people and share, "about the size of …" (per pin, from the same 68 reference areas the app uses), and three chips: homes near a park, average height, land. The selected card is open; the others collapse to a name and a number. Two buttons: fly to, walk.

**Every chip is a button.** It opens a small card: the value, how it is worked out in a sentence, where the figure comes from, and a link to About the numbers. A chip shows a small up or down arrow when the last regrow changed it. Rounded figures say "about" or "roughly", never "est.".

### 4.3 The dock and its trays

Seven tools, large, with a picture, a word and a key. The selected tool rises and turns green; its controls appear in the tray above. Tools are modes: the pointer changes with them (section 7).

| Key | Tool | Tray |
|---|---|---|
| 1 | Scout | Fly-to search, a chip per city, Surprise me |
| 2 | Found | How many are waiting; ways of living (Garden towers now; Pre-car blocks, Walkable suburb, Homesteads shown locked) |
| 3 | Protect | Freehand, corners, snap, eraser, undo, redo; protected km² and what it costs; Grow taller or Grow around |
| 4 | Bounds | The same drawing tools; build area km² and **height needed**; Clear all |
| 5 | Shape | Four dials and Regrow |
| 6 | Walk | Places to visit: a home, the Playhouse, the mountain, the city beach, the waterfront; All wonders |
| 7 | Postcard | Frame size, golden hour, save image, copy text, copy link |

### 4.4 Data layers

A vertical rail on the right. One layer at a time; picking the active one again turns it off. When a layer is on, the city under it is washed pale so the colour reads, landmarks stay, and the legend opens beside the rail with the ramp or bands, a one-sentence explanation and one headline number (itself a source chip).

| Shift + | Layer | Legend | Opens by itself when |
|---|---|---|---|
| 0 | Map | none | |
| 1 | Homes per block | few to many | |
| 2 | Height | 4 floors to the tallest | the Height dial moves |
| 3 | Walk to a park | four bands: park, under 200 m, 200 to 400 m (a 5-minute walk), further; share of homes in each | the Parks dial moves |
| 4 | Sun at street level | shaded to open sky | |
| 5 | Grand recreation | distance to the nearest wonder | "Show on the map" in Wonders |
| 6 | Water | distance to sea, lake or river | |
| 7 | Climate | harsh to comfortable, with a month scrubber | "Climate" on a Why here card |
| 8 | Where land is good | poor to best, over all land | the Found tool is picked |

![Walk to a park](img/hud-desktop-layer-parks.jpg)

Colour: each layer has its own sequential ramp, light to dark, checked in grey. Settings has one switch, **Colour-blind palette**, that replaces every ramp with a single blue-to-yellow ramp (cividis-like) and the park bands with four steps of it. Bands also carry a text label and a percentage, so nothing is told by colour alone. Layers read from the region view; picking one at street level flies back up and says so.

### 4.5 Sun dial and build clock

The sun dial is a brass instrument in the top right corner, 104 px across: day sky in its upper half, night in its lower half, and a sun that rides the rim once round in 24 hours. Drag the sun to scrub; click the dial to send the sun there; the pill under it shows the time and flips day to night (key **N**). As the sun sets the map warms, then cools to blue, windows light, and the whole HUD changes to its night colours. It is the same garden city, with the lights on. The dial cannot be missed, which was the complaint.

![The HUD at night](img/hud-desktop-night.jpg)

The build clock sits beside it: play or pause, **Year 14 of 30**, speed 1× 2× 4×, a scrub bar through the whole build, and two meters, builders at work and materials placed. Regrowing starts the clock again. Scrubbing backwards un-builds the city along the same order.

### 4.6 Wren, the guide

One line, in a dark pill above the tray, with a small bird. Warm, short, never two sentences when one will do. It speaks when a tool is picked, when something is short ("12.4M people are waiting"), when a drawing has a consequence ("The city fits by growing taller: 34 floors on average."), and when something is finished. It can be dismissed, and switched off in Settings. Wren replaces every explanatory paragraph in the current panel; `src/copy.js` holds the lines.

### 4.7 Goals

A small tray, bottom right: a brass seal, the next goal in one line, and a count. It opens upward into a list with progress bars. Reaching one drops a stamp in the middle of the screen for three seconds. There is no score and nothing is locked behind a goal.

Launch set: First light (found a city) · Salt air (a city that reaches the sea) · Room for ten million · Everyone home (nobody waiting) · Grown together (two cities meet) · A park at every door (80% of homes within 200 m) · Left alone (protect 500 km²) · Fenced in (fit everyone inside a build area) · The mountain inside (visit an underground ski resort) · Ten times the snow (serve 10× today's skier visits) · Golden hour (a postcard at sunset) · Grand tour (one of every wonder).

### 4.8 Building and place cards

A click on a building at district or street zoom rings it and opens its card beside it: a small drawing in its own material and height, type, three big numbers (floors, households, people), ground floor, what it is built of, neighbourhood, nearest park; **Open House** and **Walk here**. A wonder's card has the same anatomy: hero strip, name, three numbers (hectares, how many here, how many in the US now), **Walk in** (or **Open the mountain**) and **Showcase**.

![A building's card at street level](img/hud-desktop-walk-card.jpg)

### 4.9 Minimap, settings, keys

The minimap shows the whole region and a rectangle for the view; beside it a three-step zoom ladder (Region, District, Street) for players without a wheel. Settings holds sound, less motion, colour-blind palette, Wren, edge pan, About the numbers, Open House and "Replay the first minute". `?` shows the key map.

### 4.10 Phone

![Phone wireframe](img/wire-phone.svg)

| Day | Night | Shape tray | Postcard |
|---|---|---|---|
| ![](img/hud-phone-day.jpg) | ![](img/hud-phone-night.jpg) | ![](img/hud-phone-shape.jpg) | ![](img/hud-phone-postcard.jpg) |

- The dock spans the bottom edge, seven tools of at least 44 px, above the home indicator.
- The pool spans the top with percentages only; grips are 22 px wide with a 40 px touch height.
- City cards become chips (badge and people); tap one to open it.
- Layers, Wonders and Goals are three round buttons in the right-hand thumb column; each opens a sheet above the dock. Legends, building cards and source cards are sheets too.
- The tray scrolls sideways. The clock is a pill (play and year). The minimap is gone.
- Atlas, Wonders and "What everyone gets" are full-height sheets.
- Postcard starts on the tall size.

Gestures: one finger pans; pinch zooms about the pinch point; double-tap flies one step closer, two-finger tap one step out; long-press on land is "why here"; long-press on a city is "fly to"; in Protect and Bounds one finger draws and two fingers pan.

## 5. Atlas: the presets, consolidated

The thirteen presets in `src/presets.js` and their three group headings become one screen, **Atlas** (key A, or "Pick a place" on the title card). It is a grid of illustrated cards, each a *place* and a *way of sharing people out*.

![Atlas](img/hud-desktop-atlas.jpg)

**Card anatomy:** a top-down drawing of the terrain in the map's own colours with the cities and pins on it (generated from the pins and a terrain type, so new cards cost nothing to illustrate) · an optional tag ("Start here", "Tight fit", "Blank map") · the title · one line · a miniature of the pool showing the split · count of cities and the percentages.

**Tools:** a search field (matches scenario names first; Enter on anything else flies there and starts with open land), filters (All, One city, Shared out, Beyond the US, My cities) and **Surprise me**.

**Launch set (12):**

| # | Card | Split | From |
|---|---|---|---|
| 1 | Everyone on the California coast | one city | `san-francisco` |
| 2 | Two cities, one bay | 55 / 45, close enough to merge | `bay-spillover` |
| 3 | Coast, Rockies, Baja | 40 / 35 / 25 | `coast-rockies-baja` |
| 4 | Four corners | four cities in proportion to today's census regions | new; shares to be read from the Census at build time (the mock's 17 / 21 / 38 / 24 are approximate) |
| 5 | Under the Front Range | one city | `front-range` |
| 6 | Puget Sound | one city | `puget-sound` |
| 7 | A ring around Lake Tahoe | one city | `tahoe` |
| 8 | Kona, on the volcano | one city | `kona` |
| 9 | Jackson Hole | one city; "Tight fit", it needs the height dial | `jackson-hole` |
| 10 | Rio de Janeiro | one city | `rio` |
| 11 | Cape Town | one city | `cape-town` |
| 12 | Open land | nobody housed yet | new: the blank start |

Baja, the Amalfi coast and Queenstown stay as "More places" chips under the grid and in search.

**Custom saves** live in the same screen under **My cities**: three slots (more later), each a card with the same anatomy, a thumbnail from the last postcard, and the date. Saving (the bookmark on the name plate, Ctrl S) writes the link state to local storage; a save is exactly a shareable link, so "copy link" and "save" are the same data.

## 6. Wonders: finding and sizing grand recreation

The fourteen kinds of grand recreation get three ways in, so they are found without knowing where to look.

1. **Landmarks on the map.** At region zoom each kind shows its own glyph in a brass-rimmed badge in one of four family colours (land, water, show, peak); the largest of each kind in each city first, thinning as today. They appear as the growing city reaches them.
2. **Wonders** (key R, on the name plate, in the Walk tray, in the phone thumb column): a two-pane atlas. Left, the fourteen kinds with a count and a small supply bar. Right, the **showcase** for the selected kind.
3. **Tours.** "Fly to the nearest", "Tour all N" of one kind, and **Grand tour** (one of each): the camera flies stop to stop, Wren names each, Esc ends it.

![Wonders: the showcase for the underground ski resort](img/hud-desktop-wonders.jpg)

### 6.1 The showcase template

One template for all fourteen: **hero** (a wide picture with the name and one line), **What it is** (the catalogue blurb and three figures: hectares each, how many here, how many in the US today), **Find one** (named instances as fly-to chips), **Enough for everyone?** (the meter, below), and actions (fly, tour, show on the map, and for skiing "Open the mountain").

Hero concept for each kind: what the hero picture shows, and the one interaction that sells it.

| Kind | Hero picture | The moment |
|---|---|---|
| Open-range safari park | Dawn tram across open grassland, giraffes level with the window | Ride the tram line across the footprint, drawn to scale against a district |
| Theme park resort | The lift hill at dusk with the whole city lit below | Night toggle: the park is the brightest thing on the map |
| Botanical garden under glass | A rainforest canopy walk in mist, snow outside the glass | Month scrubber: outside changes, inside does not |
| Aquarium and marine lagoon | A glass tunnel under the lagoon, rays overhead | Cut-away from the promenade down to the tunnel |
| Surf lagoon and city beach | A clean wave every ten seconds at the end of a tram line | "How far is yours": distance from the selected home |
| Rewilded reserve | Bison on a ridge with towers behind | Footprint laid over the city: larger than a whole district |
| Grand stadium and festival grounds | A hundred thousand people in a bowl cut into a hillside | Fill the bowl: seats against the people within a 20-minute ride |
| Observatory and dark-sky park | The city dims at ten and the Milky Way comes out | Sun dial to midnight: lights fall away around the park |
| Climbing and canyon park | A gorge of climbing walls and white water | Elevation profile of the gorge under the pointer |
| Underground ski resort | A hillside door, a cold breath, a whole mountain inside, open in July | **Open the mountain** (the existing explorer) |
| Hot-spring baths | Steam off terraced pools at first light | Winter month on the scrubber: steam against snow |
| Quarry amphitheater | A stage at the bottom of a stone bowl, lanterns up the walls | Tonight's programme: one generated line, a new one each night |
| Sculpture park | Works the size of buildings in meadows you can walk all day | Walk mode with a person drawn for scale |
| Greenway loop | A 40 km ring of trees with no road to cross | Trace the loop: the camera follows it once round |

The mock draws every hero from the kind's glyph and a two-colour sky; real pictures replace them later without changing the layout.

### 6.2 Enough for everyone? Supply against demand

Each kind with a visitor figure gets a meter:

- **Demand** = US visits a year today × a multiplier the player sets (1× to 20×).
- **This city** = venues × what one venue serves a year.
- A verdict in words: "Covered, with room for 14M more visits a year", or "Short by 208. It takes 211 to give everyone a turn."
- One button when short: **Add 208 and regrow**. The extra venues take land, so the city grows a little, and the player sees it.

**Skiing starts at 10×**, as asked: US skier visits are 61.5 million a year (`breckenridge.js`), one underground mountain at Breckenridge's real daily crowding serves 2.92 million a year, so 10× is 615 million visits and **211 mountains**. The catalogue places 3. The showcase opens on exactly that gap, and "Ten times the snow" is a goal.

Where the research has no yearly visits for a kind (hot springs, climbing, sculpture, greenways, and others), the meter is replaced by one honest sentence saying so. In the mock, "what one venue serves" is the first reference venue's present-day visits (San Diego Zoo Safari Park, one Magic Kingdom gate, Kew, Georgia Aquarium, and so on). That is a placeholder for a per-kind capacity figure that the attractions research should supply.

![A landmark's card on the map](img/hud-desktop-landmark.jpg)

## 7. Drawing on the map: Protect and Bounds

Two tools that let the player tell the city where it may go. Both use the same drawing kit.

| | Protect (3) | Bounds (4) |
|---|---|---|
| Means | "Never build here" | "Build only here" |
| Looks like | Green hatching inside a dotted line, a tag with its km² | Everything outside dimmed; a brass dashed fence |
| The city's answer | Grow taller (default) or Grow around, the player chooses | Always grows taller |
| Readout | Protected km²; height needed, or "spreads N km² elsewhere" | Build area km²; **height needed** |
| Too much | Not possible: the city always has somewhere else to go | Warning state: "Too small, even at 150 floors. 41M people have no room." Those people move to the pool's waiting remainder |

![Protect: two forests the city must leave alone](img/hud-desktop-protect.jpg)
![Bounds: the only land the city may use, and the height that takes](img/hud-desktop-bounds.jpg)

**Drawing kit** (the tray): Freehand (drag a loop; it closes on release) · Corners (click each corner; click the first again, double-click or Enter to close; this is also the keyboard path, with the arrow keys moving a crosshair) · Brush (paint with a round tip whose size follows the wheel; in the design, not in the mock) · Snap to coast and ridges (a drawn edge within 300 m of a shoreline, river or ridge line follows it; in the mock this only smooths the stroke) · Eraser (click a shape or its tag; Shift-click also erases) · Undo and Redo (Ctrl Z, Ctrl Y; the stack holds shape adds, removals and edits) · Clear all (undoable).

**Editing:** select a shape to show its corners; drag a corner, drag an edge midpoint to add one, Delete removes the selected corner or shape. A shape's tag shows its area and is the handle for selecting it.

**Live readout.** While the line is being drawn the tray already shows the consequence. For Bounds: average floors and tallest building needed to fit everyone, from `floor area needed ÷ buildable land inside the line`, with the skyline setting giving the tallest. For Protect: the land the city gives up, and either the new average height or the area it must find elsewhere. The numbers are cheap (a count of cells inside a polygon), so they update on every pointer move; the city itself regrows on release.

**What the engine needs:** two masks alongside `water`: `forbid` (cells the flood fill may not enter, and that parks and wonders may not claim) and `allow` (if present, the only cells it may enter). When the allowed land cannot hold the floor area at the maximum height, the engine reports the unmet share and the pool shows it as people still waiting. "Height needed" before regrow is `demandM2 ÷ (allowed buildable m² × plate-to-land ratio)`; after regrow it is `stats.total.meanFloors`.

**Saving and sharing.** Shapes are part of the city's link, simplified to at most 24 points each and packed as base-36 pairs (`&shapes=p…​.b…`), about 100 characters a shape. They are saved with the city in My cities, drawn on postcards (the hatching is part of the picture), and listed in the screen-reader summary ("Two protected areas, 1,148 square kilometres").

## 8. Climate, and "why here"

The climate model (sun, temperature, rain, wind and humidity by place and season) is being built separately. The design gives it three places to show.

1. **Climate layer** (Shift 7): comfort, harsh to comfortable, over all land, with a **month scrubber** in the legend (January to December, arrow keys step a month, the letters J F M A … under the track). Dragging it shows the comfortable band move with the seasons. Later sub-views in the same legend: sun, rain, wind.
2. **Why here** card: click open land with Scout, or long-press on a phone. Three numbers (comfortable days a year, sunny days, a score out of 100 for a city) and one sentence in words ("On the water, with a sea breeze most afternoons."). Two buttons: **Found a city**, **Climate**.
3. **The Found cursor** carries the site's score as it moves, so good land is felt before it is clicked.

![Climate layer with the month scrubber](img/hud-desktop-layer-climate.jpg)

The mock's climate numbers are a stand-in worked out from distance to water, and say so in the legend. The model should supply, per cell: comfortable days per year, comfort by month (12 values), sunny days, and a sea-breeze flag; the growth engine's desirability then takes comfort as one more weight.

## 9. Selling what everyone gets, and sharing it

The pitch starts from one household's home, not from the size of the city.

**Title card.** Over a living city: the kicker "For every household in America", the headline "A 4,500 sq ft home for every household.", one line of support, three figures, and two buttons, **Drop a pin** and **Pick a place**, plus "What everyone gets". Headline and support come from `pitch(facts)` in `src/copy.js`.

![Title card](img/hud-desktop-title.jpg)

**The chip.** "Every household gets 4,500 sq ft of home and 2,000 shared" sits under the pool for the whole session, in brass so it reads as the offer rather than a stat. One click opens the explainer.

**What everyone gets.** One screen, four cards, each a picture, one big number, one line and a per-person figure: the home (4,500 sq ft; about 1,800 per person) · shared with the building (2,000 sq ft more) · a park within a walk (about 78% of homes within 200 m) · wonders (175 places in 14 kinds). Buttons: **Share this**, How we know, Open House. The copy deck's `whatEveryoneGets()` has six cards; the layout takes six as two rows of three without change.

![What everyone gets](img/hud-desktop-gets.jpg)

**Share (the Postcard tool).** The HUD hides. A paper-edged frame with crop marks sits over the map; drag the map under it. The frame holds the name, a headline, **two or three big numbers** and the link.

- Sizes: **Wide 1200 × 675** (X and link previews) and **Tall 1080 × 1350** (feeds; default on phones).
- Numbers: home per household; about N% of homes within 200 m of a park; land, with "about the size of". They are the player's own city's numbers, read at the moment of capture, and rounded ones say "about".
- **Golden hour** sets the sun for the best light. Shapes, pins and the night look are part of the picture; landmarks and tags are not.
- **Save image** renders the frame to a PNG at exactly the chosen size (the mock does this with a canvas).
- **Copy text**: a line under 280 characters with the link counted in, a visible counter, and "Another line" to cycle variants from `shareText()`.
- **Copy link**: the city's state, including split, time of day and shapes.

![Postcard and share text](img/hud-desktop-postcard.jpg)

**Labels speak to a player.** No label repeats the wording of a specification. Examples of the change: "Gross floor area" → gone from the HUD (it lives in About the numbers); "Scenario" → "Every household gets"; "Grow it again" → "Regrow"; "Grand recreation" legend → "Wonders"; "est." → "about"; "Reference homes" → "Open House"; preset groups → Atlas filters "One city", "Shared out", "Beyond the US". The reference city behind the park mix is not named in the interface; it is credited in About the numbers.

## 10. Feel

**Motion.** Every movement answers something the player did.

| Event | Motion |
|---|---|
| Found | Pin drops from above with one bounce (700 ms). City grows along `order` from the pin; a gold line marks the front; landmarks pop in as they are reached. Whole build about 9 s at 1×. |
| Fly to | van Wijk curve; duration from distance, capped at 2.5 s; ease out at the end. |
| Zoom between scales | Scale and cross-fade, 300 ms out and 420 ms in, toward the pointer. |
| Tool picked | The token rises 9 px with a small overshoot; the tray content swaps without sliding. |
| Grip dragged | No easing: the segment and the city follow the finger exactly. |
| Regrow | Clock returns to year 0 and the city grows again; chips flip to their new values at the end, with arrows. |
| Goal reached | A stamp scales down onto the screen, holds 3 s, lifts away. |
| Sun | N sweeps the sun round the dial in 1.3 s; the map and HUD cross-fade with it. |
| Building appears (street zoom) | Rises from its footprint with a 120 ms ease, staggered by distance from the pointer. For the engineer: only for buildings entering the view after a regrow, never on pan. |

**Less motion** (the setting, and the system preference): flights become cuts, growth appears in four steps, the stamp fades instead of scaling.

**Loading as play.** Elevation tiles arrive ring by ring from the pin, so the land itself is the progress display: sea first, then shaded relief, then the "good land" glow, then the city. The progress card and its phase list go. If tiles stall for 4 s Wren says so and offers the offline land.

**Sliders and Regrow.** Three kinds of control, told apart on sight:

- **Live** (the pool's grips when shrinking, the sun, the month, layer choice, Parks as a layer preview): the map follows the drag. The dial is tagged "live".
- **Pending** (home size, height, skyline, Parks beyond the preview, wonder counts, drawings): the number turns brass, a "waiting to regrow" tag appears under the dial, and the **Regrow** button wakes and pulses. Enter regrows. Several pending changes regrow once.
- **Regrowing**: the build clock runs; dials stay usable and queue the next regrow.

**Cursor and hover.**

| Tool | Pointer | Hover |
|---|---|---|
| Scout | open hand, closed while dragging | pins and landmarks lift; land shows nothing until clicked |
| Found | a ghost pin in the next city's colour with the site's score ("Site 72", "Water", "Already city") | good-site rings pulse |
| Protect, Bounds | crosshair; with the eraser, a "no" sign over shapes | shape under the pointer brightens |
| Shape | arrow | |
| Walk | pointing hand | building outline (the app's existing hover), landmark names |
| Postcard | move | |

**Sound** (off by default; one switch, then three sliders for effects, music and ambience). Wood and brass, to match the HUD: a soft wooden click for tools, a ratchet tick for grips at each 1%, a low thump for a pin, a rising chord built from the city's growth as it is built, one bell for a goal. Ambience by zoom: wind at region, leaves and voices at street, crickets at night. Nothing is told by sound alone. On phones, a light tap for pin drop and goal, where the device allows it.

**Empty and error states** direct, they do not apologise.

| State | What the player sees |
|---|---|
| No city | The pool is all hatched: "No city yet". Wren: "Open land, and 341.8 million people waiting." Found is selected. |
| Tool needs a city | Wren: "Dials need a city. Press 2 and found one." |
| Pin on water | Cursor says "Water"; a click gets "That is water. Cities need land, though they love a shore." |
| People left over | Hatched remainder in the pool, warning colour, a count; never a dialog. |
| Bounds too small | The readout turns to its warning state with the number of people without room. |
| Elevation will not load | Wren: "The land is not arriving. Play on made-up land instead?" with one button. |
| Search finds nothing in Atlas | "Nothing matches. Press Enter to fly there and start with open land." |
| No visitor figure for a wonder | One sentence in place of the meter. |

## 11. Visual language

- **Materials.** Paper for panels (`#f6f0de`, with a lighter top and a 3 px darker lower edge so each panel has thickness), leaf green for the selected state and primary buttons (`#2f6f4f`), warm timber for the dock (`#8a5a34`, with a faint grain), brass for instruments and anything you grab (`#b98a2e`: grips, slider thumbs, the sun dial rim, key caps, goal seals, the offer chip). Ink `#1d2b23`. The city colours for pins and pool segments are `#c8642f`, `#1f8a8a`, `#6a5aa8`, `#b08a1f`.
- **Depth.** Three levels only: panels (thick edge and a soft shadow), tokens in the dock (thicker edge, lift when selected), instruments (brass, round, drop shadow). No glass or blur over the map.
- **Type.** Fraunces for names, headlines, Wren's voice and every numeral; Inter Tight for labels. Numerals are Fraunces 700 with tabular lining figures so counts do not jiggle as they change. Sizes: 26 px for a card's main number, 15 to 19 for chips and readouts, 12 to 13 for labels. Sentence case everywhere.
- **Night.** The same layout in deep pine (`#18241f`) with paper-coloured ink and brighter brass; Wren's pill inverts. The switch is driven by the sun, not by a separate theme control.
- **Icons.** One set, drawn for this: 24 px grid, 1.75 px round strokes, shapes filled with a 20% tint of the stroke so they keep weight at small sizes. 72 symbols in [`design/icons.svg`](../../design/icons.svg): 7 tools, 9 layers, 14 wonder glyphs (ids match `ATTRACTIONS[].glyph`), drawing tools, and utilities. Use: `<svg><use href="icons.svg#i-scout"/></svg>`.

## 12. Input

### Keyboard

| Area | Action | Key |
|---|---|---|
| Tools | Scout, Found, Protect, Bounds, Shape, Walk, Postcard | 1 to 7 |
| | Act with the tool (found at the best site, close a shape, regrow, save the postcard) | Enter |
| | Back out: close a dialog, a card, a tour, a tool, a layer | Esc |
| | Undo, redo a drawing | Ctrl Z, Ctrl Y |
| Camera | Move | W A S D or arrows |
| | Zoom in, out | + − or Z X; scroll zooms to the pointer |
| | Fly one step closer | double-click |
| | Previous, next city | Q, E |
| | Fly to the selected city | F |
| | Region view | Home |
| Time | Day or night | N |
| | Nudge the sun half an hour | [ ] |
| | Pause or resume the build | Space |
| | Build speed down, up | , . |
| Panels | Atlas | A (Shift A while the map has focus, where A moves left) |
| | Wonders | R |
| | Goals | G |
| | Cycle data layers | L |
| | A layer directly | Shift 0 to 8 |
| | Hide the HUD | H |
| | Keys | ? |
| | Save | Ctrl S |

Q and E rotate the camera in most builders. This map cannot rotate, so they cycle cities; if the renderer ever gains a bearing, rotation takes Q and E back and city cycling moves to Tab within the city cards.

### Gamepad, for later

The layout already maps: left stick pans, right stick zooms and (later) rotates, bumpers cycle tools along the dock, triggers cycle cities, A acts, B backs out, X opens the tray, Y opens layers, D-pad up and down move the sun, Start opens Atlas. The dock is a single row and every tray is a single row for this reason.

### Accessibility

- **Focus order** follows the screen: skip link → map → name plate → pool (total, then each grip) → offer chip → clock → sun dial → city cards → layer rail → minimap ladder → goals → Wren's dismiss → tray → dock. Dialogs trap focus and return it.
- **The map is one focus stop** with a spoken summary that is kept current (`aria-describedby`): "Two cities: Alder Bay, 188.0M people; Heron Reach, 153.8M people. Everyone is housed. 78 percent of homes are within 200 metres of a park. Average height 30 floors. View: region. Tool: scout." Building and wonder cards announce themselves the same way.
- **Everything the pointer can do has a key:** Enter founds at the best open site, grips take arrows, the sun dial is a slider, Corners draws with the keyboard, layers and tools are radio groups.
- Targets are at least 24 px on desktop and 44 px on the phone dock (checked in `tests/hud-shots.mjs`). Text on paper is at least 4.5:1.
- No information by colour alone (bands have labels and percentages; pending has a tag; warnings have words). Speed can be changed and the build paused. Settings are remembered. Less motion honours the system preference.

## 13. Hooks for what comes next

| Coming | Where it plugs in |
|---|---|
| **Settlement patterns** (pre-car blocks, walkable suburb, homesteads) | The Found tray is already a radio group of ways of living, three shown locked. A city card gains a pattern badge. The pool gains a second view, "by way of living", that groups segments by pattern instead of by city; the Atlas gains cards that are a starting template of patterns. A pattern module supplies its own dials for the Shape tray and its own building-card fields. |
| **Build-out: years, robots, materials** | The build clock. Today its year count, builders and materials are stand-ins; the model supplies `years`, a fleet curve and tonnes by material per year. The scrub bar becomes the timeline; the two meters open source cards with the formulas; a "Materials" layer can show what each district is built of. |
| **Climate model** | Section 8. |
| **Wonder capacity figures** | Section 6.2. |
| **AI-guided building** | Wren's pill grows an input: type "keep the redwoods, put more people by the lake" and the guide proposes Protect shapes and a pool split as a ghost preview with Accept and Undo. The preview uses the same pending state as a dial. |
| **Multiplayer** | Each player owns pins of one colour; the pool shows who housed whom; shapes carry an author. |

## 14. Component inventory

States every component must have. "Night" applies to all.

| Component | States |
|---|---|
| Dock tool | rest · hover (lifts 3 px) · pressed · selected (green, raised, brass ring) · focus · locked (later tools) |
| Tray | one layout per tool · empty (tool needs a city) · scrolling (phone) |
| Pool | no city · one city with remainder · full · over-subscribed cannot occur (clamped) · grip rest, hover, dragging, focus |
| City card | open · collapsed · just founded (slides in) · growing (people count runs up) · phone chip · phone open |
| Stat chip | rest · hover (brass ring) · trend up, down, none · source card open |
| Source card | value · rounded ("roughly" tag) · stand-in figure |
| Build clock | idle at year 0 · building · paused · done ("Replay") · scrubbing |
| Sun dial | day · golden hour · dusk · night · dragging · focus |
| Layer button | off · on · focus · unavailable at this zoom |
| Legend | ramp · bands with shares · with month scrubber · with stand-in note · colour-blind palette |
| Dial | rest · dragging · live · pending · disabled (no city) |
| Regrow button | disabled · ready (pulsing) · regrowing |
| Drawing | none · drawing (live outline) · committed · selected (corners) · erase hover · warning (bounds too small) |
| Readout | no shape · normal · warning |
| Wren | hidden · speaking (timed) · speaking (stays until dismissed) · off in settings |
| Goals tray | closed (next goal) · open · goal just reached (stamp) · all done |
| Building card / wonder card / why-here card | open beside the thing · as a sheet (phone) · none nearby |
| Landmark badge | rest · hover (name shows) · selected (halo) · dimmed (another kind in focus) · not yet built (absent) |
| Atlas card | rest · hover (lifts, brass ring) · tag · saved · empty slot |
| Wonders row | rest · selected · supply short (bar in warning colour) · no figure |
| Supply meter | covered · short · no figure · multiplier dragging |
| Postcard frame | wide · tall · night · with shapes · open land |
| Share text | within 280 · over (counter in warning colour; cannot occur with deck variants) · copied |
| Title card | first visit · skipped for returning players |
| Dialog | open · focus trapped · closed by Esc, by the close button, by a click outside (not the title card) |

## 15. Implementation plan

Ordered for the biggest change in feel first. Each slice is shippable alone and leaves the old path working until slice 3 removes the panel.

| # | Slice | What is built | Acceptance |
|---|---|---|---|
| 1 | **Full-screen map, dock and tool modes** | Map fills the window. Dock with Scout, Found, Shape, Walk and keys; `data-mode` on the root; tray above the dock; existing dials moved into the Shape tray unchanged; Wren's pill fed by existing `announce()` strings. The old panel is hidden behind a setting. | No panel covers the map centre at 1440 × 900 or 390 × 844. Keys 1 to 4 switch tools and the pointer changes. Every old control is still reachable. `tests/ui.spec.mjs` passes with selectors updated. |
| 2 | **Sun dial and night HUD** | The dial (drag, click, N, slider role), HUD colours driven by `data-theme`, `setTheme` called from the dial; time of day in the link. | A first-time user finds night within 10 s in a hallway test. N toggles. Dial is reachable by Tab and operable by arrows. Link `t=` round-trips. |
| 3 | **People pool and city cards** | Pool bar with grips bound to pin shares; waiting remainder; live shrink by thresholding `order` (no regrow), regrow on release when growing; city cards with per-pin "about the size of"; the stats table removed from the first screen. | Dragging a grip changes the map within one frame when shrinking. Shares always sum to 100% with the remainder. Grips work by keyboard. The sum of people on cards equals the engine's people. |
| 4 | **Growth as time-lapse, and the build clock** | Draw the city by `order` ≤ t with a front line; year counter, speed, pause, scrub; landmarks appear as reached; the progress card removed; terrain reveal as loading. | No progress bar appears in a normal run. A US-scale city animates at 30 fps or better on a mid laptop. Scrub to 0 shows bare land. Less motion shows four steps. |
| 5 | **Stat chips with sources; "What everyone gets"; title card** | Chip component with source cards fed from the data modules; offer chip; explainer; title card; all strings from `src/copy.js`. | Every number on the HUD opens a card naming its formula and source. No string in the HUD matches the copy deck's banned list. The title card shows once. |
| 6 | **Data layers and legends** | Rail, nine layers rendered from the engine's arrays (`floors`, `towers`, `greenFrac` and park distance, `desir`, distance fields), legends, auto-open rules, colour-blind palette. The engine exports walk-to-park distance per cell. | The share of homes in the "under 200 m" band equals `greenAccess200m` to the percent. Each ramp passes a greyscale check. Shift 0 to 8 work. |
| 7 | **Atlas and saves** | Atlas dialog from `presets.js` plus split metadata; generated card art; search, filters, Surprise me; My cities in local storage; the preset list removed. | All thirteen current presets are reachable. A saved city reloads identically. Search with no match offers fly-to. |
| 8 | **Wonders: landmarks, atlas, showcase, tours, supply meter** | Glyph badges by kind; two-pane Wonders; showcase template; fly-to and tours; supply against demand with the multiplier and "Add and regrow"; skiing defaults to 10×. | Every kind is reachable in two clicks from the map. With the default catalogue the ski meter reads short and names the number of mountains needed; after "Add and regrow" it reads covered and city land has grown. |
| 9 | **Protect and Bounds** | `forbid` and `allow` masks in the engine; drawing kit with undo, redo, erase, snap; live height-needed readout; unmet people to the pool; shapes in the link. | Growth never enters a protected cell. Inside bounds, `meanFloors` after regrow is within 1 floor of the readout before it. A bounds too small shows people waiting. Undo restores the previous city exactly. |
| 10 | **Postcard and share** | Frame, two sizes, canvas export with numbers and link, share text with counter, copy link including shapes. | Exported PNGs are exactly 1200 × 675 and 1080 × 1350. Every share variant is at most 280 characters with the link counted as 23. Numbers on the image equal the HUD's. |
| 11 | **Walk mode and cards** | Building card restyle, place cards, the Walk tray's places, Open House and the mountain from cards; phone sheets. | From region view, two actions reach a building card and one more reaches Open House. |
| 12 | **Goals, sound, climate hook, patterns hook** | Goals tray and stamp; sound set behind its switch; Climate layer and Why here on the model's output; locked pattern chips become real as modules land. | Goals never block an action. Sound is silent until switched on. |

The first four slices are the change the feedback asks for: after them the app is a map you play on, with a sun you can find and people you can pour.

## 16. What the mock is, and is not

- **Real:** the three map frames, the growth order, the height, density, park, water and recreation fields, the 175 wonders and their positions, building records (floors, households, ground floor, materials) and the reference areas were captured from the app on its offline terrain by `tests/hud-backdrops.mjs` (new file; it drives the app read-only). Totals shown are the engine's for that city: 16,180 km², 30 floors on average, about 78% of homes within 200 m of a park.
- **Replayed, not computed:** growth, regrow, and the pool's effect on the map replay the recorded city; dials do not change its shape. Founding works at the two recorded sites.
- **Stand-ins, labelled in the mock:** climate, sun at street level, the build clock's 30 years, builders and materials, what one venue serves a year for kinds other than skiing, the Four corners shares, the share link's address, and night (graded from the day frames, since the app's night look is being reworked).
- **Calibrated:** the Walk to a park bands are placed so the "under 200 m" share equals the engine's total, because pocket parks are smaller than a cell and the captured field cannot resolve them.
- **Not in the mock:** the brush, corner editing, real snapping, gamepad, sound, the six-card explainer.

## 17. Open questions

1. **Name.** The mock says "Everyone Fits", from the copy deck. Confirm before it goes on postcards.
2. **Demand multipliers.** Skiing starts at 10×. What should the other thirteen start at: 1× (today's habits), or a higher figure on the argument that people would go more if it were near and free?
3. **What one venue serves.** Is a reference venue's present-day visits acceptable as capacity until the research has a figure per kind?
4. **Protect: taller or around?** The mock defaults to growing taller, because it keeps the city's footprint where the player put it. Should "around" be the default instead?
5. **Years.** How long does the build take? The clock needs one number to stop being a stand-in.
6. **Goals.** Wanted at all? They are optional and unscored here, but a pure toy would have none.
7. **The first city.** Should the title card sit over a finished example city (as designed), or over open land so the first act is always the player's?
8. **Sound.** Is a small commissioned set in scope, or should the first release be silent?
