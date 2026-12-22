import { HAIRBALL } from '../config.js';
import { PiecePainter } from '../render/PiecePainter.js';

const PIXELS = 160;

/** What to say, and what to draw, the first time each mechanic turns up. */
const LESSONS = {
  hairball: {
    title: 'Hairballs',
    text: (rules) => `A hairball takes up space and never merges. Merge two cats that are touching it and it is swept away for ${rules.hairballs.clearPoints} points.`,
    picture: { tier: HAIRBALL },
  },
  tape: {
    title: 'A taped flap',
    text: (rules) => `One flap is taped shut, so the box can't be tipped that way. The tape moves every ${rules.tape.every} turns, and you get a warning one turn before.`,
    picture: null,
  },
  grumpy: {
    title: 'Grumpy cats',
    text: (rules) => `A grumpy cat shows a countdown, starting at ${rules.grumpy.turns}. Merge it before the number runs out, or it turns into a hairball.`,
    picture: { tier: 1, grumpy: 8 },
  },
};

/** The panel that explains a new mechanic the first time it appears. One lesson shows at a time. */
export class Explainer {
  #panel;
  #title;
  #text;
  #canvas;
  #waiting = [];
  #onSeen;

  /** @param onSeen called with the mechanic's name once the player has dismissed its lesson */
  constructor(panel, onSeen) {
    this.#panel = panel;
    this.#title = panel.querySelector('h2');
    this.#text = panel.querySelector('p');
    this.#canvas = panel.querySelector('canvas');
    this.#onSeen = onSeen;
    panel.querySelector('button').addEventListener('click', () => this.#dismiss());
  }

  get isOpen() {
    return !this.#panel.hidden;
  }

  /** Queues a lesson. Asking for the same one twice does nothing. */
  explain(mechanic, rules) {
    if (this.#waiting.some((lesson) => lesson.mechanic === mechanic)) return;
    this.#waiting.push({ mechanic, rules });
    if (!this.isOpen) this.#show();
  }

  #show() {
    const { mechanic, rules } = this.#waiting[0];
    const { title, text, picture } = LESSONS[mechanic];
    this.#title.textContent = title;
    this.#text.textContent = text(rules);
    this.#canvas.hidden = !picture;
    if (picture) {
      this.#canvas.width = this.#canvas.height = PIXELS;
      new PiecePainter(this.#canvas.getContext('2d')).draw(picture, { x: PIXELS / 2, y: PIXELS * 0.56, radius: PIXELS * 0.36 });
    }
    this.#panel.dataset.mechanic = mechanic;
    this.#panel.hidden = false;
    this.#panel.querySelector('button').focus();
  }

  #dismiss() {
    const { mechanic } = this.#waiting.shift();
    this.#onSeen(mechanic);
    this.#panel.hidden = true;
    if (this.#waiting.length) this.#show();
  }
}
