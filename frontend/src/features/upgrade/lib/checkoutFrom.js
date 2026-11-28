// Where the payer was when the payment started, to bring them back there.
// Kept in sessionStorage: it survives the redirect to Mollie's checkout and
// back (same tab, same origin), and the demo checkout reads it too.

const KEY = 'talent-radar:checkout-from';
const FALLBACK = '/discover';

// Pages that are no place to come back to after paying.
const isDetour = path => !path || /^\/(checkout|pricing)(\/|\?|$)/.test(path);

const safePath = path =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '';

/** Remember the page the upgrade started from (`pathname + search`). */
export const rememberCheckoutFrom = path => {
  try {
    sessionStorage.setItem(KEY, safePath(path));
  } catch {
    // Storage blocked: the payer comes back to Discover.
  }
};

/** The page to come back to: the one remembered, `fallback` if none or a detour. */
export const checkoutFrom = (fallback = FALLBACK) => {
  let path = '';
  try {
    path = safePath(sessionStorage.getItem(KEY));
  } catch {
    path = '';
  }
  return isDetour(path) ? fallback : path;
};

/** "Back to …": the words of the button that goes to `path`. */
export const backLabel = path => {
  const route = (path || '').split(/[?#]/)[0];
  if (/^\/players\/[^/]+/.test(route)) return 'Back to the player';
  if (route === '/discover') return 'Back to Discover';
  if (route === '/shortlist') return 'Back to your shortlist';
  if (/^\/matches\/[^/]+/.test(route)) return 'Back to the match';
  if (route === '/matches') return 'Back to the matches';
  if (/^\/clubs\/[^/]+/.test(route)) return 'Back to the club';
  if (route === '/clubs') return 'Back to the clubs';
  if (route === '/contacts') return 'Back to your requests';
  if (route === '/') return 'Back to home';
  return 'Back to where you were';
};
