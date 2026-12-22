const PREFIX = 'gcats-';
const DEFAULT_LEVEL = 'beginner';

/** Saves progress in this browser. Everything still works when storage is blocked. */
export class StorageManager {
  /** The best score from before cats were placed by hand. Kept, but no longer beaten. */
  get classicBest() { return Number(this.#read('best')) || 0; }

  bestScore(level = DEFAULT_LEVEL) { return Number(this.#read(`best-${level}`)) || 0; }
  setBestScore(score, level = DEFAULT_LEVEL) { this.#write(`best-${level}`, score); }

  get highestTierFound() { return Number(this.#read('found')) || 0; }
  set highestTierFound(tier) { this.#write('found', tier); }

  get soundOn() { return this.#read('sound') !== 'off'; }
  set soundOn(on) { this.#write('sound', on ? 'on' : 'off'); }

  saveGame(game) { this.#write('game', JSON.stringify(game)); }

  loadGame() {
    try {
      const saved = JSON.parse(this.#read('game'));
      if (saved?.s) return upgradePrototypeSave(saved);
      return saved?.box ? saved : null;
    } catch {
      return null;
    }
  }

  #read(key) {
    try { return localStorage.getItem(PREFIX + key); } catch { return null; }
  }

  #write(key, value) {
    try { localStorage.setItem(PREFIX + key, value); } catch { /* storage is optional */ }
  }
}

/** The first single-file prototype saved games with one-letter keys. */
function upgradePrototypeSave({ s, past, undos, over, waiting }) {
  const upgrade = (old) => ({
    box: {
      cats: old.cats.map(({ id, t, x, y, vx, vy, r, a, born }) => ({ id, tier: t, x, y, vx, vy, radius: r, angle: a, age: born })),
      direction: old.g,
      nextId: old.id,
    },
    score: old.score,
    highestTier: old.seen,
  });
  return { ...upgrade(s), history: past.map(upgrade), undosLeft: undos, isOver: over, isTumbling: Boolean(waiting) };
}
