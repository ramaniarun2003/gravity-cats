// Two players for the balance simulation. Each returns a move: [x, y, direction].
import { PLACEMENT } from '../js/config.js';

const DIRECTIONS = [0, 1, 2, 3];
const openFlaps = (game) => DIRECTIONS.filter((direction) => !game.isTaped(direction));
// Eight points around a cat, written out so the bot needs no trigonometry.
const AROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
const SCATTERED_SPOTS = 6;
const SECOND_LOOK = { keep: 3, spots: 5 };

function randomSpot(game, random) {
  let spot = null;
  while (!spot) spot = game.findSpot(random() * 100, random() * 100);
  return spot;
}

/** Places the next piece in any free gap and tips any way that isn't taped. */
export function randomBot(game, random) {
  const { x, y } = randomSpot(game, random);
  const flaps = openFlaps(game);
  return [x, y, flaps[Math.floor(random() * flaps.length)]];
}

/** Free gaps worth trying: beside each matching cat, plus a few anywhere. */
function candidateSpots(game, random, scattered) {
  const radius = game.nextRadius;
  const { tier } = game.nextPiece;
  const spots = new Map();
  const add = (spot) => spot && spots.set(`${spot.x},${spot.y}`, spot);
  for (const cat of game.box.cats) {
    if (cat.tier !== tier || cat.isHairball) continue;
    const reach = cat.fullRadius + radius - PLACEMENT.squeeze + PLACEMENT.grid;
    for (const [dx, dy] of AROUND) add(game.box.nearestFit(cat.x + dx * reach, cat.y + dy * reach, radius, 1.5));
  }
  for (let i = 0; i < scattered; i++) add(randomSpot(game, random));
  return [...spots.values()];
}

/** How good a position is: a finished game is worst, then less fur (cats and hairballs) in the box and more points are better. */
function worth(game) {
  if (game.isOver) return -1e9 + game.score;
  let fur = 0;
  for (const cat of game.box.cats) fur += cat.fullRadius * cat.fullRadius;
  return game.score - fur * 0.6;
}

function outcomes(game, random, scattered) {
  const results = [];
  for (const { x, y } of candidateSpots(game, random, scattered)) {
    for (const direction of openFlaps(game)) {
      const after = game.clone();
      after.play([x, y, direction]);
      results.push({ move: [x, y, direction], after, value: worth(after) });
    }
  }
  return results.sort((a, b) => b.value - a.value);
}

/**
 * Tries every candidate gap with every open flap on a copy of the game. When the preview shows
 * the piece after that, it also tries that piece for the most promising few and picks the best
 * pair. It never looks at a piece the player couldn't see.
 */
export function lookAheadBot(game, random) {
  const first = outcomes(game, random, SCATTERED_SPOTS);
  const seesSecondPiece = game.queue.length > 1;
  if (!seesSecondPiece) return first[0].move;
  let best = first[0];
  let bestValue = -Infinity;
  for (const outcome of first.slice(0, SECOND_LOOK.keep)) {
    const next = outcome.after.isOver ? null : outcomes(outcome.after, random, SECOND_LOOK.spots)[0];
    const value = next ? next.value : outcome.value;
    if (value > bestValue) [best, bestValue] = [outcome, value];
  }
  return best.move;
}

export const bots = { random: randomBot, lookAhead: lookAheadBot };
