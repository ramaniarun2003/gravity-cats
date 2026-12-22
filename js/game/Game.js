import { mergePoints, START_UNDOS, STARTING_CATS, TIME_STEP, TOP_TIER, TURN } from '../config.js';
import { Emitter } from '../core/Emitter.js';
import { Box } from './Box.js';

/**
 * The rules: turns, score, undo and game over. Has no DOM code, so it runs in Node too.
 *
 * Events: tip(direction), blocked(direction), merge({tier, x, y, points, combo}),
 *         change(), turnEnd(), over()
 */
export class Game extends Emitter {
  #random;
  #clock = 0;
  #turnTime = 0;
  #calmTime = 0;
  #queuedTip = null;

  constructor({ random = Math.random } = {}) {
    super();
    this.#random = random;
    this.#reset();
  }

  get canUndo() {
    return this.undosLeft > 0 && this.history.length > 0;
  }

  restart() {
    this.#reset();
    this.emit('change');
    this.emit('turnEnd');
  }

  /** Tips the box. A tip made while cats are still tumbling waits its turn. */
  tip(direction) {
    if (this.isOver) return;
    if (this.isTumbling) {
      this.#queuedTip = direction;
      return;
    }
    if (direction === this.box.direction) {
      this.emit('blocked', direction);
      return;
    }
    this.history = [...this.history, this.#snapshot()].slice(-START_UNDOS);
    this.box.direction = direction;
    this.isTumbling = true;
    this.combo = 0;
    this.#turnTime = this.#calmTime = 0;
    this.emit('tip', direction);
    this.emit('change');
  }

  undo() {
    if (!this.canUndo) return;
    this.undosLeft--;
    this.#restore(this.history.pop());
    this.isOver = this.isTumbling = false;
    this.#queuedTip = null;
    this.emit('change');
    this.emit('turnEnd');
  }

  /** Advances by real time, in fixed steps so every device plays the same. */
  update(dt) {
    this.#clock += dt;
    while (this.#clock >= TIME_STEP) {
      this.#clock -= TIME_STEP;
      if (!this.isOver) this.step();
    }
    for (const cat of this.box.cats) cat.rightItself(dt);
  }

  step() {
    const { topSpeed, merges } = this.box.step();
    for (const merge of merges) this.#scoreMerge(merge);
    if (merges.length) this.emit('change');
    if (this.isTumbling && this.#hasSettled(topSpeed)) this.#endTurn();
  }

  toJSON() {
    const { history, undosLeft, isOver, isTumbling } = this;
    return { ...this.#snapshot(), history, undosLeft, isOver, isTumbling };
  }

  load(saved) {
    this.#restore(saved);
    this.history = saved.history;
    this.undosLeft = saved.undosLeft;
    this.isOver = saved.isOver;
    this.isTumbling = saved.isTumbling;
    this.#turnTime = this.#calmTime = 0;
    this.emit('change');
    if (this.isOver) this.emit('over');
  }

  #reset() {
    this.box = new Box();
    for (const cat of STARTING_CATS) this.box.addCat(cat);
    this.score = 0;
    this.combo = 0;
    this.highestTier = Math.max(...STARTING_CATS.map((cat) => cat.tier));
    this.history = [];
    this.undosLeft = START_UNDOS;
    this.isOver = false;
    this.isTumbling = false;
    this.#queuedTip = null;
  }

  #snapshot() {
    return { box: this.box.toJSON(), score: this.score, highestTier: this.highestTier };
  }

  #restore({ box, score, highestTier }) {
    this.box = new Box(box);
    this.score = score;
    this.highestTier = highestTier;
  }

  #scoreMerge({ tier, x, y }) {
    const points = mergePoints(tier);
    this.score += points;
    this.combo++;
    this.highestTier = Math.max(this.highestTier, Math.min(tier + 1, TOP_TIER));
    this.emit('merge', { tier, x, y, points, combo: this.combo });
  }

  #hasSettled(topSpeed) {
    this.#turnTime += TIME_STEP;
    this.#calmTime = topSpeed < TURN.calmSpeed ? this.#calmTime + TIME_STEP : 0;
    const landed = this.#turnTime > TURN.minTime && this.#calmTime > TURN.calmTime;
    return landed || this.#turnTime > TURN.maxTime;
  }

  /** Everyone has landed, so the next cat climbs in. If it can't, the game is over. */
  #endTurn() {
    this.isTumbling = false;
    const queued = this.#queuedTip;
    this.#queuedTip = null;

    const newcomer = this.box.spawn(this.#random);
    if (newcomer) this.highestTier = Math.max(this.highestTier, newcomer.tier);
    else this.isOver = true;

    this.emit('change');
    this.emit('turnEnd');
    if (this.isOver) this.emit('over');
    else if (queued !== null) this.tip(queued);
  }
}
