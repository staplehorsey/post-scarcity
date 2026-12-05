// The studio home: a workshop or studio by the front door, with its own door to the corridor so people can come to
// it without coming into the home; the home behind it round an open kitchen and sitting room.
export default {
  id: 'studio-home', name: 'The studio home',
  idea: 'Work at the front door: a big workroom with its own door to the landing, and the home beyond a single door.',
  households: ['single', 'couple', 'family3'], plots: ['single'],
  bays: [
    { id: 'work', w: [6, 7.4, 10], rows: [{ id: 'studio', type: 'studio', name: 'Studio', till: 7.5, note: 'Neighbours bring a chair to mend' }, { till: 'D', cols: [{ id: 'workdoor', type: 'hall', name: 'Studio door' }, { id: 'store', type: 'storage', name: 'Materials store' }] }] },
    { id: 'live', w: [10, 12.5, 17], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table', share: 1 }, { id: 'living', type: 'living', name: 'Sitting room', share: 1.3 }] },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 0.8 }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.4 }, { id: 'wc', type: 'wc', name: 'WC', share: 0.45 }] }] },
    { id: 'loggia', w: [3.3, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia' }, { id: 'snug', type: 'nook', name: 'Snug', till: 7.5, optional: true, min: 1.8 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9, optional: true }, { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
    { id: 'kid', w: [3.2, 3.9, 4.8], when: (hh) => (hh.children || 0) >= 1, rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'guest', w: [3.1, 3.8, 5.5], rows: [{ id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 }, { id: 'linen', type: 'storage', name: 'Linen', till: 'D' }] },
    { id: 'main', w: [4.6, 5.3, 6.6], rows: [{ id: 'bed1', type: 'bedroom', name: 'Bedroom', main: true, till: 7.5 }, { till: 'D', cols: [{ id: 'dressing', type: 'dressing', name: 'Dressing room' }, { id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }] }] },
  ],
  links: [
    ['entry', 'dining', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.5 }], ['kitchen', 'living', 'open'], ['dining', 'living', 'open'], ['entry', 'studio', 'door', { optional: true }], ['dining', 'studio', 'double'], ['studio', 'workdoor', 'opening', { w: 1.2 }], ['studio', 'store', 'sliding'],
    ['kitchen', 'wc', 'sliding', { optional: true }], ['living', 'terrace', 'glazed'], ['snug', 'terrace', 'glazed'], ['living', 'snug', 'opening', { w: 1.5 }], ['wc', 'wing', 'sliding', { optional: true }], ['kitchen', 'wing', 'door', { optional: true }], ['living', 'wing', 'door', { optional: true }], ['snug', 'wing', 'door', { optional: true }],
    ['wing', 'laundry', 'sliding'], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'guest', 'door'], ['wing', 'linen', 'sliding'], ['wing', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
  ],
  entry: 'entry', back: 'workdoor',
};
