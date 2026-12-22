import { comboMultiplier, HAIRBALL, mergePoints, SPAWN_CHANCES, STARTING_CATS, TIME_STEP, TOP_TIER, TURN } from '../config.js';
import { catRadii, DEFAULT_LEVEL, difficulty } from '../config/difficulties.js';
import { Emitter } from '../core/Emitter.js';
import { Random } from '../core/Random.js';
import { Box } from './Box.js';

const DIRECTION_COUNT = 4;

/**
 * The rules: turns, score, undo and game over. Has no DOM code, so it runs in Node too.
 *
 * A turn is: place the next arrival in a free gap, then tip the box. Once everything has landed
 * the box is frozen until the next tip, so the same level, seed and moves always give the same game.
 *
 * What arrives is a "piece": { tier, grumpy }. Tier HAIRBALL is a hairball, and grumpy is the
 * number of turns a grumpy cat has before it becomes one (0 for an ordinary cat).
 *
 * Events: place({x, y}), tip(direction), blocked(reason), merge({tier, x, y, points, combo, multiplier}),
 *         clear({x, y, points}), hairball({x, y}), tape({direction, next}), newPiece(piece),
 *         change(), turnEnd(), over()
 */
export class Game extends Emitter {
  #random;
  #clock = 0;
  #turnTime = 0;
  #calmTime = 0;

  constructor({ seed = 1, level = DEFAULT_LEVEL } = {}) {
    super();
    this.#reset(seed, level);
  }

  get canUndo() {
    return this.undosLeft > 0 && this.history.length > 0 && !this.isTumbling;
  }

  /** What is waiting to be placed. */
  get nextPiece() {
    return this.queue[0];
  }

  get nextRadius() {
    return this.box.radiusOf(this.nextPiece.tier);
  }

  /** What achievements are judged on. */
  get summary() {
    const { level, score, highestTier, bestCombo, hairballsCleared, grumpyTurned, isOver } = this;
    return { level, score, highestTier, bestCombo, hairballsCleared, grumpyTurned, isOver, undosAllowed: this.rules.undos, undosUsed: this.rules.undos - this.undosLeft };
  }

  get canPlace() {
    return !this.isOver && !this.isTumbling;
  }

  restart(seed = this.seed, level = this.level) {
    this.#reset(seed, level);
    this.emit('change');
    this.emit('turnEnd');
  }

  /** The free spot nearest a point for the next piece, or null if there is none close by. */
  findSpot(x, y) {
    return this.box.nearestFit(x, y, this.nextRadius);
  }

  /** Places where the next piece fits, for showing the player. */
  freeSpots() {
    return this.box.freeSpots(this.nextRadius);
  }

  /** Chooses where the next piece will go. It can be moved until the box is tipped. */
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

  /** Whether the flap on this side is taped shut. */
  isTaped(direction) {
    return this.tape?.direction === direction;
  }

  /** Lets the placed piece go and tips the box. */
  tip(direction) {
    if (!this.canPlace) return;
    if (!this.placement) return this.emit('blocked', 'place-first');
    if (this.isTaped(direction)) return this.emit('blocked', 'taped');

    if (this.rules.undos) this.history = [...this.history, this.#snapshot()].slice(-this.rules.undos);
    const piece = this.queue.shift();
    this.queue.push(this.#drawPiece());
    this.box.addCat({ ...piece, ...this.placement });
    this.highestTier = Math.max(this.highestTier, piece.tier);
    this.moves?.push([this.placement.x, this.placement.y, direction]);
    this.placement = null;
    this.turns++;

    this.box.direction = direction;
    this.isTumbling = true;
    this.combo = 0;
    this.#clock = this.#turnTime = this.#calmTime = 0;
    this.emit('tip', direction);
    this.emit('change');
  }

  /** Plays one whole recorded move: place, tip, and wait for everything to land. */
  play([x, y, direction]) {
    if (!this.place(x, y)) return false;
    this.tip(direction);
    if (!this.isTumbling) return false;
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
    const { topSpeed, merges, cleared } = this.box.step();
    for (const merge of merges) this.#scoreMerge(merge);
    for (const spot of cleared) this.#scoreClear(spot);
    if (merges.length) this.emit('change');
    if (this.#hasSettled(topSpeed)) this.#endTurn();
  }

  /** A copy for bots to try moves on. It has no undo history. */
  clone() {
    const copy = new Game({ seed: this.seed, level: this.level });
    copy.load(structuredClone({ ...this.toJSON(), history: [], moves: null }));
    return copy;
  }

  toJSON() {
    const { level, seed, moves, history, undosLeft, isOver, isTumbling } = this;
    return { version: 3, level, seed, moves, ...this.#snapshot(), history, undosLeft, isOver, isTumbling };
  }

  /** Loads a saved game. Saves from before cats were placed by hand have no seed or queue. */
  load(saved) {
    const isOld = !saved.queue;
    this.#reset(isOld ? this.seed : saved.seed, saved.level ?? DEFAULT_LEVEL);
    this.moves = isOld ? null : saved.moves; // an old game can't be replayed from its seed
    this.#restore(saved);
    this.history = saved.history ?? [];
    this.undosLeft = saved.undosLeft ?? 0;
    this.isOver = Boolean(saved.isOver);
    this.isTumbling = Boolean(saved.isTumbling);
    if (!this.isTumbling) this.box.settle();
    if (isOld && !this.isTumbling && !this.isOver) this.isOver = !this.box.hasRoom(this.nextRadius);
    this.emit('change');
    if (this.isOver) this.emit('over');
  }

  #reset(seed, level) {
    this.rules = difficulty(level);
    this.level = this.rules.id;
    this.seed = seed;
    this.#random = new Random(seed);
    this.box = this.#newBox();
    for (const cat of STARTING_CATS) this.box.addCat(cat);
    this.tape = this.rules.tape ? { direction: this.#drawDirection(), next: null, turnsLeft: this.rules.tape.every } : null;
    this.queue = Array.from({ length: this.rules.preview }, () => this.#drawPiece());
    this.moves = [];
    this.turns = 0;
    this.placement = null;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.hairballsCleared = 0;
    this.grumpyTurned = 0;
    this.highestTier = Math.max(...STARTING_CATS.map((cat) => cat.tier));
    this.history = [];
    this.undosLeft = this.rules.undos;
    this.isOver = false;
    this.isTumbling = false;
    this.#clock = this.#turnTime = this.#calmTime = 0;
  }

  #newBox(saved = {}) {
    return new Box({ ...saved, radii: catRadii(this.rules), hairballs: this.rules.hairballs });
  }

  /** Decides what arrives next: sometimes a hairball, otherwise a small cat that may be grumpy. */
  #drawPiece() {
    const { hairballs, grumpy } = this.rules;
    if (hairballs && this.#random.next() < hairballs.chance) return { tier: HAIRBALL, grumpy: 0 };
    const roll = this.#random.next();
    let tier = 0;
    for (let total = SPAWN_CHANCES[0]; roll >= total && tier < SPAWN_CHANCES.length - 1;) total += SPAWN_CHANCES[++tier];
    return { tier, grumpy: grumpy && this.#random.next() < grumpy.chance ? grumpy.turns : 0 };
  }

  #drawDirection(except = -1) {
    const options = [];
    for (let direction = 0; direction < DIRECTION_COUNT; direction++) if (direction !== except) options.push(direction);
    return options[Math.floor(this.#random.next() * options.length)];
  }

  /** Everything undo has to bring back, including the random generator, so undo can't reroll cats. */
  #snapshot() {
    return {
      box: this.box.toJSON(),
      score: this.score,
      highestTier: this.highestTier,
      bestCombo: this.bestCombo,
      hairballsCleared: this.hairballsCleared,
      grumpyTurned: this.grumpyTurned,
      queue: this.queue.map((piece) => ({ ...piece })),
      tape: this.tape && { ...this.tape },
      turns: this.turns,
      random: this.#random.state,
      moveCount: this.moves?.length ?? 0,
    };
  }

  #restore({ box, score, highestTier, bestCombo = 0, hairballsCleared = 0, grumpyTurned = 0, queue, tape = null, turns = 0, random, moveCount }) {
    this.box = this.#newBox(box);
    this.score = score;
    this.highestTier = highestTier;
    this.bestCombo = bestCombo;
    this.hairballsCleared = hairballsCleared;
    this.grumpyTurned = grumpyTurned;
    if (!queue) return; // a snapshot from before cats were placed by hand: keep the coming cats
    this.queue = queue.map((piece) => (typeof piece === 'number' ? { tier: piece, grumpy: 0 } : { ...piece }));
    this.tape = tape && { ...tape };
    this.turns = turns;
    this.#random.state = random;
    if (this.moves) this.moves.length = moveCount;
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

  #scoreClear({ x, y }) {
    const points = this.rules.hairballs.clearPoints;
    this.score += points;
    this.hairballsCleared++;
    this.emit('clear', { x, y, points });
  }

  #hasSettled(topSpeed) {
    this.#turnTime += TIME_STEP;
    this.#calmTime = topSpeed < TURN.calmSpeed ? this.#calmTime + TIME_STEP : 0;
    const landed = this.#turnTime > TURN.minTime && this.#calmTime > TURN.calmTime;
    return landed || this.#turnTime > TURN.maxTime;
  }

  /** Everything has landed, so the box is frozen. If the next piece fits nowhere, the game is over. */
  #endTurn() {
    this.isTumbling = false;
    this.box.settle();
    for (const spot of this.box.countDownGrumpy()) {
      this.grumpyTurned++;
      this.emit('hairball', spot);
    }
    this.#moveTape();
    this.isOver = !this.box.hasRoom(this.nextRadius);
    this.emit('newPiece', this.queue.at(-1));
    this.emit('change');
    this.emit('turnEnd');
    if (this.isOver) this.emit('over');
  }

  /** The tape picks its next flap one turn before it moves, so the player gets a warning. */
  #moveTape() {
    const { tape } = this;
    if (!tape) return;
    tape.turnsLeft--;
    if (tape.turnsLeft === 1) tape.next = this.#drawDirection(tape.direction);
    if (tape.turnsLeft > 0) return;
    tape.direction = tape.next;
    tape.next = null;
    tape.turnsLeft = this.rules.tape.every;
    this.emit('tape', { direction: tape.direction });
  }
}
