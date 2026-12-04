// Materials for the megacity: a bottom-up bill of materials from one household up to all
// 137.1 million, and what it would take from US and world production.
// Method, tables and caveats: docs/research/materials.md.  Check: node tests/materials.test.mjs
// (recomputes the headline totals from the raw intensities without calling computeBill).
//
// Every number is one of three things:
//   - a figure read from a source that was opened on 2026-12-04 (`src` is an id in SOURCES),
//   - a formula over such figures (the formula is in `note`), or
//   - a stated assumption (`src: 'assumed'`; listed in ASSUMED and in the write-up).
// Units: masses in kg at household scale; energy in kWh and MJ.  Roll-ups convert with UNITS.
//
// Pure data and pure functions: safe to import from the page, a worker and Node tests.
import { US, TOWER } from '../presets.js';

export const ACCESSED = '2026-12-04';

// ---------------------------------------------------------------- units
export const UNITS = {
  kgPerT: 1e3, tPerMt: 1e6, tPerGt: 1e9, kgPerMt: 1e9, kgPerGt: 1e12,
  kWhPerTWh: 1e9, MJPerKWh: 3.6,
  btuPerKWh: 3412.14,                 // 1 kWh = 3,412.14 Btu (definition used by EIA)
  btuPerQuad: 1e15,
  kWhPerQuad: 1e15 / 3412.14,         // 2.9307e11 kWh = 293.07 TWh
  MJPerQuad: (1e15 / 3412.14) * 3.6,  // 1.0551e12 MJ
  kgPerLb: 0.45359237, m2PerSqft: 0.09290304, kgPerShortTon: 907.18474,
  hoursPerYear: 8760,
};

// ---------------------------------------------------------------- sources
const S = (id, title, url) => ({ id, title, url, accessed: ACCESSED });
export const SOURCES = [
  S('rasmi', 'Fishman et al. 2024, RASMI: Global ranges of building material intensities differentiated by region, structure, and function (Scientific Data 11:418); data file MI_ranges_20230905.xlsx, rows function RM, region OECD_USA / OECD_EU15',
    'https://raw.githubusercontent.com/TomerFishman/MaterialIntensityEstimator/main/MI_results/MI_ranges_20230905.xlsx'),
  S('rasmi-paper', 'Fishman et al. 2024, RASMI data descriptor (coverage: copper, aluminum and plastics are single global pools)',
    'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11039455/'),
  S('hf-db', 'Heeren & Fishman 2019, A database seed for a community-driven material intensity research platform (Scientific Data 6:23); database v1.2, data/buildings.csv, 910 rows. Quartiles and the Toronto high-rise rows (Guven et al. 2022) were computed from the file',
    'https://raw.githubusercontent.com/nheeren/material_intensity_db/master/data/buildings.csv'),
  S('hf-paper', 'Heeren & Fishman 2019, data descriptor', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6480936'),
  S('toronto-height', 'University of Toronto CSBE, Does Height Matter? (128 reinforced-concrete buildings, 5 to 20 storeys): embodied emissions per m2 rise about 1% per storey',
    'https://csbe.civmin.utoronto.ca/wp-content/uploads/2025/02/Does_Height_Matter_Summary-2.pdf'),
  S('dewolf', 'De Wolf, Iuorio & Ochsendorf 2014, Structural material quantities and embodied carbon coefficients (structures average 200 to 500 kgCO2e/m2; ICE concrete and steel coefficients)',
    'https://eprints.whiterose.ac.uk/id/eprint/141858/1/DE%20Wolf_Iuorio_Ochsendorf_final_2014.pdf'),
  S('arehart', 'Arehart, Pomponi, D\'Amico & Srubar 2022, Structural material demand and associated embodied carbon emissions of the United States building stock: 2020-2100 (US building stock in 2020: 1.13 Gt steel, 4.78 Gt concrete)',
    'https://napier-repository.worktribe.com/OutputFile/2892653'),
  S('cda-home', 'Copper Development Association, Copper facts: copper in the home (439 lb in a 2,100 sq ft single-family home; 278 lb in a 1,000 sq ft multifamily unit; 48 lb per unitary heat pump)',
    'https://copper.org/education/c-facts/home'),
  S('brock', 'Canadian Wood Council, Brock Commons Tallwood House case study (18 storeys, 2,233 m3 of CLT and glulam)',
    'https://cwc.ca/wp-content/uploads/2019/03/CS-BrockCommon.Study_.8.pdf'),
  S('brock-ubc', 'UBC, Brock Commons Tallwood House (gross floor area 15,115 m2, 54 m, 18 storeys)',
    'https://sustain.ubc.ca/sites/default/files/brock_commons_tallwood_house_apr_2018_web_003.pdf'),
  S('burj', 'Burj Khalifa, design and construction (330,000 m3 of concrete, 39,000 t of reinforcing steel)',
    'https://www.burjkhalifa.ae/en/the-tower/design-construction'),
  S('burj-ctbuh', 'CTBUH Skyscraper Center, Burj Khalifa (tower GFA 309,473 m2, 163 floors)',
    'https://www.skyscrapercenter.com/building/burj-khalifa/3'),
  S('nrmca', 'NRMCA, About concrete (by volume about 10 to 15% cement, 60 to 75% aggregates, 15 to 20% water)',
    'https://www.nrmca.org/about-concrete/'),
  S('kone', 'KONE MonoSpace 700 environmental product declaration (1,600 kg, 5 stops, 12 m travel: 6,953 kg, of which steel 5,014, concrete 1,683, aluminium 39, copper 37; 1,184 kWh/yr)',
    'https://www.kone.nl/Images/KONE_MonoSpace_700_EPD_22012714_tcm30-94408.pdf'),
  S('epa-durable', 'US EPA, Durable goods: product-specific data (2018 generation, million short tons: furniture and furnishings 12.1, major appliances 5.3, small appliances 2.2, carpets and rugs 3.4, selected consumer electronics 2.7)',
    'https://19january2025snapshot.epa.gov/facts-and-figures-about-materials-waste-and-recycling/durable-goods-product-specific-data'),
  S('subway', 'Mao, Bao, Duan & Liu 2021, Global urban subway development, construction material stocks, and embodied carbon emissions (Humanit. Soc. Sci. Commun. 8:83), Table 1, Chinese subways',
    'https://www.nature.com/articles/s41599-021-00757-2.pdf'),
  S('roads', 'Rousseau et al. 2022, Material stock and embodied greenhouse gas emissions of global and urban road pavement (ES&T 56:18050): North America 144 t of pavement per person, world mean 35',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC9775204/'),
  S('readme', 'This project, README.md "About the numbers": city land for the per-household scenario (tower land + 557 km2 of recreation, / 0.86 for 14% parks)', 'README.md'),
  S('audit', 'This project, docs/homes/audit-numbers.md section 5: enclosed gross floor area about 733 m2 per household (1.21 x the 603.9 m2 budget; the three designs run 12% to 40% over the budget)', 'docs/homes/audit-numbers.md'),
  S('presets', 'This project, src/presets.js: US population 341.8M, 137.1M households, tower plate 2,322.6 m2 on 9,290.3 m2 of land, 30 floors', 'src/presets.js'),
  // energy use
  S('recs-ce2.1', 'EIA, 2020 RECS Table CE2.1: average household site energy; electricity 36.1 million Btu per household',
    'https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce2.1.pdf'),
  S('recs-ce5.3a', 'EIA, 2020 RECS Table CE5.3a: average electricity by end use, kWh per household using it (space heating 2,484, air conditioning 2,318, water heating 2,706, lighting 654)',
    'https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce5.3a.pdf'),
  S('passivhaus', 'Passive House Institute, certification criteria: heating demand 15 kWh/m2a, cooling demand 15 kWh/m2a plus dehumidification, per m2 of treated floor area',
    'https://passiv.de/downloads/03_building_certification_criteria_archive_2015_08_res_en.pdf'),
  S('epa-water', 'US EPA, Energy efficiency for water utilities: water and wastewater systems use about 2% of US energy',
    'https://www.epa.gov/sustainable-water-infrastructure/energy-efficiency-water-utilities'),
  S('eia-gen', 'EIA, Today in Energy, 5 March 2026: US net generation 4.43 thousand TWh in 2025',
    'https://www.eia.gov/todayinenergy/detail.php?id=67284'),
  S('eia-mer', 'EIA, Monthly Energy Review Table 1.1: primary energy consumption 96.466 quadrillion Btu and production 107.163 in 2025',
    'https://www.eia.gov/TOTALENERGY/data/monthly/pdf/sec1_3.pdf'),
  // energy system materials
  S('jrc', 'Carrara et al. 2020 (EU JRC), Raw materials demand for wind and solar PV technologies in the transition towards a decarbonised energy system, Table 2 (wind, t/GW) and Table 4 (solar PV, t/MW)',
    'https://opac.geologie.ac.at/ais312/dokumente/rms_for_wind_and_solar_published_v2.pdf'),
  S('nrel-rempd', 'NREL 2023, Renewable Energy Materials Properties Database: Summary (TP-5000-82830), Tables 5 and 6, land-based wind kg/MW',
    'https://www.nrel.gov/docs/fy23osti/82830.pdf'),
  S('iea-minerals', 'IEA 2021, The Role of Critical Minerals in Clean Energy Transitions, kg/MW chart as republished by Visual Capitalist (copper: solar PV 2,822, onshore wind 2,900; electric car 53.2 kg copper against 22.3)',
    'https://elements.visualcapitalist.com/all-the-metals-for-renewable-tech?ref=refind'),
  S('iea-grids', 'IEA 2021, The Role of Critical Minerals in Clean Energy Transitions, mineral requirements chapter (grids: 5 Mt copper and 9 Mt aluminium per year worldwide in 2020)',
    'https://www.iea.org/reports/the-role-of-critical-minerals-in-clean-energy-transitions/mineral-requirements-for-clean-energy-transitions'),
  S('peterson', 'Peterson, Zhao & Petroski 2005, Metal and concrete inputs for several nuclear power plants (UC Berkeley UCBTH-05-001): ESBWR about 33 t steel and 69 m3 concrete per MW, EPR about 44 and 128, ABWR about 46 and 139',
    'https://fhr.nuc.berkeley.edu/wp-content/uploads/2014/10/05-001-A_Material_input.pdf'),
  S('wna', 'World Nuclear Association, Mineral requirements for electricity generation: US DOE QTR 2015 table (nuclear copper 3 t/TWh), Bright New World table (2.5 t/TWh), indicative capacity factors (solar 25%, onshore wind 35%, nuclear 85%)',
    'https://world-nuclear.org/information-library/energy-and-the-environment/mineral-requirements-for-electricity-generation'),
  S('te-battery', 'Transport & Environment 2021, From dirty oil to clean batteries: average 2020 battery 0.10 kg lithium, 0.48 kg nickel per kWh (0.05 and 0.39 by 2030); a 60 kWh pack holds about 35 kg aluminium',
    'https://transportenvironment.org/assets/files/2021_02_Battery_raw_materials_report_final.pdf'),
  // embodied energy and carbon
  S('ice2', 'Inventory of Carbon and Energy (ICE) v2.0, Hammond & Jones 2011, University of Bath, as tabulated by GreenSpec (cradle to gate)',
    'https://greenspec.co.uk/building-design/embodied-energy/'),
  S('hj2008', 'Hammond & Jones 2008, Embodied energy and carbon in construction materials (Proc. ICE Energy 161:87-98)',
    'https://core.ac.uk/download/161909861.pdf'),
  S('epic', 'Crawford, Stephan & Prideaux 2019, EPiC database, as tabulated by YourHome (hybrid method, higher than process-based figures)',
    'https://www.yourhome.gov.au/materials/embodied-energy'),
  S('iea-cement', 'IEA, Cement (net zero pathway): clinker-to-cement ratio 0.71 in 2022, 0.57 in 2050', 'https://www.iea.org/reports/cement-3'),
  // production
  S('usgs-cement', 'USGS Mineral Commodity Summaries 2026, Cement', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-cement.pdf'),
  S('usgs-steel', 'USGS Mineral Commodity Summaries 2026, Iron and steel', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-iron-steel.pdf'),
  S('usgs-scrap', 'USGS Mineral Commodity Summaries 2026, Iron and steel scrap', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-iron-steel-scrap.pdf'),
  S('usgs-ore', 'USGS Mineral Commodity Summaries 2026, Iron ore', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-iron-ore.pdf'),
  S('usgs-copper', 'USGS Mineral Commodity Summaries 2026, Copper', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-copper.pdf'),
  S('usgs-aluminum', 'USGS Mineral Commodity Summaries 2026, Aluminum', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-aluminum.pdf'),
  S('usgs-sand', 'USGS Mineral Commodity Summaries 2026, Sand and gravel (construction)', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-sand-gravel.pdf'),
  S('usgs-stone', 'USGS Mineral Commodity Summaries 2026, Stone (crushed)', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-stone-crushed.pdf'),
  S('usgs-gypsum', 'USGS Mineral Commodity Summaries 2026, Gypsum', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-gypsum.pdf'),
  S('usgs-indsand', 'USGS Mineral Commodity Summaries 2026, Sand and gravel (industrial)', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-sand-industrial.pdf'),
  S('usgs-sodaash', 'USGS Mineral Commodity Summaries 2026, Soda ash', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-soda-ash.pdf'),
  S('usgs-lithium', 'USGS Mineral Commodity Summaries 2026, Lithium', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf'),
  S('usgs-nickel', 'USGS Mineral Commodity Summaries 2026, Nickel', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf'),
  S('usgs-zinc', 'USGS Mineral Commodity Summaries 2026, Zinc', 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-zinc.pdf'),
  S('worldsteel', 'World Steel Association, World Steel in Figures 2026 (2025: world 1,849 Mt; US 81.9 Mt, 71.3% electric arc furnace; buildings and infrastructure 52% of steel use)',
    'https://worldsteel.org/wp-content/uploads/World-Steel-in-Figures-2026.pdf'),
  S('usfs-fpmar', 'Alderman & Brandeis 2024 (USDA Forest Service), United States forest products annual market review and prospects 2022-2026, Table 2 (2023, thousand m3)',
    'https://yieldpro.com/pdf/infographics/2025/0304/US_FPMAR_2024-2025.pdf'),
  S('fao', 'FAO, 24 December 2025, Global forest products facts and figures 2024: industrial roundwood 1.96 billion m3, wood-based panels 393 million m3',
    'https://www.fao.org/newsroom/detail/global-forest-products-trade-and-production-show-signs-of-recovery-in-2024/en'),
  S('freedonia', 'Freedonia Group, Global flat glass: an 11.2 billion m2 industry (the same page also gives 14.0 billion m2)',
    'https://www.freedoniagroup.com/industry-study/world-flat-glass-3449.htm'),
  S('china-cement', 'Wired / ForConstructionPros, 19 June 2014, citing USGS: China used 6.6 Gt of cement in three years; the United States used 4.5 Gt in the 20th century',
    'https://www.forconstructionpros.com/concrete/article/11528524/china-has-used-66-gigatons-of-cement-in-three-years'),
];

// ---------------------------------------------------------------- intensities
const v = (low, central, high, unit, src, note = '') => ({ low, central, high, unit, src, note });
const LB = UNITS.kgPerLb, SQFT = UNITS.m2PerSqft;

export const INTENSITIES = {
  // ---- floor area per household (enclosed gross: private + commons + circulation + structure)
  areaGrossM2: v(603.87 * 1.12, 733, 603.87 * 1.40, 'm2/household', 'audit',
    'central: the audit\'s blended figure; low and high: 603.87 m2 x 1.12 and x 1.40, the spread of the three reference designs'),

  // ---- structure, kg per m2 of gross floor area, by building type
  structure: {
    highrise: {
      label: 'Concrete high-rise (20+ storeys)',
      concrete: v(958.78, 1125, 1300.33, 'kg/m2', 'hf-db',
        'low: RASMI median for US multifamily reinforced concrete (src rasmi). central and high: median and maximum of the ten residential or mixed Toronto reinforced-concrete towers of 20 to 67 storeys in the database (956 to 1,300)'),
      steel: v(36.4, 50.8, 99.52, 'kg/m2', 'rasmi',
        'low: median of the same ten Toronto towers (src hf-db). central and high: RASMI p50 and p75, US multifamily reinforced concrete'),
      timber: v(8.82, 19.2, 39.4, 'kg/m2', 'rasmi', 'RASMI p25, p50, p75 wood in US multifamily reinforced-concrete buildings (doors, floors, fit-out)'),
    },
    midrise: {
      label: 'Concrete mid-rise (6 to 12 storeys)',
      concrete: v(708.38, 958.78, 1265.46, 'kg/m2', 'rasmi', 'RASMI p25, p50, p75, US multifamily reinforced concrete'),
      steel: v(34.12, 50.8, 99.52, 'kg/m2', 'rasmi', 'RASMI p25, p50, p75, US multifamily reinforced concrete'),
      timber: v(8.82, 19.2, 39.4, 'kg/m2', 'rasmi', 'as for the high-rise'),
    },
    timber: {
      label: 'Mass timber on concrete cores and podium',
      concrete: v(168.5, 305.25, 595.16, 'kg/m2', 'rasmi',
        'low and central: RASMI p50 and p75 concrete in US multifamily timber buildings. high: a 5-storey Toronto timber building in the database (src hf-db)'),
      steel: v(4.31, 18, 51, 'kg/m2', 'rasmi', 'RASMI p25, p50, p75, US multifamily timber'),
      timber: v(2233 * 480 / 15115, 149, 231.14, 'kg/m2', 'rasmi',
        'low: Brock Commons, 2,233 m3 x 480 kg/m3 / 15,115 m2 = 70.9 (src brock, brock-ubc; density assumed). central: RASMI p50 for EU15 multifamily timber. high: RASMI p95 for US multifamily timber'),
    },
  },
  // ---- envelope, interiors and services, kg per m2 of gross floor area, all building types
  fitout: {
    glass: v(3.0, 4.84, 8.74, 'kg/m2', 'rasmi', 'RASMI p50, p75, p95 (US multifamily reinforced concrete); set above the median because every room is daylit from two sides'),
    aluminum: v(0.49, 1.07, 4.82, 'kg/m2', 'rasmi', 'RASMI p50, p75, p95 (global pool, 153 buildings): window frames and cladding'),
    copper: v(125 * LB / (1000 * SQFT), 439 * LB / (2100 * SQFT), 278 * LB / (1000 * SQFT), 'kg/m2', 'cda-home',
      'low: building wire only at the multifamily rate, 125 lb / 1,000 sq ft = 0.61. central: single-family home, 439 lb / 2,100 sq ft = 1.02. high: multifamily unit, 278 lb / 1,000 sq ft = 1.36. RASMI\'s median of 0.18 (mostly older Viennese buildings) is not used'),
    gypsum: v(20.16, 28.95, 30.62, 'kg/m2', 'hf-db', 'quartiles of plasterboard in the 54 multifamily reinforced-concrete buildings that report it'),
    insulation: v(1.75, 5.0, 12.4, 'kg/m2', 'hf-db', 'quartiles of mineral wool in the 23 multifamily reinforced-concrete buildings that report it'),
    plastics: v(0.39, 1.2, 3.0, 'kg/m2', 'rasmi', 'RASMI p25, p50, p75 (global pool): pipes, membranes, cable sheathing'),
    ceramics: v(4.0, 13.64, 30.52, 'kg/m2', 'hf-db', 'quartiles of ceramics in the 9 multifamily reinforced-concrete buildings that report it (tiles, sanitary ware); a thin sample'),
  },
  // ---- concrete make-up, mass fractions
  cementInConcrete: v(0.10 * 3.15 / 2.4, 0.125 * 3.15 / 2.4, 0.15 * 3.15 / 2.4, 'kg/kg', 'nrmca',
    '10%, 12.5% and 15% cement by volume x 3.15 t/m3 (cement) / 2.4 t/m3 (concrete); the two densities are standard values, assumed'),
  aggregateInConcrete: v(0.60 * 2.65 / 2.4, 0.675 * 2.65 / 2.4, 0.75 * 2.65 / 2.4, 'kg/kg', 'nrmca',
    '60%, 67.5% and 75% aggregates by volume x 2.65 / 2.4 (densities assumed); sand plus gravel or crushed stone'),
  concreteDensity: v(2400, 2400, 2400, 'kg/m3', 'assumed', 'normal-weight concrete'),
  timberDensity: v(480, 480, 480, 'kg/m3', 'assumed', 'softwood CLT and glulam at about 12% moisture'),

  // ---- lifts and heat pumps (per household)
  liftsPerHousehold: v(1 / 24, 1 / 12, 1 / 6.75, 'lifts/household', 'audit',
    'passenger lifts per household in the reference designs: tower 5 per 120 (incl. goods), elder 4 per 32, family 8 per 54; central is an assumed blend'),
  liftSteelKg: v(5014, 5014, 5014, 'kg/lift', 'kone', 'steel in a 5-stop, 12 m, 1,600 kg lift'),
  liftCopperKg: v(37, 37, 37, 'kg/lift', 'kone', 'copper in the same lift'),
  liftHeightFactor: v(1, 2.5, 4, 'x', 'assumed', 'rails, ropes and counterweight grow with travel; the declared lift serves 5 stops and the towers average 30'),
  heatPumpsPerHousehold: v(1, 3, 5, 'units/household', 'assumed', 'unitary heat pumps or their central-plant equivalent for 733 m2; one serves a typical US house'),
  heatPumpCopperKg: v(48 * LB, 48 * LB, 48 * LB, 'kg/unit', 'cda-home', '48 lb per unitary heat pump'),

  // ---- furnishings and appliances (per household): today's replacement flow x service life x a size factor
  furnishingFlowKgPerYr: v(25.7e6 * UNITS.kgPerShortTon / US.households, 25.7e6 * UNITS.kgPerShortTon / US.households, 25.7e6 * UNITS.kgPerShortTon / US.households,
    'kg/household/yr', 'epa-durable', '(12.1 + 5.3 + 2.2 + 3.4 + 2.7) million short tons of furniture, appliances, carpets and electronics discarded in 2018, over 137.1M households = 170 kg'),
  furnishingLifeYr: v(8, 12, 20, 'yr', 'assumed', 'mean service life, to turn a flow into a stock'),
  furnishingSizeFactor: v(1, 2, 3, 'x', 'assumed', 'a 418 m2 home plus 186 m2 of furnished commons against today\'s average home'),
  furnishingSteelShare: v((5.3 + 2.2) / 25.7 * 0.75, (5.3 + 2.2) / 25.7 * 0.75, (5.3 + 2.2) / 25.7 * 0.75, 'kg/kg', 'epa-durable',
    'appliances are (5.3 + 2.2) / 25.7 of the mass; 75% of an appliance taken as steel (EPA: ferrous metals predominate; the 75% is assumed)'),
  furnishingTimberShare: v(12.1 / 25.7 * 0.6, 12.1 / 25.7 * 0.6, 12.1 / 25.7 * 0.6, 'kg/kg', 'epa-durable',
    'furniture is 12.1 / 25.7 of the mass; 60% of it taken as wood (assumed)'),

  // ---- the city (per household)
  floors: v(30, 30, 30, 'floors', 'presets', 'average tower height in the sim'),
  parkShare: v(0.14, 0.14, 0.14, 'share', 'readme', 'share of city land in parks'),
  recreationLandM2: v(557e6 / US.households, 557e6 / US.households, 557e6 / US.households, 'm2/household', 'readme', '557 km2 of grand recreation over 137.1M households'),
  streetShare: v(0.15, 0.25, 0.30, 'share', 'assumed', 'share of city land that is paved street, lane or square'),
  streetSlabM: v(0.10, 0.15, 0.25, 'm', 'assumed', 'concrete or paver surface course'),
  streetBaseM: v(0.15, 0.30, 0.45, 'm', 'assumed', 'granular base, at 2,000 kg/m3'),
  streetBaseDensity: v(2000, 2000, 2000, 'kg/m3', 'assumed', 'compacted crushed stone'),
  streetWidthM: v(20, 20, 20, 'm', 'assumed', 'mean street width, to turn street area into trench length (the sim draws 14, 26 and 46 m)'),
  utilitySteelKgPerM: v(80, 170, 300, 'kg/m of street', 'assumed', 'water main plus district heating and cooling pipes'),
  utilityConcreteKgPerM: v(300, 500, 1000, 'kg/m of street', 'assumed', 'sewer and duct banks'),
  gridAluminumKg: v(20, 40, 80, 'kg/household', 'assumed', 'cables and lines from the plants to the building; no per-unit source was opened (IEA gives world totals only, src iea-grids)'),
  gridCopperKg: v(7, 15, 30, 'kg/household', 'assumed', 'transformers, switchgear and cable'),
  metroKmPerMillion: v(30, 60, 100, 'route-km per million people', 'assumed', 'a dense metro network; one station per km'),
  metroStationsPerKm: v(1, 1, 1, 'stations/km', 'assumed', ''),
  metroTunnelPerKm: { cement: 1440.2e3, steel: 1144.6e3, aggregate: (8471.9 + 7201.1) * 1e3, unit: 'kg/km', src: 'subway', note: 'Table 1; gravel + sand counted as aggregate' },
  metroStation: { cement: 9233.9e3, steel: 9121.6e3, aggregate: (54317.3 + 46169.7) * 1e3, unit: 'kg/station', src: 'subway', note: 'Table 1' },
  nonResidentialM2: v(0, 30, 66, 'm2/household', 'assumed',
    'schools, clinics, workplaces, venues and plant outside the homes\' own commons, built at the concrete mid-rise intensity; the high value is about today\'s US commercial floor space per household'),

  // ---- operating electricity
  thermalDemand: v(30, 30, 60, 'kWh/m2/yr', 'passivhaus', 'heating 15 + cooling 15 kWh per m2 a year (Passive House limits); high is twice that, a good ordinary envelope'),
  heatPumpInput: v(1 / 4, 1 / 3, 1 / 2.5, 'kWh electricity per kWh heat or cooling', 'assumed', 'the inverse of a seasonal COP of 4, 3 and 2.5'),
  lightingFansKWhM2: v(4, 6, 12, 'kWh/m2/yr', 'assumed', 'lighting, ventilation fans, pumps and lifts (a KONE lift uses about 1,200 kWh a year, src kone)'),
  householdKWh: v(10580 - 2484 - 2318 - 654 - 2706 * 2 / 3, 10580 - 2484 - 2318 - 654, (10580 - 2484 - 2318 - 654) * 1.5, 'kWh/household/yr', 'recs-ce5.3a',
    'central: today\'s average household electricity (36.1 million Btu = 10,580 kWh, src recs-ce2.1) less space heating, air conditioning and lighting = 5,124. low: also saves two thirds of water heating with a heat pump. high: x 1.5 for a larger home'),
  transportKWh: v(1000, 2000, 6000, 'kWh/household/yr', 'assumed', 'transit, lifts between districts and shared electric vehicles in a walkable city; high is roughly today\'s driving, electrified'),
  cityServicesKWh: v(0.02 * 4430e9 / US.households, 1000, 2000, 'kWh/household/yr', 'epa-water',
    'low: water and wastewater at 2% of 4,430 TWh over 137.1M households = 646. central and high add street lighting, district plant and data (assumed)'),

  // ---- energy system, tonnes per MW of capacity unless noted
  capacityFactor: {
    solar: v(0.25, 0.25, 0.25, 'share', 'wna', ''), wind: v(0.35, 0.35, 0.35, 'share', 'wna', ''), nuclear: v(0.85, 0.85, 0.85, 'share', 'wna', ''),
  },
  overbuild: v(1.0, 1.15, 1.3, 'x', 'assumed', 'extra solar and wind capacity for curtailment and storage losses'),
  solar: {
    concrete: v(48.6, 58.4, 60.7, 't/MW', 'jrc', 'Table 4: 2050 low, 2030 medium, 2018'),
    steel: v(54.3, 65.3, 67.9, 't/MW', 'jrc', 'as above'),
    glass: v(37.1, 44.7, 46.4, 't/MW', 'jrc', 'as above'),
    aluminum: v(6.0, 7.2, 7.5, 't/MW', 'jrc', 'as above'),
    copper: v(2.822, 4.5, 4.6, 't/MW', 'jrc', 'low: IEA 2,822 kg/MW (src iea-minerals); central and high: JRC 2030 medium and 2018'),
    plastics: v(6.9, 8.3, 8.6, 't/MW', 'jrc', 'as above'),
    silicon: v(1.0, 2.75, 4.0, 't/MW', 'jrc', 'crystalline silicon'),
  },
  wind: {
    concrete: v(243.5, 369, 414, 't/MW', 'jrc', 'Table 2 range and the direct-drive EESG column; high: NREL 414 (src nrel-rempd)'),
    steel: v(107, 119.5, 179, 't/MW', 'jrc', 'Table 2; high: NREL 179 (src nrel-rempd)'),
    aluminum: v(0.5, 1.4, 4.2, 't/MW', 'jrc', 'Table 2; high: NREL 4.2 (src nrel-rempd)'),
    copper: v(0.95, 2.9, 5.0, 't/MW', 'jrc', 'Table 2 range; central: IEA 2,900 kg/MW onshore (src iea-minerals)'),
    plastics: v(12.3, 12.7, 13.0, 't/MW', 'jrc', 'polymers 4.6 plus glass and carbon composites 7.7 to 8.4'),
  },
  nuclear: {
    concrete: v(69 * 2.4, 128 * 2.4, 139 * 2.4, 't/MW', 'peterson', 'ESBWR, EPR and ABWR, m3/MW x 2.4 t/m3; cooling towers excluded'),
    steel: v(33, 44, 46, 't/MW', 'peterson', 'ESBWR, EPR, ABWR'),
    copper: v(2.5 * 8760 * 0.85 * 40 / 1e6, 3 * 8760 * 0.85 * 40 / 1e6, 3 * 8760 * 0.85 * 60 / 1e6, 't/MW', 'wna',
      't per lifetime TWh x TWh per MW: 2.5 (Bright New World) or 3 (DOE QTR 2015) x 8,760 h x 0.85 x 40 or 60 years'),
  },
  battery: {
    lithium: v(0.05, 0.10, 0.10, 'kg/kWh', 'te-battery', '2030 and 2020 averages'),
    nickel: v(0, 0, 0.48, 'kg/kWh', 'te-battery', 'zero for iron-phosphate cells, assumed for stationary storage; high is the 2020 vehicle average'),
    aluminum: v(35 / 60, 35 / 60, 35 / 60, 'kg/kWh', 'te-battery', '35 kg in a 60 kWh pack'),
    copper: v((53.2 - 22.3) / 60 / 2, (53.2 - 22.3) / 60, (53.2 - 22.3) / 60, 'kg/kWh', 'iea-minerals',
      'the extra copper in an electric car, (53.2 - 22.3) kg, over a 60 kWh pack (src te-battery); includes the motor, so an upper proxy; low is half'),
  },

  // ---- embodied energy (MJ/kg) and carbon (kgCO2/kg), cradle to gate
  embodied: {
    concrete: { energy: v(0.95, 1.11, 1.11, 'MJ/kg', 'ice2', 'low: Hammond & Jones 2008 general concrete (src hj2008)'),
      carbon: v(0.100, 0.13, 0.159, 'kgCO2/kg', 'ice2', 'low: ICE 16/20 concrete (src dewolf); central: Hammond & Jones 2008 (src hj2008); high: ICE v2 structural mix. Cement is inside these figures') },
    steel: { energy: v(9.5, 20.1, 38.8, 'MJ/kg', 'ice2', 'low: all-scrap steel (src hj2008); high: EPiC structural steel (src epic)'),
      carbon: v(0.43, 1.37, 2.75, 'kgCO2/kg', 'ice2', 'low: all-scrap; high: all-primary (src hj2008)') },
    aluminum: { energy: v(155, 155, 358, 'MJ/kg', 'ice2', '33% recycled content; high: EPiC (src epic)'), carbon: v(8.24, 8.24, 8.24, 'kgCO2/kg', 'ice2', '') },
    copper: { energy: v(42, 42, 42, 'MJ/kg', 'ice2', '37% recycled content'), carbon: v(2.6, 2.6, 2.6, 'kgCO2/kg', 'ice2', '') },
    glass: { energy: v(15, 15, 28.5, 'MJ/kg', 'ice2', 'high: EPiC flat glass (src epic)'), carbon: v(0.85, 0.85, 1.27, 'kgCO2/kg', 'ice2', 'high: toughened glass (src hj2008)') },
    timber: { energy: v(8.5, 12, 19, 'MJ/kg', 'ice2', 'low: general timber (src hj2008); central: glulam; high: EPiC kiln-dried softwood (src epic)'),
      carbon: v(0.46, 0.72, 0.87, 'kgCO2/kg', 'ice2', 'low: src hj2008; central: timber; high: glulam. Carbon stored in the wood is not credited') },
    gypsum: { energy: v(6.75, 6.75, 15.1, 'MJ/kg', 'ice2', 'high: EPiC (src epic)'), carbon: v(0.38, 0.38, 0.38, 'kgCO2/kg', 'ice2', '') },
    insulation: { energy: v(16.8, 28, 57.5, 'MJ/kg', 'ice2', 'rock wool, glass wool, EPiC glass wool (src epic)'), carbon: v(1.05, 1.35, 1.53, 'kgCO2/kg', 'ice2', 'high: src hj2008') },
    plastics: { energy: v(77.2, 88.6, 101.5, 'MJ/kg', 'ice2', 'PVC, expanded polystyrene, polyurethane'), carbon: v(2.55, 2.55, 3.48, 'kgCO2/kg', 'ice2', 'expanded polystyrene, polyurethane') },
    ceramics: { energy: v(3.0, 3.0, 3.5, 'MJ/kg', 'ice2', 'common brick as a proxy; high: EPiC clay brick (src epic)'), carbon: v(0.24, 0.24, 0.24, 'kgCO2/kg', 'ice2', 'brick as a proxy') },
    looseAggregate: { energy: v(0.083, 0.083, 0.083, 'MJ/kg', 'ice2', ''), carbon: v(0.0048, 0.0048, 0.0048, 'kgCO2/kg', 'ice2', '') },
  },
};

// Entries marked src 'assumed' (collected for the page and the write-up).
export const ASSUMED = [];
(function collect(o, path) {
  for (const [k, x] of Object.entries(o)) {
    if (x && typeof x === 'object' && 'central' in x) { if (x.src === 'assumed') ASSUMED.push(path + k); }
    else if (x && typeof x === 'object') collect(x, path + k + '.');
  }
})(INTENSITIES, '');

// ---------------------------------------------------------------- scenario parameters
export const ENERGY_MIXES = {
  solarHeavy: { label: 'Solar and storage heavy', shares: { solar: 0.6, wind: 0.3, nuclear: 0.1 }, storageHours: 12 },
  balanced: { label: 'Balanced', shares: { solar: 0.4, wind: 0.3, nuclear: 0.3 }, storageHours: 6 },
  nuclearHeavy: { label: 'Nuclear heavy', shares: { solar: 0.2, wind: 0.1, nuclear: 0.7 }, storageHours: 2 },
};
// shares and storage hours (hours of average load held in batteries) are scenario choices, not data.

export const DEFAULT_PARAMS = {
  level: 'central',                     // 'low' | 'central' | 'high': which end of every intensity range to use
  areaGrossM2: null,                    // null = INTENSITIES.areaGrossM2 at `level`
  mix: { highrise: 0.7, midrise: 0.3, timber: 0 }, // share of floor area by building type (normalised)
  energyMix: 'balanced',
  buildYears: [10, 20, 30, 50],
  recycling: { steel: 0.17, aluminum: 0.28, copper: 0.30 }, // share of the build's metal met from scrap; see RECYCLING_NOTES
  households: US.households, population: US.population,
  includeEnergySystem: true, includeCity: true, includeFurnishings: true,
  overrides: {},                        // e.g. { 'fitout.copper': 0.8, 'streetShare': 0.2 }: replaces that intensity at every level
};
export const RECYCLING_NOTES = {
  steel: { src: 'arehart', note: '0.17 = 1.13 Gt of steel standing in US buildings in 2020 x 0.85 recovered (USGS: scrap recycling rate 80 to 90%, src usgs-scrap) / about 5.6 Gt needed. Demolishing the old stock is the only scrap source of this size' },
  aluminum: { src: 'usgs-aluminum', note: '0.28 = aluminum recovered from old scrap as a share of US apparent consumption, 2025' },
  copper: { src: 'usgs-copper', note: '0.30 = copper recovered from scrap as a share of US copper supply, 2025' },
};

// ---------------------------------------------------------------- current production
// usMt, usConsumptionMt, worldMt in million tonnes a year (energy rows say their own unit).
export const PRODUCTION = {
  cement: { label: 'Cement', year: 2025, usMt: 84, usConsumptionMt: 110, worldMt: 3800, usCapacityMt: 100, src: 'usgs-cement',
    note: 'US clinker capacity 100 Mt; 97 plants; 21% net import reliance' },
  steel: { label: 'Raw steel', year: 2025, usMt: 82, usConsumptionMt: 95, worldMt: 1900, usCapacityMt: 105, src: 'usgs-steel',
    note: 'pig iron: US 21, world 1,300; US scrap consumption 57 and exports 13 (src usgs-scrap); 71.3% of US steel is electric-arc (src worldsteel); world iron ore 2,600 Mt, reserves 87,000 Mt iron content (src usgs-ore)' },
  copper: { label: 'Copper (mine output)', year: 2025, usMt: 1.0, usConsumptionMt: 2.2, worldMt: 23, usReservesMt: 47, worldReservesMt: 980, worldResourcesMt: 1500 + 3500, src: 'usgs-copper',
    note: 'refined: US 0.85, world 29; old scrap 0.16 and new scrap 0.76; 57% net import reliance; building construction is 42% of US use; identified resources 1,500 Mt and undiscovered 3,500 Mt' },
  aluminum: { label: 'Aluminum (primary + secondary)', year: 2025, usMt: 0.66 + 3.6, usConsumptionMt: 5.7, worldMt: 74, usPrimaryMt: 0.66, src: 'usgs-aluminum',
    note: 'US primary 0.66 (smelter capacity 1.31) plus 3.6 recovered from scrap; world figure is primary smelter output' },
  aggregate: { label: 'Sand, gravel and crushed stone', year: 2025, usMt: 870 + 1500, usConsumptionMt: 870 + 1500, worldMt: null, src: 'usgs-sand',
    note: 'construction sand and gravel 870 plus crushed stone 1,500 (src usgs-stone); USGS gives no world total' },
  gypsum: { label: 'Gypsum', year: 2025, usMt: 20 + 17, usConsumptionMt: 44, worldMt: 160, src: 'usgs-gypsum', note: 'US crude 20 plus synthetic 17; 26 billion sq ft of wallboard sold' },
  glass: { label: 'Glass', year: 2025, usMt: 0.07 * 120 / 0.7, usConsumptionMt: null, worldMt: 11.2e9 * 10 / 1e9, src: 'usgs-indsand',
    note: 'US: glassmaking sand is 7% of 120 Mt of industrial sand; glass taken as sand / 0.7 (assumed silica share) = 12 Mt of all glass. World: 11.2 billion m2 of flat glass (src freedonia) x 10 kg/m2 (4 mm, assumed) = 112 Mt. Both are rough proxies' },
  timber: { label: 'Lumber and structural panels', year: 2023, usMt: (63.578 + 13.084 + 19.97) * 0.48, usConsumptionMt: null, worldMt: 1960 * 0.48, worldBasisFactor: 2, src: 'usfs-fpmar',
    note: 'US: softwood lumber 63.6, hardwood lumber 13.1, structural panels 20.0 million m3 x 0.48 t/m3 (glulam is 0.35 million m3). World: 1,960 million m3 of industrial roundwood (2024, src fao) x 0.48; a tonne of product is taken to need two of roundwood (assumed yield), hence worldBasisFactor' },
  lithium: { label: 'Lithium', year: 2025, usMt: null, usConsumptionMt: null, worldMt: 0.29, usReservesMt: 4.4, worldReservesMt: 37, src: 'usgs-lithium', note: 'US output withheld by USGS; world excludes the US' },
  nickel: { label: 'Nickel', year: 2025, usMt: 0.010, usConsumptionMt: 0.22, worldMt: 3.9, worldReservesMt: 140, src: 'usgs-nickel', note: '' },
  electricity: { label: 'Electricity', year: 2025, usTWh: 4430, src: 'eia-gen', note: 'net generation' },
  primaryEnergy: { label: 'Primary energy', year: 2025, usQuads: 96.466, usProductionQuads: 107.163, src: 'eia-mer', note: 'consumption and production' },
};

// ---------------------------------------------------------------- yardsticks
export const YARDSTICKS = {
  chinaCement3yrGt: { value: 6.6, src: 'china-cement' },
  usCement20thCenturyGt: { value: 4.5, src: 'china-cement' },
  usBuildingStockConcreteGt: { value: 4.78, src: 'arehart' },
  usBuildingStockSteelGt: { value: 1.13, src: 'arehart' },
  northAmericaPavementTPerPerson: { value: 144, src: 'roads' },
  structureCarbonKgM2: { low: 200, high: 500, src: 'dewolf' },
  realBuildings: [
    { name: 'Ten Toronto concrete towers, 20 to 67 storeys', concreteKgM2: [956, 1300], steelKgM2: [29, 43], src: 'hf-db' },
    { name: 'Two 33-storey concrete apartment towers, Chongqing', concreteKgM2: [1256, 1287], steelKgM2: [72, 76], src: 'hf-db' },
    { name: 'Burj Khalifa (163 floors)', concreteKgM2: [330000 * 2400 / 309473, 330000 * 2400 / 309473], steelKgM2: [39000e3 / 309473, 39000e3 / 309473], src: 'burj',
      note: '330,000 m3 x 2.4 t/m3 and 39,000 t of rebar over 309,473 m2 (src burj-ctbuh): 2,559 and 126 kg/m2; a supertall, far above the 30-floor average' },
    { name: 'Brock Commons Tallwood House (18 storeys, mass timber)', timberM3M2: 2233 / 15115, src: 'brock' },
  ],
};

// ---------------------------------------------------------------- the model
export const MATERIALS = ['concrete', 'cement', 'aggregate', 'steel', 'copper', 'aluminum', 'glass', 'timber', 'gypsum', 'insulation', 'plastics', 'ceramics', 'silicon', 'lithium', 'nickel'];
const zero = () => Object.fromEntries([...MATERIALS, 'looseAggregate'].map((k) => [k, 0]));
const addInto = (a, b, f = 1) => { for (const k of Object.keys(b)) a[k] = (a[k] || 0) + b[k] * f; return a; };
const scale = (a, f) => Object.fromEntries(Object.entries(a).map(([k, x]) => [k, x * f]));

function getter(level, overrides) {
  return (path) => {
    if (overrides && path in overrides) return overrides[path];
    const x = path.split('.').reduce((o, k) => o[k], INTENSITIES);
    return x[level];
  };
}

/** Building materials per m2 of gross floor area for one building type (kg/m2). */
export function buildingPerM2(type, level = 'central', overrides = {}) {
  const g = getter(level, overrides);
  const m = zero();
  m.concrete = g(`structure.${type}.concrete`);
  m.steel = g(`structure.${type}.steel`);
  m.timber = g(`structure.${type}.timber`);
  for (const k of Object.keys(INTENSITIES.fitout)) m[k] += g(`fitout.${k}`);
  m.cement = m.concrete * g('cementInConcrete');
  m.aggregate = m.concrete * g('aggregateInConcrete');
  return m;
}

/**
 * The full bill.  params: see DEFAULT_PARAMS (any subset).  Returns masses in kg and energy in
 * kWh or MJ at every scale, the energy system, embodied energy and carbon, and the production
 * expansion table.  Pure: same params, same result.
 */
export function computeBill(params = {}) {
  const p = { ...DEFAULT_PARAMS, ...params, mix: { ...DEFAULT_PARAMS.mix, ...(params.mix || {}) }, recycling: { ...DEFAULT_PARAMS.recycling, ...(params.recycling || {}) } };
  const level = p.level, g = getter(level, p.overrides);
  const area = p.areaGrossM2 ?? g('areaGrossM2');
  const personsPerHousehold = p.population / p.households;
  const mixSum = p.mix.highrise + p.mix.midrise + p.mix.timber || 1;
  const mix = { highrise: p.mix.highrise / mixSum, midrise: p.mix.midrise / mixSum, timber: p.mix.timber / mixSum };

  // ---- 1. the home (structure, envelope, interiors, services, lifts, heat pumps)
  const perM2 = zero();
  for (const t of Object.keys(mix)) addInto(perM2, buildingPerM2(t, level, p.overrides), mix[t]);
  const home = scale(perM2, area);
  const lifts = g('liftsPerHousehold') * g('liftHeightFactor');
  home.steel += lifts * g('liftSteelKg');
  home.copper += lifts * g('liftCopperKg') + g('heatPumpsPerHousehold') * g('heatPumpCopperKg');

  // ---- furnishings and appliances
  const furnishings = zero();
  let furnishingsTotalKg = 0;
  if (p.includeFurnishings) {
    furnishingsTotalKg = g('furnishingFlowKgPerYr') * g('furnishingLifeYr') * g('furnishingSizeFactor');
    furnishings.steel = furnishingsTotalKg * g('furnishingSteelShare');
    furnishings.timber = furnishingsTotalKg * g('furnishingTimberShare');
  }

  // ---- 2. the household's share of the city
  const city = zero();
  const landM2 = (area / g('floors') * (TOWER.landM2 / TOWER.plateM2) + g('recreationLandM2')) / (1 - g('parkShare'));
  const streetM2 = landM2 * g('streetShare');
  const metroKm = g('metroKmPerMillion') * personsPerHousehold / 1e6;
  if (p.includeCity) {
    const cem = g('cementInConcrete'), agg = g('aggregateInConcrete');
    const slab = streetM2 * g('streetSlabM') * g('concreteDensity');
    const util = streetM2 / g('streetWidthM') * g('utilityConcreteKgPerM');
    city.concrete += slab + util; city.cement += (slab + util) * cem; city.aggregate += (slab + util) * agg;
    const base = streetM2 * g('streetBaseM') * g('streetBaseDensity');
    city.aggregate += base; city.looseAggregate += base;
    city.steel += streetM2 / g('streetWidthM') * g('utilitySteelKgPerM');
    const T = INTENSITIES.metroTunnelPerKm, St = INTENSITIES.metroStation, n = g('metroStationsPerKm');
    const mc = metroKm * (T.cement + n * St.cement), ma = metroKm * (T.aggregate + n * St.aggregate);
    city.cement += mc; city.aggregate += ma; city.concrete += mc + ma;   // dry constituents of the metro's concrete
    city.steel += metroKm * (T.steel + n * St.steel);
    addInto(city, scale(buildingPerM2('midrise', level, p.overrides), g('nonResidentialM2')));
    city.aluminum += g('gridAluminumKg'); city.copper += g('gridCopperKg');
  }

  // ---- 3. operating electricity (kWh per household per year)
  const electricity = {
    heatingCooling: area * g('thermalDemand') * g('heatPumpInput'),
    lightingFans: area * g('lightingFansKWhM2'),
    household: g('householdKWh'),
    transport: g('transportKWh'),
    cityServices: g('cityServicesKWh'),
  };
  electricity.total = electricity.heatingCooling + electricity.lightingFans + electricity.household + electricity.transport + electricity.cityServices;
  electricity.perM2 = (electricity.heatingCooling + electricity.lightingFans) / area;

  // ---- the plants, batteries (grid lines are in the city share)
  const mixDef = typeof p.energyMix === 'string' ? ENERGY_MIXES[p.energyMix] : p.energyMix;
  const energy = zero();
  const capacityKW = { solar: 0, wind: 0, nuclear: 0 };
  const storageKWh = mixDef.storageHours * electricity.total / UNITS.hoursPerYear;
  if (p.includeEnergySystem) {
    for (const tech of ['solar', 'wind', 'nuclear']) {
      const ob = tech === 'nuclear' ? 1 : g('overbuild');
      capacityKW[tech] = mixDef.shares[tech] * electricity.total / (UNITS.hoursPerYear * g(`capacityFactor.${tech}`)) * ob;
      for (const k of Object.keys(INTENSITIES[tech])) energy[k] += capacityKW[tech] * g(`${tech}.${k}`); // t/MW = kg/kW
    }
    for (const k of Object.keys(INTENSITIES.battery)) energy[k] += storageKWh * g(`battery.${k}`);
    energy.cement = energy.concrete * g('cementInConcrete');
    energy.aggregate = energy.concrete * g('aggregateInConcrete');
  }

  // ---- totals per household
  const components = { home, furnishings, city, energy };
  const perHousehold = zero();
  for (const c of Object.values(components)) addInto(perHousehold, c);
  const timberM3 = perHousehold.timber / g('timberDensity');

  // ---- 6. embodied energy and carbon (cement and the aggregate inside concrete are in the concrete figure)
  const E = INTENSITIES.embodied;
  let embodiedMJ = 0, embodiedCO2 = 0;
  const embodiedBy = {};
  for (const k of Object.keys(E)) {
    const mass = perHousehold[k] || 0;
    const mj = mass * E[k].energy[level], co2 = mass * E[k].carbon[level];
    embodiedBy[k] = { MJ: mj, kgCO2: co2 };
    embodiedMJ += mj; embodiedCO2 += co2;
  }

  // ---- 4. roll-up
  const householdsPerBuilding = TOWER.plateM2 * g('floors') / area;
  const pack = (f) => ({
    materialsKg: scale(perHousehold, f), timberM3: timberM3 * f,
    electricityKWhPerYr: electricity.total * f, embodiedMJ: embodiedMJ * f, embodiedKgCO2: embodiedCO2 * f,
    furnishingsOtherKg: (furnishingsTotalKg - furnishings.steel - furnishings.timber) * f,
  });
  const scales = {
    perPerson: pack(1 / personsPerHousehold),
    perHousehold: pack(1),
    perBuilding: pack(householdsPerBuilding),
    perMillionHouseholds: pack(1e6),
    national: pack(p.households),
  };
  const nat = scales.national;

  // ---- 5. production expansion
  const expansion = {};
  for (const [k, P] of Object.entries(PRODUCTION)) {
    if (k === 'electricity' || k === 'primaryEnergy') continue;
    const totalMt = nat.materialsKg[k] / UNITS.kgPerMt;
    const r = p.recycling[k] || 0;
    const wf = P.worldBasisFactor || 1;
    const row = {
      label: P.label, totalMt, recycledShare: r,
      yearsOfUSOutput: P.usMt ? totalMt / P.usMt : null,
      yearsOfWorldOutput: P.worldMt ? totalMt * wf / P.worldMt : null,
      shareOfWorldReserves: P.worldReservesMt ? totalMt * (1 - r) / P.worldReservesMt : null,
      byYears: {},
    };
    for (const y of p.buildYears) {
      const annual = totalMt / y;
      row.byYears[y] = {
        annualMt: annual,
        annualFromScrapMt: annual * r,
        usExpansionFactor: P.usMt ? 1 + annual / P.usMt : null,              // output needed / output now, today's demand unchanged
        usExpansionFactorNetOfScrap: P.usMt ? 1 + annual * (1 - r) / P.usMt : null,
        shareOfWorldOutput: P.worldMt ? annual * wf / P.worldMt : null,
      };
    }
    expansion[k] = row;
  }
  const demandTWh = nat.electricityKWhPerYr / UNITS.kWhPerTWh;
  const embodiedQuads = nat.embodiedMJ / UNITS.MJPerQuad;
  const energyExpansion = {
    electricity: { demandTWhPerYr: demandTWh, usTWh: PRODUCTION.electricity.usTWh, shareOfUSGeneration: demandTWh / PRODUCTION.electricity.usTWh,
      note: 'homes, commons, the household\'s transport and city services only; industry and other workplaces are not in it' },
    embodied: { quads: embodiedQuads, yearsOfUSPrimaryEnergy: embodiedQuads / PRODUCTION.primaryEnergy.usQuads,
      byYears: Object.fromEntries(p.buildYears.map((y) => [y, { quadsPerYr: embodiedQuads / y, shareOfUSPrimaryEnergy: embodiedQuads / y / PRODUCTION.primaryEnergy.usQuads }])) },
  };

  return {
    params: { ...p, areaGrossM2: area, mix, personsPerHousehold },
    perM2, components, electricity, embodiedBy,
    city: { landM2, streetM2, metroKm },
    energySystem: {
      mix: mixDef, capacityKWPerHousehold: capacityKW, storageKWhPerHousehold: storageKWh,
      nationalGW: scale(capacityKW, p.households / 1e6), nationalStorageGWh: storageKWh * p.households / 1e6,
    },
    householdsPerBuilding,
    ...scales,
    expansion, energyExpansion,
  };
}

/** Central, low and high bills with otherwise equal params (the range the page shows). */
export function computeRange(params = {}) {
  return { low: computeBill({ ...params, level: 'low' }), central: computeBill({ ...params, level: 'central' }), high: computeBill({ ...params, level: 'high' }) };
}
