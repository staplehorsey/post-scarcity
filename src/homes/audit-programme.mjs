#!/usr/bin/env node
// Prints the tables of docs/homes/programme-audit.md from the buildings as they stand: node src/homes/audit-programme.mjs
// Nothing is edited. Where a room does not declare `serves` or `use`, programme.js infers them (a small room on a floor of homes
// serves that floor; anything larger, wet, or for children serves the building; the room type and name give the programme room).
import { buildings, broken } from './buildings/index.js';
import { resolveBuilding } from './schema.js';
import * as P from './programme.js';

const f = (v, d = 0) => (v == null ? '-' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : d ? v.toFixed(d) : String(Math.round(v)));
const out = [];
const say = (s = '') => out.push(s);

say('## Time budget (hours per day)\n');
say('| Group | Activity | Today | Low | Central | High | Share doing it on a day, today -> central | Hours for those who do, central |');
say('|---|---|---|---|---|---|---|---|');
for (const g of ['young', 'parent', 'elder']) for (const k of ['work', 'sport', 'social', 'eat', 'cook', 'read', 'games', 'tv', 'make', 'music', 'arts', 'garden', 'volunteer', 'religious', 'education', 'childcare', 'housework', 'grooming']) {
  const a = Object.fromEntries(P.SCENARIOS.map((s) => [s, P.timeBudget(g, s).activities[k]]));
  if (k === 'childcare' && g !== 'parent') continue;
  say(`| ${P.GROUPS[g].label} | ${k} | ${f(a.central.today, 2)} | ${f(a.low.post, 2)} | ${f(a.central.post, 2)} | ${f(a.high.post, 2)} | ${Math.round(a.central.todayParticipation * 100)}% -> ${Math.round(a.central.participation * 100)}% | ${f(a.central.perParticipant, 2)} |`);
}
say('\n## The solver: a balanced programme from the people alone\n');
for (const [cohort, H, R, name] of [['young', 120, 120, 'single: 120 one-person households'], ['family', 54, 233, 'family: 54 households, 233 people'], ['elder', 32, 72, 'elder: 32 households, 72 people']]) {
  const pr = P.proposeProgramme({ cohort, households: H, residents: R });
  say(`### ${name}\n`);
  say(`Budget ${f(pr.budget)} m² (185.81 x ${H}). The programme needs **${f(pr.need)} m²** at central demand (${f(pr.byScenario.low.total)} low, ${f(pr.byScenario.high.total)} high): **${f(pr.needPerHousehold, 1)} m² per household**, ${Math.round(pr.share * 100)}% of the budget. Ceiling test: every resident out of their home at once with 10 m² each is ${f(R * 10)} m².\n`);
  say('| Room | People there at the peak hour (mean) | Designed for | m² | Set by | In the programme? |');
  say('|---|---|---|---|---|---|');
  for (const r of pr.rows) say(`| ${r.label} | ${f(r.mean, 2)} | ${r.users} ${r.unit} | ${f(r.required)} | ${r.binding} | ${r.viable ? 'yes' : 'no: under half a person at the peak'} |`);
  for (const l of pr.linked) say(`| ${l.label} (linked) | | ${l.places ? l.places + ' places' : ''} | ${f(l.required)} | ratio | yes |`);
  say('');
}
const top = [];
for (const b of buildings) {
  if (b.id === 'sample') continue;
  const m = resolveBuilding(b), rep = P.programmeReport(m), t = rep.totals;
  say(`\n## ${b.name} (${b.id})\n`);
  if (t.budget) say(`${t.households} households, ${t.residents} people. Commons drawn: ${f(t.commons)} m² (${f(t.drawnPerHousehold, 1)} m² per household). Demand of the residents in the rooms as drawn: ${f(t.required)} m² central (${f(t.low)} low, ${f(t.high)} high) in rooms with a standard, plus ${f(t.other)} m² drawn in rooms with none: **${Math.round(t.subscriptionLow * 100)}% / ${Math.round(t.subscription * 100)}% / ${Math.round(t.subscriptionHigh * 100)}% of the 185.81 m² budget** (low / central / high). Generosity: the rooms sized by hours of use are drawn at ${f(rep.generosity, 0)} times their demand.\n`);
  else say(`A civic building: no households, no budget. ${f(t.commons)} m² of rooms.\n`);
  say('| Room | Serves | At the peak | Need m² (low / central / high) | Fair share of what is drawn m² | Drawn m² | Drawn / need | Drawn / share | Verdict |');
  say('|---|---|---|---|---|---|---|---|---|');
  for (const r of P.reportLines(rep)) {
    say(`| ${r.room} | ${r.serves}${r.declared ? '' : ' (inferred)'} | ${f(r.users, 0)} ${r.unit} | ${f(r.low)} / ${f(r.required)} / ${f(r.high)} | ${f(r.balanced)} | ${f(r.drawn)} | ${f(r.absoluteRatio, 1)}x | ${f(r.drawn / r.balanced, 2)}x | ${r.verdict} |`);
    top.push({ b: b.id, ...r });
  }
  const none = rep.rows.filter((r) => r.required == null);
  if (none.length) say(`\nNot judged (${none.length} rooms, ${f(none.reduce((s, r) => s + r.drawn * r.levels, 0))} m²): ${[...new Set(none.map((r) => `${r.name} (${r.verdict})`))].slice(0, 14).join('; ')}${none.length > 14 ? '; ...' : ''}.`);
  say('\n| Linked ratio | Floor | For | Needs m² | Drawn m² | Verdict |');
  say('|---|---|---|---|---|---|');
  for (const l of rep.linked) say(`| ${P.linkedRatios[l.rule].label} | ${l.floorName} | ${l.of.join(', ')} | ${f(l.need)}${l.places ? ` (${l.places} places)` : ''} | ${f(l.have)} | ${l.verdict} |`);
}
say('\n## The most mis-sized rooms\n');
say('| Building | Room | Serves | Drawn m² | Need m² | Drawn / need | Fair share m² | Verdict |');
say('|---|---|---|---|---|---|---|---|');
const score = (r) => Math.abs(Math.log(r.verdict.includes('small') || r.verdict === 'undersized' ? r.absoluteRatio : Math.max(1, r.drawn / r.balanced))) * Math.sqrt(r.drawn);
for (const r of top.filter((r) => r.verdict !== 'fits').sort((a, c) => score(c) - score(a)).slice(0, 14)) say(`| ${r.b} | ${r.room} | ${r.serves} | ${f(r.drawn)} | ${f(r.required)} | ${f(r.absoluteRatio, 1)}x | ${f(r.balanced)} | ${r.verdict} |`);
if (broken.length) say(`\nNot loaded: ${broken.map((q) => q.id).join(', ')}`);
console.log(out.join('\n'));
