// How Americans are housed today: the yardsticks the copy compares the offer with.
// Read on 2026-12-04. Pure data: safe to import from the page, the worker and Node tests.
//
// 1. EIA, Residential Energy Consumption Survey (RECS) 2024, Table HC10.9, "Average square
//    footage of U.S. homes, 2024". Preliminary data, released March 2026. The "All homes" row:
//    132.54 million housing units, 1,845 sq ft per housing unit and 782 sq ft per household
//    member (total square footage). "Total" counts all basements, finished or conditioned attic
//    space and conditioned attached garages; it is reported by the household, and imputed where
//    no exact figure was given. Rows by household size were read from the same table.
//    The final RECS 2020 table (released March 2023) gives 1,818 and 741 for the same two cells.
// 2. US Census Bureau, Characteristics of New Housing, highlights for 2025: "The median size of
//    a completed single-family home was 2,142 square feet." Multifamily units completed for rent:
//    median 1,000 sq ft.
//
// Both pages were opened through a fetch tool that returns extracted text; the PDFs could not
// be downloaded byte for byte from the build environment. The RECS rows are self-consistent
// (per-member = per-unit / members for one to four members).

export const TODAY = {
  accessed: '2026-12-04',
  // all occupied homes, of every type
  home: {
    year: 2024,
    preliminary: true,
    housingUnits: 132.54e6,
    avgSqftPerHome: 1845,
    avgSqftPerPerson: 782,
    // average total sq ft per home / per member, by number of household members
    byHouseholdSize: { 1: [1502, 1502], 2: [1954, 977], 3: [1962, 654], 4: [2099, 525] },
    singleFamilyDetachedSqft: 2313,
    apartment5PlusSqft: 918,
    src: 'recs-2024-hc10.9',
  },
  homeFinal2020: { year: 2020, avgSqftPerHome: 1818, avgSqftPerPerson: 741, src: 'recs-2020-hc10.9' },
  // new construction
  newHouse: { year: 2025, medianSqft: 2142, multifamilyForRentMedianSqft: 1000, src: 'census-chars-2025' },
};

export const TODAY_SOURCES = [
  { id: 'recs-2024-hc10.9', title: 'US Energy Information Administration: Residential Energy Consumption Survey 2024, Table HC10.9, Average square footage of U.S. homes (preliminary, March 2026)', short: 'EIA RECS 2024', url: 'https://www.eia.gov/consumption/residential/data/2024/hc/pdf/HC10.9_2024.pdf' },
  { id: 'recs-2020-hc10.9', title: 'US Energy Information Administration: Residential Energy Consumption Survey 2020, Table HC10.9, Average square footage of U.S. homes (March 2023)', short: 'EIA RECS 2020', url: 'https://www.eia.gov/consumption/residential/data/2020/hc/pdf/HC%2010.9.pdf' },
  { id: 'census-chars-2025', title: 'US Census Bureau: Characteristics of New Housing, highlights for 2025', short: 'Census Bureau, 2025', url: 'https://www.census.gov/construction/chars/highlights.html' },
];
