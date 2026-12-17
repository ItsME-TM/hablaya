/**
 * Server-safe pieces of the launch intro (src/components/SplashScreen.tsx). They live outside the
 * client component because the root layout, a server component, inlines the script.
 */

/** sessionStorage key set by the inline head script, so the intro plays once per app launch. */
export const SPLASH_SEEN_KEY = "hablaya-splash-seen";

/** Length of the intro in ms. Matches the CSS timeline in globals.css (.hy-splash). */
export const SPLASH_MS = 1750;
/** With Reduce Motion on, the intro is a still frame that fades after this long. */
export const REDUCED_MOTION_MS = 700;

/**
 * Runs before the page paints: on a reload or a second tab in the same session, hide the intro at
 * once (no flash). A cold launch from the home screen starts a new session, so it plays then.
 */
export const SPLASH_HEAD_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")){d.setAttribute("data-splash","off")}else{sessionStorage.setItem("${SPLASH_SEEN_KEY}","1")}}catch(e){}`;
