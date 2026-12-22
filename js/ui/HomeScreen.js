import { PiecePainter } from '../render/PiecePainter.js';

const HERO = { width: 360, height: 150 };
// Three cats peeking over the title: the avatar in the middle, between two friends.
const FRIENDS = [{ tier: 1, x: 76, y: 96, radius: 46 }, { tier: 3, x: 284, y: 96, radius: 46 }];

/** The first screen for a returning player: Play, Daily and Profile, each with a line about where things stand. */
export class HomeScreen {
  #elements;

  constructor(root) {
    const find = (selector) => root.querySelector(selector);
    this.#elements = { hero: find('#hero'), greeting: find('#greeting'), play: find('#home-play'), daily: find('#home-daily'), profile: find('#home-profile') };
  }

  /**
   * @param info {{ nickname, avatar, play: string, daily: string, profile: string }}
   */
  show({ nickname, avatar, play, daily, profile }) {
    const { hero, greeting } = this.#elements;
    greeting.textContent = nickname ? `Welcome back, ${nickname}.` : 'Welcome back.';
    this.#elements.play.textContent = play;
    this.#elements.daily.textContent = daily;
    this.#elements.profile.textContent = profile;

    hero.width = HERO.width * 2;
    hero.height = HERO.height * 2;
    const ctx = hero.getContext('2d');
    ctx.scale(2, 2);
    const painter = new PiecePainter(ctx);
    for (const friend of FRIENDS) painter.draw(friend, friend);
    painter.draw({ tier: avatar }, { x: HERO.width / 2, y: 86, radius: 58 });
  }
}
