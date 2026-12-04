# Roadmap

The long-term goal (user, 2026-12-04): an AI future-city sim builder where you can play in a post-scarcity world and see that everyone fits in it, evolving over time to split the US population across different ways of living.

## 1. Playable version (now)

The priority before any new settlement types. "Playable" means: the site is live, works on real terrain and satellite imagery, and a visitor can drop pins, split the population, change the main dials (space per household, height, park coverage and mix, seed) and see the city, its stats, the recreation and the reference homes without hitting a broken path.

- [ ] GitHub Pages enabled and the site verified on real elevation tiles and base maps
- [ ] Polish pass: overview legibility, organic lanes, dynamic "about the size of", live park controls, no hard-coded city numbers
- [ ] Reference homes reviewed, revised and linked from the sim
- [ ] Underground Breckenridge opens from the map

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
