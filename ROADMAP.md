# Roadmap

The long-term goal (user, 2026-12-04): an AI future-city sim builder where you can play in a post-scarcity world and see that everyone fits in it, evolving over time to split the US population across different ways of living.

## 1. Playable version (now)

The priority before any new settlement types. "Playable" means: the site is live, works on real terrain and satellite imagery, and a visitor can drop pins, split the population, change the main dials (space per household, height, park coverage and mix, seed) and see the city, its stats, the recreation and the reference homes without hitting a broken path.

- [ ] GitHub Pages enabled and the site verified on real elevation tiles and base maps
- [ ] Polish pass: overview legibility, organic lanes, dynamic "about the size of", live park controls, no hard-coded city numbers
- [ ] Reference homes reviewed, revised and linked from the sim
- [ ] Underground Breckenridge opens from the map

### Added 2026-12-04 (user)

- [ ] **City-sim feel.** Controls should be city-sim quality, not web-form quality: a game HUD, tools, data layers, time-lapse growth, walking the city. Design in `docs/design/game-ux.md` with a mock in `design/`; implement after the polish pass.
- [ ] **Consolidate the pre-canned scenarios** (presets) into one tidy "Atlas", and make the UX nicer overall; day/night must be impossible to miss.
- [ ] **Materials deep dive**: what the build needs per family and up to everyone, and how far US production of steel, cement, copper, power etc. must expand (`src/data/materials.js`, `docs/research/materials.md`, then a page).
- [ ] **Robots**: how many are needed (from construction labour hours such as the Burj Khalifa's), their life cycle of power and repair, and how fast robots building robot factories could scale, using Tesla's projections (`src/data/robots.js`, `docs/research/robots.md`, then a page).
- [ ] Cache-busting so new builds show up without a hard refresh.

### More from the user, 2026-12-04 afternoon

- [ ] **Terrain and zoom**: no flash on zoom; the city sits on the real relief; buildings never clip (in the map pass).
- [ ] **Services and movement**: demand, capacity, venue hierarchy and traffic flows for 341.8M people (`src/data/services.js`, `src/services.js`), then engine and HUD integration.
- [ ] **Climate**: grow toward the nicest microclimates (`src/climate.js`), then blend into desirability and add a climate layer.
- [ ] **Protect / build-area drawing**: draw land the city must not touch, or the only land it may use; height scales to fit everyone. Engine mask + auto-height (after the map pass releases `src/growth.js`); tools in the game HUD.
- [ ] **Sell what everyone gets**: per-family first, honest per-person figure, shareable posts and postcard (`docs/design/copy-deck.md`, `src/copy.js`), then wire in.
- [ ] **The Build page**: materials and robots, interactive (`build.html`).

### Decisions, 2026-12-04 evening (user)

- **Name: Post Scarcity Sim.** Rename titles, HUD, copy and share text.
- **Shared space in two tiers:** residents' rooms they vote on, and open rooms other communities flow through (the city's local venues). See HOMES_SPEC.md.
- **Multiple building shapes**, not one tower form: crescent, trefoil and more; then generated variety.

### Side track (user, 2026-12-04): grand recreation — after the main improvements are deployed

- [ ] Underground mountain as a real-time **3D cutaway** you can rotate, showing the scale of the earth removed; far less text (in progress in `src/ski*`).
- [ ] **Attractions easy to find**: a wonders atlas, landmark icons at city scale, fly-to and tours (in the game UX design).
- [ ] **Supply follows demand**: at least 10× today's US skier visits worth of underground resorts (about 211 by the Breckenridge data); attraction counts driven by a demand multiplier per type, with land and power consequences shown. Engine change waits for the polish pass to release `src/growth.js`.
- [ ] **A designed showcase for every attraction type**, to the standard of the ski one, showing the grandeur of post-scarcity (14 types; shared template, then one agent per group of types).

## 2. A starter template of how people want to live (next)

User's direction: start from what people are likely to want, using existing housing as a proxy for preference, then shift it toward density, because much of today's suburb living is forced (people move there to raise a family, not because they prefer a non-walkable place).

- Use the ratio of existing homes in rural or low-density areas to homes inside city limits as the starting proxy for preferences (sources to pull: Census urban/rural housing counts, American Housing Survey neighbourhood type, stated-preference surveys).
- Assume people prefer more density than they live at now. People whose real preference is close to a full car suburb are assumed to go rural; most others choose something like pre-car Brooklyn over a car suburb.
- Settlement patterns to add, each a pluggable module with its own generator, stats and drawing:
  - **Garden city of towers** (exists).
  - **Pre-car city fabric**: Brooklyn-style rowhouse and mid-rise blocks, walkable, transit streets.
  - **Dense walkable suburb**: the Norwegian model, houses and low blocks at walkable density around a centre.
  - **Rural**: a small share of the population, for example homesteads at 5 acres per household dotting a state like Wyoming.
- **Rule: every pattern except rural is walkable.**
- The player starts from the template split and can re-split the population between patterns and places.

## 3. Later

- More patterns and places; materials and energy totals per pattern (ties to the "Atoms of the Max Life" doc); time and growth; multiplayer or AI-guided building.
