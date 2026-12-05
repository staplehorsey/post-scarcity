// The corner great room: the whole corner of the building is one open L, sitting in the corner with windows two ways,
// the table on one side, the kitchen on the other, books round the inside of the L. A bedroom wing down each arm.
export default {
  id: 'great-corner', name: 'The corner great room',
  idea: 'The corner of the building as one room lit from two sides, kitchen at its heart; parents down one arm, children down the other.',
  households: ['family3', 'family4', 'family6', 'couple', 'single'], plots: ['corner'],
  fits: (p) => Math.min(p.arms[0], p.arms[1]) >= 7,
  bays: [
    { id: 'main', w: [4.4, 5.2, 7.5], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5 },
      { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'entry', w: [3.6, 5.2, 8], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Morning coffee' },
      { id: 'garden', type: 'study', name: 'Garden room', till: 7.5, optional: true, min: 2.4 },
      { id: 'hallA', type: 'hall', name: 'Hall', till: 9 },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 1.3 }, { id: 'cloaks', type: 'storage', name: 'Cloaks and bikes' }] }] },
    { id: 'corner', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'Light from two sides' }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', note: 'Cook looking out' }] },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9, note: 'Books round the inside of the corner' },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'kid1', w: [3.1, 3.8, 5.5], rows: [{ id: 'bed2', type: 'bedroom', name: 'Bedroom', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'kid2', optional: true, w: [3.1, 3.7, 4.6], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed3', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid3', optional: true, w: [3.1, 3.6, 4.4], when: (hh) => (hh.children || 0) >= 3, rows: [{ id: 'bed4', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid4', optional: true, w: [3.1, 3.6, 4.4], when: (hh) => (hh.children || 0) >= 4, rows: [{ id: 'bed5', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'end', w: [3.05, 3.6, 6], rows: [{ id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5 }, { id: 'hallB', type: 'hall', name: 'Bedroom hall', till: 9 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'hallA', 'opening'], ['hallA', 'gallery', 'opening', { w: 1.5 }], ['gallery', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['gallery', 'pantry', 'sliding'], ['dining', 'living', 'open'], ['living', 'kitchen', 'open'],
    ['hallA', 'cloaks', 'sliding'], ['hallA', 'garden', 'door'], ['garden', 'terrace', 'glazed'], ['dining', 'terrace', 'glazed'], ['hallA', 'terrace', 'glazed', { optional: true }],
    ['hallA', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['gallery', 'hallB', 'door'], ['hallB', 'bed2', 'door'], ['hallB', 'bath', 'sliding'], ['hallB', 'bed3', 'door'], ['hallB', 'store', 'sliding'], ['hallB', 'bed4', 'door'], ['hallB', 'bed5', 'door'],
    ['hallB', 'study', 'door'], ['hallB', 'laundry', 'sliding'], ['hallB', 'backhall', 'opening', { w: 1.2 }],
  ],
  entry: 'entry', back: 'backhall',
};
