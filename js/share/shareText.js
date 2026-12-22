import { CAT_NAMES } from '../config.js';

const number = (value) => value.toLocaleString('en-US');

/** The text copied after a daily: number, level, score, biggest cat, streak and a link to the same board. */
export function dailyShareText({ number: dailyNumber, levelName, score, highestTier, streak, link }) {
  const days = streak === 1 ? '1 day' : `${streak} days`;
  return [
    `Gravity Cats Daily #${dailyNumber} (${levelName})`,
    `Score: ${number(score)}`,
    `Biggest cat: ${CAT_NAMES[highestTier]}`,
    `Streak: ${days}`,
    link,
  ].join('\n');
}

/** The text copied after any other game. */
export function resultShareText({ levelName, score, highestTier, link }) {
  return `Gravity Cats (${levelName}): ${number(score)} points, biggest cat ${CAT_NAMES[highestTier]}. Can you beat it?\n${link}`;
}
