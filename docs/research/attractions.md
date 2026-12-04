# Large recreation: catalog and arithmetic

Data: `src/data/attractions.js` (sources in `ATTRACTION_SOURCES`, all opened 2026-12-04).

**Per-capita rule.** The city holds the whole US population (341.8 M), so today's rate applied
to the city returns today's US count. The sim shows a smattering of flagship-size instances:
`share = simCount / US count`.

| Type | US today (proxy) | 1 per … people | Sim count | Share | Footprint ha | Basis |
|---|---|---|---|---|---|---|
| Safari park | 229 AZA facilities | 1.49 M | 6 | 2.6% | 1,450 | San Diego Safari Park (728 ha) ×2 |
| Theme park resort | 1,273 parks (BLS 2023) | 268,000 | 6 | 0.5% | 1,200 | 4 Magic Kingdoms (43 ha) plus buffer; 1/9 of Disney World |
| Garden under glass | ~500 APGA gardens | 684,000 | 24 | 4.8% | 260 | Kew (132 ha) ×2 |
| Aquarium, marine lagoon | 65 AZA aquariums | 5.26 M | 12 | 18% | 120 | Georgia Aquarium halls ×4 plus 100 ha lagoon |
| Surf lagoon, city beach | 1,222 waterparks (US+Canada) | 280,000 | 40 | 3.3% | 80 | The Wave site (28 ha) ×3 |
| Rewilded reserve | 101 urban refuges | 3.38 M | 3 | 3.0% | 3,200 | half of Rocky Mountain Arsenal |
| Stadium, festival grounds | 30 NFL stadiums | 11.4 M | 10 | 33% | 300 | SoFi district (121 ha) ×2.5 |
| Observatory, dark sky | ~99 DarkSky places | 3.45 M | 4 | 4.0% | 1,200 | Griffith Park scale |
| Climbing, canyon park | ~700 climbing gyms | 488,000 | 8 | 1.1% | 500 | US National Whitewater Center |
| Underground ski (stub) | 492 ski areas | 695,000 | 3 | 0.6% | 40 | surface portal only |
| Hot-spring baths | 1,702 thermal springs | 201,000 | 30 | 1.8% | 45 | Therme Erding |
| Quarry amphitheater | no count found | n/a | 12 | n/a | 60 | Dalhalla quarry plus woods |
| Sculpture park | ~257 listed | 1.33 M | 12 | 4.7% | 200 | Storm King |
| Greenway loop | 2,423 rail-trails | 141,000 | 5 | 0.2% | 600 | 60 km × 100 m; BeltLine ×1.7 |

**Land.** Total 55,770 ha = 557.7 km² = 4.81% of 11,600 km², under the 6% ceiling. To stay
there, the safari park was cut from Safari Park ×4 to ×2, the reserve from the full Arsenal
size to half, and theme resorts from 8 to 6. 

**Annual visits today** (where a source gives them): AZA 209 M (all members, 12 countries);
public gardens 134.6 M; wildlife refuges 67.0 M (all 570+ refuges); ski areas 61.5 M;
NFL regular season 18.8 M; theme parks about 300 M (IAAPA forecast, North America, 2024).

**Caveats.**
- Proxies are loose: thermal springs are natural springs, not bath houses; gyms stand in for
  canyon parks, waterparks for surf lagoons; sculpture and dark-sky counts were tallied from
  Wikipedia lists.
- Walt Disney World is about 27,000 acres on Wikipedia, not 25,000. Red Rocks Park is 659 acres
  (landmarked); 738 acres was not confirmed.
- Missing figures are `null` in the data. Most areas come from Wikipedia; operator pages
  confirmed Safari Park, Storm King and Tropical Islands.
