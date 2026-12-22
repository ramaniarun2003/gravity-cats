import { DEFAULT_LEVEL, DIFFICULTIES } from '../config/difficulties.js';
import { newStreak } from '../daily/streak.js';
import { decodeBackup, encodeBackup } from './backup.js';

const PREFIX = 'gcats-';
const FINISHED_KEPT = 30;
const DAILY_RESULTS_KEPT = 120;

export const DEFAULT_PROFILE = { nickname: '', avatar: 0, color: 'cardboard', pattern: 'plain' };
export const DEFAULT_STATS = { games: 0, bestCombo: 0, dailies: 0, challengesWon: 0 };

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

  /** True for someone who has never played here: nothing at all is saved. */
  get isNewPlayer() {
    try {
      for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(PREFIX)) return false;
    } catch { /* storage is blocked: treat every visit as a first visit */ }
    return true;
  }

  get profile() { return { ...DEFAULT_PROFILE, ...this.#readJSON('profile', {}) }; }
  set profile(profile) { this.#writeJSON('profile', profile); }

  get stats() { return { ...DEFAULT_STATS, ...this.#readJSON('stats', {}) }; }
  set stats(stats) { this.#writeJSON('stats', stats); }

  /** Ids of the achievements earned so far. */
  get achievements() { return this.#readList('achievements'); }
  set achievements(ids) { this.#writeJSON('achievements', ids); }

  get streak() { return { ...newStreak(), ...this.#readJSON('streak', {}) }; }
  set streak(streak) { this.#writeJSON('streak', streak); }

  /** The scored result of the daily on a day, or null if it hasn't been finished. */
  dailyResult(day) { return this.#readJSON('daily-results', {})[day] ?? null; }
  setDailyResult(day, result) {
    const results = this.#readJSON('daily-results', {});
    results[day] = result;
    for (const old of Object.keys(results)) if (Number(old) < day - DAILY_RESULTS_KEPT) delete results[old];
    this.#writeJSON('daily-results', results);
  }

  /** The analytics tally: how many games were started and finished here, and on which days. It stays in this browser. */
  get analyticsTally() { return this.#readJSON('tally', {}); }
  set analyticsTally(tally) { this.#writeJSON('tally', tally); }

  /**
   * Remembers that a finished game has been counted, so reloading the page can't count it twice.
   * @returns {boolean} true the first time a game is seen
   */
  markFinished(id) {
    const finished = this.#readList('finished');
    if (finished.includes(id)) return false;
    this.#writeJSON('finished', [...finished, id].slice(-FINISHED_KEPT));
    return true;
  }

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

  /** The daily and a friend's challenge each keep one game in progress, with what they need to resume it. */
  saveSession(mode, details, game) { this.#writeJSON(`game-${mode}`, { ...details, game }); }
  loadSession(mode) {
    const saved = this.#readJSON(`game-${mode}`, null);
    return saved?.game?.box ? saved : null;
  }

  /** All progress as one code that can be pasted into another browser. Games in progress are left out. */
  exportBackup() {
    const values = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith(PREFIX)) values[key.slice(PREFIX.length)] = localStorage.getItem(key);
      }
    } catch { /* nothing to export */ }
    return encodeBackup(values);
  }

  /** Replaces this browser's progress with a backup. Returns false, changing nothing, if the code is not valid. */
  importBackup(code) {
    const values = decodeBackup(code);
    if (!values) return false;
    for (const [key, value] of Object.entries(values)) this.#write(key, value);
    return true;
  }

  #readJSON(key, fallback) {
    try {
      const value = JSON.parse(this.#read(key));
      return value && typeof value === 'object' ? value : fallback;
    } catch {
      return fallback;
    }
  }

  #readList(key) {
    const list = this.#readJSON(key, []);
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
  }

  #writeJSON(key, value) { this.#write(key, JSON.stringify(value)); }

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
