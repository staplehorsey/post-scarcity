// The through home: for a plot entered from an open-air access deck along one long side (gallery access), with
// windows on both long sides. The deck side is the sociable side: the front door opens into a porch beside the kitchen,
// whose window looks on to the deck, so whoever cooks sees neighbours pass. From the porch the home runs straight
// through: kitchen, the table and the sitting room are one volume from the deck to the garden facade. The bedrooms are
// on the garden side behind a door off the porch, with the bathrooms and the dressing room between them and the deck.
export default {
  id: 'through-home', name: 'The through home',
  idea: 'In from the deck by a porch beside the kitchen window; kitchen, table and sitting room run straight through to the garden; the bedrooms sit on the garden side behind one door.',
  households: ['family3', 'couple', 'family4', 'single', 'family6'], plots: ['gallery', 'single'],
  bays: [
    { id: 'suite', w: [4.6, 5.2, 6.6], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5, note: 'Garden side, away from the deck' },
      { till: 'D', cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }, { id: 'dressing', type: 'dressing', name: 'Dressing room', note: 'Between the bed and the deck' }] }] },
    { id: 'kid3', optional: true, when: (hh) => (hh.children || 0) >= 3, w: [3.1, 3.6, 4.4], rows: [{ id: 'bed4', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid2', optional: true, when: (hh) => (hh.children || 0) >= 2, w: [3.1, 3.7, 4.4], rows: [{ id: 'bed3', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'linen', type: 'storage', name: 'Linen and toys', till: 'D' }] },
    { id: 'kid1', when: (hh) => (hh.children || 0) >= 1, w: [3.1, 3.8, 4.6], rows: [{ id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'study', optional: true, when: (hh) => (hh.children || 0) < 2, w: [3.05, 3.6, 4.6], rows: [{ id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5, note: 'A door that shuts' }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 }, { till: 'D', cols: [{ id: 'laundry', type: 'utility', name: 'Laundry' }, { id: 'cases', type: 'storage', name: 'Linen and cases' }] }] },
    { id: 'porch', w: [3.6, 4.4, 8], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'The garden side', max: 5.6 },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.8 },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 9.75 },
      { till: 'D', cols: [{ id: 'wc', type: 'wc', name: 'WC', share: 0.45, note: 'Near the table' }, { id: 'entry', type: 'entry', name: 'Porch', share: 1.6, note: 'Bench, coats and bikes; the door stands open in summer' }] }] },
    { id: 'table', w: [4.2, 5.2, 7.5], rows: [
      { id: 'dining', type: 'dining', name: 'The table', till: 7.5 },
      { id: 'kitchen', type: 'kitchen', name: 'Kitchen', till: 'D', note: 'Window on the deck' }] },
    { id: 'sit', w: [5, 6.2, 9], rows: [
      { id: 'living', type: 'living', name: 'Sitting room', till: 9, note: 'Deck to garden in one view' },
      { till: 'D', cols: [{ id: 'pantry', type: 'pantry', name: 'Pantry', share: 1.2 }, { id: 'backhall', type: 'hall', name: 'Boot room', share: 0.75, note: 'Out to the deck' }] }] },
  ],
  links: [
    ['entry', 'kitchen', 'opening', { w: 1.5 }], ['entry', 'wc', 'sliding'], ['entry', 'wing', 'door'],
    ['kitchen', 'dining', 'open'], ['dining', 'living', 'open'], ['kitchen', 'living', 'opening', { w: 1.2, optional: true }],
    ['kitchen', 'pantry', 'sliding'], ['living', 'backhall', 'door'],
    ['dining', 'terrace', 'glazed'], ['garden', 'terrace', 'glazed'], ['dining', 'garden', 'opening', { w: 1.5 }], ['wing', 'garden', 'open', { optional: true }],
    ['wing', 'study', 'door'], ['wing', 'laundry', 'sliding'], ['wing', 'cases', 'sliding', { optional: true }], ['laundry', 'cases', 'sliding', { optional: true }], ['wing', 'bed2', 'door'], ['wing', 'bath', 'sliding'], ['wing', 'bed3', 'door'], ['wing', 'linen', 'sliding'], ['wing', 'bed4', 'door'], ['wing', 'store', 'sliding'],
    ['wing', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
  ],
  entry: 'entry', back: 'backhall',
};
