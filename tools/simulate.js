// Plays games with two bots to show how much skill matters.
// Usage: npm run simulate -- [games]
import { Game } from '../js/game/Game.js';
import { seededRandom } from './random.js';

const MAX_TIPS = 1200;

function playTurn(game, direction) {
  game.tip(direction);
  while (game.isTumbling) game.step();
}

const otherDirections = (game) => [0, 1, 2, 3].filter((direction) => direction !== game.box.direction);

const bots = {
  random: (game, random) => otherDirections(game)[Math.floor(random() * 3)],
  // Tries each tip on a copy and keeps the one that leaves the fewest cats.
  lookAhead: (game, random) => {
    let best = { value: -Infinity };
    for (const direction of otherDirections(game)) {
      const copy = new Game({ random });
      copy.load(structuredClone(game.toJSON()));
      playTurn(copy, direction);
      const value = -copy.box.cats.length * 10 + (copy.score - game.score) * 0.1;
      if (value > best.value) best = { value, direction };
    }
    return best.direction;
  },
};

function playGame(chooseTip, seed) {
  const random = seededRandom(seed);
  const game = new Game({ random });
  let tips = 0;
  while (!game.isOver && tips++ < MAX_TIPS) playTurn(game, chooseTip(game, random));
  return { tips, score: game.score };
}

const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
const games = Number(process.argv[2]) || 10;
for (const [name, bot] of Object.entries(bots)) {
  const results = Array.from({ length: games }, (_, seed) => playGame(bot, seed + 1));
  console.log(`${name}: median score ${median(results.map((r) => r.score))}, median tips ${median(results.map((r) => r.tips))}`);
}
