import { CAT_NAMES, HAIRBALL } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';
import { PiecePainter } from '../render/PiecePainter.js';
import { CatShelf } from './CatShelf.js';

const PORTRAIT_PIXELS = 128;
const SIDES = ['bottom', 'right', 'top', 'left']; // in the order of Direction.js
const WAYS = ['down', 'right', 'up', 'left'];

const capitalise = (text) => text[0].toUpperCase() + text.slice(1);

/** What to call a piece in a sentence: "Bean", "grumpy Bean" or "the hairball". */
export function pieceName({ tier, grumpy }) {
  if (tier === HAIRBALL) return 'the hairball';
  return grumpy ? `grumpy ${CAT_NAMES[tier]}` : CAT_NAMES[tier];
}

/** Everything on the game screen around the canvas: scores, coming cats, hints, buttons and tape. */
export class Hud {
  #reducedMotion;
  #shelf;
  #elements;
  #shownQueue = '';

  constructor({ root = document, reducedMotion = false } = {}) {
    const find = (selector) => root.querySelector(selector);
    this.#reducedMotion = reducedMotion;
    this.#shelf = new CatShelf(find('#shelf'));
    this.#elements = {
      playArea: find('.play-area'),
      board: find('#board'),
      score: find('#score'),
      best: find('#best'),
      classic: find('#classic'),
      classicBest: find('#classic-best'),
      queue: [...root.querySelectorAll('.queue li')],
      status: find('#status'),
      notice: find('#notice'),
      undo: find('#undo'),
      sound: find('#sound'),
      mode: find('#mode'),
      newGame: find('#new-game'),
      showResults: find('#show-results'),
      skipTutorial: find('#skip-tutorial'),
      levels: find('#levels'),
      levelSummary: find('#level-summary'),
      flaps: [...root.querySelectorAll('[data-direction]')],
    };
  }

  /**
   * @param view {{
   *   bestScore, classicBest, highestTierFound, soundOn, modeLabel: string,
   *   canRestart: boolean, canUndo: boolean, canChooseLevel: boolean, tutorial: {active: boolean, flap: number | null}
   * }}
   */
  update(game, { bestScore, classicBest, highestTierFound, soundOn, modeLabel, canRestart, canUndo, canChooseLevel, tutorial }) {
    const { score, best, classic, undo, sound, mode, newGame, showResults, skipTutorial, levels, levelSummary } = this.#elements;
    score.textContent = game.score.toLocaleString();
    best.textContent = bestScore.toLocaleString();
    classic.hidden = classicBest === 0 || !canChooseLevel;
    this.#elements.classicBest.textContent = classicBest.toLocaleString();
    if (mode.textContent !== modeLabel) mode.textContent = modeLabel;
    undo.hidden = game.rules.undos === 0;
    undo.textContent = `Undo (${game.undosLeft})`;
    undo.disabled = !canUndo;
    sound.textContent = soundOn ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', soundOn);
    newGame.hidden = !canRestart;
    showResults.hidden = !game.isOver;
    skipTutorial.hidden = !tutorial.active;
    levels.hidden = levelSummary.hidden = !canChooseLevel;
    this.#describeBoard(game);
    this.#showFlaps(game, tutorial.active ? tutorial.flap : null);
    this.#showQueue(game.queue);
    this.#shelf.update(highestTierFound);
  }

  /** The one-line hint under the coming cats. Screen readers announce it when it changes. */
  setStatus(text) {
    const { status } = this.#elements;
    if (status.textContent !== text) status.textContent = text;
  }

  /** Rocks the whole box towards the side it was tipped. */
  nudgeBox(direction, pixels) {
    if (this.#reducedMotion) return;
    const { x, y } = DIRECTION_VECTORS[direction];
    const { style } = this.#elements.playArea;
    style.transform = `translate(${x * pixels}px, ${y * pixels}px) rotate(${(x || y * 0.4) * pixels * 0.22}deg)`;
    setTimeout(() => { style.transform = ''; }, 150);
  }

  /** A quick sideways shake for a move that isn't allowed. */
  refuse() {
    if (this.#reducedMotion) return;
    const { style } = this.#elements.playArea;
    style.transform = 'translateX(5px)';
    setTimeout(() => { style.transform = 'translateX(-4px)'; }, 70);
    setTimeout(() => { style.transform = ''; }, 140);
  }

  /** Says in words what the canvas shows, for people who can't see it. */
  #describeBoard(game) {
    const cats = game.box.cats.filter((cat) => !cat.isHairball);
    const hairballs = game.box.cats.length - cats.length;
    const counts = new Map();
    for (const cat of cats) counts.set(cat.tier, (counts.get(cat.tier) ?? 0) + 1);
    const list = [...counts].sort(([a], [b]) => b - a).map(([tier, count]) => `${count} ${CAT_NAMES[tier]}`).join(', ');
    const grumpy = cats.filter((cat) => cat.grumpy).map((cat) => `grumpy ${CAT_NAMES[cat.tier]} with ${cat.grumpy} turns left`).join(', ');
    const label = `Box tipped ${WAYS[game.box.direction]}. ${cats.length} cats: ${list || 'none'}.`
      + (hairballs ? ` ${hairballs} ${hairballs === 1 ? 'hairball' : 'hairballs'}.` : '')
      + (grumpy ? ` ${capitalise(grumpy)}.` : '');
    const { board } = this.#elements;
    if (board.getAttribute('aria-label') !== label) board.setAttribute('aria-label', label);
  }

  /** Marks which way the box leans, which flap is taped, where the tape goes next, and the tutorial's suggestion. */
  #showFlaps(game, suggested) {
    const { flaps, notice } = this.#elements;
    const { tape } = game;
    const suggesting = suggested !== null && Boolean(game.placement);
    for (const flap of flaps) {
      const direction = Number(flap.dataset.direction);
      const taped = game.isTaped(direction);
      // While the tutorial points at a flap, only that one is lit, so there is no doubt which it means.
      flap.classList.toggle('is-down', direction === game.box.direction && !suggesting);
      flap.classList.toggle('is-taped', taped);
      flap.classList.toggle('will-tape', tape?.next === direction);
      flap.classList.toggle('is-suggested', suggesting && suggested === direction);
      flap.setAttribute('aria-disabled', taped);
      flap.setAttribute('aria-label', `Tip ${WAYS[direction]}${taped ? ' (taped shut)' : ''}`);
    }
    notice.hidden = !tape;
    if (!tape) return;
    const text = tape.next === null
      ? `The ${SIDES[tape.direction]} flap is taped shut.`
      : `The ${SIDES[tape.direction]} flap is taped. Next turn the tape moves to the ${SIDES[tape.next]} flap.`;
    if (notice.textContent !== text) notice.textContent = text;
  }

  #showQueue(queue) {
    const key = JSON.stringify(queue);
    if (key === this.#shownQueue) return;
    this.#shownQueue = key;
    this.#elements.queue.forEach((entry, index) => {
      const piece = queue[index];
      entry.hidden = !piece;
      if (!piece) return;
      const canvas = entry.querySelector('canvas');
      canvas.width = canvas.height = PORTRAIT_PIXELS;
      new PiecePainter(canvas.getContext('2d')).draw(piece, { x: PORTRAIT_PIXELS / 2, y: PORTRAIT_PIXELS * 0.56, radius: PORTRAIT_PIXELS * 0.38 });
      // The label stays one short word so the row never grows; the countdown badge shows a grumpy cat.
      entry.querySelector('span').textContent = piece.tier === HAIRBALL ? 'Hairball' : CAT_NAMES[piece.tier];
      entry.setAttribute('aria-label', `${index ? 'Then' : 'Next'}: ${pieceName(piece)}${piece.grumpy ? `, ${piece.grumpy} turns to merge it` : ''}`);
    });
  }
}
