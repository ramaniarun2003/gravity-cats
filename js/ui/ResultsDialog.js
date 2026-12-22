import { element } from './icons.js';
import { ProfileEditor } from './ProfileEditor.js';

/**
 * The dialog shown when a game ends: the result, anything earned, and what to do next.
 * It only displays what main.js hands it. Buttons are data-command buttons, so InputManager reports them.
 * Events from its profile editor are passed on: profileChange(profile)
 */
export class ResultsDialog {
  #dialog;
  #find;
  editor;

  constructor(dialog) {
    this.#dialog = dialog;
    this.#find = (selector) => dialog.querySelector(selector);
    this.editor = new ProfileEditor(this.#find('.results-editor'));
  }

  get isOpen() {
    return this.#dialog.open;
  }

  /**
   * @param result {{
   *   title: string, summary: string, versus: string | null, daily: string | null,
   *   earned: string[], again: string | null, setup: object | null
   * }} earned lists unlocks and achievements; again is the label of the play-again button,
   *    or null when a new game isn't allowed; setup holds what the profile editor needs, or null to hide it
   */
  show({ title, summary, versus, daily, earned, again, setup }) {
    this.#find('h2').textContent = title;
    this.#find('.results-summary').textContent = summary;
    this.#line('.results-versus', versus);
    this.#line('.results-daily', daily);
    const list = this.#find('.results-earned');
    list.hidden = earned.length === 0;
    list.replaceChildren(...earned.map((text) => element('li', { text })));
    const againButton = this.#find('[data-command="restart"]');
    againButton.hidden = again === null;
    againButton.textContent = again ?? '';
    this.#find('.results-setup').hidden = !setup;
    if (setup) this.editor.show(setup.profile, setup);
    this.note('');
    if (!this.#dialog.open) this.#dialog.showModal();
  }

  /** A short confirmation under the buttons, such as "Link copied". */
  note(text) {
    this.#find('.results-note').textContent = text;
  }

  close() {
    if (this.#dialog.open) this.#dialog.close();
  }

  #line(selector, text) {
    const line = this.#find(selector);
    line.hidden = !text;
    line.textContent = text ?? '';
  }
}
