// "How we know": for each big number on the page, its formula in words with the live inputs, and
// its sources in the two research modules.  Shown in a popover and listed in section 7.
import { M, R, SUBSTITUTIONS } from './model.js';
import * as F from './format.js';

const src = (mod, id) => {
  const s = (mod === 'm' ? M.SOURCES : R.SOURCES).find((x) => x.id === id);
  return s ? `<a href="${F.esc(s.url)}" rel="noopener" title="${F.esc(s.title)}">${F.esc(s.title.split(/[:(,]/)[0].trim().slice(0, 60))}</a>` : '';
};
const links = (m = [], r = []) => [...m.map((id) => src('m', id)), ...r.map((id) => src('r', id))].filter(Boolean).join(' · ');

export function knowEntries(d) {
  const c = d.range.central, I = M.INTENSITIES, st = d.state, N = d.households, P = d.robots.params;
  const pile = (id) => d.piles.find((p) => p.id === id);
  const row = (id) => d.production.rows.find((r) => r.id === id);
  const area = c.params.areaGrossM2, w = d.work, fl = d.robots, L = fl.lifecycle, f = d.replication.focus;
  const E = [];
  const add = (id, title, value, formula, m, r, weak = '') => E.push({ id, title, value, formula, weak, links: links(m, r) });
  const mixTxt = `${F.pct(c.params.mix.highrise)} high-rise, ${F.pct(c.params.mix.midrise)} mid-rise, ${F.pct(c.params.mix.timber)} mass timber`;

  add('concrete', 'Concrete', F.massRange(pile('concrete').kg).text,
    `Per m² of gross floor: ${F.sig(c.perM2.concrete, 4)} kg (${mixTxt}), × ${F.sig(area, 3)} m² per household = ${F.mass(c.components.home.concrete).text} in the home, + ${F.mass(c.components.city.concrete).text} for its share of streets, pipes and metro, + ${F.mass(c.components.energy.concrete).text} for power plants. × ${F.count(N)} household${N === 1 ? '' : 's'}.`,
    ['rasmi', 'hf-db', 'audit', 'subway'], [], 'Low and high take every intensity at its low or high end at once.');
  add('steel', 'Steel', F.massRange(pile('steel').kg).text,
    `Structure ${F.sig(c.perM2.steel, 3)} kg/m² × ${F.sig(area, 3)} m², plus lifts (${F.sig(I.liftSteelKg.central, 4)} kg each × a height factor), appliances, pipes, metro and power plants: ${F.mass(c.perHousehold.materialsKg.steel).text} per household.`,
    ['rasmi', 'hf-db', 'kone', 'epa-durable', 'jrc'], []);
  add('copper', 'Copper', F.massRange(pile('copper').kg).text,
    `${F.sig(c.perM2.copper, 3)} kg/m² of wiring, plumbing and hardware × ${F.sig(area, 3)} m², plus heat pumps (${F.sig(I.heatPumpsPerHousehold.central, 2)} × ${F.sig(I.heatPumpCopperKg.central, 3)} kg), lifts, grid and power plants: ${F.mass(c.perHousehold.materialsKg.copper).text} per household.${st.alWire ? ' Aluminum wiring is on: ' + SUBSTITUTIONS.alWire.note : ''}`,
    ['cda-home', 'kone', 'iea-minerals', 'jrc'], [], 'Building databases hold almost no modern North American copper data; the per-home figures come from the copper industry.');
  const ce = row('cement');
  add('cementFactor', 'Cement against today\'s output', `${F.factor(ce.factor.central)} (${F.duration(ce.yearsUS.central).text} of US output)`,
    `Cement is ${F.pct(c.perHousehold.materialsKg.cement / c.perHousehold.materialsKg.concrete)} of concrete by mass: ${F.mass(ce.kg.central).text}. Years of output = total ÷ ${F.sig(ce.usMt, 3)} Mt a year (US, ${M.PRODUCTION.cement.year}). Factor = 1 + (total ÷ ${st.years} years) ÷ US output, with today's demand unchanged.${st.lowClinker ? ' Low-clinker cement is on: ' + SUBSTITUTIONS.lowClinker.note : ''}`,
    ['nrmca', 'usgs-cement', 'iea-cement', 'china-cement'], []);
  add('electricity', 'Electricity to run it', F.energyRange(d.power.kWhPerYr).text + ' a year',
    `Per household: heating and cooling ${F.int(c.electricity.heatingCooling)} kWh (${F.sig(I.thermalDemand.central, 2)} kWh/m² through a heat pump at COP ${F.sig(1 / I.heatPumpInput.central, 2)}), lights, fans and lifts ${F.int(c.electricity.lightingFans)}, appliances ${F.int(c.electricity.household)}, transport ${F.int(c.electricity.transport)}, city services ${F.int(c.electricity.cityServices)}: ${F.int(c.electricity.total)} kWh a year. US generation: ${F.int(d.power.usTWh)} TWh.`,
    ['passivhaus', 'recs-ce5.3a', 'recs-ce2.1', 'epa-water', 'eia-gen'], [], 'Homes, commons, household transport and city services only; industry and other workplaces are not in it.');
  const mx = d.power.mixes[st.mix];
  add('mixes', 'Generation and storage', `${F.power(mx.GW.solar * 1e6).text} solar, ${F.power(mx.GW.wind * 1e6).text} wind, ${F.power(mx.GW.nuclear * 1e6).text} nuclear, ${F.energy(mx.storageGWh * 1e6).text} of batteries`,
    `Capacity = share × demand ÷ (8,760 h × capacity factor: solar ${F.pct(I.capacityFactor.solar.central)}, wind ${F.pct(I.capacityFactor.wind.central)}, nuclear ${F.pct(I.capacityFactor.nuclear.central)}) × ${F.sig(I.overbuild.central, 3)} overbuild for solar and wind. Batteries hold ${mx.storageHours} hours of average load. The shares and storage hours are scenario choices, not data.`,
    ['wna', 'jrc', 'peterson', 'te-battery'], []);
  add('embodied', 'Energy and CO₂ to make the materials', `${F.sig(d.power.embodiedQuads.central, 3)} quads; ${F.massRange(d.power.embodiedKgCO2).text} of CO₂`,
    `Each material's mass × its cradle-to-gate energy and carbon factor (concrete ${F.sig(I.embodied.concrete.energy.central, 3)} MJ/kg, steel ${F.sig(I.embodied.steel.energy.central, 3)}, aluminum ${F.sig(I.embodied.aluminum.energy.central, 3)}). US primary energy use: ${F.sig(d.power.usQuads, 3)} quads a year.`,
    ['ice2', 'hj2008', 'epic', 'eia-mer', 'dewolf'], [], 'Process-based factors; hybrid factors would roughly double the energy. Carbon stored in timber is not credited.');
  add('hours', 'Hours of work', F.hoursRange(w.totalHours).text,
    `${F.count(w.floorM2)} m² × ${F.sig(w.hoursPerM2, 3)} site hours per m², + ${F.pct(P.cityShare)} for streets, parks, transit and utilities = ${F.hours(w.onsiteHours).text} on site; × (1 + ${F.sig(P.upstreamPerOnsiteHour, 2)}) for materials, transport and offices.`,
    [], ['bca_sg', 'bls_mf_1971', 'burj_factsheet', 'audit'], 'The city share is not sourced; the energy system\'s labour is left out.');
  add('yearsWork', 'Against all US paid work', `${F.sig(w.yearsOfAllUsWork.central, 3)} years`,
    `Total hours ÷ (${F.count(w.usPersonsAtWork)} people at work × ${F.sig(R.FACTS.usAverageWeeklyHours.value, 3)} hours a week × 52).`, [], ['bls_cps19', 'bls_iag23']);
  add('hoursRef', 'Site hours per m²', `${F.sig(w.hoursPerM2, 3)} h/m²`,
    `Published labour totals divided by floor area. ${F.esc(R.PARAMS.onsiteHoursPerM2.note)}`, [], ['burj_factsheet', 'burj_wiki', 'bca_sg', 'bls_mf_1971', 'bls_sf_1969', 'bdc_minisky'],
    'The Burj fact sheet does not say whether fit-out or off-site work is in its 22 million hours. Mini Sky City includes factory hours; its fit-out level is unknown.');
  add('fleet', 'Robots needed', F.countRange(fl.fleet),
    `One robot-year = ${F.sig(P.workHoursPerDay, 2)} h a day × 365 × ${F.pct(P.availability)} in service = ${F.int(fl.robotHoursPerYear)} robot-hours, × ${F.sig(P.productivity, 2)} of a person's output, less ${F.pct(P.repairShare)} spent on repairs = ${F.int(d.robots.humanWorkerEquivalents * R.FACTS.usConstructionWeeklyHours.value * 52)} human-hours. Fleet = total hours ÷ that ÷ ${st.years} years.`,
    [], ['ubtech_ft', 'gadgeteer_f03', 'figure03'], F.esc(R.PARAMS.productivity.note));
  add('perHousehold', 'Robots per household', `${F.sig(fl.perHousehold, 2)} while building, ${F.sig(fl.steadyPerHousehold, 2)} afterwards`,
    `Build fleet ÷ households. Afterwards: maintenance ${F.sig(P.maintHoursPerM2Yr, 3)} and cleaning ${F.sig(P.cleanHoursPerM2Yr, 3)} hours per m² a year, plus ${F.sig(P.serviceHoursPerHouseholdDay, 2)} hour a day per household of service work, ÷ one robot-year.`,
    [], ['fm_maint', 'fm_jan', 'bls_atus'], 'The upkeep benchmarks are for offices, not homes.');
  add('lifecycle', 'A robot\'s energy and wear', `${F.sig(L.kWhPerRobotYear, 3)} kWh a year; fleet ${F.energy(L.fleetTWh * 1e9).text}`,
    `(${F.int(fl.robotHoursPerYear)} working hours × ${F.sig(P.workPowerKW, 2)} kW + idle hours × ${F.sig(P.idlePowerKW, 2)} kW) ÷ ${F.pct(P.chargeEfficiency)} charging efficiency. Pack life = ${F.int(P.batteryCycleLife)} cycles ÷ ${F.int(L.cyclesPerYear)} cycles a year. Materials per robot from CRU's ranges.`,
    [], ['gadgeteer_f03', 'techspot_aiday', 'cru_2025', 'ifr_2026', 'usgs_mcs2026', 'iea_cmo2026', 'eia_gen'], 'No published data for humanoid service life, repair hours or battery cycle life.');
  if (f) {
    add('completion', 'The year the build completes', `${F.year(f.run.completeYear)} (${F.esc(f.label)})`,
      `Start 1 January ${f.run.startYear} with no robots. Factories multiply by the scenario's rule until the fleet reaches the size for a ${st.years}-year build (${F.count(f.run.buildFleet)}); robots not building factories or keeping finished homes running do the ${F.hours(w.totalHours.central * (R.FACTS.households.value / N)).text} of work; robots retire after ${F.sig(P.serviceLifeYears, 2)} years. Factory count doubles every ${F.sig(f.run.doublingYears, 2)} years.`,
      [], ['giga_shanghai', 'giga_texas', 'optimus_wiki', 'techcrunch_2026_10'], 'A factory and its suppliers are costed at an assumed number of hours; materials, power, chips and sites are taken as available unless the scenario says otherwise.');
  }
  const cap = d.replication.capacity;
  if (cap) {
    const T = d.replication.limitYears, b = cap.byYears[T];
    add('capacity', 'Fleet or materials: which is ready last', b.limitedBy ? `the ${b.limitedBy}` : 'not reached',
      `New capacity = the build's yearly need net of scrap (today's plants keep serving today's demand). ${F.pct(cap.materialsShare)} of the fleet builds cement lines, steel mills and copper mines; hours per tonne-a-year of capacity are assumed; each plant then takes its published build time × ${F.sig(cap.leadCompression, 2)}.`,
      ['usgs-cement', 'usgs-steel', 'usgs-copper'], ['iea_minerals', 'sp_leadtime', 'sdi_sinton', 'cemnet_epcc'], F.esc(R.PARAMS.leadCompression ? R.PARAMS.leadCompression.note : ''));
  }
  return E;
}
