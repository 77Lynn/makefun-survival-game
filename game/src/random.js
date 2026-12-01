// random.js — a small seeded RNG (mulberry32) plus helpers.
// Everything random in world generation flows through one of these so a
// given ?seed= always builds the same forest.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function chance(rng, p) {
  return rng() < p;
}

// A second, independent stream derived from the master seed — used for
// per-day weather rolls so they stay stable no matter what else happens.
export function streamFor(seed, salt) {
  return makeRng((seed ^ (salt * 0x9e3779b9)) >>> 0);
}
