// Plays games with two bots to show how much skill matters.
// The random bot places and tips at random. The look-ahead bot tries moves on a copy first.
// Usage: npm run simulate -- [games]
import { seededRandom } from '../js/core/Random.js';
import { Game } from '../js/game/Game.js';
import { bots } from './bots.js';

const MAX_TURNS = 3000;

function playGame(chooseMove, seed) {
  const random = seededRandom(seed * 7919);
  const game = new Game({ seed });
  let turns = 0;
  while (!game.isOver && turns < MAX_TURNS) {
    game.play(chooseMove(game, random));
    turns++;
  }
  return { turns, score: game.score, biggest: game.highestTier, combo: game.bestCombo };
}

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const games = Number(process.argv[2]) || 10;

const rows = {};
for (const [name, bot] of Object.entries(bots)) {
  const started = performance.now();
  const results = Array.from({ length: games }, (_, seed) => playGame(bot, seed + 1));
  rows[name] = {
    games,
    'median score': median(results.map((r) => r.score)),
    'median turns': median(results.map((r) => r.turns)),
    'median biggest cat': median(results.map((r) => r.biggest)),
    'best combo': Math.max(...results.map((r) => r.combo)),
    'seconds per game': Number(((performance.now() - started) / 1000 / games).toFixed(1)),
  };
}
console.table(rows);
console.log(`Look-ahead scores ${(rows.lookAhead['median score'] / rows.random['median score']).toFixed(1)}x the random bot.`);
