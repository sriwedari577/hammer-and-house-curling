// rng.js — a tiny seeded random generator so staged screenshots and the
// selftest are deterministic, while a live match seeds from the clock.

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // Roughly normal jitter in [-spread, spread], for AI release error.
    jitter: (spread) => (next() + next() + next() - 1.5) / 1.5 * spread,
  };
}
