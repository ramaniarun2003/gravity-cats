import { DIFFICULTIES, isUnlocked, unlockHint } from '../config/difficulties.js';
import { Emitter } from '../core/Emitter.js';
import { icon } from './icons.js';

/**
 * The row of level buttons. Locked levels show a padlock and say how to unlock them.
 * Events: choose(levelId)
 */
export class LevelPicker extends Emitter {
  #summary;
  #buttons = new Map();
  #current = null;

  constructor(root, summary) {
    super();
    this.#summary = summary;
    for (const level of DIFFICULTIES) {
      const button = document.createElement('button');
      button.className = 'level';
      button.type = 'button';
      button.append(icon('padlock'), level.name);
      button.addEventListener('click', () => this.#choose(level, button));
      root.append(button);
      this.#buttons.set(level, button);
    }
  }

  /** @param topTiers the biggest cat made on each level, from storage */
  update(currentId, topTiers) {
    for (const [level, button] of this.#buttons) {
      const locked = !isUnlocked(level, topTiers);
      const current = level.id === currentId;
      button.classList.toggle('is-locked', locked);
      button.setAttribute('aria-pressed', current);
      button.setAttribute('aria-disabled', locked);
      button.setAttribute('aria-label', locked ? `${level.name}, locked. ${unlockHint(level)}` : level.name);
      if (current && this.#current !== level) {
        this.#current = level;
        this.#summary.textContent = level.summary;
      }
    }
  }

  #choose(level, button) {
    if (button.classList.contains('is-locked')) {
      this.#current = null; // so the summary comes back when the level next updates
      this.#summary.textContent = `${level.name} is locked. ${unlockHint(level)}`;
      return;
    }
    this.emit('choose', level.id);
  }
}
