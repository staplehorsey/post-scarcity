# Breckenridge, underground

What it takes to rebuild the whole of Breckenridge Ski Resort beneath a flat city. Data:
`src/data/breckenridge.js`. Check: `node tests/breck.test.mjs`. Sources accessed 2026-12-04.

## The real mountain

2,908 skiable acres (11.77 km²), 187 trails, 35 lifts, five peaks. Base 9,600 ft (2,926 m),
summit 12,998 ft (3,962 m), top lift 12,840 ft. Vertical 3,398 ft = **1,035.7 m**. The official
2012 fact sheet gives 2.9 mi east–west (4.67 km) and 2.3 mi north–south; Peak 6 (2013) stretches
that to about 5.2 km, so the bounding box is ≈ 24.3 km². Comfortable carrying capacity is 16,170
guests (US Forest Service).

Run list: 187 named runs plus 4 terrain parks, against the official 187. No per-run length or
vertical could be verified, so all are null.

## Derivation

**1. Depth.** Visitors enter above the summit and ski down into the ground.

- summit floor = rock cover + clear height = 60 + 50 = **110 m**
- base floor = 110 + 1,035.7 = **1,146 m (3,759 ft)**
- total = base floor + 30 m sump = **1,176 m (3,857 ft)**

**2. Geometry.** Option A, one inclined hall following the terrain, supported by rock pillars.

- open (excavated) plan = 11.77 km² × 1.15 = 13.53 km²
- clear span 60 m (Gjøvik Olympic Cavern Hall spans 61 m)
- pillar share = ρ g z / σ_allow, with ρ = 2,700 kg/m³, σ_allow = 60 MPa. At the mean crown depth
  z = 60 + 1,035.7/2 = 578 m: 15.3 / 60 = **25.5%**. At the deepest crown (1,096 m): 48.4%.
- pillar width w = span × r / (1 − r), r = √share → 61 m; spacing 121 m; about 1,240 pillars
- gross footprint = 13.53 / (1 − 0.255) = **18.2 km²**, inside the real 24.3 km² box

Option B, one 60 × 30 m gallery per run: 153 km × 60 × 30 = 275 Mm³ over 9.2 km². It is 40% of
the volume but cannot hold the bowls (40% of the terrain is above treeline). **Recommended: A**,
with pillars dressed as the forest islands and cliff bands between runs.

**3. Volume.** 13.53 km² × 50 m = 676.7 Mm³, plus access (4 inclined tunnels of 4.81 km × 60 m²
and 8 shafts of 1,176 m × π·5² m²) = 1.9 Mm³ → **679 Mm³** (range 471–1,087). Rock = × 2.7 =
**1.83 Gt**. Time: 12.2 years at Bingham Canyon's rate (410,000 t/day) to 68 years at Kiruna's
(26.9 Mt/yr).

**4. Rock heat.** T(z) = 12 °C + 27.5 °C/km × z → **43.5 °C** at the base floor, 29.3 °C at the
mean floor depth. The hall is held at −3 °C. The steady geothermal flux (65 mW/m² × 18.2 km²)
is only 1.2 MW; the real load is the warm rock cooling down:

q = k ΔT / √(π α t), k = 3 W/m/K, α = k/(ρc) = 1.39 × 10⁻⁶ m²/s, ΔT = 32.3 K

over 42.2 km² of floor, roof and pillar wall: 348 MW in year 1, **110 MW in year 10**, 64 MW in
year 30.

**5. Light.** 2,000 lux × 13.53 km² / (172 lm/W × 0.7) = **225 MW** (112 MW at 1,000 lux; 2,250
MW at 20,000 lux).

**6. People and machines.** 16,170 × 300 W = 4.9 MW. Lifts: 10,726 hp installed = 8.0 MW × 0.6 =
4.8 MW. Fresh air 16,170 × 10 L/s = 162 m³/s; cooling it × 1.2 kg/m³ × 35 kJ/kg = 6.8 MW; fans
0.7 MW. Hoisting 8,085 people/h up 1,146 m = 3.2 MW.

**7. Snow.** 11.77 km² × 1.0 m × 450 kg/m³ = **5.30 Mt** = 5.30 Mm³ of water. Top-up at Ski
Dubai's rate (35 t/night over 22,500 m²) = **6.68 Mt/yr**, nearly all recycled melt. Making it
removes 382 kJ/kg → 80.9 MW.

**8. Power.** Open 12 h a day (duty 0.5).

- heat load = 110 + 80.9 + 0.5 × (225 + 4.9 + 4.8 + 6.8) = 312 MW
- refrigeration = 312 / COP 3 = **104 MW** electric
- total while open = 225 + 104 + 4.8 + 3.2 + 0.7 = **337 MW**
- annual = (0.5 × 233.4 + 103.9) × 8,760 h = **1,930 GWh**

**9. Demand.** Same daily crowding as the real resort, no off-season: 1,600,750 / 200 × 365 =
2.92 million visits/yr (662 kWh each). US skier visits were 61.5 million in 2024–25, so a city
of 341.8 million needs 61.5 / 2.92 = **21** of these (10 if full every day), about 7 GW.

## Results

| Quantity | Value | Range |
|---|---|---|
| Depth to base-lodge floor | 1,146 m (3,759 ft) | fixed by the vertical |
| Total excavation depth | 1,176 m (3,857 ft) | |
| Hall footprint / open area | 18.2 / 13.5 km² | |
| Clear height, span, pillar share | 50 m, 60 m, 25.5% | 16–48% with depth |
| Excavated volume | 679 Mm³ | 471–1,087 |
| Rock removed | 1.83 Gt | |
| Excavation time | | 12–68 years |
| Rock temperature at base | 43.5 °C | |
| Rock heat, year 10 | 110 MW | 64–348 |
| Lighting | 225 MW | 112–2,250 |
| Refrigeration (electric) | 104 MW | |
| Total power / energy | 337 MW / 1,930 GWh a year | 0.2–2.7 GW |
| Snow stock / annual top-up | 5.30 Mt / 6.68 Mt | |
| Skiers at once / per year | 16,170 / 2.92 million | to 5.9 million |
| Needed for the megacity | 21 | 10–21 |

Scale: 1.4 Burj Khalifas deep, 0.3 of Mponeng; 65 Gotthard Base Tunnels of rock; 261 Great
Pyramids; 71 Sarawak Chambers; 883 Ski Dubais of snow; 7 years of the real resort's snowmaking
water.

## Verified versus assumed

**Verified (page opened):** acreage, trail and lift counts, elevations, east–west extent, CCC,
lift table (Liftblog), run names and ratings (resort status page 2022, skirun.org), 2012–13
skier visits, NSAA 61.5 million, snowmaking water, Gjøvik, Sarawak, Mponeng, Gotthard, Kiruna,
Bingham, Kola, Great Pyramid, Hongyancun, Burj Khalifa, geothermal gradient and heat flow, Ski
Dubai area and snow, overcast-day lux, LED efficacy.

**Assumed:** rock cover, clear height, 15% extra area, 60 MPa pillar stress, rock properties,
12 °C ground temperature, year-10 design point, 2,000 lux, light utilisation, metabolic rate,
lift load factor, ventilation rate and enthalpy, snow depth and density, COP, 12-hour day,
north–south extent with Peak 6, four of five base coordinates.

**Not found:** per-run lengths and verticals; current skier visits; any published energy use
for an indoor slope, so the power figure has no real-world cross-check.
