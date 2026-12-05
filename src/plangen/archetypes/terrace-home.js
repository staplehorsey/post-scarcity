// The terrace home: for the stepped tiers, where the roof of the floor below is a deep planted terrace in front of the
// window wall. The sitting room and the table take the corner, the kitchen is next to them, and every one of them has
// glass doors on to the roof garden, so supper and a long afternoon spill outside; a covered loggia beside the kitchen is
// the outdoor room for rain. The front door is behind the loggia, and the bedrooms run on down the arm behind a second
// door, the main bedroom last.
//
// `deck` is read by the proposed engine change (see docs and the report): on a stepped tier the engine adds the roof
// garden as an outdoor room in front of the facade and joins it with glazed doors to the rooms listed in `from`. Until
// then the archetype fits as an ordinary corner home and the loggia is its outdoor room.
export default {
  id: 'terrace-home', name: 'The terrace home',
  idea: 'Kitchen, sitting room and table round the corner, all with glass doors on to the roof garden; the front door behind the loggia, the bedrooms down the arm behind a second door.',
  households: ['couple', 'family3', 'single', 'family4', 'family6'], plots: ['corner'],
  fits: (p) => Math.min(p.arms[0], p.arms[1]) < 10.5 && (p.deck === undefined || p.deck > 0),
  deck: { from: ['living', 'dining', 'kitchen', 'garden', 'snug', 'bed1'], name: 'Roof garden', note: 'The roof of the floor below, planted' },
  bays: [
    { id: 'snug', optional: true, w: [3.2, 4, 6.4], rows: [{ id: 'snug', type: 'nook', name: 'Family room', till: 7.5, note: 'A door to shut on the noise' }, { id: 'gallery', type: 'hall', name: 'Garden hall', till: 9.75 }, { id: 'cellar', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'corner', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen', note: 'Glass doors to the herbs' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'Garden on two sides' }, { id: 'dining', type: 'dining', name: 'The table', note: 'Supper spills outside' }] },
      { id: 'gallery', type: 'hall', name: 'Garden hall', till: 9.75, note: 'Books and boots' },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'loggia', w: [4.2, 5.2, 12], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'The roof garden under cover' },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.8 },
      { id: 'hall', type: 'hall', name: 'Hall', till: 9.75 },
      { till: 'D', cols: [{ id: 'wc', type: 'wc', name: 'WC', share: 0.8, note: 'Near the table' }, { id: 'entry', type: 'entry', name: 'Entry', share: 1.4 }, { id: 'cloaks', type: 'storage', name: 'Coats and garden boots', share: 0.8 }] }] },
    { id: 'kid1', when: (hh) => (hh.children || 0) >= 1, w: [3.1, 3.8, 5], rows: [{ id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'kid2', optional: true, when: (hh) => (hh.children || 0) >= 2, w: [3.1, 3.7, 4.6], rows: [{ id: 'bed3', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'linen', type: 'storage', name: 'Linen', till: 'D' }] },
    { id: 'kid3', optional: true, when: (hh) => (hh.children || 0) >= 3, w: [3.1, 3.6, 4.4], rows: [{ id: 'bed4', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'guest', optional: true, when: (hh) => (hh.children || 0) < 2, w: [3.2, 4, 5.5], rows: [{ id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'shower', type: 'bath', name: 'Shower room', till: 'D' }] },
    { id: 'far', w: [3.05, 3.6, 6], rows: [{ id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5, note: 'A door that shuts' }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
    { id: 'main', w: [4.4, 5.2, 7.5], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5, note: 'The quiet end; planters before the glass' },
      { till: 'D', cols: [{ id: 'dressing', type: 'dressing', name: 'Dressing room', share: 1.4, note: 'Linen and cases too' }, { id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }] }] },
  ],
  links: [
    ['entry', 'hall', 'opening', { w: 1.5 }], ['entry', 'cloaks', 'sliding'], ['hall', 'garden', 'opening', { w: 1.5 }], ['hall', 'gallery', 'opening', { w: 1.5 }],
    ['gallery', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['living', 'dining', 'open'], ['living', 'kitchen', 'open'],
    ['gallery', 'pantry', 'sliding'], ['hall', 'wc', 'sliding'], ['gallery', 'snug', 'door'], ['gallery', 'cellar', 'sliding'], ['snug', 'kitchen', 'opening', { w: 1.5, optional: true }],
    ['dining', 'terrace', 'glazed'], ['garden', 'terrace', 'glazed'], ['dining', 'garden', 'opening', { w: 1.5, optional: true }], ['hall', 'terrace', 'glazed', { optional: true }],
    ['hall', 'hallB', 'door'], ['hallB', 'bed2', 'door'], ['hallB', 'bath', 'sliding'], ['hallB', 'bed3', 'door'], ['hallB', 'linen', 'sliding'], ['hallB', 'bed4', 'door'], ['hallB', 'store', 'sliding'],
    ['hallB', 'guest', 'door'], ['hallB', 'shower', 'sliding'], ['hallB', 'study', 'door'], ['hallB', 'laundry', 'sliding'], ['hallB', 'backhall', 'opening', { w: 1.2 }],
    ['hallB', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
  ],
  entry: 'entry', back: 'backhall',
};
