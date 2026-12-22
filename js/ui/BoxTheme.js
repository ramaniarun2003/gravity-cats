import { ACHIEVEMENTS } from '../config/achievements.js';
import { BOX_COLORS, BOX_PATTERNS, findColor, findPattern } from '../config/themes.js';

/** Paints the box in the player's chosen colour and pattern, by setting CSS variables on the page. */
export function applyBoxTheme({ color, pattern }, root = document.documentElement) {
  const { box, flap } = findColor(color);
  const { image, size = 'auto' } = findPattern(pattern);
  root.style.setProperty('--cardboard', box);
  root.style.setProperty('--cardboard-dark', flap);
  root.style.setProperty('--box-pattern', image);
  root.style.setProperty('--box-pattern-size', size);
}

/**
 * Every colour or pattern with whether the player may use it yet.
 * @returns {{id, name, locked: boolean, how: string}[]} how says which achievement unlocks a locked one
 */
function available(items, kind, earnedIds) {
  return items.map((item) => {
    const achievement = ACHIEVEMENTS.find(({ reward }) => reward[kind] === item.id);
    const locked = !item.free && !earnedIds.includes(achievement?.id);
    return { ...item, locked, how: achievement ? `${achievement.name}: ${achievement.how}` : '' };
  });
}

export const availableColors = (earnedIds) => available(BOX_COLORS, 'color', earnedIds);
export const availablePatterns = (earnedIds) => available(BOX_PATTERNS, 'pattern', earnedIds);

/** What an achievement unlocks, in words: "Mint box" or "Stripes pattern". */
export function rewardName({ reward }) {
  return reward.color ? `${findColor(reward.color).name} box` : `${findPattern(reward.pattern).name} pattern`;
}
