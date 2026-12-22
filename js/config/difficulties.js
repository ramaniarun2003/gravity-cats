// The five levels. Every number that makes one level harder than another lives here.
// After changing any of them, run: npm run simulate -- 30 all
import { CAT_NAMES } from '../config.js';

const TIGER = CAT_NAMES.indexOf('Tiger');
const DUCHESS = CAT_NAMES.indexOf('Duchess');

const HAIRBALLS = {
  radius: 8,
  clearReach: 0.8, // a merge this close to a hairball clears it
  clearPoints: 20,
};

// Sizes were tuned with the bots (see README, "Balance"). Much bigger cats make games so short
// that careful play can't pull ahead, and make the Duchess needed to unlock Extreme too big to build.
const HARD_SIZES = { smallestRadius: 6.8, radiusGrowth: 1.2 };

export const DIFFICULTIES = [
  {
    id: 'beginner',
    name: 'Beginner',
    summary: 'Small cats, 3 undos, and you see the next 2 cats.',
    smallestRadius: 6.2,
    radiusGrowth: 1.2,
    undos: 3,
    preview: 2,
  },
  {
    id: 'medium',
    name: 'Medium',
    summary: 'Standard cats, 2 undos, and you see the next 2 cats.',
    smallestRadius: 6.6,
    radiusGrowth: 1.2,
    undos: 2,
    preview: 2,
  },
  {
    id: 'hard',
    name: 'Hard',
    summary: 'Bigger cats, 1 undo, 1 cat shown, and hairballs.',
    ...HARD_SIZES,
    undos: 1,
    preview: 1,
    hairballs: { ...HAIRBALLS, chance: 0.08 }, // chance that the next arrival is a hairball
  },
  {
    id: 'advanced',
    name: 'Advanced',
    summary: 'No undo. Hairballs, and one flap is taped shut.',
    ...HARD_SIZES,
    undos: 0,
    preview: 1,
    hairballs: { ...HAIRBALLS, chance: 0.1 },
    tape: { every: 5 }, // turns between moves; the next flap is announced one turn ahead
    unlock: { level: 'hard', tier: TIGER },
  },
  {
    id: 'extreme',
    name: 'Extreme',
    summary: 'No undo. Hairballs, tape, and grumpy cats on a countdown.',
    smallestRadius: 7, // a little bigger again; no level is unlocked from here, so the Duchess needn't fit
    radiusGrowth: 1.2,
    undos: 0,
    preview: 1,
    hairballs: { ...HAIRBALLS, chance: 0.1 },
    tape: { every: 5 },
    grumpy: { chance: 0.25, turns: 8 }, // a grumpy cat not merged in this many turns becomes a hairball
    unlock: { level: 'advanced', tier: DUCHESS },
  },
];

export const DEFAULT_LEVEL = DIFFICULTIES[0].id;

export function difficulty(id) {
  return DIFFICULTIES.find((level) => level.id === id) ?? DIFFICULTIES[0];
}

/**
 * How big each cat is on a level, smallest first.
 * Built by repeated multiplication: unlike **, it gives the same digits in every browser.
 */
export function catRadii({ smallestRadius, radiusGrowth }) {
  const radii = [smallestRadius];
  for (let tier = 1; tier < CAT_NAMES.length; tier++) radii.push(radii[tier - 1] * radiusGrowth);
  return radii;
}

/**
 * Whether a level can be played, given the biggest cat made so far on each level.
 * @param topTiers {Record<string, number>} level id -> highest tier made there
 */
export function isUnlocked(level, topTiers) {
  return !level.unlock || (topTiers[level.unlock.level] ?? -1) >= level.unlock.tier;
}

export function unlockHint({ unlock }) {
  return unlock ? `Make a ${CAT_NAMES[unlock.tier]} on ${difficulty(unlock.level).name} to unlock.` : '';
}
