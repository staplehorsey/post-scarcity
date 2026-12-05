// The enfilade: the rooms open into one another along the window wall through wide sliding walls, on one axis by the
// glass; no corridor on the window side. Behind the day rooms the library gallery is open along them (their walking
// zone, books on the back wall); behind the bedrooms a short bedroom hall with a door.
export default {
  id: 'enfilade', name: 'The enfilade',
  idea: 'Room after room along the windows on one axis, sliding walls between; slide them back and it is one space 30 m long.',
  households: ['couple', 'single', 'family3'], plots: ['single'],
  bays: [
    { id: 'bed', w: [4.4, 5.2, 6.4], rows: [{ id: 'bed1', type: 'bedroom', name: 'Bedroom', main: true, till: 7.5 }, { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'kid', w: [3.2, 3.9, 4.8], when: (hh) => (hh.children || 0) >= 1, rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'bedhall', type: 'hall', name: 'Bedroom hall', till: 9.85 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'study', w: [3.4, 4.2, 6], rows: [{ id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5 }, { id: 'bedhall', type: 'hall', name: 'Bedroom hall', till: 9.85 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'sit', w: [5.6, 7, 9.5], rows: [{ id: 'living', type: 'living', name: 'Sitting room', till: 7.5 }, { id: 'libhall', type: 'hall', name: 'Library gallery', till: 9.85, note: 'Books on the long wall' }, { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 1.5 }, { id: 'cloaks', type: 'storage', name: 'Coats and boots' }] }] },
    { id: 'log', w: [3.3, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia', max: 5.5 }, { id: 'winter', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 2.0, note: 'A chair between the rooms and the loggia' }, { id: 'libhall', type: 'hall', name: 'Library gallery', till: 9.85 }, { id: 'wc', type: 'wc', name: 'WC', till: 'D' }] },
    { id: 'dine', w: [4.2, 5, 7], rows: [{ id: 'dining', type: 'dining', name: 'Dining room', till: 7.5 }, { id: 'libhall', type: 'hall', name: 'Library gallery', till: 9.85 }, { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'cook', w: [4.2, 5, 7.5], rows: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen', till: 7.5 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'libhall', 'opening'], ['entry', 'cloaks', 'sliding'], ['libhall', 'living', 'open'], ['living', 'study', 'sliding', { w: 1.8, at: 0.25 }], ['study', 'bed2', 'sliding', { w: 1.2, at: 0.25 }], ['study', 'bed1', 'sliding', { w: 1.2, at: 0.25, optional: true }], ['bed2', 'bed1', 'sliding', { w: 1.0, at: 0.25, optional: true }],
    ['libhall', 'bedhall', 'door'], ['bedhall', 'study', 'door'], ['bedhall', 'bed2', 'door'], ['bedhall', 'bath', 'sliding'], ['bedhall', 'store', 'sliding'], ['bedhall', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['living', 'terrace', 'glazed'], ['dining', 'terrace', 'glazed'], ['winter', 'terrace', 'glazed'], ['libhall', 'winter', 'opening', { w: 1.5 }], ['living', 'winter', 'opening', { w: 2.0, optional: true }], ['winter', 'dining', 'opening', { w: 2.0, optional: true }],
    ['libhall', 'dining', 'open'], ['libhall', 'wc', 'sliding'], ['libhall', 'pantry', 'sliding'], ['dining', 'kitchen', 'open'], ['kitchen', 'laundry', 'sliding'], ['kitchen', 'backhall', 'door'], ['libhall', 'backhall', 'opening', { w: 1.2, optional: true }],
  ],
  entry: 'entry', back: 'backhall',
};
