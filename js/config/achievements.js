// Twelve achievements, all earned by how a game is played. Each unlocks a box colour or pattern
// from config/themes.js.
import { CAT_NAMES } from '../config.js';
import { DIFFICULTIES } from './difficulties.js';

const tier = (name) => CAT_NAMES.indexOf(name);
const levelNumber = (id) => DIFFICULTIES.findIndex((level) => level.id === id);

/**
 * "earned" is given a summary of the game so far:
 * { level, score, highestTier, bestCombo, hairballsCleared, grumpyTurned, undosUsed, undosAllowed,
 *   isOver, streak, beatChallenge }
 */
export const ACHIEVEMENTS = [
  {
    id: 'chain',
    name: 'Chain reaction',
    how: 'Make 3 merges in one tip.',
    earned: (game) => game.bestCombo >= 3,
    reward: { color: 'mint' },
  },
  {
    id: 'avalanche',
    name: 'Avalanche',
    how: 'Make 5 merges in one tip.',
    earned: (game) => game.bestCombo >= 5,
    reward: { pattern: 'stripes' },
  },
  {
    id: 'tiger',
    name: 'Tiger tamer',
    how: 'Make a Tiger.',
    earned: (game) => game.highestTier >= tier('Tiger'),
    reward: { color: 'tangerine' },
  },
  {
    id: 'duchess',
    name: 'Royal audience',
    how: 'Make a Duchess.',
    earned: (game) => game.highestTier >= tier('Duchess'),
    reward: { color: 'lilac' },
  },
  {
    id: 'cosmos',
    name: 'Out of this world',
    how: 'Make a Cosmos.',
    earned: (game) => game.highestTier >= tier('Cosmos'),
    reward: { pattern: 'stars' },
  },
  {
    id: 'full-house',
    name: 'Full house',
    how: 'Score 5,000 on Medium or harder.',
    earned: (game) => game.score >= 5000 && levelNumber(game.level) >= levelNumber('medium'),
    reward: { color: 'rose' },
  },
  {
    id: 'box-office',
    name: 'Box office',
    how: 'Score 12,000 in one game.',
    earned: (game) => game.score >= 12000,
    reward: { color: 'teal' },
  },
  {
    id: 'no-take-backs',
    name: 'No take-backs',
    how: 'Score 4,000 on a level with undo, without using it.',
    earned: (game) => game.score >= 4000 && game.undosAllowed > 0 && game.undosUsed === 0,
    reward: { color: 'slate' },
  },
  {
    id: 'clean-sweep',
    name: 'Clean sweep',
    how: 'Clear 6 hairballs in one game.',
    earned: (game) => game.hairballsCleared >= 6,
    reward: { pattern: 'dots' },
  },
  {
    id: 'cat-whisperer',
    name: 'Cat whisperer',
    how: 'Score 3,000 on Extreme without letting a grumpy cat turn into a hairball.',
    earned: (game) => game.level === 'extreme' && game.score >= 3000 && game.grumpyTurned === 0,
    reward: { color: 'midnight' },
  },
  {
    id: 'week-of-cats',
    name: 'Week of cats',
    how: 'Finish the daily 7 days in a row.',
    earned: (game) => game.streak >= 7,
    reward: { pattern: 'paws' },
  },
  {
    id: 'rival',
    name: 'Friendly rivalry',
    how: "Beat a friend's score on their challenge link.",
    earned: (game) => game.beatChallenge,
    reward: { color: 'lime' },
  },
];

/** The achievements a game has earned that the player doesn't already have. */
export function newlyEarned(summary, alreadyEarned) {
  return ACHIEVEMENTS.filter((achievement) => !alreadyEarned.includes(achievement.id) && achievement.earned(summary));
}
