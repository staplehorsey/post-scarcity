// The fan home: for curved plots (round drums, soft blobs), where the window wall is long and the corridor side short,
// so every room is a slice of a fan, wide at the glass. An entry court sits in the middle behind the loggia and is the
// hinge of the home: the day rooms fan out one way from it, the bedrooms the other.
// Drawn for the drum. A bay that holds a bend of the facade loses width the deeper you go, and a wall across a bay is
// bent where the bend is, while the walls between bays are straight. So the bays are wide (4.6 m and up), the bedrooms
// are a little shallower than usual so their doors always find a straight piece of wall, the rooms at the back of the
// bedroom wing are shared between two bays (one bathroom, one linen room) so a bend cannot squeeze them to nothing,
// and the doors that matter most are in the straight walls between bays.
export default {
  id: 'fan', name: 'The fan home',
  idea: 'An entry court in the middle with the loggia beyond it; the table, kitchen and sitting room fan out one way, the bedrooms the other.',
  households: ['couple', 'family3', 'family4', 'single', 'family6'], plots: ['single'],
  bays: [
    // the night side, quietest at the far end
    { id: 'main', w: [7, 8, 10], rows: [
      { till: 6.4, cols: [{ id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true, share: 0.7 }, { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, share: 2, note: 'The quiet end' }] },
      { id: 'dressing', type: 'dressing', name: 'Dressing room', till: 8.2, note: 'Wardrobes both sides' },
      { id: 'cases', type: 'storage', name: 'Cases and linen', till: 'D' }] },
    { id: 'kid3', optional: true, when: (hh) => (hh.children || 0) >= 3, w: [4.6, 5, 6], rows: [
      { id: 'bed4', type: 'bedroom', name: 'Child’s room', till: 6.4 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 8.2 }, { id: 'linen', type: 'storage', name: 'Linen and toys', till: 'D' }] },
    { id: 'kid2', when: (hh) => (hh.children || 0) >= 2, w: [4.6, 5, 6], rows: [
      { id: 'bed3', type: 'bedroom', name: 'Child’s room', till: 6.4 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 8.2 }, { id: 'linen', type: 'storage', name: 'Linen and toys', till: 'D' }] },
    { id: 'kid1', when: (hh) => (hh.children || 0) >= 1, w: [4.6, 5, 6], rows: [
      { id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 6.4 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 8.2 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'guest', optional: true, when: (hh) => (hh.children || 0) < 1, w: [4.6, 5, 6], rows: [
      { id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 6.4 }, { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 8.2 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'study', w: [4.6, 5, 6], rows: [
      { id: 'study', type: 'study', name: 'Study', flex: true, till: 6.4, note: 'Off the court: visitors need come no further' },
      { id: 'wing', type: 'hall', name: 'Bedroom hall', till: 8.2 },
      { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    // the hinge: loggia, entry court, front door and WC
    { id: 'court', w: [6.8, 7.6, 10], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Breakfast in the sun', max: 6.4 },
      { id: 'court', type: 'hall', name: 'Entry court', till: 8.6, min: 2.2, note: 'Every part of the home opens off it' },
      { id: 'entry', type: 'entry', name: 'Entry', till: 'D' }] },
    // the day side
    { id: 'table', w: [5, 5.6, 7.5], rows: [
      { id: 'dining', type: 'dining', name: 'The table', till: 7 },
      { id: 'wc', type: 'wc', name: 'Cloakroom and WC', till: 'D', note: 'Coats on one wall' }] },
    { id: 'cook', w: [5, 5.6, 7.5], rows: [
      { id: 'kitchen', type: 'kitchen', name: 'Kitchen', till: 7, note: 'Cook at the window' },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'sit', w: [5.2, 6.4, 9], rows: [
      { id: 'living', type: 'living', name: 'Sitting room', till: 7, note: 'The curve of the windows' },
      { id: 'laundry', type: 'utility', name: 'Laundry and boots', till: 'D', note: 'The back door' }] },
    { id: 'far', optional: true, w: [4.6, 5, 7], rows: [
      { id: 'studio', type: 'studio', name: 'Workroom', flex: true, till: 7, note: 'Work that stays out on the table' },
      { id: 'materials', type: 'storage', name: 'Materials', till: 'D' }] },
  ],
  links: [
    ['entry', 'court', 'opening', { w: 1.2 }], ['court', 'wc', 'door'], ['court', 'terrace', 'glazed'], ['court', 'dining', 'opening', { w: 2.2 }], ['court', 'wing', 'door'], ['court', 'study', 'door', { optional: true }],
    ['dining', 'kitchen', 'open'], ['kitchen', 'living', 'open'], ['dining', 'terrace', 'glazed'], ['kitchen', 'pantry', 'sliding'], ['pantry', 'laundry', 'door'],
    ['living', 'studio', 'double'], ['studio', 'materials', 'sliding'], ['laundry', 'materials', 'sliding', { optional: true }],
    ['wing', 'study', 'door', { optional: true }], ['wing', 'bath', 'sliding'], ['wing', 'linen', 'sliding'],
    ['wing', 'guest', 'door'], ['wing', 'bed2', 'door'], ['wing', 'bed3', 'door'], ['wing', 'bed4', 'door'],
    ['wing', 'dressing', 'door'], ['dressing', 'bed1', 'door'], ['bed1', 'ensuite', 'sliding'], ['dressing', 'cases', 'sliding'],
  ],
  entry: 'entry', back: 'laundry',
};
