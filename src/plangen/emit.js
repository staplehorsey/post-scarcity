// plangen: a laid-out home (from the archetype engine or the strip planner) as a toolkit unit().
import { unit, room, door, entry, open, win, note } from '../homes/schema.js';

const roundP = (p) => p.map(([x, y]) => [x, y]);

export function emitUnit(h) {
  const hh = h.hh;
  return unit({
    id: h.id, name: h.archetype && h.archetype !== 'generic' ? `${h.archetypeName}, ${hh.label.toLowerCase()}` : `${h.corner ? 'Corner' : h.endOpen[0] || h.endOpen[1] ? 'End' : 'Garden-front'} home, ${hh.label.toLowerCase()}`, occupants: hh.occupants, accessible: !!hh.accessible, stepFree: true,
    description: h.archetype && h.archetype !== 'generic' && h.idea ? `${h.idea} Fitted to a ${h.corners ? 'corner' : 'single-front'} plot of ${Math.round(h.plotArea)} m2 with ${Math.round((h.g1 - h.g0) * 10) / 10} m of window wall, for ${hh.label.toLowerCase()}. ${h.twoExits ? 'Front door and back door.' : 'One door and a protected hall.'}` : `A ${h.corner ? 'corner' : 'single-front'} plot of ${Math.round(h.plotArea)} m2, ${Math.round((h.g1 - h.g0) * 10) / 10} m of window wall, planned for ${hh.label.toLowerCase()}: ${h.rooms.filter((r) => r.strip === 'facade' && r.type !== 'terrace').length} rooms on the window wall, a ${h.hallW} m hall, and the service rooms on the corridor side. ${h.twoExits ? 'Front door and back door.' : 'One door and a protected hall.'}`,
    outline: roundP(h.outline),
    rooms: h.rooms.map((r) => room(r.id, r.type, roundP(r.poly), { name: r.name, ...(r.note ? { note: r.note } : {}), ...(r.main ? { main: true } : {}), ...(r.protected ? { protected: true } : {}), ...(r.buffer ? { buffer: r.buffer } : {}) })),
    doors: [
      ...h.doors.map((d) => (d.entry ? entry(d.a, { at: d.at, w: d.w, hinge: d.hinge || 'start' }) : door(d.a, d.b, { at: d.at, w: d.w, kind: d.kind || 'hinged', ...(d.into ? { into: d.into } : {}), ...(d.hinge ? { hinge: d.hinge } : {}), ...(d.escape ? { escape: true } : {}), ...(d.glazed ? { glazed: true } : {}) }))),
      ...h.opens.map(([a, c]) => open(a, c)),
    ],
    windows: h.windows.map((w) => win(w.room, w.edge, { at: w.at, w: w.w, kind: w.kind })),
    furniture: h.furniture,
    notes: h.notes.map((q) => note(q.text, q.at)),
  });
}

