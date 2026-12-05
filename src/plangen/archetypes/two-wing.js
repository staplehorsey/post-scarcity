// The two-wing home: for three generations, or two adults who keep different hours. A complete suite at each end
// (bedroom, bathroom, a small sitting room of its own) and a shared middle that both open onto.
export default {
  id: 'two-wing', name: 'The two-wing home',
  idea: 'A suite at each end with its own bathroom and sitting corner, and a shared kitchen, table and sitting room between them.',
  households: ['family4', 'family6', 'family3', 'couple'], plots: ['corner'],
  fits: (p) => Math.min(p.arms[0], p.arms[1]) >= 7,
  bays: [
    { id: 'kidA', optional: true, w: [3.1, 3.7, 4.6], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed3', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'hallA', type: 'hall', name: 'West hall', till: 9 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'suiteA', w: [4.6, 5.4, 7], rows: [{ id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5 }, { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'entryA', w: [3.4, 4.4, 8], rows: [{ terrace: true, id: 'terrace', name: 'Loggia' }, { id: 'sitA', type: 'study', name: 'Morning room', flex: true, till: 7.5, optional: true, min: 2.4 }, { id: 'hallA', type: 'hall', name: 'West hall', till: 9 }, { id: 'entry', type: 'entry', name: 'Entry', till: 'D' }] },
    { id: 'corner', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'Where the two halves meet' }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen' }] },
      { id: 'gallery', type: 'hall', name: 'Gallery', till: 9 },
      { id: 'pantry', type: 'pantry', name: 'Pantry and cellar', till: 'D' }] },
    { id: 'kidB', w: [3.1, 3.8, 5], when: (hh) => (hh.children || 0) >= 1, rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'hallB', type: 'hall', name: 'East hall', till: 9 }, { id: 'laundry', type: 'utility', name: 'Laundry', till: 'D' }] },
    { id: 'sitB', w: [3.0, 4, 6.5], rows: [{ id: 'snugB', type: 'study', name: 'Granny\u2019s sitting room', flex: true, till: 7.5, note: 'Her own kettle' }, { id: 'hallB', type: 'hall', name: 'East hall', till: 9 }, { id: 'linen', type: 'storage', name: 'Linen', till: 'D' }] },
    { id: 'suiteB', w: [5.4, 6, 7.5], rows: [{ id: 'bedB', type: 'guest', name: 'Second suite', till: 7.5 }, { till: 'D', cols: [{ id: 'dressB', type: 'dressing', name: 'Wardrobe', share: 1 }, { id: 'bathB', type: 'bath', name: 'Bathroom', share: 1.3 }, { id: 'backhall', type: 'hall', name: 'Back hall', share: 0.9, note: 'The suite\u2019s own door' }] }] },
  ],
  links: [
    ['entry', 'hallA', 'opening'], ['hallA', 'gallery', 'opening', { w: 1.5 }], ['gallery', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['dining', 'living', 'open'], ['living', 'kitchen', 'open'], ['gallery', 'pantry', 'sliding'],
    ['hallA', 'sitA', 'door'], ['sitA', 'terrace', 'glazed'], ['dining', 'terrace', 'glazed'], ['hallA', 'terrace', 'glazed', { optional: true }], ['hallA', 'bed3', 'door'], ['hallA', 'store', 'sliding'], ['hallA', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['gallery', 'hallB', 'door'], ['hallB', 'bed2', 'door'], ['hallB', 'laundry', 'sliding'], ['hallB', 'snugB', 'door'], ['hallB', 'linen', 'sliding'], ['bedB', 'backhall', 'door'], ['hallB', 'dressB', 'door'], ['dressB', 'bedB', 'opening', { w: 1.2 }], ['dressB', 'bathB', 'sliding'], ['snugB', 'bedB', 'double'],
  ],
  entry: 'entry', back: 'backhall',
};
