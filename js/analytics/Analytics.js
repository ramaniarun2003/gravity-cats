import { EVENTS } from '../config/analytics.js';

const NAMES = new Set(Object.values(EVENTS));

/**
 * Counts a handful of anonymous events. It decides WHEN to count; a "send" function supplied by
 * main.js decides where the count goes, so this class has no network code and no provider in it.
 *
 * To tell a first game from a second, and a return visit from a first visit, it keeps three
 * numbers in this browser (through "memory"). They never leave the browser.
 */
export class Analytics {
  #send;
  #memory;
  #today;

  /**
   * @param send {(eventName: string) => void} called with one of the fixed names in EVENTS, and nothing else
   * @param memory {{ read(): object, write(value: object): void }} this browser's own tally
   * @param today {number} today's day number
   */
  constructor({ send, memory, today }) {
    this.#send = send;
    this.#memory = memory;
    this.#today = today;
  }

  /** Call once per page load. */
  visit() {
    const tally = this.#tally();
    this.#count(EVENTS.VISIT);
    if (tally.firstDay === null) tally.firstDay = this.#today;
    else if (this.#today > tally.firstDay && tally.lastReturn !== this.#today) {
      tally.lastReturn = this.#today; // at most once a day
      this.#count(EVENTS.RETURNED);
    }
    this.#memory.write(tally);
  }

  /** Call when the first move of a game is made. */
  gameStarted() {
    const tally = this.#tally();
    tally.started++;
    if (tally.started === 1) this.#count(EVENTS.FIRST_GAME_STARTED);
    if (tally.started === 2) this.#count(EVENTS.SECOND_GAME_STARTED);
    this.#memory.write(tally);
  }

  /** Call when a game ends, saying whether it was the scored daily. */
  gameFinished({ scoredDaily = false } = {}) {
    const tally = this.#tally();
    tally.finished++;
    if (tally.finished === 1) this.#count(EVENTS.FIRST_GAME_FINISHED);
    if (scoredDaily) this.#count(EVENTS.DAILY_FINISHED);
    this.#memory.write(tally);
  }

  challengeCopied() { this.#count(EVENTS.CHALLENGE_COPIED); }
  challengeOpened() { this.#count(EVENTS.CHALLENGE_OPENED); }

  #tally() {
    return { started: 0, finished: 0, firstDay: null, lastReturn: null, ...this.#memory.read() };
  }

  /** Only the fixed names get through, so nothing personal can be sent by mistake. */
  #count(name) {
    if (!NAMES.has(name)) return;
    try { this.#send(name); } catch { /* counting must never break the game */ }
  }
}
