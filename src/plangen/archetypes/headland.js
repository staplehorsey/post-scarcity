// The headland: the plot wraps the end of a wing, with two corners and three window walls. The day rooms take the
// corner nearest the front door, the bedrooms the far corner, and the main bedroom has windows two ways.
export default {
  id: 'headland', name: 'The headland',
  idea: 'The end of a wing with three window walls: kitchen, sitting room and table round the near corner, bedrooms round the far one, with a corner room of their own.',
  households: ['family3', 'family4', 'family6', 'couple', 'single'], plots: ['end'],
  bays: [
    { id: 'stub2', optional: true, w: [3.1, 3.7, 5], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed4', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 }, { id: 'linen', type: 'storage', name: 'Linen', till: 'D' }] },
    { id: 'stub1', optional: true, w: [3.4, 4, 6], rows: [{ id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 }, { till: 'D', cols: [{ id: 'shower', type: 'bath', name: 'Shower room', share: 1.7 }, { id: 'farback', type: 'hall', name: 'Back hall', note: 'The second way out, at the far end' }] }] },
    { id: 'far', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'bed2', type: 'bedroom', name: 'Bedroom' }, { id: 'retreat', type: 'study', name: 'Corner room', flex: true, note: 'Windows two ways: a study, a nursery, a place to paint' }, { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true }] },
      { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 },
      { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'mid', optional: true, w: [3.1, 4.4, 8], rows: [{ id: 'bed3', type: 'bedroom', name: 'Bedroom', till: 7.5 }, { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'near', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'The end of the wing, and the view' }, { id: 'dining', type: 'dining', name: 'The table' }] },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'entry', w: [4.2, 5.2, 12], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Evening sun', max: 7.5 },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.8 },
      { id: 'hall', type: 'hall', name: 'Library hall', till: 9 },
      { till: 'D', cols: [{ id: 'cloaks', type: 'storage', name: 'Cloaks and bikes', share: 1.6 }, { id: 'entry', type: 'entry', name: 'Entry', share: 1.4 }] }] },
    { id: 'arm1', optional: true, w: [3.1, 3.8, 5.5], rows: [{ id: 'den', type: 'study', name: 'Den', flex: true, till: 7.5 }, { id: 'hall', type: 'hall', name: 'Hall', till: 9 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'hall', 'opening'], ['hall', 'gallery', 'opening', { w: 1.5 }], ['hall', 'dining', 'opening', { w: 1.5, optional: true }], ['gallery', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['dining', 'living', 'open'], ['living', 'kitchen', 'open'], ['gallery', 'pantry', 'sliding'],
    ['hall', 'cloaks', 'sliding'], ['hall', 'garden', 'opening', { w: 1.5 }], ['garden', 'terrace', 'glazed'], ['dining', 'terrace', 'glazed', { w: 1.5 }], ['hall', 'terrace', 'glazed', { optional: true }],
    ['hall', 'den', 'door'], ['hall', 'laundry', 'sliding'], ['hall', 'backhall', 'opening', { w: 1.2 }],
    ['gallery', 'quiet', 'door'], ['quiet', 'bed3', 'door'], ['quiet', 'store', 'sliding'], ['quiet', 'bed1', 'door'], ['bed1', 'retreat', 'double'], ['bed2', 'retreat', 'sliding', { optional: true }], ['quiet', 'bed2', 'door'], ['quiet', 'bath', 'sliding'], ['quiet', 'guest', 'door'], ['quiet', 'shower', 'sliding'], ['quiet', 'farback', 'opening', { w: 1.2 }], ['quiet', 'bed4', 'door'], ['quiet', 'linen', 'sliding'],
  ],
  entry: 'entry', back: ['farback', 'backhall'],
};
