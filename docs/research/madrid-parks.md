# Madrid's park structure, as a target for the sim

Data: `src/data/madrid.js` (source ids match `MADRID.sources`). Researched 2026-12-04.

## Headline numbers

| Figure | Value | Source |
|---|---|---|
| Municipality | 604.46 km² | cifras2021 |
| Population (1 Jan 2026) | 3,497,277 | padron2026 |
| Urban area (estimate) | 416 km² | derived |
| City-maintained green (2017) | 5,779.9 ha, 9.6% of municipality, 18.26 m²/person | ficha |
| Including El Pardo and Soto de Viñuelas | 24,601 ha, 40.7%, 70.3 m²/person | ficha, guia, soto |
| Excluding Casa de Campo too | 4,057 ha, 10.2% of urban land, 11.6 m²/person | derived |
| Green spaces | 3,239 (2013), about 3,800 today | memoria2013, guia |
| Street trees | 295,010 (2014); 230,242 in the 2017 plan | anuario2015, arbolado |
| Streets with trees | 54% of streets; 1,120 km | diag |
| Madrid Río | 10 km, 121 ha, 35,963 trees | rio |
| Within 200 m walk of a green space ≥ 0.1 ha | 84.1% | diag |

## Size classes

| Class | Count | Typical ha | Per km² urban | Share of green | Spacing |
|---|---|---|---|---|---|
| Pocket (< 0.5 ha) | 2,360 | 0.16 | 5.67 | 6.5% | 0.42 km |
| Neighborhood (0.5–5) | 805 | 1.6 | 1.93 | 22.1% | 0.72 km |
| District (5–50) | 64 | 18.5 | 0.154 | 20.5% | 2.5 km |
| Urban (50–200) | 9 | 84 | 0.022 | 13.1% | 6.8 km |
| Metropolitan (> 200) | 2 | 1,096 | 0.005 | 37.8% | 14 km |

## How the derived figures were computed

- **Urban area**: municipality minus Monte de El Pardo (158.2 km²) and Soto de Viñuelas (about 30 km²).
- **Counts**: the city's 2013 histogram of maintained green zones (six bins), regrouped. The 74 zones over 5 ha were split using named parks; Valdebebas (470 ha, opened 2015) was added by hand.
- **Areas**: the histogram has no areas. Pocket and neighborhood areas are count × bin midpoint. District is 64 × the mean of 42 named parks. Urban and metropolitan are sums of named parks.
- **Check**: count × typical area gives 5,797 ha against the official 5,779.9 ha (residual −0.3%), or 13.9% of urban land. Shares sum to 1.
- **Spacing**: 1/√(parks per km²); pocket and neighborhood together, 0.36 km.
- **Excluding figures**: 5,779.9 ha minus Casa de Campo (1,722.6 ha), over 399 km².

## Recommended sim targets

Park share 0.10 of city land (0.14 if each ~400 km² keeps one Casa-de-Campo-scale park), split pocket 1%, neighborhood 3.2%, district 3%, urban 1.9%, metropolitan 1.2%. About 700 street trees per km², on roughly half of streets.

## What is uncertain

- No official built-up area was found; 416 km² still holds the airport and unbuilt land, so real densities are higher.
- The close area check is partly luck: the official total includes about 360 ha of planted streets and nurseries, so the classes overshoot parks alone by about 7%.
- Vintages are mixed (2013 to 2026). The per-zone open-data inventory could not be downloaded here, so the histogram is the published 2013 one.
- Official park areas disagree (Retiro 118 or 113.79 ha; none gives 125). Street-tree counts range from 230,000 to 295,000.
- Soto de Viñuelas' area is from Wikipedia only. A 300 m figure (about 43% near a park ≥ 1 ha) comes from a press report.
