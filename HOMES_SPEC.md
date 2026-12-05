# Reference Homes — Design Brief

Part of the post-scarcity project (see README.md). The megacity sim houses 341.8M people at **4,500 sq ft (418.06 m²) of floor area per person**, in towers with **25,000 sq ft (2,322.6 m²) floor plates**. This track designs what that space is actually like to live in: three reference buildings, one per phase of life, drawn as real floor plans on a page of the site (`homes.html`).

The user's ask, paraphrased: really nice reference apartments for each phase of life — single, family, older — using the full space. Explore "evolution": a cluster of buildings where you start off in a family. Single towers have large in-building areas for restaurants and interactive live theatre like *Sleep No More*. Family buildings have parks for children. The older people's home has spas and gardens. Build each part separately, in phases, with a review to make sure each layout makes sense and is built around human principles. Not slapdash.

## Area rule (the number everything must hit)

**Updated by the user on 2026-12-04; this replaces the earlier per-person rule.** The budget is per household ("family"), whatever its size:

- **Private dwelling: 4,500 sq ft = 418.06 m² per household**, measured to the dwelling's outline (internal walls included). Every unit must hit this ± 1%. Private outdoor space (terraces, winter gardens open to the air) is on top of this and reported separately.
- **Shared space: 2,000 sq ft = 185.81 m² per household** of usable commons in the building (restaurants, theatre, children's parks, spa, gardens under cover, workshops, clinic, guest suites, daylit landings designed as rooms). Each building's total commons ÷ households must equal 185.81 m² ± 2%.
- Elevators, stairs, corridors, structure and plant are not counted in either budget; report their area on its own line. Where they go is a design decision made for livability (an earlier note requiring detached circulation towers came from a misunderstanding and is withdrawn; detached cores, galleries and bridges remain allowed where they make a better place to live).
- **The goal, in the user's words: "make the buildings nice to live in, with enough detail that people can imagine this world."** Plans should be furnished and inhabited: what's on the kitchen table, where the bikes and boots go, the bench by the door, the herb beds, the route a child takes to the park, who runs the restaurant on the 12th floor. Detail that lets a reader picture a day there counts for more than any single metric.

A single person living alone is a household and gets the same 4,500 + 2,000. Household sizes: single = 1; family = 4 (2 adults, 2 children) as the reference, with a variant note for 3 and 5–6; older = 2 (couple) with a single-occupant variant note.

Wherever this document says "the 418 m² rule" below, read it as these two per-household checks.

All geometry is in metres. Report areas in m² and sq ft (1 m² = 10.7639 sq ft). Floor-to-floor 3.6 m for dwellings (3.0 m clear), more for commons as designed.

## Direction change from the user (2026-12-04, after the first drafts) — overrides anything below that conflicts

1. **The singles tower and the theatre are two different things and had been conflated.** The user wants (a) a building for **young people** to live in, and (b) a **separate** space for live immersive performance. The theatre leaves the tower and becomes its own building, **the Playhouse** (id `playhouse`): a civic venue in the life cluster, open to the whole district. It is not housing and is outside the household budgets (like the sim's grand recreation); report its area on its own.
2. **The young people's tower gets "a blend of shared amenities that fit the groups that move into them."** Its 2,000 sq ft per household of commons is for the residents: a mix chosen by and for the cohorts who live there. Design it so each neighbourhood of floors has its own character and shared rooms that suit a group that would choose to live together (for example makers, musicians, cooks and hosts, climbers and athletes, gamers and coders, gardeners, night owls, the quiet floor), with a clear way for a group to reshape its commons when the people change (adaptable shells, a yearly re-fit). Everyday shared life (eating together, a bar, a gym, baths, a roof) belongs in the tower; the big public venue does not.
3. **Assume robots.** Cleaning, deliveries, dishwashing, maintenance, stage rigging, lifting and night care are done by robots. No staff quarters, staff dormitories, staff canteens or back-of-house sized for human crews; kitchens and workshops are sized for people doing them because they want to. Show where the robots live and move (docks, service ways, a goods lift) so the world is imaginable. People still care for each other and perform for each other by choice.

## Two kinds of shared space (user decision, 2026-12-04 evening) — binding

The programme audit (docs/homes/programme-audit.md) showed that 185.81 m² of shared rooms per household is 4–18× what a building's own residents would use. The user's decision: **"a shared space to the building and a private space just for residents to vote on, so people can flow between communities."** So every building's 185.81 m² per household is split into two declared tiers:

1. **Residents' rooms** (`access: 'residents'`): private to the people who live there, chosen and re-fitted by their vote (the club floors, landing rooms, the residents' kitchen and table, laundry, guest suites, quiet rooms). Sized by the programme maths for the residents themselves at the HIGH demand scenario with a comfort allowance (inside the validator's band), no bigger.
2. **Open rooms** (`access: 'open'`): the building's shared space that other communities flow through: baths and pools, restaurants and cafés, workshops, studios and halls, libraries, clinics, play halls, gardens under glass. These are the city's local venues (see docs/research/services-mobility.md: the city needs tens of thousands of local baths, libraries, clinics, playhouses and restaurants; this is where they live). Each declares the catchment it serves (people within a 5- or 15-minute walk, from the services model's hierarchy) and is sized by the programme maths for that catchment, so it is busy but comfortable. Open rooms sit where visitors reach them without passing front doors (podium, ground floor, a public club floor with its own lift lobby), with the public / residents / home zones drawn.

Rules: residents' + open = 185.81 m² per household ± 2% (strict reading, rooms only); the split is reported; every commons room declares `serves`, `use` and `access`; the validator's programme rules must pass (no room more than the band outside its required size without a stated `programmeWhy`); linked ratios (changing to pool, kitchen to seats, store to hall) must hold. Buildings near each other should offer different open rooms so there is a reason to visit the neighbours.

## Several shapes, not one (user decision, 2026-12-04 evening)

The pinwheel plan is rejected (four hooked arms in rotation read as a swastika; the validator's `plan-symbol` rule bans it). The user does not want a single replacement: **"I want multiple different shapes."** Build the young people's home in several of the massing study's forms (docs/homes/massing-study.md), each as its own reference building with the same budgets: at least the Sun Crescent (`crescent`), the Trefoil (`trefoil`) and one more with a different character (the Sun Fan, Six Petals or the Hill), so the city has variety and the map can draw different buildings. The same goes for families and older residents over time. The procedural plan generator (src/plangen) is the route to many more.

## Name (user decision, 2026-12-04 evening)

The project and game are called **Post Scarcity Sim**. Use it in titles, the HUD, postcards and share text ("Megacity" is retired and is also taken by a 2026 Steam game; "Everyone Fits" may be used as a tagline, not the name).

## Lead's accounting rulings after the numbers audit (docs/homes/audit-numbers.md) — binding for revisions

1. **Commons means rooms you go to, not through.** A space counts toward the 185.81 m² per household only if it has a named use, its own enclosure or clear edge, and is not the only route to anyone's front door. Lift landings, access galleries, cloisters used as the corridor, vestibules and lobbies are **circulation**, however nicely furnished. A room that opens off a landing counts; the landing does not. Each building must reach 185.81 m² ± 2% under this strict reading.
2. **No category overrides to pass a rule.** `cat:` and `outdoor: true` may not be used to move circulation or overhead into another line. Access galleries are circulation (roofed, open-air ones are reported as "open circulation"). The toolkit will warn on overrides and will accept a kitchen window onto an access gallery.
3. **A suite inside a home is part of that household** (a grandparent, a teenager, a family carer). It must not be described as a lodger's or a separate household's flat. Resident counts state their assumptions.
4. **Lift counts are passenger lifts**; goods and robot lifts are listed separately.
5. **Seat counts, child counts and distances quoted in rationales must match what is drawn**; every external citation must have been opened and checked, or be removed.
6. Each building's page shows its **enclosed gross floor area per household** (private + commons + circulation + overhead) beside the two budgets, since the city sim needs the honest total.

## The three buildings

1. **Single — "the Stage tower".** For people living alone, any age. Private lofts with real workshop/studio space. The building is the social life: several floors of restaurants and kitchens residents can run, and a multi-floor immersive theatre (promenade performance through many rooms, in the manner of *Sleep No More*), plus rehearsal rooms, a workshop floor, baths, roof garden.
2. **Family — "the Courtyard cluster".** Homes for 4 with their own outdoor room. Children's parks inside the building (sky parks every few floors, visible from kitchens), nursery and school rooms, a ground-level court where kids can roam without crossing a street, shared tool and toy libraries, guest suites for grandparents.
3. **Older — "the Garden house".** Step-free single-level homes for couples. Spas and bathing, gardens at every level (winter gardens, growing beds at standing height), clinic and care suite, dining room and café, guest rooms for family, workshop, and a deliberately porous ground floor so the place is not a retirement island.
4. **Evolution — the life cluster.** A site plan showing these buildings grouped so a life can move through them within a 5-minute walk: born in the Courtyard cluster, a loft in the Stage tower at 20, back to a family home, then the Garden house next door to the grandchildren. This comes last, after the three buildings pass review.

## Human principles (the review checks these, one by one)

- **Daylight and air:** every habitable room has a window; main living spaces get light from two sides (Alexander, *A Pattern Language* #159); no habitable room deeper than 2.5× its window-wall height from daylight unless double-aspect; cross-ventilation in every dwelling.
- **Intimacy gradient** (#127): entry → social rooms → private rooms; bedrooms never open off the kitchen or straight off the front door.
- **A real threshold** (#112, #130): each front door has an entrance room or porch, somewhere to put down bags, and a transition from the shared corridor (no hotel corridors: max 8 doors per shared landing, daylit landings).
- **Outdoor room** (#163): every dwelling has a private outdoor space deep enough to use (min 2.4 m; families min 3 m and big enough for a table and play).
- **Prospect and refuge:** a long view from the main room and at least one small enclosed nook (window seat, alcove bed, study).
- **Rooms that work:** furnished to scale; doors swing clear; beds reachable from both sides in main bedrooms; kitchen work triangle 4–7.9 m; storage ≥ 8% of private area; a place for coats, bikes, laundry.
- **Children:** play visible from kitchen or living room; a route from home to play that crosses no vehicle route; rooms of their own from about age 8; places to be loud and places to hide.
- **Older residents (universal design):** step-free throughout; 1.5 m wheelchair turning circles in kitchen, bath and bedroom; 0.9 m clear doors; bathroom reachable from bed without crossing the living room; grab-rail-ready walls; space for a carer or guest to stay; daily destinations (dining, garden, bath) within ~60 m of every door with seats along the way.
- **Commons that get used:** shared spaces sit on natural routes (by the lifts, on the way home), are sized to their groups (Dunbar-ish: landings of ≤8 homes, neighbourhood floors of ≤50 homes, building ≤ a few hundred), and each has a clear host or purpose.
- **Privacy and sound:** bedrooms don't share walls with lifts or venues; venues stacked away from sleeping floors with buffer floors.
- **Safety and code sanity (not a code review, but plausible):** two means of escape per floor, max ~45 m travel to a stair, lift count matched to population, structure on a regular grid a real engineer wouldn't laugh at, wet rooms stacked.
- **Biophilia / solarpunk:** planted terraces, sky gardens, food growing, rainwater and PV shown where they'd be; natural materials noted.

## Phases

- **Phase H1 — plan toolkit.** A data schema for buildings/floors/rooms, an SVG renderer with an architectural-drawing look, a validator (areas, the 418 m² rule, overlaps, windows, door connectivity, wheelchair circles, travel distance), the `homes.html` shell, and a small sample plan. Documented in `src/homes/SCHEMA.md`.
- **Phase H2 — three design agents in parallel**, one per building, each delivering a data module, a rationale, validator-clean plans and screenshots they have looked at.
- **Phase H3 — independent review.** A critic who did not design them walks each plan against the principles above (as a resident: carrying groceries, a toddler at 6 am, a walker at night), scores each item and lists required changes. A separate numbers check recomputes every area.
- **Phase H4 — revisions** by fresh agents per building, then re-review.
- **Phase H5 — the life cluster** site plan, the narrative of one life moving through it, integration with the sim (a "see inside" link from towers), final lead audit, push.

## Files

`homes.html`, `src/homes/plan.js` (renderer), `src/homes/validate.js`, `src/homes/SCHEMA.md`, `src/homes/homes.css`, `src/homes/app.js`, `src/homes/buildings/{single,family,elder,cluster}.js`, `docs/homes/*.md` (rationales and reviews), `tests/homes.test.mjs`. Plain ES modules, no build step, relative paths (the site is served from a sub-path on GitHub Pages). Do not touch `index.html` or `src/*.js` of the sim; another team is editing those.

## The 2,000 sq ft is kept: supply-led abundance (user ruling, 2026-12-04 21:57)

The user was shown the audit (docs/homes/audit-open-rooms.md: demand-sized venues fill about 40 m² of the 185.81 m² per household) and ruled: "yeah keep it there should be random things like bowling alleys or chem labs or manufacturing centers".

Rulings that follow:
1. The shared budget stays 185.81 m² per household. It is SUPPLY, not demand: the site says plainly that the city builds several times more shared space than today's habits would fill.
2. Three kinds of shared room, each declared:
   - `residents`: sized by the programme maths for the people who live there (unchanged).
   - `open`, basis `demand`: whole standard venues from the block's list in the services model (school, nursery, café, clinic...). Catchment comes from the model, never from the architect.
   - `open`, basis `abundance`: the long tail (bowling alley, chemistry lab, fab shop, pottery, observatory, recording studio, racing sims, glass-blowing, test kitchen, machine shop...). Sized from real-world space standards for a stated CAPACITY (lanes, benches, machines, seats). No catchment and no utilisation claim is made for them; the plan shows what it holds.
3. Abundance venues are drawn from a shared catalogue (src/data/venues-abundance.js) so buildings differ: each building takes a varied, seeded assortment; neighbours should not repeat. No invented head counts anywhere.
4. District-scale venues (planetarium, concert hall, large bath house, climbing centre) may sit in home buildings only as abundance venues at a size the building can honestly hold, or else in their own civic buildings.
5. Safety: labs and manufacturing need their own rules (separation from homes, extraction, goods access, hazardous stores, noise, robots doing the dangerous work).

### Lead ruling on filling the long tail (after the catalogue, 2026-12-04)
The whole catalogue at one-of-each fills about 16,760 m²; the young people's buildings have about 19,000–20,000 m² to fill. Ruling: (1) no empty shells and no padding residents' rooms beyond their band; (2) large venues are welcome ("manufacturing centers"): an architect may draw a venue above the catalogue's typical size up to its max, and may propose a higher max for making/manufacturing, film stage, ice and hall sports where a real precedent of that size exists (state it in the rationale; the toolkit owner will raise the catalogue, not the architect); (3) a second venue of the same kind is allowed only in a different neighbourhood/segment of the building and at most twice; (4) if area still remains, report the shortfall honestly in the rationale rather than inventing uses.
