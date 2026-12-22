/** Synthesised sound effects, so there are no audio files to download. */
export class SoundManager {
  #context = null;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  /** Browsers only allow sound after a tap or key press, so call this from input. */
  wake() {
    try {
      this.#context ??= new AudioContext();
      this.#context.resume().catch(() => {});
    } catch { /* no audio on this device */ }
  }

  place() { this.#tone({ from: 520, to: 660, length: 0.07, volume: 0.08, type: 'sine' }); }
  tip() { this.#tone({ from: 170, to: 90, length: 0.14, volume: 0.12, type: 'sine' }); }
  sweep() { this.#tone({ from: 300, to: 900, length: 0.16, volume: 0.07, type: 'sine' }); }
  grumble() { this.#tone({ from: 140, to: 80, length: 0.3, volume: 0.12, type: 'sawtooth' }); }
  tape() { this.#tone({ from: 700, to: 250, length: 0.12, volume: 0.07, type: 'square' }); }
  refuse() { this.#tone({ from: 160, to: 120, length: 0.1, volume: 0.09, type: 'square' }); }
  unlock() { this.#tone({ from: 520, to: 780, length: 0.14, volume: 0.1 }); this.#tone({ from: 780, to: 1040, length: 0.22, volume: 0.1, delay: 0.13 }); }
  gameOver() { this.#tone({ from: 400, to: 120, length: 0.7, volume: 0.12 }); }

  /** Bigger cats have deeper voices. */
  mew(tier, combo = 1) {
    const pitch = 900 * 0.86 ** tier * (1 + 0.06 * Math.min(combo - 1, 6)); // combos climb in pitch
    this.#tone({ from: pitch * 0.8, to: pitch * 1.25, length: 0.11, volume: 0.12 });
    this.#tone({ from: pitch * 1.25, to: pitch * 0.7, length: 0.2, volume: 0.1, delay: 0.09 });
  }

  #tone({ from, to, length, volume, type = 'triangle', delay = 0 }) {
    if (!this.enabled || !this.#context) return;
    const start = this.#context.currentTime + delay;
    const oscillator = this.#context.createOscillator();
    const gain = this.#context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(this.#context.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }
}
