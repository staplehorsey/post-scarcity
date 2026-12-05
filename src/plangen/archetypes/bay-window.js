// The bay window home: for plots that bend twice at blunt corners (an octagon's side and its two neighbours, a blob's
// soft end). A blunt corner leaves a fan-shaped room, wide at the glass and narrow at the back, too wide-angled to cut
// into three; so each bend is one whole room. The sitting room takes one bend as a bay window with the table and the
// kitchen running on from it; the main bedroom takes the other bend; the children's rooms run on beyond the sitting room.
export default {
  id: 'bay-window', name: 'The bay window home',
  idea: 'Each bend of the facade is one room with windows round it: the sitting room in one bay, the main bedroom in the other; table, kitchen and a garden hall between.',
  households: ['family4', 'family3', 'family6', 'couple', 'single'], plots: ['end', 'corner'],
  // blunt bends only, 120 degrees or more inside (sharper ones make a bay room of 80 m2 or more; the corner archetypes take
  // those), and a middle long enough for table, door and suite
  // On a plot with one blunt corner (a blob's soft corner) the second bay window is not there: the main bedroom bay is an
  // ordinary bay (flat), with its stores behind it.
  fits: (p) => p.corners.every((c) => c.zone <= 1.2 * p.depth) && (p.corners.length === 1 || p.arms[1] >= 9.5),
  bays: [
    // the children's end, beyond the sitting room, behind a door off the library gallery
    { id: 'far', w: [3.8, 4.2, 6], rows: [
      { id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5, note: 'A door that shuts' },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 },
      { till: 'D', cols: [{ id: 'bath', type: 'bath', name: 'Bathroom', share: 2, when: (hh) => (hh.children || 0) >= 1 }, { id: 'laundry', type: 'utility', name: 'Laundry', share: 2, when: (hh) => !hh.children }, { id: 'backhall', type: 'hall', name: 'Back door', share: 1.4 }] }] },
    { id: 'kid1', optional: true, when: (hh) => (hh.children || 0) >= 1, w: [3.1, 3.8, 5], rows: [
      { id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 },
      { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
    { id: 'kid2', optional: true, when: (hh) => (hh.children || 0) >= 2, w: [3.1, 3.7, 4.6], rows: [
      { id: 'bed3', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'linen', type: 'storage', name: 'Linen', till: 'D' }] },
    { id: 'kid3', optional: true, when: (hh) => (hh.children || 0) >= 3, w: [3.1, 3.6, 4.4], rows: [
      { id: 'bed4', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'guest', optional: true, when: (hh) => (hh.children || 0) < 1, w: [3.1, 3.8, 5], rows: [
      { id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 },
      { id: 'shower', type: 'bath', name: 'Shower room', till: 'D' }] },
    // the first bend: the sitting room as a bay window, books behind it, the pantry in the point of the fan
    { id: 'bayA', corner: true, w: [0, 0, 0], rows: [
      { id: 'living', type: 'living', name: 'Sitting room', till: 7.5, note: 'A bay window: light from three sides' },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'table', w: [4.2, 5.6, 8], rows: [
      { id: 'dining', type: 'dining', name: 'The table', till: 7.5 },
      { id: 'kitchen', type: 'kitchen', name: 'Kitchen', till: 'D', note: 'Open to the table' }] },
    // the threshold: front door and WC on the corridor, a garden hall that looks out through the loggia
    { id: 'door', w: [3.6, 4.6, 7], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Supper outside', max: 7 },
      { id: 'hall', type: 'hall', name: 'Garden hall', till: 9.4, min: 1.8, note: 'The loggia straight ahead' },
      { till: 'D', cols: [{ id: 'wc', type: 'wc', name: 'WC', share: 0.8 }, { id: 'entry', type: 'entry', name: 'Entry', share: 1.4 }] }] },
    { id: 'suite', w: [2.6, 3.2, 4.4], rows: [
      { id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true, till: 4.8, note: 'A bath at the window' },
      { id: 'dressing', type: 'dressing', name: 'Dressing room', till: 'D' }] },
    // the second bend: the main bedroom as a bay window, cases and linen in the point of the fan
    { id: 'bayB', corner: true, w: [0, 0, 0],
      flat: { w: [3.6, 4.2, 5.2], rows: [
        { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5, note: 'The quiet end' },
        { till: 'D', cols: [{ id: 'linenB', type: 'storage', name: 'Cases and linen' }, { id: 'robeB', type: 'storage', name: 'Wardrobe store' }] }] },
      rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 6.8, note: 'Windows round the bed, a chair in the bay' },
      { id: 'linenB', type: 'storage', name: 'Cases and linen', till: 'D' }] },
    { id: 'retreat', optional: true, w: [2.6, 3.4, 4.6], rows: [
      { id: 'retreat', type: 'nook', name: 'Morning room', till: 7.5, note: 'Tea before anyone else is up' },
      { id: 'robe', type: 'storage', name: 'Linen press', till: 'D' }] },
    { id: 'writing', optional: true, w: [2.8, 3.4, 4.4], rows: [
      { id: 'writing', type: 'study', name: 'Writing room', till: 7.5, note: 'The quietest room in the house' },
      { id: 'archive', type: 'storage', name: 'Archive', till: 'D' }] },
  ],
  links: [
    ['entry', 'hall', 'opening', { w: 1.5 }], ['hall', 'wc', 'door'], ['hall', 'terrace', 'glazed'], ['hall', 'dining', 'opening', { w: 2.0, optional: true }], ['hall', 'kitchen', 'opening', { w: 1.2, optional: true }],
    ['dining', 'living', 'open'], ['dining', 'kitchen', 'open'], ['dining', 'terrace', 'glazed'],
    ['living', 'gallery', 'open'], ['gallery', 'kitchen', 'opening', { w: 1.2, optional: true }], ['kitchen', 'pantry', 'sliding'], ['gallery', 'pantry', 'sliding', { optional: true }],
    ['gallery', 'wing', 'door'], ['wing', 'bed2', 'door'], ['wing', 'laundry', 'sliding'], ['wing', 'bed3', 'door'], ['wing', 'linen', 'sliding'], ['wing', 'bed4', 'door'], ['wing', 'store', 'sliding'],
    ['wing', 'guest', 'door'], ['wing', 'shower', 'sliding'], ['wing', 'study', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'backhall', 'door'],
    ['hall', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['bed1', 'retreat', 'door'], ['dressing', 'linenB', 'sliding'], ['bed1', 'robeB', 'sliding'], ['retreat', 'robe', 'sliding'], ['retreat', 'writing', 'door'], ['writing', 'archive', 'sliding'],
  ],
  entry: 'entry', back: 'backhall',
};
