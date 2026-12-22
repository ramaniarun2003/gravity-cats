import { seededRandom } from '../js/core/Random.js';
import { Game } from '../js/game/Game.js';

/**
 * Plays a whole game of random legal moves the way a browser would: through update(), with
 * uneven frame times and pauses between turns if asked. The game records its own moves.
 */
export function playRecordedGame(seed, { level, idle = false, undoEvery = 0, maxTurns = 3000 } = {}) {
  const random = seededRandom(seed * 31);
  const frameTime = seededRandom(seed * 17); // separate, so frame times can't change which moves are made
  const game = new Game({ seed, level });
  let turn = 0;
  while (!game.isOver && turn++ < maxTurns) {
    let spot = null;
    while (!spot) spot = game.findSpot(random() * 100, random() * 100);
    game.place(spot.x, spot.y);
    let direction = Math.floor(random() * 4);
    while (game.isTaped(direction)) direction = Math.floor(random() * 4);
    game.tip(direction);
    while (game.isTumbling) game.update(idle ? 0.004 + frameTime() * 0.03 : 1 / 120);
    if (idle) for (let i = 0; i < 20; i++) game.update(0.05);
    if (undoEvery && turn % undoEvery === 0) game.undo();
  }
  return game;
}

/** The parts of a finished game that a replay must reproduce to the last digit. */
export function summarise(game) {
  return {
    level: game.level,
    seed: game.seed,
    moves: game.moves,
    score: game.score,
    cats: game.box.cats.map((cat) => [cat.tier, cat.x, cat.y, cat.grumpy]),
    random: game.toJSON().random,
  };
}
