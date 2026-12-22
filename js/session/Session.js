import { dailyFor } from '../daily/daily.js';

export const Mode = Object.freeze({ PLAY: 'play', DAILY: 'daily', CHALLENGE: 'challenge' });

/**
 * What kind of game is being played, and where it is saved.
 * - play: any unlocked level, a new seed each game, one saved game per level.
 * - daily: today's level and seed. The first game to finish is the scored one; after that it is practice.
 * - challenge: a friend's level and seed, to beat their score.
 */
export class Session {
  #game;
  #storage;
  #newSeed;
  mode = Mode.PLAY;
  daily = null; // { day, number, level, seed, scored }
  challenge = null; // { level, seed, score, nickname }

  constructor(game, storage, newSeed) {
    this.#game = game;
    this.#storage = storage;
    this.#newSeed = newSeed;
  }

  /** Whether this game counts as today's one scored attempt. */
  get isScoredDaily() {
    return this.mode === Mode.DAILY && this.daily.scored;
  }

  /** A scored daily can't be started over: that would be a second attempt. */
  get canRestart() {
    return !this.isScoredDaily;
  }

  /** Identifies one finished game, so it is only counted once. */
  get gameId() {
    const practice = this.mode === Mode.DAILY && !this.daily.scored ? 'practice' : '';
    return [this.mode + practice, this.#game.level, this.#game.seed, this.#game.turns, this.#game.score].join('|');
  }

  /** A short line saying what is being played. */
  get label() {
    const levelName = this.#game.rules.name;
    if (this.mode === Mode.DAILY) return `Daily #${this.daily.number} · ${levelName}${this.daily.scored ? '' : ' · practice'}`;
    if (this.mode === Mode.CHALLENGE) return `Challenge · ${levelName} · ${this.challenge.score.toLocaleString()} to beat`;
    return levelName;
  }

  /** Continues the saved game on a level, or starts one. */
  startPlay(level, seed = this.#newSeed()) {
    this.mode = Mode.PLAY;
    this.#storage.level = level;
    const saved = this.#storage.loadGame(level);
    if (saved) this.#game.load(saved);
    else this.#game.restart(seed, level);
  }

  /** Continues or starts the daily for a day. Once it has been finished, further games are practice. */
  startDaily(day) {
    const daily = { ...dailyFor(day), scored: !this.#storage.dailyResult(day) };
    this.mode = Mode.DAILY;
    this.daily = daily;
    const saved = this.#storage.loadSession(Mode.DAILY);
    if (saved && saved.day === day && saved.scored === daily.scored && !(saved.game.isOver && !daily.scored)) this.#game.load(saved.game);
    else this.#game.restart(daily.seed, daily.level);
  }

  /** Starts a friend's challenge, or continues it if this same one was already under way. */
  startChallenge(challenge) {
    this.mode = Mode.CHALLENGE;
    this.challenge = challenge;
    const saved = this.#storage.loadSession(Mode.CHALLENGE);
    const same = saved && saved.seed === challenge.seed && saved.level === challenge.level && saved.score === challenge.score;
    if (same && !saved.game.isOver) this.#game.load(saved.game);
    else this.#game.restart(challenge.seed, challenge.level);
  }

  /** Starts over: a new board in play, the same board again for daily practice or a challenge. */
  restart() {
    if (!this.canRestart) return false;
    if (this.mode === Mode.PLAY) this.#game.restart(this.#newSeed(), this.#game.level);
    else if (this.mode === Mode.DAILY) this.#game.restart(this.daily.seed, this.daily.level);
    else this.#game.restart(this.challenge.seed, this.challenge.level);
    return true;
  }

  /** Called when the scored daily finishes: from here on, today's games are practice. */
  finishScoredDaily() {
    this.daily = { ...this.daily, scored: false };
  }

  save() {
    if (this.mode === Mode.PLAY) this.#storage.saveGame(this.#game);
    else if (this.mode === Mode.DAILY) this.#storage.saveSession(Mode.DAILY, { day: this.daily.day, scored: this.daily.scored }, this.#game);
    else this.#storage.saveSession(Mode.CHALLENGE, this.challenge, this.#game);
  }

  /** How a finished challenge went: 'won', 'lost' or 'tied', or null outside a challenge. */
  get challengeOutcome() {
    if (this.mode !== Mode.CHALLENGE) return null;
    const { score } = this.#game;
    return score > this.challenge.score ? 'won' : score < this.challenge.score ? 'lost' : 'tied';
  }

}
