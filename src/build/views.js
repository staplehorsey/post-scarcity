// Sections 1 to 5 and 7 of "The Build": HTML and inline-SVG strings made from derive() output.
// Nothing here holds a research number: every figure is read from `d` (model.js) or the modules.
import { M, R, SCALES, SUBSTITUTIONS, HOUR_REFS, DENSITIES, HEAP_ANGLE_DEG, REFERENCES, YEARS } from './model.js';
import * as F from './format.js';

const esc = F.esc;
const r1 = (x) => Math.round(x * 10) / 10;
export const knowBtn = (id) => `<button class="know" type="button" data-know="${id}" data-fkey="know-${id}" aria-label="How we know this number" aria-haspopup="dialog">?</button>`;
const tip = (t) => ` data-tip="${esc(t)}" tabindex="0"`;
const scaleOf = (d) => SCALES.find((s) => s.id === d.state.scale);
const isAll = (d) => d.state.scale === 'everyone';

export function big({ label, v, u = '', range = '', sub = '', know, bind, raw, cls = '' }) {
  return `<div class="big ${cls}"><div class="big__label">${label}</div>`
    + `<div class="big__num"><span class="big__v" data-bind="${bind || ''}" data-v="${raw ?? ''}">${v}</span>${u ? ` <span class="big__u">${u}</span>` : ''}${know ? knowBtn(know) : ''}</div>`
    + (range ? `<div class="big__range">${range}</div>` : '') + (sub ? `<div class="big__sub">${sub}</div>` : '') + '</div>';
}
/** A row of unit blocks: `n` whole and part blocks, each one `unit`. */
function blocks(n, { max = 60, cls = '' } = {}) {
  const shown = Math.min(n, max), whole = Math.floor(shown), part = shown - whole;
  let h = '';
  for (let i = 0; i < whole; i++) h += '<i></i>';
  if (part > 0.02) h += `<i class="part" style="--p:${r1(part * 100)}%"></i>`;
  return `<div class="blocks ${cls}" aria-hidden="true">${h}${n > max ? '<b>…</b>' : ''}</div>`;
}
const meter = (share, { label = '', cap = 1 } = {}) => `<div class="meter${share > cap ? ' meter--over' : ''}" role="img" aria-label="${esc(label)}"><i style="width:${r1(Math.min(1, share / cap) * 100)}%"></i></div>`;

// =============================================================== 1. the pile
export function viewPileHead(d) {
  const s = scaleOf(d), c = d.range.central, area = c.params.areaGrossM2 * d.households;
  const t = { family: 'Everything one family\'s home is made of', building: 'One tower, as raw material', million: 'A million homes, as raw material', everyone: 'A home for everyone, as raw material' }[s.id];
  const pile = (id) => d.piles.find((p) => p.id === id);
  const tile = (id, label, know) => { const p = pile(id), m = F.massRange(p.kg); return big({ label, v: m.v, u: m.u, range: m.range ? `${m.range} low to high` : '', bind: `big-${id}`, raw: p.kg.central, know }); };
  const hh = d.households;
  const areaTxt = area < 1e6 ? `${F.sig(area, 3)} m²` : area < 1e9 ? `${F.sig(area / 1e6, 3)} km²` : `${F.sig(area / 1e6, 3)} km²`;
  return `<div class="pilehead"><div><h2 class="sec__title" id="t-pile">${t}</h2>`
    + `<p class="sec__lede">${s.id === 'family' ? 'One household' : s.id === 'building' ? `${F.sig(hh, 2)} households` : `${F.count(hh)} households`} · ${areaTxt} of floor (${s.id === 'family' ? F.sqft(area) : F.count(area / F.M2_PER_SQFT) + ' sq ft'}), with its share of streets, metro and power plants.</p></div>`
    + `<div class="bigs">${tile('concrete', 'Concrete', 'concrete')}${tile('steel', 'Steel', 'steel')}${tile('copper', 'Copper', 'copper')}</div></div>`;
}
export function viewPileFoot(d) {
  const c = d.piles.find((p) => p.id === 'concrete');
  const rows = d.piles.map((p) => {
    const g = p.geo, dims = p.shape === 'box' ? `${F.sig(g.w, 3)} × ${F.sig(g.d, 3)} × ${F.sig(g.h, 3)} m` : p.shape === 'cone' ? `heap ${F.sig(2 * g.r, 3)} m across, ${F.sig(g.h, 3)} m high` : `coil ${F.sig(2 * g.r, 3)} m across, ${F.sig(g.h, 3)} m high`;
    const den = DENSITIES[p.density];
    return `<tr><th scope="row">${esc(p.label)}</th><td>${F.massRange(p.kg).text}</td><td>${F.int(den.kgM3)} kg/m³</td><td>${F.volume(g.V).text}</td><td>${dims}</td><td class="src">${esc(den.src)}</td></tr>`;
  }).join('');
  return `<p class="note">Every solid is drawn at one scale and its volume is its mass ÷ its density, with no air gaps. The concrete already contains ${F.mass(c.inside.cement).text} of cement and ${F.mass(c.inside.aggregate).text} of sand and stone. A dashed outline, where it fits, is one year of today's US output of that material.</p>`
    + `<details data-key="pile-table"><summary>Densities, volumes and drawn sizes</summary><div class="tablewrap"><table><thead><tr><th>Material</th><th>Mass, central (low–high)</th><th>Density</th><th>Volume</th><th>Drawn as</th><th>Density source</th></tr></thead><tbody>${rows}</tbody></table></div>`
    + `<p class="note">The loose-stone heap stands at ${HEAP_ANGLE_DEG}° (assumed angle of repose). For scale: ${Object.values(REFERENCES).map((r) => esc(r.label) + ' (' + esc(r.src) + ')').join('; ')}.</p></details>`;
}

// =============================================================== 2. what we'd have to make
const BIND_TEXT = {
  cement: (r, d) => `${F.factor(r.factor.central)} today's US output, every year for ${d.state.years} years. Limestone is everywhere; kilns, permits and CO₂ are the limit.`,
  copper: (r) => `${F.sig(r.yearsWorld.central, 2)} years of the whole world's mine output${r.shareOfWorldReserves ? ` and ${F.pct(r.shareOfWorldReserves)} of known world reserves` : ''}. This is a mining problem, not a factory problem.`,
  steel: (r) => `${F.factor(r.factor.central)} US output. Scrapping every building that stands today would cover about ${F.pct(r.recycledShare)} of it.`,
  gypsum: (r) => `${F.sig(r.yearsWorld.central, 2)} years of world output, because few countries line every wall with it. The rock is plentiful; board plants are not.`,
};
export function viewMake(d, w) {
  const st = d.state, rows = d.production.rows.filter((r) => r.factor), cement = rows.find((r) => r.id === 'cement');
  const cap = st.robotsBuild ? d.replication.capacity : null, T = d.replication.limitYears, capT = cap ? cap.byYears[T] : null;
  const head = isAll(d)
    ? `Cement is the wall: <em>${F.factor(cement.factor.central)}</em> today's US output, every year for ${st.years} years`
    : `${scaleOf(d).label}: <em>${F.duration(cement.yearsUS.central, 2).text}</em> of today's US cement output`;
  const maxY = Math.max(...rows.map((r) => r.yearsUS.central)), maxF = Math.max(...rows.map((r) => r.factor.central));
  const sorted = rows.slice().sort((a, b) => b.factor.central - a.factor.central);
  const elec = d.power;
  const line = (r) => {
    const yu = F.duration(r.yearsUS.central, 3), yw = r.yearsWorld ? F.duration(r.yearsWorld.central, 2) : null;
    const lo = r.yearsUS.low / maxY * 100, hi = Math.min(100, r.yearsUS.high / maxY * 100);
    const net = r.factorNet.central, scrapPart = r.factor.central - net;
    const m = F.massRange(r.kg);
    let third;
    const cm = capT && capT.materials[r.id];
    if (cm) {
      const x0 = cap.startYear || 2027;
      third = `<div class="cap"><div class="cap__txt"><b>+${F.sig(cm.newMtPerYr, 3)} Mt/yr</b> of new plant · ${F.count(cm.robotYears)} robot-years to build</div>`
        + `<div class="cap__when">ready <b data-bind="cap-${r.id}" data-v="${cm.readyYear}">${F.year(cm.readyYear)}</b> <span>(${F.sig(cm.leadYears, 2)} yr to build once crews are free)</span></div></div>`;
    } else {
      third = `<div class="fx"><div class="fx__bar"${tip(`${r.label}: US output must run at ${F.factor(r.factor.central)} today's (${F.factor(r.factor.low)} to ${F.factor(r.factor.high)}) for ${st.years} years`)}><i class="fx__now" style="width:${r1(1 / maxF * 100)}%"></i><i class="fx__need" style="width:${r1(Math.max(0, net - 1) / maxF * 100)}%"></i>${scrapPart > 0.005 ? `<i class="fx__scrap" style="width:${r1(scrapPart / maxF * 100)}%"></i>` : ''}</div>`
        + `<div class="fx__num"><b data-bind="${r.id}-factor" data-v="${r.factor.central}">${F.factor(r.factor.central)}</b>${isAll(d) ? ` <span>(${F.factor(r.factor.low).replace('×', '')}–${F.factor(r.factor.high).replace('×', '')})</span>` : ''}${scrapPart > 0.005 ? ` <span class="fx__net">${F.factor(net)} after scrap</span>` : ''}</div></div>`;
    }
    return `<div class="mrow${r.binding ? ' mrow--bind' : ''}" role="listitem">`
      + `<div class="mrow__name"><b>${esc(r.label)}</b>${r.binding ? '<span class="tag">binding</span>' : ''}<span class="mrow__mass">${m.v} ${m.u}</span></div>`
      + `<div class="yo"><div class="yo__bar"${tip(`${r.label}: ${yu.text} of US output (${F.duration(r.yearsUS.low, 2).text} to ${F.duration(r.yearsUS.high, 2).text})${yw ? `; ${yw.text} of world output` : ''}`)}><i class="yo__us" style="width:${r1(r.yearsUS.central / maxY * 100)}%"></i><i class="yo__rng" style="left:${r1(lo)}%;width:${r1(hi - lo)}%"></i>${r.yearsWorld ? `<i class="yo__world" style="width:${r1(Math.max(0.6, r.yearsWorld.central / maxY * 100))}%"></i>` : ''}</div>`
      + `<div class="yo__num"><b data-bind="${r.id}-years" data-v="${r.yearsUS.central}">${yu.v}</b> ${yu.u} US${yw ? ` · <span>${yw.text} world</span>` : ' · <span>no world figure</span>'}</div></div>`
      + third + '</div>';
  };
  const elecRow = `<div class="mrow mrow--elec" role="listitem"><div class="mrow__name"><b>Electricity</b><span class="mrow__mass">${F.energy(elec.kWhPerYr.central).text} a year</span></div>`
    + `<div class="yo"><div class="yo__num">a flow, not a stock: every year, for good</div></div>`
    + `<div class="fx"><div class="fx__bar"><i class="fx__now" style="width:${r1(1 / maxF * 100)}%"></i><i class="fx__need" style="width:${r1(elec.shareOfUS.central / maxF * 100)}%"></i></div><div class="fx__num"><b>${F.factor(1 + elec.shareOfUS.central)}</b> <span>today's US generation (+${F.pct(elec.shareOfUS.central)})</span></div></div></div>`;

  let verdict = '';
  if (capT) {
    const f = d.replication.focus;
    verdict = `<p class="verdict"><b>${capT.limitedBy === 'materials' ? 'Materials are the limit.' : capT.limitedBy === 'fleet' ? 'The robot fleet is the limit, not the plants.' : 'Not reached within the model.'}</b> `
      + `Under “${esc(f.label)}”, the fleet for a ${T}-year build is ready in ${F.year(capT.fleetYear)}; the last plant (${esc(capT.slowest || '–')}) in ${F.year(capT.readyYear)}. `
      + `${F.pct(cap.materialsShare)} of the fleet builds plants; each takes its real build time × ${F.sig(cap.leadCompression, 2)}. Exploration, permits and finance are assumed away: that is a premise, not a finding.${T !== st.years ? ` Shown for the ${T}-year build, the nearest the model reports.` : ''}</p>`;
  } else if (st.robotsBuild) verdict = '<p class="verdict">The capacity model is not available in this build of the data module.</p>';

  const WR = d.production.wholeRows;
  const binds = ['cement', 'copper', 'steel', 'gypsum'].map((id) => { const r = WR.find((x) => x.id === id); return r ? `<li class="bindcard"><b>${esc(r.label)}</b><p>${BIND_TEXT[id](r, d)}</p></li>` : ''; }).join('');

  const Y = d.production.yardsticks;
  const ys = (title, items) => { const mx = Math.max(...items.map((i) => i[1])); return `<div class="ystick"><h4>${title}</h4>${items.map(([l, v], i) => `<div class="ystick__row${i === 0 ? ' is-build' : ''}"><span>${l}</span><div class="ystick__bar"><i style="width:${r1(Math.max(0.8, v / mx * 100))}%"></i></div><b>${F.sig(v, 3)} Gt</b></div>`).join('')}</div>`; };
  const yard = `<div class="ysticks">${ys('Cement', [['This build', Y.cementGt], ['China, 2011 to 2013', Y.chinaCement3yrGt], ['US, whole 20th century', Y.usCement20thCenturyGt]])}`
    + ys('Concrete', [['This build', Y.concreteGt], ['Every US building standing in 2020', Y.usBuildingStockConcreteGt]])
    + ys('Steel', [['This build', Y.steelGt], ['Every US building standing in 2020', Y.usBuildingStockSteelGt]]) + '</div>';

  const trows = d.production.rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${F.massRange(r.kg).text}</td><td>${r.yearsUS ? F.duration(r.yearsUS.central).text : 'US output withheld'}</td><td>${r.yearsWorld ? F.duration(r.yearsWorld.central).text : '–'}</td><td>${r.factor ? F.factor(r.factor.central) : '–'}</td><td>${r.factorNet ? F.factor(r.factorNet.central) : '–'}</td><td>${r.shareOfWorldOutput !== null ? F.pct(r.shareOfWorldOutput) : '–'}</td><td class="src">${esc(r.note || '')}</td></tr>`).join('');

  return `<h2 class="sec__title" id="t-make">${head}${knowBtn('cementFactor')}</h2>`
    + `<div class="mhead" aria-hidden="true"><span></span><span>How long today's output would take to make it</span><span>${capT ? 'How fast robots could build the plants' : `Output needed for a ${st.years}-year build, against today`}</span></div>`
    + `<div class="mrows" role="list" aria-label="Materials against today's production">${sorted.map(line).join('')}${elecRow}</div>`
    + `<p class="keyline"><span><i class="k k-us"></i>years of US output, with low–high range</span><span><i class="k k-world"></i>years of world output</span><span><i class="k k-now"></i>today's output (×1)</span><span><i class="k k-need"></i>extra needed</span><span><i class="k k-scrap"></i>met by scrap</span></p>`
    + verdict
    + `<h3 class="sub">What binds, for the whole build</h3><ul class="binds">${binds}</ul>`
    + `<h3 class="sub">Yardsticks, the whole build</h3>${yard}`
    + `<details data-key="make-table"><summary>The table behind the bars</summary><div class="tablewrap"><table><thead><tr><th>Material</th><th>Needed, central (low–high)</th><th>Of US output</th><th>Of world output</th><th>US factor, ${st.years} yr</th><th>After scrap</th><th>Share of world output per year</th><th>Production data</th></tr></thead><tbody>${trows}</tbody></table></div></details>`;
}
/** Effect lines under the levers of section 2. */
export function leverTexts(d) {
  const L = d.production.levers, gt = (kg) => F.mass(kg).text, ar = ' → ';
  return {
    timber: `At ${F.pct(L.timber.share)}: cement ${gt(L.timber.cement[0].kg)}${ar}${gt(L.timber.cement[1].kg)}, but wood ${gt(L.timber.timber[0].kg)}${ar}${gt(L.timber.timber[1].kg)} (${F.factor(L.timber.timber[1].factor)} US lumber output). The limit moves to forests.`,
    alWire: `Copper ${gt(L.alWire.copper[0].kg)}${ar}${gt(L.alWire.copper[1].kg)}; aluminum ${gt(L.alWire.aluminum[0].kg)}${ar}${gt(L.alWire.aluminum[1].kg)}.`,
    lowClinker: `Kiln-made cement ${gt(L.lowClinker.cement[0].kg)}${ar}${gt(L.lowClinker.cement[1].kg)} (clinker ratio ${SUBSTITUTIONS.lowClinker.from}${ar}${SUBSTITUTIONS.lowClinker.to}).`,
    scrap: `Scrap covers ${F.pct(L.scrap.shares.steel)} of steel, ${F.pct(L.scrap.shares.aluminum)} of aluminum, ${F.pct(L.scrap.shares.copper)} of copper: steel ${F.factor(L.scrap.steel.factor)}${ar}${F.factor(L.scrap.steel.factorNet)}.`,
    robotsBuild: 'Swaps “times today\'s output” for “how soon robot crews could build the cement lines, steel mills and copper mines”.',
  };
}

// =============================================================== 3. power
const USE_LABEL = { heatingCooling: 'Heating and cooling', lightingFans: 'Lights, fans, lifts', household: 'Appliances and plugs', transport: 'Transit and vehicles', cityServices: 'Water and city services' };
export function viewPower(d) {
  const p = d.power, st = d.state, e = F.energyRange(p.kWhPerYr), total = p.kWhPerYr.central;
  const usKWh = p.usTWh * M.UNITS.kWhPerTWh, showUS = p.shareOfUS.central >= 0.01;
  const scaleMax = showUS ? Math.max(usKWh, total) : total;
  const seg = p.byUse.map((u, i) => `<i class="seg-${i + 1}" style="width:${r1(u.kWhPerYr / scaleMax * 100)}%"${tip(`${USE_LABEL[u.id]}: ${F.energy(u.kWhPerYr).text} a year (${F.pct(u.kWhPerYr / total)})`)}></i>`).join('');
  const legend = p.byUse.map((u, i) => `<li><i class="sw seg-${i + 1}"></i><span>${USE_LABEL[u.id]}</span><b>${F.energy(u.kWhPerYr).text}</b><em>${F.pct(u.kWhPerYr / total)}</em></li>`).join('');
  const maxGW = Math.max(...Object.values(p.mixes).flatMap((m) => Object.values(m.GW)));
  const maxSt = Math.max(...Object.values(p.mixes).map((m) => m.storageGWh));
  const pw = (gw) => F.power(gw * 1e6).text, stor = (gwh) => F.energy(gwh * 1e6).text;
  const cards = Object.entries(p.mixes).map(([id, m]) => `<button type="button" class="mixcard" role="radio" aria-checked="${id === st.mix}" data-mix="${id}" data-fkey="mix-${id}">`
    + `<span class="mixcard__t">${esc(m.label)}</span>`
    + ['solar', 'wind', 'nuclear'].map((k) => `<span class="mixbar"><span>${k[0].toUpperCase() + k.slice(1)} <em>${F.pct(m.shares[k])}</em></span><span class="mixbar__b"><i class="g-${k}" style="width:${r1(m.GW[k] / maxGW * 100)}%"></i></span><b>${pw(m.GW[k])}</b></span>`).join('')
    + `<span class="mixbar mixbar--st"><span>Batteries <em>${m.storageHours} h</em></span><span class="mixbar__b"><i class="g-st" style="width:${r1(m.storageGWh / maxSt * 100)}%"></i></span><b>${stor(m.storageGWh)}</b></span>`
    + `<span class="mixcard__f">${F.mass(m.copperKg).text} of copper in plants and batteries</span></button>`).join('');
  const ey = p.embodiedYears;
  const emb = ey.central >= 0.05
    ? `${blocks(ey.central, { cls: 'blocks--energy' })}<p class="pict__cap"><b data-bind="embodied-years" data-v="${ey.central}">${F.sig(ey.central, 2)}</b> years of all US primary energy (${F.sig(ey.low, 2)}–${F.sig(ey.high, 2)}) to make the materials, before anyone moves in. One block is one year, ${F.sig(p.usQuads, 3)} quads. Spread over ${st.years} years it is ${F.pct(p.embodiedSharePerYear)} of US energy use each year.${knowBtn('embodied')}</p>`
    : `<p class="pict__cap"><b data-bind="embodied-years" data-v="${ey.central}">${F.duration(ey.central, 2).text}</b> of all US primary energy use goes into making the materials (${F.sig(p.embodiedQuads.central * M.UNITS.kWhPerQuad / d.households / 1e3, 3)} MWh per household).${knowBtn('embodied')}</p>`;
  return `<h2 class="sec__title" id="t-power">${isAll(d) ? `Running it takes <em>${F.pct(p.shareOfUS.central)}</em> of everything the US generates today` : `${scaleOf(d).label}: <em>${e.v} ${e.u}</em> of electricity a year`}</h2>`
    + `<div class="bigs">${big({ label: 'Electricity, every year', v: e.v, u: e.u, range: e.range ? e.range + ' low to high' : '', bind: 'elec', raw: total, know: 'electricity' })}`
    + big({ label: 'Of today\'s US generation', v: p.shareOfUS.central >= 0.001 ? F.pct(p.shareOfUS.central) : F.duration(p.shareOfUS.central, 2).v, u: p.shareOfUS.central >= 0.001 ? '' : F.duration(p.shareOfUS.central, 2).u + ' of it', bind: 'elec-share', raw: p.shareOfUS.central, sub: `US net generation: ${F.int(p.usTWh)} TWh a year` })
    + big({ label: 'CO₂ to make the materials', v: F.mass(p.embodiedKgCO2.central).v, u: F.mass(p.embodiedKgCO2.central).u, range: F.massRange(p.embodiedKgCO2).range, bind: 'co2', raw: p.embodiedKgCO2.central, know: 'embodied' }) + '</div>'
    + `<div class="stack"><div class="stack__row"><span class="stack__lab">This city, running</span><div class="stack__bar">${seg}</div></div>`
    + (showUS ? `<div class="stack__row"><span class="stack__lab">All US generation today</span><div class="stack__bar"><i class="seg-us" style="width:${r1(usKWh / scaleMax * 100)}%"${tip(`US net generation: ${F.int(p.usTWh)} TWh a year`)}></i></div></div>` : '')
    + `<ul class="stack__legend">${legend}</ul></div>`
    + `<h3 class="sub">Pick how to generate it${knowBtn('mixes')}</h3><div class="mixcards" role="radiogroup" aria-label="Energy mix">${cards}</div>`
    + `<h3 class="sub">Energy to make it</h3><div class="pict">${emb}</div>`;
}

// =============================================================== 4. the work
export function viewWork(d) {
  const w = d.work, st = d.state, h = F.hoursRange(w.totalHours), yw = w.yearsOfAllUsWork;
  const all = isAll(d);
  const workers = [['Builders needed for ' + st.years + ' years', w.workersForDuration, 'is-build'], ['US construction workers today', w.usConstructionEmployment, ''], ['Everyone at work in the US today', w.usPersonsAtWork, '']];
  const mx = Math.max(...workers.map((x) => x[1]));
  const cur = st.h;
  const opts = [{ id: 'model', label: 'Model default', sub: 'the research module\'s central value', value: R.PARAMS.onsiteHoursPerM2.central, sel: cur === null }, ...HOUR_REFS.slice().sort((a, b) => a.value - b.value).map((r) => ({ ...r, sel: cur !== null && Math.abs(cur - r.value) < 1e-9 }))];
  const mxh = Math.max(...opts.map((o) => o.value));
  const refs = opts.map((o) => `<button type="button" class="ref" role="radio" aria-checked="${o.sel}" data-href="${o.id}" data-hval="${o.id === 'model' ? '' : o.value}" data-fkey="href-${o.id}"><span class="ref__l"><b>${esc(o.label)}</b><em>${esc(o.sub)}</em></span><span class="ref__bar"><i style="width:${r1(o.value / mxh * 100)}%"></i></span><span class="ref__v">${F.sig(o.value, 3)} h/m²</span></button>`).join('');
  const custom = cur !== null && !opts.some((o) => o.sel) ? `<p class="note">Now set by the slider in section 6: ${F.sig(cur, 3)} h/m².</p>` : '';
  return `<h2 class="sec__title" id="t-work">${all ? `<em>${F.sig(yw.central, 3)} years</em> of all the paid work done in the United States` : `${scaleOf(d).label}: <em>${h.v} ${h.u}</em> of work`}</h2>`
    + `<div class="bigs">${big({ label: 'Work to build it, site and supply chain', v: h.v, u: h.u, range: h.range ? h.range + ' best to worst case' : '', bind: 'hours', raw: w.totalHours.central, know: 'hours' })}`
    + big({ label: 'As a share of US paid work', v: yw.central >= 0.01 ? F.sig(yw.central, 3) : F.duration(yw.central, 2).v, u: yw.central >= 0.01 ? 'years of it' : F.duration(yw.central, 2).u + ' of it', bind: 'years-work', raw: yw.central, know: 'yearsWork' })
    + big({ label: 'Per home', v: F.sig(w.hoursPerHousehold, 3), u: 'hours', sub: `at ${F.sig(w.hoursPerM2, 3)} site hours per m² (${F.sig(w.hoursPerM2 * F.M2_PER_SQFT, 2)} per sq ft)`, bind: 'hours-hh', raw: w.hoursPerHousehold }) + '</div>'
    + (yw.central >= 0.05 ? `<div class="pict">${blocks(yw.central, { cls: 'blocks--work' })}<p class="pict__cap">One block is every paid hour worked in the US in a year (${F.count(w.usPersonsAtWork)} people at work).</p></div>` : '')
    + `<h3 class="sub">If people did it</h3><div class="hbars">${workers.map(([l, v, c]) => `<div class="hbar ${c}"><span>${l}</span><div class="hbar__b"><i style="width:${r1(Math.max(0.5, v / mx * 100))}%"></i></div><b>${F.count(v)}</b></div>`).join('')}</div>`
    + `<h3 class="sub">How much work is a square metre? Pick a reference${knowBtn('hoursRef')}</h3><div class="refs" role="radiogroup" aria-label="Site hours per square metre">${refs}</div>${custom}`;
}

// =============================================================== 5. the robots
export function viewRobots(d, w) {
  const r = d.robots, st = d.state, L = r.lifecycle, p = r.params, all = isAll(d);
  const fl = r.fleet;
  // fleet against build duration
  const W = Math.max(280, Math.min(w, 620)), H = 250, m = { l: 52, r: 16, t: 16, b: 34 };
  const xs = (y) => m.l + (y - YEARS.min) / (YEARS.max - YEARS.min) * (W - m.l - m.r);
  const ymax = r.curve[0].fleet * 1.08, ys = (v) => H - m.b - v / ymax * (H - m.t - m.b);
  const path = r.curve.map((c, i) => `${i ? 'L' : 'M'}${r1(xs(c.years))},${r1(ys(c.fleet))}`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * r.curve[0].fleet);
  const steady = r.steadyState.central, selX = xs(st.years), selY = ys(fl.central);
  const labLeft = st.years > 34;
  const chart = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Robots needed against build duration: ${F.count(r.curve[0].fleet)} for ${YEARS.min} years, ${F.count(r.curve[r.curve.length - 1].fleet)} for ${YEARS.max} years; ${F.count(steady)} to keep the city running afterwards">`
    + ticks.map((t) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${r1(ys(t))}" y2="${r1(ys(t))}"/><text class="tick" x="${m.l - 6}" y="${r1(ys(t) + 4)}" text-anchor="end">${F.countShort(t, 2)}</text>`).join('')
    + [10, 20, 30, 40, 50].map((y) => `<text class="tick" x="${r1(xs(y))}" y="${H - m.b + 16}" text-anchor="middle">${y}</text>`).join('')
    + `<text class="axis" x="${r1((m.l + W - m.r) / 2)}" y="${H - 3}" text-anchor="middle">years allowed for the build</text>`
    + `<line class="steady" x1="${m.l}" x2="${W - m.r}" y1="${r1(ys(steady))}" y2="${r1(ys(steady))}"/><text class="dlabel dlabel--steady" x="${W - m.r - 4}" y="${r1(ys(steady) - 6)}" text-anchor="end">upkeep fleet afterwards: ${F.count(steady)}</text>`
    + `<path class="line line--build" d="${path}"/>`
    + `<line class="drop" x1="${r1(selX)}" x2="${r1(selX)}" y1="${r1(selY)}" y2="${H - m.b}"/><circle class="dot" cx="${r1(selX)}" cy="${r1(selY)}" r="6"/>`
    + `<text class="dlabel dlabel--sel" x="${r1(selX + (labLeft ? -10 : 10))}" y="${r1(Math.max(m.t + 12, selY - 10))}" text-anchor="${labLeft ? 'end' : 'start'}">${F.count(fl.central)} robots for ${st.years} years</text></svg>`;

  // one robot's day and life
  const work = p.workHoursPerDay, R0 = 74, C0 = 2 * Math.PI * R0, wf = work / 24;
  const wheel = `<svg class="wheel" viewBox="-100 -100 200 200" width="200" height="200" role="img" aria-label="One robot's day: ${F.sig(work, 2)} hours working, ${F.sig(24 - work, 2)} hours charging or idle">`
    + `<circle class="wheel__idle" r="${R0}" fill="none" stroke-width="20"/><circle class="wheel__work" r="${R0}" fill="none" stroke-width="20" stroke-dasharray="${r1(wf * C0 - 3)} ${r1(C0)}" transform="rotate(-90)"/>`
    + Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * Math.PI - Math.PI / 2; return `<line class="wheel__tick" x1="${r1(Math.cos(a) * 88)}" y1="${r1(Math.sin(a) * 88)}" x2="${r1(Math.cos(a) * (i % 6 === 0 ? 96 : 92))}" y2="${r1(Math.sin(a) * (i % 6 === 0 ? 96 : 92))}"/>`; }).join('')
    + `<text class="wheel__big" y="-2" text-anchor="middle">${F.sig(work, 2)} h</text><text class="wheel__small" y="16" text-anchor="middle">working per day</text><text class="wheel__small" y="31" text-anchor="middle">${F.sig(24 - work, 2)} h charging, idle</text></svg>`;
  const chip = (l, v, s = '') => `<li><span>${l}</span><b>${v}</b>${s ? `<em>${s}</em>` : ''}</li>`;
  const kg = L.kgPerRobot, matNames = { aluminum: 'Aluminum', copper: 'Copper', batteryMetals: 'Battery metals', rareEarth: 'Rare earths', other: 'Steel, plastics, other' };
  const matBar = Object.entries(kg).map(([k, v], i) => `<i class="seg-${i + 1}" style="width:${r1(v / p.robotMassKg * 100)}%"${tip(`${matNames[k]}: ${F.sig(v, 2)} kg per robot`)}></i>`).join('');
  const matLegend = Object.entries(kg).map(([k, v], i) => `<li><i class="sw seg-${i + 1}"></i><span>${matNames[k]}</span><b>${F.sig(v, 2)} kg</b></li>`).join('');
  const life = `<div class="life"><div class="life__wheel">${wheel}</div><ul class="chips">`
    + chip('Does the work of', `${F.sig(r.humanWorkerEquivalents, 2)} people`, `${F.sig(p.productivity, 2)}× a person per hour, ${F.pct(p.availability)} of days in service`)
    + chip('Electricity', `${F.sig(L.kWhPerRobotYear, 3)} kWh a year`, `${F.sig(L.kWhPerRobotDay, 2)} kWh a day at ${F.sig(p.workPowerKW, 2)} kW working`)
    + chip('Battery packs', `${F.sig(r.batterySwaps, 2)} over its life`, `a ${F.sig(p.batteryKWh, 2)} kWh pack lasts ${F.sig(L.batteryLifeYears, 2)} years (${F.int(L.cyclesPerYear)} cycles a year)`)
    + chip('Repairs', `${F.sig(r.repairHoursPerRobotYear, 3)} robot-hours a year`, `${F.pct(p.repairShare)} of working hours spent fixing robots`)
    + chip('Service life', `${F.sig(p.serviceLifeYears, 2)} years`, 'then replaced and recycled')
    + `</ul><div class="life__mat"><div class="stack__bar stack__bar--thin">${matBar}</div><ul class="stack__legend stack__legend--row">${matLegend}</ul><p class="note">${F.sig(p.robotMassKg, 2)} kg per robot (${F.lb(p.robotMassKg)}).</p></div></div>`;

  const sv = L.stockVsToday;
  const tile = (label, v, sub, share, cap = 1) => `<div class="tile"><span class="tile__l">${label}</span><b class="tile__v">${v}</b>${share !== null ? meter(share, { label: sub, cap }) : ''}<span class="tile__s">${sub}</span></div>`;
  const fleetTiles = `<div class="tiles">`
    + tile('Electricity', `<span data-bind="fleet-twh" data-v="${L.fleetTWh}">${F.energy(L.fleetTWh * 1e9).text}</span> a year`, `${F.pct(L.shareOfUsGeneration)} of US generation (${F.power(L.averageGW * 1e6).text} average)`, L.shareOfUsGeneration)
    + tile('Replacements', `${F.count(L.replacementsPerYear)} robots a year`, `${F.count(L.repairRobots)} robots' worth of time spent on repairs`, null)
    + tile('Rare earths in the fleet', F.mass(L.stockT.rareEarth * 1e3).text, `${F.pct(sv.rareEarthVsWorldYear)} of a year of world output; replacements take ${F.pct(r.perYearVsWorld.rareEarth)} a year`, sv.rareEarthVsWorldYear)
    + tile('Battery packs', `${F.energy(L.batteryGWhPerYear * 1e6).text} a year`, `${F.pct(L.batteryShareOfWorldDemand)} of world battery demand`, L.batteryShareOfWorldDemand)
    + tile('Aluminum in the fleet', F.mass(L.stockT.aluminum * 1e3).text, `${F.pct(sv.aluminumVsUsYear)} of a year of US use`, sv.aluminumVsUsYear)
    + tile('Copper in the fleet', F.mass(L.stockT.copper * 1e3).text, `${F.pct(sv.copperVsUsYear)} of a year of US use`, sv.copperVsUsYear)
    + '</div>';
  return `<h2 class="sec__title" id="t-robots">${all ? `<em>${F.count(fl.central)}</em> robots to build it in ${st.years} years` : `${scaleOf(d).label}: <em>${F.count(fl.central)}</em> robots working for ${st.years} years`}</h2>`
    + `<div class="bigs">${big({ label: `Robots for a ${st.years}-year build`, v: F.count(fl.central), u: 'robots', range: `(${F.countShort(fl.low)}–${F.countShort(fl.high)}) best to worst case`, bind: 'fleet', raw: fl.central, know: 'fleet' })}`
    + big({ label: 'Per household, while building', v: F.sig(r.perHousehold, 2), u: 'robots', bind: 'robots-per-hh', raw: r.perHousehold, sub: `then ${F.sig(r.steadyPerHousehold, 2)} per household to clean, mend and serve`, know: 'perHousehold' })
    + big({ label: 'One robot-year', v: F.sig(r.humanWorkerEquivalents, 2), u: 'construction worker-years', sub: `${F.int(r.robotHoursPerYear)} robot-hours a year`, bind: 'worker-eq', raw: r.humanWorkerEquivalents }) + '</div>'
    + `<div class="two"><div><h3 class="sub">Shorter build, bigger fleet</h3>${chart}</div><div><h3 class="sub">One robot's day and life${knowBtn('lifecycle')}</h3>${life}</div></div>`
    + `<h3 class="sub">The fleet for a ${st.years}-year build, each year</h3>${fleetTiles}`;
}

// =============================================================== 7. how sure is this
export function viewSure(d, know) {
  const srcLi = (s) => `<li id="src-${esc(s.mod)}-${esc(s.id)}"><a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a> <span class="src">[${esc(s.id)}] opened ${esc(s.accessed)}</span></li>`;
  const ms = M.SOURCES.map((s) => srcLi({ ...s, mod: 'm' })).join(''), rs = R.SOURCES.map((s) => srcLi({ ...s, mod: 'r' })).join('');
  const get = (path) => path.split('.').reduce((o, k) => o[k], M.INTENSITIES);
  const assumedM = M.ASSUMED.map((path) => { const x = get(path); return `<tr><th scope="row">${esc(path)}</th><td>${F.sig(x.central, 3)} (${F.sig(x.low, 3)}–${F.sig(x.high, 3)}) ${esc(x.unit)}</td><td>${esc(x.note)}</td></tr>`; }).join('');
  const assumedR = Object.entries(R.PARAMS).filter(([, x]) => x.kind !== 'fact').map(([k, x]) => `<tr><th scope="row">${esc(k)}</th><td>${F.countShort(x.central, 3)} (${F.countShort(x.low, 3)}–${F.countShort(x.high, 3)}) ${esc(x.unit)}</td><td><span class="kind kind--${esc(x.kind)}">${esc(x.kind)}</span> ${esc(x.note)}</td></tr>`).join('');
  const P = R.PARAMS, fl = d.robots.fleet;
  const weak = [
    `<b>Robot productivity.</b> ${esc(P.productivity.note)} The fleet runs from ${F.countShort(fl.low)} to ${F.countShort(fl.high)} between the best and worst cases.`,
    `<b>Hours per m².</b> ${esc(P.onsiteHoursPerM2.note)} The US surveys are half a century old.`,
    `<b>Hours to build a factory and its suppliers.</b> ${esc(P.factoryHumanHours.note)} ${esc(P.upstreamCapacityMultiple ? P.upstreamCapacityMultiple.note : '')}`,
    `<b>Lead times waived.</b> ${esc(P.leadCompression ? P.leadCompression.note : 'Exploration, permitting and financing are not modelled.')}`,
    `<b>Service life and repairs.</b> ${esc(P.serviceLifeYears.note)} ${esc(P.repairShare.note)}`,
    '<b>Low and high bills are outer bounds.</b> They take every intensity at its low or high end at once.',
    `<b>The city around the homes.</b> Streets, pipes, metro, grid and non-residential floors rest on ${M.ASSUMED.length} assumed entries (listed below).`,
    '<b>Aluminum, ceramics and glass.</b> Aluminum\'s high value is a 95th percentile from a small global sample; ceramics rests on nine buildings; glass output figures are rough proxies.',
    '<b>Substitutions on this page.</b> The aluminum-wiring and low-clinker switches are simple rules from the research write-up, not separate models.',
  ].map((x) => `<li>${x}</li>`).join('');
  const not = [
    'Skilled supervision, design, permits, land assembly and finance.',
    'Labour and materials to build the energy system, and the factories and data centres behind the robots.',
    'Chips: no tonnage or wafer figure was found.',
    'Demolition of today\'s buildings, and where the scrap and rubble go.',
    'Industry and workplaces in the operating electricity figure.',
    'Whether a humanoid can do structural, wet-trade or heavy lifting work at all: no public demonstration exists.',
    'Carbon stored in timber, and any decarbonised steel or cement.',
    'Trade: the expansion factors assume the US makes everything itself, with today\'s demand unchanged.',
  ].map((x) => `<li>${x}</li>`).join('');
  const entries = know.map((k) => `<article class="kentry" id="know-${k.id}" tabindex="-1"><h4>${esc(k.title)}: <span>${k.value}</span></h4><p>${k.formula}</p>${k.weak ? `<p class="note">${k.weak}</p>` : ''}<p class="kentry__src">${k.links}</p></article>`).join('');
  return `<h2 class="sec__title" id="t-sure">Arithmetic on stated inputs, not a forecast</h2>`
    + `<p class="sec__lede">Every figure on this page is computed in your browser from two research files. Sources were opened on ${esc(M.ACCESSED)}. Company statements about the future are quoted, not endorsed.</p>`
    + `<details data-key="sure-weak" open><summary>The weakest assumptions</summary><ul class="plain">${weak}</ul></details>`
    + `<details data-key="sure-not"><summary>What is not modelled</summary><ul class="plain">${not}</ul></details>`
    + `<details data-key="sure-know"><summary>How each big number is made (${know.length})</summary><div class="kentries">${entries}</div></details>`
    + `<details data-key="sure-assumed-m"><summary>Assumed values: materials (${M.ASSUMED.length})</summary><div class="tablewrap"><table><thead><tr><th>Entry</th><th>Central (low–high)</th><th>Note</th></tr></thead><tbody>${assumedM}</tbody></table></div></details>`
    + `<details data-key="sure-assumed-r"><summary>Assumed and projected values: work and robots</summary><div class="tablewrap"><table><thead><tr><th>Parameter</th><th>Central (low–high)</th><th>Kind and note</th></tr></thead><tbody>${assumedR}</tbody></table></div></details>`
    + `<details data-key="sure-src-m"><summary>Sources: materials and energy (${M.SOURCES.length})</summary><ol class="srcs">${ms}</ol></details>`
    + `<details data-key="sure-src-r"><summary>Sources: work, robots and factories (${R.SOURCES.length})</summary><ol class="srcs">${rs}</ol></details>`
    + `<p class="note">Method and tables: <a href="docs/research/materials.md">docs/research/materials.md</a> and <a href="docs/research/robots.md">docs/research/robots.md</a>. Data: <a href="src/data/materials.js">src/data/materials.js</a>, <a href="src/data/robots.js">src/data/robots.js</a>.</p>`;
}
