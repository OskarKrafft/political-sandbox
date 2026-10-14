/**
 * The theme's storage key and the script that sets `data-theme` on <html>
 * before the first paint (no client directive: the server layout inlines it).
 */

export const THEME_KEY = 'mehrheiten-theme';

/** Runs in <head> before React: reads the player's choice or the system's and sets the attribute. Keep it dependency-free. */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}');var d=c==='dark'||(c!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;
