// The family split: the front door is in the middle; one side is the loud half (kitchen, table, playroom, the door to
// the loggia), the other the quiet half (sitting room with a door that shuts, then the bedrooms).
export default {
  id: 'family-split', name: 'The family split',
  idea: 'Loud half and quiet half either side of the entry: homework and play by the kitchen, a sitting room you can shut, bedrooms beyond it.',
  households: ['family3', 'family4', 'family6'], plots: ['single'],
  bays: [
    { id: 'main', w: [4.6, 5.2, 6.2], rows: [{ id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5 }, { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'kid4', optional: true, w: [3.1, 3.5, 4.2], when: (hh) => (hh.children || 0) >= 4, rows: [{ id: 'bed5', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Quiet hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid3', optional: true, w: [3.1, 3.5, 4.2], when: (hh) => (hh.children || 0) >= 3, rows: [{ id: 'bed4', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Quiet hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid2', optional: true, w: [3.1, 3.6, 4.4], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed3', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Quiet hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid1', w: [3.1, 3.7, 4.6], rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Quiet hall', till: 9 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'sit', w: [4.6, 5.6, 7.5], rows: [{ id: 'living', type: 'living', name: 'Sitting room', till: 7.5, note: 'The grown-up room' }, { id: 'quiet', type: 'hall', name: 'Quiet hall', till: 9 }, { id: 'entry', type: 'entry', name: 'Entry', till: 'D', note: 'Bags, boots, the pram' }] },
    { id: 'cook', w: [7.6, 9.2, 13], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table', share: 1.1, note: 'Homework happens here' }, { id: 'play', type: 'playroom', name: 'Play corner', share: 0.9, note: 'In sight of the kitchen' }] },
      { till: 'D', cols: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.5 }, { id: 'laundry', type: 'utility', name: 'Laundry', share: 0.7 }] }] },
    { id: 'loggia', w: [3.3, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia', note: 'Loud is fine out here' }, { id: 'mud', type: 'nook', name: 'Den', till: 7.5, optional: true, min: 1.8 }, { till: 'D', cols: [{ id: 'pantry', type: 'pantry', name: 'Pantry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'kitchen', 'opening', { w: 1.8 }], ['kitchen', 'dining', 'open'], ['dining', 'play', 'open'], ['kitchen', 'play', 'open', { optional: true }], ['entry', 'quiet', 'door'], ['quiet', 'living', 'double'], ['living', 'dining', 'sliding', { w: 1.8 }],
    ['quiet', 'bed2', 'door'], ['quiet', 'bath', 'sliding'], ['quiet', 'bed3', 'door'], ['quiet', 'store', 'sliding'], ['quiet', 'bed4', 'door'], ['quiet', 'bed5', 'door'], ['quiet', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['play', 'terrace', 'glazed'], ['mud', 'terrace', 'glazed'], ['play', 'mud', 'opening', { w: 1.5 }], ['kitchen', 'laundry', 'sliding'], ['laundry', 'pantry', 'sliding', { optional: true }], ['laundry', 'backhall', 'door', { optional: true }], ['mud', 'backhall', 'door'], ['mud', 'pantry', 'sliding', { optional: true }],
  ],
  entry: 'entry', back: 'backhall',
};
