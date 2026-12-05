// plangen archetypes: the library. Add a file, import it here, and it is in the running (see docs/research/plangen-archetypes.md).
import great_room from './great-room.js';
import great_corner from './great-corner.js';
import courtyard from './courtyard.js';
import loft from './loft.js';
import enfilade from './enfilade.js';
import family_split from './family-split.js';
import studio_home from './studio-home.js';
import two_wing from './two-wing.js';
import elder_loop from './elder-loop.js';
import prow from './prow.js';
import headland from './headland.js';
import through_home from './through-home.js'; // gallery access: in by a porch beside the kitchen, straight through to the garden
import terrace_home from './terrace-home.js'; // stepped tiers: every living room opens on to the roof garden
import wing_tip from './wing-tip.js'; // corner designer: the end of a short-tipped wing, entered at the end of the corridor
import bay_window from './bay-window.js'; // blunt-corner designer: an end plot that bends twice at blunt corners, a room in each bay
import fan from './fan.js'; // blunt-corner designer: curved plots (drums, blobs), rooms fanning out from an entry court

export const ARCHETYPES = [great_room, great_corner, courtyard, loft, enfilade, family_split, studio_home, two_wing, elder_loop, prow, headland];
ARCHETYPES.push(through_home, terrace_home);
ARCHETYPES.push(wing_tip); // wing ends with a short tip (Y, T, U, trefoil): the front door at the end of the corridor
ARCHETYPES.push(bay_window, fan); // blunt corners and curved plots: octagons, drums, blobs
export const archetypeById = (id) => ARCHETYPES.find((a) => a.id === id) || null;
