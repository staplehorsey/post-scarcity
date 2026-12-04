// Settlement patterns. A pattern is one way of housing a share of the population on land:
// today there is one, the garden city of terraced towers. Each pin carries a `pattern` id;
// pins with different patterns never merge into one grid.
//
// The interface (all functions pure except createView):
//   id, label, blurb
//   estimate(scn)            -> { totalLandKm2, radiusKm, ... }   land this pattern needs for scn
//       scn = { population, sqftPerPerson, floorM2Total, avgFloors, platefM2, landPerTowerM2,
//               parkFraction, attractions, attractionDensity }
//   engine                   -> { workerUrl }  a module worker that takes { grid, sources, params }
//                               and posts progress / done { result } (see src/worker.js)
//   params(scn, ui)          -> the params object for that engine
//   summarize(result)        -> { people, landKm2, parkKm2, towers, builtM2, ... } for the stats card
//   createView(map, opts)    -> a layer object with add(), remove(), setTheme(), setOpacity(),
//                               bounds, attractions (see render.js CityView)
// See README "Roadmap: settlement patterns".
import { estimateDemand } from './growth.js';
import { CONFIG } from './config.js';

export const DEFAULT_PATTERN = 'garden-city';

const gardenCity = {
  id: 'garden-city',
  label: 'Garden city',
  blurb: 'Terraced towers among parks.',
  estimate: (scn) => estimateDemand(scn),
  engine: { module: './worker.js' },
  params(scn, ui) {
    return {
      avgFloors: scn.avgFloors, platefM2: scn.platefM2, landPerTowerM2: scn.landPerTowerM2,
      parkFraction: scn.parkFraction, linearParkShare: ui.linearParkShare, parkClassShares: ui.parkClassShares,
      attractions: scn.attractionDensity > 0, attractionDensity: scn.attractionDensity,
      skyline: ui.skyline,
      maxSlope: CONFIG.growth.maxSlope, maxElev: CONFIG.growth.maxElevM, bridgeCells: CONFIG.growth.bridgeCells, seed: ui.seed,
      sqftPerPerson: scn.sqftPerPerson, population: scn.population, floorM2Total: scn.floorM2Total,
      weights: { water: ui.water, view: ui.view, seaView: CONFIG.growth.seaViewPull * Math.min(2, (ui.water + ui.view) / 1.7), flat: CONFIG.growth.flatPull, noise: CONFIG.growth.noise },
    };
  },
  summarize: (result) => result.stats.total,
  createView: null, // set by app.js (render.js needs Leaflet, which Node tests do not have)
};

export const PATTERNS = { [gardenCity.id]: gardenCity };
export const getPattern = (id) => PATTERNS[id] || PATTERNS[DEFAULT_PATTERN];
export const patternId = (id) => (PATTERNS[id] ? id : DEFAULT_PATTERN);
