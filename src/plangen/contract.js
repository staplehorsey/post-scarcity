// The data contract between the map and plangen (docs/research/plangen.md, section 7), built from the map's own
// building record. Small on purpose: the map page loads it with the explorer, before any of the generator.
import { footprintFromCity } from './footprints.js';
import { hashSeed } from './poly.js';

/** Bump when the generator or the mapping rules change: cached interiors of the old version are not reused. */
export const CITY_PLAN_VERSION = 'c1';

/**
 * The contract for one map building. rec: the map's record { id, seed, form, hu, hv, angle, wing: { hu, hv } | null,
 * floors }; card: what the building card shows { plateM2, households, people, peoplePerHousehold, onePersonShare }.
 */
export function cityContract(rec, card) {
  const fp = footprintFromCity(rec);
  return {
    v: CITY_PLAN_VERSION,
    id: String(rec.id),
    footprint: { outer: fp.outer, holes: fp.holes || [], tiers: fp.tiers || null },
    floors: Math.round(rec.floors),
    type: ['terraced', 'podium', 'court', 'round'][rec.form] || 'terraced',
    seed: hashSeed('city', rec.id, rec.seed >>> 0),
    north: Math.round(((rec.angle || 0) * 180) / Math.PI * 10) / 10,
    plateM2: card.plateM2,
    pph: card.peoplePerHousehold,
    onePersonShare: card.onePersonShare,
    card: { households: card.households, people: card.people },
  };
}

