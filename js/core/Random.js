/**
 * Seeded random numbers (mulberry32). The whole generator is one integer, so a game can
 * save it, restore it on undo, and replay the same cats on any device.
 */
export class Random {
  constructor(seed = 1) {
    this.state = seed | 0;
  }

  /** A number from 0 up to, but not including, 1. */
  next() {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** The same generator as a plain function, for tools and tests. */
export function seededRandom(seed) {
  const random = new Random(seed);
  return () => random.next();
}
