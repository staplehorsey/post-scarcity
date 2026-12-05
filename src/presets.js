// Preset pin sets. Shares are relative weights; the app normalizes them to 100%.
// Coordinates are [lat, lon] in WGS84 degrees.
// The first preset is the default: the empty state's "Try ..." button loads it (DEFAULT_PRESET).

export const PRESETS = [
  {
    id: 'san-francisco',
    name: 'San Francisco',
    blurb: 'The Golden Gate, the bay and the open Pacific.',
    group: 'us',
    pins: [{ name: 'San Francisco', lat: 37.7749, lon: -122.4194, share: 1 }],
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
      { name: 'San Francisco', lat: 37.7749, lon: -122.4194, share: 40 },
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

export const DEFAULT_PRESET = PRESETS[0];

export const PRESET_GROUPS = [
  { id: 'us', label: 'Across North America' },
  { id: 'split', label: 'Split the country' },
  { id: 'world', label: 'Anywhere on Earth' },
];

// ---------------------------------------------------------------- scenario data
// Every figure the UI shows about the scenario comes from here (or from the engine's stats),
// so the markup carries no typed-in numbers.

export const SQFT_PER_ACRE = 43560;

export const US = {
  population: 341.8e6,
  populationSource: {
    label: 'US Census Bureau, national population estimate for July 1, 2025',
    url: 'https://www.census.gov/programs-surveys/popest.html',
  },
  // Total households, 2026 Current Population Survey Annual Social and Economic Supplement
  // (Census Bureau, Historical Households Tables, Table HH-1: 137,100 thousand).
  // Read on 2026-12-04 from the FRED series TTLHH, which republishes HH-1; the Census
  // spreadsheet itself could not be opened from the build environment. Cross-check: the
  // Census release of 2026-11-17 gives 40.5 million one-person households, "30% of all households".
  households: 137.1e6,
  householdsYear: 2026,
  // One-person households (the Census release of 2026-11-17 below: 40.5 million, "30% of all households").
  // Read by "Look inside" to choose who lives on a floor (src/plangen/city.js).
  onePersonHouseholds: 40.5e6,
  householdsSource: {
    label: 'US Census Bureau, Historical Households Tables, Table HH-1 (Current Population Survey, 2026 Annual Social and Economic Supplement)',
    url: 'https://www.census.gov/data/tables/time-series/demo/families/households.html',
    mirrorLabel: 'FRED series TTLHH',
    mirrorUrl: 'https://fred.stlouisfed.org/series/TTLHH',
    releaseLabel: 'Census Bureau release, November 17, 2026',
    releaseUrl: 'https://www.census.gov/newsroom/press-releases/2026/new-estimates-on-families-and-living-arrangements.html',
  },
};

// The reference tower.
export const TOWER = {
  plateSqft: 25000, plateM2: 2322.6,
  landSqft: 100000, landM2: 9290.3,
};

// Floor-area scenarios. `per` says what the area is counted per.
export const SCENARIOS = [
  { id: '4500', per: 'person', sqft: 4500, label: 'per person', note: 'The full budget from the brief, for every person.' },
  { id: '1500', per: 'person', sqft: 1500, label: 'per person', note: 'A generous share of a house.' },
  { id: 'hh', per: 'household', sqft: 6500, privateSqft: 4500, sharedSqft: 2000, label: 'per household',
    note: 'The Reference Homes budget: a private home plus a share of the building\'s commons.', link: 'homes.html' },
];

export const DEFAULTS = { scenario: '4500', sqft: 4500, floors: 30, floorsMin: 15, floorsMax: 150, theme: 'day' };
