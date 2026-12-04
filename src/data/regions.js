// Reference areas for the "about the size of ..." comparisons. Read on 2026-12-04.
// All areas are in square miles, as published.
//
// States and the District of Columbia: TOTAL area (land + water), US Census Bureau,
//   "State Area Measurements and Internal Point Coordinates" (2010 Census):
//   https://www.census.gov/geographies/reference-files/2010/geo/state-area.html
// Cities: LAND area of the incorporated city, US Census Bureau 2020 Gazetteer Files
//   (https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html),
//   read from the "2020 land area" column of Wikipedia's "List of United States cities by
//   population", which reproduces those files.
// Countries: total area, United Nations Statistics Division (Japan and Australia: CIA World
//   Factbook), read from Wikipedia's "List of countries and dependencies by area"; converted
//   there from km2.

export const REGION_SOURCES = [
  { id: 'census-state-area', title: 'US Census Bureau: State Area Measurements and Internal Point Coordinates (2010 Census)', url: 'https://www.census.gov/geographies/reference-files/2010/geo/state-area.html' },
  { id: 'census-gazetteer-2020', title: 'US Census Bureau: 2020 Gazetteer Files (city land areas), via Wikipedia\'s list of US cities by population', url: 'https://en.wikipedia.org/wiki/List_of_United_States_cities_by_population' },
  { id: 'un-country-area', title: 'United Nations Statistics Division country areas, via Wikipedia\'s list of countries and dependencies by area', url: 'https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area' },
];

// [name, total area sq mi] for the 50 states and DC. src: census-state-area
export const US_STATES_SQMI = [
  ['Alabama', 52420], ['Alaska', 665384], ['Arizona', 113990], ['Arkansas', 53179], ['California', 163695],
  ['Colorado', 104094], ['Connecticut', 5543], ['Delaware', 2489], ['District of Columbia', 68], ['Florida', 65758],
  ['Georgia', 59425], ['Hawaii', 10932], ['Idaho', 83569], ['Illinois', 57914], ['Indiana', 36420],
  ['Iowa', 56273], ['Kansas', 82278], ['Kentucky', 40408], ['Louisiana', 52378], ['Maine', 35380],
  ['Maryland', 12406], ['Massachusetts', 10554], ['Michigan', 96714], ['Minnesota', 86936], ['Mississippi', 48432],
  ['Missouri', 69707], ['Montana', 147040], ['Nebraska', 77348], ['Nevada', 110572], ['New Hampshire', 9349],
  ['New Jersey', 8723], ['New Mexico', 121590], ['New York', 54555], ['North Carolina', 53819], ['North Dakota', 70698],
  ['Ohio', 44826], ['Oklahoma', 69899], ['Oregon', 98379], ['Pennsylvania', 46054], ['Rhode Island', 1545],
  ['South Carolina', 32020], ['South Dakota', 77116], ['Tennessee', 42144], ['Texas', 268596], ['Utah', 84897],
  ['Vermont', 9616], ['Virginia', 42775], ['Washington', 71298], ['West Virginia', 24230], ['Wisconsin', 65496],
  ['Wyoming', 97813],
];
export const US_TOTAL_SQMI = 3796742; // 50 states + DC, total area. src: census-state-area

// [name, land area sq mi, phrase used in a sentence]. src: census-gazetteer-2020
export const US_CITIES_SQMI = [
  ['Miami', 36.0, 'the city of Miami'], ['San Francisco', 46.9, 'the city of San Francisco'], ['Boston', 48.3, 'the city of Boston'],
  ['Seattle', 83.8, 'the city of Seattle'], ['Denver', 153.1, 'the city of Denver'], ['Chicago', 227.7, 'the city of Chicago'],
  ['New York City', 300.5, 'New York City (all five boroughs)'], ['Los Angeles', 469.5, 'the city of Los Angeles'],
  ['Houston', 640.4, 'the city of Houston'], ['Jacksonville', 747.3, 'the city of Jacksonville'],
];

// [name, total area sq mi]. src: un-country-area. Only used above the largest state.
export const COUNTRIES_SQMI = [
  ['Mexico', 758449], ['Argentina', 1073500], ['India', 1269219], ['Australia', 2988900], ['Brazil', 3285862],
  ['Canada', 3855100], ['Russia', 6601667],
];

// One ladder, smallest first: { name, phrase, sqmi, kind, src }.
export const REFERENCE_AREAS = [
  ...US_CITIES_SQMI.map(([name, sqmi, phrase]) => ({ name, phrase, sqmi, kind: 'city', src: 'census-gazetteer-2020' })),
  ...US_STATES_SQMI.map(([name, sqmi]) => ({ name, phrase: name === 'District of Columbia' ? 'the District of Columbia' : name === 'New York' ? 'New York State' : name === 'Washington' ? 'Washington State' : name, sqmi, kind: 'state', src: 'census-state-area' })),
  ...COUNTRIES_SQMI.map(([name, sqmi]) => ({ name, phrase: name, sqmi, kind: 'country', src: 'un-country-area' })),
].sort((a, b) => a.sqmi - b.sqmi);

export const areaOf = (name) => REFERENCE_AREAS.find((r) => r.name === name) || null;
