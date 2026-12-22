import { CAT_NAMES, HAIRBALL } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';
import { PiecePainter } from '../render/PiecePainter.js';
import { CatShelf } from './CatShelf.js';

const PORTRAIT_PIXELS = 128;
const SIDES = ['bottom', 'right', 'top', 'left']; // in the order of Direction.js
const WAYS = ['down', 'right', 'up', 'left'];

/** What to call a piece in a sentence: "Bean", "grumpy Bean" or "the hairball". */
export function pieceName({ tier, grumpy }) {
  if (tier === HAIRBALL) return 'the hairball';
  return grumpy ? `grumpy ${CAT_NAMES[tier]}` : CAT_NAMES[tier];
}

/** Everything on the page around the canvas: scores, coming cats, hints, buttons, tape and the game over panel. */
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
      score: find('#score'),
      best: find('#best'),
      classic: find('#classic'),
      classicBest: find('#classic-best'),
      queue: [...root.querySelectorAll('.queue li')],
      status: find('#status'),
      notice: find('#notice'),
      undo: find('#undo'),
      sound: find('#sound'),
      copy: find('#copy'),
      gameOver: find('#game-over'),
      result: find('#result'),
      unlocked: find('#unlocked'),
      flaps: [...root.querySelectorAll('[data-direction]')],
    };
  }

  /** @param unlockedNow names of levels unlocked during this game, for the game over panel */
  update(game, { bestScore, classicBest, highestTierFound, soundOn, unlockedNow = [] }) {
    const { score, best, classic, undo, sound, gameOver, result, unlocked } = this.#elements;
    score.textContent = game.score.toLocaleString();
    best.textContent = bestScore.toLocaleString();
    classic.hidden = classicBest === 0;
    this.#elements.classicBest.textContent = classicBest.toLocaleString();
    undo.hidden = game.rules.undos === 0;
    undo.textContent = `Undo (${game.undosLeft})`;
    undo.disabled = !game.canUndo;
    sound.textContent = soundOn ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', soundOn);
    gameOver.hidden = !game.isOver;
    result.textContent = `${game.score.toLocaleString()} points on ${game.rules.name}. Biggest cat: ${CAT_NAMES[game.highestTier]}.`;
    unlocked.hidden = unlockedNow.length === 0;
    unlocked.textContent = unlockedNow.length ? `${unlockedNow.join(' and ')} unlocked.` : '';
    this.#showFlaps(game);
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

  async copyResult(text) {
    const { copy } = this.#elements;
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Copy blocked';
    }
    setTimeout(() => { copy.textContent = 'Copy result'; }, 1500);
  }

  /** Marks which way the box leans, which flap is taped, and where the tape goes next. */
  #showFlaps(game) {
    const { flaps, notice } = this.#elements;
    const { tape } = game;
    for (const flap of flaps) {
      const direction = Number(flap.dataset.direction);
      const taped = game.isTaped(direction);
      flap.classList.toggle('is-down', direction === game.box.direction);
      flap.classList.toggle('is-taped', taped);
      flap.classList.toggle('will-tape', tape?.next === direction);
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
