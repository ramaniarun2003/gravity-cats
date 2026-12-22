import { CAT_NAMES } from '../config.js';
import { CatPainter } from '../render/CatPainter.js';

const SIZE = 156;

/** The collection: a portrait of every cat met so far, and silhouettes of the rest. */
export class CatShelf {
  #element;
  #shownTier = null;

  constructor(element) {
    this.#element = element;
  }

  update(highestTierFound) {
    if (highestTierFound === this.#shownTier) return;
    this.#shownTier = highestTierFound;
    this.#element.replaceChildren(...CAT_NAMES.map((name, tier) => createEntry(name, tier, tier <= highestTierFound)));
  }
}

function createEntry(name, tier, found) {
  const entry = document.createElement('li');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); // the name beside it says who it is
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  new CatPainter(ctx).draw({ tier, x: SIZE / 2, y: 88, radius: 60 });
  if (!found) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#0b1440';
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  entry.append(canvas, found ? name : 'Not met yet');
  return entry;
}
