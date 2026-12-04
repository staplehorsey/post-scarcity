// Preset pin sets. Shares are relative weights; the app normalizes them to 100%.
// Coordinates are [lat, lon] in WGS84 degrees.

export const PRESETS = [
  {
    id: 'big-sur',
    name: 'California coast',
    blurb: 'Big Sur to Monterey Bay. Cliffs, redwoods, open Pacific.',
    group: 'us',
    pins: [{ name: 'Big Sur', lat: 36.27, lon: -121.81, share: 1 }],
  },
  {
    id: 'baja',
    name: 'Baja',
    blurb: 'La Paz on the Sea of Cortez, desert ranges behind.',
    group: 'us',
    pins: [{ name: 'La Paz', lat: 24.14, lon: -110.31, share: 1 }],
  },
  {
    id: 'front-range',
    name: 'Front Range Rockies',
    blurb: 'Boulder, where the plains run into the Flatirons.',
    group: 'us',
    pins: [{ name: 'Boulder', lat: 40.01, lon: -105.27, share: 1 }],
  },
  {
    id: 'jackson-hole',
    name: 'Jackson Hole',
    blurb: 'A valley floor under the Tetons.',
    group: 'us',
    pins: [{ name: 'Jackson', lat: 43.48, lon: -110.76, share: 1 }],
  },
  {
    id: 'puget-sound',
    name: 'Puget Sound',
    blurb: 'Fjords, islands and Mount Rainier on the skyline.',
    group: 'us',
    pins: [{ name: 'Seattle', lat: 47.6, lon: -122.4, share: 1 }],
  },
  {
    id: 'kona',
    name: 'Kona, Big Island',
    blurb: 'Volcano slopes falling into warm water.',
    group: 'us',
    pins: [{ name: 'Kona', lat: 19.64, lon: -155.99, share: 1 }],
  },
  {
    id: 'tahoe',
    name: 'Lake Tahoe',
    blurb: 'An alpine lake ringed by the Sierra Nevada.',
    group: 'us',
    pins: [{ name: 'Tahoe', lat: 39.1, lon: -120.03, share: 1 }],
  },
  {
    id: 'coast-rockies-baja',
    name: 'Coast + Rockies + Baja',
    blurb: 'Three cities splitting the country between them.',
    group: 'split',
    pins: [
      { name: 'Big Sur', lat: 36.27, lon: -121.81, share: 40 },
      { name: 'Boulder', lat: 40.01, lon: -105.27, share: 35 },
      { name: 'La Paz', lat: 24.14, lon: -110.31, share: 25 },
    ],
  },
  {
    id: 'bay-spillover',
    name: 'Bay Area spillover',
    blurb: 'Two cores close enough to grow into one another.',
    group: 'split',
    pins: [
      { name: 'San Francisco', lat: 37.77, lon: -122.43, share: 55 },
      { name: 'San Jose', lat: 37.34, lon: -121.89, share: 45 },
    ],
  },
  {
    id: 'amalfi',
    name: 'Amalfi coast',
    blurb: 'Terraced cliffs over the Tyrrhenian Sea.',
    group: 'world',
    pins: [{ name: 'Amalfi', lat: 40.63, lon: 14.6, share: 1 }],
  },
  {
    id: 'cape-town',
    name: 'Cape Town',
    blurb: 'Table Mountain between two oceans.',
    group: 'world',
    pins: [{ name: 'Cape Town', lat: -33.92, lon: 18.42, share: 1 }],
  },
  {
    id: 'rio',
    name: 'Rio de Janeiro',
    blurb: 'Granite peaks rising straight out of the bay.',
    group: 'world',
    pins: [{ name: 'Rio', lat: -22.95, lon: -43.2, share: 1 }],
  },
  {
    id: 'queenstown',
    name: 'Queenstown',
    blurb: 'Lake Wakatipu under the Remarkables.',
    group: 'world',
    pins: [{ name: 'Queenstown', lat: -45.03, lon: 168.66, share: 1 }],
  },
];

export const PRESET_GROUPS = [
  { id: 'us', label: 'Across North America' },
  { id: 'split', label: 'Split the country' },
  { id: 'world', label: 'Anywhere on Earth' },
];
