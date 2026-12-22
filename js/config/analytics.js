// Anonymous usage counts. Set "provider" to null to switch them off entirely.
// Only the event names below are ever sent: never a nickname, a score, a seed or any other detail.

export const ANALYTICS = {
  provider: 'goatcounter', // 'goatcounter', 'umami', or null to send nothing
  // The site code from GoatCounter, as in https://CODE.goatcounter.com. While this is empty, nothing is sent.
  site: '',
};

export const EVENTS = Object.freeze({
  VISIT: 'visit',
  FIRST_GAME_STARTED: 'first-game-started',
  FIRST_GAME_FINISHED: 'first-game-finished',
  SECOND_GAME_STARTED: 'second-game-started',
  DAILY_FINISHED: 'daily-finished',
  CHALLENGE_COPIED: 'challenge-link-copied',
  CHALLENGE_OPENED: 'challenge-link-opened',
  RETURNED: 'returned-on-a-later-day',
});
