/**
 * The landing page is already in index.html (scripts/prerender.mjs) and shows
 * before the app starts, which then takes its place. Its entrance animations
 * would make the page blink at that moment, so the first render skips them.
 */
let takingOver = typeof document === "undefined" || document.documentElement.classList.contains("landing");

/** An entrance animation's `initial`; `false` (start in place) while taking over from the page in index.html. */
export const enterFrom = <T,>(initial: T): T | false => (takingOver ? false : initial);

/** The app is on screen: entrance animations play as usual from now on. */
export function takenOver() {
  takingOver = false;
}
