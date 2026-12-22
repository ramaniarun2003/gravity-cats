import { ACHIEVEMENTS } from '../config/achievements.js';
import { CAT_NAMES } from '../config.js';
import { DIFFICULTIES } from '../config/difficulties.js';
import { Emitter } from '../core/Emitter.js';
import { rewardName } from './BoxTheme.js';
import { Calendar } from './Calendar.js';
import { element, icon } from './icons.js';
import { ProfileEditor } from './ProfileEditor.js';

const days = (count) => (count === 1 ? '1 day' : `${count} days`);

/**
 * The profile screen: who you are, how you have done, your streak, achievements and a backup code.
 * Events: restore(code)   (the editor's own events come from this.editor)
 */
export class ProfileScreen extends Emitter {
  #elements;
  #calendar;
  editor;

  constructor(root) {
    super();
    const find = (selector) => root.querySelector(selector);
    this.#elements = {
      stats: find('#stats'), streak: find('#streak-line'), achievements: find('#achievements'), achievementCount: find('#achievement-count'),
      backupCode: find('#backup-code'), backupNote: find('#backup-note'), restoreCode: find('#restore-code'),
    };
    this.editor = new ProfileEditor(find('#profile-editor'));
    this.#calendar = new Calendar(find('#calendar'));
    find('#restore').addEventListener('click', () => this.emit('restore', this.#elements.restoreCode.value));
    find('#copy-backup').addEventListener('click', () => this.#copyBackup());
  }

  /**
   * @param info {{ profile, highestTierFound, earnedIds, stats, bests: Record<string, number>, classicBest,
   *   streak, today, backupCode }}
   */
  show({ profile, highestTierFound, earnedIds, stats, bests, classicBest, streak, today, backupCode }) {
    this.editor.show(profile, { highestTierFound, earnedIds });

    const rows = [
      ['Games played', stats.games.toLocaleString()],
      ...DIFFICULTIES.map(({ id, name }) => [`Best on ${name}`, bests[id] ? bests[id].toLocaleString() : 'Not played']),
      ...(classicBest ? [['Classic best', classicBest.toLocaleString()]] : []),
      ['Biggest cat', CAT_NAMES[highestTierFound]],
      ['Best combo', stats.bestCombo > 1 ? `${stats.bestCombo} merges in one tip` : 'None yet'],
      ['Dailies finished', stats.dailies.toLocaleString()],
      ['Current streak', days(streak.current)],
      ['Longest streak', days(streak.longest)],
    ];
    this.#elements.stats.replaceChildren(...rows.flatMap(([name, value]) => [element('dt', { text: name }), element('dd', { text: value })]));

    const freezes = streak.freezes === 1 ? '1 freeze' : `${streak.freezes} freezes`;
    this.#elements.streak.textContent = `Streak: ${days(streak.current)}. Longest: ${days(streak.longest)}. You hold ${freezes}. `
      + 'Every 7 days in a row earns a freeze (2 at most), and a freeze is used by itself on a day you miss.';
    this.#calendar.show(streak, today);

    this.#elements.achievementCount.textContent = `${earnedIds.length} of ${ACHIEVEMENTS.length}`;
    this.#elements.achievements.replaceChildren(...ACHIEVEMENTS.map((achievement) => {
      const earned = earnedIds.includes(achievement.id);
      return element('li', { className: earned ? 'achievement is-earned' : 'achievement' },
        icon(earned ? 'tick' : 'padlock'),
        element('b', { text: achievement.name }),
        element('span', { text: `${achievement.how} ${earned ? 'Unlocked' : 'Unlocks'} the ${rewardName(achievement)}.` }),
        element('span', { className: 'visually-hidden', text: earned ? ' Earned.' : ' Not earned yet.' }));
    }));

    this.#elements.backupCode.value = backupCode;
    this.note('');
  }

  /** A short message in the backup section, such as "Progress restored". */
  note(text) {
    this.#elements.backupNote.textContent = text;
  }

  async #copyBackup() {
    const { backupCode } = this.#elements;
    try {
      await navigator.clipboard.writeText(backupCode.value);
      this.note('Backup code copied.');
    } catch {
      backupCode.select();
      this.note('Copying was blocked. The code is selected, so you can copy it by hand.');
    }
  }
}
