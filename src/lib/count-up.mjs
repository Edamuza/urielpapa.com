// Pure helpers for the number count-up on the homepage's stats
// (src/components/home/Shipped.astro): each number counts up from 0 once,
// over COUNT_MS, when it first comes fully into view.

/** How long one count-up runs, in milliseconds. */
export const COUNT_MS = 1600;

/** Ease-out cubic: fast at first, settling gently on the final number. */
export const easeOut = t => 1 - (1 - t) ** 3;

/**
 * The text to show at a given progress. One number counts up from 0, as on
 * ilzam.dev: the last one, so in a before-and-after like "2 hours to 10
 * minutes" the "before" stays put and the result counts. The words around
 * it stay. Commas in the original stay as thousands separators.
 * @param {string} value e.g. "About US$390 a month"
 * @param {number} progress 0 to 1
 */
export function countFrame(value, progress) {
  const k = easeOut(Math.min(Math.max(progress, 0), 1));
  const numbers = [...value.matchAll(/\d[\d,]*/g)];
  const last = numbers.at(-1);
  if (!last || last.index === undefined) return value;
  const n = last[0];
  const now = Math.round(Number(n.replace(/,/g, "")) * k);
  const text = n.includes(",") ? now.toLocaleString("en-US") : String(now);
  return value.slice(0, last.index) + text + value.slice(last.index + n.length);
}
