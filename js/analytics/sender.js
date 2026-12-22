import { ANALYTICS, EVENTS } from '../config/analytics.js';

/**
 * Returns the function that delivers an event name to the chosen analytics provider.
 * With no provider configured it returns a function that does nothing.
 */
export function createSender() {
  const build = PROVIDERS[ANALYTICS.provider];
  if (!build || !ANALYTICS.site || !shouldCount()) return () => {};
  return build(ANALYTICS.site);
}

/** No counting on a developer's machine, or for a browser that has asked not to be tracked. */
function shouldCount() {
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  const optedOut = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  return !local && !optedOut;
}

/** The page address without the hash or query, so a challenge link's nickname and score can never be sent. */
const pagePath = () => location.pathname;

const PROVIDERS = {
  /**
   * GoatCounter: one GET request per count, with no script to load and nothing stored in the browser.
   * A visit is a pageview of the page path; everything else is an event with a fixed name.
   * @param code the site code, as in https://CODE.goatcounter.com
   */
  goatcounter: (code) => (name) => {
    const isVisit = name === EVENTS.VISIT;
    const query = new URLSearchParams({ p: isVisit ? pagePath() : name, t: isVisit ? 'Gravity Cats' : name, rnd: Math.random().toString(36).slice(2, 7) });
    if (!isVisit) query.set('e', 'true');
    new Image().src = `https://${encodeURIComponent(code)}.goatcounter.com/count?${query}`;
  },

  /**
   * Umami Cloud: one POST per count to its public collection endpoint, with no script to load.
   * @param website the website id from the Umami dashboard
   */
  umami: (website) => (name) => {
    const payload = { website, hostname: location.hostname, url: pagePath(), language: navigator.language };
    if (name !== EVENTS.VISIT) payload.name = name;
    fetch('https://cloud.umami.is/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'event', payload }),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  },
};
