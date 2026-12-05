// The great room: kitchen, table and sitting are one open space from the window wall back to the front door;
// the bedrooms are a quiet wing behind a single door.
export default {
  id: 'great-room', name: 'The great room',
  idea: 'One open room for cooking, eating and sitting, the whole depth of the home; a closed bedroom wing behind one door off the entry.',
  households: ['family3', 'family4', 'family6', 'couple', 'single'], plots: ['single'],
  bays: [
    { id: 'main', w: [4.6, 5.4, 6.6], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5, note: 'The quiet end' },
      { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'kid4', optional: true, w: [3.1, 3.6, 4.3], when: (hh) => (hh.children || 0) >= 4, rows: [{ id: 'bed5', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid3', optional: true, w: [3.1, 3.6, 4.3], when: (hh) => (hh.children || 0) >= 3, rows: [{ id: 'bed4', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid2', optional: true, w: [3.1, 3.7, 4.4], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed3', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid1', w: [3.1, 3.8, 4.6], when: (hh) => (hh.children || 0) >= 1, rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'study', optional: true, w: [3.05, 3.5, 4.6], rows: [{ id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5, note: 'A door that shuts' }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
    { id: 'great', w: [9.6, 12.5, 17], rows: [
      { till: 7.5, cols: [{ id: 'living', type: 'living', name: 'Sitting end', share: 1.3, note: 'The long view' }, { id: 'dining', type: 'dining', name: 'The table', share: 1 }] },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 0.8 }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.5, note: 'Open to the table' }] }] },
    { id: 'loggia', w: [3.3, 4.4, 8], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Supper outside' },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.8 },
      { till: 'D', cols: [{ id: 'pantry', type: 'pantry', name: 'Pantry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'living', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.8 }], ['kitchen', 'dining', 'open'], ['living', 'dining', 'open'],
    ['entry', 'wing', 'door'], ['wing', 'study', 'door'], ['wing', 'laundry', 'sliding'], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'bed3', 'door'], ['wing', 'store', 'sliding'],
    ['wing', 'bed4', 'door'], ['wing', 'bed5', 'door'], ['wing', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['dining', 'terrace', 'glazed'], ['garden', 'terrace', 'glazed'], ['dining', 'garden', 'opening', { w: 1.5 }], ['kitchen', 'pantry', 'sliding'], ['pantry', 'backhall', 'sliding'], ['garden', 'backhall', 'door'],
  ],
  entry: 'entry', back: 'backhall',
};
