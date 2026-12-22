import { DEFAULT_LEVEL, DIFFICULTIES } from '../config/difficulties.js';

const PREFIX = 'gcats-';

/** Saves progress in this browser. Everything still works when storage is blocked. */
export class StorageManager {
  /** The best score from before cats were placed by hand. Kept, but no longer beaten. */
  get classicBest() { return Number(this.#read('best')) || 0; }

  bestScore(level) { return Number(this.#read(`best-${level}`)) || 0; }
  setBestScore(level, score) { this.#write(`best-${level}`, score); }

  /** The biggest cat made on each level, which decides what is unlocked. -1 where none has been made. */
  get topTiers() {
    return Object.fromEntries(DIFFICULTIES.map(({ id }) => [id, Number(this.#read(`top-${id}`) ?? -1)]));
  }
  setTopTier(level, tier) { this.#write(`top-${level}`, tier); }

  get level() { return this.#read('level') ?? DEFAULT_LEVEL; }
  set level(level) { this.#write('level', level); }

  get highestTierFound() { return Number(this.#read('found')) || 0; }
  set highestTierFound(tier) { this.#write('found', tier); }

  get soundOn() { return this.#read('sound') !== 'off'; }
  set soundOn(on) { this.#write('sound', on ? 'on' : 'off'); }

  /** Whether a mechanic has already been explained to this player. */
  hasSeen(mechanic) { return this.#read(`seen-${mechanic}`) === '1'; }
  markSeen(mechanic) { this.#write(`seen-${mechanic}`, '1'); }

  /** Each level keeps its own game in progress. */
  saveGame(game) { this.#write(`game-${game.level}`, JSON.stringify(game)); }

  loadGame(level) {
    // Games saved before there were levels are under the plain key, and they were all Beginner.
    const text = this.#read(`game-${level}`) ?? (level === DEFAULT_LEVEL ? this.#read('game') : null);
    try {
      const saved = JSON.parse(text);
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
