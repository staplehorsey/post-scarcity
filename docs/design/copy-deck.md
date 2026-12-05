# Copy deck

Everything the player reads, rewritten so the offer lands in one glance and can be posted as it stands.
The strings live in `src/copy.js`; this document was generated from that module and the data modules on
2026-12-04, so every figure below is the one the code prints. `node tests/copy.test.mjs` recomputes them.

The problem this fixes: the interface repeated the specification back ("25,000 sq ft plates", "6,500 sq ft
per household (4,500 private + 2,000 shared)", "est.", "you asked for 14%"). The rewrite says what a
household gets, then what that means for one person, then what it costs in land.

## The numbers the copy stands on

| Figure | Value | How it is made | Source key |
|---|---|---|---|
| People | 341.8 million | Census Bureau estimate, July 1, 2025 | `presets.US.population` |
| Households | 137.1 million | Census Bureau, Table HH-1, 2026 | `presets.US.households` |
| People per household | 2.49 | 341.8 million ÷ 137.1 million = 2.4931 | computed |
| Private home per household | 4,500 sq ft (418 m²) | the offer | `presets.SCENARIOS[hh].privateSqft` |
| Shared rooms per household | 2,000 sq ft (186 m²) | the offer | `presets.SCENARIOS[hh].sharedSqft` |
| Private home per person | about 1,800 sq ft (170 m²) | 4,500 ÷ 2.4931 = 1805.0 | computed |
| Home and shared rooms per person | about 2,600 sq ft (240 m²) | 6,500 ÷ 2.4931 = 2607.2 | computed |
| Family of three, each | 1,500 sq ft (139 m²) | 4,500 ÷ 3 | computed |
| Family of four, each | 1,125 sq ft (105 m²) | 4,500 ÷ 4 | computed |
| Living alone | 4,500 sq ft | 4,500 ÷ 1 | computed |
| Average US home today | 1,845 sq ft | all occupied homes, 2024, preliminary | `today.home.avgSqftPerHome` |
| Average per person today | 782 sq ft | same table, per household member | `today.home.avgSqftPerPerson` |
| Median new single-family house | 2,142 sq ft | completed in 2025 | `today.newHouse.medianSqft` |
| Home against the average home | about 2.4 times | 4,500 ÷ 1,845 = 2.44 | computed |
| Per person against today's per person | about 2.3 times | 1805 ÷ 782 = 2.31 | computed |
| Home against a new house | about twice | 4,500 ÷ 2,142 = 2.10 | computed |
| Built floor per household | about 7,870 sq ft | 6,500 × 1.21 = 7,865 | `config.people.circulationAllowance` |
| Towers, default city | about 1.4 million | floor space ÷ (30 floors × 25,000 sq ft) = 1,437,707 | `growth.estimateDemand()` |
| Homes per tower | about 95 | households ÷ towers = 95.4 | computed |
| City land, default city | about 6,250 sq mi (16,200 km²) | 16,180 km² = 6,247 sq mi | `growth.estimateDemand().totalLandKm2` |
| "About the size of" | a little larger than Connecticut | 6,247 ÷ 5,543 sq mi = 1.13 | `compare.compareArea()`, `regions.js` |
| Lower 48 states and DC | 3,120,426 sq mi | 3,796,742 less Alaska (665,384) and Hawaii (10,932); total area, water included | `regions.US_TOTAL_SQMI`, `areaOf()` |
| City as a share of the lower 48 | 0.2% | 6,247 ÷ 3,120,426 = 0.200% | computed |
| City as a share of all 50 states | 0.2% | 6,247 ÷ 3,796,742 = 0.165% | computed |
| Parks | 14% of the city, 2,265 km² | Madrid's share with one forest park | `config.parks.share` |
| Madrid: people within a 200 m walk of green | 84% | 84.12% within 200 m of at least 0.1 ha | `madrid.access.within200mOf0_1ha` |
| This city: homes within a 200 m walk | varies by city | the city's own estimate | `stats.total.greenAccess200mWalk` |
| Wonders | 175 places of 14 kinds on 558 km² | sum of `simCount`, and of `simCount × footprintHa` | `attractions.ATTRACTIONS` |
| The mountain | 2,908 skiable acres, 3,398 ft vertical, 187 trails | Breckenridge's published figures | `breckenridge.BRECK.stats` |
| Mountains in the city | 3; about 21 would match US skier visits | `simCount`; `perMegacityCount` | `attractions`, `breckenridge` |
| Chores per household per day | about 4.4 hours | central estimate | `robots.HEADLINES.upkeep.central.hoursPerHouseholdDay` |
| Robots for upkeep | about 70 million, one per 1.96 homes | central estimate | `robots.HEADLINES.fleet.central` |
| Work to build it | about 5.8 trillion hours, 18.4 years of all US paid work | central estimate | `robots.HEADLINES.build.central` |
| Robots to build it in 20 years | about 91 million | central estimate | `robots.HEADLINES.fleet.central.build20` |

Today's yardsticks are in a new data module, `src/data/today.js`, with their sources:

- US Energy Information Administration: Residential Energy Consumption Survey 2024, Table HC10.9, Average square footage of U.S. homes (preliminary, March 2026). https://www.eia.gov/consumption/residential/data/2024/hc/pdf/HC10.9_2024.pdf
- US Census Bureau: Characteristics of New Housing, highlights for 2025. https://www.census.gov/construction/chars/highlights.html
- For reference, the final 2020 survey gives 1,818 sq ft per home and 741 per person. https://www.eia.gov/consumption/residential/data/2020/hc/pdf/HC%2010.9.pdf

## 1. The pitch ladder

**Five words**

> Every household: 4,500 square feet.

**One sentence**

> Every household in America gets a 4,500 sq ft home, which is about 1,800 sq ft per person and 2.4 times the average home today, and the whole country fits in one garden city on land a little larger than Connecticut.

**One post** (267 characters with a 23-character link)

> What if every household in America had a 4,500 sq ft home? That is about 1,800 sq ft per person, 2.4 times today's average home. Parks nearby, robots for the chores, and it all fits on land a little larger than Connecticut. Drop a pin and see. {link}

**A thread of three** (226, 218, 259 characters)

> 1/ Start with the home. Every household in America gets 4,500 sq ft. That is about 1,800 sq ft per person and 2.4 times the average American home today (1,845 sq ft). Live alone and all 4,500 are yours. {link}
>
> 2/ Downstairs, each building has another 2,000 sq ft per household of shared rooms. Parks cover 14% of the city. There are 175 wonders of 14 kinds, from surf lagoons to a ski mountain underground. Robots do the chores.
>
> 3/ What it costs in land: about 6,250 sq mi (16,200 km²), a little larger than Connecticut. That is 0.2% of the lower 48 for all 341.8 million people. Drop a pin anywhere on Earth and watch the city grow toward the water and the views. {link}

**One hundred words** (102)

> Start with the home. Every household in America gets 4,500 sq ft of its own, which is about 1,800 sq ft per person and 2.4 times the average home today. Downstairs, each building adds 2,000 sq ft per household of shared rooms: kitchens, workshops, baths, places for children to play. Parks cover 14% of the city, robots do the chores, and there are 175 wonders to visit, from surf lagoons to a ski mountain underground. All 341.8 million people fit on land a little larger than Connecticut, 0.2% of the lower 48. Drop a pin anywhere on Earth and watch it grow.

**About** (162 words)

> Megacity is a city you grow to see whether everyone fits. The offer is the same for every household in the United States, all 137.1 million of them: 4,500 sq ft (418 m²) of private home, plus 2,000 sq ft (186 m²) of shared rooms in the same building. With 2.49 people in the average household, that is about 1,800 sq ft of private home per person, or about 2,600 with the shared rooms. The average American home today is 1,845 sq ft, 782 per person. Housed this way, in towers that average 30 floors among parks, the whole country needs about 6,250 sq mi (16,200 km²): a little larger than Connecticut, or 0.2% of the lower 48 states. Drop a pin on any coast or valley on Earth and the city grows there on the real terrain. Every number on the screen comes from a named source or from arithmetic you can check, and the ones that are estimates say "about".

### The headline, in three voices

| Voice | Headline | For | Against |
|---|---|---|---|
| Plain | A 4,500 sq ft home for every household. | States the offer with its number. Readable in a link preview. Every word is checkable. | Does not say where, or that it is a game. The subhead does that. |
| Playful | Everyone fits. Pick the view. | Short, and it is the thesis of the whole project. Invites the first click. | Carries no number, so on its own it reads as a slogan. |
| Grand | A whole country, well housed, on 0.2% of its land. | The land claim is the surprise. | "Its land" is the lower 48 and needs a footnote; "well housed" is a judgment, where 4,500 sq ft is a fact. |

**Recommendation: the plain headline, with the playful line as the call to action.**

> **A 4,500 sq ft home for every household.**
> That is about 1,800 sq ft per person. All 341.8 million people fit in one garden city, on land a little larger than Connecticut.
> [ Drop a pin ]   Everyone fits. Pick the view.

The user asked to start with per-family square footage, and the plain line does exactly that. The grand
line is best used as a post, where there is room for the footnote.

A note on "family": the offer is per household, and a person living alone is a household and gets the
same home. The copy says "household" wherever a number sits beside it, and uses "family" only in the
worked examples ("a family of three").

## 2. How to state it per person: three honest framings

| Framing | Line | True because | Risk |
|---|---|---|---|
| A. Per household | A 4,500 sq ft home for every household | It is the rule itself, exact. | "Household" is a census word; some readers hear "per person". |
| B. Average per person | About 1,800 sq ft per person | 4,500 ÷ 2.49 people per household = 1805. | It is an average. Nobody gets exactly this: a family of four has 1,125 each and a person alone has 4,500. |
| C. Worked examples | 1,500 each for a family of three, 1,125 for four, all 4,500 if you live alone | Exact divisions. | Longer. Works as a second line, not a headline. |

**Recommendation: A, then B, then C, in that order and in one breath.**

> Every household gets 4,500 sq ft of its own. That is about 1,800 sq ft per person: 1,500 each for a family of three, all 4,500 if you live alone.

Shared rooms are stated separately ("plus 2,000 sq ft of shared rooms downstairs") and never folded into the
headline number. With them the figure is about 2,600 sq ft per person (6,500 ÷ 2.49 = 2607); the
About paragraph says so once.

**Against today.** Three true comparisons, strongest first:

1. The home is **about 2.4 times** the average American home (4,500 against 1,845 sq ft; EIA RECS 2024, all occupied homes).
2. Per person it is **about 2.3 times** today's 782 sq ft per person (same table).
3. It is **about twice** the median new single-family house (2,142 sq ft, completed in 2025; Census Bureau).

Use the first in headlines and posts ("2.4 times the average home today"). The honest small print, which
About carries: the RECS figure is an average that counts basements, finished attics and heated garages as
reported by the household, and the 2024 table is preliminary; the home here is measured to its own outline and
counts no shared or circulation space. RECS counts more kinds of space than the 4,500 does, so the comparison
leans, if anything, against the claim. With the shared
rooms the ratio would be about 3.5 times, but shared rooms are not a home, so the copy does not claim it.

## 3. What everyone gets: the one-screen explainer

Six cards, in this order. `whatEveryoneGets(stats, facts)` returns them; with a city on screen the parks,
wonders and land cards use that city's own numbers.

| | Headline | One line | The number | Source key |
|---|---|---|---|---|
| 1 | **A home with room in it** | Every household gets 4,500 sq ft of its own. That is about 1,800 sq ft per person: 1,500 each for a family of three, all 4,500 if you live alone. The average American has 782 today. | **4,500** sq ft per household | `presets.SCENARIOS.hh.privateSqft; presets.US; today.home` |
| 2 | **More rooms downstairs** | Each building adds 2,000 sq ft per household of shared rooms: kitchens and dining halls, workshops, baths, gardens under cover, places for children to play. | **2,000** sq ft per household, shared | `presets.SCENARIOS.hh.sharedSqft; HOMES_SPEC.md` |
| 3 | **A park down the street** | 14% of the city is park, from pocket gardens to forests, sized and spaced like Madrid's, where 84% of people live within a 200 m walk of green. | **14%** of the city is park | `config.parks.share; madrid.access.within200mOf0_1ha; stats.total.greenAccess200mWalk` |
| 4 | **Wonders hardly any city can afford** | 175 places of 14 kinds: safari parks, surf lagoons, hot-spring baths, gardens under glass, and a ski mountain the size of Breckenridge built underground. Each is sized from a real place. | **175** wonders | `attractions.ATTRACTIONS[].simCount; breckenridge.BRECK.stats` |
| 5 | **Robots do the chores** | Cleaning, repairs, dishes and deliveries come to about 4.4 hours per household per day. Our middle estimate is one robot for every 2 homes to do it. You cook when you feel like cooking. | **4.4** hours of chores per household per day, done for you | `robots.HEADLINES.upkeep.central.hoursPerHouseholdDay; robots.HEADLINES.fleet.central.perHouseholdSteady` |
| 6 | **The whole country on a sliver of it** | 341.8 million people, with homes, parks and wonders, on about 6,250 sq mi (16,200 km²): a little larger than Connecticut. That is 0.2% of the lower 48 states. | **0.2%** of the lower 48 states | `growth.estimateDemand().totalLandKm2 or stats.total.landKm2; regions.US_TOTAL_SQMI less Alaska and Hawaii` |

With a city grown, card 3 reads like this (the percentage is the city's own; 71 is a sample):

> 14% of the city is park. About 71% of homes here are within a 200 m walk of one; Madrid, the model for the parks, manages 84%.

Card 3 does not promise a park within 200 m of every door, because the cities the app grows do not all
reach that. It states the park share, which is exact, and either the city's own estimate or Madrid's
measured figure, labelled as Madrid's.

## 4. Shareable posts

### Twelve ready to post

Each ends with `{link}`, which counts as 23 characters. Counts are from `postLength()`.

1. **The home** (`home`)

   What if every household in America had a 4,500 sq ft home? That is about 1,800 sq ft per person and 2.4 times the average home today. Live alone and all 4,500 are yours. See where you would put it. {link}

   221 characters

2. **The home, per person** (`home-shares`)

   A family of three: 1,500 sq ft each. A family of four: 1,125 each. On your own: 4,500. The average American has 782 sq ft today. Here every household gets a 4,500 sq ft home, and you can walk through the floor plans. {link}

   240 characters

3. **The shared rooms** (`downstairs`)

   Your home is 4,500 sq ft. Downstairs there is another 2,000 sq ft per household of shared rooms: restaurants, workshops, baths, gardens, parks for children. Three buildings, one for each stage of life, drawn as real floor plans. {link}

   252 characters

4. **The land** (`land`)

   341.8 million people. A 4,500 sq ft home for every household. Parks on 14% of the city. It all fits on about 6,250 sq mi, a little larger than Connecticut. That is 0.2% of the lower 48. Drop a pin and watch it grow. {link}

   239 characters

5. **The land left over** (`land-rest`)

   House the whole United States in homes about twice the size of a new house today and the city covers 0.2% of the lower 48. The other 99.8% is left for everything else. You pick where the city goes. {link}

   221 characters

6. **The parks** (`parks`)

   No single Central Park. Here 14% of the city is green, from pocket gardens to forest parks, sized and spaced like Madrid's, where 84% of people live within a 200 m walk of a park. Zoom in and find yours. {link}

   227 characters

7. **The wonders** (`wonders`)

   This city has 175 wonders of 14 kinds that hardly any city can afford today: safari parks, surf lagoons, hot-spring baths, gardens under glass, dark-sky parks. Each one is sized from a real place. Go and find them. {link}

   238 characters

8. **The underground mountain** (`mountain`)

   One of the wonders is a ski mountain the size of Breckenridge: 2,908 acres, 3,398 ft from top to bottom, built underground and open all year. Only the entrance takes up land. The city has 3. Open one and look inside. {link}

   240 characters

9. **Robots doing the chores** (`robots-chores`)

   Who cleans 4,500 sq ft? Not you. Our middle estimate is 4.4 hours of cleaning, repairs, dishes and deliveries per household per day, done by about one robot for every 2 homes. The sums and their weak spots are written down. {link}

   247 characters

10. **Robots building it** (`robots-build`)

   Building a 4,500 sq ft home for every US household is about 5.8 trillion hours of work, some 18 years of all the paid work done in the US. Or about 91 million robots working for 20 years. We show the sums, shaky ones included. {link}

   250 characters

11. **Pick your coastline** (`coastline`)

   Pick your coastline. Big Sur, Puget Sound, Amalfi, Cape Town, Rio. Drop a pin anywhere on Earth and a garden city for 341.8 million people grows toward the water and the views, on the real terrain. Where would you put everyone? {link}

   251 characters

12. **Share the country out** (`split`)

   You do not have to choose one place. Drop up to 6 pins and share the country out: 40% at Big Sur, 35% at Boulder, 25% at La Paz. Every household still gets a 4,500 sq ft home. {link}

   199 characters

### Posts the app fills in from the city on screen

`shareText(cityStats, variant)` builds these. Each variant has a ladder of shorter wordings and takes the
first that fits in 280, so a long place name shortens the sentence instead of breaking the limit.

| Variant | Template, fullest wording |
|---|---|
| `city` | I put {who} at {place}: about {land}, {region}. Every household gets a {home} sq ft home, {per person} sq ft per person. Where would you put everyone? {link} |
| `home` | Every household gets a {home} sq ft home, {per person} sq ft per person, plus {shared} sq ft of shared rooms downstairs. I put {who} at {place} and they all fit on about {land}, {region}. {link} |
| `land` | {People} at {place} take up about {land}, {region}. That is {share} of the lower 48. Every household gets a {home} sq ft home. Where would you put everyone? {link} |
| `parks` | {park share} of my city at {place} is park. About {walk} of homes are within a 200 m walk of one. {People} live here on about {land}, {region}. Every household gets a {home} sq ft home. {link} |
| `wonders` | My city at {place} has {n} wonders of {k} kinds, from surf lagoons to a ski mountain underground. {People} live here on about {land}, {region}. Every household gets a {home} sq ft home. {link} |
| `short` | {People} at {place}, on about {land}, {region}. Every household gets a {home} sq ft home. {link} |

Filled in:

- `city`: I put the whole US, 341.8 million people, at Big Sur: about 6,250 sq mi (16,200 km²), a little larger than Connecticut. Every household gets a 4,500 sq ft home, about 1,800 sq ft per person. Where would you put everyone? {link} (244)
- `city`, three pins: I put the whole US, 341.8 million people, between Big Sur, Boulder and La Paz: about 6,250 sq mi, a little larger than Connecticut. Every household gets a 4,500 sq ft home, about 1,800 sq ft per person. Where would you put everyone? {link} (256)
- `home`: Every household gets a 4,500 sq ft home, about 1,800 sq ft per person, plus 2,000 sq ft of shared rooms downstairs. I put the whole US, 341.8 million people, at Big Sur and they all fit on about 6,250 sq mi, a little larger than Connecticut. {link} (265)
- `land`: 341.8 million people at Big Sur take up about 6,250 sq mi (16,200 km²), a little larger than Connecticut. That is 0.2% of the lower 48. Every household gets a 4,500 sq ft home. Where would you put everyone? {link} (230)
- `parks`: 14% of my city at Big Sur is park. About 71% of homes are within a 200 m walk of one. 341.8 million people live here on about 6,250 sq mi, a little larger than Connecticut. Every household gets a 4,500 sq ft home. {link} (237)
- `wonders`: My city at Big Sur has 175 wonders of 14 kinds, from surf lagoons to a ski mountain underground. 341.8 million people live here on about 6,250 sq mi, a little larger than Connecticut. Every household gets a 4,500 sq ft home. {link} (248)
- `short`, three pins: 341.8 million people between Big Sur, Boulder and La Paz, on about 6,250 sq mi, a little larger than Connecticut. Every household gets a 4,500 sq ft home. {link} (178)

Rules the function follows:

- **{who}** is "the whole US, 341.8 million people," when the city holds the US population (within 0.5%), otherwise "{n} people". One person is "1 person".
- **{place}**: one pin "at Big Sur"; two "between San Francisco and San Jose"; three "between Big Sur, Boulder and La Paz"; four or more "across 6 places". No pin names, no clause.
- **{land}**: three significant figures with "about", square miles first: "about 6,250 sq mi (16,200 km²)". Shorter wordings drop the km².
- **{region}** is `compareArea().text` unchanged, so the post never claims a rounder fraction than the stats card does. If it is empty the clause is dropped.
- **{home}** is exact. In a per-person game the sentence becomes "Everyone gets {n} sq ft of floor" and the per-person clause is dropped.
- **{per person}** is the home ÷ people per household, rounded to the nearest 100 with "about"; an exact division has no "about".
- **{share}** of the lower 48: whole percent, or one significant figure below 1% ("0.2%"), or "less than 0.1%".
- **Counts** agree with their nouns: "1 wonder of 1 kind", "175 wonders of 14 kinds", "3 cities".
- **Length**: `postLength()` counts any link or `{link}` as 23 and any character outside the Latin range as 2. `assertPost()` throws above 280; `shareText()` never returns more than 280.
- **{link}** stays in the text until the app passes `link`; nothing else is ever left unfilled.

## 5. Every interface string, replaced

"Key" is the argument to `label(key, params)` in `src/copy.js`. "(keep)" means the current string is
already player-speak. Numbers in the new strings are what the function prints for the default city, or a
marked sample. Strings not listed (place names, generated district names, the wonder blurbs and "why not
now" texts in `src/data/attractions.js`) were read and are fine as they are.

**Page head (index.html)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| `<title>` | Megacity: the whole country in one city | Megacity: 4,500 sq ft for every household, in one garden city | `meta.title` |  |
| meta description | Drop a pin anywhere on Earth and grow one garden megacity big enough for everyone in the United States: towers with planted terraces, parks on every block, and recreation no city can afford today. | Every household in America gets a 4,500 sq ft home, about 1,800 sq ft per person. Drop a pin anywhere on Earth and see the whole country fit in one garden city. | `meta.description` | Leads with the offer. "No city can afford" was an absolute; the wonders copy now says "hardly any". |
| og:title | Megacity: the whole country in one city | A 4,500 sq ft home for every household | `meta.ogTitle` | This is the line a link preview shows. |
| og:description | Drop a pin anywhere on Earth and grow a garden city for a whole country. | 341.8 million people in one garden city, on land a little larger than Connecticut. Drop a pin and see everyone fit. | `meta.ogDescription` |  |

**Panel head (index.html)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| h1 | Megacity | Megacity | `brand` | Pending the naming decision below. |
| lede | Put a whole country in one garden city, anywhere on Earth. Drop a pin and it grows toward the water and the views. | Every household gets a 4,500 sq ft home. Pick the best place on Earth and see the whole country fit there. | `lede` |  |
| theme group, aria-label | Map look | Time of day | `theme.aria` |  |
| theme options | Day / Night | Day | `theme.day` | Keep both. `theme.night` = Night. |
| announcement | Daylight view. / Night view. | Daylight. | `theme.dayOn` | `theme.nightOn` = Night. |
| skip link | Skip to controls | Skip to controls | `skip` | Keep. |
| sheet toggle | Hide controls / Show controls | Hide controls | `panel.hide` | Keep. `panel.show`. |

**Empty state (index.html, app.js renderAbout)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| title | Drop a pin anywhere on Earth | A 4,500 sq ft home for every household | `empty.title` | The offer is the first thing a visitor reads; the instruction moves to the button. |
| text | Pick the place you think is the best on the planet. We will fit 341.8 million people there and show you the garden city they would make. | That is about 1,800 sq ft per person and 2.4 times the average American home today. Pick the place you love most and see all 341.8 million people fit there. | `empty.text` |  |
| buttons | Drop a pin / Try San Francisco | Drop a pin | `empty.drop` | Keep. `empty.preset` takes the place name. |

**Pins (index.html, app.js)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| section title | Where it grows | Where to build | `pins.title` |  |
| empty | No pins yet. Click the map to drop one, or start from a place below. | Pick a place you love. Click the map, or start from one below. | `pins.empty` |  |
| button | Drop a pin / Add another pin | Add another place | `pins.add` | `pins.drop` stays "Drop a pin". |
| hint | Click anywhere on the map to place the pin, or focus the map and press Enter to drop it at the center. Press Escape to cancel. | Click anywhere on the map to place the pin. Or focus the map and press Enter to drop it in the middle. Escape cancels. | `pins.dropHint` |  |
| help | Add up to 6 pins to split the population. Pins close together grow into one city. | Add up to 6 pins to share the country between places. Pins close together grow into one city. | `pins.help` |  |
| limit | You can place up to 6 pins. | That is all 6 pins. Remove one to add another. | `pins.max` |  |
| busy | Wait for the city to finish growing, or cancel it first. | The city is still growing. Wait for it, or stop it first. | `pins.busy` |  |
| placing | Click the map to place a pin. Press Escape to cancel. | Click the map to place a pin. Escape cancels. | `pins.placing` |  |
| cancelled | Pin drop cancelled. | No pin placed. | `pins.cancelled` |  |
| slider label | Share of people | Share of the people | `pins.share` |  |
| icon titles | Show on map / Remove pin | Show on the map | `pins.locate` | `pins.remove` = Remove this pin. |
| pin tooltip | Big Sur / 341.8 million people / a little larger than Connecticut | 341.8 million people, a little larger than Connecticut | `pins.tooltip` | Second and third lines of the tooltip, as one string. |

**Atlas (presets)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| section title | Start from a place | Start from a place | `atlas.title` | Keep. If the Atlas of the HUD mock ships, its tab is "Atlas" and this is its subtitle. |
| group | Split the country | Share the country out | `atlas.split` | "Split" sounds like a quarrel; "share out" is the HUD mock's own word. |
| groups | Across North America / Anywhere on Earth | Across North America | `atlas.us` | Keep. |

**What everyone gets (was "The scenario")**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| section title | The scenario | What everyone gets | `offer.title` | The section is the offer, so it is named for it. |
| legend | Floor area | The home | `offer.home` |  |
| chip, default | 6,500 sq ft per household / 4,500 private + 2,000 shared | A 4,500 sq ft home per household | `offer.chip.household` | The user's example. The home leads; the shared rooms are the second line. |
| chip, default, second line | 4,500 private + 2,000 shared | plus 2,000 sq ft of shared rooms downstairs | `offer.chip.householdSub` |  |
| chips, per person | 4,500 sq ft / gross floor area per person | 4,500 sq ft per person | `offer.chip.person` | Second line: "all floor space, halls and lifts included". |
| chip, custom | Custom / gross floor area per person | Your own figure | `offer.chip.custom` | Second line: "sq ft per person, halls and lifts included". |
| note, default | 137.1 million households in the United States in 2026 (US Census Bureau, Table HH-1), 2.49 people each. Each gets 4,500 sq ft of private home and 2,000 sq ft of shared space, as in the reference homes. | 137.1 million households, 2.49 people each. Every one gets a 4,500 sq ft home, which is about 1,800 sq ft per person, plus 2,000 sq ft of shared rooms. | `offer.note.household` | Links: "Census Bureau count" to the Census table, "Walk through the homes" to homes.html. The per-person figure is new. |
| note, default, allowance | The towers also include 21% for lifts, stairs, corridors and structure (est.), so the gross floor area is about 7,870 sq ft per household, 3,150 per person. | Lifts, stairs and structure add about 21%, so the buildings come to about 7,870 sq ft per household. | `offer.note.built` | One "about", no "est.", no "gross floor area". |
| note, 4,500 per person | The full budget from the brief, for every person. Gross floor area: it includes lifts, stairs, corridors and structure. | The whole 4,500 sq ft for each person instead of each household, halls, lifts and stairs included. | `offer.note.person.4500` | "The brief" is our word, not the player's. Replaces `SCENARIOS[].note` in presets.js. |
| note, 1,500 per person | A generous share of a house. Gross floor area: it includes lifts, stairs, corridors and structure. | A smaller budget, to see how little land it takes: 1,500 sq ft per person, halls, lifts and stairs included. | `offer.note.person.1500` |  |
| note, custom | Your own figure. Gross floor area: it includes lifts, stairs, corridors and structure. | 2,500 sq ft of floor for every person, halls, lifts and stairs included. | `offer.note.person.custom` |  |
| presets.js, hh note | The Reference Homes budget: a private home plus a share of the building's commons. | (delete) |  | Not shown today. Delete, or point it at `offer.chip.householdSub`. |
| field | Population | People | `offer.people` |  |
| link button | Reset to US | Back to the US | `offer.peopleReset` |  |
| field | Average tower height | How tall to build | `offer.height` |  |
| output | 30 floors | 30 floors on average | `offer.heightOut` |  |
| note | Taller towers, less land: every doubling of height halves the tower land. | Build twice as tall and the towers need half the land. | `offer.heightNote` |  |
| field | Share of land for parks | How much of the city is park | `offer.parks` |  |
| note, at default | The reference share, enough for one forest park in every large district. | 14% is Madrid's share, with room for forest parks. | `offer.parksNote.default` | Names the city. See "Madrid" under Decisions for the lead. |
| note, changed | The reference share is 14%. | Madrid's share is 14%. | `offer.parksNote.changed` |  |
| legend | Park mix | Kinds of park | `offer.parkKinds` |  |
| mix chip | Reference mix | Like Madrid | `offer.mix.reference` | Replaces `CONFIG.parks.mixes[0].label`. The other three labels and notes are kept. |
| mix note | The measured mix of sizes: a forest park, a few large parks, many small ones. | The measured spread of sizes: a forest park, a few large parks, many small ones. | `offer.mix.reference.note` |  |
| mix chip, custom | Your own mix / set under Advanced | Your own mix | `offer.mix.custom` | Second line: "set under Fine tuning". |
| field | Seed | City number | `offer.seed` | A seed is a programmer's word. The link parameter stays `sd`. |
| aside | Same inputs, another city | Same choices, a different city | `offer.seedAside` |  |
| button | Reroll | Grow another | `offer.reroll` |  |
| announcement | Seed 7. | City number 7. | `offer.rerolled` |  |
| note | Parks, park mix and seed regrow the city as soon as you change them. | Change the parks or the city number and the city regrows on the spot. | `offer.liveNote` |  |
| estimate line | 137.1 million households need about 1.4M towers on 16,180 km² (6,247 sq mi) of city. | 137.1 million households fit in about 1.4 million towers on 6,247 sq mi (16,180 km²). | `offer.estimate.household` | Miles first, to match the home in square feet. |

**Fine tuning (was "Advanced") and what the city reaches for (was "Growth personality")**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| summary | Advanced | Fine tuning | `tune.title` |  |
| legend and note | Park land by size / Shares of all park land. They are rebalanced to add up to 100%. | Shares of all the park land. They are rebalanced to add up to 100%. | `tune.parkSizesNote` | Keep the legend. |
| note | How far the tallest blocks rise above the average. The floor area is the same; a gentler skyline spreads it outward. | How far the tallest buildings rise above the rest. The homes are the same size either way. | `tune.skylineNote` |  |
| skyline options | Gentle: tallest about twice the average / Varied: up to four times the average / Dramatic: supertall cores, up to 220 floors | Dramatic: a few very tall towers, up to 220 floors | `tune.skyline.dramatic` | Gentle and Varied keep their wording. |
| field | Grand recreation | Wonders | `tune.wonders` |  |
| options | None / Reference (catalog counts) / Double (2 times the catalog) | The full set | `tune.wonders.reference` | None / The full set / Twice as many. |
| field | Land per tower | Ground around each tower | `tune.ground` |  |
| note | Ground for each tower, with the gardens and lanes around it: 2.3 acres. The reference is 100,000 sq ft. | Each tower's own ground, gardens and lanes included: 2.3 acres. We start from 100,000 sq ft. | `tune.groundNote` |  |
| field | Allowance for lifts, stairs and structure | Lifts, stairs and structure | `tune.structure` |  |
| note | Added to the per-household budget only. 21% is the estimate from the reference homes (net to gross about 0.82). | Extra floor on top of every home and shared room. The three home designs came to about 21%. | `tune.structureNote` | The net-to-gross ratio moves to About the numbers. |
| summary | Growth personality | What the city reaches for | `reach.title` |  |
| fields | Pull toward water / Pull toward mountain views | The water | `reach.water` | `reach.views` = Mountain views. Ignore, Gentle, Strong, Fierce are kept. |
| field | City layer | City opacity | `display.opacity` |  |

**Grow button and progress**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| button | Grow the city / Grow it again | Grow the city | `grow.first` | Keep both. |
| stale note | Settings changed. Grow it again to update the city. | You changed something. Grow it again to see it. | `grow.stale` |  |
| button | Cancel | Stop | `grow.cancel` |  |
| announcement | Generation cancelled. | Stopped. | `grow.cancelled` |  |
| announcement | The city is ready. Zoom in to see the towers and gardens. | The city is ready. Zoom in to see the homes and gardens. | `grow.ready` |  |
| progress bar, aria-label | Overall progress | How far along the city is | `progress.aria` |  |
| phase | Fetching elevation tiles | Fetching the terrain | `phase.tiles` |  |
| phase, offline | Shaping synthetic terrain | Shaping practice terrain | `phase.tilesOffline` |  |
| phase | Reading the terrain | Finding the water and the views | `phase.analyzing` |  |
| step | Scoring the land | Finding the best ground | `phase.desirability` |  |
| step | Claiming land | Spreading out | `phase.claim` |  |
| step | Setting aside recreation | Placing the wonders | `phase.attractions` |  |
| phases kept | Growing the city / Drawing the city / Laying out parks / Raising towers / Tracing streets / Naming neighborhoods / Finishing up | (keep) |  | Keep. They already describe what the player watches. |
| retry note | The city reached the edge of the map, so we are fetching a wider area (attempt 2 of 3). | The city outgrew the map, so we are fetching more land (try 2 of 3). | `progress.retry` |  |
| detail | 3 tiles missing | 3 map tiles missing | `progress.tilesMissing` |  |

**Errors and empty states**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| error title | The city could not be grown. | The city could not be grown. | `error.title` | Keep. |
| error, network | Elevation tiles may be blocked on this network. You can still try the offline demo with synthetic terrain. | This network may be blocking the map data. You can still try the offline demo. | `error.network` | The link text is "the offline demo". |
| error | This browser cannot start the city worker. Try a current version of Chrome, Firefox or Safari. | This browser cannot grow the city. Try a current version of Chrome, Firefox or Safari. | `error.browser` |  |
| error | The city engine failed. | Something went wrong while the city was growing. Try again. | `error.failed` |  |
| error | The city worker crashed. | The city stopped growing unexpectedly. Try again. | `error.crashed` |  |
| error | Only 3 of 20 elevation tiles could be downloaded, which is not enough to grow a city. | Only 3 of 20 map tiles arrived, too few to grow a city. Check your connection and try again. | `error.tiles` |  |
| announcement | The relief map is not loading. Elevation tiles may be blocked on this network; the offline demo with synthetic terrain still works. | The map is not loading. This network may be blocking the terrain data. The offline demo still works. | `error.relief` |  |
| map failure | The map library did not load. Check your connection and reload the page. | The map did not load. Check your connection and reload the page. | `error.mapLibrary` |  |
| map credit, offline | Synthetic terrain (offline mode) | Practice terrain (offline demo) | `map.offlineCredit` |  |
| map, aria-label | Map. Click to drop a pin; close up, click a building to inspect it. Arrow keys pan. | Map. Click to drop a pin. Close up, click a building to look inside. Arrow keys move the map. | `map.aria` |  |
| stats warning | 2.1 million people did not fit. The terrain ran out (steep slopes, high ground or open water) even after widening the map twice. Try another spot, lower the floor area or raise the tower height. | 2.1 million people did not fit here. The buildable land ran out: too steep, too high or under water. Try another spot, build taller, or choose smaller homes. | `stats.warn.unmet` |  |
| stats warning | 3 elevation tiles failed to load. The city treats those areas as off limits. | 3 map tiles did not load, so the city left those areas alone. | `stats.warn.tiles` |  |
| mountain | The mountain is not open yet. Its explorer has not been built into this copy of the site. | The mountain is not open in this copy of the site yet. | `mountain.notBuilt` |  |
| mountain | The mountain could not be opened. | The mountain would not open. Try again. | `mountain.failed` |  |

**The stats card**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| headline | A little larger than Connecticut. | Everyone fits, on land a little larger than Connecticut. | `stats.headline` | When fewer than 99.5% fit, the headline is the comparison alone and the warning explains. |
| sub | One city, grown from a single pin. | One city, grown from one pin. | `stats.sub.one` |  |
| sub | One city grown from 2 pins that ran into each other. | One city: your 2 pins grew into each other. | `stats.sub.merged` |  |
| sub | 3 separate cities, some grown together from several pins, 16,180 km² in all. | 3 cities, some grown together, on 6,247 sq mi (16,180 km²) in all. | `stats.sub.many` |  |
| new tile, first | (none) | Every household gets | `stat.home` | New. Value "4,500 sq ft", sub "about 1,800 per person, plus 2,000 shared". In a per-person game: "Everyone gets", "1,500 sq ft", "of floor, halls and lifts included". |
| tile | People housed / Everyone / 98.2% of the target | People at home | `stat.people` | Subs: "Everyone" or "98.2% of everyone". |
| tile | Gross floor area | All the floor space | `stat.floor` | Value unchanged ("1.08 trillion sq ft"). |
| tile sub | 137.1 million households × 6,500 sq ft; includes 21% for elevators, stairs and structure, est. | 137.1 million homes and their shared rooms, plus 21% for lifts and stairs | `stat.floor.subHousehold` |  |
| tile sub | 25,000 sq ft plates | about 95 homes in each | `stat.towers.sub` | The user's example. The floor size moves to the building card and About. 95 = households ÷ towers. |
| tile | City land / 16,180 km² / 6,247 sq mi | Land for everyone | `stat.land` | Value "6,247 sq mi", sub "16,180 km², 0.2% of the lower 48". |
| tile | Height / 30 floors avg. / 60 floors tallest | How tall | `stat.height` | Value "30 floors", sub "on average; the tallest has 60". |
| tile | Parks / 14% of land / 2,265 km² of green | 14% of the city | `stat.parks.value` | Sub "875 sq mi of green (2,265 km²)". |
| tile | Homes within a 200 m walk of a park / 71% est. / Target 84% (walking). Straight-line: 86% est. | A park within a 200 m walk | `stat.access` | Value "about 71% of homes", sub "Madrid manages 84%. In a straight line: about 86%". 71 and 86 are sample values; the city supplies its own. |
| tile, fallback | Homes within 200 m of a park, straight-line / 86% est. / Not like for like with the walking target, 84% | A park within 200 m | `stat.accessStraight` | Value "about 86% of homes", sub "in a straight line; on foot, Madrid manages 84%". |
| tile | Street trees / 9.3M est. / 700 per km² of urban land | about 9.3M | `stat.trees.value` | Sub "700 per km², as on Madrid's streets". 9.3M is a sample value. |
| tile | Grand recreation / 558 km² / 175 places, beyond the parks | Wonders | `stat.wonders` | Value "175", sub "on 215 sq mi (558 km²), on top of the parks". The count leads; people count places, not area. |
| tile | Waterfront / 420 km / of promenade | Waterfront walks | `stat.waterfront` | Value "261 mi", sub "of promenade (420 km)". 420 is a sample value. |
| heading | Land against height | Build taller, use less land | `stats.tradeoff` |  |
| note | City land needed for the same floor area. At 30 floors it takes 55% of the land of a 15-floor city. | The same homes at other heights. At 30 floors the city takes 55% of the land of a 15-floor city. | `stats.tradeoffNote.less` | The 55% is a sample; the app computes it. |
| heading | Parks by size | Parks, from pocket gardens to forests | `stats.parksBySize` |  |
| table head | Class / Parks / Area | Kind | `stats.parks.kind` | Kind / How many / Land. |
| note | Reference mix. No single central park: you asked for 14% of the land as parks, split between sizes by the park mix. The reference mix is measured from a real city where parks cover about 14% of the urban land, a pocket garden or neighborhood park turns up every 360 m or so (est.), and 84% of residents live within a 200 m walk of green space. Change the share or the mix under The scenario and the city regrows. | No single central park. 14% of the city is green, spread through every neighborhood. The sizes follow Madrid, where a pocket garden or neighborhood park turns up about every 360 m and 84% of people live within a 200 m walk of green. Change the share or the kinds of park and the city regrows. | `stats.parksNote` | "You asked for" is the echo the user noticed. Link text: "Read the research". |
| heading | By pin | City by city | `stats.byPin` |  |
| pin row | 341.8 million people · 16,180 km² · 100% | 341.8 million people · 6,247 sq mi · 100% | `stats.pinNums` |  |
| buttons | Walk around / Fly to downtown | Walk around | `stats.walk` | Keep both. |
| footer line | 137.1 million households at 6,500 sq ft each, plus 21% for elevators, stairs and structure (est.), 30-floor average towers. Pattern: garden city. Seed 1. Grown in 3.2 s. | 137.1 million households, 6,500 sq ft each plus 21% for lifts and stairs. Towers average 30 floors. City number 1. Grown in 3.2 s. | `stats.meta.household` | "Pattern: garden city" is deleted until there is a second pattern to choose. |
| phone summary | 341.8 million people on 6,247 sq mi. A little larger than Connecticut. | 341.8 million people, every household in a 4,500 sq ft home, on land a little larger than Connecticut. | `stats.summary.household` |  |

**Wonders (was "Grand recreation")**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| section title | Grand recreation | Wonders | `wonders.title` | The HUD mock and the roadmap already say "Wonders". |
| note | 175 places on 55,770 ha (137,810 acres) that hardly any city can afford today. Select a kind to show or hide it on the map. | 175 wonders of 14 kinds, on 215 sq mi. Hardly any city can afford one of these today. Pick a kind to show or hide it. | `wonders.note` |  |
| card fact | Footprint / Footprint at the surface | Size | `wonder.size` | `wonder.sizeUnderground` = "Land at the surface". |
| card fact | In this city / 3 places of this kind | places like this | `wonder.inCitySub` |  |
| card, underground | Only the portal and base village take up land. The slopes run below ground. This city has 3; matching today's US skier visits would take about 21 resorts of this size (est.). | Only the entrance and base village take up land; the slopes are below ground. This city has 3. About 21 this size would cover every ski visit in the US today. | `wonder.underground` |  |
| card heading | Why not now | Why we do not have this now | `wonder.why` |  |
| card line | Closest count in the United States today: 229 (source). | The nearest thing in the US today: 229 | `wonder.today` | The source link follows, as now. |
| card line | No national count of places like this was found. | We found no national count of places like this. | `wonder.todayNone` |  |
| card | area not published | size not published | `wonder.noArea` |  |
| card, kept | Real places like it / Open the mountain / Fly here / Close | (keep) |  | Keep. |
| cell kind | Recreation ground | Wonder grounds | `cell.wonder` |  |

**One building (inspector card)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| eyebrow | One building | One building | `building.eyebrow` | Keep. |
| row | Homes / 95 households / 237 people | 95 homes | `building.homes.value` | Sub "about 237 people". 237 is 95 × 2.49, so it gets an "about". |
| row | Floor area / 750,000 sq ft / 30 floors × 25,000 sq ft; 7,865 sq ft a household, lifts and stairs included | Inside | `building.inside` | Value "750,000 sq ft over 30 floors", sub "each home 4,500 sq ft, plus 2,000 sq ft of shared rooms; lifts and stairs on top". |
| row | Footprint / 25,000 sq ft plate / 2,323 m², on about 2.3 acres of ground | On the ground | `building.ground` | Value "25,000 sq ft per floor", sub "2,323 m², standing in about 2.3 acres of garden and lanes". |
| row | Ground floor | Downstairs | `building.downstairs` |  |
| row | To water | To the water | `building.water` |  |
| value | Unnamed | Not named yet | `building.unnamed` |  |
| block line | This block (one 250 m map cell, all its buildings together): 3.2 towers averaging 28 floors, 760 people. | The block around it: about 3 towers, 28 floors on average, 760 people, in one 250 m square of the map. | `building.block` | A fraction of a tower reads as a bug; round it. |
| note | The form is one of 4 drawn by rule. See plans of real buildings like it. | The outside is a sketch. | `building.plans` | Link text: "Walk through the floor plans of homes like these". |
| announcement | Terraced tower, 30 floors, 95 households. | Terraced tower, 30 floors, 95 homes. | `building.announce` |  |
| form label | Slender tower on a garden podium / A tall, slim shaft above a broad base with a roof garden. | Slender tower on a garden base | `form.podium` | Blurb: "A tall, slim tower above a broad base with a roof garden.". The other three forms are kept. |
| rows kept | Height / Built of / Around it / Neighborhood / Nearest large park / None named nearby / Elevation | (keep) |  | Keep. |

**A patch of the map (cell popup)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| rows | Towers in this block / People in this block | Towers here | `cell.towers` | `cell.people` = "People here". |
| sub | Depth 30 m | 30 m deep | `cell.depth` |  |
| note | These are totals for one map cell (250 m across), not one building. Click a building for its own card. | This is one 250 m square of the city, not one building. Click a building to look inside. | `cell.note.close` |  |
| note, zoomed out | These are totals for one map cell (250 m across), not one building. Zoom in and click a building for its own card. | This is one 250 m square of the city, not one building. Zoom in and click a building to look inside. | `cell.note.far` |  |
| kept | Open water / Outside the city / A block of towers and gardens / Park / Waterfront promenade / Bridge / Average height / Pocket parks / On the water / Elevation | (keep) |  | Keep. |

**Hints**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| announcement | Street level. Drag or use the arrow keys to walk around; click a building for its card. | Street level. Drag or use the arrow keys to walk around. Click a building to look inside. | `hint.street` |  |
| toast | Zoom in to see every building. / Walk around / Downtown from above | Zoom in to see every building. | `hint.zoom` | Keep all three. |

**Share (new)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| button | (none) | Share this city | `share.button` | New. In the HUD mock this is the Postcard tool: "Save postcard" and "Copy link" stay, and the caption field is filled by `shareText()`. |
| buttons | (none) | Copy the text | `share.copy` | `share.copied` = "Copied.", `share.post` = "Post it". |
| counter | (none) | 244 of 280 characters | `share.count` |  |

**About the numbers (app.js renderAbout)**

| Where | Current string | New string | Key | Note |
|---|---|---|---|---|
| summary | About the numbers | About the numbers | `about.title` | Keep. |
| new first line | (none) | Every number here comes from a named source or from arithmetic you can check. Where a number is an estimate we say "about", and this section says how it was made. | `about.intro` | This one sentence is what lets every "est." come off the screen. |
| new first paragraph | (none) | Every household gets 4,500 sq ft (418 m²) of private home and 2,000 sq ft (186 m²) of shared rooms in its building. The United States has 137.1 million households and 341.8 million people, 2.49 per household, so the private home works out to 4,500 ÷ 2.49 = about 1,800 sq ft per person on average, and about 2,600 with the shared rooms. A family of three has 1,500 each, a family of four 1,125, and a person living alone all 4,500. | `about.homeText` | Heading "The home.". The per-person arithmetic, in full, once. |
| new second paragraph | (none) | For comparison, the average American home in 2024 was 1,845 sq ft, or 782 sq ft per person, and the median new single-family house finished in 2025 was 2,142 sq ft. The home here is about 2.4 times the first and about twice the second. | `about.todayText` | Links to EIA RECS 2024 Table HC10.9 and to the Census Characteristics of New Housing. |
| "Floor area." and "Towers." | Three scenarios. At 4,500 sq ft of gross floor area per person the country needs about 1.54 trillion sq ft. ... Every building has a 25,000 sq ft floor plate (about 2,323 m²) ... | Homes and shared rooms are not the whole building. Lifts, stairs, corridors and structure add about 21%, measured on the three home designs, which brings the total to about 7,870 sq ft per household. Each tower has 25,000 sq ft on every floor and stands in 100,000 sq ft of its own ground, about 2.3 acres. Towers average 30 floors unless you change it. | `about.buildingsText` | Heading "The buildings.". The per-person alternatives become one closing sentence: "You can also give every person 4,500 or 1,500 sq ft, or set your own figure." |
| new paragraph | (formulas were inside "Towers.") | Towers = all the floor space ÷ (average floors × the floor of one tower). City land = (tower ground + wonders) ÷ the share of the city that is not park. For the whole United States that is about 6,250 sq mi (16,200 km²), a little larger than Connecticut. The lower 48 states and the District of Columbia cover 3,120,426 sq mi, so the city takes 0.2% of them. | `about.landText` | Heading "The land.". |
| new paragraph | (none) | The homes assume robots do the cleaning, deliveries, dishes and repairs. Our middle estimate is about 4.4 hours of that work per household per day, done by about 70 million robots, one for every 2 homes. It rests on assumptions about how fast a robot works and how long it lasts, and the range is wide. | `about.robotsText` | Heading "Robots.". Link to docs/research/robots.md. |
| heading | Grand recreation. | Wonders. | `about.wonders` |  |
| in "Parks." | Areas marked est. are derived from the official counts. | (reword, see note) |  | Becomes: "Park areas are worked out from the official counts." The "(area est.)" tags on the list items go. |
| in "Parks." | the defaults are measured from a real city whose maintained green covers ... | (reword, see note) |  | Becomes: "the defaults are measured from Madrid, whose maintained green covers ...". See Decisions for the lead. |
| kept | People. / Households. / Street trees. / "About the size of". / How it grows. / The map. / What is drawn and what is counted. / What it leaves out. / Sources / Build | (keep) |  | Keep these paragraphs as they are; in "Buildings." replace "the 25,000 sq ft plate" with "25,000 sq ft per floor" and "the scenario's floor area per person" with "the floor space per person". |
| live line | With your current settings: 1,078.3 billion sq ft of gross floor area, 1.4 million towers averaging 30 floors, 13,357 km² of tower land and 16,180 km² of city in all. | (reword, see note) |  | Becomes: "With your choices: 1,078.3 billion sq ft of floor in 1.4 million towers averaging 30 floors, on 13,357 km² of tower ground and 16,180 km² of city in all." |

### Strings to delete

| String | Where | Why |
|---|---|---|
| est. (every occurrence) | stat tiles, notes, About | Replaced by "about" before the number and one sentence in About. |
| 25,000 sq ft plates | Towers tile | An architect's word. The tile now says how many homes a tower holds. |
| gross floor area | chips, tile, footer line, About | "Floor space", with "lifts and stairs included" where it matters. |
| you asked for 14% of the land as parks | parks note | Reads the player's setting back to them. |
| The full budget from the brief | per-person note | "The brief" is the project's own paperwork. |
| Reference / reference share / reference mix / reference city | park notes, mix chip, About | Says nothing to a player. Name Madrid, or say "our starting point". |
| (catalog counts) / times the catalog | wonders options | Internal name of a data file. |
| Pattern: garden city. | stats footer | There is only one pattern today. Bring it back when there are two. |
| synthetic terrain | progress, errors, map credit | "Practice terrain" or "the offline demo". |
| city worker / city engine | errors | The player grew a city, not a worker. |
| Not like for like with the walking target | access tile | Replaced by saying which is a straight line and which is on foot. |
| net to gross about 0.82 | structure note | Kept in About only. |
| Class | parks table head | "Kind". |

### Decisions for the lead

- **Madrid.** The README says the interface shows the park figures "as targets without naming the city" and
  credits Madrid in About. The new strings name it ("Madrid manages 84%", "Like Madrid") because a named
  city is easier to believe than "the reference". If the earlier rule stands, swap "Madrid" for "the city
  the parks are modelled on" in `offer.parksNote.*`, `offer.mix.reference`, `stat.access.sub`,
  `stat.accessStraight.sub`, `stat.trees.sub` and `stats.parksNote`.
- **Miles first.** The home is in square feet, so land now leads with square miles and gives km² second.
  The engine's numbers are unchanged.
- **A new tile and a new section title.** "Every household gets 4,500 sq ft" becomes the first stat tile,
  and "The scenario" becomes "What everyone gets".
- **`DEFAULTS.scenario` in presets.js is '4500'** while `CONFIG.people.defaultScenario` is 'hh'. The copy
  follows the config (per household). Worth one line of cleanup so the two cannot disagree.

## 6. Naming

### The game

| Name | Why | Quick check, 2026-12-04 |
|---|---|---|
| **Everyone Fits** (recommended) | It is the claim the game exists to prove, and it is already the playful headline. Two words, easy to say, and it makes a sentence with any city: "Everyone fits at Big Sur." | A web search for the exact phrase with "game", "app" and "trademark" returned no game or app of that name. The nearest results were unrelated marks: "EveryBody Fits, LP", "EveryFit, Inc.", "Fit for Everybody". |
| Room for Everyone | Warmer and plainer. Says the offer and the thesis at once. | No game of this exact name surfaced. It is a common phrase, so it would be hard to protect, and searches are crowded by "The Room" (a well-known puzzle game series). |
| Megacity (the current name) | Already on the page, the repo and the links. Says scale. | **Taken.** A game titled "MEGACITY" entered Early Access on Steam on June 28, 2026 (developer Luke Wood, publisher Green Kamino; "Run a post-collapse megacity where every decree has a cost"). "Megacity Builder" (Andrew Rowe) has been on Steam since 2017. The word also carries a dystopian flavour from fiction, which is the opposite of this game's point. |
| Plenty of Room | A quiet nod to Feynman's "plenty of room at the bottom". Makes the land claim in three words. | No game of this name surfaced in a web and Steam search. Not checked further. |
| Garden Country | Says what it looks like: a country that is one garden city. Pairs with the existing phrase "garden city". | Nothing by this name surfaced, but the search returned no relevant results either way, so treat it as unchecked. |

Recommendation: **Everyone Fits**, with the plain headline under it. If the current name stays for
continuity, use it as "Megacity: everyone fits".

These were quick web searches, not searches of the USPTO or EUIPO registers or of the app stores, and
not legal advice. A proper clearance search is needed before a name is used commercially.

### The modes

| Mode | What you do | Today it is called |
|---|---|---|
| **One City** | Drop one pin and put the whole country there. | (a single pin) |
| **Shared Out** | Drop up to 6 pins and share the people between places. | "Split the country" |
| **Atlas** | Start from a place someone has already picked: Big Sur, Amalfi, Rio. | "Start from a place" |
| **Walk** | Go down to street level and look around. | "Walk around" |
| **Wonders** | Find and visit the 14 kinds of wonder; open the mountain. | "Grand recreation" |
| **Open House** | Walk through the floor plans of the three homes and the Playhouse. | "Reference homes" |
| **Postcard** | Frame a view, add the caption from `shareText()`, post it. | (new; in the HUD mock) |

"One City", "Shared Out", "Atlas", "Wonders" and "Postcard" are already in `design/hud-mock.html`; this
keeps them. "Open House" replaces "Reference homes", which is specification-speak for the best part of the offer.

## 7. Style guide

**Voice.** Plain, confident, warm. Say what a person gets before how it is counted. Write to "you". Short
sentences; one idea each. State a thing once. If a claim needs a superlative to sound good, it needs a
number instead.

**Order.** The home, then the person, then the land. Per household first, per person second, the comparison
with today third.

**Words.** Use: home, household, shared rooms, downstairs, floor, floor space, park, wonder, tower, land,
grow, fits. Avoid: unit, dwelling, commons, plate, footprint, gross, net, allowance, scenario, parameter,
reference, target, catalog, seed, cell, tile (say "map tile" in an error), est.

**Banned** (the test enforces the list in `BANNED_WORDS`): utopia, utopian, paradise, revolutionary, revolutionize, game-changing, game changer, unprecedented, amazing, incredible, stunning, breathtaking, mind-blowing, jaw-dropping, world-class, cutting-edge, next-gen, best-in-class, state-of-the-art, seamless, effortless, unleash, unlock, reimagine, disrupt, magical, limitless, infinite, ultimate, perfect, luxury, luxurious, epic, insane, simply, just imagine, est., plate, plates, gross floor area, you asked for, the brief, reference mix, catalog, synthetic, worker, engine, scenario.
Also no emoji, no em or en dashes, no exclamation marks, no "approximately", no "~".

**Numerals and units.**

- Always digits, with thousands separators: 4,500, not "forty-five hundred" or "4.5k". Compact forms (1.4M) only on stat tiles.
- Square feet first, written "sq ft". Give m² in parentheses on first use in a long text and in About: "4,500 sq ft (418 m²)". Posts and headlines use square feet alone.
- Land: square miles first, km² second: "6,250 sq mi (16,200 km²)".
- Walking distances and park sizes stay metric, because the source is: "a 200 m walk".
- People: "341.8 million people", one decimal, no trailing ".0". Households the same.
- A multiplication sign or a division sign only in About, where the arithmetic is the point.

**Rounding.**

| Kind of number | Rule | Example |
|---|---|---|
| The offer (4,500; 2,000; 6,500) and anything copied from a source | Exact, every digit | 4,500 sq ft; 782 sq ft |
| An exact division | Exact, no "about" | 1,500 each for three; 1,125 for four |
| A derived area | Nearest 100 from 1,000 up; nearest 10 from 100; with "about" | 1,805 becomes "about 1,800"; 167.7 m² becomes "about 170 m²" |
| Land in a sentence or a post | Three significant figures, with "about" | 6,247 becomes "about 6,250 sq mi" |
| Land on a stat tile | The engine's whole number | 6,247 sq mi |
| A multiple | Named ("twice", "three times") only within 10% of it; otherwise one decimal | 2.10 is "about twice"; 2.44 is "about 2.4 times" |
| A percentage | Whole number; one significant figure below 1%; "less than 0.1%" below 0.05% | 14%; 84%; 0.2% |
| A count from the engine | Whole number | 175 wonders |
| A robot or labor estimate | Two significant figures, with "about" and "our middle estimate" once nearby | about 91 million robots |

**Estimates without "est."**

1. Put "about" in front of any number that is estimated or rounded. Nothing in front of a number that is exact or copied from a source.
2. Never mark the same number twice ("about 71% est.").
3. Where an estimate rests on assumptions of ours (robots, upkeep hours), say "our middle estimate" once in the sentence.
4. One sentence at the top of About carries the rule: "Every number here comes from a named source or from arithmetic you can check. Where a number is an estimate we say "about", and this section says how it was made."
5. Every number is one click from its source: a stat tile opens About at the paragraph that makes it; a card's source key names the data field.
6. Say whose figure it is when it is not ours: "Madrid manages 84%", not "target 84%".

**Claims we do not make.** That every home is within 200 m of a park (the cities do not all reach it). That
the rest of the country "stays wild" (the game leaves out farms, power and ports; the copy says the rest is
"left for everything else"). That no city can afford a wonder ("hardly any"). That the robots exist (the
copy says the homes assume them, and gives the estimate as ours).

## 8. Wiring notes for the engineer

- `src/copy.js` imports nothing. Build the facts once: `buildFacts({ name, US, SCENARIOS, CONFIG, ATTRACTIONS, BRECK, ROBOTS: HEADLINES, TODAY, usTotalSqmi: US_TOTAL_SQMI, alaskaSqmi: areaOf('Alaska').sqmi, hawaiiSqmi: areaOf('Hawaii').sqmi, city: { landKm2, towers, regionText }, split })`, where `city` is `estimateDemand()` for the default settings plus `compareArea().text`. The test file shows the call.
- `label(key, params)` throws on an unknown key. `offerParams(facts)` gives the params for the offer strings.
- Add `copy.js` and `data/today.js` to the module list in index.html's loader so they get the build stamp. `data/robots.js` is needed on the page only for the robots card and post; `buildFacts` works without it and those two are then left out.
- The static `<title>`, description and og tags in index.html cannot call a function. Paste the rendered strings from the table above, and let `tests/copy.test.mjs` (or a line in `tests/ui.spec.mjs`) compare them with `label('meta.*')` so they cannot drift.
- For sharing: `shareText({ ...stats, link: location.href }, variant)`. Show `label('share.count', { n: postLength(text), limit: POST_LIMIT })` under the text.

## 9. What could not be verified

- The EIA and Census pages were read through a fetch tool that returns extracted text; the PDFs themselves could not be downloaded from the build environment. The RECS rows are self-consistent, and two separate reads of each page agreed.
- The RECS 2024 table is preliminary (March 2026). If the lead prefers final data, the 2020 figures (1,818 and 741) give about 2.5 times and about 2.4 times.
- "Lower 48" is computed from the app's regions data as the national total less Alaska and Hawaii. It is total area, water included, and includes the District of Columbia.
- The share of homes within a 200 m walk of a park for the default city was not measured here; it needs a full growth run on real terrain. The copy takes it from the city's own stats and otherwise quotes Madrid.
- The robot figures are the central case of `src/data/robots.js`, which rests on assumptions that file lists. The copy calls them "our middle estimate".
- "Open all year" for the mountain comes from the catalog blurb in `src/data/attractions.js`, not from a source.
- The name checks were quick web searches only.
