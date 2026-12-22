// Plays games with two bots to show how much skill matters on each level.
// The random bot places and tips at random. The look-ahead bot tries moves on a copy first.
// Usage: npm run simulate -- [games] [level | all]
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CAT_NAMES } from '../js/config.js';
import { DEFAULT_LEVEL, DIFFICULTIES } from '../js/config/difficulties.js';
import { seededRandom } from '../js/core/Random.js';
import { Game } from '../js/game/Game.js';
import { bots } from './bots.js';

const MAX_TURNS = 3000;

function playGame(chooseMove, seed, level) {
  const random = seededRandom(seed * 7919);
  const game = new Game({ seed, level });
  while (!game.isOver && game.turns < MAX_TURNS) game.play(chooseMove(game, random));
  return { turns: game.turns, score: game.score, biggest: game.highestTier, combo: game.bestCombo };
}

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const share = (results, tier) => `${Math.round((100 * results.filter((r) => r.biggest >= tier).length) / results.length)}%`;

function summarise(level, games) {
  const row = { level };
  for (const [name, bot] of Object.entries(bots)) {
    const results = Array.from({ length: games }, (_, seed) => playGame(bot, seed + 1, level));
    row[`${name} score`] = median(results.map((r) => r.score));
    row[`${name} turns`] = median(results.map((r) => r.turns));
    row[`${name} biggest`] = CAT_NAMES[median(results.map((r) => r.biggest))];
    row[`${name} made Tiger`] = share(results, CAT_NAMES.indexOf('Tiger'));
    row[`${name} made Duchess`] = share(results, CAT_NAMES.indexOf('Duchess'));
  }
  row.ratio = Number((row['lookAhead score'] / row['random score']).toFixed(2));
  return row;
}

/** Runs one level in its own process, so all five use separate CPU cores. */
function summariseInChild(level, games) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [fileURLToPath(import.meta.url), games, level, '--json'], { maxBuffer: 1 << 20 }, (error, stdout) => {
      if (error) reject(error);
      else resolve(JSON.parse(stdout));
    });
  });
}

const games = Number(process.argv[2]) || 10;
const level = process.argv[3] ?? DEFAULT_LEVEL;

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(summarise(level, games)));
} else {
  const levels = level === 'all' ? DIFFICULTIES.map(({ id }) => id) : [level];
  const rows = await Promise.all(levels.map((id) => summariseInChild(id, games)));
  console.table(Object.fromEntries(rows.map(({ level: id, ...row }) => [id, row])));
  console.log(`${games} games per bot per level. Targets: ratio of at least 2, and look-ahead turns falling from each level to the next.`);
}
