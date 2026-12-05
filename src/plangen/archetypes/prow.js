// The prow: a corner at one end of the plot. The living rooms take the whole corner, lit two ways. The long arm is not
// a corridor: it is two short landings either side of a lit room, then the parents' end. Past the hall the children's
// rooms (or the guest room) open off a small landing that gives on to the playroom, a room with its own window that is
// the landing's heart; beyond it a second short landing; then a door into the sitting nook, the parents' own room with a
// window, and the main bedroom through it at the quiet end. No access run is longer than one or two rooms. On a short
// arm the playroom goes before a child's room does (optional: 2), and the two landings meet.
const kids = (hh) => hh.children || 0;
export default {
  id: 'prow', name: 'The prow',
  idea: 'Table, sitting room and kitchen wrap the corner as one room; down the arm the children’s rooms gather round a playroom with a window, and the parents’ end is a sitting nook with the main bedroom beyond it.',
  households: ['family3', 'family4', 'family6', 'couple', 'single'], plots: ['corner'],
  fits: (p) => Math.min(p.arms[0], p.arms[1]) < 10.5,
  bays: [
    { id: 'snug', optional: true, w: [3.2, 4, 6.4], rows: [{ id: 'snug', type: 'study', name: 'Snug', flex: true, till: 7.5, note: 'A door that shuts' }, { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 }, { id: 'cellar', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'corner', corner: true, w: [0, 0, 0], rows: [
      { till: 7.5, cols: [{ id: 'dining', type: 'dining', name: 'The table' }, { id: 'living', type: 'living', name: 'Sitting room', note: 'Light from two sides' }, { id: 'kitchen', type: 'kitchen', name: 'Kitchen', note: 'Cook looking out' }] },
      { id: 'gallery', type: 'hall', name: 'Library gallery', till: 9 },
      { id: 'pantry', type: 'pantry', name: 'Pantry', till: 'D' }] },
    { id: 'entry', w: [4.2, 5.2, 12], rows: [
      { terrace: true, id: 'terrace', name: 'Loggia', note: 'Breakfast outside' },
      { id: 'garden', type: 'nook', name: 'Garden room', till: 7.5, optional: true, min: 1.5, note: 'Open to the hall: a bench and the loggia beyond' },
      { till: 9.8, cols: [{ id: 'hall', type: 'hall', name: 'Hall' }, { id: 'reading', type: 'nook', name: 'Reading corner', share: 1.1, note: 'A chair by the loggia glass' }] },
      { till: 'D', cols: [{ id: 'entry', type: 'entry', name: 'Entry', share: 1.4 }, { id: 'cloaks', type: 'storage', name: 'Cloaks and bikes' }] }] },
    // the children's landing: two rooms at most either side of the playroom
    { id: 'kid4', optional: true, when: (hh) => kids(hh) >= 4, w: [3.1, 3.6, 4.4], rows: [{ id: 'bed5', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'landA', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'store', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'kid1', when: (hh) => kids(hh) >= 1, w: [3.1, 3.8, 5], rows: [{ id: 'bed2', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'landA', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'bath', type: 'bath', name: 'Bathroom', till: 'D' }] },
    { id: 'guest', optional: true, when: (hh) => kids(hh) < 1, w: [3.2, 4, 5.5], rows: [{ id: 'guest', type: 'guest', name: 'Guest room', flex: true, till: 7.5 }, { id: 'landA', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'shower', type: 'bath', name: 'Shower room', till: 'D' }] },
    { id: 'play', optional: 2, when: (hh) => kids(hh) >= 1, w: [3.4, 4.2, 5.5], rows: [
      { id: 'play', type: 'playroom', name: 'Playroom', till: 9.8, note: 'The landing’s window: Lego on the floor, homework at the table' },
      { till: 'D', cols: [{ id: 'linen', type: 'storage', name: 'Linen and toys' }, { id: 'wc', type: 'wc', name: 'WC' }] }] },
    { id: 'den', optional: true, when: (hh) => kids(hh) < 1, w: [3.2, 4, 5.5], rows: [
      { id: 'den', type: 'nook', name: 'Book room', till: 9.8, note: 'The landing’s window, and the books' },
      { till: 'D', cols: [{ id: 'linen', type: 'storage', name: 'Linen' }, { id: 'wc', type: 'wc', name: 'WC' }] }] },
    { id: 'kid2', optional: true, when: (hh) => kids(hh) >= 2, w: [3.1, 3.7, 4.6], rows: [{ id: 'bed3', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'landB', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'bath2', type: 'bath', name: 'Shower room', till: 'D' }] },
    { id: 'kid3', optional: true, when: (hh) => kids(hh) >= 3, w: [3.1, 3.6, 4.4], rows: [{ id: 'bed4', type: 'bedroom', name: 'Child’s room', till: 7.5 }, { id: 'landB', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'store2', type: 'storage', name: 'Store', till: 'D' }] },
    { id: 'work', optional: true, when: (hh) => kids(hh) < 2, w: [3.6, 4.6, 6.5], rows: [{ id: 'studio', type: 'studio', name: 'Workroom', flex: true, till: 7.5 }, { id: 'landB', type: 'hall', name: 'Landing', till: 9.8 }, { id: 'materials', type: 'storage', name: 'Materials', till: 'D' }] },
    // the parents' end: a sitting nook with its own window and the back door, the main bedroom through it
    { id: 'sit', w: [3.2, 3.8, 5.2], rows: [
      { id: 'sit', type: 'nook', name: 'Sitting nook', till: 9.8, note: 'Tea, a book, the door closed on the house' },
      { id: 'laundry', type: 'utility', name: 'Laundry and back door', till: 'D' }] },
    { id: 'main', w: [4.4, 5.2, 7.5], rows: [{ id: 'bed1', type: 'bedroom', name: 'Main bedroom', main: true, till: 7.5, note: 'The quiet end' }, { till: 'D', cols: [{ id: 'dressing', type: 'dressing', name: 'Dressing room' }, { id: 'ensuite', type: 'bath', name: 'Bathroom', ensuite: true }] }] },
  ],
  links: [
    ['entry', 'hall', 'opening'], ['hall', 'gallery', 'door'], ['hall', 'kitchen', 'opening', { w: 1.5, optional: true }], ['gallery', 'dining', 'open'], ['gallery', 'kitchen', 'open'], ['dining', 'living', 'open'], ['living', 'kitchen', 'open'], ['gallery', 'pantry', 'sliding'],
    ['gallery', 'snug', 'door'], ['gallery', 'cellar', 'sliding'], ['snug', 'dining', 'sliding', { w: 1.5, optional: true }],
    ['entry', 'cloaks', 'sliding'], ['hall', 'garden', 'open', { optional: true }], ['reading', 'garden', 'open', { optional: true }], ['garden', 'terrace', 'glazed'], ['kitchen', 'terrace', 'glazed', { w: 1.5 }], ['hall', 'terrace', 'glazed', { optional: true }],
    ['hall', 'reading', 'open'], ['reading', 'terrace', 'glazed', { optional: true }],
    // the first landing, the lit room, the second landing
    ['reading', 'landA', 'door'], ['hall', 'landA', 'door', { optional: true }], ['landA', 'bed2', 'door'], ['landA', 'bath', 'sliding'], ['landA', 'bed5', 'door'], ['landA', 'store', 'sliding'], ['landA', 'guest', 'door'], ['landA', 'shower', 'sliding'],
    ['landA', 'play', 'opening', { w: 1.8 }], ['landA', 'den', 'opening', { w: 1.8 }], ['play', 'linen', 'sliding'], ['play', 'wc', 'door'], ['den', 'linen', 'sliding'], ['den', 'wc', 'door'],
    ['reading', 'play', 'door', { optional: true }], ['reading', 'den', 'opening', { w: 1.5, optional: true }],
    ['play', 'landB', 'opening', { w: 1.5 }], ['landA', 'landB', 'opening', { w: 1.5, optional: true }], ['den', 'landB', 'opening', { w: 1.5 }], ['landB', 'bed3', 'door'], ['landB', 'bath2', 'sliding'], ['landB', 'bed4', 'door'], ['landB', 'store2', 'sliding'], ['landB', 'studio', 'double'], ['landB', 'materials', 'sliding'],
    ['landB', 'sit', 'door'], ['play', 'sit', 'door', { optional: true }], ['den', 'sit', 'door', { optional: true }], ['landA', 'sit', 'door', { optional: true }], ['reading', 'sit', 'door', { optional: true }],
    ['sit', 'laundry', 'door'], ['sit', 'bed1', 'door'], ['bed1', 'dressing', 'opening', { w: 1.2 }], ['dressing', 'ensuite', 'sliding'],
  ],
  entry: 'entry', back: 'laundry',
};
