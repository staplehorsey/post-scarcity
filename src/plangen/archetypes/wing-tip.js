// The wing tip: for the end of a wing whose tip is short (a Y, T, U, trefoil or fan wing, where the corridor stops a
// few metres from the end window). The front door is at the very end of the building's corridor, and the entry runs
// straight on to a window seat looking out of the tip of the wing. The day corner opens on one side of it, the
// children's corner on the other, and the parents' suite is past the table and the loggia at the far end of the
// long arm: a split plan with the household's two halves either side of the door.
const kids = (hh) => (hh.children || 0);
export default {
  id: 'wing-tip', name: 'The wing tip',
  idea: 'Front door at the end of the corridor and a window seat straight ahead at the tip of the wing; the kitchen corner on one hand, the children’s corner on the other, the parents past the loggia.',
  households: ['family4', 'family3', 'family6', 'single', 'couple'], plots: ['end'],
  bays: [
    // the short arm beyond the children's corner (often nothing at all on a Y): a guest room and the back door
    { id: 'west', optional: true, w: [3.0, 3.8, 6.5], rows: [
      { id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 },
      { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 },
      { till: 'D', cols: [{ id: 'linen', type: 'storage', name: 'Linen and toys' }, { id: 'backhall', type: 'hall', name: 'Back hall' }] }] },
    // the children's corner: two rooms with a playroom between them, lit two ways
    { id: 'night', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'bed3', type: 'bedroom', name: 'Bedroom', flex: true }, { id: 'play', type: 'study', name: 'Corner room', flex: true, note: 'Windows two ways: a playroom, a studio, a place to read' }, { id: 'bed2', type: 'bedroom', name: 'Bedroom' }] },
      { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 },
      { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    // a long tip (a hexagon's) gets a room either side of the entry; a Y's tip is the entry alone
    { id: 'tipN', optional: true, w: [3.1, 3.8, 5.5], rows: [
      { id: 'study', type: 'study', name: 'Study', flex: true, till: 7.5 },
      { id: 'quiet', type: 'hall', name: 'Book gallery', till: 9 },
      { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'tip', w: [2.0, 2.6, 4.4], rows: [
      { id: 'seat', type: 'nook', name: 'Window seat', till: 7.5, note: 'The end of the wing: sky on three sides', min: 2.4 },
      { id: 'entry', type: 'entry', name: 'Entry', till: 'D', note: 'The end of the corridor is your front door' }] },
    { id: 'tipS', optional: true, w: [3.2, 4, 6], rows: [
      { id: 'snug', type: 'nook', name: 'Snug', till: 7.5, note: 'A door that shuts' },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { id: 'cellar', type: 'storage', name: 'Cellar store', till: 'D' }] },
    // the day corner: kitchen by the door, sitting room in the corner, the table by the loggia
    { id: 'day', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'kitchen', type: 'kitchen', name: 'Kitchen', note: 'Shopping straight in from the door' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'Light from two sides' }, { id: 'dining', type: 'dining', name: 'The table' }] },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9, note: 'Books and a bench round the inside of the corner' },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'loggia', w: [3.6, 5, 8], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Supper outside' },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.8 },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { till: 'D', cols: [{ id: 'bikes', type: 'storage', name: 'Bikes and boots', share: 1.6 }, { id: 'laundry', type: 'utility', name: 'Laundry and back door' }] }] },
    { id: 'den', optional: true, w: [4.0, 4.4, 5.5], rows: [
      { id: 'den', type: 'study', name: 'Den', flex: true, till: 7.5 },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { id: 'store2', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'main', w: [3.5, 4.6, 7.5], rows: [
      { id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 6.2, note: 'The far end, past the loggia' },
      { id: 'dressing', type: 'dressing', name: 'Walk-through wardrobe', till: 9 },
      { id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true, till: 'D' }] },
  ],
  links: [
    // the entry: on to the window seat, right into the day rooms, left (a door) to the children
    ['entry', 'seat', 'opening', { w: 1.6 }], ['entry', 'gallery', 'opening', { w: 1.4 }], ['entry', 'quiet', 'door'],
    ['seat', 'kitchen', 'opening', { w: 1.8 }], ['seat', 'study', 'door', { optional: true }], ['seat', 'snug', 'opening', { w: 1.5, optional: true }],
    ['kitchen', 'living', 'open'], ['living', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['gallery', 'dining', 'open'], ['gallery', 'pantry', 'sliding'], ['kitchen', 'pantry', 'sliding', { optional: true }],
    ['snug', 'gallery', 'door', { optional: true }], ['snug', 'kitchen', 'sliding', { optional: true }], ['gallery', 'cellar', 'sliding'],
    ['dining', 'terrace', 'glazed'], ['garden', 'terrace', 'glazed'], ['gallery', 'garden', 'opening', { w: 1.5 }], ['gallery', 'terrace', 'glazed', { optional: true }],
    ['gallery', 'laundry', 'sliding'], ['gallery', 'bikes', 'sliding'], ['bikes', 'laundry', 'opening', { w: 1.2, optional: true }], ['gallery', 'den', 'door'], ['gallery', 'store2', 'sliding'],
    ['gallery', 'dressing', 'door'], ['dressing', 'bed1', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'], ['bed1', 'terrace', 'glazed', { optional: true, w: 1.2 }],
    // the children's side
    ['quiet', 'bed2', 'door'], ['quiet', 'bed3', 'door'], ['quiet', 'bath', 'sliding'], ['bed2', 'play', 'sliding', { w: 1.2 }], ['bed3', 'play', 'sliding', { w: 1.2, optional: true }],
    ['quiet', 'study', 'door'], ['quiet', 'store', 'sliding'], ['quiet', 'guest', 'door'], ['quiet', 'linen', 'sliding'], ['quiet', 'backhall', 'opening', { w: 1.2 }],
  ],
  entry: 'entry', back: ['backhall', 'laundry'],
};
