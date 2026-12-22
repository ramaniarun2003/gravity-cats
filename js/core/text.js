export const NICKNAME_LENGTH = 12;

/**
 * Makes a nickname safe to store and show: no control or invisible formatting characters,
 * single spaces, and at most 12 characters. It is still only ever shown as plain text.
 */
export function cleanNickname(text) {
  const visible = String(text ?? '').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, '');
  return Array.from(visible.replace(/\s+/g, ' ').trim()).slice(0, NICKNAME_LENGTH).join('').trim();
}
