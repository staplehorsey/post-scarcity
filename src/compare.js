// "About the size of ...": picks the nearest reference area by ratio and words it honestly.
// Pure (no DOM), so the thresholds can be tested in Node (tests/compare.test.mjs).
import { REFERENCE_AREAS } from './data/regions.js';

// Ratio bands, in order. `r` is area / reference area. Simple fractions and multiples are
// only claimed when the ratio is within about 10% of them; anything else is given as a
// percentage or a one-decimal multiple, so the sentence never rounds a 0.4 into "half".
export const COMPARE_BANDS = [
  { max: 0.225, say: (r, x) => `about ${Math.max(1, Math.round(r * 100))}% the size of ${x}` },
  { max: 0.28, say: (r, x) => `about a quarter the size of ${x}` },
  { max: 0.30, say: (r, x) => `about ${Math.round(r * 100)}% the size of ${x}` },
  { max: 0.37, say: (r, x) => `about a third the size of ${x}` },
  { max: 0.45, say: (r, x) => `about ${Math.round(r * 100)}% the size of ${x}` },
  { max: 0.56, say: (r, x) => `about half the size of ${x}` },
  { max: 0.61, say: (r, x) => `about ${Math.round(r * 100)}% the size of ${x}` },
  { max: 0.72, say: (r, x) => `about two-thirds the size of ${x}` },
  { max: 0.90, say: (r, x) => `a little smaller than ${x}` },
  { max: 1.12, say: (r, x) => `about the size of ${x}` },
  { max: 1.35, say: (r, x) => `a little larger than ${x}` },
  { max: 1.65, say: (r, x) => `about one and a half times the size of ${x}` },
  { max: 1.8, say: (r, x) => `about ${r.toFixed(1)} times the size of ${x}` },
  { max: 2.25, say: (r, x) => `about twice the size of ${x}` },
  { max: 2.75, say: (r, x) => `about ${r.toFixed(1)} times the size of ${x}` },
  { max: 3.3, say: (r, x) => `about three times the size of ${x}` },
  { max: Infinity, say: (r, x) => `about ${r >= 9.5 ? Math.round(r) : r.toFixed(1)} times the size of ${x}` },
];

/** Nearest reference by |log ratio|. Returns { ref, ratio, text } with text in lower case
 *  ("about the size of New Jersey"), or null for a non-positive area. */
export function compareArea(sqmi, refs = REFERENCE_AREAS) {
  if (!(sqmi > 0) || !refs.length) return null;
  let best = refs[0], bestErr = Infinity;
  for (const ref of refs) {
    const err = Math.abs(Math.log(sqmi / ref.sqmi));
    if (err < bestErr) { bestErr = err; best = ref; }
  }
  const ratio = sqmi / best.sqmi;
  const band = COMPARE_BANDS.find((b) => ratio < b.max) || COMPARE_BANDS[COMPARE_BANDS.length - 1];
  return { ref: best, ratio, text: band.say(ratio, best.phrase) };
}

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
