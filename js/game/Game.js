import {
  CAT_RADII, comboMultiplier, mergePoints, PREVIEW_COUNT, SPAWN_CHANCES, START_UNDOS, STARTING_CATS,
  TIME_STEP, TOP_TIER, TURN,
} from '../config.js';
import { Emitter } from '../core/Emitter.js';
import { Random } from '../core/Random.js';
import { Box } from './Box.js';

/**
 * The rules: turns, score, undo and game over. Has no DOM code, so it runs in Node too.
 *
 * A turn is: place the next cat in a free gap, then tip the box. Once every cat has landed
 * the box is frozen until the next tip, so the same seed and moves always give the same game.
 *
 * Events: place({x, y}), tip(direction), blocked(reason), merge({tier, x, y, points, combo, multiplier}),
 *         change(), turnEnd(), over()
 */
export class Game extends Emitter {
  #random;
  #clock = 0;
  #turnTime = 0;
  #calmTime = 0;

  constructor({ seed = 1 } = {}) {
    super();
    this.#reset(seed);
  }

  get canUndo() {
    return this.undosLeft > 0 && this.history.length > 0 && !this.isTumbling;
  }

  /** The cat waiting to be placed. */
  get nextTier() {
    return this.queue[0];
  }

  get canPlace() {
    return !this.isOver && !this.isTumbling;
  }

  restart(seed = this.seed) {
    this.#reset(seed);
    this.emit('change');
    this.emit('turnEnd');
  }

  /** The free spot nearest a point for the next cat, or null if there is none close by. */
  findSpot(x, y) {
    return this.box.nearestFit(x, y, CAT_RADII[this.nextTier]);
  }

  /** Places where the next cat fits, for showing the player. */
  freeSpots() {
    return this.box.freeSpots(CAT_RADII[this.nextTier]);
  }

  /** Chooses where the next cat will go. It can be moved until the box is tipped. */
  place(x, y) {
    if (!this.canPlace) return false;
    const spot = this.findSpot(x, y);
    if (!spot) {
      this.emit('blocked', 'no-room');
      return false;
    }
    this.placement = spot;
    this.emit('place', spot);
    this.emit('change');
    return true;
  }

  unplace() {
    if (!this.placement) return;
    this.placement = null;
    this.emit('change');
  }

  /** Lets the placed cat go and tips the box. */
  tip(direction) {
    if (!this.canPlace) return;
    if (!this.placement) {
      this.emit('blocked', 'place-first');
      return;
    }
    this.history = [...this.history, this.#snapshot()].slice(-START_UNDOS);
    const tier = this.queue.shift();
    this.queue.push(this.#drawTier());
    this.box.addCat({ tier, ...this.placement });
    this.highestTier = Math.max(this.highestTier, tier);
    this.moves?.push([this.placement.x, this.placement.y, direction]);
    this.placement = null;

    this.box.direction = direction;
    this.isTumbling = true;
    this.combo = 0;
    this.#clock = this.#turnTime = this.#calmTime = 0;
    this.emit('tip', direction);
    this.emit('change');
  }

  /** Plays one whole recorded move: place, tip, and wait for the cats to land. */
  play([x, y, direction]) {
    if (!this.place(x, y)) return false;
    this.tip(direction);
    this.finishTurn();
    return true;
  }

  finishTurn() {
    while (this.isTumbling) this.step();
  }

  undo() {
    if (!this.canUndo) return;
    this.undosLeft--;
    this.#restore(this.history.pop());
    this.isOver = false;
    this.placement = null;
    this.emit('change');
    this.emit('turnEnd');
  }

  /** Advances by real time, in fixed steps. Nothing moves between turns. */
  update(dt) {
    if (!this.isTumbling) return;
    this.#clock += dt;
    while (this.#clock >= TIME_STEP && this.isTumbling) {
      this.#clock -= TIME_STEP;
      this.step();
    }
  }

  step() {
    if (!this.isTumbling) return;
    const { topSpeed, merges } = this.box.step();
    for (const merge of merges) this.#scoreMerge(merge);
    if (merges.length) this.emit('change');
    if (this.#hasSettled(topSpeed)) this.#endTurn();
  }

  /** A copy for bots to try moves on. It has no undo history. */
  clone() {
    const copy = new Game({ seed: this.seed });
    copy.load(structuredClone({ ...this.toJSON(), history: [], moves: null }));
    return copy;
  }

  toJSON() {
    const { seed, moves, history, undosLeft, isOver, isTumbling } = this;
    return { version: 2, seed, moves, ...this.#snapshot(), history, undosLeft, isOver, isTumbling };
  }

  /** Loads a saved game. Saves from before cats were placed by hand have no seed or queue. */
  load(saved) {
    const isOld = !saved.queue;
    if (!isOld) this.seed = saved.seed;
    this.moves = isOld ? null : saved.moves; // an old game can't be replayed from its seed
    this.#restore(saved);
    this.history = saved.history ?? [];
    this.undosLeft = saved.undosLeft ?? 0;
    this.isOver = Boolean(saved.isOver);
    this.isTumbling = Boolean(saved.isTumbling);
    this.placement = null;
    this.combo = 0;
    this.#clock = this.#turnTime = this.#calmTime = 0;
    if (!this.isTumbling) this.box.settle();
    if (isOld && !this.isTumbling && !this.isOver) this.isOver = !this.box.hasRoom(CAT_RADII[this.nextTier]);
    this.emit('change');
    if (this.isOver) this.emit('over');
  }

  #reset(seed) {
    this.seed = seed;
    this.#random = new Random(seed);
    this.box = new Box();
    for (const cat of STARTING_CATS) this.box.addCat(cat);
    this.queue = Array.from({ length: PREVIEW_COUNT }, () => this.#drawTier());
    this.moves = [];
    this.placement = null;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.highestTier = Math.max(...STARTING_CATS.map((cat) => cat.tier));
    this.history = [];
    this.undosLeft = START_UNDOS;
    this.isOver = false;
    this.isTumbling = false;
  }

  #drawTier() {
    const roll = this.#random.next();
    let total = 0;
    for (let tier = 0; tier < SPAWN_CHANCES.length; tier++) {
      total += SPAWN_CHANCES[tier];
      if (roll < total) return tier;
    }
    return SPAWN_CHANCES.length - 1;
  }

  /** Everything undo has to bring back, including the random generator, so undo can't reroll cats. */
  #snapshot() {
    return {
      box: this.box.toJSON(),
      score: this.score,
      highestTier: this.highestTier,
      bestCombo: this.bestCombo,
      queue: [...this.queue],
      random: this.#random.state,
      moveCount: this.moves?.length ?? 0,
    };
  }

  #restore({ box, score, highestTier, bestCombo = 0, queue, random, moveCount }) {
    this.box = new Box(box);
    this.score = score;
    this.highestTier = highestTier;
    this.bestCombo = bestCombo;
    if (queue) {
      this.queue = [...queue];
      this.#random.state = random;
      if (this.moves) this.moves.length = moveCount;
    }
  }

  #scoreMerge({ tier, x, y }) {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const multiplier = comboMultiplier(this.combo);
    const points = mergePoints(tier) * multiplier;
    this.score += points;
    this.highestTier = Math.max(this.highestTier, Math.min(tier + 1, TOP_TIER));
    this.emit('merge', { tier, x, y, points, combo: this.combo, multiplier });
  }

  #hasSettled(topSpeed) {
    this.#turnTime += TIME_STEP;
    this.#calmTime = topSpeed < TURN.calmSpeed ? this.#calmTime + TIME_STEP : 0;
    const landed = this.#turnTime > TURN.minTime && this.#calmTime > TURN.calmTime;
    return landed || this.#turnTime > TURN.maxTime;
  }

  /** Everyone has landed, so the box is frozen. If the next cat fits nowhere, the game is over. */
  #endTurn() {
    this.isTumbling = false;
    this.box.settle();
    this.isOver = !this.box.hasRoom(CAT_RADII[this.nextTier]);
    this.emit('change');
    this.emit('turnEnd');
    if (this.isOver) this.emit('over');
  }
}
