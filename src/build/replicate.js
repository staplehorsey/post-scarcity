// Section 6 of "The Build": robots building robot factories.  Data-driven from robots.js SCENARIOS
// (whatever scenarios exist are drawn; the module's DEFAULT_SCENARIO is the headline), with the
// Tesla statements verbatim, the Giga Shanghai benchmark, and the "fleet or materials" views.
import { R } from './model.js';
import * as F from './format.js';
import { big, knowBtn } from './views.js';

const esc = F.esc;
const r1 = (x) => Math.round(x * 10) / 10;
export const DASH = ['', '7 4', '2 3.5', '11 3 2 3', '1 5', '5 2 1 2'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateFrac = (s) => { const [y, m = 7, dd = 15] = String(s).split('-').map(Number); return y + (m - 1) / 12 + (dd - 1) / 365; };
const dateText = (s) => { const [y, m, dd] = String(s).split('-').map(Number); return `${dd ? dd + ' ' : ''}${m ? MONTH[m - 1] + ' ' : ''}${y}`; };
/** Push sorted positions apart so neighbours are at least `sep` px from each other. */
function spread(xs, sep, lo, hi) {
  const o = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let j = 1; j < o.length; j++) {
      const gap = o[j].x - o[j - 1].x;
      if (gap < sep) { const push = (sep - gap) / 2; o[j - 1].x -= push; o[j].x += push; moved = true; }
    }
    if (o.length) { if (o[0].x < lo) o[0].x = lo; if (o[o.length - 1].x > hi) o[o.length - 1].x = hi; }
    if (!moved) break;
  }
  const out = []; for (const p of o) out[p.i] = p.x; return out;
}

// Others' figures, placed at the year each one points to (the year is part of the fact itself).
const CONTEXT = [
  { fact: 'humanoidsInstalled2025', year: 2025, who: 'Counterpoint', what: 'humanoids installed worldwide in 2025' },
  { fact: 'figureBuilt', year: 2026.55, who: 'Figure', what: 'Figure 03 robots built by July 2026' },
  { fact: 'gsShipments2030', year: 2030, who: 'Goldman Sachs', what: 'shipments a year in 2030' },
  { fact: 'gsShipments2035', year: 2035, who: 'Goldman Sachs', what: 'shipments a year in 2035' },
  { fact: 'muskRobots2040', year: 2040, who: 'Musk', what: 'robots by 2040' },
  { fact: 'cruHumanoids2050', year: 2050, who: 'CRU', what: 'humanoids built by 2050' },
  { fact: 'msHumanoids2050', year: 2050, who: 'Morgan Stanley', what: 'humanoids in use by 2050' },
].filter((c) => R.FACTS[c.fact]).map((c, i) => ({ ...c, ...R.FACTS[c.fact], letter: 'abcdefgh'[i] }));

export function teslaStatements() { return R.TESLA_TIMELINE.map((t, i) => ({ ...t, i, x: dateFrac(t.date), source: R.SOURCES.find((s) => s.id === t.src) })); }

function teslaStrip(w, sel) {
  const T = teslaStatements(), x0 = Math.floor(Math.min(...T.map((t) => t.x))), x1 = Math.ceil(Math.max(...T.map((t) => t.x)) + 0.2);
  const pad = 18, W = Math.max(260, w), px = (x) => pad + (x - x0) / (x1 - x0) * (W - 2 * pad);
  const lane = (kind) => { const items = T.filter((t) => t.kind === kind); const xs = spread(items.map((t) => px(t.x)), 30, pad, W - pad); return items.map((t, j) => ({ ...t, bx: xs[j], tx: px(t.x) })); };
  const btn = (t, top) => `<span class="tl__stem tl__stem--${top ? 'top' : 'bot'}" style="left:${r1(t.tx)}px"></span>`
    + `<button type="button" class="tl__pin tl__pin--${t.kind}${t.i === sel ? ' is-on' : ''}" style="left:${r1(t.bx)}px" data-tesla="${t.i}" data-fkey="tesla-${t.i}" aria-pressed="${t.i === sel}" aria-label="${dateText(t.date)}, ${t.kind === 'fact' ? 'delivered or happened' : 'company projection'}">${t.kind === 'fact' ? '●' : '◇'}</button>`;
  const years = []; for (let y = x0; y <= x1; y++) years.push(`<span class="tl__yr" style="left:${r1(px(y))}px">${y}</span>`);
  const s = T[sel] || T[T.length - 1];
  return `<div class="tl" style="--w:${W}px"><p class="tl__lab">◇ company projection</p><div class="tl__lane tl__lane--top">${lane('projection').map((t) => btn(t, true)).join('')}</div>`
    + `<div class="tl__axis">${years.join('')}</div>`
    + `<div class="tl__lane tl__lane--bot">${lane('fact').map((t) => btn(t, false)).join('')}</div><p class="tl__lab">● delivered, or said about the present</p></div>`
    + `<blockquote class="quote quote--${s.kind}" aria-live="polite"><p class="quote__meta"><b>${dateText(s.date)}</b> <span class="kind kind--${s.kind}">${s.kind === 'fact' ? 'delivered' : 'company projection'}</span>`
    + `<span class="quote__nav"><button type="button" class="mini" data-tesla="${Math.max(0, s.i - 1)}" data-fkey="tesla-prev" aria-label="Earlier statement"${s.i === 0 ? ' disabled' : ''}>←</button><button type="button" class="mini" data-tesla="${Math.min(T.length - 1, s.i + 1)}" data-fkey="tesla-next" aria-label="Later statement"${s.i === T.length - 1 ? ' disabled' : ''}>→</button></span></p>`
    + `<p class="quote__text" data-bind="tesla-text">${esc(s.text)}</p>${s.source ? `<p class="quote__src"><a href="${esc(s.source.url)}" rel="noopener">${esc(s.source.title)}</a></p>` : ''}</blockquote>`;
}

function benchStrip() {
  const f = R.FACTS;
  if (!f.shanghaiDaysToFirstDeliveries) return '';
  const dpm = 365.25 / 12, tx = { trial: f.gigaTexasMonthsToTrialProduction.value * dpm, deliv: f.gigaTexasMonthsToDeliveries.value * dpm };
  const sh = { accept: f.shanghaiDaysToAcceptance.value, trial: f.shanghaiDaysToTrialProduction.value, first: f.shanghaiDaysToFirstDeliveries.value };
  const max = tx.deliv * 1.04, pc = (x) => r1(x / max * 100);
  const mark = (x, l) => `<i class="bench__tick" style="left:${pc(x)}%" data-tip="${esc(l)}" tabindex="0"></i>`;
  return `<div class="bench" role="img" aria-label="Factory build times: Giga Shanghai ${sh.first} days from groundbreaking to first cars; Giga Texas ${F.sig(f.gigaTexasMonthsToDeliveries.value, 2)} months to deliveries">`
    + `<div class="bench__row"><span class="bench__l"><b>Giga Shanghai</b> 2019</span><div class="bench__track"><i class="bench__bar bench__bar--a" style="width:${pc(sh.first)}%"></i>${mark(sh.accept, `Day ${sh.accept}: plant accepted`)}${mark(sh.trial, `Day ${sh.trial}: trial production`)}${mark(sh.first, `Day ${sh.first}: first cars delivered`)}</div><span class="bench__v"><b>${sh.first} days</b> ground broken to first cars</span></div>`
    + `<div class="bench__row"><span class="bench__l"><b>Giga Texas</b> 2020–22</span><div class="bench__track"><i class="bench__bar bench__bar--b" style="width:${pc(tx.deliv)}%"></i>${mark(tx.trial, `Month ${f.gigaTexasMonthsToTrialProduction.value}: first car (trial production)`)}${mark(tx.deliv, `Month ${f.gigaTexasMonthsToDeliveries.value}: first deliveries`)}</div><span class="bench__v"><b>${F.sig(f.gigaTexasMonthsToDeliveries.value, 2)} months</b> to deliveries</span></div>`
    + `</div><p class="note">The fastest car plant Tesla has built sets the default pace here: one year to build a robot factory, one more to reach full rate (Shanghai made about ${F.int(f.shanghaiWeeklyEnd2020.value)} cars a week a year after its first). Ticks: plant accepted, trial production, first deliveries. ${knowBtn('completion')}</p>`;
}

/** Geometry shared by the chart and the playhead. */
export function chartGeom(d, w) {
  const sc = d.replication.scenarios;
  const start = Math.min(...sc.map((s) => s.run.startYear));
  const lastDone = Math.max(...sc.map((s) => s.run.completeYear ?? start + 45));
  const end = Math.min(start + 70, Math.ceil(lastDone) + 2);
  const W = Math.max(280, w), narrow = W < 620;
  const m = { l: narrow ? 40 : 54, r: narrow ? 10 : 16 };
  const fT = 26, fH = narrow ? 200 : 250, lane = 26, pT = fT + fH + lane + 30, pH = narrow ? 110 : 130, H = pT + pH + 26;
  const x = (y) => m.l + (y - start) / (end - start) * (W - m.l - m.r);
  const peak = Math.max(...sc.map((s) => s.run.peakFleet), sc[0].run.buildFleet);
  const fmax = peak * 1.12, yF = (v) => fT + fH - v / fmax * fH;
  const pmax = Math.pow(2, Math.max(1, Math.ceil(Math.log2(Math.max(...sc.map((s) => s.run.peakFactories))))));
  const yP = (v) => pT + pH - Math.log2(Math.max(1, v)) / Math.log2(pmax) * pH;
  return { W, H, m, narrow, start, end, x, yF, yP, fT, fH, pT, pH, fmax, pmax, lane };
}

function chart(d, g) {
  const sc = d.replication.scenarios, st = d.state, foc = d.replication.focus;
  const { W, H, m, x, yF, yP, fT, fH, pT, pH, fmax, pmax, start, end, narrow } = g;
  let s = '';
  // grid and axes
  const step = fmax / 4, pow = Math.pow(10, Math.floor(Math.log10(step))), nice = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((k) => k >= step * 0.8) || step;
  for (let v = 0; v <= fmax; v += nice) s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${r1(yF(v))}" y2="${r1(yF(v))}"/><text class="tick" x="${m.l - 6}" y="${r1(yF(v) + 4)}" text-anchor="end">${F.countShort(v, 2)}</text>`;
  const yStep = (end - start) > 36 ? 10 : 5;
  for (let y = Math.ceil(start / yStep) * yStep; y <= end; y += yStep) s += `<line class="grid grid--v" x1="${r1(x(y))}" x2="${r1(x(y))}" y1="${fT}" y2="${pT + pH}"/><text class="tick" x="${r1(x(y))}" y="${H - 8}" text-anchor="middle">${y}</text>`;
  s += `<text class="ptitle" x="${m.l}" y="${fT - 10}">Robots in the fleet</text><text class="ptitle" x="${m.l}" y="${pT - 10}">Robot factories running (each step up is a doubling)</text>`;
  for (let v = 1; v <= pmax; v *= 2) { const lab = Math.log2(v) % (pmax > 64 ? 2 : 1) === 0; s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${r1(yP(v))}" y2="${r1(yP(v))}"/>${lab ? `<text class="tick" x="${m.l - 6}" y="${r1(yP(v) + 4)}" text-anchor="end">${F.countShort(v, 3)}</text>` : ''}`; }
  // target lines
  const marks = [[st.years, foc.run.buildFleet, true], ...Object.entries(foc.run.marks).map(([T, v]) => [Number(T), v, false]).filter(([T]) => T !== st.years)];
  for (const [T, v, main] of marks) {
    if (v > fmax) continue;
    s += `<line class="target${main ? ' target--main' : ''}" x1="${m.l}" x2="${W - m.r}" y1="${r1(yF(v))}" y2="${r1(yF(v))}"/>`
      + `<text class="dlabel${main ? ' dlabel--sel' : ' dlabel--faint'}" x="${W - m.r - 4}" y="${r1(yF(v) - 5)}" text-anchor="end">${main || !narrow ? `fleet for a ${T}-year build: ` : `${T} yr: `}${F.count(v)}</text>`;
  }
  // context markers along the top edge
  const ctx = CONTEXT.filter((c) => c.year >= start && c.year <= end);
  const byYear = new Map();
  for (const c of ctx) byYear.set(c.year, [...(byYear.get(c.year) || []), c]);
  for (const [yr, list] of byYear) {
    const txt = list.map((c) => `${c.who} (${c.kind}): ${F.count(c.value)} ${c.what}`).join('; ');
    s += `<g class="ctx" data-tip="${esc(txt)}" tabindex="0" role="img" aria-label="${esc(txt)}"><path d="M${r1(x(yr) - 5)},${fT - 1} h10 l-5,8 z"/><text x="${r1(x(yr))}" y="${fT + 19}" text-anchor="middle">${list.map((c) => c.letter).join(' ')}</text></g>`;
  }
  // scenario lines, revealed up to the playhead by the clip
  s += `<clipPath id="reveal"><rect data-play="clip" x="0" y="0" width="${W}" height="${H}"/></clipPath><g clip-path="url(#reveal)">`;
  sc.forEach((scn, i) => {
    const ser = scn.run.series.filter((p) => p.year <= end + 1e-9);
    const fp = ser.map((p, j) => `${j ? 'L' : 'M'}${r1(x(p.year))},${r1(yF(p.fleet))}`).join('');
    let pp = '', on = false;
    ser.forEach((p, j) => {
      if (p.factories < 1 - 1e-9) return;
      const X = r1(x(p.year)), Y = r1(yP(p.factories));
      if (!on) { pp += `M${X},${Y}`; on = true; } else pp += scn.mode === 'literal' ? `H${X}V${Y}` : `L${X},${Y}`;
    });
    const cls = `sline s-${i % 6 + 1}${scn.id === foc.id ? ' is-focus' : ''}`;
    s += `<path class="${cls}" d="${fp}" stroke-dasharray="${DASH[i % DASH.length]}"/><path class="${cls}" d="${pp}" stroke-dasharray="${DASH[i % DASH.length]}"/>`;
  });
  // numbered badges on each line, staggered so they do not sit on each other
  sc.forEach((scn, i) => {
    const frac = 0.22 + 0.6 * (i / Math.max(1, sc.length - 1)), lvl = scn.run.peakFleet * frac;
    const ser = scn.run.series, j = ser.findIndex((p) => p.fleet >= lvl);
    if (j > 0) {
      const a = ser[j - 1], b = ser[j], t = (lvl - a.fleet) / (b.fleet - a.fleet || 1), yr = a.year + t * (b.year - a.year);
      s += `<g class="badge s-${i % 6 + 1}"><circle cx="${r1(x(yr))}" cy="${r1(yF(lvl))}" r="9"/><text x="${r1(x(yr))}" y="${r1(yF(lvl) + 4)}" text-anchor="middle">${i + 1}</text></g>`;
    }
  });
  s += '</g>';
  // completion lane
  const laneY = fT + fH + 16, done = sc.map((scn, i) => ({ i, scn, yr: scn.run.completeYear })).filter((o) => o.yr !== null && o.yr <= end);
  const xs = spread(done.map((o) => x(o.yr)), 20, m.l + 10, W - m.r - 10);
  s += `<text class="tick" x="${m.l - 6}" y="${laneY + 4}" text-anchor="end">done</text>`;
  done.forEach((o, j) => { s += `<g class="badge badge--done s-${o.i % 6 + 1}${o.scn.id === foc.id ? ' is-focus' : ''}"><line x1="${r1(x(o.yr))}" x2="${r1(x(o.yr))}" y1="${fT + fH}" y2="${laneY - 9}"/><rect x="${r1(xs[j] - 9)}" y="${laneY - 9}" width="18" height="18" rx="4"/><text x="${r1(xs[j])}" y="${laneY + 4}" text-anchor="middle">${o.i + 1}</text></g>`; });
  s += `<line class="playhead" data-play="line" x1="0" x2="0" y1="${fT}" y2="${pT + pH}"/>`;
  const aria = `Fleet size and factory count by year for ${sc.length} scenarios. ` + sc.map((scn, i) => `${i + 1}: ${scn.label}, complete ${F.year(scn.run.completeYear)}, peak ${F.count(scn.run.peakFactories)} factories.`).join(' ');
  return `<svg class="chart chart--rep" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(aria)}">${s}</svg>`;
}

/** Values of one scenario at a (fractional) year: fleet interpolated, factories as counted. */
export function at(run, year) {
  const ser = run.series, i = Math.max(0, Math.min(ser.length - 1, Math.floor(year - run.startYear)));
  const a = ser[i], b = ser[Math.min(ser.length - 1, i + 1)], t = Math.max(0, Math.min(1, year - a.year));
  return { fleet: a.fleet + (b.fleet - a.fleet) * t, factories: a.factories, built: a.builtFraction + (b.builtFraction - a.builtFraction) * t };
}

function cards(d) {
  const sc = d.replication.scenarios, foc = d.replication.focus;
  return `<div class="scards" role="radiogroup" aria-label="Scenarios">${sc.map((s, i) => `<button type="button" class="scard${s.id === foc.id ? ' is-focus' : ''}" role="radio" aria-checked="${s.id === foc.id}" data-scenario="${s.id}" data-fkey="sc-${s.id}">`
    + `<span class="scard__h"><span class="num s-${i % 6 + 1}">${i + 1}</span><svg class="swatch" width="34" height="8" aria-hidden="true"><line class="sline s-${i % 6 + 1}" x1="1" x2="33" y1="4" y2="4" stroke-dasharray="${DASH[i % DASH.length]}"/></svg>${s.isDefault ? '<span class="tag">headline</span>' : ''}</span>`
    + `<span class="scard__t">${esc(s.label)}</span>`
    + `<span class="scard__done">done <b data-bind="done-${s.id}" data-v="${s.run.completeYear}">${F.year(s.run.completeYear)}</b></span>`
    + `<span class="scard__s">factories double every ${F.sig(s.run.doublingYears, 2)} yr · peak ${F.count(s.run.peakFactories, 3)}</span>`
    + `<span class="scard__ro" data-ro="${s.id}"></span></button>`).join('')}</div>`;
}

function limits(d) {
  const cap = d.replication.capacity, ph = d.replication.physical, foc = d.replication.focus, T = d.replication.limitYears;
  let h = '';
  if (cap) {
    const b = cap.byYears[T], start = foc.run.startYear;
    const last = Math.max(b.fleetYear ?? start, b.readyYear ?? start), end = Math.ceil(last) + 1, pc = (y) => r1((y - start) / (end - start) * 100);
    const names = { cement: 'Cement lines', steel: 'Steel mills', copper: 'Copper mines and smelters' };
    const lim = b.limitedBy;
    const row = (label, segs, yr, isLim) => `<div class="gantt__row${isLim ? ' is-limit' : ''}"><span class="gantt__l">${label}</span><div class="gantt__t">${segs}</div><b class="gantt__y">${F.year(yr)}${isLim ? ' ← last' : ''}</b></div>`;
    const yrs = []; for (let y = start; y <= end; y += (end - start > 14 ? 5 : 2)) yrs.push(`<span style="left:${pc(y)}%">${y}</span>`);
    h += `<h3 class="sub">What does the ${T}-year build wait for: the fleet or the materials?${knowBtn('capacity')}</h3><div class="gantt" role="img" aria-label="Fleet ready ${F.year(b.fleetYear)}; plants ready ${F.year(b.readyYear)}; limited by ${lim || 'nothing within the model'}">`
      + row('Robot fleet big enough', b.fleetYear !== null ? `<i class="g-fleet" style="left:0;width:${pc(b.fleetYear)}%"></i>` : '', b.fleetYear, lim === 'fleet')
      + Object.entries(b.materials).map(([k, mm]) => row(`${names[k] || k} <em>+${F.sig(mm.newMtPerYr, 3)} Mt/yr</em>`, b.fundedYear !== null ? `<i class="g-crew" style="left:0;width:${pc(b.fundedYear)}%"></i><i class="g-plant" style="left:${pc(b.fundedYear)}%;width:${r1(pc(mm.readyYear) - pc(b.fundedYear))}%"></i>` : '', mm.readyYear, lim === 'materials' && b.slowest === k)).join('')
      + `<div class="gantt__axis"><span class="gantt__l"></span><div class="gantt__t">${yrs.join('')}</div><b class="gantt__y"></b></div></div>`
      + `<p class="verdict"><b data-bind="limited-by" data-v="${lim || ''}">${lim === 'materials' ? `Materials: ${b.slowest} capacity arrives ${F.sig(b.materialsLagYears, 2)} years after the fleet.` : lim === 'fleet' ? `The fleet: the plants are ready ${F.sig(-b.materialsLagYears, 2)} years before there are enough robots.` : 'Neither is reached within the model.'}</b> `
      + `<span class="keyline keyline--in"><span><i class="k g-crew"></i>crews (${F.pct(cap.materialsShare)} of the fleet) working off ${F.count(b.robotYears)} robot-years of plant building</span><span><i class="k g-plant"></i>plant under construction</span></span> `
      + `Labour is treated as the only input that must be found. Exploration, permitting and financing, most of a real mine's ${F.sig(R.FACTS.mineDiscoveryToProductionYears.value, 3)} years from discovery to production, are waived: that is an assumption, and a large one.${T !== d.state.years ? ` The model reports 10, 20 and 30-year builds; this is the nearest to your ${d.state.years}.` : ''}</p>`;
  }
  if (ph) {
    const names = { rareEarth: 'Rare earths', copper: 'Copper', lithium: 'Lithium' };
    const rows = ph.rows.map((r) => `<div class="tile"><span class="tile__l">${names[r.key] || r.key}, robots and city</span><b class="tile__v">${F.pct(r.shareOfWorldReserves)} <small>of world reserves</small></b><div class="meter${r.shareOfWorldReserves > 1 ? ' meter--over' : ''}"><i style="width:${r1(Math.min(1, r.shareOfWorldReserves) * 100)}%"></i></div>`
      + `<span class="tile__s">${F.mass(r.totalMt * 1e9).text} in all${r.shareOfUsReserves !== null ? `; ${r.shareOfUsReserves > 1 ? `<b class="warn">${F.sig(r.shareOfUsReserves, 2)}× US reserves</b>` : F.pct(r.shareOfUsReserves) + ' of US reserves'}` : ''}. Peak robot-making takes ${F.pct(r.peakVsWorldOutputToday)} of today's world output.</span></div>`).join('');
    const ftb = ph.firstToBind;
    h += `<h3 class="sub">What the planet limits</h3><div class="tiles tiles--3">${rows}</div>`
      + `<p class="verdict"><b>${ph.worldBinding.length ? `World reserves bind: ${ph.worldBinding.join(', ')}.` : 'Nothing runs out on world reserves.'}</b> ${ftb && ftb.scope === 'US' ? `US ${ftb.key} reserves come first: used up by ${F.year(ftb.year)} if it were all dug at home.` : ''} At the peak, robots and the running city draw ${F.pct(ph.energy.shareOfUsGeneration)} of today's US generation.</p>`;
  }
  return h;
}

export function viewReplicate(d, w, ui) {
  const foc = d.replication.focus, st = d.state;
  if (!foc) return '<p class="note">The replication model is not available.</p>';
  const g = chartGeom(d, w), run = foc.run;
  const ctx = CONTEXT.map((c) => `<li><span class="num num--ctx">${c.letter}</span><span><b>${esc(c.who)}:</b> ${F.count(c.value)} ${esc(c.what)} <span class="kind kind--${c.kind}">${c.kind === 'fact' ? 'reported' : c.who === 'Musk' ? 'company projection' : 'analyst projection'}</span></span></li>`).join('');
  return `<h2 class="sec__title" id="t-rep">Start in ${run.startYear} with no robots: done by <em>${F.year(run.completeYear)}</em></h2>`
    + `<p class="sec__lede">People build the first factory. Its robots build the next; each new factory builds two more; and so on, until the fleet is big enough to finish the homes in ${st.years} years. Then the fleet builds.</p>`
    + `<div class="bigs">${big({ label: 'Build complete', v: F.year(run.completeYear), bind: 'complete-year', raw: run.completeYear ?? '', sub: esc(foc.label), know: 'completion' })}`
    + big({ label: 'Factories at the peak', v: F.count(run.peakFactories, 3), u: 'factories', bind: 'peak-factories', raw: run.peakFactories, sub: `doubling every ${F.duration(run.doublingYears, 2).text}; ${F.count(foc.def.factoryOutputPerYear && st.f === null ? foc.def.factoryOutputPerYear : (st.f ?? R.PARAMS.factoryOutputPerYear.central))} robots a year each` })
    + big({ label: 'Robots built in all', v: F.count(run.producedTotal), u: 'robots', bind: 'produced', raw: run.producedTotal, sub: `fleet peaks at ${F.count(run.peakFleet)}` }) + '</div>'
    + `<div data-chart="rep">${chart(d, g)}</div>`
    + cards(d)
    + `<!--rest--><details data-key="rep-ctx" open><summary>Markers a–${CONTEXT[CONTEXT.length - 1].letter}: what others say, for scale</summary><ul class="ctxlist">${ctx}</ul></details>`
    + `<h3 class="sub">The pace: Tesla's fastest factory</h3>${benchStrip()}`
    + `<h3 class="sub">What Tesla has said, and what has happened</h3>${teslaStrip(Math.min(w, 900), ui.tesla)}`
    + limits(d);
}

/** Move the playhead: reveal the lines up to `year` and fill the per-scenario readouts. */
export function updatePlay(root, d, w, year) {
  const g = chartGeom(d, w), X = g.x(Math.max(g.start, Math.min(g.end, year)));
  const clip = root.querySelector('[data-play="clip"]'), line = root.querySelector('[data-play="line"]');
  if (clip) clip.setAttribute('width', r1(X));
  if (line) { line.setAttribute('x1', r1(X)); line.setAttribute('x2', r1(X)); line.style.display = year >= g.end ? 'none' : ''; }
  for (const s of d.replication.scenarios) {
    const el = root.querySelector(`[data-ro="${s.id}"]`);
    if (!el) continue;
    const v = at(s.run, Math.min(year, s.run.series[s.run.series.length - 1].year));
    el.textContent = `${Math.floor(Math.min(year, g.end))}: ${F.count(v.factories, 2)} ${v.factories === 1 ? 'factory' : 'factories'} · ${F.countShort(v.fleet, 2)} robots · ${F.pct(v.built)} built`;
  }
  return g;
}
