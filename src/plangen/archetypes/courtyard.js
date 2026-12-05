// The courtyard home: the outdoor room is in the middle, deep and planted, and the living rooms wrap it on three sides,
// so the kitchen, the table and the sitting room all look into it and through it.
export default {
  id: 'courtyard', name: 'The courtyard home',
  idea: 'A deep planted court in the middle of the window wall; sitting room one side, kitchen and table the other, a glazed garden hall behind.',
  households: ['family3', 'family4', 'couple', 'single'], plots: ['single'],
  bays: [
    { id: 'main', w: [4.6, 5.3, 6.4], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5 },
      { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room' }] }] },
    { id: 'kid2', optional: true, w: [3.1, 3.7, 4.4], when: (hh) => (hh.children || 0) >= 2, rows: [{ id: 'bed3', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid1', w: [3.1, 3.8, 4.8], when: (hh) => (hh.children || 0) >= 1, rows: [{ id: 'bed2', type: 'bedroom', name: 'Child\u2019s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'sit', w: [5.4, 6.6, 9], rows: [{ id: 'living', type: 'living', name: 'Sitting room', till: 7.5, note: 'Looks into the court' }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'snug', type: 'nook', name: 'Snug', till: 'D', note: 'A book and a blanket' }] },
    { id: 'court', w: [4.4, 5.6, 9], rows: [
      { terrace: true, id: 'terrace', name: 'Court', note: 'A tree, and the sky', ideal: 5.2, max: 6 },
      { id: 'dining', type: 'dining', name: 'The table', till: 9.75, min: 2.8, note: 'Glass onto the court' },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 1.4, note: 'You see the court from the front door' }, { id: 'cloaks', type: 'storage', name: 'Coats and bikes' }] }] },
    { id: 'cook', w: [4.6, 5.6, 8], rows: [
      { id: 'kitchen', type: 'kitchen', name: 'Kitchen', till: 7.5 },
      { id: 'cookhall', type: 'hall', name: 'Back of house', till: 9.75 },
      { till: 'D', cols: [{ id: 'pantry', type: 'pantry', name: 'Pantry' }, { id: 'laundry', type: 'utility', name: 'Laundry' }] }] },
    { id: 'den', w: [3.4, 4.2, 6.5], rows: [
      { id: 'den', type: 'study', name: 'Den', flex: true, till: 7.5, note: 'Homework, or the sewing machine' },
      { id: 'cookhall', type: 'hall', name: 'Back of house', till: 9.75 },
      { till: 'D', cols: [{ id: 'cellar', type: 'storage', name: 'Cellar store' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
  ],
  links: [
    ['entry', 'dining', 'opening'], ['entry', 'cloaks', 'sliding'], ['dining', 'terrace', 'glazed', { w: 3 }], ['living', 'terrace', 'glazed'], ['kitchen', 'terrace', 'glazed', { w: 1.5 }], ['dining', 'living', 'open'], ['dining', 'kitchen', 'open'],
    ['dining', 'wing', 'door'], ['wing', 'living', 'open'], ['wing', 'snug', 'opening', { w: 1.5 }], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'bed3', 'door'], ['wing', 'store', 'sliding'],
    ['wing', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
    ['dining', 'cookhall', 'opening', { w: 1.2 }], ['cookhall', 'kitchen', 'opening', { w: 1.5 }], ['cookhall', 'den', 'door'], ['cookhall', 'pantry', 'sliding'], ['cookhall', 'laundry', 'sliding'], ['cookhall', 'backhall', 'opening', { w: 1.2 }], ['cookhall', 'cellar', 'sliding'],
  ],
  entry: 'entry', back: 'backhall',
};
