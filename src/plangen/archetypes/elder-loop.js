// The step-free loop: for older residents. Bed, bathroom, kitchen and sitting room are one short level circuit with
// wide openings and no corridor; the guest room and the workshop are beyond a door that can stay shut.
export default {
  id: 'elder-loop', name: 'The short loop',
  idea: 'Bed to bath to kitchen to chair to bed in a dozen steps, all on one open level; the rest of the home behind one door for visitors and making.',
  households: ['couple', 'single'], plots: ['single'], accessible: true,
  bays: [
    { id: 'guest', w: [3.6, 4.2, 5.6], rows: [{ id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5, note: 'A daughter for a week' }, { id: 'far', type: 'hall', name: 'Far hall', till: 9.3 }, { id: 'bath2', type: 'bath', name: 'Guest bathroom', till: 'D' }] },
    { id: 'work', w: [4.6, 5.6, 8], rows: [{ id: 'workshop', type: 'workshop', name: 'Workshop', till: 7.5, note: 'Bench at sitting height' }, { id: 'far', type: 'hall', name: 'Far hall', till: 9.3 }, { till: 'D', cols: [{ id: 'store', type: 'storage', name: 'Store' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
    { id: 'sit', w: [10, 12, 16], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table', share: 0.9 }, { id: 'living', type: 'living', name: 'Sitting room', share: 1.2, note: 'The chair by the window' }] },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 0.9, note: 'A seat, and room to turn' }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.5 }] }] },
    { id: 'loggia', w: [3.4, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia', note: 'Level threshold; the bed can be wheeled out' }, { id: 'winter', type: 'wintergarden', name: 'Winter garden', till: 7.5, optional: true, min: 2.0 }, { id: 'wet', type: 'bath', name: 'Wet room', till: 'D', ensuite: true, note: 'Level floor; in sight of the pillow' }] },
    { id: 'bed', w: [4.8, 5.6, 7.5], rows: [{ id: 'bed1', type: 'bedroom', name: 'Bedroom', main: true, till: 7.5, note: 'Room each side of the bed for a helper' }, { till: 'D', cols: [{ id: 'dressing', type: 'dressing', name: 'Dressing room' }, { id: 'linen', type: 'storage', name: 'Linen' }] }] },
  ],
  links: [
    ['entry', 'dining', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.8 }], ['kitchen', 'living', 'open'], ['dining', 'living', 'open'], ['living', 'terrace', 'glazed'], ['winter', 'terrace', 'glazed'], ['living', 'winter', 'opening', { w: 1.8 }],
    ['kitchen', 'wet', 'sliding', { w: 1.0 }], ['wet', 'dressing', 'sliding', { w: 1.0 }], ['dressing', 'bed1', 'opening', { w: 1.5 }], ['bed1', 'winter', 'sliding', { w: 1.6 }], ['bed1', 'terrace', 'glazed', { w: 1.5, optional: true }], ['dressing', 'linen', 'sliding'],
    ['entry', 'far', 'door'], ['far', 'workshop', 'double'], ['far', 'store', 'sliding'], ['far', 'backhall', 'opening', { w: 1.2 }], ['far', 'guest', 'door'], ['far', 'bath2', 'sliding'], ['dining', 'workshop', 'sliding', { w: 1.5, optional: true }],
  ],
  entry: 'entry', back: 'backhall',
};
