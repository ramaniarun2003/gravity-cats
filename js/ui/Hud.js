import { CAT_NAMES } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';
import { CatPainter } from '../render/CatPainter.js';
import { CatShelf } from './CatShelf.js';

const PORTRAIT_PIXELS = 128;

/** Everything on the page around the canvas: scores, coming cats, hints, buttons and the game over panel. */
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
      undo: find('#undo'),
      sound: find('#sound'),
      copy: find('#copy'),
      gameOver: find('#game-over'),
      result: find('#result'),
      flaps: [...root.querySelectorAll('[data-direction]')],
    };
  }

  update(game, { bestScore, classicBest, highestTierFound, soundOn }) {
    const { score, best, classic, undo, sound, flaps, gameOver, result } = this.#elements;
    score.textContent = game.score.toLocaleString();
    best.textContent = bestScore.toLocaleString();
    classic.hidden = classicBest === 0;
    this.#elements.classicBest.textContent = classicBest.toLocaleString();
    undo.textContent = `Undo (${game.undosLeft})`;
    undo.disabled = !game.canUndo;
    sound.textContent = soundOn ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', soundOn);
    for (const flap of flaps) flap.classList.toggle('is-down', Number(flap.dataset.direction) === game.box.direction);
    gameOver.hidden = !game.isOver;
    result.textContent = `${game.score.toLocaleString()} points. Biggest cat: ${CAT_NAMES[game.highestTier]}.`;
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

  #showQueue(queue) {
    if (queue.join() === this.#shownQueue) return;
    this.#shownQueue = queue.join();
    this.#elements.queue.forEach((entry, index) => {
      const tier = queue[index];
      entry.hidden = tier === undefined;
      if (entry.hidden) return;
      const canvas = entry.querySelector('canvas');
      canvas.width = canvas.height = PORTRAIT_PIXELS;
      new CatPainter(canvas.getContext('2d')).draw({ tier, x: PORTRAIT_PIXELS / 2, y: PORTRAIT_PIXELS * 0.56, radius: PORTRAIT_PIXELS * 0.39 });
      entry.querySelector('span').textContent = CAT_NAMES[tier];
    });
  }
}
