// Robots: how much work the build is, how many robots it takes, what they consume, and how fast
// robot factories could multiply.  Research data and model for the "Robots" page.
// Method, tables and caveats: docs/research/robots.md.  Check: node tests/robots.test.mjs
// (recomputes every number in HEADLINES from FACTS and PARAMS with its own formulas).
//
// Every number is one of three kinds:
//   fact        published and read on the page named by `src` (or plain arithmetic on such facts)
//   projection  a company's or an analyst's statement about the future, quoted, not endorsed
//   assumption  ours; the note says what it leans on
// Sources accessed 2026-12-04.  Nothing here is a forecast: it is arithmetic on stated inputs.

import { computeBill, PRODUCTION, INTENSITIES } from './materials.js';

const SQFT = 0.09290304;                 // m2 per square foot
const F = (value, unit, src, kind, note) => ({ value, unit, src, kind, note });
const P = (low, central, high, unit, kind, src, better, note) => ({ low, central, high, unit, kind, src, better, note });

export const SOURCES = [
  { id: 'audit', title: 'Reference homes audit: enclosed gross floor area per household (this repo, docs/homes/audit-numbers.md)', url: 'docs/homes/audit-numbers.md', accessed: '2026-12-04', date: '2026-12-04' },
  { id: 'census_hh', title: 'US Census Bureau, Historical Households Tables, Table HH-1 (as used in src/presets.js)', url: 'https://www.census.gov/data/tables/time-series/demo/families/households.html', accessed: '2026-12-04', date: '2026' },
  { id: 'burj_factsheet', title: 'Burj Khalifa official fact sheet (Emaar)', url: 'https://www.burjkhalifa.ae/en/assets/FACT-SHEET.pdf', accessed: '2026-12-04', date: 'undated' },
  { id: 'burj_design', title: 'Burj Khalifa official site: Design and construction', url: 'https://www.burjkhalifa.ae/en/the-tower/design-construction', accessed: '2026-12-04', date: 'undated' },
  { id: 'burj_wiki', title: 'Wikipedia: Burj Khalifa', url: 'https://en.wikipedia.org/wiki/Burj_Khalifa', accessed: '2026-12-04', date: '2026' },
  { id: 'bca_sg', title: 'Building and Construction Authority (Singapore): site productivity, m2 of floor area per man-day by building category, 2010 to 2021', url: 'https://file.go.gov.sg/site-productivity.pdf', accessed: '2026-12-04', date: '2022' },
  { id: 'bls_mf_1971', title: 'US Bureau of Labor Statistics Bulletin 1892: Labor and material requirements for private multifamily housing construction (survey year 1971)', url: 'https://fraser.stlouisfed.org/title/labor-material-requirements-private-multifamily-housing-construction-4764/fulltext', accessed: '2026-12-04', date: '1976' },
  { id: 'bls_sf_1969', title: 'US Bureau of Labor Statistics Bulletin 1755: Labor and material requirements for construction of private single-family houses (survey year 1969)', url: 'https://fraser.stlouisfed.org/title/labor-material-requirements-construction-private-single-family-houses-4762/fulltext', accessed: '2026-12-04', date: '1972' },
  { id: 'bdc_minisky', title: "Building Design + Construction: Asia's modular miracle (Broad Sustainable Building, Mini Sky City)", url: 'https://www.bdcnetwork.com/game-changers/article/55148189/asias-modular-miracle', accessed: '2026-12-04', date: '2015' },
  { id: 'nahb_time', title: 'NAHB: Which stage takes the most time while building a single-family home?', url: 'https://www.nahb.org/blog/2026/11/time-of-completion-single-family-home-2026', accessed: '2026-12-04', date: '2026-11-10' },
  { id: 'bls_iag23', title: 'US Bureau of Labor Statistics: Industries at a glance, Construction (NAICS 23)', url: 'https://www.bls.gov/iag/tgs/iag23.htm', accessed: '2026-12-04', date: '2026-12-04' },
  { id: 'bls_cps19', title: 'US Bureau of Labor Statistics, Current Population Survey table 19: persons at work by hours of work, 2025', url: 'https://www.bls.gov/cps/cpsaat19.htm', accessed: '2026-12-04', date: '2026' },
  { id: 'bls_atus', title: 'US Bureau of Labor Statistics, American Time Use Survey, Table 1 (2025 annual averages)', url: 'https://www.bls.gov/news.release/atus.t01.htm', accessed: '2026-12-04', date: '2026-06-25' },
  { id: 'fm_maint', title: 'FMLink / FM BENCHMARKING: Benchmarking maintenance staffing', url: 'https://www.fmlink.com/benchmarking-maintenance-staffing/', accessed: '2026-12-04', date: '2019-08-01' },
  { id: 'fm_jan', title: 'FMLink / FM BENCHMARKING: Benchmarking janitorial staffing', url: 'https://fmlink.com/articles/benchmarking-janitorial-staffing', accessed: '2026-12-04', date: '2019-09-01' },
  { id: 'eia_gen', title: 'US Energy Information Administration: Electricity in the United States, generation, capacity and sales', url: 'https://www.eia.gov/energyexplained/electricity/electricity-in-the-us-generation-capacity-and-sales.php', accessed: '2026-12-04', date: '2026' },
  { id: 'techspot_aiday', title: 'TechSpot: Tesla AI Day delivers a real Optimus prototype (AI Day 2022)', url: 'https://www.techspot.com/news/96169-tesla-ai-day-delivers-real-optimus-prototype-more.html', accessed: '2026-12-04', date: '2022-10-01' },
  { id: 'optimus_wiki', title: 'Wikipedia: Optimus (robot)', url: 'https://en.wikipedia.org/wiki/Optimus_(robot)', accessed: '2026-12-04', date: '2026' },
  { id: 'electrek_2025_01', title: 'Electrek: Elon Musk says Tesla aims to build 10,000 Optimus robots this year', url: 'https://electrek.co/2025/01/31/elon-musk-says-tesla-aims-to-build-10000-optimus-robots-this-year/', accessed: '2026-12-04', date: '2025-01-31' },
  { id: 'fortune_2025_01', title: 'Fortune: Elon Musk reveals massive plans for Tesla Optimus (Q4 2024 earnings call)', url: 'https://fortune.com/2025/01/30/elon-musk-reveals-massive-plans-tesla-optimus-self-driving-cars-humanoid-robots', accessed: '2026-12-04', date: '2025-01-30' },
  { id: 'register_2025_04', title: "The Register: Tesla's Optimus can't roll without rare earth magnets", url: 'https://www.theregister.com/2025/04/23/tesla_optimus_china/', accessed: '2026-12-04', date: '2025-04-23' },
  { id: 'register_2025_11', title: 'The Register: Musk gets approval for bumper Tesla payout', url: 'https://www.theregister.com/2025/11/07/musk_pay_package/', accessed: '2026-12-04', date: '2025-11-07' },
  { id: 'register_2026_01', title: 'The Register: Musk promises to make 1 million humanoid robots a year (Q4 2025 earnings call)', url: 'https://www.theregister.com/2026/01/29/truth_telling_man_always_tells_truth/', accessed: '2026-12-04', date: '2026-01-29' },
  { id: 'teslarati_vn', title: 'Teslarati: Elon Musk on Optimus as the first Von Neumann machine', url: 'https://www.teslarati.com/elon-musk-tesla-optimus-von-neumann-forecast', accessed: '2026-12-04', date: '2026-02-04' },
  { id: 'electrek_2026_04', title: 'Electrek: Tesla Optimus production (Q1 2026 earnings call)', url: 'https://electrek.co/2026/04/22/tesla-optimus-production/', accessed: '2026-12-04', date: '2026-04-22' },
  { id: 'techcrunch_2026_10', title: 'TechCrunch: Tesla starts Optimus robot production in California as profit falls 43%', url: 'https://techcrunch.com/2026/10/21/tesla-stars-optimus-robot-production-in-california-as-profit-falls-43/', accessed: '2026-12-04', date: '2026-10-21' },
  { id: 'nta_2026_10', title: 'Not a Tesla App: Tesla officially begins Optimus robot production (Q3 2026 earnings call)', url: 'https://notateslaapp.com/news/4866/tesla-officially-begins-optimus-robot-production', accessed: '2026-12-04', date: '2026-10-22' },
  { id: 'giga_texas', title: 'Wikipedia: Gigafactory Texas', url: 'https://en.wikipedia.org/wiki/Giga_Texas', accessed: '2026-12-04', date: '2026' },
  { id: 'figure03', title: 'Figure: Introducing Figure 03', url: 'https://figure.ai/news/introducing-figure-03', accessed: '2026-12-04', date: '2025-10-09' },
  { id: 'gadgeteer_f03', title: 'The Gadgeteer: Figure 03 humanoids walk out of BotQ', url: 'https://the-gadgeteer.com/2026/11/03/figure-03-humanoids-walk-out-of-botq/', accessed: '2026-12-04', date: '2026-11-03' },
  { id: 'atlas_2026', title: 'Boston Dynamics: Boston Dynamics unveils new Atlas robot to revolutionize industry (CES 2026)', url: 'https://bostondynamics.com/blog/boston-dynamics-unveils-new-atlas-robot-to-revolutionize-industry/', accessed: '2026-12-04', date: '2026-01-05' },
  { id: 'digit_guide', title: 'humanoid.guide: Agility Robotics Digit', url: 'https://humanoid.guide/product/digit/', accessed: '2026-12-04', date: '2026' },
  { id: 'ubtech_ft', title: 'VnExpress (reporting the Financial Times): Humanoid robots only half as efficient as humans, says UBTech', url: 'https://e.vnexpress.net/news/tech/tech-news/humanoid-robots-only-half-as-efficient-as-humans-says-third-largest-global-maker-ubtech-5009929.html', accessed: '2026-12-04', date: '2026-01-26' },
  { id: 'robotreport_bmw', title: 'The Robot Report: BMW Group deploys Figure 03 humanoid after tests of previous version', url: 'https://www.therobotreport.com/bmw-group-deploys-figure-03-humanoid-after-tests-previous-version/', accessed: '2026-12-04', date: '2026-06-29' },
  { id: 'gs_2026', title: '24/7 Wall St.: Goldman Sachs raises its humanoid robot forecast to 6.5 million by 2035', url: 'https://247wallst.com/investing/2026/09/14/goldman-sachs-just-supercharged-its-humanoid-robot-prediction-5x-to-6.5-million-by-2035/', accessed: '2026-12-04', date: '2026-09-14' },
  { id: 'ms_2025', title: 'Morgan Stanley: Humanoids, a $5 trillion market', url: 'https://www.morganstanley.com/insights/articles/humanoid-robot-market-5-trillion-by-2050', accessed: '2026-12-04', date: '2025-05-14' },
  { id: 'cru_2025', title: 'CRU Group: The next commodity battleground, humanoid robots', url: 'https://www.crugroup.com/en/communities/thought-leadership/2025/the-next-commodity-battleground-humanoid-robots/', accessed: '2026-12-04', date: '2025-10-16' },
  { id: 'spglobal_2026', title: 'S&P Global: Robot rise could be slowed by metals shortage, analysts say', url: 'https://www.spglobal.com/energy/en/news-research/latest-news/metals/021926-robot-rise-could-be-slowed-by-metals-shortage-analysts', accessed: '2026-12-04', date: '2026-02-19' },
  { id: 'adamas_2025', title: 'Adamas Intelligence: Humanoid robots and the future of motors and NdFeB markets', url: 'https://www.adamasintel.com/humanoid-robots-and-the-future-of-motors-and-ndfeb-markets/', accessed: '2026-12-04', date: '2025-02-14' },
  { id: 'adamas_atlas', title: 'Adamas Intelligence: What Boston Dynamics Atlas reveals about the future of NdFeB magnet demand', url: 'https://www.adamasintel.com/what-boston-dynamics-atlas-reveals-about-the-future-of-ndfeb-magnet-demand/', accessed: '2026-12-04', date: '2026-01-16' },
  { id: 'usgs_mcs2026', title: 'US Geological Survey: Mineral Commodity Summaries 2026', url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf', accessed: '2026-12-04', date: '2026' },
  { id: 'iea_cmo2026', title: 'International Energy Agency: Global Critical Minerals Outlook 2026, market overview', url: 'https://www.iea.org/reports/global-critical-minerals-outlook-2026/market-overview', accessed: '2026-12-04', date: '2026' },
  { id: 'giga_shanghai', title: 'Wikipedia: Gigafactory Shanghai', url: 'https://en.wikipedia.org/wiki/Giga_Shanghai', accessed: '2026-12-04', date: '2026' },
  { id: 'megafactory', title: "Jiemian Global: Tesla's Shanghai Megapack factory goes from groundbreaking to production in 9 months", url: 'https://en.jiemian.com/article/12334020.html', accessed: '2026-12-04', date: '2025-02' },
  { id: 'giga_berlin', title: 'Wikipedia: Gigafactory Berlin-Brandenburg', url: 'https://en.wikipedia.org/wiki/Gigafactory_Berlin-Brandenburg', accessed: '2026-12-04', date: '2026' },
  { id: 'giga_nevada', title: 'Wikipedia: Gigafactory Nevada', url: 'https://en.wikipedia.org/wiki/Gigafactory_Nevada', accessed: '2026-12-04', date: '2026' },
  { id: 'sp_leadtime', title: 'S&P Global Market Intelligence: From 6 years to 18 years, the increasing trend of mine lead times', url: 'https://www.spglobal.com/market-intelligence/en/news-insights/research/from-6years-to-18years-the-increasing-trend-of-mine-lead-times', accessed: '2026-12-04', date: '2025-04-11' },
  { id: 'iea_minerals', title: 'International Energy Agency: The role of critical minerals in clean energy transitions, reliable supply of minerals', url: 'https://www.iea.org/reports/the-role-of-critical-minerals-in-clean-energy-transitions/reliable-supply-of-minerals', accessed: '2026-12-04', date: '2021' },
  { id: 'cset_fabs', title: "Tom's Hardware, reporting the CSET study No Permits, No Fabs: US chip fab construction is among the slowest in the world", url: 'https://www.tomshardware.com/tech-industry/semiconductors/us-chip-fab-construction-is-among-the-slowest-in-the-world-a-complex-web-of-regulations-is-to-blame-according-to-study', accessed: '2026-12-04', date: '2024' },
  { id: 'sdi_sinton', title: 'Engineering News: Electric arc furnace flat roll steel mill, US (Steel Dynamics, Sinton, Texas)', url: 'https://www.engineeringnews.co.za/article/electric-arc-furnace-flat-roll-steel-mill-us-2019-12-13', accessed: '2026-12-04', date: '2019-12-13' },
  { id: 'cemnet_epcc', title: 'CemNet: Eastern Province Cement completes new kiln line in Khursaniyah', url: 'https://www.cemnet.com/News/story/181243/eastern-province-cement-completes-new-kiln-line-in-khursaniyah.html', accessed: '2026-12-04', date: '2026-04-27' },
  { id: 'fluor_quellaveco', title: 'Fluor: Quellaveco open pit copper mine', url: 'https://fluor.com/projects/quellaveco-open-pit-copper-mine', accessed: '2026-12-04', date: 'undated' },
  { id: 'usgs_ree', title: 'US Geological Survey: Mineral Commodity Summaries 2026, Rare earths', url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rare-earths.pdf', accessed: '2026-12-04', date: '2026' },
  { id: 'materials_js', title: 'Materials bill of the build (this repo, src/data/materials.js and docs/research/materials.md): totals, US and world output, reserves', url: 'docs/research/materials.md', accessed: '2026-12-04', date: '2026-12-04' },
  { id: 'ifr_2026', title: 'International Federation of Robotics: World Robotics 2026, Industrial Robots, sources and methods', url: 'https://ifr.org/img/worldrobotics/Sources___Methods_WR_2026_-_Industrial_Robots.pdf', accessed: '2026-12-04', date: '2026' },
];

// ---- facts and projections ------------------------------------------------------------------
export const FACTS = {
  // the world being built
  households: F(137.1e6, 'households', 'census_hh', 'fact', 'US households, 2026 (same figure as src/presets.js).'),
  population: F(341.8e6, 'people', 'census_hh', 'fact', 'US population, July 2025 (src/presets.js).'),
  grossM2PerHousehold: F(733, 'm2', 'audit', 'fact', 'Enclosed gross floor area per household (4,500 + 2,000 sq ft net, plus circulation and overhead), blended across the three reference buildings.'),

  // Burj Khalifa
  burjManHours: F(22e6, 'man-hours', 'burj_factsheet', 'fact', '"22 million man hours" (official fact sheet; Wikipedia repeats it). The fact sheet does not say whether fit-out or off-site work is included.'),
  burjPeakWorkers: F(12000, 'workers per day', 'burj_factsheet', 'fact', '"over 12,000 professionals and skilled workers" on site at the peak.'),
  burjFloorAreaM2: F(309473, 'm2', 'burj_wiki', 'fact', 'Tower floor area, 3,331,100 sq ft. The official fact sheet gives 5.67 (elsewhere 5.76) million sq ft "built-up area", which includes more than the tower floors.'),
  burjBuiltUpSqft: F(5.67e6, 'sq ft', 'burj_factsheet', 'fact', 'Total built-up area on the official fact sheet; used only for the low end of the Burj hours per m2.'),
  burjConcreteM3: F(330000, 'm3', 'burj_factsheet', 'fact', '330,000 m3 of concrete (fact sheet, official site and Wikipedia agree).'),
  burjRebarT: F(39000, 't', 'burj_factsheet', 'fact', '39,000 t of steel reinforcement per the official fact sheet and site. Wikipedia says 55,000 t; the difference is not explained.'),
  burjRebarWikiT: F(55000, 't', 'burj_wiki', 'fact', 'Wikipedia figure for rebar; conflicts with the official 39,000 t.'),
  burjCurtainWallM2: F(132190, 'm2', 'burj_factsheet', 'fact', 'Curtain wall area on the fact sheet.'),
  burjStart: F(2004.0, 'year', 'burj_design', 'fact', 'Excavation began January 2004.'),
  burjExteriorDone: F(2009.75, 'year', 'burj_wiki', 'fact', 'Exterior completed 1 October 2009; opened 4 January 2010.'),
  burjHoursPerM2: F(71.1, 'h/m2', 'burj_factsheet', 'fact', 'Derived: 22,000,000 / 309,473 m2.'),
  burjHoursPerM2BuiltUp: F(41.8, 'h/m2', 'burj_factsheet', 'fact', 'Derived: 22,000,000 / (5.67 million sq ft x 0.0929 m2).'),

  // other labour references (on-site unless noted)
  sgPublicHousingM2PerManDay: F(0.554, 'm2/man-day', 'bca_sg', 'fact', 'Singapore public housing (high-rise concrete apartment blocks), 2021. One man-day = 8 hours, site workers only.'),
  sgNonLandedM2PerManDay: F(0.395, 'm2/man-day', 'bca_sg', 'fact', 'Singapore private non-landed residential (condominium towers), 2021.'),
  sgLandedM2PerManDay: F(0.204, 'm2/man-day', 'bca_sg', 'fact', 'Singapore landed houses, 2021.'),
  sgManDayHours: F(8, 'h', 'bca_sg', 'fact', '"1 manday is defined as 1 man working for 8 hours".'),
  sgPublicHousingHoursPerM2: F(14.4, 'h/m2', 'bca_sg', 'fact', 'Derived: 8 / 0.554.'),
  sgNonLandedHoursPerM2: F(20.3, 'h/m2', 'bca_sg', 'fact', 'Derived: 8 / 0.395.'),
  sgLandedHoursPerM2: F(39.2, 'h/m2', 'bca_sg', 'fact', 'Derived: 8 / 0.204.'),
  usMultifamilyOnsiteHoursPer100Sqft: F(64.8, 'h per 100 sq ft', 'bls_mf_1971', 'fact', 'US private multifamily (mostly low and mid-rise apartments, average project 157 units of 979 sq ft), on-site employee-hours, 1971.'),
  usMultifamilyTotalHoursPer100Sqft: F(164, 'h per 100 sq ft', 'bls_mf_1971', 'fact', 'Same survey, on-site + builders\' off-site (10) + other industries (89): materials, transport, trade, services.'),
  usMultifamilyUpstreamPerOnsiteHour: F(1.5, 'h per on-site h', 'bls_mf_1971', 'fact', '"an additional 1.5 employee-hours of effort" off site for every on-site hour.'),
  usMultifamilyOnsiteHoursPerM2: F(6.98, 'h/m2', 'bls_mf_1971', 'fact', 'Derived: 64.8 / (100 x 0.0929).'),
  usSingleFamilyOnsiteHoursPer100Sqft: F(82, 'h per 100 sq ft', 'bls_sf_1969', 'fact', 'US private single-family houses, 1969: 1,337 on-site hours for a 1,622 sq ft house.'),
  usSingleFamilyTotalHoursPer100Sqft: F(217, 'h per 100 sq ft', 'bls_sf_1969', 'fact', 'Same survey including contractors\' offices and other industries.'),
  usSingleFamilyUpstreamPerOnsiteHour: F(1.6, 'h per on-site h', 'bls_sf_1969', 'fact', '0.2 h in contractors\' offices + 1.4 h in other industries per on-site hour.'),
  usSingleFamilyOnsiteHoursPerM2: F(8.83, 'h/m2', 'bls_sf_1969', 'fact', 'Derived: 82 / (100 x 0.0929).'),
  usSingleFamilyBuildWeeks: F(25.3, 'weeks', 'nahb_time', 'fact', 'Average time to build a single-family home for sale, NAHB October 2026 survey. NAHB publishes no labour hours.'),
  miniSkyFloorAreaM2: F(180000, 'm2', 'bdc_minisky', 'fact', 'Mini Sky City, Changsha: 57 storeys, 2,736 factory-made modules, "more than 90% of the components" prefabricated.'),
  miniSkySiteWorkers: F(1200, 'workers', 'bdc_minisky', 'fact', 'Three shifts of 400.'),
  miniSkySiteDays: F(19, 'working days', 'bdc_minisky', 'fact', 'Site assembly.'),
  miniSkyFactoryWorkers: F(1800, 'workers', 'bdc_minisky', 'fact', 'Factory headcount.'),
  miniSkyFactoryMonths: F(4.5, 'months', 'bdc_minisky', 'fact', 'Module fabrication before site work.'),
  miniSkyFactoryHoursPerMonth: F(208, 'h/month', null, 'assumption', '26 days x 8 h per worker per month; the article gives headcount and months, not hours.'),
  miniSkySiteHoursPerM2: F(1.01, 'h/m2', 'bdc_minisky', 'assumption', 'Derived: 1,200 x 19 days x 8 h / 180,000 m2 (8-hour shifts assumed).'),
  miniSkyTotalHoursPerM2: F(10.4, 'h/m2', 'bdc_minisky', 'assumption', 'Derived: site hours + 1,800 x 4.5 months x 208 h, over 180,000 m2. Factory-built best case; interior fit-out level unknown.'),

  // people at work today
  usConstructionEmployment: F(8.372e6, 'employees', 'bls_iag23', 'fact', 'Construction, all employees, November 2026 (preliminary).'),
  usConstructionWeeklyHours: F(39.5, 'h/week', 'bls_iag23', 'fact', 'Average weekly hours, all employees, construction, November 2026 (preliminary).'),
  usPersonsAtWork: F(157.736e6, 'people', 'bls_cps19', 'fact', 'Persons at work, all industries, 2025 annual average.'),
  usAverageWeeklyHours: F(38.3, 'h/week', 'bls_cps19', 'fact', 'Average hours, persons at work, 2025.'),

  // upkeep benchmarks
  maintSqftPerFteQ1: F(73000, 'gross sq ft per FTE', 'fm_maint', 'fact', 'Maintenance staffing, offices of 125,000 to 250,000 sq ft, first quartile.'),
  maintSqftPerFteMedian: F(65000, 'gross sq ft per FTE', 'fm_maint', 'fact', 'Same, median.'),
  maintSqftPerFteQ3: F(50000, 'gross sq ft per FTE', 'fm_maint', 'fact', 'Same, third quartile.'),
  janSqftPerFteBest: F(35000, 'sq ft per janitor', 'fm_jan', 'fact', 'Top of the reported range of area cleaned per person.'),
  janSqftPerFteMid: F(19500, 'sq ft per janitor', 'fm_jan', 'fact', 'Mid-point of the middle half of respondents, "between approximately 21,000 and 18,000 SF cleaned per person".'),
  janSqftPerFteWorst: F(9000, 'sq ft per janitor', 'fm_jan', 'fact', 'Bottom of the reported range.'),
  fteHoursPerYear: F(2080, 'h/yr', null, 'assumption', 'One full-time equivalent = 40 h x 52 weeks.'),
  atusHouseworkHoursPerDay: F(0.56, 'h/day per person 15+', 'bls_atus', 'fact', 'Housework, 2025.'),
  atusFoodPrepHoursPerDay: F(0.71, 'h/day per person 15+', 'bls_atus', 'fact', 'Food preparation and cleanup, 2025.'),
  atusLawnHoursPerDay: F(0.19, 'h/day per person 15+', 'bls_atus', 'fact', 'Lawn and garden care, 2025.'),
  atusHouseholdActivitiesHoursPerDay: F(1.99, 'h/day per person 15+', 'bls_atus', 'fact', 'All household activities, 2025.'),

  // energy and materials today
  usGenerationTWh: F(4429, 'TWh/yr', 'eia_gen', 'fact', 'US utility-scale generation, 2025 (preliminary).'),
  globalBatteryDemandGWh: F(1500, 'GWh/yr', 'iea_cmo2026', 'fact', '"Global battery demand grew by over 35% in 2025, surpassing 1.5 TWh".'),
  batteryDemandGrowth2025: F(0.35, 'per year', 'iea_cmo2026', 'fact', 'Growth of global battery demand in 2025 ("over 35%").'),
  usAluminumConsumptionT: F(5.7e6, 't/yr', 'usgs_mcs2026', 'fact', 'US apparent consumption of aluminium, 2025 estimate.'),
  worldAluminumProductionT: F(74e6, 't/yr', 'usgs_mcs2026', 'fact', 'World smelter production, 2025 estimate.'),
  usCopperConsumptionT: F(2.2e6, 't/yr', 'usgs_mcs2026', 'fact', 'US apparent consumption of refined copper, 2025 estimate.'),
  worldCopperMineT: F(23e6, 't/yr', 'usgs_mcs2026', 'fact', 'World mine production of copper, 2025 estimate.'),
  worldRareEarthT: F(390000, 't/yr', 'usgs_mcs2026', 'fact', 'World production of rare earth elements, 2025 estimate (all rare earths, of which the magnet metals are a minority).'),

  // robots as published
  optimusBatteryKWh: F(2.3, 'kWh', 'techspot_aiday', 'fact', 'Tesla AI Day 2022 prototype: "a 2.3 kWh battery centrally located in its torso".'),
  optimusMassKg2022: F(73, 'kg', 'techspot_aiday', 'fact', 'AI Day 2022 prototype. No mass, battery or runtime has been published for the 2026 production design.'),
  optimusMassKgPlanned: F(57, 'kg', 'optimus_wiki', 'projection', 'Planned mass announced in 2021 (125 lb), with a 20 kg carrying capacity.'),
  optimusHandDof: F(22, 'degrees of freedom per hand', 'optimus_wiki', 'fact', 'Third-generation hands (2024); the 2026 production design is reported to keep 22.'),
  optimusUniqueParts: F(10000, 'parts', 'electrek_2026_04', 'fact', 'Musk, Q1 2026 call: the line "will move as fast as the least lucky, slowest, dumbest part in the entire 10,000".'),
  figure03BatteryKWh: F(2.3, 'kWh', 'gadgeteer_f03', 'fact', 'Figure 03, torso pack.'),
  figure03RuntimeH: F(5, 'h', 'gadgeteer_f03', 'fact', '"about 5 hours at peak performance" (maker\'s claim).'),
  figure03ChargeKW: F(2, 'kW', 'figure03', 'fact', 'Wireless charging through the feet "at 2 kW".'),
  figure03MassKg: F(61, 'kg', 'gadgeteer_f03', 'fact', 'Figure 03; payload 20 kg, walking speed 1.2 m/s.'),
  atlasLiftKg: F(50, 'kg', 'atlas_2026', 'fact', 'Electric Atlas product version: lifts up to 50 kg, 56 degrees of freedom, swaps its own batteries, works from -20 to 40 C. Mass and battery size are not on the page.'),
  digitMassKg: F(76, 'kg', 'digit_guide', 'fact', 'Agility Digit per the spec table (the same page\'s text says 65 kg); payload 16 kg; third-party listing, not the maker.'),
  ubtechProductivityLow: F(0.3, 'x human', 'ubtech_ft', 'fact', 'UBTech (Jan 2026): Walker S2 matches "just 30-50% of human productivity", and only in tasks such as stacking boxes and quality control.'),
  ubtechProductivityHigh: F(0.5, 'x human', 'ubtech_ft', 'fact', 'Upper end of the same statement.'),
  ubtechProductivityTarget2027: F(0.8, 'x human', 'ubtech_ft', 'projection', 'UBTech aims for "80% of human efficiency" by 2027.'),
  figureBmwVehicles: F(30000, 'vehicles', 'robotreport_bmw', 'fact', 'Figure 02 loaded sheet-metal parts at BMW Spartanburg for 11 months, supporting production of more than 30,000 X3s. No hours, cycle times or failure rates were published.'),
  humanoidsInstalled2025: F(16000, 'robots', 'ubtech_ft', 'fact', 'Counterpoint Research: about 16,000 humanoids installed worldwide in 2025 (Omdia: 13,318 shipped).'),
  industrialRobotLifeYears: F(12, 'years', 'ifr_2026', 'fact', 'IFR assumes "an average service life of 12 years" for industrial robots; a pilot study suggested 15.'),
  motorsPerHumanoid: F(30, 'motors', 'adamas_atlas', 'fact', '"around 30-40 degrees of freedom (enabled by ~30-40 motors and actuators)", each with rare-earth magnets.'),

  // Tesla: what was said and what has happened (see TESLA_TIMELINE for wording)
  teslaFremontLinePerYear: F(1e6, 'robots/yr', 'optimus_wiki', 'projection', 'Design capacity of the first Optimus line at Fremont (Tesla Q1 2026 update, 22 April 2026).'),
  teslaTexasLinePerYear: F(10e6, 'robots/yr', 'optimus_wiki', 'projection', 'Planned long-term capacity of a second line at Gigafactory Texas, starting 2027.'),
  teslaWeeklyTargetEnd2027: F(20000, 'robots/week', 'techcrunch_2026_10', 'projection', 'Musk, 21 October 2026: 20,000 a week by the end of 2027.'),
  teslaLongRunPerYear: F(100e6, 'robots/yr', 'fortune_2025_01', 'projection', 'Musk, 29 January 2025: "It doesn\'t take very many years before we\'re making 100 million of these things a year".'),
  teslaCostTargetUsd: F(20000, 'USD', 'fortune_2025_01', 'projection', 'Musk, 29 January 2025: "the production cost of Optimus will be less than $20,000" at about a million a year; price "set by the market demand". In October 2024 he put the price near $30,000.'),
  tesla2025Plan: F(10000, 'robots', 'electrek_2025_01', 'projection', 'Musk, January 2025: "The normal internal plan calls for roughly 10,000 Optimus robots to be built this year." Missed; in January 2026 he said Optimus was not used in Tesla\'s factories "in a material way".'),
  ndfebMultipleFor10Billion: F(186, 'x world yearly NdFeB output', 'adamas_2025', 'projection', 'Adamas Intelligence: 10 billion humanoids by 2040 "would consume the equivalent of 186-times current global annual NdFeB magnet production".'),
  teslaExternalDeliveries: F(0, 'robots', 'nta_2026_10', 'fact', 'No Optimus had been delivered to an outside customer as of the Q3 2026 call (21 October 2026); first deliveries expected "around the end of 2027".'),
  teslaLineTeardownDays: F(46, 'days', 'nta_2026_10', 'fact', 'Time Tesla says it took to tear down the Model S and X lines at Fremont in summer 2026 to make room for Optimus.'),
  gigaTexasFloorAreaM2: F(930000, 'm2', 'giga_texas', 'fact', '10,000,000 sq ft.'),
  gigaTexasCostUsd: F(10e9, 'USD', 'giga_texas', 'projection', 'Musk, December 2021: "a total investment of at least $10B".'),
  gigaTexasMonthsToTrialProduction: F(13, 'months', 'giga_texas', 'fact', 'Construction began July 2020; first complete Model Y in the last week of August 2021 (trial production).'),
  gigaTexasMonthsToDeliveries: F(21, 'months', 'giga_texas', 'fact', 'First deliveries of cars built there on 7 April 2022.'),

  // Gigafactory Shanghai, the fastest Tesla factory, and the others for contrast
  shanghaiLandLease: F(2018.79, 'year', 'giga_shanghai', 'fact', '17 October 2018: Tesla wins the 50-year lease on 86 hectares (864,885 m2) for CN¥973 million.'),
  shanghaiGroundbreaking: F(2019.02, 'year', 'giga_shanghai', 'fact', 'Groundbreaking on 7 January 2019.'),
  shanghaiDaysToAcceptance: F(224, 'days', 'giga_shanghai', 'fact', 'Derived: 7 January to 19 August 2019, when the plant received its comprehensive acceptance certificate. Tesla later said it was built in ten months.'),
  shanghaiDaysToTrialProduction: F(267, 'days', 'giga_shanghai', 'fact', 'Derived: 7 January to 1 October 2019; "general assembly of Model 3s was operating by October 2019" (no day given, so 1 October is the earliest reading).'),
  shanghaiDaysToFirstDeliveries: F(357, 'days', 'giga_shanghai', 'fact', 'Derived: 7 January to 30 December 2019, when 15 cars went to Tesla employees.'),
  shanghaiDaysToPublicDeliveries: F(365, 'days', 'giga_shanghai', 'fact', 'Derived: 7 January 2019 to 7 January 2020, first customer deliveries.'),
  shanghaiWeeklyEarly2020: F(1000, 'cars/week', 'giga_shanghai', 'fact', 'About 1,000 a week in early 2020; line capacity 2,000 a week with Saturday overtime.'),
  shanghaiWeeklyEnd2020: F(8000, 'cars/week', 'giga_shanghai', 'fact', 'Line capacity of about 8,000 a week by the end of 2020, a year after first deliveries.'),
  shanghaiPhase1TargetPerYear: F(250000, 'cars/yr', 'giga_shanghai', 'projection', 'Phase 1 target.'),
  shanghaiCapacity2021: F(450000, 'cars/yr', 'giga_shanghai', 'fact', 'About 450,000 a year in April 2021.'),
  shanghaiCapacity2023: F(750000, 'cars/yr', 'giga_shanghai', 'fact', 'Over 750,000 a year as of July 2023. (A figure above 950,000 could not be found on a page we opened.)'),
  shanghaiBuiltTotal: F(4e6, 'cars', 'giga_shanghai', 'fact', 'Tesla, 8 December 2025: 4,000,000 vehicles built at the plant.'),
  shanghaiInvestmentUsd: F(2e9, 'USD', 'giga_shanghai', 'fact', 'Minimum investment of CN¥14 billion (US$2 billion) under the land grant; loans of US$521 million and later $1.4 billion from Chinese banks.'),
  shanghaiEmployees: F(20000, 'employees', 'giga_shanghai', 'fact', 'June 2023.'),
  megafactoryMonths: F(9, 'months', 'megafactory', 'fact', 'Shanghai Megapack factory: production began 11 February 2025, "less than nine months after breaking ground in May 2024". Target 10,000 Megapacks a year, nearly 40 GWh.'),
  berlinYearsToOpening: F(2.1, 'years', 'giga_berlin', 'fact', 'Derived: site clearing allowed February 2020, opened 22 March 2022; 1,000 a week on 17 June 2022 and 5,000 a week by 25 March 2023. Final environmental approval came only in March 2022.'),
  nevadaYearsToCells: F(2.5, 'years', 'giga_nevada', 'fact', 'Derived: grading in summer 2014, mass production of cells from January 2017; 35 GWh a year theoretical capacity by May 2019.'),
  texasYearsToDeliveries: F(1.75, 'years', 'giga_texas', 'fact', 'Derived: 21 months from July 2020 to 7 April 2022.'),

  // real lead times for the supply chain
  mineDiscoveryToProductionYears: F(17.8, 'years', 'sp_leadtime', 'fact', 'Average for mines that started between 2020 and 2024, nearly three times the 1990s figure; "extended periods for exploration, permitting and financing".'),
  mineExplorationYears: F(12, 'years', 'iea_minerals', 'fact', 'Major mines, 2010 to 2019: "more than 12 years to complete exploration and feasibility studies" out of "over 16 years" in all.'),
  mineConstructionYears: F(4.5, 'years', 'iea_minerals', 'fact', '"4-5 years for the construction phase" of a major mine.'),
  quellavecoCopperTpy: F(300000, 't/yr', 'fluor_quellaveco', 'fact', 'Quellaveco, Peru: about 300,000 t of copper a year from 127,500 t of ore a day; first copper mid-2022. Hours and cost are not on the page.'),
  fabBuildDaysUS: F(736, 'days', 'cset_fabs', 'fact', 'Average from start of construction to production for US fabs, 1990 to 2020 (about 635 fabs worldwide in the study).'),
  fabBuildDaysJapan: F(584, 'days', 'cset_fabs', 'fact', 'Japan, the fastest; Taiwan 654, China 701, Europe and the Middle East 690.'),
  steelMillBuildYears: F(1.5, 'years', 'sdi_sinton', 'projection', 'Steel Dynamics, Sinton: construction from early 2020, operations planned for mid-2021.'),
  steelMillCostUsd: F(1.9e9, 'USD', 'sdi_sinton', 'projection', 'Estimated investment for the Sinton electric-arc flat-roll mill.'),
  steelMillShortTons: F(3e6, 'short tons/yr', 'sdi_sinton', 'projection', 'Planned capacity "about three-million tons a year".'),
  cementLineBuildYears: F(2.2, 'years', 'cemnet_epcc', 'fact', 'Derived: 10,000 t/day clinker line at Khursaniyah, contract signed February 2024, trial production reported 27 April 2026.'),
  usdPerHumanHour: F(100, 'USD/h', null, 'assumption', 'Used only to turn a plant\'s cost into hours when no hours are published: all-in cost of an hour of work including equipment makers. Not sourced.'),
  rareEarthReservesT: F(85e6, 't REO', 'usgs_ree', 'fact', 'World reserves "more than 85,000,000 tons" of rare-earth oxide; China 44 million, Brazil 21 million.'),
  rareEarthReservesUsT: F(1.9e6, 't REO', 'usgs_ree', 'fact', 'US reserves; US mine production 51,000 t in 2025.'),
  copperReservesWorldMt: F(980, 'Mt', 'materials_js', 'fact', 'World copper reserves, USGS 2026, as stored in src/data/materials.js (the test checks the two agree). Identified resources 1,500 Mt and undiscovered 3,500 Mt.'),
  copperReservesUsMt: F(47, 'Mt', 'materials_js', 'fact', 'US copper reserves, same source.'),
  lithiumReservesWorldMt: F(37, 'Mt', 'materials_js', 'fact', 'World lithium reserves, same source; world output 0.29 Mt a year.'),

  // other makers and analysts
  figureBotQPerYear: F(12000, 'robots/yr', 'figure03', 'projection', 'Figure: first line "capable of producing up to 12,000 humanoid robots per year", goal 100,000 over four years.'),
  figureBuilt: F(1000, 'robots', 'gadgeteer_f03', 'fact', 'Figure marked its 1,000th Figure 03 on 23 July 2026.'),
  atlasFactoryPerYear: F(30000, 'robots/yr', 'atlas_2026', 'projection', 'Boston Dynamics / Hyundai: a new factory "capable of producing 30,000 robots per year".'),
  ubtechTarget2026: F(10000, 'robots', 'ubtech_ft', 'projection', 'UBTech delivered 1,000 factory humanoids in 2025 and aims to produce 10,000 by the end of 2026.'),
  gsShipments2026: F(75000, 'robots/yr', 'gs_2026', 'projection', 'Goldman Sachs, September 2026 (raised from 51,000).'),
  gsShipments2030: F(890000, 'robots/yr', 'gs_2026', 'projection', 'Goldman Sachs, September 2026 (raised from 256,000).'),
  gsShipments2035: F(6.5e6, 'robots/yr', 'gs_2026', 'projection', 'Goldman Sachs, September 2026 (raised from 1.4 million); market about $138 billion.'),
  msHumanoids2050: F(1e9, 'robots in use', 'ms_2025', 'projection', 'Morgan Stanley, May 2025: "more than 1 billion humanoids in use by 2050", 90% industrial and commercial; price about $50,000 by 2050.'),
  cruHumanoids2050: F(400e6, 'robots built', 'cru_2025', 'projection', 'CRU moderate scenario: 100 million by 2040, 400 million by 2050.'),
  muskRobots2040: F(10e9, 'robots', 'spglobal_2026', 'projection', 'Musk\'s projection of 10 billion robots by 2040. Adamas: it would take about 186 times today\'s yearly NdFeB magnet output; S&P: over 100 times magnets, over 10 times lithium, about 4 times copper.'),
};

// Tesla's statements in order, with the wording as reported.  kind: 'projection' unless it happened.
export const TESLA_TIMELINE = [
  { date: '2021-08-19', kind: 'projection', src: 'optimus_wiki', text: 'Optimus announced at AI Day: 5 ft 8 in, 125 lb, carries 45 lb; for work that is "dangerous, repetitive and boring".' },
  { date: '2022-04', kind: 'projection', src: 'optimus_wiki', text: 'Musk hopes for production-ready robots by 2023. (Missed.)' },
  { date: '2022-09-30', kind: 'fact', src: 'techspot_aiday', text: 'AI Day 2022: walking prototype, 73 kg, 2.3 kWh battery; price aim "less than $20,000".' },
  { date: '2024-06', kind: 'projection', src: 'optimus_wiki', text: 'Musk: limited production in 2025, over 1,000 robots for Tesla\'s own factories, other companies in 2026. (Missed.)' },
  { date: '2024-10', kind: 'projection', src: 'optimus_wiki', text: 'Musk estimates a purchase price of around US$30,000.' },
  { date: '2025-01-29', kind: 'projection', src: 'fortune_2025_01', text: '"The normal internal plan calls for roughly 10,000 Optimus robots to be built this year." "Will we succeed in building 10,000 exactly by the end of December this year? Probably not. But will we succeed in making several thousand? Yes, I think we will." Next lines: 10,000 a month, then 100,000 a month. "It doesn\'t take very many years before we\'re making 100 million of these things a year." Production cost "less than $20,000" at about a million a year. (The 2025 target was missed.)' },
  { date: '2025-04-22', kind: 'fact', src: 'register_2025_04', text: 'China\'s export controls on rare-earth magnets hit Optimus: "Hopefully, we\'ll get a license to use the rare earth magnets."' },
  { date: '2025-11-06', kind: 'projection', src: 'register_2025_11', text: 'Shareholders approve a pay plan whose milestones include one million robots delivered within ten years. Musk: "I think there could be tens of billions of Optimus robots out there."' },
  { date: '2026-01-28', kind: 'fact', src: 'register_2026_01', text: 'Musk: "We have had Optimus do some basic tasks in the factory." "It\'s not in usage in our factories in a material way." Also: "I\'m confident that we\'ll get to a million units a year in Fremont of Optimus 3", with no "significant Optimus production volume until probably the end of this year".' },
  { date: '2026-02-03', kind: 'projection', src: 'teslarati_vn', text: 'Musk on X: "Optimus will be the first Von Neumann machine, capable of building civilization by itself on any viable planet."' },
  { date: '2026-04-22', kind: 'projection', src: 'electrek_2026_04', text: 'Q1 2026: "First-generation production lines for Optimus are being installed" at Fremont, designed for 1 million robots a year; a Texas line for 10 million a year from 2027. Musk: initial output "quite slow"; predicting the 2026 rate is "literally impossible". Generation 3 reveal slips from Q1 to "probably middle of this year".' },
  { date: '2026-10-21', kind: 'fact', src: 'nta_2026_10', text: 'Q3 2026: Tesla has "started what I\'d call early production on a high-volume line in Fremont"; "the bots coming off this line are the first production quality bots that we have manufactured". No unit count given. Target 20,000 a week by the end of 2027; outside deliveries around the end of 2027; "still quite a lot of work to do with regard to the AI".' },
];

// ---- parameters (low <= central <= high; `better` says which end means less work or fewer robots)
export const PARAMS = {
  // Part 1: the work
  onsiteHoursPerM2: P(7, 20, 71, 'h/m2', 'assumption', 'bca_sg', 'low',
    'On-site hours per m2 of gross floor area. Low: US multifamily 1971 (6.98). Central: Singapore private apartment towers 2021 (20.3). High: Burj Khalifa (71.1).'),
  cityShare: P(0.08, 0.15, 0.30, 'fraction of building hours', 'assumption', null, 'low',
    'Streets, parks, transit and utilities, as extra hours on top of the buildings. Not sourced. The energy system is not included.'),
  upstreamPerOnsiteHour: P(1.0, 1.5, 2.0, 'h per on-site h', 'assumption', 'bls_mf_1971', 'low',
    'Off-site hours (materials, transport, trade, services, builders\' offices) per on-site hour. Central is the 1971 US survey figure (single-family: 1.6); the ends are ours.'),
  // upkeep
  maintHoursPerM2Yr: P(0.307, 0.344, 0.448, 'h/m2/yr', 'fact', 'fm_maint', 'low',
    'Building maintenance: 2,080 h per FTE over 73,000 / 65,000 / 50,000 gross sq ft per FTE (office quartiles; homes with kitchens and bathrooms may need more).'),
  cleanHoursPerM2Yr: P(0.640, 1.148, 2.488, 'h/m2/yr', 'fact', 'fm_jan', 'low',
    'Cleaning: 2,080 h per janitor over 35,000 / 19,500 / 9,000 sq ft, applied to the whole gross area at a commercial standard.'),
  serviceHoursPerHouseholdDay: P(0.5, 1.0, 2.0, 'h/day per household', 'assumption', 'bls_atus', 'low',
    'Dishes, laundry, deliveries, landscaping, care lifting. For scale, Americans aged 15+ spend 0.71 h a day on food preparation and cleanup and 0.19 h on lawn and garden.'),
  // Part 2: the robot
  productivity: P(0.3, 0.5, 1.0, 'x human', 'assumption', 'ubtech_ft', 'high',
    'Useful work per robot-hour relative to a human hour. 0.3 to 0.5 is what UBTech reported in January 2026 for simple factory tasks; 1.0 is parity. No measurement exists for construction work.'),
  workHoursPerDay: P(16, 20, 23, 'h/day', 'assumption', 'gadgeteer_f03', 'high',
    'Hours working per day. A 2.3 kWh pack lasting about 5 h and recharged at 2 kW gives 5 / (5 + 1.15) = 81% duty, about 19.5 h; battery swapping gives more.'),
  availability: P(0.80, 0.90, 0.95, 'fraction', 'assumption', null, 'high', 'Share of days not lost to breakdown, servicing or waiting.'),
  repairShare: P(0.01, 0.03, 0.08, 'robot-hours per operating hour', 'assumption', null, 'low',
    'Share of the fleet\'s working hours spent repairing and servicing robots. No published figure for humanoids.'),
  workPowerKW: P(0.25, 0.46, 1.0, 'kW', 'assumption', 'gadgeteer_f03', 'low',
    'Average draw while working. Central = Figure 03: 2.3 kWh over about 5 h. High allows for heavy site work.'),
  idlePowerKW: P(0.05, 0.10, 0.20, 'kW', 'assumption', null, 'low', 'Draw while docked or waiting.'),
  chargeEfficiency: P(0.80, 0.85, 0.92, 'fraction', 'assumption', null, 'high', 'Grid to battery to motor, including wireless charging losses.'),
  serviceLifeYears: P(5, 10, 15, 'years', 'assumption', 'ifr_2026', 'high',
    'Years before a robot is replaced. Fixed industrial robots are counted at 12 years by the IFR; a walking machine with 30 to 40 actuators is assumed to last less.'),
  batteryKWh: P(2.3, 2.3, 2.3, 'kWh', 'fact', 'techspot_aiday', 'low', 'Optimus (2022) and Figure 03 both carry 2.3 kWh.'),
  batteryCycleLife: P(1500, 3000, 6000, 'full cycles', 'assumption', null, 'high', 'Full charge cycles before the pack is replaced.'),
  robotMassKg: P(57, 65, 76, 'kg', 'assumption', 'gadgeteer_f03', 'low', 'Optimus plan 57 kg, Figure 03 61 kg, Optimus 2022 prototype 73 kg, Digit 76 kg.'),
  aluminumKg: P(17, 21, 25, 'kg per robot', 'fact', 'cru_2025', 'low', 'CRU: "aluminum comprises 17-25 kg (structural framework)".'),
  copperKg: P(4, 6, 8, 'kg per robot', 'fact', 'cru_2025', 'low', 'CRU: "copper accounts for 4-8 kg (actuators and wiring)".'),
  batteryMetalsKg: P(4, 6, 8, 'kg per robot', 'fact', 'cru_2025', 'low', 'CRU: "battery metals total 4-8 kg (lithium, nickel, cobalt)".'),
  rareEarthKg: P(1, 1.5, 2, 'kg per robot', 'fact', 'cru_2025', 'low', 'CRU: "rare earth elements contribute 1-2 kg (motor magnets)".'),
  // Part 3: replication
  firstFactoryYears: P(1, 2, 4, 'years from start', 'assumption', 'techcrunch_2026_10', 'low',
    'Time until the first, human-built factory runs at its full rate. Low = Tesla\'s target of 20,000 a week by the end of 2027. Tesla\'s earlier dates (production in 2023, thousands in 2025) slipped by about three years.'),
  factoryOutputPerYear: P(0.1e6, 1e6, 10e6, 'robots/yr', 'projection', 'optimus_wiki', 'high',
    'Robots per factory per year. Central = Tesla\'s Fremont line design; high = its planned Texas line; low = ten times Figure\'s first line.'),
  generationYears: P(1, 2, 4, 'years', 'assumption', 'giga_texas', 'low',
    'Time to build and equip a factory and bring it to full rate. Gigafactory Texas took 13 months to a first car and 21 months to deliveries.'),
  factoryHumanHours: P(2e7, 1e8, 4e8, 'human-hours', 'assumption', 'giga_texas', 'low',
    'Work to build and equip one factory including its share of suppliers. Central: a 930,000 m2 plant at 20 h/m2 on site x 2.5 = 46.5 million hours, doubled for tooling.'),
  reinvestShare: P(0.05, 0.2, 0.5, 'fraction of fleet', 'assumption', null, 'high', 'Most of the fleet that may be put to building factories while factories are still being added.'),
  capacityGrowthPerYear: P(0.20, 0.35, 0.86, 'per year', 'assumption', 'iea_cmo2026', 'high',
    'Conservative scenario: ceiling on yearly growth of robot output set by suppliers. Central = growth of world battery demand in 2025 (35%). High = growth implied by Goldman Sachs\' shipment forecast for 2026 to 2030 (75,000 to 890,000).'),
  rareEarthShare: P(0.05, 0.10, 0.25, 'fraction of world output', 'assumption', 'usgs_mcs2026', 'high',
    'Conservative scenario: share of today\'s world rare-earth production (390,000 t/yr) that robot motors may take. Sets the cap on robots per year.'),
  // added 2026-12-04: Shanghai pace, a robot-built supply chain, and materials plants
  rampYears: P(0, 1, 2, 'years', 'assumption', 'giga_shanghai', 'low',
    'Time a new factory takes to climb in a straight line from first output to full rate. Central: Giga Shanghai went from first deliveries (30 December 2019) to about 8,000 a week by the end of 2020. The older scenarios use 0.'),
  leadCompression: P(0.33, 0.5, 1.0, 'fraction of today\'s build time', 'assumption', null, 'low',
    'How far robot labour shortens the construction phase of a mine or plant: 0.5 = working round the clock halves it. Exploration, permitting and financing (12 of a mine\'s 16 to 18 years) are assumed away for known deposits; that is the user\'s premise, not a finding.'),
  supplyLeadYears: P(1, 2.25, 4.5, 'years', 'assumption', 'iea_minerals', 'low',
    'Robot-built supply chain: delay between starting new upstream capacity and its output. Central = the slowest link, a mine at 4.5 years of construction, times leadCompression 0.5. High = no compression; low = a battery plant or fab pace.'),
  upstreamCapacityMultiple: P(1, 3, 10, 'x factory labour', 'assumption', null, 'low',
    'Labour to build the mines, refineries and magnet, battery, actuator and chip plants behind one robot factory, as a multiple of the factory itself. Not sourced.'),
  materialsShare: P(0.05, 0.10, 0.30, 'fraction of fleet', 'assumption', null, 'high', 'Share of the fleet put to building cement, steel and copper capacity until it is all funded.'),
  cementHoursPerTpy: P(1, 2, 5, 'human-hours per t/yr', 'assumption', null, 'low', 'Work to build cement capacity, with its quarry. Not sourced; about $200 per t/yr at $100 an hour.'),
  steelHoursPerTpy: P(3, 7, 15, 'human-hours per t/yr', 'assumption', 'sdi_sinton', 'low', 'Work to build steel capacity. Central: Sinton, $1.9 billion for 2.72 Mt a year = $698 per t/yr, at an assumed $100 an hour.'),
  copperHoursPerTpy: P(100, 200, 500, 'human-hours per t/yr', 'assumption', null, 'low', 'Work to build a copper mine, concentrator and smelter. Not sourced; about $20,000 per t/yr at $100 an hour.'),
};

/** Numeric parameter set.  which: 'central' | 'best' (least work, fewest robots, fastest) | 'worst' | 'low' | 'high'. */
export function paramValues(which = 'central', overrides = {}) {
  const out = {};
  for (const [k, p] of Object.entries(PARAMS)) {
    const key = which === 'best' ? p.better : which === 'worst' ? (p.better === 'low' ? 'high' : 'low') : which;
    out[k] = p[key];
  }
  return { ...out, ...overrides };
}

const base = (params) => ({
  households: FACTS.households.value,
  grossM2PerHousehold: FACTS.grossM2PerHousehold.value,
  ...paramValues('central'),
  ...(params || {}),
});

// ---- Part 1 -----------------------------------------------------------------------------------
/** Hours to build everything, and hours a year to keep it running.  All in human-hours. */
export function labourForBuild(params) {
  const p = base(params);
  const floorM2 = p.households * p.grossM2PerHousehold;
  const buildingOnsiteHours = floorM2 * p.onsiteHoursPerM2;
  const cityHours = buildingOnsiteHours * p.cityShare;
  const onsiteHours = buildingOnsiteHours + cityHours;
  const upstreamHours = onsiteHours * p.upstreamPerOnsiteHour;
  const totalHours = onsiteHours + upstreamHours;
  const conHoursPerYear = FACTS.usConstructionWeeklyHours.value * 52;
  const usConstructionHoursPerYear = FACTS.usConstructionEmployment.value * conHoursPerYear;
  const usHoursPerYear = FACTS.usPersonsAtWork.value * FACTS.usAverageWeeklyHours.value * 52;
  // upkeep
  const maintHours = floorM2 * p.maintHoursPerM2Yr;
  const cleanHours = floorM2 * p.cleanHoursPerM2Yr;
  const cityUpkeepHours = (maintHours + cleanHours) * p.cityShare;
  const serviceHours = p.households * p.serviceHoursPerHouseholdDay * 365;
  const upkeepHoursPerYear = maintHours + cleanHours + cityUpkeepHours + serviceHours;
  return {
    floorM2, buildingOnsiteHours, cityHours, onsiteHours, upstreamHours, totalHours,
    hoursPerHousehold: totalHours / p.households,
    personYears: totalHours / conHoursPerYear,
    usConstructionHoursPerYear, usHoursPerYear,
    yearsOfUsConstructionOnsite: onsiteHours / usConstructionHoursPerYear,
    yearsOfAllUsWork: totalHours / usHoursPerYear,
    maintHours, cleanHours, cityUpkeepHours, serviceHours, upkeepHoursPerYear,
    upkeepHoursPerHouseholdDay: upkeepHoursPerYear / p.households / 365,
    upkeepShareOfUsWork: upkeepHoursPerYear / usHoursPerYear,
  };
}

// ---- Part 2 -----------------------------------------------------------------------------------
/** Robots needed.  A robot-year delivers hours/day x 365 x availability robot-hours; each is worth
 *  `productivity` human-hours; `repairShare` of the fleet's hours goes to keeping robots running. */
export function fleetNeeded(params) {
  const p = base(params);
  const L = labourForBuild(p);
  const robotHoursPerYear = p.workHoursPerDay * 365 * p.availability;
  const humanHoursPerRobotYear = robotHoursPerYear * p.productivity * (1 - p.repairShare);
  const workHours = p.includeUpstream === false ? L.onsiteHours : L.totalHours;
  const robotYears = workHours / humanHoursPerRobotYear;
  const forBuild = (years) => robotYears / years;
  const steadyState = L.upkeepHoursPerYear / humanHoursPerRobotYear;
  return {
    robotHoursPerYear, humanHoursPerRobotYear,
    humanWorkerEquivalents: humanHoursPerRobotYear / (FACTS.usConstructionWeeklyHours.value * 52),
    robotYears, forBuild,
    build10: forBuild(10), build20: forBuild(20), build30: forBuild(30),
    steadyState,
    perHousehold: { build10: forBuild(10) / p.households, build20: forBuild(20) / p.households, build30: forBuild(30) / p.households, steadyState: steadyState / p.households },
  };
}

/** Power, wear and materials for a fleet of `params.fleet` robots (default: the 20-year build fleet). */
export function fleetLifecycle(params) {
  const p = base(params);
  const N = fleetNeeded(p);
  const fleet = p.fleet ?? N.build20;
  const workHoursPerYear = N.robotHoursPerYear;
  const idleHoursPerYear = 8760 - workHoursPerYear;
  const kWhPerRobotYear = (workHoursPerYear * p.workPowerKW + idleHoursPerYear * p.idlePowerKW) / p.chargeEfficiency;
  const fleetTWh = fleet * kWhPerRobotYear / 1e9;
  const cyclesPerYear = workHoursPerYear * p.workPowerKW / p.batteryKWh;
  const batteryLifeYears = Math.min(p.batteryCycleLife / cyclesPerYear, p.serviceLifeYears);
  const replacementsPerYear = fleet / p.serviceLifeYears;
  const kg = { aluminum: p.aluminumKg, copper: p.copperKg, batteryMetals: p.batteryMetalsKg, rareEarth: p.rareEarthKg };
  kg.other = p.robotMassKg - kg.aluminum - kg.copper - kg.batteryMetals - kg.rareEarth;
  const stockT = Object.fromEntries(Object.entries(kg).map(([k, v]) => [k, fleet * v / 1000]));
  const perYearT = Object.fromEntries(Object.entries(kg).map(([k, v]) => [k, replacementsPerYear * v / 1000]));
  return {
    fleet, kWhPerRobotYear, kWhPerRobotDay: kWhPerRobotYear / 365, fleetTWh,
    shareOfUsGeneration: fleetTWh / FACTS.usGenerationTWh.value,
    averageGW: fleetTWh * 1000 / 8760,
    cyclesPerYear, batteryLifeYears,
    batteryStockGWh: fleet * p.batteryKWh / 1e6,
    batteryGWhPerYear: fleet * p.batteryKWh / 1e6 / batteryLifeYears,
    batteryShareOfWorldDemand: fleet * p.batteryKWh / 1e6 / batteryLifeYears / FACTS.globalBatteryDemandGWh.value,
    replacementsPerYear,
    repairRobotHoursPerYear: fleet * workHoursPerYear * p.repairShare,
    repairRobots: fleet * p.repairShare,
    kgPerRobot: kg, massStockT: fleet * p.robotMassKg / 1000, massPerYearT: replacementsPerYear * p.robotMassKg / 1000,
    stockT, perYearT,
    stockVsToday: {
      aluminumVsUsYear: stockT.aluminum / FACTS.usAluminumConsumptionT.value,
      aluminumVsWorldYear: stockT.aluminum / FACTS.worldAluminumProductionT.value,
      copperVsUsYear: stockT.copper / FACTS.usCopperConsumptionT.value,
      copperVsWorldYear: stockT.copper / FACTS.worldCopperMineT.value,
      rareEarthVsWorldYear: stockT.rareEarth / FACTS.worldRareEarthT.value,
    },
  };
}

// ---- Part 3 -----------------------------------------------------------------------------------
// Five scenarios (see SCENARIOS).  'shanghai' is the default headline: the literal rule below with a
// one-year generation (Giga Shanghai: groundbreaking to first deliveries in 357 days) and a one-year
// ramp to full rate.  'shanghaiCompound' lets every factory build k more every generation.
// 'robotSupply' has robots build the whole supply chain, with only world reserves as a cap.
// 'literal' and 'conservative' (alias 'todaysSupply') are the two earlier cases, unchanged.
// All start on 1 January 2027 with no robots, aim for the fleet that finishes the
// build in `targetBuildYears`, add the upkeep fleet as the city fills, and retire robots at the end
// of their service life.
//
// LITERAL formalises the user's rule, "after we get one, robots can build the next factory, and that
// factory can build two more, and so on":
//   generation 0  people build factory 1; it reaches full rate after `firstFactoryYears`.
//   generation 1  robots from factory 1 build `firstBuilds` = 1 new factory ("the next").
//   generation g  every factory finished in generation g-1 builds `k` = 2 new ones, once.
//   Each generation takes `generationYears`.  New factories per generation: 1, 1, 2, 4, 8, ...;
//   factories running: 1, 2, 4, 8, 16, ...  So the factory count doubles every generation.
//   A generation also needs its labour: `factoryHumanHours` per factory, drawn from at most
//   `reinvestShare` of the fleet.  New generations start until the fleet reaches the size that
//   finishes the build in `targetBuildYears`; after that no more factories are added.
//   Nothing else limits it: materials, power, chips and sites are assumed to be there.
//
// CONSERVATIVE keeps the same robots and factories but lets suppliers set the pace:
//   the first factory takes longer; yearly output can grow by at most `capacityGrowthPerYear`;
//   output can never exceed the robots that `rareEarthShare` of today's world rare-earth production
//   can supply; expansion stops when capacity x service life covers the fleet wanted.
export const SCENARIOS = {
  shanghai: {
    id: 'shanghai', label: 'Shanghai pace: each new factory builds two more, once',
    mode: 'literal', startYear: 2027, firstFactoryYears: 1, factoryOutputPerYear: 1e6, generationYears: 1, rampYears: 1,
    firstBuilds: 1, k: 2, repeat: false, reinvestShare: 0.5, stopWhen: 'fleetReached', targetBuildYears: 10,
  },
  shanghaiCompound: {
    id: 'shanghaiCompound', label: 'Shanghai pace: every factory builds two more, every year',
    mode: 'literal', startYear: 2027, firstFactoryYears: 1, factoryOutputPerYear: 1e6, generationYears: 1, rampYears: 1,
    firstBuilds: 1, k: 2, repeat: true, reinvestShare: 0.5, stopWhen: 'fleetReached', targetBuildYears: 10,
  },
  robotSupply: {
    id: 'robotSupply', label: 'Robot-built supply chain (mines to magnets), physical limits only',
    mode: 'supply', startYear: 2027, firstFactoryYears: 1, factoryOutputPerYear: 1e6, rampYears: 0,
    reinvestShare: 0.5, stopWhen: 'fleetReached', targetBuildYears: 10,
  },
  literal: {
    id: 'literal', label: 'The rule at Texas pace (two-year generations)',
    mode: 'literal', startYear: 2027, firstFactoryYears: 1, factoryOutputPerYear: 1e6, generationYears: 2, rampYears: 0,
    firstBuilds: 1, k: 2, repeat: false, reinvestShare: 0.2, stopWhen: 'fleetReached', targetBuildYears: 10,
  },
  conservative: {
    id: 'conservative', label: "Today's supply growth (suppliers set the pace)",
    mode: 'capped', startYear: 2027, firstFactoryYears: 4, factoryOutputPerYear: 1e6, capacityGrowthPerYear: 0.35, rampYears: 0,
    rareEarthShare: 0.10, reinvestShare: 0.2, stopWhen: 'capacitySustains', targetBuildYears: 10,
  },
};
SCENARIOS.todaysSupply = SCENARIOS.conservative;       // new name for the old conservative case; both keys work
export const DEFAULT_SCENARIO = 'shanghai';

export const STEPS_PER_YEAR = 20;

/** Robots that the world's reserves could ever supply, by material (a physical ceiling, not a rate). */
export function reserveCeilings(params) {
  const p = base(params);
  const lithiumKgPerRobot = p.batteryKWh * INTENSITIES.battery.lithium.central;
  return {
    rareEarth: FACTS.rareEarthReservesT.value * 1000 / p.rareEarthKg,
    copper: PRODUCTION.copper.worldReservesMt * 1e9 / p.copperKg,
    lithium: PRODUCTION.lithium.worldReservesMt * 1e9 / lithiumKgPerRobot,
    lithiumKgPerRobot,
  };
}

/** Yearly series of factories and robots, and the milestone years.  `params` = a scenario (or its id)
 *  plus any overrides of PARAMS (plain numbers).  Deterministic; fixed step of 1/20 year.
 *  Modes: 'literal' (generations; `repeat` makes every factory build k more each generation, `rampYears`
 *  ramps a new factory's output), 'capped' (growth and rare-earth share caps), 'supply' (new capacity,
 *  with its robot-built supply chain, arrives `supplyLeadYears` after the labour is spent; only world
 *  reserves cap it). */
export function replicate(params) {
  const scen = typeof params === 'string' ? SCENARIOS[params] : (params || {});
  const p = base({ ...SCENARIOS[scen.id || 'literal'], ...scen });
  const N = fleetNeeded(p);
  const L = labourForBuild(p);
  const totalHours = p.includeUpstream === false ? L.onsiteHours : L.totalHours;
  const hEq = N.humanHoursPerRobotYear;
  const buildFleet = N.forBuild(p.targetBuildYears);
  const steadyFleet = N.steadyState;
  const marks = { 10: N.build10, 20: N.build20, 30: N.build30 };
  const factoryRobotYears = p.factoryHumanHours / hEq;
  const ceilings = reserveCeilings(p);
  const reserveCapRobots = Math.min(ceilings.rareEarth, ceilings.copper, ceilings.lithium);
  const productionCap = p.mode === 'capped'
    ? p.rareEarthShare * FACTS.worldRareEarthT.value * 1000 / p.rareEarthKg : Infinity;
  const S = STEPS_PER_YEAR, dt = 1 / S;
  const horizon = p.horizonYears ?? 80;
  const firstStep = Math.round(p.firstFactoryYears * S);
  const genSteps = Math.round((p.generationYears ?? 1) * S);
  const lifeSteps = Math.round(p.serviceLifeYears * S);
  const rampSteps = p.mode === 'literal' ? Math.round((p.rampYears ?? 0) * S) : 0;
  const leadSteps = Math.max(1, Math.round((p.supplyLeadYears ?? 0) * S));
  const growthPerStep = Math.pow(1 + (p.capacityGrowthPerYear ?? 0), dt) - 1;
  // supply mode: robot-years to add one robot a year of capacity, factory plus its supply chain
  const unitLabour = factoryRobotYears * (1 + p.upstreamCapacityMultiple) / p.factoryOutputPerYear;

  let factories = 0, fleet = 0, produced = 0, work = 0, done = false;
  let gen = 0, genStart = null, newCount = 0, labour = 0;      // literal: generation under construction
  let expansionOver = false;
  const lines = [];                                            // literal: { online: step, count }
  const arriving = [];                                         // supply: factories due at step i
  const cohorts = [];
  const series = [], generations = [];
  const reached = { 10: null, 20: null, 30: null };
  let completeYear = null, peakFleet = 0, peakFactories = 0, peakOutputPerYear = 0, reserveCapYear = null;

  for (let i = 0; i <= horizon * S; i++) {
    const t = i * dt;
    const built = Math.min(1, work / totalHours);
    const target = done ? steadyFleet : buildFleet + steadyFleet * built;
    // events at the start of the step
    if (i === firstStep) { factories = 1; lines.push({ online: i, count: 1 }); generations.push({ generation: 0, year: p.startYear + t, newFactories: 1, factories: 1 }); }
    let factoryRobots = 0;
    if (p.mode === 'supply' && arriving[i]) factories += arriving[i];
    if (factories > 0 && !done) {
      if (p.mode === 'literal') {
        if (genStart !== null && i - genStart >= genSteps && labour >= newCount * factoryRobotYears * (1 - 1e-9)) {
          factories += newCount; gen += 1; lines.push({ online: i, count: newCount });
          generations.push({ generation: gen, year: p.startYear + t, newFactories: newCount, factories });
          genStart = null;
        }
        const wantMore = !expansionOver && (p.stopWhen === 'capacitySustains'
          ? factories * p.factoryOutputPerYear * p.serviceLifeYears < buildFleet + steadyFleet
          : fleet < buildFleet);
        if (genStart === null && !wantMore) expansionOver = true;   // once the goal is met, no more factories
        if (genStart === null && wantMore) {
          genStart = i; labour = 0;
          newCount = p.repeat ? p.k * factories : (gen === 0 ? p.firstBuilds : p.k * newCount);
        }
        if (genStart !== null) {
          const need = newCount * factoryRobotYears - labour;
          const give = Math.max(0, Math.min(p.reinvestShare * fleet * dt, need));
          labour += give; factoryRobots = give / dt;
        }
      } else if (p.mode === 'supply') {
        // stop starting capacity once what is running and already on its way will reach the fleet wanted
        let ahead = fleet, cap = factories;
        for (let j = 1; j <= leadSteps && ahead < buildFleet; j++) { cap += arriving[i + j] || 0; ahead += cap * p.factoryOutputPerYear * dt; }
        const wantMore = !expansionOver && ahead < buildFleet;
        if (!wantMore) expansionOver = true;
        else {
          factoryRobots = p.reinvestShare * fleet;
          const add = factoryRobots * dt / unitLabour / p.factoryOutputPerYear;
          arriving[i + leadSteps] = (arriving[i + leadSteps] || 0) + add;
        }
      } else {
        const capacity = factories * p.factoryOutputPerYear;
        const wantMore = !expansionOver && (p.stopWhen === 'fleetReached'
          ? fleet < buildFleet
          : Math.min(capacity, productionCap) * p.serviceLifeYears < buildFleet + steadyFleet);
        if (!wantMore) expansionOver = true;
        if (wantMore && capacity < productionCap) {
          const byGrowth = factories * growthPerStep;
          const byLabour = p.reinvestShare * fleet * dt / factoryRobotYears;
          const byCap = (productionCap - capacity) / p.factoryOutputPerYear;
          const add = Math.max(0, Math.min(byGrowth, byLabour, byCap));
          factories += add; factoryRobots = add * factoryRobotYears / dt;
        }
      }
    }
    // output this step: a ramping factory makes a rising share of its full rate (mid-step value)
    let running = factories;
    if (rampSteps > 0) { running = 0; for (const ln of lines) running += ln.count * Math.min(1, (i - ln.online + 0.5) / rampSteps); }
    const rate = Math.min(running * p.factoryOutputPerYear, productionCap);
    if (i % S === 0) {
      series.push({
        year: p.startYear + i / S, factories, capacityPerYear: Math.min(factories * p.factoryOutputPerYear, productionCap),
        fleet, producedTotal: produced, builtFraction: built,
        upkeepRobots: Math.min(fleet, steadyFleet * built), factoryRobots, target, outputPerYear: rate,
      });
    }
    for (const T of [10, 20, 30]) if (reached[T] === null && fleet >= marks[T] * (1 - 1e-9)) reached[T] = p.startYear + t;
    // work done during the step
    if (!done) {
      const builders = Math.max(0, fleet - factoryRobots - steadyFleet * built);
      work += builders * hEq * dt;
      if (work >= totalHours) { done = true; completeYear = p.startYear + t + dt; }
    }
    // retire, then produce (never above the target, never beyond world reserves in supply mode)
    const retiring = i >= lifeSteps ? (cohorts[i - lifeSteps] || 0) : 0;
    fleet -= retiring;
    let made = Math.max(0, Math.min(rate * dt, target - fleet));
    if (p.mode === 'supply' && produced + made > reserveCapRobots) { made = Math.max(0, reserveCapRobots - produced); if (reserveCapYear === null) reserveCapYear = p.startYear + t; }
    cohorts.push(made); fleet += made; produced += made;
    peakFleet = Math.max(peakFleet, fleet); peakFactories = Math.max(peakFactories, factories);
    peakOutputPerYear = Math.max(peakOutputPerYear, made / dt);
  }
  let doublingYears;
  if (p.mode === 'literal') doublingYears = p.generationYears * Math.log(2) / Math.log(p.repeat ? 1 + p.k : p.k);
  else if (p.mode === 'capped') doublingYears = Math.log(2) / Math.log(1 + p.capacityGrowthPerYear);
  else doublingYears = supplyDoublingYears(p.reinvestShare / unitLabour, p.supplyLeadYears);
  return {
    scenario: p.id, mode: p.mode, startYear: p.startYear, series, generations,
    buildFleet, steadyFleet, marks, factoryRobotYears, productionCap, doublingYears,
    yearFleetFor: reached, completeYear, peakFleet, peakFactories, producedTotal: produced,
    peakOutputPerYear, reserveCapRobots, reserveCapYear, unitLabour,
  };
}

/** Supply mode grows as fleet'' = a x fleet(t - lead), a = reinvestShare / unitLabour.  Its growth rate
 *  r solves r^2 e^(r lead) = a; the doubling time is ln 2 / r.  (Bisection.) */
export function supplyDoublingYears(a, lead) {
  let lo = 0, hi = 50;
  for (let n = 0; n < 200; n++) { const r = (lo + hi) / 2; if (r * r * Math.exp(r * lead) < a) lo = r; else hi = r; }
  return Math.log(2) / ((lo + hi) / 2);
}

/** What the planet, not labour, limits: reserves against everything the robots and the city take.
 *  City quantities come from computeBill (src/data/materials.js). */
export function physicalLimits(params) {
  const scen = typeof params === 'string' ? { id: params } : (params || {});
  const id = scen.id || DEFAULT_SCENARIO;
  const p = base({ ...SCENARIOS[id], ...scen });
  const r = replicate({ ...scen, id });
  const bill = computeBill(scen.bill || {});
  const ceilings = reserveCeilings(p);
  const atDone = r.series.find((x) => x.builtFraction >= 1) || r.series[r.series.length - 1];
  const robotsBuilt = atDone.producedTotal;
  const steadyPerYear = r.steadyFleet / p.serviceLifeYears;
  const life = fleetLifecycle({ ...p, fleet: r.peakFleet });
  const packsPerRobot = p.serviceLifeYears / life.batteryLifeYears;
  const cityNet = (k) => bill.expansion[k].totalMt * (1 - bill.expansion[k].recycledShare);
  const row = (key, kgPerRobot, cityMt, worldReservesMt, usReservesMt, worldOutputMt) => {
    const robotsMt = robotsBuilt * kgPerRobot / 1e9, totalMt = robotsMt + cityMt;
    return {
      key, kgPerRobot, robotsMt, cityMt, totalMt, worldReservesMt, usReservesMt,
      shareOfWorldReserves: totalMt / worldReservesMt,
      shareOfUsReserves: usReservesMt ? totalMt / usReservesMt : null,
      peakRobotDemandMtPerYr: r.peakOutputPerYear * kgPerRobot / 1e9,
      peakVsWorldOutputToday: r.peakOutputPerYear * kgPerRobot / 1e9 / worldOutputMt,
      steadyMtPerYr: steadyPerYear * kgPerRobot / 1e9,
      yearsOfWorldReservesAtSteady: (worldReservesMt - totalMt) / (steadyPerYear * kgPerRobot / 1e9),
    };
  };
  const rows = [
    row('rareEarth', p.rareEarthKg, 0, FACTS.rareEarthReservesT.value / 1e6, FACTS.rareEarthReservesUsT.value / 1e6, FACTS.worldRareEarthT.value / 1e6),
    row('copper', p.copperKg, cityNet('copper'), PRODUCTION.copper.worldReservesMt, PRODUCTION.copper.usReservesMt, PRODUCTION.copper.worldMt),
    row('lithium', ceilings.lithiumKgPerRobot * packsPerRobot, cityNet('lithium'), PRODUCTION.lithium.worldReservesMt, PRODUCTION.lithium.usReservesMt, PRODUCTION.lithium.worldMt),
  ];
  // the year the build's copper passes US reserves, if it is all dug at home
  const cu = rows[1];
  let usCopperYear = null;
  for (const x of r.series) {
    if (x.producedTotal * p.copperKg / 1e9 + x.builtFraction * cu.cityMt >= cu.usReservesMt) { usCopperYear = x.year; break; }
  }
  const cityTWh = bill.energyExpansion.electricity.demandTWhPerYr;
  const energy = {
    peakFleetTWh: life.fleetTWh, cityTWh, usTWh: FACTS.usGenerationTWh.value,
    shareOfUsGeneration: (life.fleetTWh + cityTWh) / FACTS.usGenerationTWh.value,
  };
  const worldBinding = rows.filter((x) => x.shareOfWorldReserves > 1).map((x) => x.key);
  const usBinding = rows.filter((x) => x.shareOfUsReserves !== null && x.shareOfUsReserves > 1).map((x) => x.key);
  return {
    scenario: id, robotsBuilt, steadyRobotsPerYear: steadyPerYear, packsPerRobot, rows, energy,
    worldBinding, usBinding, usCopperYear, reserveCapRobots: r.reserveCapRobots, reserveCapYear: r.reserveCapYear,
    firstToBind: worldBinding.length ? { scope: 'world', key: worldBinding[0] } : usBinding.length ? { scope: 'US', key: usBinding[0], year: usCopperYear } : null,
  };
}

/** How fast dedicated cement, steel and copper capacity can be built when labour is the only input
 *  that has to be found, and whether the 10, 20 or 30-year build waits on materials or on the fleet.
 *  Needs come from computeBill().expansion (new capacity = the build's yearly need net of scrap;
 *  today's output keeps serving today's demand).  `materialsShare` of the fleet builds plants until
 *  all are funded; each then takes its real build time x leadCompression. */
export function materialsCapacity(params) {
  const scen = typeof params === 'string' ? { id: params } : (params || {});
  const id = scen.id || DEFAULT_SCENARIO;
  const p = base({ ...SCENARIOS[id], ...scen });
  const r = scen.series ? { series: scen.series, yearFleetFor: scen.yearFleetFor || {}, startYear: scen.series[0].year } : replicate({ ...scen, id });
  const hEq = fleetNeeded(p).humanHoursPerRobotYear;
  const buildYears = [10, 20, 30];
  const bill = computeBill({ ...(scen.bill || {}), buildYears });
  const spec = {
    cement: { hoursPerTpy: p.cementHoursPerTpy, leadYears: FACTS.cementLineBuildYears.value },
    steel: { hoursPerTpy: p.steelHoursPerTpy, leadYears: FACTS.steelMillBuildYears.value },
    copper: { hoursPerTpy: p.copperHoursPerTpy, leadYears: FACTS.mineConstructionYears.value },
  };
  // cumulative robot-years the materials crew has worked, from the yearly fleet series (trapezoid)
  const cum = [0];
  for (let j = 1; j < r.series.length; j++) cum[j] = cum[j - 1] + p.materialsShare * (r.series[j - 1].fleet + r.series[j].fleet) / 2;
  const yearWhen = (robotYears) => {
    for (let j = 1; j < cum.length; j++) {
      if (cum[j] >= robotYears) return r.series[j - 1].year + (robotYears - cum[j - 1]) / (cum[j] - cum[j - 1]);
    }
    return null;
  };
  const out = { scenario: id, materialsShare: p.materialsShare, leadCompression: p.leadCompression, byYears: {} };
  for (const T of buildYears) {
    const materials = {};
    let robotYears = 0;
    for (const [k, sp] of Object.entries(spec)) {
      const e = bill.expansion[k], by = e.byYears[T];
      const newMtPerYr = by.annualMt - by.annualFromScrapMt;
      const ry = newMtPerYr * 1e6 * sp.hoursPerTpy / hEq;
      robotYears += ry;
      materials[k] = {
        newMtPerYr, usOutputMt: PRODUCTION[k].usMt, expansionFactor: by.usExpansionFactorNetOfScrap,
        shareOfWorldOutput: newMtPerYr / PRODUCTION[k].worldMt,
        humanHours: newMtPerYr * 1e6 * sp.hoursPerTpy, robotYears: ry, leadYears: sp.leadYears * p.leadCompression,
      };
    }
    const fundedYear = yearWhen(robotYears);
    let readyYear = null, slowest = null;
    for (const [k, m] of Object.entries(materials)) {
      m.readyYear = fundedYear === null ? null : fundedYear + m.leadYears;
      if (m.readyYear !== null && (readyYear === null || m.readyYear > readyYear)) { readyYear = m.readyYear; slowest = k; }
    }
    const fleetYear = r.yearFleetFor[T] ?? null;
    out.byYears[T] = {
      materials, robotYears, fundedYear, readyYear, slowest, fleetYear,
      limitedBy: readyYear === null || fleetYear === null ? null : (readyYear > fleetYear ? 'materials' : 'fleet'),
      materialsLagYears: readyYear === null || fleetYear === null ? null : readyYear - fleetYear,
    };
  }
  return out;
}

/** Completion year and fleet-reached year for each scenario with one parameter moved to its low and high value. */
export function sensitivity(keys = ['generationYears', 'factoryOutputPerYear', 'productivity', 'onsiteHoursPerM2', 'firstFactoryYears', 'serviceLifeYears', 'capacityGrowthPerYear', 'rareEarthShare']) {
  const rows = [];
  for (const id of Object.keys(SCENARIOS).filter((k) => SCENARIOS[k].id === k)) {
    for (const key of keys) {
      const row = { scenario: id, key };
      for (const level of ['low', 'central', 'high']) {
        const value = level === 'central' ? (SCENARIOS[id][key] ?? PARAMS[key].central) : PARAMS[key][level];
        const r = replicate({ id, [key]: value });
        row[level] = { value, fleet10Year: r.yearFleetFor[10], completeYear: r.completeYear };
      }
      rows.push(row);
    }
  }
  return rows;
}

// ---- stored headlines (checked by tests/robots.test.mjs against an independent recomputation) --
export const HEADLINES = {
  floorM2: 100.494e9,                     // 137.1 M households x 733 m2
  hoursPerM2: { burj: 71.1, burjBuiltUp: 41.8, sgPublicHousing: 14.4, sgNonLanded: 20.3, sgLanded: 39.2, usMultifamily1971: 6.98, usSingleFamily1969: 8.83, miniSkyCitySite: 1.01, miniSkyCity: 10.4 },
  today: { usConstructionHoursPerYear: 1.7196e10, usHoursPerYear: 3.1415e11 },
  build: {                                // human-hours
    central: { onsiteHours: 2.3114e12, totalHours: 5.7784e12, personYears: 2.8133e9, yearsOfUsConstructionOnsite: 134.41, yearsOfAllUsWork: 18.394, hoursPerHousehold: 42148 },
    best: { totalHours: 1.5195e12 }, worst: { totalHours: 2.7827e13 },
  },
  upkeep: {                               // human-hours per year
    central: { hoursPerYear: 2.2247e11, maintHours: 3.4570e10, cleanHours: 1.1537e11, cityUpkeepHours: 2.2491e10, serviceHours: 5.0042e10, hoursPerHouseholdDay: 4.4457, shareOfUsWork: 0.70817 },
    best: { hoursPerYear: 1.2780e11 }, worst: { hoursPerYear: 4.8365e11 },
  },
  robot: { robotHoursPerYear: 6570, humanHoursPerRobotYear: 3186.4, humanWorkerEquivalents: 1.5513 },
  fleet: {
    central: { build10: 181.34e6, build20: 90.672e6, build30: 60.448e6, steadyState: 69.817e6, perHouseholdBuild20: 0.66136, perHouseholdSteady: 0.50924 },
    best: { build10: 19.245e6, build20: 9.6224e6, build30: 6.4149e6, steadyState: 16.187e6 },
    worst: { build10: 2.1580e9, build20: 1.0790e9, build30: 719.34e6, steadyState: 375.08e6 },
  },
  lifecycle: {                            // central parameters, fleet = the 20-year build fleet
    kWhPerRobotYear: 3813.2, fleetTWh: 345.75, shareOfUsGeneration: 0.078064, averageGW: 39.469, steadyStateTWh: 266.23,
    batteryLifeYears: 2.2831, batteryStockGWh: 208.55, batteryGWhPerYear: 91.343, replacementsPerYear: 9.0672e6, repairRobots: 2.7202e6,
    massStockT: 5.8937e6, massPerYearT: 589.37e3, aluminumStockT: 1.9041e6, copperStockT: 544.03e3, batteryMetalsStockT: 544.03e3, rareEarthStockT: 136.01e3,
    rareEarthPerYearT: 13.601e3, rareEarthVsWorldYear: 0.34874, aluminumVsUsYear: 0.33405, copperVsUsYear: 0.24729,
  },
  shanghaiBenchmark: { yearsToTrialProduction: 0.731, yearsToFirstDeliveries: 0.977, yearsToPublicDeliveries: 1.0, megafactoryYears: 0.75, rampYearsToFullRate: 1 },
  replication: {                          // years are calendar years; start 2027.0; step 0.05 yr
    default: 'shanghai',
    factoryRobotYears: 31383,
    shanghai: { doublingYears: 1, fleet30Year: 2034.4, fleet20Year: 2034.95, fleet10Year: 2035.95, completeYear: 2044.7, peakFactories: 256, peakFleet: 250.99e6,
      completeYearIfFiveYearFleet: 2040.65,
      factoriesByYear: { 2028: 1, 2029: 2, 2030: 4, 2031: 8, 2032: 16, 2033: 32, 2034: 64, 2035: 128 },
      fleetByYear: { 2029: 0.5e6, 2030: 2e6, 2031: 5e6, 2032: 11e6, 2033: 23e6, 2034: 47e6, 2035: 95e6 } },
    shanghaiCompound: { doublingYears: 0.63093, fleet30Year: 2032.75, fleet20Year: 2033.15, fleet10Year: 2033.75, completeYear: 2043.05, peakFactories: 729, peakFleet: 250.98e6,
      completeYearIfFiveYearFleet: 2038.75,
      factoriesByYear: { 2028: 1, 2029: 3, 2030: 9, 2031: 27, 2032: 81, 2033: 243 },
      fleetByYear: { 2029: 0.5e6, 2030: 2.5e6, 2031: 8.5e6, 2032: 26.5e6, 2033: 80.5e6 } },
    robotSupply: { doublingYears: 0.86001, unitLabourRobotYears: 0.125532, fleet30Year: 2034.5, fleet20Year: 2035.0, fleet10Year: 2035.9, completeYear: 2044.8, peakFactories: 143.78, peakFleet: 250.85e6,
      fleetByYear: { 2030: 2e6, 2032: 7.555e6, 2034: 42.0e6, 2036: 189.53e6 } },
    literal: { doublingYears: 2, fleet30Year: 2037.95, fleet20Year: 2038.95, fleet10Year: 2040.95, completeYear: 2048.55, peakFactories: 128, peakFleet: 251.01e6,
      factoriesByYear: { 2028: 1, 2030: 2, 2032: 4, 2034: 8, 2036: 16, 2038: 32, 2040: 64, 2042: 128 },
      fleetByYear: { 2030: 2e6, 2032: 6e6, 2034: 14e6, 2036: 30e6, 2038: 62e6, 2040: 124e6 } },
    conservative: { doublingYears: 2.3097, productionCapPerYear: 26e6, fleet30Year: 2040.9, fleet20Year: 2042.25, fleet10Year: 2046.3, completeYear: 2052.5, peakFactories: 25.182, peakFleet: 242.47e6,
      fleetByYear: { 2035: 7.68e6, 2040: 45.95e6, 2045: 154.14e6, 2050: 233.66e6 } },
  },
  physical: {                             // Shanghai pace; reserves from USGS via materials.js; city needs from computeBill
    reserveCeilingRobots: 56.667e9, robotsBuilt: 328.23e6,
    rareEarthMt: 0.49235, rareEarthShareOfWorldReserves: 0.0057923, rareEarthPeakVsWorldOutputToday: 0.47385,
    copperMt: 88.318, copperShareOfWorldReserves: 0.090121, copperShareOfUsReserves: 1.8791, usCopperYear: 2040,
    lithiumMt: 0.51708, lithiumShareOfWorldReserves: 0.013975,
    peakFleetTWh: 957.08, cityTWh: 2721.7, shareOfUsGeneration: 0.83061,
    firstToBind: 'US copper reserves',
  },
  materials: {                            // new capacity for a 10-year build, net of scrap, and when it is ready
    newMtPerYr10: { cement: 1887.8, steel: 489.99, copper: 8.6349 },
    robotYears: { 10: 2.8033e6, 20: 1.4016e6, 30: 934.42e3 },
    shanghai: { readyYear10: 2035.13, fleetYear10: 2035.95, limitedBy10: 'fleet', readyYear20: 2034.31, readyYear30: 2033.79 },
    shanghaiCompound: { readyYear10: 2034.31, fleetYear10: 2033.75, limitedBy10: 'materials', lagYears10: 0.5614 },
    robotSupply: { readyYear10: 2035.41, fleetYear10: 2035.9, limitedBy10: 'fleet' },
  },
};
