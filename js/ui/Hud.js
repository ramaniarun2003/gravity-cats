import { CAT_NAMES } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';
import { CatShelf } from './CatShelf.js';

/** Everything on the page around the canvas: scores, buttons, flaps and the game over panel. */
export class Hud {
  #reducedMotion;
  #shelf;
  #elements;

  constructor({ root = document, reducedMotion = false } = {}) {
    const find = (selector) => root.querySelector(selector);
    this.#reducedMotion = reducedMotion;
    this.#shelf = new CatShelf(find('#shelf'));
    this.#elements = {
      playArea: find('.play-area'),
      score: find('#score'),
      best: find('#best'),
      undo: find('#undo'),
      sound: find('#sound'),
      copy: find('#copy'),
      gameOver: find('#game-over'),
      result: find('#result'),
      flaps: [...root.querySelectorAll('[data-direction]')],
    };
  }

  update(game, { bestScore, highestTierFound, soundOn }) {
    const { score, best, undo, sound, flaps, gameOver, result } = this.#elements;
    score.textContent = game.score.toLocaleString();
    best.textContent = bestScore.toLocaleString();
    undo.textContent = `Undo (${game.undosLeft})`;
    undo.disabled = !game.canUndo;
    sound.textContent = soundOn ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', soundOn);
    for (const flap of flaps) flap.classList.toggle('is-down', Number(flap.dataset.direction) === game.box.direction);
    gameOver.hidden = !game.isOver;
    result.textContent = `${game.score.toLocaleString()} points. Biggest cat: ${CAT_NAMES[game.highestTier]}.`;
    this.#shelf.update(highestTierFound);
  }

  /** Rocks the whole box towards the side it was tipped. */
  nudgeBox(direction, pixels) {
    if (this.#reducedMotion) return;
    const { x, y } = DIRECTION_VECTORS[direction];
    const { style } = this.#elements.playArea;
    style.transform = `translate(${x * pixels}px, ${y * pixels}px) rotate(${(x || y * 0.4) * pixels * 0.22}deg)`;
    setTimeout(() => { style.transform = ''; }, 150);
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
}
