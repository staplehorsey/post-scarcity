// The loft: one big volume the full depth of the plot, a freestanding wet core in it, a sleeping alcove behind a
// sliding wall, and a workshop at the far end.
export default {
  id: 'loft', name: 'The loft',
  idea: 'One room for almost everything, with a bathroom-and-store core standing free in it; only the sleeping alcove and the bath close.',
  households: ['single', 'couple'], plots: ['single'],
  bays: [
    { id: 'work', w: [5.4, 6.6, 9], rows: [{ id: 'studio', type: 'studio', name: 'Workroom', till: 7.5, note: 'Work that stays out on the table' }, { id: 'workhall', type: 'hall', name: 'Lobby', till: 9 }, { till: 'D', cols: [{ id: 'store', type: 'storage', name: 'Materials store' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
    { id: 'big', w: [12, 15, 20], rows: [
      { till: 7.5, cols: [{ id: 'living', type: 'living', name: 'The big room', share: 1.5, note: 'Everything happens here' }, { id: 'dining', type: 'dining', name: 'The table', share: 1 }] },
      { till: 'D', cols: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.3 }, { id: 'core', type: 'bath', name: 'Bath house', share: 0.8, note: 'The core: bath, shower, WC' }, { id: 'entry', type: 'entry', name: 'Entry', share: 0.8 }] }] },
    { id: 'loggia', w: [3.3, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia' }, { id: 'winter', type: 'wintergarden', name: 'Winter garden', till: 7.5, optional: true, min: 2.0 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'sleep', w: [4.4, 5.2, 7], rows: [{ id: 'bed1', type: 'bedroom', name: 'Sleeping alcove', main: true, till: 7.5, note: 'Behind a sliding wall' }, { till: 'D', cols: [{ id: 'linen', type: 'storage', name: 'Linen and luggage' }, { id: 'guest', type: 'nook', name: 'Reading nook' }] }] },
  ],
  links: [
    ['entry', 'dining', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.2, optional: true }], ['living', 'dining', 'open'], ['kitchen', 'living', 'open'], ['kitchen', 'core', 'sliding'], ['dining', 'core', 'sliding', { optional: true }],
    ['living', 'studio', 'double'], ['kitchen', 'workhall', 'door'], ['workhall', 'studio', 'opening', { w: 1.5 }], ['workhall', 'store', 'sliding'], ['workhall', 'backhall', 'opening', { w: 1.2 }],
    ['dining', 'terrace', 'glazed'], ['winter', 'terrace', 'glazed'], ['dining', 'winter', 'opening', { w: 1.5 }], ['bed1', 'terrace', 'glazed', { w: 1.5 }], ['winter', 'bed1', 'sliding', { w: 1.6 }], ['entry', 'laundry', 'sliding'], ['dressing', 'bed1', 'sliding', { optional: true }], ['dressing', 'winter', 'sliding', { optional: true }],
    ['dressing', 'linen', 'sliding'], ['bed1', 'guest', 'opening', { w: 1.4 }],
  ],
  entry: 'entry', back: 'backhall',
};
