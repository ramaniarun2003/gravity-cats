import { firstOfMonth, partsOf, weekdayOf } from '../core/days.js';
import { DONE, FROZEN } from '../daily/streak.js';
import { element, icon } from './icons.js';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A month of the daily streak: a tick on days finished and a snowflake on days a freeze covered. */
export class Calendar {
  #container;
  #streak = null;
  #today = 0;
  #shown = null; // { year, month } of the month on screen

  constructor(container) {
    this.#container = container;
  }

  show(streak, today) {
    this.#streak = streak;
    this.#today = today;
    const { year, month } = partsOf(today);
    this.#shown ??= { year, month };
    this.#draw();
  }

  #draw() {
    const { year, month } = partsOf(firstOfMonth(this.#shown.year, this.#shown.month)); // rolls 12 into next January
    this.#shown = { year, month };
    const first = firstOfMonth(year, month);
    const length = firstOfMonth(year, month + 1) - first;
    const current = partsOf(this.#today);
    const isCurrentMonth = current.year === year && current.month === month;

    const previous = element('button', { className: 'button', type: 'button', text: 'Earlier', 'aria-label': 'Earlier month' });
    const next = element('button', { className: 'button', type: 'button', text: 'Later', 'aria-label': 'Later month' });
    next.disabled = isCurrentMonth;
    previous.addEventListener('click', () => this.#turn(-1));
    next.addEventListener('click', () => this.#turn(1));

    const grid = element('ol', { className: 'calendar-grid' });
    for (const name of WEEKDAYS) grid.append(element('li', { className: 'weekday', text: name, 'aria-hidden': 'true' }));
    for (let blank = 0; blank < weekdayOf(first); blank++) grid.append(element('li', { 'aria-hidden': 'true' }));
    for (let date = 1; date <= length; date++) grid.append(this.#cell(first + date - 1, date));

    this.#container.replaceChildren(
      element('div', { className: 'calendar-head' }, previous, element('h3', { text: `${MONTHS[month]} ${year}`, 'aria-live': 'polite' }), next),
      grid,
      element('p', { className: 'fine-print calendar-key' }, icon('tick'), ' daily finished ', icon('snowflake'), ' covered by a freeze'),
    );
  }

  #cell(day, date) {
    const mark = this.#streak.days[day];
    const cell = element('li', { className: 'day' }, element('span', { text: String(date) }));
    let meaning = '';
    if (mark === DONE) { cell.classList.add('is-done'); cell.append(icon('tick')); meaning = ', daily finished'; }
    if (mark === FROZEN) { cell.classList.add('is-frozen'); cell.append(icon('snowflake')); meaning = ', covered by a freeze'; }
    if (day === this.#today) { cell.classList.add('is-today'); meaning += ', today'; }
    cell.setAttribute('aria-label', `${date}${meaning}`);
    return cell;
  }

  #turn(months) {
    this.#shown = { year: this.#shown.year, month: this.#shown.month + months };
    this.#draw();
  }
}
