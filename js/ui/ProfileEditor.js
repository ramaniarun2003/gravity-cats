import { CAT_NAMES } from '../config.js';
import { findColor, findPattern } from '../config/themes.js';
import { Emitter } from '../core/Emitter.js';
import { cleanNickname, NICKNAME_LENGTH } from '../core/text.js';
import { CatPainter } from '../render/CatPainter.js';
import { availableColors, availablePatterns } from './BoxTheme.js';
import { element, icon } from './icons.js';

const AVATAR_PIXELS = 112;
const STARTER_AVATARS = 3; // cats anyone can pick before they have met the rest
let editors = 0;

/**
 * The optional nickname, cat avatar, box colour and box pattern. Used on the profile screen and
 * after a first game. Every change is saved straight away, so there is no Save button to forget.
 * Events: change(profile)
 */
export class ProfileEditor extends Emitter {
  #profile;
  #nickname;
  #avatars;
  #colors;
  #patterns;
  #hint;
  #options = null; // what was last passed to show(), for redrawing after a choice

  constructor(container) {
    super();
    const id = `nickname-${++editors}`;
    this.#nickname = element('input', { id, type: 'text', maxlength: NICKNAME_LENGTH, autocomplete: 'nickname', spellcheck: 'false', placeholder: 'Optional' });
    this.#avatars = element('div', { className: 'choices', role: 'group', 'aria-label': 'Cat avatar' });
    this.#colors = element('div', { className: 'choices', role: 'group', 'aria-label': 'Box colour' });
    this.#patterns = element('div', { className: 'choices', role: 'group', 'aria-label': 'Box pattern' });
    this.#hint = element('p', { className: 'fine-print', role: 'status' });
    container.append(
      element('label', { for: id, text: 'Nickname' }), this.#nickname,
      element('p', { className: 'field-label', text: 'Cat avatar' }), this.#avatars,
      element('p', { className: 'field-label', text: 'Box colour' }), this.#colors,
      element('p', { className: 'field-label', text: 'Box pattern' }), this.#patterns,
      this.#hint,
    );
    this.#nickname.addEventListener('input', () => this.#set({ nickname: cleanNickname(this.#nickname.value) }, false));
    this.#nickname.addEventListener('blur', () => { this.#nickname.value = this.#profile.nickname; });
  }

  /**
   * @param highestTierFound decides which cats can be avatars
   * @param earnedIds achievements earned, which decide the colours and patterns on offer
   */
  show(profile, { highestTierFound, earnedIds }) {
    this.#profile = { ...profile };
    if (document.activeElement !== this.#nickname) this.#nickname.value = profile.nickname;
    this.#hint.textContent = '';

    const avatarCount = Math.max(STARTER_AVATARS, highestTierFound + 1);
    this.#avatars.replaceChildren(...CAT_NAMES.slice(0, avatarCount).map((name, tier) => {
      const button = this.#choice(name, profile.avatar === tier, () => this.#set({ avatar: tier }));
      button.prepend(portrait(tier));
      return button;
    }));
    this.#colors.replaceChildren(...availableColors(earnedIds).map((color) => {
      const button = this.#choice(color.name, profile.color === color.id, () => this.#set({ color: color.id }), color);
      button.prepend(element('span', { className: 'swatch', style: `background:${findColor(color.id).box}` }));
      return button;
    }));
    this.#patterns.replaceChildren(...availablePatterns(earnedIds).map((pattern) => {
      const button = this.#choice(pattern.name, profile.pattern === pattern.id, () => this.#set({ pattern: pattern.id }), pattern);
      const { image, size = 'auto' } = findPattern(pattern.id);
      button.prepend(element('span', { className: 'swatch', style: `background-image:${image};background-size:${size}` }));
      return button;
    }));
    this.#options = { highestTierFound, earnedIds };
  }

  /** A button for one choice. A locked choice shows a padlock and, when tapped, says how to unlock it. */
  #choice(name, chosen, choose, { locked = false, how = '' } = {}) {
    const button = element('button', { className: 'choice', type: 'button', 'aria-pressed': chosen, 'aria-disabled': locked });
    button.append(element('span', { className: 'choice-name', text: name }));
    if (locked) {
      button.append(icon('padlock'));
      button.setAttribute('aria-label', `${name}, locked. ${how}`);
    }
    button.addEventListener('click', () => {
      if (locked) this.#hint.textContent = `${name} is locked. Earn it with ${how}`;
      else choose();
    });
    return button;
  }

  #set(changes, redraw = true) {
    this.#profile = { ...this.#profile, ...changes };
    this.emit('change', { ...this.#profile });
    if (!redraw) return;
    // Redrawing replaces the buttons, so put keyboard focus back on the one that was just chosen.
    const groups = [this.#avatars, this.#colors, this.#patterns];
    const group = groups.find((choices) => choices.contains(document.activeElement));
    const index = group ? [...group.children].indexOf(document.activeElement) : -1;
    this.show(this.#profile, this.#options);
    group?.children[index]?.focus();
  }
}

/** A small canvas portrait of a cat. */
export function portrait(tier, pixels = AVATAR_PIXELS) {
  const canvas = element('canvas', { 'aria-hidden': 'true' });
  canvas.width = canvas.height = pixels;
  new CatPainter(canvas.getContext('2d')).draw({ tier, x: pixels / 2, y: pixels * 0.56, radius: pixels * 0.38 });
  return canvas;
}
