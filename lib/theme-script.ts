/**
 * The theme's storage key and the script that sets `data-theme` on <html>
 * before the first paint (no client directive: the server layout inlines it).
 */

export const THEME_KEY = 'mehrheiten-theme';

/** Dark is the default since palette v5 (December 15, 2026); "light" and "system" are the player's explicit choices.
 * Runs in <head> before React: reads the player's choice or the system's and sets the attribute. Keep it dependency-free. */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}');var d=c==='light'?false:c==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:true;document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','dark');}try{var l=new URLSearchParams(location.search).get('look')||localStorage.getItem('mehrheiten-look');if(l==='plenum'||l==='plakat'||l==='akte'){document.documentElement.setAttribute('data-look',l);document.documentElement.setAttribute('data-theme',l==='plenum'?'dark':'light');}if(l)localStorage.setItem('mehrheiten-look',l);}catch(e){}})();`;
