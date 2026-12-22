import { DIFFICULTIES } from '../config/difficulties.js';
import { cleanNickname } from '../core/text.js';

const MAX_SEED = 0xffffffff;
const MAX_SCORE = 99999999;
const PATTERN = /^c1-([0-9])-([0-9a-z]{1,7})-([0-9a-z]{1,6})-n((?:[0-9a-f]{2}){0,48})$/;

/**
 * A challenge as text for the URL hash, using only lowercase letters, digits and hyphens:
 * c1-<level number>-<seed>-<score>-n<nickname as UTF-8 hex>. Seed and score are in base 36.
 */
export function encodeChallenge({ level, seed, score, nickname = '' }) {
  const levelNumber = DIFFICULTIES.findIndex(({ id }) => id === level);
  const bytes = new TextEncoder().encode(cleanNickname(nickname));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `c1-${levelNumber}-${seed.toString(36)}-${Math.min(score, MAX_SCORE).toString(36)}-n${hex}`;
}

/**
 * Reads a challenge from text that anyone could have typed. Returns null unless every part is
 * well formed and in range. The nickname comes back cleaned, and must only be shown as plain text.
 * @returns {{level: string, seed: number, score: number, nickname: string} | null}
 */
export function decodeChallenge(text) {
  const match = PATTERN.exec(String(text ?? ''));
  if (!match) return null;
  const [, levelNumber, seedText, scoreText, hex] = match;
  const level = DIFFICULTIES[Number(levelNumber)]?.id;
  const seed = parseInt(seedText, 36);
  const score = parseInt(scoreText, 36);
  if (!level || seed > MAX_SEED || score > MAX_SCORE) return null;
  try {
    const bytes = Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
    const nickname = cleanNickname(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return { level, seed, score, nickname };
  } catch {
    return null; // not valid UTF-8
  }
}
