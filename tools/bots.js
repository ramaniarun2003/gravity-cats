// Two players for the balance simulation. Each returns a move: [x, y, direction].
import { CAT_RADII, PLACEMENT } from '../js/config.js';

const DIRECTIONS = [0, 1, 2, 3];
// Eight points around a cat, written out so the bot needs no trigonometry.
const AROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
const SCATTERED_SPOTS = 6;
const SECOND_LOOK = { keep: 3, spots: 5 };

function randomSpot(game, random) {
  let spot = null;
  while (!spot) spot = game.findSpot(random() * 100, random() * 100);
  return spot;
}

/** Places the cat in any free gap and tips any way. */
export function randomBot(game, random) {
  const { x, y } = randomSpot(game, random);
  return [x, y, Math.floor(random() * 4)];
}

/** Free gaps worth trying: beside each matching cat, plus a few anywhere. */
function candidateSpots(game, random, scattered) {
  const radius = CAT_RADII[game.nextTier];
  const spots = new Map();
  const add = (spot) => spot && spots.set(`${spot.x},${spot.y}`, spot);
  for (const cat of game.box.cats) {
    if (cat.tier !== game.nextTier) continue;
    const reach = cat.fullRadius + radius - PLACEMENT.squeeze + PLACEMENT.grid;
    for (const [dx, dy] of AROUND) add(game.box.nearestFit(cat.x + dx * reach, cat.y + dy * reach, radius, 1.5));
  }
  for (let i = 0; i < scattered; i++) add(randomSpot(game, random));
  return [...spots.values()];
}

/** How good a position is: a finished game is worst, then less fur in the box and more points are better. */
function worth(game) {
  if (game.isOver) return -1e9 + game.score;
  let fur = 0;
  for (const cat of game.box.cats) fur += cat.fullRadius * cat.fullRadius;
  return game.score - fur * 0.6;
}

function outcomes(game, random, scattered) {
  const results = [];
  for (const { x, y } of candidateSpots(game, random, scattered)) {
    for (const direction of DIRECTIONS) {
      const after = game.clone();
      after.play([x, y, direction]);
      results.push({ move: [x, y, direction], after, value: worth(after) });
    }
  }
  return results.sort((a, b) => b.value - a.value);
}

/**
 * Tries every candidate gap with every tip on a copy of the game. For the most promising few
 * it then also tries the cat after that, which the preview shows, and picks the best pair.
 */
export function lookAheadBot(game, random) {
  const first = outcomes(game, random, SCATTERED_SPOTS);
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
