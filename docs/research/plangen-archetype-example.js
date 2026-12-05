// The long table: a worked example for the authoring guide.
export default {
  id: 'long-table', name: 'The long table',
  idea: 'Sitting room and a table for twelve along the windows, kitchen behind them; bedroom at one end, a workroom at the other.',
  households: ['couple', 'single', 'family3'], plots: ['single'],
  bays: [
    { id: 'sleep', w: [4.6, 5.2, 6.4], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Bedroom', main: true, till: 7.5 },
      { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'kid', optional: true, when: (hh) => (hh.children || 0) >= 1, w: [3.1, 3.8, 4.8], rows: [
      { id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9 },
      { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'room', w: [9.5, 12, 17], rows: [
      { till: 7.5, cols: [{ id: 'living', type: 'living', name: 'Sitting room', share: 1.1 }, { id: 'dining', type: 'dining', name: 'The long table', share: 1, note: 'Twelve for supper' }] },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 0.8 }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', share: 1.5 }] }] },
    { id: 'loggia', w: [3.3, 4.4, 8], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia' },
      { id: 'snug', type: 'nook', name: 'Snug', till: 7.5, optional: true, min: 1.8 },
      { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
    { id: 'work', w: [4.2, 5.2, 8], rows: [
      { id: 'workroom', type: 'studio', name: 'Workroom', flex: true, till: 7.5 },
      { id: 'lobby', type: 'hall', name: 'Lobby', till: 9 },
      { till: 'D', cols: [{ id: 'store', type: 'storage', name: 'Store' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'living', 'opening'], ['entry', 'kitchen', 'opening', { w: 1.8 }], ['living', 'dining', 'open'], ['kitchen', 'dining', 'open'],
    ['entry', 'dressing', 'door', { optional: true }], ['entry', 'wing', 'door'], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'dressing', 'door'],
    ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['dining', 'terrace', 'glazed'], ['snug', 'terrace', 'glazed'], ['dining', 'snug', 'opening', { w: 1.5 }], ['kitchen', 'laundry', 'sliding'],
    ['laundry', 'lobby', 'sliding', { optional: true }], ['snug', 'lobby', 'door', { optional: true }], ['dining', 'workroom', 'double', { optional: true }], ['lobby', 'workroom', 'opening', { w: 1.5 }], ['lobby', 'store', 'sliding'], ['lobby', 'backhall', 'opening', { w: 1.2 }],
  ],
  entry: 'entry', back: 'backhall',
};
