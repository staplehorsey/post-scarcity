# Climate: growing the city into the nicest microclimates

Code: `src/climate.js`, `src/data/climate-fallback.js`, `src/data/climate-fixtures.js`.
Check: `node tests/climate.test.mjs --table` (26 tests). Pictures: `node tests/climate_preview.mjs`
writes `tests/out/climate_*.png`. Pages read 2026-12-04. Nothing here is wired into the app yet.

Tags: **read** (seen on the cited page today), **memory** (a standard reference cited from
memory, not re-read today; check before quoting), **assumption** (our choice).

## 1. Data options

The sandbox could not reach any API host, so no live request was made and **no CORS header was
observed**. Both APIs also refuse automated page readers (robots), so no API response was seen.

| Source | What it gives | Browser use | Licence and limits | Verdict |
|---|---|---|---|---|
| **NASA POWER** climatology API | One call returns 12 monthly long-term means for up to 20 parameters at a point (temperature, range, rain, humidity, wind speed and direction, all-sky and clear-sky solar, cloud). Regional calls: one parameter, 0.5° grid. | No key (read). CORS: **not stated in the docs, not tested**. | CC BY 4.0 (read). Rate limit: not found. | **First choice**: it is a real normals endpoint and one small request. Confirm CORS in a browser before relying on it. |
| **Open-Meteo** historical archive (ERA5, ERA5-Land) | Daily values since 1940; no monthly-normals endpoint, so the client averages years of days. Up to 1,000 points per call. | No key; "CORS supported" in the project README (read, not tested). | CC BY 4.0, attribution link required; free tier **non-commercial only**: under 10,000 calls a day, 5,000 an hour, 600 a minute, counted per IP with weight = locations × days/14 × variables/10 (read). Our 8-year, 10-variable request weighs about 210. | **Second choice**, used when POWER fails. About 45 new regions per visitor per day. |
| Open-Meteo climate API | CMIP6 daily, 1950 to 2050, 10 km | as above | as above, plus CMIP6 attribution | Not needed. |
| WorldClim 2.1 | 1 km monthly normals | too big to fetch | "Redistribution or commercial use is not allowed without prior permission" (read) | **Cannot ship**, even down-sampled. |
| CHELSA | 1 km normals | too big | The downloads page names no licence (read); citation required | Do not ship until the licence is confirmed. |
| Köppen-Geiger, Beck et al. 2023 | Climate classes at 1 km to 1° | 1° grid would be tiny | The article is CC BY 4.0 (read); the dataset's own licence was not confirmed | Useful later as a label, not for comfort. |
| Sea-surface temperature, fog | none wired | | | SST is estimated (section 2); Open-Meteo's marine API is the obvious upgrade (not investigated). |

**No raster is shipped.** The offline fallback is a model (`modelNormals`, 9 KB of code): zonal
temperature and rain tables, continentality from the terrain-aware distance to the sea, wind
belts, cool-current west coasts, humid east coasts. It is an estimate, labelled `source: 'model'`.

## 2. Downscaling physics

Monthly fields are computed on a climate grid (terrain block-averaged to at most 256 cells a
side; about 500 to 600 m cells for a 2,000² terrain), then interpolated back. Every effect is a
difference from the reference area, so the regional normals are reproduced there. Each can be
switched off (`effects`), which is how the tests isolate them. All coefficients are parameters
in `CLIMATE`; the sources justify the form and rough size, not the exact numbers.

| Effect | Rule | Basis |
|---|---|---|
| Lapse rate | Mean 5.0 K/km in winter to 6.0 in summer; daily highs 1.25 steeper, night lows 1.25 shallower | Free-air standard 6.5 (ICAO); surface rates are shallower and seasonal: Rolland 2003, Minder et al. 2010 (memory) |
| Maritime moderation, sea breeze | Weight exp(−marine distance / 30 km); highs pulled 35 to 55% and lows 45% toward sea temperature; +1.2 m/s summer wind at the shore. Marine distance charges 60 m per metre climbed, so a coast range blocks it | Sea-breeze reach 20 to 50 km: Miller et al. 2003 (memory). Climb cost: assumption |
| Sun on slopes | Clear-sky beam + diffuse on each cell at mid-month, 14 steps a day, horizon in 16 directions, relative to open flat ground; ±2.5 °C on highs per unit | Solar geometry: Duffie & Beckman; air mass: Kasten & Young 1989; horizons: Dozier & Frew 1990 (memory) |
| Cold-air pooling | Cells below their 2.5 km neighbourhood mean and not steep lose up to 5 °C at night, scaled by clear sky and calm; slopes above gain up to 1.5 °C | Lundquist et al. 2008; PRISM, Daly et al. 2008 (memory) |
| Wind exposure | Upwind shelter angle within 5 km, exposure by height above neighbourhood; factor 0.4 to 2 | Winstral et al. 2002 (memory) |
| Orographic rain | × (1 + 7 × upslope along the wind) × exp(−upwind barrier / 1,100 m) × (1 + 35% per km); 0.2 to 4 | Smith 1979, Roe 2005 (memory) |
| Fog belt | **Only when the normals carry a marine layer**: warm-season land at least 4 °C above the sea at 18 to 50° latitude. Within about 12 km of the sea and under 400 m: sunshine −55%, highs −3 °C | Summer stratus under the inversion on cool-current coasts: Johnstone & Dawson 2010 (memory) |
| Humidity | Dew point carried, not RH: −2 K/km, +1.5 K at the water's edge fading over 3 km | Magnus formula, Alduchov & Eskridge 1996 (memory); sizes: assumption |

Sea temperature, when the API gives none: the region's sea-level annual mean with 45% of the
air's cycle, a month late (assumption).

## 3. Comfort index

**A day is comfortable when its daytime-high apparent temperature is 15 to 30 °C and rain does
not spoil it.** Apparent temperature is Steadman's shade formula used by the Australian Bureau
of Meteorology, AT = Ta + 0.33e − 0.70ws − 4.00 (e in hPa, wind at 10 m; Steadman 1994;
formula from memory). The band reproduces the corners of Brettschneider's "nice day" (high 65 to
85 °F, dew point at most 65 °F; read) at a 3 m/s breeze. UTCI was not used: its regression is
too long to reproduce reliably; its bands set the stress thresholds instead.

- Hot-stress day: apparent high ≥ 32 °C (UTCI "strong heat stress" starts at 32; read).
- Cold-stress day: apparent high < 0 °C (UTCI moderate cold stress; memory).
- Extreme heat day: air maximum ≥ 35 °C. Sunny days: days × share of possible sunshine.
- Rainy days: rain / (rain + 130 mm) of the month, scaled to measured wet days when given.
  Three quarters of wet days count as spoiled (assumption).
- Days are counted from monthly means by treating the daily high as normal about the monthly
  mean high, sigma = 0.8 + 0.18 × daily range + a latitude and season term (assumption).
- `climateScore` = 0.65 × min(1, comfortable/300) + 0.20 × (1 − min(1, stress days/150)) +
  0.15 × min(1, sunny/300) (assumption).

**Validation on station normals** (Wikipedia climate tables, mostly NOAA 1991 to 2020, read
through an automated page reader; wind always, and humidity and sun for four places, come from
the model because the tables lack them):

| Place | Comfortable | Hot stress | Cold stress | Sunny | Rainy | Score | Same, from the model |
|---|---|---|---|---|---|---|---|
| San Diego | 285 | 0 | 0 | 256 | 40 | 0.95 | 260 |
| Cape Town | 255 | 4 | 0 | 257 | 65 | 0.87 | 246 |
| Big Sur | 212 | 1 | 0 | 191 | 65 | 0.75 | 177 |
| Honolulu | 163 | 82 | 0 | 252 | 89 | 0.57 | 147 |
| Phoenix | 160 | 139 | 0 | 321 | 33 | 0.51 | 148 |
| Miami | 152 | 130 | 0 | 262 | 141 | 0.49 | 159 |
| La Paz, BCS | 146 | 187 | 0 | 258 | 27 | 0.45 | 203 |
| Amalfi coast (Salerno table) | 139 | 45 | 0 | 197 | 108 | 0.54 | 147 |
| Seattle | 113 | 1 | 13 | 170 | 156 | 0.51 | 55 |
| Boulder | 108 | 17 | 25 | 244 | 101 | 0.50 | 120 |
| Queenstown | 97 | 0 | 15 | 153 | 96 | 0.47 | 93 |
| Jackson Hole | 76 | 3 | 134 | 234 | 116 | 0.30 | 94 |

- Against published counts (order only; their rules differ): Kelly Norton's pleasant days put
  San Diego 183 > Phoenix 58 > Denver 37, and ours agree. Brettschneider's nice days give
  Seattle 78, Miami 53, Denver 52 with San Diego near the top. **7 of 8 pairwise orders agree;
  the miss is Miami above Seattle**: his dew-point cap removes most of Miami's year, ours keeps
  its winter.
- Honolulu's summer scores as humid heat. That matches Brettschneider's remark on Hawaii but
  will surprise people; it depends on the modelled wind.
- Built-in model against the stations: annual mean temperature off by 1.2 °C on average (worst
  3.4, the Amalfi coast: no knowledge of the warm Mediterranean); July 2.5 °C; annual rain
  within a factor of 1.45 on average, worst 3.5 (La Paz: it does not know Baja is desert; Big
  Sur's mountain rain is halved). Comfortable days from the model rank like those from real
  normals (Spearman 0.83), mean error 22 days; Seattle (55 against 113) is the worst.

## 4. Integration

```js
import { siteFromGrid, loadClimate, downscale, comfort, climateDesirability, sampleClimate, upsample } from './climate.js';
const site    = siteFromGrid(grid);                         // after the terrain is loaded
const normals = await loadClimate({ bbox: grid.bbox, site, signal }); // {source:'api'|'model'}
const fields  = downscale(grid, normals);
const out     = comfort(fields);
const C       = climateDesirability(grid, out);             // Float32Array(w*h), 0..1
```

In `computeDesirability`, add one term and its weight to the sum:
`v = (ww*near + W.view*view + W.seaView*seaView[i] + W.flat*flat + W.climate*C[i]) / (wsum + W.climate)`.
Suggested `W.climate = 0.8` (water is 1.5, sea view 0.8, view 0.7, flat 0.5), exposed as a
"Climate pull" dial. Interactions: on mild coasts climate and water pull the same way; on hot
coasts and by cold valley lakes they oppose, which is the point. Climate already penalises
altitude, so the existing "thin air" penalty above 1,400 m could be halved when this is on.
`C` blends the absolute score with its rank inside the map, so a uniformly good region still
has contrast; a flat climate adds none.

Data layers: `upsample(grid, out.cg, out.comfortableByMonth, month)` or any field. HUD:
`sampleClimate(fields, out, gx, gy)` gives the monthly series, counts, score and a reason such as
"mild sea breeze, 246 comfortable days, morning fog in summer". Show `normals.attribution`.
Run it in the worker: the fields are about 25 MB. Timing for a 2,000² terrain, whole year: about
250 ms on this machine (downscale 170, comfort 45, desirability 35).

## 5. Hazard flags

`hazards(fields, out)`, all coarse screens: `floodBand` (land under 5 m or 2 m within 10 km of
the sea, elevation only), `wildfire` (dry warm season × fuel × slope × wind, 0 to 1),
`extremeHeatDays`. A real layer needs tide, surge and sea-level scenarios on a metre-accurate
elevation model with defences; mapped fuels, ignition history and fire-weather days; and daily
temperature distributions rather than monthly means.

## 6. Verified and assumed

- **Verified by test**: each effect's sign and size on synthetic terrain; the lapse rate to
  0.001 °C; hand calculations of the index; parsing of both API formats on mocked responses;
  fallback, cache, timeout and abort; no NaN; determinism; timing.
- **Not verified**: any live API call, CORS on either host, POWER's rate limit, and whether
  POWER's field names and units match the mock (written from its documentation).
- **Assumed**: every coefficient in section 2, the sigma rule, the score weights, sea
  temperature, and the fixtures' site descriptors. Fixture values were not checked against the
  primary sources. The downscaled fields were not compared with any gridded climatology.
- **Known limits**: one regional value per map, so gradients come only from terrain; a map
  wider than about 200 km needs several reference points. Cells are about 500 m. Snow, storms,
  smoke, air quality and urban heat are absent.
