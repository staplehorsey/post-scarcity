// Registry of reference buildings. Add an id here (the file name without .js) and it appears on homes.html.
// Order is the order of the tabs.
//
// Each module is loaded on its own (load.js), so a building that is mid-edit (a syntax error, a helper that throws)
// is reported in `broken` and the others still load: check.mjs, the tests, the screenshot script and the page
// all keep working for the buildings that are whole.
import { loadBuildings } from './load.js';

export const BUILDING_IDS = ['sample', 'crescent', 'family', 'elder', 'playhouse', 'trefoil'];
const loaded = await loadBuildings(BUILDING_IDS);
export const buildings = loaded.buildings;
/** Buildings that could not be loaded: [{ id, error }]. */
export const broken = loaded.broken;
export default buildings;
