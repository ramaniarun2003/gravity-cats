const PREFIX = 'gcb1-';
const MAX_LENGTH = 60000;
const MAX_VALUE_LENGTH = 30000;
// Only progress is backed up. Games in progress stay on the device they were started on.
const KEYS = /^(best|found|sound|level|profile|streak|stats|achievements|daily-results|finished|(best|top|seen)-[a-z]{1,20})$/;

export const isBackedUp = (key) => KEYS.test(key);

/** Packs saved values into one code made of letters, digits, hyphens and underscores. */
export function encodeBackup(values) {
  const kept = Object.fromEntries(Object.entries(values).filter(([key, value]) => isBackedUp(key) && typeof value === 'string'));
  const bytes = new TextEncoder().encode(JSON.stringify(kept));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Unpacks a backup code that may have been mistyped or tampered with.
 * @returns {Record<string, string> | null} only known keys with text values, or null if it isn't a backup code
 */
export function decodeBackup(code) {
  const text = String(code ?? '').trim();
  if (!text.startsWith(PREFIX) || text.length > MAX_LENGTH || !/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const binary = atob(text.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const values = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!values || typeof values !== 'object' || Array.isArray(values)) return null;
    const kept = {};
    for (const [key, value] of Object.entries(values)) {
      if (isBackedUp(key) && typeof value === 'string' && value.length <= MAX_VALUE_LENGTH) kept[key] = value;
    }
    return Object.keys(kept).length ? kept : null;
  } catch {
    return null;
  }
}
