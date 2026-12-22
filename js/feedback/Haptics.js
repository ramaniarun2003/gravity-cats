/** Short vibrations on phones that support them. Off when the player asks for reduced motion. */
export class Haptics {
  #enabled;

  constructor({ reducedMotion = false } = {}) {
    this.#enabled = !reducedMotion && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  place() { this.#buzz(8); }
  refuse() { this.#buzz([12, 40, 12]); }
  /** A longer buzz the bigger the combo. */
  merge(multiplier) { this.#buzz(Math.min(14 + 10 * multiplier, 70)); }
  gameOver() { this.#buzz([40, 60, 90]); }

  #buzz(pattern) {
    if (!this.#enabled) return;
    try { navigator.vibrate(pattern); } catch { /* some browsers refuse until the first tap */ }
  }
}
